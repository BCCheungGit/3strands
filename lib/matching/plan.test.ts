import { describe, expect, it } from "vitest";
import { planTables } from "./plan";
import { MatchingError, type TableShape } from "./types";

const SHAPES = ["2,2", "3,2", "2,3", "2,1", "1,2"] as const;

function countShapes(plan: TableShape[]): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(SHAPES.map((s) => [s, 0]));
  for (const { guys, girls } of plan) counts[`${guys},${girls}`]++;
  return counts;
}

// Exhaustive search: fewest odd tables, then fewest 3-seat tables (most for equal counts).
function bruteForce(guys: number, girls: number): Record<string, number> | null {
  const threesRank = (threes: number) => (guys === girls ? -threes : threes);
  let best: { odd: number; threes: number; counts: Record<string, number> } | null = null;
  for (let b = 0; 3 * b <= guys; b++)
    for (let d = 0; 3 * b + 2 * d <= guys; d++)
      for (let c = 0; 3 * b + 2 * d + 2 * c <= guys; c++)
        for (let e = 0; 3 * b + 2 * d + 2 * c + e <= guys; e++) {
          const guysLeft = guys - 3 * b - 2 * d - 2 * c - e;
          const girlsLeft = girls - 2 * b - d - 3 * c - 2 * e;
          if (guysLeft < 0 || guysLeft !== girlsLeft || guysLeft % 2) continue;
          const odd = b + c + d + e;
          const threes = d + e;
          if (
            !best ||
            odd < best.odd ||
            (odd === best.odd && threesRank(threes) < threesRank(best.threes))
          ) {
            best = {
              odd,
              threes,
              counts: { "2,2": guysLeft / 2, "3,2": b, "2,3": c, "2,1": d, "1,2": e },
            };
          }
        }
  return best && best.counts;
}

describe("planTables", () => {
  it("matches exhaustive search for every group up to 30 + 30", () => {
    for (let guys = 0; guys <= 30; guys++) {
      for (let girls = 0; girls <= 30; girls++) {
        const expected = guys + girls >= 3 ? bruteForce(guys, girls) : null;
        if (expected) {
          expect(countShapes(planTables(guys, girls)), `${guys}/${girls}`).toEqual(expected);
        } else {
          expect(() => planTables(guys, girls), `${guys}/${girls}`).toThrow(MatchingError);
        }
      }
    }
  });

  it.each([
    [24, 24, { "2,2": 12 }],
    [23, 22, { "2,2": 10, "3,2": 1 }],
    [13, 11, { "2,2": 4, "3,2": 1, "2,1": 1 }],
    [30, 26, { "2,2": 9, "3,2": 4 }],
    [11, 11, { "2,2": 4, "2,1": 1, "1,2": 1 }],
    [7, 7, { "2,2": 2, "2,1": 1, "1,2": 1 }],
    [3, 3, { "2,1": 1, "1,2": 1 }],
    [11, 13, { "2,2": 4, "2,3": 1, "1,2": 1 }],
  ])("plans %i guys / %i girls", (guys, girls, expected) => {
    const plan = planTables(guys, girls);
    expect(countShapes(plan)).toEqual({ ...Object.fromEntries(SHAPES.map((s) => [s, 0])), ...expected });
    expect(plan.reduce((sum, t) => sum + t.guys, 0)).toBe(guys);
    expect(plan.reduce((sum, t) => sum + t.girls, 0)).toBe(girls);
  });

  it("lists 2+2 tables before odd ones", () => {
    expect(planTables(13, 11).map((t) => t.guys + t.girls)).toEqual([4, 4, 4, 4, 5, 3]);
    expect(planTables(7, 7).map((t) => t.guys + t.girls)).toEqual([4, 4, 3, 3]);
  });

  it("rejects more than twice as many of one gender", () => {
    expect(() => planTables(9, 4)).toThrow(/at most twice/);
    expect(() => planTables(4, 9)).toThrow(/at most twice/);
  });
});
