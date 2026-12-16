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

const seats = new Map<string, Seat>([
  ["g1", { name: "Ben", gender: "M" }],
  ["g2", { name: "Cal", gender: "M" }],
  ["g3", { name: "Dev", gender: "M" }],
  ["f1", { name: "Ana", gender: "F" }],
  ["f2", { name: "Eve", gender: "F" }],
  ["f3", { name: "Fay", gender: "F" }],
  ["f4", { name: "Gia", gender: "F" }],
]);

const values = (rows: unknown[][]) =>
  rows.map((row) => row.map((cell) => (typeof cell === "object" && cell ? (cell as { value: unknown }).value : cell)));

describe("workbookSheets", () => {
  it("writes one sheet per round plus a by-person sheet", () => {
    const sheets = workbookSheets(schedule, seats);
    expect(sheets.map((s) => s.sheet)).toEqual(["Round 1", "Round 2", "By person"]);
    expect(sheets.every((s) => s.stickyRowsCount === 1)).toBe(true);
    expect(values(sheets[0].data)).toEqual([
      ["Table", "Name", "Gender"],
      [1, "Ben", "Guy"],
      [1, "Cal", "Guy"],
      [1, "Ana", "Girl"],
      [1, "Eve", "Girl"],
      [2, "Dev", "Guy"],
      [2, "Fay", "Girl"],
      [2, "Gia", "Girl"],
    ]);
  });

  it("lists each guest's tables, sorted by name", () => {
    const byPerson = values(workbookSheets(schedule, seats)[2].data);
    expect(byPerson[0]).toEqual(["Name", "Gender", "Round 1", "Round 2"]);
    expect(byPerson.slice(1).map((row) => row[0])).toEqual(["Ana", "Ben", "Cal", "Dev", "Eve", "Fay", "Gia"]);
    expect(byPerson[1]).toEqual(["Ana", "Girl", 1, 1]);
    expect(byPerson[3]).toEqual(["Cal", "Guy", 1, 2]);
  });
});
