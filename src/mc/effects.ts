// What each trap does when it goes off.
import { Dimension, Entity, EntityDamageCause, Player, system, world } from "@minecraft/server";
import { NS } from "../core/catalog";
import { aimVelocity, centre, DIRS, floodFill, floorPos, normalize, Pos, sub } from "../core/geometry";
import { addTrap, PlacedTrap, removeTrap, TrapRecord, trapAt, trapsNear } from "./registry";
import { isTarget } from "./trust";
import { blockAt, getState, isOpen, isValid, later, particle, resolvePermutation, setBlock, sound, withStates } from "./util";

const dimOf = (t: PlacedTrap) => world.getDimension(t.dim);

function hurt(e: Entity, amount: number, cause: EntityDamageCause): void {
  try {
    e.applyDamage(amount, { cause });
  } catch {
    // entity gone
  }
}

function effect(e: Entity, id: string, ticks: number, amplifier = 0): void {
  try {
    e.addEffect(id, ticks, { amplifier, showParticles: true });
  } catch {
    // entity gone or effect not allowed
  }
}

function launch(e: Entity, h: { x: number; z: number }, v: number): void {
  try {
    e.applyKnockback(h, v);
  } catch {
    // entity gone
  }
}

/** Fires an arrow from `from` at `to`. Trap arrows can't be picked up: they vanish when they land. */
export function shootArrow(dim: Dimension, from: Pos, to: Pos, poison = false, speed = 1.9): void {
  try {
    const arrow = dim.spawnEntity("minecraft:arrow", from);
    arrow.addTag("atb_dart");
    if (poison) arrow.addTag("atb_poison");
    arrow.getComponent("minecraft:projectile")?.shoot(aimVelocity(from, to, speed));
  } catch {
    // unloaded
  }
}

const chest = (e: Entity): Pos => ({ x: e.location.x, y: e.location.y + 1.1, z: e.location.z });

/** Arrow and Poison Dart plates fire from Dart Launchers within 12 blocks, or rain arrows from above. */
function volley(t: PlacedTrap, victim: Entity, poison: boolean): void {
  const dim = dimOf(t);
  const target = chest(victim);
  let fired = 0;
  for (const l of trapsNear(t.dim, t.pos, 12, "dart_launcher")) {
    if (fired >= 6) break;
    const c = centre(l.pos);
    const d = sub(target, c);
    // Fire out of the launcher's face that points most toward the victim.
    const ax = Math.abs(d.x) >= Math.abs(d.y) && Math.abs(d.x) >= Math.abs(d.z) ? "x" : Math.abs(d.z) >= Math.abs(d.y) ? "z" : "y";
    const from = { ...c };
    from[ax] += Math.sign(d[ax]) * 0.8;
    if (!isOpen(blockAt(dim, floorPos(from)))) continue;
    shootArrow(dim, from, target, poison);
    later(6, () => isValid(victim) && shootArrow(dim, from, chest(victim), poison));
    fired++;
  }
  if (fired) {
    sound(dim, centre(t.pos), "random.click", 1.4);
    return;
  }
  // No launchers: arrows drop from hidden spots above.
  for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
    const from = { x: victim.location.x + dx, y: victim.location.y + 4, z: victim.location.z + dz };
    if (isOpen(blockAt(dim, floorPos(from)))) shootArrow(dim, from, target, poison, 1.2);
  }
  sound(dim, centre(t.pos), "random.bow", 0.8);
}

function landmine(t: PlacedTrap): void {
  const dim = dimOf(t);
  removeTrap(t.dim, t.pos);
  setBlock(dim, t.pos, "minecraft:air");
  try {
    dim.createExplosion(centre(t.pos, 0.2), 3.5, { breaksBlocks: true });
  } catch {
    // unloaded
  }
}

function launchPlate(t: PlacedTrap, victim: Entity): void {
  const d = DIRS[t.rec.d ?? "n"];
  launch(victim, { x: d.x * 2.6, z: d.z * 2.6 }, 1.0);
  const dim = dimOf(t);
  sound(dim, centre(t.pos), "mob.irongolem.throw", 0.8);
  particle(dim, "minecraft:explosion_particle", centre(t.pos, 0.3));
}

