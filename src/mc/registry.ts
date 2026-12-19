// Every placed trap is recorded with its owner, so traps can skip their owner's friends and so
// the scanner can find them quickly by grid cell.
import { Dimension, system, world } from "@minecraft/server";
import { NS, TrapDef, trapDef } from "../core/catalog";
import { cellKey, Dir, parseCellKey, Pos } from "../core/geometry";
import { loadJson, saveJson } from "./storage";
import { blockAt } from "./util";

export interface TrapRecord {
  /** Trap id without namespace, e.g. "landmine". */
  t: string;
  /** Owner's player id and name. */
  o: string;
  on: string;
  /** Facing for launch plates and tripwire posts. */
  d?: Dir;
  /** Mode for blocks that have one (alarm, decoy chest). */
  m?: string;
}

export interface PlacedTrap {
  key: string;
  dim: string;
  pos: Pos;
  rec: TrapRecord;
  def: TrapDef;
}

const KEY = "atb:traps";
const traps = new Map<string, TrapRecord>();
let dirty = false;

export function loadTraps(): void {
  const saved = loadJson<[string, TrapRecord][]>(KEY) ?? [];
  traps.clear();
  for (const [k, v] of saved) if (trapDef(`${NS}:${v.t}`)) traps.set(k, v);
}

function markDirty(): void {
  if (dirty) return;
  dirty = true;
  system.runTimeout(() => {
    dirty = false;
    saveJson(KEY, [...traps.entries()]);
  }, 20);
}

const toPlaced = (key: string, rec: TrapRecord): PlacedTrap | undefined => {
  const def = trapDef(`${NS}:${rec.t}`);
  if (!def) return undefined;
  const { dim, pos } = parseCellKey(key);
  return { key, dim, pos, rec, def };
};

export function addTrap(dim: Dimension, pos: Pos, rec: TrapRecord): PlacedTrap | undefined {
  const key = cellKey(dim.id, pos);
  traps.set(key, rec);
  markDirty();
  return toPlaced(key, rec);
}

export function removeTrap(dim: Dimension | string, pos: Pos): void {
  const key = cellKey(typeof dim === "string" ? dim : dim.id, pos);
  if (traps.delete(key)) markDirty();
}

export function updateTrap(t: PlacedTrap): void {
  traps.set(t.key, t.rec);
  markDirty();
}

export function trapAt(dim: Dimension | string, pos: Pos): PlacedTrap | undefined {
  const key = cellKey(typeof dim === "string" ? dim : dim.id, pos);
  const rec = traps.get(key);
  return rec ? toPlaced(key, rec) : undefined;
}

export function allTraps(): PlacedTrap[] {
  const out: PlacedTrap[] = [];
  for (const [k, v] of traps) {
    const p = toPlaced(k, v);
    if (p) out.push(p);
  }
  return out;
}

export function trapsNear(dim: string, at: Pos, radius: number, id?: string): PlacedTrap[] {
  return allTraps().filter(
    (t) =>
      t.dim === dim &&
      (!id || t.rec.t === id) &&
      Math.abs(t.pos.x - at.x) <= radius &&
      Math.abs(t.pos.y - at.y) <= radius &&
      Math.abs(t.pos.z - at.z) <= radius,
  );
}

/**
 * Checks the block is still there (it may have been removed by an explosion, a piston, or a
 * command). Forgets the trap if not. Returns undefined when the chunk isn't loaded.
 */
export function stillThere(t: PlacedTrap): boolean | undefined {
  const b = blockAt(world.getDimension(t.dim), t.pos);
  if (!b) return undefined;
  if (b.typeId === `${NS}:${t.rec.t}`) return true;
  removeTrap(t.dim, t.pos);
  return false;
}
