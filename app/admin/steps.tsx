"use client";
import type { Schedule } from "@/lib/matching/types";
import type { Seat } from "./export";
import {
  ANSWER_CHOICES,
  FIELDS,
  type AnswerField,
  type AnswerMap,
  type ColumnMap,
  type Field,
  type ImportedPerson,
} from "./import";

const selectClass =
  "w-full border-b border-black bg-transparent py-2 text-lg outline-none focus-visible:border-brand-blue";

const ANSWER_TITLES: Record<AnswerField, string> = {
  gender: "Gender",
  intent: "What brought you",
  social: "Social scenario",
};

export function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`step-${number}`}>
      <h2 id={`step-${number}`} className="font-serif text-2xl font-bold sm:text-3xl">
        {number}. {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ColumnFields({
  headers,
  columns,
  onChange,
}: {
  headers: string[];
  columns: ColumnMap;
  onChange: (field: Field, column: number | null) => void;
}) {
  return (
    <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {FIELDS.map(({ key, title, required }) => (
        <label key={key} className="flex flex-col gap-1">
          <span className="text-lg">
            {title}
            {!required && <span className="text-black/60"> (optional)</span>}
          </span>
          <select
            className={selectClass}
            value={columns[key] ?? ""}
            onChange={(event) =>
              onChange(key, event.target.value === "" ? null : Number(event.target.value))
            }
          >
            <option value="">{required ? "Choose a column…" : "None"}</option>
            {headers.map((header, index) => (
              <option key={index} value={index}>
                {header || `Column ${index + 1}`}
              </option>
            ))}
          </select>
          {required && columns[key] === null && (
            <span className="text-base text-red-700">Required</span>
          )}
        </label>
      ))}
    </div>
  );
}

export function AnswerFields({
  values,
  answers,
  onChange,
}: {
  values: Record<AnswerField, string[]>;
  answers: AnswerMap;
  onChange: (field: AnswerField, value: string, choice: string) => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      {(Object.keys(values) as AnswerField[])
        .filter((field) => values[field].length > 0)
        .map((field) => (
          <fieldset key={field} className="flex flex-col gap-3">
            <legend className="mb-2 text-xl font-bold">{ANSWER_TITLES[field]}</legend>
            {values[field].map((value) => (
              <label key={value} className="grid items-center gap-2 sm:grid-cols-[1fr_16rem]">
                <span className="text-lg">{value}</span>
                <select
                  className={selectClass}
                  value={answers[field][value] ?? ""}
                  onChange={(event) => onChange(field, value, event.target.value)}
                >
                  <option value="">Choose…</option>
                  {ANSWER_CHOICES[field].map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.title}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        ))}
    </div>
  );
}

export function GuestList({
  people,
  isIncluded,
  onToggle,
}: {
  people: ImportedPerson[];
  isIncluded: (person: ImportedPerson) => boolean;
  onToggle: (person: ImportedPerson, included: boolean) => void;
}) {
  return (
    <ul className="max-h-96 overflow-y-auto border border-black">
      {people.map((person) => (
        <li key={person.id} className="border-b border-black/20 last:border-b-0">
          <label className="flex cursor-pointer items-start gap-3 px-4 py-2 has-[:disabled]:cursor-default">
            <input
              type="checkbox"
              className="mt-1.5 size-4 accent-black"
              checked={isIncluded(person)}
              disabled={!person.participant}
              onChange={(event) => onToggle(person, event.target.checked)}
            />
            <span className="flex flex-col">
              <span className="text-lg">
                {person.label && <span className="text-black/60">{person.label} · </span>}
                {person.name}
                {person.participant && (
                  <span className="text-black/60">
                    {" "}
                    · {person.participant.gender === "M" ? "Guy" : "Girl"}, {person.participant.age}
                  </span>
                )}
              </span>
              {person.note && <span className="text-base text-red-700">{person.note}</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function seatName(seat: Seat): string {
  return seat.label ? `${seat.label} · ${seat.name}` : seat.name;
}

export function SchedulePreview({
  schedule,
  seats,
}: {
  schedule: Schedule;
  seats: Map<string, Seat>;
}) {
  return (
    <div className="flex flex-col gap-10">
      {schedule.warnings.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 pl-6 text-lg">
          {schedule.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      {schedule.rounds.map((round, index) => (
        <section key={index} aria-label={`Round ${index + 1}`}>
          <h3 className="font-serif text-xl font-bold sm:text-2xl">Round {index + 1}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {round.map((table) => (
              <div key={table.table} className="border border-black p-4">
                <p className="font-bold">Table {table.table}</p>
                <ul className="mt-2 text-lg">
                  {[...table.guys, ...table.girls].map((id) => {
                    const seat = seats.get(id);
                    return <li key={id}>{seat ? seatName(seat) : id}</li>;
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
