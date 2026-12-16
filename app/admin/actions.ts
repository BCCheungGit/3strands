"use server";
import { requireAdmin } from "@/lib/dal";
import { generateSchedule, MatchingError, type Schedule } from "@/lib/matching";
import { parseSeatingRequest } from "@/lib/matching/request";

export type SeatingResult =
  | { status: "ok"; schedule: Schedule }
  | { status: "error"; message: string };

export async function generateSeating(input: unknown): Promise<SeatingResult> {
  await requireAdmin();
  try {
    const { participants, rounds } = parseSeatingRequest(input);
    return { status: "ok", schedule: generateSchedule(participants, { rounds }) };
  } catch (error) {
    if (error instanceof MatchingError) return { status: "error", message: error.message };
    throw error;
  }
}
