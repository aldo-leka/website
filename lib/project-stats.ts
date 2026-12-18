// The counts on the home page's project cards that do not come from an app store, written once a day on Jimmy-PC by
// ops/card-stats.py (card-stats.timer): Rogers Deep Value's Substack subscribers and DineMio's and RingBrio's paying
// customers. Only counts: a missing or broken number shows no stat on its card, never a zero.
export type ProjectStats = {
  rdvSubscribers: number | null;
  dineMioCustomers: number | null;
  ringBrioCustomers: number | null;
};

export const noProjectStats: ProjectStats = { rdvSubscribers: null, dineMioCustomers: null, ringBrioCustomers: null };

const whole = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;

const part = (raw: Record<string, unknown>, key: string) => {
  const value = raw[key];
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
};

export function parseProjectStats(raw: unknown): ProjectStats {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || (raw as Record<string, unknown>).version !== 1) {
    return noProjectStats;
  }
  const data = raw as Record<string, unknown>;
  return {
    rdvSubscribers: whole(part(data, "rogersDeepValue").subscribers),
    dineMioCustomers: whole(part(data, "dineMio").customers),
    ringBrioCustomers: whole(part(data, "ringBrio").customers),
  };
}
