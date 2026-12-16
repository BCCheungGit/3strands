import { MatchingError, type Intent, type Participant } from "./types";

// Generous ceilings that still keep a request small.
const MAX_PARTICIPANTS = 500;
const MAX_TEXT = 200;
const INTENTS: Intent[] = ["meaningful", "open", "friends"];

export type SeatingRequest = { rounds: 3 | 4; participants: Participant[] };

function fail(message: string): never {
  throw new MatchingError(message);
}

function isAge(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 120;
}

function parseParticipant(value: unknown, index: number): Participant {
  const where = `Guest ${index + 1}`;
  if (typeof value !== "object" || value === null) fail(`${where} is malformed.`);
  const p = value as Record<string, unknown>;
  if (typeof p.id !== "string" || p.id.length === 0 || p.id.length > 64) fail(`${where} has no id.`);
  if (p.gender !== "M" && p.gender !== "F") fail(`${where} has no gender.`);
  if (!isAge(p.age)) fail(`${where} has an invalid age.`);
  const ranges = p.ageRanges;
  if (
    !Array.isArray(ranges) ||
    ranges.length === 0 ||
    ranges.length > 10 ||
    !ranges.every(
      (r) => Array.isArray(r) && r.length === 2 && isAge(r[0]) && isAge(r[1]) && r[0] <= r[1],
    )
  ) {
    fail(`${where} has an invalid preferred age range.`);
  }
  if (!INTENTS.includes(p.intent as Intent)) fail(`${where} has no answer for what brought them.`);
  if (typeof p.firstDate !== "string" || p.firstDate.length > MAX_TEXT) {
    fail(`${where} has an invalid first-date answer.`);
  }
  if (typeof p.outgoing !== "boolean") fail(`${where} has no social-scenario answer.`);
  return {
    id: p.id,
    gender: p.gender,
    age: p.age,
    ageRanges: (ranges as [number, number][]).map(([low, high]) => [low, high]),
    intent: p.intent as Intent,
    firstDate: p.firstDate,
    outgoing: p.outgoing,
  };
}

// Validates untrusted input from the admin page before it reaches the matcher.
export function parseSeatingRequest(input: unknown): SeatingRequest {
  if (typeof input !== "object" || input === null) fail("Malformed request.");
  const { rounds, participants } = input as Record<string, unknown>;
  if (rounds !== 3 && rounds !== 4) fail("Choose 3 or 4 rounds.");
  if (!Array.isArray(participants)) fail("Malformed request.");
  if (participants.length > MAX_PARTICIPANTS) {
    fail(`At most ${MAX_PARTICIPANTS} guests can be seated at once.`);
  }
  return { rounds, participants: participants.map(parseParticipant) };
}
