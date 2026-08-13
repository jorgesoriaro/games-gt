import type { FocalGroup, FocalMerge, FocalResponse, PromptKey } from "../shared/types";

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en")
    .replace(/[^\p{Letter}\p{Number}\s]/gu, "")
    .replace(/\s+/g, " ");
}

export function buildFocalGroups(
  responses: FocalResponse[],
  merges: FocalMerge[],
  nicknames: Record<string, string>,
): Record<PromptKey, FocalGroup[]> {
  return {
    song: buildPromptGroups("song", responses, merges, nicknames),
    place: buildPromptGroups("place", responses, merges, nicknames),
  };
}

function buildPromptGroups(
  prompt: PromptKey,
  responses: FocalResponse[],
  merges: FocalMerge[],
  nicknames: Record<string, string>,
): FocalGroup[] {
  const mergeMap = new Map<string, FocalMerge>();
  for (const merge of merges.filter((item) => item.prompt === prompt)) {
    for (const key of merge.sourceKeys) {
      mergeMap.set(key, merge);
    }
  }

  const groups = new Map<string, FocalGroup>();
  for (const response of responses) {
    const text = prompt === "song" ? response.song : response.place;
    const normalized = normalizeAnswer(text);
    const exactKey = `${prompt}:${normalized}`;
    const merge = mergeMap.get(exactKey);
    const finalKey = merge ? `${prompt}:merge:${normalizeAnswer(merge.label)}` : exactKey;
    const label = merge?.label ?? text.trim();
    const group =
      groups.get(finalKey) ??
      ({
        key: finalKey,
        prompt,
        label,
        normalized: normalizeAnswer(label),
        count: 0,
        originals: [],
        mergedFrom: merge?.sourceKeys ?? [exactKey],
      } satisfies FocalGroup);
    group.count += 1;
    group.originals.push({ userId: response.userId, nickname: nicknames[response.userId] ?? "Unknown", text });
    groups.set(finalKey, group);
  }

  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
