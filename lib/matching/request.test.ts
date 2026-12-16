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
    expect(parsed).toEqual({ participants: [guest] });
  });

  it.each([
    ["no object", null],
    ["participants not a list", { participants: "lots" }],
    ["too many guests", { participants: Array(501).fill(guest) }],
    ["bad gender", { participants: [{ ...guest, gender: "X" }] }],
    ["fractional age", { participants: [{ ...guest, age: 27.5 }] }],
    ["reversed range", { participants: [{ ...guest, ageRanges: [[30, 26]] }] }],
    ["no ranges", { participants: [{ ...guest, ageRanges: [] }] }],
    ["unknown intent", { participants: [{ ...guest, intent: "fun" }] }],
    ["long first date", { participants: [{ ...guest, firstDate: "x".repeat(201) }] }],
    ["missing social", { participants: [{ ...guest, outgoing: "yes" }] }],
    ["long id", { participants: [{ ...guest, id: "x".repeat(65) }] }],
  ])("rejects %s", (_, input) => {
    expect(() => parseSeatingRequest(input)).toThrow(MatchingError);
  });
});
