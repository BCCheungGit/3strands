"use client";
import { useMemo, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { planTables } from "@/lib/matching/plan";
import type { Schedule } from "@/lib/matching/types";
import { generateSeating } from "./actions";
import { downloadWorkbook, workbookSheets, type Seat } from "./export";
import {
  ANSWER_FIELDS,
  FIELDS,
  buildPeople,
  distinctAnswers,
  guessAnswer,
  guessColumns,
  type AnswerField,
  type AnswerMap,
  type ColumnMap,
  type Field,
  type ImportedPerson,
} from "./import";
import { readTable } from "./read-file";
import { AnswerFields, ColumnFields, GuestList, SchedulePreview, Step } from "./steps";
import { outlineButton } from "./ui";

const ROUND_OPTIONS = [3, 4] as const;
type Rounds = (typeof ROUND_OPTIONS)[number];

const labelFocusRing =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-blue";

const NO_ANSWERS: AnswerMap = { gender: {}, intent: {}, social: {} };

type Upload = { name: string; headers: string[]; rows: string[][] };

function describePlan(guys: number, girls: number): { ok: boolean; text: string } {
  try {
    const sizes = new Map<number, number>();
    for (const t of planTables(guys, girls)) {
      sizes.set(t.guys + t.girls, (sizes.get(t.guys + t.girls) ?? 0) + 1);
    }
    const parts = [...sizes].map(([size, count]) => `${count} of ${size}`);
    return { ok: true, text: `${guys} guys and ${girls} girls: tables ${parts.join(", ")}.` };
  } catch (error) {
    return { ok: false, text: error instanceof Error ? error.message : "These guests can't be seated." };
  }
}

export function AdminMatcher() {
  const [upload, setUpload] = useState<Upload | null>(null);
  const [fileError, setFileError] = useState("");
  const [columnChoices, setColumnChoices] = useState<Partial<ColumnMap>>({});
  const [answerChoices, setAnswerChoices] = useState<AnswerMap>(NO_ANSWERS);
  const [includeChoices, setIncludeChoices] = useState<Record<string, boolean>>({});
  const [rounds, setRounds] = useState<Rounds>(ROUND_OPTIONS[0]);
  const [result, setResult] = useState<{ schedule: Schedule; seats: Map<string, Seat> } | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const guessed = useMemo(() => upload && guessColumns(upload.headers), [upload]);
  const columns: ColumnMap | null = guessed && { ...guessed, ...columnChoices };

  const answerValues = Object.fromEntries(
    ANSWER_FIELDS.map((field) => [field, upload && columns ? distinctAnswers(upload.rows, columns[field]) : []]),
  ) as Record<AnswerField, string[]>;
  const answers = Object.fromEntries(
    ANSWER_FIELDS.map((field) => [
      field,
      Object.fromEntries(
        answerValues[field].flatMap((value) => {
          const choice = answerChoices[field][value] ?? guessAnswer(field, value);
          return choice ? [[value, choice]] : [];
        }),
      ),
    ]),
  ) as AnswerMap;

  const people = upload && columns ? buildPeople(upload.rows, columns, answers) : [];
  const isIncluded = (person: ImportedPerson) =>
    Boolean(person.participant) && (includeChoices[person.id] ?? person.includedByDefault);
  const included = people.filter(isIncluded);
  const guys = included.filter((p) => p.participant?.gender === "M").length;
  const plan = describePlan(guys, included.length - guys);
  const unseatable = people.filter((p) => !p.participant).length;

  const missingColumns = !columns || FIELDS.some((f) => columns[f.key] === null);
  const unmatchedAnswers = ANSWER_FIELDS.some((field) =>
    answerValues[field].some((value) => !answers[field][value]),
  );
  const blocker = !upload
    ? "Choose a file first."
    : missingColumns
      ? "Match every required column first."
      : unmatchedAnswers
        ? "Match every answer first."
        : !plan.ok
          ? plan.text
          : null;

  function resetResult() {
    setResult(null);
    setMessage("");
  }

  async function chooseFile(file: File | undefined) {
    resetResult();
    setUpload(null);
    setFileError("");
    setColumnChoices({});
    setAnswerChoices(NO_ANSWERS);
    setIncludeChoices({});
    if (!file) return;
    try {
      const [headers, ...rows] = await readTable(file);
      if (!headers || rows.length === 0) throw new Error("That file has no guest rows.");
      setUpload({ name: file.name, headers, rows });
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "Couldn't read that file.");
    }
  }

  function generate() {
    const seats = new Map(
      included.map((p) => [p.id, { name: p.name, gender: p.participant!.gender }]),
    );
    resetResult();
    startTransition(async () => {
      try {
        const response = await generateSeating({
          rounds,
          participants: included.map((p) => p.participant),
        });
        if (response.status === "ok") setResult({ schedule: response.schedule, seats });
        else setMessage(response.message);
      } catch {
        setMessage("Something went wrong. Please try again.");
      }
    });
  }

  async function download() {
    if (!result) return;
    const date = new Date().toISOString().slice(0, 10);
    await downloadWorkbook(workbookSheets(result.schedule, result.seats), `table-assignments-${date}.xlsx`);
  }

  let stepNumber = 0;
  const nextStep = () => ++stepNumber;

  return (
    <div className="mt-12 flex flex-col gap-12">
      <Step number={nextStep()} title="Upload guests">
        <p className="text-lg text-black/60">
          In Google Sheets, open the form responses and choose File → Download → Microsoft Excel or
          CSV, then choose that file here. It&apos;s read in your browser and isn&apos;t saved.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className={cn(outlineButton, labelFocusRing, "cursor-pointer")}>
            Choose file
            <input
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
          </label>
          <span className="text-lg">
            {upload ? `${upload.name} · ${upload.rows.length} rows` : "No file chosen"}
          </span>
        </div>
        {fileError && <p className="mt-4 text-lg text-red-700">{fileError}</p>}
      </Step>

      {upload && columns && (
        <Step number={nextStep()} title="Match columns">
          <p className="mb-6 text-lg text-black/60">
            Tell the matcher which column of your sheet holds each answer. It&apos;s guessed from
            the column titles; change any that are wrong.
          </p>
          <ColumnFields
            headers={upload.headers}
            columns={columns}
            onChange={(field: Field, column) => {
              resetResult();
              setIncludeChoices({});
              setColumnChoices((choices) => ({ ...choices, [field]: column }));
            }}
          />
        </Step>
      )}

      {upload && ANSWER_FIELDS.some((field) => answerValues[field].length > 0) && (
        <Step number={nextStep()} title="Match answers">
          <p className="mb-6 text-lg text-black/60">
            Every different answer in your sheet is listed on the left. Pick what each one means on
            the right so guests can be compared. These are guessed too; check them.
          </p>
          <AnswerFields
            values={answerValues}
            answers={answers}
            onChange={(field, value, choice) => {
              resetResult();
              setAnswerChoices((choices) => ({
                ...choices,
                [field]: { ...choices[field], [value]: choice || undefined },
              }));
            }}
          />
        </Step>
      )}

      {upload && !missingColumns && (
        <Step number={nextStep()} title="Guests">
          <p className={cn("text-lg", !plan.ok && "text-red-700")}>{plan.text}</p>
          {unseatable > 0 && (
            <p className="mt-1 text-lg text-red-700">
              {unseatable} {unseatable === 1 ? "row is" : "rows are"} missing answers and won&apos;t be
              seated.
            </p>
          )}
          <p className="mt-1 mb-4 text-lg text-black/60">Untick anyone who isn&apos;t coming.</p>
          <GuestList
            people={people}
            isIncluded={isIncluded}
            onToggle={(person, value) => {
              resetResult();
              setIncludeChoices((choices) => ({ ...choices, [person.id]: value }));
            }}
          />
        </Step>
      )}

      <Step number={nextStep()} title="Rounds">
        <fieldset className="flex gap-4">
          <legend className="sr-only">Number of rounds</legend>
          {ROUND_OPTIONS.map((option) => (
            <label
              key={option}
              className={cn(
                outlineButton,
                labelFocusRing,
                "cursor-pointer has-[:checked]:bg-black has-[:checked]:text-brand-cream",
              )}
            >
              <input
                type="radio"
                name="rounds"
                value={option}
                checked={rounds === option}
                onChange={() => {
                  resetResult();
                  setRounds(option);
                }}
                className="sr-only"
              />
              {option}
            </label>
          ))}
        </fieldset>
      </Step>

      <Step number={nextStep()} title="Generate tables">
        <button
          type="button"
          disabled={Boolean(blocker) || pending}
          onClick={generate}
          className={outlineButton}
        >
          {pending ? "Generating…" : "Generate"}
        </button>
        <p aria-live="polite" className="mt-4 min-h-7 text-lg">
          {message || (blocker && upload ? blocker : "")}
        </p>
      </Step>

      {result && (
        <Step number={nextStep()} title="Table assignments">
          <button type="button" onClick={download} className={cn(outlineButton, "mb-8")}>
            Download Excel file
          </button>
          <SchedulePreview schedule={result.schedule} seats={result.seats} />
        </Step>
      )}
    </div>
  );
}
