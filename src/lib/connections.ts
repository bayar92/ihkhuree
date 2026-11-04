import type { Prisma } from "@prisma/client";
import {
  deriveMatchStatus,
  deriveRequestStatus,
  type Answer,
} from "@/lib/connection-schema";

type Tx = Prisma.TransactionClient;

/** Re-compute a request's status from its matches (call inside a transaction). */
export async function syncRequestStatus(tx: Tx, requestId: string) {
  const request = await tx.connectionRequest.findUnique({
    where: { id: requestId },
    select: { status: true, matches: { select: { status: true } } },
  });
  if (!request) return;
  const status = deriveRequestStatus(request.status, request.matches);
  if (status !== request.status) {
    await tx.connectionRequest.update({
      where: { id: requestId },
      data: { status },
    });
  }
}

/**
 * Record one side's answer on a still-open match and settle the match status.
 *
 * The answer is written with a conditional update (only while the match is
 * "proposed" and that side is still "pending"), then the row is re-read before
 * deriving the status. Two sides answering at the same moment therefore can't
 * overwrite each other with a stale view of the other's answer.
 * Returns the request id, or null if nothing changed.
 */
export async function applyAnswer(
  tx: Tx,
  matchId: string,
  side: "requesterResponse" | "targetResponse",
  answer: "accepted" | "declined",
): Promise<string | null> {
  const changed = await tx.match.updateMany({
    where: { id: matchId, status: "proposed", [side]: "pending" },
    data: { [side]: answer },
  });
  if (changed.count === 0) return null;

  const match = await tx.match.findUniqueOrThrow({ where: { id: matchId } });
  const status = deriveMatchStatus(
    match.requesterResponse as Answer,
    match.targetResponse as Answer,
  );
  if (status !== match.status) {
    await tx.match.update({ where: { id: matchId }, data: { status } });
  }
  await syncRequestStatus(tx, match.requestId);
  return match.requestId;
}
