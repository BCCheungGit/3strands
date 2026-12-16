import { mixScore, WEIGHTS } from "./score";
import type { TableShape } from "./types";

// Side 0 is guys, side 1 is girls. People are indexed 0..n-1 within their side.
export type Problem = {
  rounds: number;
  shapes: TableShape[];
  counts: [number, number];
  pair: Float64Array; // pair[guy * girls + girl]
  outgoing: [Uint8Array, Uint8Array];
};

// Tuned on synthetic groups of 16–120 and an anonymized 44-person sample: 0 cross repeats in
// 33/33 single attempts, ~330 ms at 120 people.
const SEARCH = {
  iterations: 2_000_000,
  startTemperature: 8,
  endTemperature: 0.1,
  // Soft penalties shape the walk; the best schedule is still picked by fewest cross repeats.
  crossRepeatPenalty: 20,
  sameRepeatPenalty: 15,
  maxTries: 5,
} as const;

type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seatsFor(shape: TableShape, side: number): number {
  return side === 0 ? shape.guys : shape.girls;
}

// tables[side][round][person] = table index
type Seating = Int32Array[][];

function randomSeating(problem: Problem, rng: Rng): Seating {
  const seating: Seating = [[], []];
  for (const side of [0, 1]) {
    for (let round = 0; round < problem.rounds; round++) {
      const seats: number[] = [];
      problem.shapes.forEach((shape, table) => {
        for (let i = 0; i < seatsFor(shape, side); i++) seats.push(table);
      });
      for (let i = seats.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [seats[i], seats[j]] = [seats[j], seats[i]];
      }
      seating[side].push(Int32Array.from(seats));
    }
  }
  return seating;
}

class SeatingState {
  readonly problem: Problem;
  readonly tableOf: Seating;
  readonly members: number[][][][]; // members[side][round][table] = people
  private readonly outgoingAt: Int32Array[]; // outgoingAt[round][table]
  private readonly crossMet: Uint8Array; // guy * girls + girl
  private readonly sameMet: [Uint8Array, Uint8Array]; // a * n + b, both orders
  score = 0;
  crossRepeats = 0;
  sameRepeats = 0;

  constructor(problem: Problem, seating: Seating) {
    this.problem = problem;
    this.tableOf = seating.map((side) => side.map((round) => round.slice()));
    const [guys, girls] = problem.counts;
    this.crossMet = new Uint8Array(guys * girls);
    this.sameMet = [new Uint8Array(guys * guys), new Uint8Array(girls * girls)];
    this.members = [[], []];
    this.outgoingAt = [];
    for (let round = 0; round < problem.rounds; round++) {
      for (const side of [0, 1]) {
        const lists: number[][] = problem.shapes.map(() => []);
        this.tableOf[side][round].forEach((table, person) => lists[table].push(person));
        this.members[side].push(lists);
      }
      this.outgoingAt.push(new Int32Array(problem.shapes.length));
    }
    this.recount();
  }

  private crossIndex(side: number, person: number, other: number): number {
    const girls = this.problem.counts[1];
    return side === 0 ? person * girls + other : other * girls + person;
  }

  private recount() {
    const { counts, pair, outgoing, shapes } = this.problem;
    const girls = counts[1];
    let score = 0;
    for (let round = 0; round < this.problem.rounds; round++) {
      shapes.forEach((shape, table) => {
        const guyList = this.members[0][round][table];
        const girlList = this.members[1][round][table];
        for (const guy of guyList) {
          for (const girl of girlList) {
            score += pair[guy * girls + girl];
            this.crossMet[guy * girls + girl]++;
          }
        }
        let outgoingHere = 0;
        for (const side of [0, 1]) {
          const list = this.members[side][round][table];
          const n = counts[side];
          for (let i = 0; i < list.length; i++) {
            outgoingHere += outgoing[side][list[i]];
            for (let j = i + 1; j < list.length; j++) {
              this.sameMet[side][list[i] * n + list[j]]++;
              this.sameMet[side][list[j] * n + list[i]]++;
            }
          }
        }
        this.outgoingAt[round][table] = outgoingHere;
        score += WEIGHTS.mix * mixScore(outgoingHere, shape.guys + shape.girls);
      });
    }
    this.score = score;
    this.crossRepeats = 0;
    for (const met of this.crossMet) if (met > 1) this.crossRepeats += met - 1;
    let same = 0;
    for (const side of [0, 1]) for (const met of this.sameMet[side]) if (met > 1) same += met - 1;
    this.sameRepeats = same / 2;
  }

