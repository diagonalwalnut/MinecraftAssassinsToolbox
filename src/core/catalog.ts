import data from "./catalog.json";

export type TrapKind = "plate" | "floor" | "beam" | "device";
export interface TrapDef {
  id: string;
  name: string;
  kind: TrapKind;
  shape: string;
  skin: boolean;
}

export const NS = "atb";
export const TRAPS = data.traps as TrapDef[];
export const TRAP_BY_TYPE = new Map(TRAPS.map((t) => [`${NS}:${t.id}`, t]));
export const SKIN_NAMES = data.skins.map((s) => s.name);

const SKIN_BY_BLOCK = new Map<string, number>();
data.skins.forEach((s, i) => s.blocks.forEach((b) => SKIN_BY_BLOCK.set(b, i)));

/** Which camouflage skin matches a vanilla block or item id, if any. */
export const skinFor = (typeId: string): number | undefined => SKIN_BY_BLOCK.get(typeId);

export const trapDef = (typeId: string): TrapDef | undefined => TRAP_BY_TYPE.get(typeId);
