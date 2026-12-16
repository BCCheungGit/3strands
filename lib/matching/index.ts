import "server-only";
import { solve, type Problem } from "./anneal";
import { planTables } from "./plan";
import { ageScore, mixScore, pairScore, WEIGHTS } from "./score";
import { MatchingError, type Participant, type Schedule, type SeatedTable } from "./types";

export { MatchingError };
export type { Participant, Schedule, SeatedTable } from "./types";

export function generateSchedule(
  participants: Participant[],
  options: { rounds: number; seed?: number },
): Schedule {
  const { rounds } = options;
  if (!Number.isInteger(rounds) || rounds < 1) {
    throw new MatchingError("Rounds must be a whole number of at least 1.");
  }
  const ids = new Set(participants.map((p) => p.id));
  if (ids.size !== participants.length) {
    throw new MatchingError("Every participant needs a unique id.");
  }

  const guys = participants.filter((p) => p.gender === "M");
  const girls = participants.filter((p) => p.gender === "F");
  const shapes = planTables(guys.length, girls.length);

  const pair = new Float64Array(guys.length * girls.length);
  guys.forEach((guy, g) =>
    girls.forEach((girl, f) => {
      pair[g * girls.length + f] = pairScore(guy, girl);
    }),
  );
  const problem: Problem = {
    rounds,
    shapes,
    counts: [guys.length, girls.length],
    pair,
    outgoing: [
      Uint8Array.from(guys, (p) => (p.outgoing ? 1 : 0)),
      Uint8Array.from(girls, (p) => (p.outgoing ? 1 : 0)),
    ],
  };

  const seed = options.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  const state = solve(problem, seed);

  const farAgePeople = new Set<string>();
  let farAgeMeetings = 0;
  let total = 0;
  const schedule: SeatedTable[][] = [];
  for (let round = 0; round < rounds; round++) {
    schedule.push(
      shapes.map((shape, table) => {
        const tableGuys = state.members[0][round][table].map((g) => guys[g]);
        const tableGirls = state.members[1][round][table].map((f) => girls[f]);
        let score = 0;
        for (const guy of tableGuys) {
          for (const girl of tableGirls) {
            score += pairScore(guy, girl);
            if (ageScore(guy, girl) === 0) {
              farAgeMeetings++;
              farAgePeople.add(guy.id).add(girl.id);
            }
          }
        }
        const outgoing = [...tableGuys, ...tableGirls].filter((p) => p.outgoing).length;
        score += WEIGHTS.mix * mixScore(outgoing, shape.guys + shape.girls);
        total += score;
        return {
          table: table + 1,
          guys: tableGuys.map((p) => p.id),
          girls: tableGirls.map((p) => p.id),
          score,
        };
      }),
    );
  }

  const stats = {
    score: total,
    crossRepeats: state.crossRepeats,
    sameGenderRepeats: state.sameRepeats,
    farAgeMeetings,
    peopleWithFarAgeMeeting: farAgePeople.size,
  };
  return { seed, rounds: schedule, stats, warnings: describe(stats, rounds) };
}

function describe(stats: Schedule["stats"], rounds: number): string[] {
  const warnings: string[] = [];
  if (stats.crossRepeats > 0) {
    warnings.push(
      `${stats.crossRepeats} guy–girl meeting(s) repeat: the group is too small for ${rounds} rounds without repeats.`,
    );
  }
  if (stats.sameGenderRepeats > 0) {
    warnings.push(`${stats.sameGenderRepeats} same-gender pair(s) sit together more than once.`);
  }
  if (stats.peopleWithFarAgeMeeting > 0) {
    warnings.push(
      `${stats.peopleWithFarAgeMeeting} people sit with someone 3+ years outside their preferred age range at least once.`,
    );
  }
  return warnings;
}
