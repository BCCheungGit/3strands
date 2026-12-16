const MAX_FILE_BYTES = 5 * 1024 * 1024;

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}

// Reads the first sheet of a CSV or XLSX file into trimmed rows, dropping blank rows.
// Parsing libraries are loaded on demand so they stay out of the page's initial bundle.
export async function readTable(file: File): Promise<string[][]> {
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is larger than 5 MB.");
  let rows: unknown[][];
  try {
    if (file.name.toLowerCase().endsWith(".xlsx")) {
      const { readSheet } = await import("read-excel-file/universal-single-thread");
      rows = await readSheet(file);
    } else {
      const { default: Papa } = await import("papaparse");
      rows = Papa.parse<string[]>(await file.text(), { skipEmptyLines: "greedy" }).data;
    }
  } catch {
    throw new Error("Couldn't read that file. Choose a CSV or Excel (.xlsx) file.");
  }
  return rows.map((row) => row.map(cellText)).filter((row) => row.some(Boolean));
}
