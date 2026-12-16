"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { outlineButton } from "./ui";

const ROUND_OPTIONS = [3, 4];

const labelFocusRing =
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-blue";

function Step({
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

export function AdminMatcher() {
  const [fileName, setFileName] = useState<string | null>(null);

  return (
    <div className="mt-12 flex flex-col gap-12">
      <Step number={1} title="Upload responses">
        <p className="text-lg text-black/60">
          Download the form responses sheet as CSV or Excel, then choose it here.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className={cn(outlineButton, labelFocusRing, "cursor-pointer")}>
            Choose file
            <input
              type="file"
              accept=".csv,.xlsx"
              className="sr-only"
              onChange={(event) => setFileName(event.target.files?.[0]?.name ?? null)}
            />
          </label>
          <span className="text-lg">{fileName ?? "No file chosen"}</span>
        </div>
      </Step>

      <Step number={2} title="Rounds">
        <fieldset className="flex gap-4">
          <legend className="sr-only">Number of rounds</legend>
          {ROUND_OPTIONS.map((rounds) => (
            <label
              key={rounds}
              className={cn(
                outlineButton,
                labelFocusRing,
                "cursor-pointer has-[:checked]:bg-black has-[:checked]:text-brand-cream",
              )}
            >
              <input
                type="radio"
                name="rounds"
                value={rounds}
                defaultChecked={rounds === ROUND_OPTIONS[0]}
                className="sr-only"
              />
              {rounds}
            </label>
          ))}
        </fieldset>
      </Step>

      <Step number={3} title="Generate tables">
        <button type="button" disabled className={outlineButton}>
          Generate
        </button>
        <p aria-live="polite" className="mt-4 min-h-7 text-lg">
          Matching isn&apos;t connected yet.
        </p>
      </Step>
    </div>
  );
}
