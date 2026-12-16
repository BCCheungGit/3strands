import type { Intent, Participant } from "@/lib/matching/types";

export type Field = "name" | "gender" | "age" | "ageRange" | "intent" | "firstDate" | "social";

export type ColumnMap = Record<Field, number | null>;

export const FIELDS: { key: Field; title: string }[] = [
  { key: "name", title: "Name" },
  { key: "gender", title: "Gender" },
  { key: "age", title: "Age" },
  { key: "ageRange", title: "Preferred age range" },
  { key: "intent", title: "What brought you" },
  { key: "firstDate", title: "Ideal first date" },
  { key: "social", title: "Social scenario" },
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
  gender: (h) => /\bgender\b|\bsex\b/.test(h),
  age: (h) => /\bage\b/.test(h) && !/range|prefer/.test(h),
  ageRange: (h) => /\bage\b/.test(h) && /range|prefer/.test(h),
  intent: (h) => /brought you|what brings you|looking for/.test(h),
  firstDate: (h) => h.includes("first date"),
  social: (h) => h.includes("social"),
};

export function guessColumns(headers: string[]): ColumnMap {
  const normalized = headers.map(normalize);
  const taken = new Set<number>();
  const map = {} as ColumnMap;
  for (const { key } of FIELDS) {
    const index = normalized.findIndex((h, i) => !taken.has(i) && HEADER_RULES[key](h));
    map[key] = index >= 0 ? index : null;
    if (index >= 0) taken.add(index);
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

export type ImportedPerson = {
  id: string;
  name: string;
  participant: Participant | null;
  includedByDefault: boolean;
  note: string | null;
};

export function buildPeople(rows: string[][], columns: ColumnMap, answers: AnswerMap): ImportedPerson[] {
  return markDuplicates(rows.map((row, index) => buildPerson(row, index, columns, answers)));
}

function buildPerson(
  row: string[],
  index: number,
  columns: ColumnMap,
  answers: AnswerMap,
): ImportedPerson {
  const cell = (field: Field) => {
    const column = columns[field];
    return column === null ? "" : (row[column] ?? "").trim();
  };
  const problems: string[] = [];
  const gender = answers.gender[cell("gender")];
  if (gender !== "M" && gender !== "F") problems.push("no gender");
  const ageText = cell("age");
  const age = /^\d{1,3}$/.test(ageText) ? Number(ageText) : NaN;
  if (!(age >= 16 && age <= 99)) problems.push("no valid age");
  const ageRanges = parseAgeRanges(cell("ageRange"));
  if (ageRanges.length === 0) problems.push("no preferred age range");
  const intent = answers.intent[cell("intent")] as Intent | undefined;
  if (!intent) problems.push("no answer for what brought them");
  const firstDate = cell("firstDate");
  if (!firstDate) problems.push("no first-date answer");
  const social = answers.social[cell("social")];
  if (!social) problems.push("no social-scenario answer");

  const id = `r${index + 1}`;
  const name = cell("name") || "(no name)";
  if (problems.length > 0) {
    return { id, name, participant: null, includedByDefault: false, note: `Can't seat: ${problems.join(", ")}` };
  }
  return {
    id,
    name,
    participant: {
      id,
      gender: gender as "M" | "F",
      age,
      ageRanges,
      intent: intent as Intent,
      firstDate,
      outgoing: social === "outgoing",
    },
    includedByDefault: true,
    note: null,
  };
}

// Same name twice is probably a resubmission, which usually corrects the earlier answers:
// the latest complete row stays ticked and the others start unticked. Different people can
// share a name, so these are only defaults.
function markDuplicates(people: ImportedPerson[]): ImportedPerson[] {
  const byName = new Map<string, number[]>();
  people.forEach((person, index) => {
    if (!person.participant) return;
    const key = normalize(person.name);
    byName.set(key, [...(byName.get(key) ?? []), index]);
  });
  const marked = people.slice();
  for (const indexes of byName.values()) {
    if (indexes.length < 2) continue;
    const keep = indexes[indexes.length - 1];
    for (const index of indexes) {
      marked[index] =
        index === keep
          ? { ...marked[index], note: "Another row has the same name" }
          : {
              ...marked[index],
              includedByDefault: false,
              note: "Possible duplicate: a later row has the same name",
            };
    }
  }
  return marked;
}