  // Change in (score, crossRepeats, sameRepeats) from swapping a and b (same side, different
  // tables) in one round. O(table size).
  private pending = { score: 0, cross: 0, same: 0 };

  delta(round: number, side: number, a: number, b: number): number {
    const { pair, counts, outgoing, shapes } = this.problem;
    const girls = counts[1];
    const n = counts[side];
    const tableA = this.tableOf[side][round][a];
    const tableB = this.tableOf[side][round][b];
    const oppositeA = this.members[1 - side][round][tableA];
    const oppositeB = this.members[1 - side][round][tableB];
    const weight = (person: number, other: number) =>
      side === 0 ? pair[person * girls + other] : pair[other * girls + person];

    let score = 0;
    let cross = 0;
    let same = 0;
    for (const other of oppositeA) {
      score += weight(b, other) - weight(a, other);
      if (this.crossMet[this.crossIndex(side, a, other)] >= 2) cross--;
      if (this.crossMet[this.crossIndex(side, b, other)] >= 1) cross++;
    }
    for (const other of oppositeB) {
      score += weight(a, other) - weight(b, other);
      if (this.crossMet[this.crossIndex(side, b, other)] >= 2) cross--;
      if (this.crossMet[this.crossIndex(side, a, other)] >= 1) cross++;
    }
    const met = this.sameMet[side];
    for (const mate of this.members[side][round][tableA]) {
      if (mate === a) continue;
      if (met[a * n + mate] >= 2) same--;
      if (met[b * n + mate] >= 1) same++;
    }
    for (const mate of this.members[side][round][tableB]) {
      if (mate === b) continue;
      if (met[b * n + mate] >= 2) same--;
      if (met[a * n + mate] >= 1) same++;
    }
    const shift = outgoing[side][b] - outgoing[side][a];
    if (shift !== 0) {
      const sizeA = shapes[tableA].guys + shapes[tableA].girls;
      const sizeB = shapes[tableB].guys + shapes[tableB].girls;
      const outA = this.outgoingAt[round][tableA];
      const outB = this.outgoingAt[round][tableB];
      score +=
        WEIGHTS.mix *
        (mixScore(outA + shift, sizeA) -
          mixScore(outA, sizeA) +
          mixScore(outB - shift, sizeB) -
          mixScore(outB, sizeB));
    }
    this.pending = { score, cross, same };
    return score - SEARCH.crossRepeatPenalty * cross - SEARCH.sameRepeatPenalty * same;
  }

  // Applies the swap last passed to delta().
  apply(round: number, side: number, a: number, b: number) {
    const { counts, outgoing } = this.problem;
    const n = counts[side];
    const tableA = this.tableOf[side][round][a];
    const tableB = this.tableOf[side][round][b];
    for (const other of this.members[1 - side][round][tableA]) {
      this.crossMet[this.crossIndex(side, a, other)]--;
      this.crossMet[this.crossIndex(side, b, other)]++;
    }
    for (const other of this.members[1 - side][round][tableB]) {
      this.crossMet[this.crossIndex(side, b, other)]--;
      this.crossMet[this.crossIndex(side, a, other)]++;
    }
    const met = this.sameMet[side];
    const listA = this.members[side][round][tableA];
    const listB = this.members[side][round][tableB];
    for (const mate of listA) {
      if (mate === a) continue;
      met[a * n + mate]--;
      met[mate * n + a]--;
      met[b * n + mate]++;
      met[mate * n + b]++;
    }
    for (const mate of listB) {
      if (mate === b) continue;
      met[b * n + mate]--;
      met[mate * n + b]--;
      met[a * n + mate]++;
      met[mate * n + a]++;
    }
    const shift = outgoing[side][b] - outgoing[side][a];
    this.outgoingAt[round][tableA] += shift;
    this.outgoingAt[round][tableB] -= shift;
    listA[listA.indexOf(a)] = b;
    listB[listB.indexOf(b)] = a;
    this.tableOf[side][round][a] = tableB;
    this.tableOf[side][round][b] = tableA;
    this.score += this.pending.score;
    this.crossRepeats += this.pending.cross;
    this.sameRepeats += this.pending.same;
  }
}

