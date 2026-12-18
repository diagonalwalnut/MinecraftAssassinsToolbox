// Trust lists: each trap owner keeps a list of players their traps leave alone.

export interface TrustEntry {
  id: string;
  name: string;
}
export type TrustLists = Record<string, TrustEntry[]>;

export function isTrusted(lists: TrustLists, ownerId: string, playerId: string): boolean {
  if (ownerId === playerId) return true;
  return (lists[ownerId] ?? []).some((e) => e.id === playerId);
}

/** Adds a player. Returns false if they were already on the list. */
export function trust(lists: TrustLists, ownerId: string, who: TrustEntry): boolean {
  if (who.id === ownerId) return false;
  const list = (lists[ownerId] ??= []);
  const existing = list.find((e) => e.id === who.id);
  if (existing) {
    existing.name = who.name;
    return false;
  }
  list.push({ ...who });
  return true;
}

/** Removes a player by id. Returns false if they weren't on the list. */
export function untrust(lists: TrustLists, ownerId: string, playerId: string): boolean {
  const list = lists[ownerId] ?? [];
  const i = list.findIndex((e) => e.id === playerId);
  if (i < 0) return false;
  list.splice(i, 1);
  if (list.length === 0) delete lists[ownerId];
  return true;
}
