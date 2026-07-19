import type { DrawWeightProfile } from "@/lib/domain";

export type DrawComputation = {
  selectedKeys: string[];
  before: Record<string, number>;
  after: Record<string, number>;
};

const BASE_WEIGHT = 1;
const MIN_WEIGHT = 0.2;
const DAILY_RECOVERY = 0.12;

export function drawOne(args: {
  participantKeys: string[];
  currentProfiles: Map<string, DrawWeightProfile>;
  now: Date;
}) {
  const recovered = recoverProfiles(args);
  const before = Object.fromEntries(
    Array.from(recovered.entries()).map(([key, value]) => [key, value.weight]),
  );
  const selected = pickWeighted(before);
  const after = dropSelectedAndNormalize(before, selected);
  return {
    selectedKeys: [selected],
    before,
    after,
  } satisfies DrawComputation;
}

export function drawOnePerBucket(args: {
  buckets: string[][];
  currentProfiles: Map<string, DrawWeightProfile>;
  now: Date;
}) {
  const profiles = new Map(args.currentProfiles);
  const before: Record<string, number> = {};
  const selectedKeys: string[] = [];

  for (const bucket of args.buckets) {
    const result = drawOne({
      participantKeys: bucket,
      currentProfiles: profiles,
      now: args.now,
    });

    selectedKeys.push(...result.selectedKeys);
    Object.assign(before, result.before);

    for (const [key, weight] of Object.entries(result.after)) {
      profiles.set(key, {
        key,
        weight,
        lastUpdatedAt: args.now.toISOString(),
        lastDrawAt: result.selectedKeys.includes(key)
          ? args.now.toISOString()
          : profiles.get(key)?.lastDrawAt ?? null,
      });
    }
  }

  return {
    selectedKeys,
    before,
    after: Object.fromEntries(
      Array.from(profiles.entries()).map(([key, value]) => [key, value.weight]),
    ),
  } satisfies DrawComputation;
}

function recoverProfiles(args: {
  participantKeys: string[];
  currentProfiles: Map<string, DrawWeightProfile>;
  now: Date;
}) {
  const next = new Map<string, DrawWeightProfile>();

  for (const key of args.participantKeys) {
    const current = args.currentProfiles.get(key);
    if (!current) {
      next.set(key, {
        key,
        weight: BASE_WEIGHT,
        lastUpdatedAt: args.now.toISOString(),
        lastDrawAt: null,
      });
      continue;
    }

    const lastUpdatedAt = new Date(current.lastUpdatedAt);
    const diffMs = args.now.getTime() - lastUpdatedAt.getTime();
    const elapsedDays = Math.max(0, Math.floor(diffMs / 86400000));
    const recoveredWeight = clamp(
      current.weight + elapsedDays * DAILY_RECOVERY,
      MIN_WEIGHT,
      BASE_WEIGHT,
    );

    next.set(key, {
      ...current,
      weight: recoveredWeight,
      lastUpdatedAt: args.now.toISOString(),
    });
  }

  return next;
}

function pickWeighted(weights: Record<string, number>) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  let cursor = Math.random() * total;

  for (const [key, value] of entries) {
    cursor -= value;
    if (cursor <= 0) {
      return key;
    }
  }

  return entries[entries.length - 1]?.[0] ?? "";
}

function dropSelectedAndNormalize(
  before: Record<string, number>,
  selected: string,
) {
  const next = Object.fromEntries(
    Object.entries(before).map(([key, value]) => [
      key,
      key === selected ? MIN_WEIGHT : value,
    ]),
  );

  const total = Object.values(next).reduce((sum, value) => sum + value, 0);
  const targetTotal = Object.keys(before).length * BASE_WEIGHT;

  return Object.fromEntries(
    Object.entries(next).map(([key, value]) => [key, (value / total) * targetTotal]),
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