function softScore(state: SeatingState): number {
  return state.score - SEARCH.sameRepeatPenalty * state.sameRepeats;
}

function isBetter(candidate: SeatingState, current: SeatingState): boolean {
  if (candidate.crossRepeats !== current.crossRepeats) {
    return candidate.crossRepeats < current.crossRepeats;
  }
  return softScore(candidate) > softScore(current);
}

// Keeps swapping until no single swap in any round improves the objective.
function hillClimb(state: SeatingState) {
  const { rounds, counts } = state.problem;
  let improved = true;
  while (improved) {
    improved = false;
    for (let round = 0; round < rounds; round++) {
      for (const side of [0, 1]) {
        for (let a = 0; a < counts[side]; a++) {
          for (let b = a + 1; b < counts[side]; b++) {
            if (state.tableOf[side][round][a] === state.tableOf[side][round][b]) continue;
            if (state.delta(round, side, a, b) > 1e-9) {
              state.apply(round, side, a, b);
              improved = true;
            }
          }
        }
      }
    }
  }
}

function annealOnce(problem: Problem, rng: Rng): SeatingState {
  const state = new SeatingState(problem, randomSeating(problem, rng));
  const { rounds, counts, shapes } = problem;
  // A side can only swap if it has two people at different tables.
  const movable = [0, 1].filter((side) => counts[side] >= 2);
  if (shapes.length < 2 || movable.length === 0) return state;
  const guyShare = counts[0] / (counts[0] + counts[1]);

  let best = { cross: state.crossRepeats, soft: softScore(state), seating: copy(state.tableOf) };
  const cooling = Math.pow(SEARCH.endTemperature / SEARCH.startTemperature, 1 / SEARCH.iterations);
  let temperature = SEARCH.startTemperature;
  for (let i = 0; i < SEARCH.iterations; i++, temperature *= cooling) {
    const round = Math.floor(rng() * rounds);
    const side = movable.length === 2 ? (rng() < guyShare ? 0 : 1) : movable[0];
    const n = counts[side];
    const a = Math.floor(rng() * n);
    let b = Math.floor(rng() * (n - 1));
    if (b >= a) b++;
    if (state.tableOf[side][round][a] === state.tableOf[side][round][b]) continue;
    const change = state.delta(round, side, a, b);
    if (change >= 0 || rng() < Math.exp(change / temperature)) {
      state.apply(round, side, a, b);
      const soft = softScore(state);
      if (state.crossRepeats < best.cross || (state.crossRepeats === best.cross && soft > best.soft)) {
        best = { cross: state.crossRepeats, soft, seating: copy(state.tableOf) };
      }
    }
  }

  const result = new SeatingState(problem, best.seating);
  hillClimb(result);
  return result;
}

function copy(seating: Seating): Seating {
  return seating.map((side) => side.map((round) => round.slice()));
}

// Anneals the whole schedule, retrying with derived seeds until nobody sits with anyone twice.
// Small groups can't avoid every repeat; they use all tries and keep the best attempt.
export function solve(problem: Problem, seed: number): SeatingState {
  let best: SeatingState | null = null;
  for (let attempt = 0; attempt < SEARCH.maxTries; attempt++) {
    const state = annealOnce(problem, mulberry32(seed + 7919 * attempt));
    if (!best || isBetter(state, best)) best = state;
    if (best.crossRepeats === 0 && best.sameRepeats === 0) break;
  }
  return best!;
}
