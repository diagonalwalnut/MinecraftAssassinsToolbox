// The loop that notices people stepping on plates, crossing tripwires, and coming near turrets
// and alarms.
import { Dimension, Entity, Player, system, world } from "@minecraft/server";
import { beamCells, cellKey, centre, distance, floorPos, Pos } from "../core/geometry";
import { cooldownTicks, fireTrap, shootArrow } from "./effects";
import { allTraps, PlacedTrap, stillThere, updateTrap } from "./registry";
import { friendsOnline, isTarget } from "./trust";
import { blockAt, isOpen, isValid, particle, sound, tell } from "./util";

const DIMENSIONS = ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"];
const BEAM_LENGTH = 10;

const ready = new Map<string, number>();
/** Grid cell -> trap, for plates and floors. Rebuilt from the registry every second. */
let cells = new Map<string, PlacedTrap>();
/** Grid cell -> tripwire post whose beam passes through it. */
let beams = new Map<string, PlacedTrap>();
let devices: PlacedTrap[] = [];

export function beamOf(t: PlacedTrap): Pos[] {
  const dim = world.getDimension(t.dim);
  return beamCells(t.pos, t.rec.d ?? "n", BEAM_LENGTH, (p) => isOpen(blockAt(dim, p)));
}

function rebuild(): void {
  const c = new Map<string, PlacedTrap>();
  const b = new Map<string, PlacedTrap>();
  const d: PlacedTrap[] = [];
  for (const t of allTraps()) {
    if (t.def.kind === "plate" || t.def.kind === "floor") c.set(t.key, t);
    else if (t.def.kind === "beam") {
      if (stillThere(t) === false) continue;
      for (const p of beamOf(t)) b.set(cellKey(t.dim, p), t);
    } else d.push(t);
  }
  cells = c;
  beams = b;
  devices = d;
}

function trySpring(t: PlacedTrap, victim: Entity): void {
  const now = system.currentTick;
  if ((ready.get(t.key) ?? 0) > now) return;
  if (!isTarget(t.rec.o, victim)) return;
  if (stillThere(t) !== true) return;
  if (fireTrap(t, victim)) {
    const cd = cooldownTicks(t.rec.t);
    if (cd) ready.set(t.key, now + cd);
  }
}

/** Sets off whatever trap `e` is standing on or walking through. */
function checkEntity(dimId: string, e: Entity): void {
  const loc = e.location;
  const feet = floorPos(loc);
  const below = floorPos({ x: loc.x, y: loc.y - 0.2, z: loc.z });
  const plate = cells.get(cellKey(dimId, feet));
  if (plate && plate.def.kind === "plate") trySpring(plate, e);
  const floor = cells.get(cellKey(dimId, below));
  if (floor && floor.def.kind === "floor") trySpring(floor, e);
  const beam = beams.get(cellKey(dimId, feet)) ?? beams.get(cellKey(dimId, { ...feet, y: feet.y + 1 }));
  if (beam) trySpring(beam, e);
}

function candidates(dim: Dimension): Entity[] {
  const out: Entity[] = [];
  try {
    out.push(...dim.getPlayers());
    out.push(...dim.getEntities({ families: ["monster"] }));
  } catch {
    // dimension not loaded
  }
  return out;
}

function hasLineOfSight(dim: Dimension, from: Pos, to: Pos): boolean {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const dist = Math.hypot(d.x, d.y, d.z);
  try {
    const hit = dim.getBlockFromRay(from, d, { maxDistance: dist, includePassableBlocks: false, includeLiquidBlocks: false });
    return !hit;
  } catch {
    return false;
  }
}

/** Arrow Turret: shoots the nearest intruder within 16 blocks it can see. */
function turret(t: PlacedTrap): void {
  const dim = world.getDimension(t.dim);
  const eye = centre(t.pos, 1.3);
  if (!isOpen(blockAt(dim, floorPos(eye)))) return;
  let best: Entity | undefined;
  let bestD = Infinity;
  for (const e of dim.getEntities({ location: eye, maxDistance: 16 })) {
    if (!isTarget(t.rec.o, e)) continue;
    const aim = { x: e.location.x, y: e.location.y + 1, z: e.location.z };
    const d = distance(eye, aim);
    if (d < bestD && hasLineOfSight(dim, eye, aim)) {
      best = e;
      bestD = d;
    }
  }
  if (!best) return;
  shootArrow(dim, eye, { x: best.location.x, y: best.location.y + 1, z: best.location.z }, false, 2.2);
  sound(dim, eye, "random.bow", 1.2);
}

/** Alarm Block: tells its owner and their trusted friends when someone comes within 10 blocks. */
function alarm(t: PlacedTrap): void {
  const now = system.currentTick;
  if ((ready.get(t.key) ?? 0) > now) return;
  const dim = world.getDimension(t.dim);
  const c = centre(t.pos);
  const mobsToo = t.rec.m === "all";
  const found = dim
    .getEntities({ location: c, maxDistance: 10 })
    .filter((e) => (e instanceof Player || mobsToo) && isTarget(t.rec.o, e));
  if (!found.length) return;
  ready.set(t.key, now + 200);
  const who = found[0] instanceof Player ? (found[0] as Player).name : found[0].typeId.replace("minecraft:", "").replace(/_/g, " ");
  const extra = found.length > 1 ? ` and ${found.length - 1} more` : "";
  for (let i = 0; i < 3; i++) system.runTimeout(() => sound(dim, c, "block.bell.hit", 1.4, 2), i * 6);
  particle(dim, "minecraft:villager_angry", centre(t.pos, 1.2));
  for (const p of friendsOnline(t.rec.o)) {
    tell(p, `§c§lAlarm!§r ${who}${extra} near your alarm at ${t.pos.x}, ${t.pos.y}, ${t.pos.z}.`);
    sound(p.dimension, p.location, "note.pling", 0.5);
  }
}

export function startScanner(): void {
  rebuild();
  system.runInterval(rebuild, 20);

  // Plates, floors, and tripwires: every 2 ticks for players, every 4 for mobs.
  let tick = 0;
  system.runInterval(() => {
    tick++;
    if (cells.size === 0 && beams.size === 0) return;
    for (const id of DIMENSIONS) {
      const dim = world.getDimension(id);
      for (const e of candidates(dim)) {
        if (!(e instanceof Player) && tick % 2) continue;
        if (!isValid(e)) continue;
        try {
          checkEntity(id, e);
        } catch (err) {
          console.warn(`[atb] trap check: ${err}`);
        }
      }
    }
  }, 2);

  // Turrets and alarms: once a second.
  system.runInterval(() => {
    for (const t of devices) {
      try {
        if (t.rec.t !== "arrow_turret" && t.rec.t !== "alarm") continue;
        if (stillThere(t) !== true) continue;
        if (t.rec.t === "arrow_turret") turret(t);
        else alarm(t);
      } catch (err) {
        console.warn(`[atb] device: ${err}`);
      }
    }
  }, 20);
}

/** Switches an alarm between players only and players plus hostile mobs. */
export function toggleAlarm(t: PlacedTrap, player: Player): void {
  t.rec.m = t.rec.m === "all" ? undefined : "all";
  updateTrap(t);
  tell(player, t.rec.m === "all" ? "Alarm: now goes off for players §land§r hostile mobs." : "Alarm: now goes off for players only.");
}
