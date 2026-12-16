import type { Intent, Participant } from "@/lib/matching/types";

export type Field =
  | "name"
  | "label"
  | "gender"
  | "age"
  | "ageRange"
  | "intent"
  | "firstDate"
  | "social"
  | "status";

export type ColumnMap = Record<Field, number | null>;

export const FIELDS: { key: Field; title: string; required: boolean }[] = [
  { key: "name", title: "Name", required: true },
  { key: "label", title: "Name-tag label", required: false },
  { key: "gender", title: "Gender", required: true },
  { key: "age", title: "Age", required: true },
  { key: "ageRange", title: "Preferred age range", required: true },
  { key: "intent", title: "What brought you", required: true },
  { key: "firstDate", title: "Ideal first date", required: true },
  { key: "social", title: "Social scenario", required: true },
  { key: "status", title: "Registration status", required: false },
];

export const ANSWER_FIELDS = ["gender", "intent", "social"] as const;
export type AnswerField = (typeof ANSWER_FIELDS)[number];
export type AnswerMap = Record<AnswerField, Record<string, string>>;

export const ANSWER_CHOICES: Record<AnswerField, { value: string; title: string }[]> = {
  gender: [
    { value: "M", title: "Guy" },
    { value: "F", title: "Girl" },
  ],
  intent: [
    { value: "meaningful", title: "Meaningful connection" },
    { value: "open", title: "Open to matches" },
    { value: "friends", title: "New friends" },
  ],
  social: [
    { value: "outgoing", title: "Outgoing" },
    { value: "quiet", title: "Quieter" },
  ],
};

// Lowercase, straight quotes, no emoji or punctuation, single spaces.
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}' -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const HEADER_RULES: Record<Field, (header: string) => boolean> = {
  name: (h) => h === "name" || h === "full name" || h === "your name",
  label: (h) => /\blabel\b|\bname tag\b/.test(h),
  gender: (h) => /\bgender\b|\bsex\b/.test(h),
  age: (h) => /\bage\b/.test(h) && !/range|prefer/.test(h),
  ageRange: (h) => /\bage\b/.test(h) && /range|prefer/.test(h),
  intent: (h) => /brought you|what brings you|looking for/.test(h),
  firstDate: (h) => h.includes("first date"),
  social: (h) => h.includes("social"),
  status: (h) => /\bapproval\b|^status$/.test(h),
};

// Name-tag letters like A, B, …, AA: the old form sheet had them in an unnamed column.
function looksLikeLabels(rows: string[][], column: number): boolean {
  const values = rows.map((row) => row[column] ?? "").filter(Boolean);
  return values.length >= rows.length * 0.8 && values.every((v) => /^[A-Z]{1,3}$/.test(v));
}

export function guessColumns(headers: string[], rows: string[][]): ColumnMap {
  const normalized = headers.map(normalize);
  const taken = new Set<number>();
  const map = {} as ColumnMap;
  for (const { key } of FIELDS) {
    const index = normalized.findIndex((h, i) => !taken.has(i) && HEADER_RULES[key](h));
    map[key] = index >= 0 ? index : null;
    if (index >= 0) taken.add(index);
  }
  if (map.label === null) {
    const index = headers.findIndex((_, i) => !taken.has(i) && looksLikeLabels(rows, i));
    if (index >= 0) map.label = index;
  }
  return map;
}

export function guessAnswer(field: AnswerField, raw: string): string | null {
  const answer = normalize(raw);
  if (field === "gender") {
    if (/\b(female|woman|girl|f)\b/.test(answer)) return "F";
    if (/\b(male|man|guy|boy|m)\b/.test(answer)) return "M";
  } else if (field === "intent") {
    if (answer.includes("meaningful")) return "meaningful";
    if (answer.includes("open")) return "open";
    if (/friend|new people|no pressure/.test(answer)) return "friends";
  } else {
    if (/making my rounds|greeting|good time/.test(answer)) return "outgoing";
    if (/sideline|low ?key|escape|quiet/.test(answer)) return "quiet";
  }
  return null;
}

export function distinctAnswers(rows: string[][], column: number | null): string[] {
  if (column === null) return [];
  return [...new Set(rows.map((row) => row[column] ?? "").filter(Boolean))].sort();
}

// "21-25, 26-29" → [[21, 25], [26, 29]]; also accepts en dashes, "to" and "36+".
export function parseAgeRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  for (const match of text.matchAll(/(\d{1,3})\s*(?:-|–|—|to)\s*(\d{1,3})|(\d{1,3})\s*\+/g)) {
    if (match[3]) ranges.push([Number(match[3]), 120]);
    else ranges.push([Number(match[1]), Number(match[2])]);
  }
  return ranges.filter(([low, high]) => low <= high);
}

const SEATED_STATUSES = /approved|going|checked in|registered|accepted/;

export type ImportedPerson = {
  id: string;
  name: string;
  label: string;
  participant: Participant | null;
  includedByDefault: boolean;
  note: string | null;
};

export function buildPeople(rows: string[][], columns: ColumnMap, answers: AnswerMap): ImportedPerson[] {
  const cell = (row: string[], field: Field) => {
    const column = columns[field];
    return column === null ? "" : (row[column] ?? "").trim();
  };
  return rows.map((row, index) => {
    const problems: string[] = [];
    const gender = answers.gender[cell(row, "gender")];
    if (gender !== "M" && gender !== "F") problems.push("no gender");
    const ageText = cell(row, "age");
    const age = /^\d{1,3}$/.test(ageText) ? Number(ageText) : NaN;
    if (!(age >= 16 && age <= 99)) problems.push("no valid age");
    const ageRanges = parseAgeRanges(cell(row, "ageRange"));
    if (ageRanges.length === 0) problems.push("no preferred age range");
    const intent = answers.intent[cell(row, "intent")] as Intent | undefined;
    if (!intent) problems.push("no answer for what brought them");
    const firstDate = cell(row, "firstDate");
    if (!firstDate) problems.push("no first-date answer");
    const social = answers.social[cell(row, "social")];
    if (!social) problems.push("no social-scenario answer");

    const id = `r${index + 1}`;
    const base = { id, name: cell(row, "name") || "(no name)", label: cell(row, "label") };
    if (problems.length > 0) {
      return { ...base, participant: null, includedByDefault: false, note: `Can't seat: ${problems.join(", ")}` };
    }
    const status = normalize(cell(row, "status"));
    const seated = columns.status === null || status === "" || SEATED_STATUSES.test(status);
    return {
      ...base,
      participant: {
        id,
        gender: gender as "M" | "F",
        age,
        ageRanges,
        intent: intent as Intent,
        firstDate,
        outgoing: social === "outgoing",
      },
      includedByDefault: seated,
      note: seated ? null : `Status: ${cell(row, "status")}`,
    };
  });
}
