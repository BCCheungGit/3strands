import type { Intent, Participant } from "./types";

// Organizer priority order: age, then intent, then first date, then social mix.
export const WEIGHTS = { age: 4, intent: 3, date: 2, mix: 4 } as const;

// Bigger than the best possible pair score (9), so a far age miss never pays off.
export const FAR_AGE_PENALTY = 10;

// Age credit falls to zero this many years outside someone's preferred ranges.
const AGE_FALLOFF_YEARS = 3;

const INTENT_LEVEL: Record<Intent, number> = { friends: 0, open: 1, meaningful: 2 };

function yearsOutside(age: number, ranges: [number, number][]): number {
  let nearest = Infinity;
  for (const [low, high] of ranges) {
    const distance = age < low ? low - age : age > high ? age - high : 0;
    nearest = Math.min(nearest, distance);
  }
  return nearest;
}

// How well `other`'s age fits `viewer`'s preferred ranges: 1 inside, falling to 0.
export function ageFit(viewer: Participant, other: Participant): number {
  return Math.max(0, 1 - yearsOutside(other.age, viewer.ageRanges) / AGE_FALLOFF_YEARS);
}

export function ageScore(guy: Participant, girl: Participant): number {
  return ageFit(guy, girl) * ageFit(girl, guy);
}

export function pairScore(guy: Participant, girl: Participant): number {
  const age = ageScore(guy, girl);
  const intent = 1 - Math.abs(INTENT_LEVEL[guy.intent] - INTENT_LEVEL[girl.intent]) / 2;
  const date = guy.firstDate === girl.firstDate ? 1 : 0;
  return (
    WEIGHTS.age * age +
    WEIGHTS.intent * intent +
    WEIGHTS.date * date -
    (age === 0 ? FAR_AGE_PENALTY : 0)
  );
}

// 1 when a table splits evenly between outgoing and quieter people, 0 when everyone is alike.
export function mixScore(outgoing: number, tableSize: number): number {
  return Math.min(outgoing, tableSize - outgoing) / Math.floor(tableSize / 2);
}
