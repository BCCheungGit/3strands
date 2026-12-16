import { describe, expect, it } from "vitest";
import { mulberry32 } from "./anneal";
import { generateSchedule, MatchingError, type Participant, type Schedule } from "./index";
import { planTables } from "./plan";
import type { Intent } from "./types";

// Answer pools shaped like real form responses; no real participant data.
const AGES = [24, 25, 25, 26, 27, 28, 28, 28, 29, 30, 32, 33, 35];
const AGE_RANGES: [number, number][][] = [
  [[21, 25], [26, 29]],
  [[26, 29], [30, 35]],
  [[26, 29]],
  [[21, 25]],
  [[21, 25], [26, 29], [30, 35]],
  [[30, 35]],
];
const INTENTS: Intent[] = ["meaningful", "meaningful", "meaningful", "open", "open", "friends"];
const DATES = ["cafe", "cafe", "cafe", "cafe", "pickleball", "pickleball", "board games", "concert"];

function synthetic(guys: number, girls: number, seed: number): Participant[] {
  const rng = mulberry32(seed);
  const pick = <T,>(pool: T[]): T => pool[Math.floor(rng() * pool.length)];
  return Array.from({ length: guys + girls }, (_, i) => ({
    id: `P${i + 1}`,
    gender: i < guys ? "M" : "F",
    age: pick(AGES),
    ageRanges: pick(AGE_RANGES),
    intent: pick(INTENTS),
    firstDate: pick(DATES),
    outgoing: rng() < 0.5,
  }));
}

function countRepeats(schedule: Schedule, people: Participant[]) {
  const gender = new Map(people.map((p) => [p.id, p.gender]));
  const met = new Map<string, number>();
  for (const round of schedule.rounds) {
    for (const table of round) {
      const seated = [...table.guys, ...table.girls];
      for (let i = 0; i < seated.length; i++) {
        for (let j = i + 1; j < seated.length; j++) {
          const key = [seated[i], seated[j]].sort().join("|");
          met.set(key, (met.get(key) ?? 0) + 1);
        }
      }
    }
  }
  let cross = 0;
  let same = 0;
  for (const [key, count] of met) {
    if (count < 2) continue;
    const [a, b] = key.split("|");
    if (gender.get(a) === gender.get(b)) same += count - 1;
    else cross += count - 1;
  }
  return { cross, same };
}

function expectValidSchedule(schedule: Schedule, people: Participant[], rounds: number) {
  const guys = people.filter((p) => p.gender === "M").length;
  const girls = people.length - guys;
  const plan = planTables(guys, girls);
  expect(schedule.rounds).toHaveLength(rounds);
  for (const round of schedule.rounds) {
    expect(round.map((t) => ({ guys: t.guys.length, girls: t.girls.length }))).toEqual(plan);
    const seated = round.flatMap((t) => [...t.guys, ...t.girls]).sort();
    expect(seated).toEqual(people.map((p) => p.id).sort());
    for (const table of round) {
      for (const id of table.guys) expect(people.find((p) => p.id === id)?.gender).toBe("M");
      for (const id of table.girls) expect(people.find((p) => p.id === id)?.gender).toBe("F");
    }
  }
  const repeats = countRepeats(schedule, people);
  expect(schedule.stats.crossRepeats).toBe(repeats.cross);
  expect(schedule.stats.sameGenderRepeats).toBe(repeats.same);
  const tableTotal = schedule.rounds.flat().reduce((sum, t) => sum + t.score, 0);
  expect(schedule.stats.score).toBeCloseTo(tableTotal, 6);
}

describe("generateSchedule", () => {
  // [guys, girls, rounds]; every case has at least 2 × rounds of each gender.
  it.each([
    [8, 8, 3],
    [8, 8, 4],
    [12, 12, 4],
    [22, 22, 3],
    [22, 22, 4],
    [13, 11, 3],
    [13, 11, 4],
    [11, 13, 4],
    [23, 22, 4],
    [30, 26, 3],
    [11, 11, 3],
    [7, 7, 3],
    [9, 9, 4],
    [11, 11, 4],
    [60, 60, 4],
  ])("seats %i guys / %i girls for %i rounds with no guy–girl repeats", (guys, girls, rounds) => {
    const people = synthetic(guys, girls, guys * 100 + girls);
    const schedule = generateSchedule(people, { rounds, seed: 42 });
    expectValidSchedule(schedule, people, rounds);
    expect(schedule.stats.crossRepeats).toBe(0);
  });

  it("avoids same-gender repeats at real event sizes", () => {
    for (const [guys, girls, rounds] of [
      [8, 8, 4],
      [9, 9, 4],
      [22, 22, 4],
      [13, 11, 4],
      [30, 26, 3],
    ]) {
      const people = synthetic(guys, girls, 7 * guys + girls);
      const schedule = generateSchedule(people, { rounds, seed: 1 });
      expect(schedule.stats.sameGenderRepeats, `${guys}/${girls} R=${rounds}`).toBe(0);
    }
  });

  it("is deterministic for a given seed", () => {
    const people = synthetic(22, 22, 5);
    const first = generateSchedule(people, { rounds: 3, seed: 123 });
    const second = generateSchedule(people, { rounds: 3, seed: 123 });
    expect(second).toEqual(first);
  });

  it("returns the seed it used when none is given", () => {
    const people = synthetic(8, 8, 9);
    const schedule = generateSchedule(people, { rounds: 3 });
    expect(Number.isInteger(schedule.seed)).toBe(true);
    expect(generateSchedule(people, { rounds: 3, seed: schedule.seed })).toEqual(schedule);
  });

  it("still seats everyone when the group is too small to avoid repeats", () => {
    const people = synthetic(4, 4, 3);
    const schedule = generateSchedule(people, { rounds: 3, seed: 1 });
    expectValidSchedule(schedule, people, 3);
    expect(schedule.stats.crossRepeats).toBeGreaterThan(0);
    expect(schedule.warnings.join(" ")).toMatch(/too small/);
  });

  it("handles a single table", () => {
    const people = synthetic(2, 1, 4);
    const schedule = generateSchedule(people, { rounds: 3, seed: 1 });
    expectValidSchedule(schedule, people, 3);
    expect(schedule.stats.crossRepeats).toBe(4);
  });

  it("rejects input it cannot seat", () => {
    expect(() => generateSchedule(synthetic(9, 4, 1), { rounds: 3 })).toThrow(MatchingError);
    const duplicated = synthetic(4, 4, 1).map((p) => ({ ...p, id: "same" }));
    expect(() => generateSchedule(duplicated, { rounds: 3 })).toThrow(/unique id/);
    expect(() => generateSchedule(synthetic(4, 4, 1), { rounds: 0 })).toThrow(/Rounds/);
  });
});
