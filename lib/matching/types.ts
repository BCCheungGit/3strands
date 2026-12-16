// Every event runs four rounds.
export const ROUNDS = 4;

export type Gender = "M" | "F";

export type Intent = "meaningful" | "open" | "friends";

export type Participant = {
  id: string;
  gender: Gender;
  age: number;
  // Inclusive ranges this person wants to meet, e.g. [[26, 29], [30, 35]].
  ageRanges: [number, number][];
  intent: Intent;
  firstDate: string;
  // Answered "making my rounds" to the social-scenario question.
  outgoing: boolean;
};

export type TableShape = { guys: number; girls: number };

export type SeatedTable = {
  table: number;
  guys: string[];
  girls: string[];
  score: number;
};

export type ScheduleStats = {
  score: number;
  crossRepeats: number;
  sameGenderRepeats: number;
  farAgeMeetings: number;
  peopleWithFarAgeMeeting: number;
};

export type Schedule = {
  seed: number;
  rounds: SeatedTable[][];
  stats: ScheduleStats;
  warnings: string[];
};

export class MatchingError extends Error {
  name = "MatchingError";
}