function crusher(t: PlacedTrap, victim: Entity): void {
  const dim = dimOf(t);
  const feet = floorPos(victim.location);
  // A slab of gravel falls from the ceiling (or from 6 blocks up outdoors) and crushes them.
  let drop = feet.y + 6;
  for (let y = feet.y + 2; y <= feet.y + 8; y++) {
    if (!isOpen(blockAt(dim, { ...feet, y }))) {
      drop = y - 1;
      break;
    }
  }
  if (drop >= feet.y + 2) {
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = { x: feet.x + dx, y: drop, z: feet.z + dz };
      if (isOpen(blockAt(dim, p))) setBlock(dim, p, "minecraft:gravel");
    }
  }
  sound(dim, centre(feet, 2), "random.anvil_land", 0.6);
  later(Math.max(4, (drop - feet.y) * 2), () => {
    if (!isValid(victim)) return;
    hurt(victim, 9, EntityDamageCause.anvil);
    effect(victim, "slowness", 60, 2);
    particle(dim, "minecraft:huge_explosion_emitter", victim.location);
  });
}

function flame(t: PlacedTrap, victim: Entity): void {
  const dim = dimOf(t);
  try {
    victim.setOnFire(6, true);
  } catch {
    // gone
  }
  const feet = floorPos(victim.location);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const p = { x: feet.x + dx, y: feet.y, z: feet.z + dz };
      if (trapAt(dim, p)) continue;
      const b = blockAt(dim, p);
      if (b?.isAir && !isOpen(blockAt(dim, { ...p, y: p.y - 1 }))) setBlock(dim, p, "minecraft:fire");
    }
  for (let i = 0; i < 12; i++)
    particle(dim, "minecraft:basic_flame_particle", { x: feet.x + Math.random(), y: feet.y + Math.random() * 2, z: feet.z + Math.random() });
  sound(dim, centre(feet), "mob.blaze.shoot");
}

function flood(t: PlacedTrap, victim: Entity): void {
  const dim = dimOf(t);
  const feet = floorPos(victim.location);
  const air = (p: Pos) => !!blockAt(dim, p)?.isAir;
  let { cells, hitLimit } = floodFill([{ ...feet, y: feet.y + 1 }, feet], air, { limit: 160, radius: 5 });
  // Out in the open the water can't be held in, so just drown the spot around them.
  if (hitLimit) cells = cells.filter((p) => Math.max(Math.abs(p.x - feet.x), Math.abs(p.z - feet.z)) <= 1 && p.y <= feet.y + 2);
  const placed = cells.filter((p) => setBlock(dim, p, "minecraft:water"));
  sound(dim, centre(feet), "bucket.empty_water", 0.8);
  later(200, () => {
    for (const p of placed) {
      const b = blockAt(dim, p);
      if (b && (b.typeId === "minecraft:water" || b.typeId === "minecraft:flowing_water")) setBlock(dim, p, "minecraft:air");
    }
  });
}

function smoke(t: PlacedTrap): void {
  const dim = dimOf(t);
  const c = centre(t.pos);
  for (const e of dim.getEntities({ location: c, maxDistance: 5 })) {
    if (!isTarget(t.rec.o, e)) continue;
    effect(e, "blindness", 160);
    effect(e, "darkness", 160);
    effect(e, "slowness", 60, 1);
  }
  smokeCloud(dim, c, 3);
  sound(dim, c, "random.fizz", 0.6);
}

export function smokeCloud(dim: Dimension, at: Pos, radius: number): void {
  for (let i = 0; i < 40; i++) {
    const p = { x: at.x + (Math.random() - 0.5) * radius * 2, y: at.y + Math.random() * 2, z: at.z + (Math.random() - 0.5) * radius * 2 };
    particle(dim, "minecraft:campfire_smoke_particle", p);
    if (i % 4 === 0) particle(dim, "minecraft:large_explosion", p);
  }
}

function bearTrap(t: PlacedTrap, victim: Entity): void {
  const dim = dimOf(t);
  const b = blockAt(dim, t.pos);
  if (!b || getState<boolean>(b.permutation, "atb:sprung")) return;
  b.setPermutation(withStates(b.permutation, { "atb:sprung": true }));
  hurt(victim, 4, EntityDamageCause.contact);
  effect(victim, "slowness", 70, 5);
  sound(dim, centre(t.pos), "random.door_close", 0.6);
  const spot = centre(t.pos, 0.05);
  let ticks = 0;
  const id = system.runInterval(() => {
    ticks += 2;
    const still = blockAt(dim, t.pos)?.typeId === `${NS}:bear_trap`;
    if (ticks > 70 || !still || !isValid(victim)) {
      system.clearRun(id);
      const bb = blockAt(dim, t.pos);
      if (still && bb) bb.setPermutation(withStates(bb.permutation, { "atb:sprung": false }));
      return;
    }
    try {
      if (Math.hypot(victim.location.x - spot.x, victim.location.z - spot.z) > 0.3) victim.teleport(spot, { keepVelocity: false });
    } catch {
      // gone
    }
  }, 2);
}

