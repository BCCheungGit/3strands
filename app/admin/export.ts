import type { Row, Sheet } from "write-excel-file/browser";
import type { Schedule } from "@/lib/matching/types";

export type Seat = { name: string; gender: "M" | "F" };

type DataSheet = { sheet: string; data: Row[]; columns: { width: number }[]; stickyRowsCount: number };

const GENDER = { M: "Guy", F: "Girl" } as const;

function header(titles: string[]): Row {
  return titles.map((value) => ({ value, fontWeight: "bold" as const }));
}

// One sheet per round (seating by table), plus "By person" for guests to find their tables.
// Names go in as plain text cells, so an attendee-typed "=…" is never run as a formula.
export function workbookSheets(schedule: Schedule, seats: Map<string, Seat>): DataSheet[] {
  const person = (id: string) => seats.get(id) as Seat;

  const roundSheets: DataSheet[] = schedule.rounds.map((round, index) => ({
    sheet: `Round ${index + 1}`,
    stickyRowsCount: 1,
    columns: [{ width: 8 }, { width: 28 }, { width: 8 }],
    data: [
      header(["Table", "Name", "Gender"]),
      ...round.flatMap((table) =>
        [...table.guys, ...table.girls].map((id) => {
          const seat = person(id);
          return [table.table, seat.name, GENDER[seat.gender]];
        }),
      ),
    ],
  }));

  const tableOf = new Map<string, number[]>();
  schedule.rounds.forEach((round, index) => {
    for (const table of round) {
      for (const id of [...table.guys, ...table.girls]) {
        const tables = tableOf.get(id) ?? [];
        tables[index] = table.table;
        tableOf.set(id, tables);
      }
    }
  });
  const everyone = [...tableOf.keys()].sort((a, b) => person(a).name.localeCompare(person(b).name));
  const roundTitles = schedule.rounds.map((_, index) => `Round ${index + 1}`);

  return [
    ...roundSheets,
    {
      sheet: "By person",
      stickyRowsCount: 1,
      columns: [{ width: 28 }, { width: 8 }, ...roundTitles.map(() => ({ width: 9 }))],
      data: [
        header(["Name", "Gender", ...roundTitles]),
        ...everyone.map((id) => {
          const seat = person(id);
          return [seat.name, GENDER[seat.gender], ...(tableOf.get(id) as number[])];
        }),
      ],
    },
  ];
}

export async function downloadWorkbook(sheets: Sheet<Blob>[], fileName: string) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  await writeExcelFile(sheets).toFile(fileName);
}
