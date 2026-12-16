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

const LUMA_HEADERS = [
  "api_id",
  "name",
  "first_name",
  "last_name",
  "email",
  "phone_number",
  "created_at",
  "approval_status",
  "checked_in_at",
  "ticket_name",
  "What is your gender?",
  "Age",
  "What is your preferred age range for a match?",
  "What brought you to this event?",
  "What is your ideal first date?",
  "In a social scenario, which is most likely you?",
];

describe("guessColumns", () => {
  it("maps the Google Form sheet, finding name-tag letters by their values", () => {
    const rows = ["A", "B", "C", "AA"].map((label) => [label, ...Array(10).fill("x")]);
    expect(guessColumns(FORM_HEADERS, rows)).toEqual({
      name: 2,
      label: 0,
      gender: 10,
      age: 3,
      ageRange: 4,
      intent: 5,
      firstDate: 6,
      social: 8,
      status: null,
    });
  });

  it("maps a Luma guest export", () => {
    const rows = [Array(LUMA_HEADERS.length).fill("x")];
    expect(guessColumns(LUMA_HEADERS, rows)).toEqual({
      name: 1,
      label: null,
      gender: 10,
      age: 11,
      ageRange: 12,
      intent: 13,
      firstDate: 14,
      social: 15,
      status: 7,
    });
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
    label: null,
    gender: 1,
    age: 2,
    ageRange: 3,
    intent: 4,
    firstDate: 5,
    social: 6,
    status: 7,
  };
  const answers: AnswerMap = {
    gender: { Male: "M", Female: "F" },
    intent: { Meaningful: "meaningful", Open: "open" },
    social: { Out: "outgoing", Quiet: "quiet" },
  };

  it("builds participants and keeps names out of them", () => {
    const [ana] = buildPeople(
      [["Ana", "Female", "27", "26-29, 30-35", "Open", "Cafe", "Out", "approved"]],
      columns,
      answers,
    );
    expect(ana).toEqual({
      id: "r1",
      name: "Ana",
      label: "",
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

  it("explains rows it can't seat and unticks declined guests", () => {
    const [missing, declined] = buildPeople(
      [
        ["Bo", "Other", "", "", "Open", "", "Out", "approved"],
        ["Cy", "Male", "30", "30-35", "Meaningful", "Cafe", "Quiet", "declined"],
      ],
      columns,
      answers,
    );
    expect(missing.participant).toBeNull();
    expect(missing.note).toBe(
      "Can't seat: no gender, no valid age, no preferred age range, no first-date answer",
    );
    expect(declined.participant).not.toBeNull();
    expect(declined.includedByDefault).toBe(false);
    expect(declined.note).toBe("Status: declined");
  });
});
