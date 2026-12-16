import { MatchingError, type TableShape } from "./types";

// Tables of 4 are always 2 guys + 2 girls. Each odd table absorbs one extra person of the
// larger gender: (3,2) or (2,1) for extra guys, (2,3) or (1,2) for extra girls. With unequal
// counts, 5-seat tables are preferred (everyone still meets two of the other gender). Equal odd
// counts get (2,1) + (1,2): with (3,2) + (2,3), groups of 14–30 couldn't avoid repeat meetings.
// Odd tables come last, so table numbers stay stable.
export function planTables(guys: number, girls: number): TableShape[] {
  if (guys + girls < 3) {
    throw new MatchingError("At least 3 people are needed to seat a table.");
  }
  if (guys > 2 * girls || girls > 2 * guys) {
    throw new MatchingError(
      `Can't seat ${guys} guys and ${girls} girls: one gender can be at most twice the other.`,
    );
  }
  if (guys < girls) {
    return planTables(girls, guys).map((shape) => ({ guys: shape.girls, girls: shape.guys }));
  }

  const extra = guys - girls;
  const fivesCap = Math.min(extra, 2 * girls - guys);
  // Largest count ≤ fivesCap with the same parity as `guys`, so the rest pair up into 2+2 tables.
  const fives = fivesCap - ((((fivesCap - guys) % 2) + 2) % 2);

  const fours = (count: number) => Array.from({ length: count }, () => ({ guys: 2, girls: 2 }));
  if (fives < 0) {
    // Only reachable with equal, odd counts.
    return [...fours((guys - 3) / 2), { guys: 2, girls: 1 }, { guys: 1, girls: 2 }];
  }
  return [
    ...fours((2 * girls - guys - fives) / 2),
    ...Array.from({ length: fives }, () => ({ guys: 3, girls: 2 })),
    ...Array.from({ length: extra - fives }, () => ({ guys: 2, girls: 1 })),
  ];
}
