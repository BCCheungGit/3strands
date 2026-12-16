import { describe, expect, it } from "vitest";
import { parseSeatingRequest } from "./request";
import { MatchingError } from "./types";

const guest = {
  id: "r1",
  gender: "F",
  age: 27,
  ageRanges: [[26, 29]],
  intent: "open",
  firstDate: "Cafe",
  outgoing: true,
};

describe("parseSeatingRequest", () => {
  it("accepts a valid request and drops unknown fields", () => {
    const parsed = parseSeatingRequest({
      rounds: 3,
      participants: [{ ...guest, name: "Ana", email: "ana@example.com" }],
      extra: true,
    });
    expect(parsed).toEqual({ rounds: 3, participants: [guest] });
  });

  it.each([
    ["no object", null],
    ["5 rounds", { rounds: 5, participants: [guest] }],
    ["participants not a list", { rounds: 3, participants: "lots" }],
    ["too many guests", { rounds: 3, participants: Array(501).fill(guest) }],
    ["bad gender", { rounds: 3, participants: [{ ...guest, gender: "X" }] }],
    ["fractional age", { rounds: 3, participants: [{ ...guest, age: 27.5 }] }],
    ["reversed range", { rounds: 3, participants: [{ ...guest, ageRanges: [[30, 26]] }] }],
    ["no ranges", { rounds: 3, participants: [{ ...guest, ageRanges: [] }] }],
    ["unknown intent", { rounds: 3, participants: [{ ...guest, intent: "fun" }] }],
    ["long first date", { rounds: 3, participants: [{ ...guest, firstDate: "x".repeat(201) }] }],
    ["missing social", { rounds: 3, participants: [{ ...guest, outgoing: "yes" }] }],
    ["long id", { rounds: 3, participants: [{ ...guest, id: "x".repeat(65) }] }],
  ])("rejects %s", (_, input) => {
    expect(() => parseSeatingRequest(input)).toThrow(MatchingError);
  });
});