const lastHurt = new Map<string, number>();
function contactDamage(t: PlacedTrap, victim: Entity, every: number, damage: number, slow: number): void {
  const k = `${t.key}#${victim.id}`;
  const now = system.currentTick;
  if ((lastHurt.get(k) ?? -999) > now - every) return;
  lastHurt.set(k, now);
  if (lastHurt.size > 500) lastHurt.clear();
  hurt(victim, damage, EntityDamageCause.contact);
  if (slow) effect(victim, "slowness", 40, slow);
}

/** A false floor gives way: it and every False Floor block joined to it drop out for 5 seconds. */
function falseFloor(t: PlacedTrap): void {
  const dim = dimOf(t);
  const isFloor = (p: Pos) => trapAt(dim, p)?.rec.t === "false_floor" && blockAt(dim, p)?.typeId === `${NS}:false_floor`;
  const { cells } = floodFill([t.pos], isFloor, { limit: 64, radius: 8, flat: true });
  const saved: { p: Pos; rec: TrapRecord; perm: ReturnType<typeof resolvePermutation> }[] = [];
  for (const p of cells) {
    const b = blockAt(dim, p);
    const rec = trapAt(dim, p)?.rec;
    if (!b || !rec) continue;
    saved.push({ p, rec, perm: b.permutation });
    removeTrap(dim, p);
    setBlock(dim, p, "minecraft:air");
    if (Math.random() < 0.3) particle(dim, "minecraft:falling_dust_gravel_particle", centre(p, 0.5));
  }
  sound(dim, centre(t.pos), "random.door_open", 0.5);
  later(100, () => {
    for (const s of saved) {
      const b = blockAt(dim, s.p);
      if (!b || !(b.isAir || b.typeId === "minecraft:fire")) continue;
      b.setPermutation(s.perm);
      addTrap(dim, s.p, s.rec);
    }
  });
}

function tripLaunch(t: PlacedTrap, victim: Entity): void {
  const v = normalize({ ...victim.getViewDirection(), y: 0 });
  launch(victim, { x: -v.x * 2.4, z: -v.z * 2.4 }, 1.25);
  sound(dimOf(t), victim.location, "mob.irongolem.throw", 0.7);
}

function snare(t: PlacedTrap, victim: Entity): void {
  const dim = dimOf(t);
  effect(victim, "levitation", 22, 5);
  sound(dim, victim.location, "random.bow", 0.5);
  later(22, () => {
    if (!isValid(victim)) return;
    const p = floorPos(victim.location);
    const webs = [p, { ...p, y: p.y + 1 }].filter((c) => blockAt(dim, c)?.isAir && setBlock(dim, c, "minecraft:web"));
    effect(victim, "slowness", 120, 3);
    later(160, () => webs.forEach((c) => blockAt(dim, c)?.typeId === "minecraft:web" && setBlock(dim, c, "minecraft:air")));
  });
}

/** Sets a trap off on `victim`. Returns true if something happened. */
export function fireTrap(t: PlacedTrap, victim: Entity): boolean {
  switch (t.rec.t) {
    case "landmine":
      landmine(t);
      return true;
    case "launch_plate":
      launchPlate(t, victim);
      return true;
    case "arrow_plate":
      volley(t, victim, false);
      return true;
    case "poison_plate":
      volley(t, victim, true);
      return true;
    case "crusher_plate":
      crusher(t, victim);
      return true;
    case "flame_plate":
      flame(t, victim);
      return true;
    case "flood_plate":
      flood(t, victim);
      return true;
    case "smoke_plate":
      smoke(t);
      return true;
    case "bear_trap":
      bearTrap(t, victim);
      return true;
    case "spikes":
      contactDamage(t, victim, 10, 3, 0);
      return true;
    case "caltrops":
      contactDamage(t, victim, 15, 1, 2);
      return true;
    case "false_floor":
      falseFloor(t);
      return true;
    case "tripwire_launcher":
      tripLaunch(t, victim);
      return true;
    case "tripwire_snare":
      snare(t, victim);
      return true;
    default:
      return false;
  }
}

/** How long a trap waits before it can go off again, in ticks. */
export function cooldownTicks(id: string): number {
  switch (id) {
    case "spikes":
    case "caltrops":
      return 0; // per-victim timing handled in contactDamage
    case "false_floor":
      return 120;
    case "flood_plate":
      return 240;
    case "bear_trap":
      return 80;
    default:
      return 40;
  }
}

export function isPlayer(e: Entity): e is Player {
  return e instanceof Player;
}
