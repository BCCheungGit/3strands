import { describe, expect, it } from "vitest";
import {
  buildPeople,
  guessAnswer,
  guessColumns,
  parseAgeRanges,
  type AnswerMap,
  type ColumnMap,
} from "./import";

// Headers copied from the old Google Form sheet, stray spaces included, plus the new Gender question.
const FORM_HEADERS = [
  "Column 9",
  "Timestamp",
  "Name",
  "Age",
  " What is your preferred age range for a match? ",
  "What brought you to this event? ",
  "What is your ideal first date?",
  "How would your friend describe you in three traits? ",
  "In a social scenario, which is most likely you? ",
  "How did you find out about this event? ",
  "Gender",
];

describe("guessColumns", () => {
  it("maps the form responses sheet", () => {
    expect(guessColumns(FORM_HEADERS)).toEqual({
      name: 2,
      gender: 10,
      age: 3,
      ageRange: 4,
      intent: 5,
      firstDate: 6,
      social: 8,
    });
  });

  it("leaves a field unmatched when no header fits", () => {
    expect(guessColumns(["Timestamp", "Name"]).gender).toBeNull();
  });
});

describe("guessAnswer", () => {
  it.each([
    ["gender", "Male", "M"],
    ["gender", "Man", "M"],
    ["gender", "Female", "F"],
    ["gender", "Woman", "F"],
    ["gender", "Prefer not to say", null],
    ["intent", "I’m looking intentionally for a meaningful connection 💘", "meaningful"],
    ["intent", "I’m open to meeting potential matches 👀", "open"],
    ["intent", "I’m here to meet new people and friends in the city, no pressure 🤝", "friends"],
    ["social", "I’m having a good time and making my rounds greeting people", "outgoing"],
    ["social", "I’m on the sidelines and having lowkey conversations", "quiet"],
    ["social", "Quietly planning my escape", "quiet"],
  ] as const)("%s: %s → %s", (field, answer, expected) => {
    expect(guessAnswer(field, answer)).toBe(expected);
  });
});

describe("parseAgeRanges", () => {
  it.each([
    ["21-25, 26-29", [[21, 25], [26, 29]]],
    ["21–25; 30 - 35", [[21, 25], [30, 35]]],
    ["26 to 29", [[26, 29]]],
    ["36+", [[36, 120]]],
    ["", []],
    ["no preference", []],
  ])("%s", (text, expected) => {
    expect(parseAgeRanges(text)).toEqual(expected);
  });
});

describe("buildPeople", () => {
  const columns: ColumnMap = {
    name: 0,
    gender: 1,
    age: 2,
    ageRange: 3,
    intent: 4,
    firstDate: 5,
    social: 6,
  };
  const answers: AnswerMap = {
    gender: { Male: "M", Female: "F" },
    intent: { Meaningful: "meaningful", Open: "open" },
    social: { Out: "outgoing", Quiet: "quiet" },
  };
  const row = (name: string, age = "27") => [name, "Female", age, "26-29", "Open", "Cafe", "Out"];

  it("builds participants and keeps names out of them", () => {
    const [ana] = buildPeople(
      [["Ana", "Female", "27", "26-29, 30-35", "Open", "Cafe", "Out"]],
      columns,
      answers,
    );
    expect(ana).toEqual({
      id: "r1",
      name: "Ana",
      includedByDefault: true,
      note: null,
      participant: {
        id: "r1",
        gender: "F",
        age: 27,
        ageRanges: [[26, 29], [30, 35]],
        intent: "open",
        firstDate: "Cafe",
        outgoing: true,
      },
    });
  });

  it("explains rows it can't seat", () => {
    const [missing] = buildPeople([["Bo", "Other", "", "", "Open", "", "Out"]], columns, answers);
    expect(missing.participant).toBeNull();
    expect(missing.includedByDefault).toBe(false);
    expect(missing.note).toBe(
      "Can't seat: no gender, no valid age, no preferred age range, no first-date answer",
    );
  });

  it("keeps the latest row of a repeated name ticked and unticks the earlier ones", () => {
    const people = buildPeople([row("Ana Lee"), row("Bo"), row(" ana  LEE ")], columns, answers);
    expect(people.map((p) => [p.includedByDefault, p.note])).toEqual([
      [false, "Possible duplicate: a later row has the same name"],
      [true, null],
      [true, "Another row has the same name"],
    ]);
  });

  it("keeps the earlier row when the later one can't be seated", () => {
    const [first, second] = buildPeople([row("Ana"), row("Ana", "")], columns, answers);
    expect(first.includedByDefault).toBe(true);
    expect(first.note).toBeNull();
    expect(second.participant).toBeNull();
  });
});
