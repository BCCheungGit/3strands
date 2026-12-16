import { describe, expect, it } from "vitest";
import type { Schedule } from "@/lib/matching/types";
import { workbookSheets, type Seat } from "./export";

const schedule: Schedule = {
  seed: 1,
  stats: { score: 0, crossRepeats: 0, sameGenderRepeats: 0, farAgeMeetings: 0, peopleWithFarAgeMeeting: 0 },
  warnings: [],
  rounds: [
    [
      { table: 1, guys: ["g1", "g2"], girls: ["f1", "f2"], score: 0 },
      { table: 2, guys: ["g3"], girls: ["f3", "f4"], score: 0 },
    ],
    [
      { table: 1, guys: ["g1", "g3"], girls: ["f3", "f1"], score: 0 },
      { table: 2, guys: ["g2"], girls: ["f2", "f4"], score: 0 },
    ],
  ],
};

function seats(withLabels: boolean): Map<string, Seat> {
  const people: [string, string, string, "M" | "F"][] = [
    ["g1", "B", "Ben", "M"],
    ["g2", "AA", "Cal", "M"],
    ["g3", "C", "Dev", "M"],
    ["f1", "A", "Ana", "F"],
    ["f2", "D", "Eve", "F"],
    ["f3", "Z", "Fay", "F"],
    ["f4", "E", "Gia", "F"],
  ];
  return new Map(
    people.map(([id, label, name, gender]) => [id, { label: withLabels ? label : "", name, gender }]),
  );
}

const values = (rows: unknown[][]) =>
  rows.map((row) => row.map((cell) => (typeof cell === "object" && cell ? (cell as { value: unknown }).value : cell)));

describe("workbookSheets", () => {
  it("writes one sheet per round plus a by-person sheet", () => {
    const sheets = workbookSheets(schedule, seats(true));
    expect(sheets.map((s) => s.sheet)).toEqual(["Round 1", "Round 2", "By person"]);
    expect(sheets.every((s) => s.stickyRowsCount === 1)).toBe(true);
    expect(values(sheets[0].data)).toEqual([
      ["Table", "Label", "Name", "Gender"],
      [1, "B", "Ben", "Guy"],
      [1, "AA", "Cal", "Guy"],
      [1, "A", "Ana", "Girl"],
      [1, "D", "Eve", "Girl"],
      [2, "C", "Dev", "Guy"],
      [2, "Z", "Fay", "Girl"],
      [2, "E", "Gia", "Girl"],
    ]);
  });

  it("lists each guest's tables by label order A…Z, AA", () => {
    const byPerson = values(workbookSheets(schedule, seats(true))[2].data);
    expect(byPerson[0]).toEqual(["Label", "Name", "Gender", "Round 1", "Round 2"]);
    expect(byPerson.slice(1).map((row) => row[0])).toEqual(["A", "B", "C", "D", "E", "Z", "AA"]);
    expect(byPerson[1]).toEqual(["A", "Ana", "Girl", 1, 1]);
    expect(byPerson[7]).toEqual(["AA", "Cal", "Guy", 1, 2]);
  });

  it("drops the label column when there are no labels", () => {
    const sheets = workbookSheets(schedule, seats(false));
    expect(values(sheets[0].data)[0]).toEqual(["Table", "Name", "Gender"]);
    expect(values(sheets[2].data).slice(1).map((row) => row[0])).toEqual([
      "Ana", "Ben", "Cal", "Dev", "Eve", "Fay", "Gia",
    ]);
  });
});
