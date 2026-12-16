import { describe, expect, it } from "vitest";
import { ageFit, FAR_AGE_PENALTY, mixScore, pairScore } from "./score";
import type { Participant } from "./types";

function person(overrides: Partial<Participant>): Participant {
  return {
    id: "x",
    gender: "M",
    age: 28,
    ageRanges: [[26, 29]],
    intent: "meaningful",
    firstDate: "cafe",
    outgoing: true,
    ...overrides,
  };
}

describe("ageFit", () => {
  const viewer = person({ ageRanges: [[26, 29]] });
  it.each([
    [27, 1],
    [26, 1],
    [25, 2 / 3],
    [31, 1 / 3],
    [32, 0],
    [40, 0],
  ])("age %i scores %d", (age, expected) => {
    expect(ageFit(viewer, person({ age }))).toBeCloseTo(expected);
  });

  it("uses the nearest of several ranges", () => {
    const multi = person({ ageRanges: [[21, 25], [30, 35]] });
    expect(ageFit(multi, person({ age: 28 }))).toBeCloseTo(1 / 3);
  });
});

describe("pairScore", () => {
  it("scores the worked example from the design", () => {
    const guy = person({ age: 28, ageRanges: [[26, 29]], intent: "meaningful", firstDate: "cafe" });
    const girl = person({
      gender: "F",
      age: 25,
      ageRanges: [[26, 29], [30, 35]],
      intent: "open",
      firstDate: "cafe",
    });
    // age 2/3 × 4 + intent 0.5 × 3 + date 2
    expect(pairScore(guy, girl)).toBeCloseTo(6.1667, 3);
  });

  it("penalizes a far age miss below any non-miss pair", () => {
    const guy = person({ age: 35, ageRanges: [[30, 35]] });
    const girl = person({ gender: "F", age: 24, ageRanges: [[21, 25]] });
    expect(pairScore(guy, girl)).toBe(3 + 2 - FAR_AGE_PENALTY);
  });

  it("ranks opposite intents lowest", () => {
    const guy = person({ intent: "meaningful" });
    const same = pairScore(guy, person({ gender: "F", intent: "meaningful" }));
    const near = pairScore(guy, person({ gender: "F", intent: "open" }));
    const far = pairScore(guy, person({ gender: "F", intent: "friends" }));
    expect(same - near).toBeCloseTo(1.5);
    expect(near - far).toBeCloseTo(1.5);
  });
});

describe("mixScore", () => {
  it.each([
    [2, 4, 1],
    [1, 4, 0.5],
    [0, 4, 0],
    [4, 4, 0],
    [1, 3, 1],
    [0, 3, 0],
    [2, 5, 1],
    [1, 5, 0.5],
  ])("%i outgoing of %i scores %d", (outgoing, size, expected) => {
    expect(mixScore(outgoing, size)).toBe(expected);
  });
});
