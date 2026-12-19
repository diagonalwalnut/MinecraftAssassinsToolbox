// Placing and breaking traps, camouflage, the disarm kit, the decoy chest, and the alarm switch.
import { Block, ItemStack, Player, system, world } from "@minecraft/server";
import { NS, SKIN_NAMES, skinFor, trapDef } from "../core/catalog";
import { centre, dirFromVector, OPPOSITE } from "../core/geometry";
import { disarmChance } from "../core/odds";
import { fireTrap } from "./effects";
import { addTrap, PlacedTrap, removeTrap, trapAt, trapsNear } from "./registry";
import { beamOf, toggleAlarm } from "./scanner";
import { playerIsSafe } from "./trust";
import { blockAt, give, later, mainhand, particle, setBlock, sound, tell, wearHeld, withStates } from "./util";
import { ITEMS } from "./tools";

const pretty = (id: string) => trapDef(`${NS}:${id}`)?.name ?? id;

function setSkin(block: Block, skin: number): void {
  try {
    block.setPermutation(withStates(block.permutation, { "atb:skin": skin }));
  } catch {
    // block has no skin state
  }
}

/** Picks a camouflage from the block a trap sits on, or the blocks beside it. */
function autoSkin(block: Block, plate: boolean): number {
  const look = plate ? [block.below()] : [block.below(), block.north(), block.south(), block.east(), block.west(), block.above()];
  for (const b of look) {
    const s = b && skinFor(b.typeId);
    if (s) return s;
  }
  return 0;
}

function onPlace(player: Player, block: Block): void {
  const def = trapDef(block.typeId);
  if (!def) return;
  const view = player.getViewDirection();
  const facing = dirFromVector(view);
  const d = def.id === "launch_plate" ? facing : def.kind === "beam" ? OPPOSITE[facing] : undefined;
  addTrap(block.dimension, block.location, { t: def.id, o: player.id, on: player.name, ...(d ? { d } : {}) });
  let note = "";
  if (def.skin) {
    const skin = autoSkin(block, def.kind === "plate");
    if (skin) {
      setSkin(block, skin);
      note = ` Disguised as ${SKIN_NAMES[skin].replace(/_/g, " ")}.`;
    }
  }
  if (def.id === "launch_plate") note += " Launches the way you were facing.";
  if (def.kind === "beam") note += " The tripwire runs toward you, up to 10 blocks.";
  player.onScreenDisplay.setActionBar(`§a${def.name} armed.§r${note}`);
}

function pickUp(player: Player, t: PlacedTrap): void {
  const dim = world.getDimension(t.dim);
  removeTrap(t.dim, t.pos);
  setBlock(dim, t.pos, "minecraft:air");
  give(player, new ItemStack(`${NS}:${t.rec.t}`, 1));
}

function disarm(player: Player, t: PlacedTrap): void {
  const dim = world.getDimension(t.dim);
  if (playerIsSafe(t.rec.o, player)) {
    pickUp(player, t);
    tell(player, `Picked up your ${pretty(t.rec.t)}.`);
    return;
  }
  wearHeld(player);
  if (Math.random() < disarmChance(player.isSneaking)) {
    pickUp(player, t);
    sound(dim, centre(t.pos), "random.click", 0.6);
    tell(player, `§aDisarmed§r ${t.rec.on}'s ${pretty(t.rec.t)}. It's yours now.`);
    const owner = world.getAllPlayers().find((p) => p.id === t.rec.o);
    tell(owner, `§cYour ${pretty(t.rec.t)} at ${t.pos.x}, ${t.pos.y}, ${t.pos.z} was disarmed by ${player.name}.`);
    return;
  }
  tell(player, "§cYour hand slipped!§r Sneak while disarming for a steadier hand.");
  if (t.rec.t === "decoy_chest") springDecoy(player, t);
  else fireTrap(t, player);
}

function springDecoy(player: Player, t: PlacedTrap): void {
  const dim = world.getDimension(t.dim);
  const c = centre(t.pos);
  removeTrap(t.dim, t.pos);
  setBlock(dim, t.pos, "minecraft:air");
  if (t.rec.m === "ambush") {
    sound(dim, c, "mob.evocation_illager.prepare_summon");
    for (const [id, n] of [["minecraft:zombie", 2], ["minecraft:silverfish", 4]] as const)
      for (let i = 0; i < n; i++) {
        try {
          dim.spawnEntity(id, { x: c.x + (Math.random() - 0.5) * 3, y: c.y, z: c.z + (Math.random() - 0.5) * 3 });
        } catch {
          // no room
        }
      }
    tell(player, "§cIt was a trap!");
  } else {
    sound(dim, c, "random.fuse");
    later(10, () => dim.createExplosion(c, 3, { breaksBlocks: true }));
  }
}

function useDecoy(player: Player, t: PlacedTrap): void {
  if (!playerIsSafe(t.rec.o, player)) return springDecoy(player, t);
  if (player.isSneaking) {
    t.rec.m = t.rec.m === "ambush" ? undefined : "ambush";
    addTrap(world.getDimension(t.dim), t.pos, t.rec);
  }
  tell(
    player,
    t.rec.m === "ambush"
      ? "Decoy Chest: releases zombies and silverfish when opened. Sneak and use it to switch to explode."
      : "Decoy Chest: explodes when opened. Sneak and use it to switch to ambush.",
  );
}

export function startDefense(): void {
  world.afterEvents.playerPlaceBlock.subscribe((ev) => onPlace(ev.player, ev.block));

  world.afterEvents.playerBreakBlock.subscribe((ev) => {
    if (trapDef(ev.brokenBlockPermutation.type.id)) removeTrap(ev.block.dimension, ev.block.location);
  });
  world.afterEvents.blockExplode.subscribe((ev) => {
    if (trapDef(ev.explodedBlockPermutation.type.id)) removeTrap(ev.dimension, ev.block.location);
  });

  // Mining someone else's trap without a disarm kit may set it off.
  world.beforeEvents.playerBreakBlock.subscribe((ev) => {
    const t = trapAt(ev.block.dimension, ev.block.location);
    if (!t || playerIsSafe(t.rec.o, ev.player) || Math.random() >= 0.5) return;
    const player = ev.player;
    if (t.rec.t === "decoy_chest") {
      ev.cancel = true;
      system.run(() => springDecoy(player, t));
    } else system.run(() => fireTrap(t, player));
  });

  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    const { player, block } = ev;
    const t = trapAt(block.dimension, block.location);
    if (!t) return;
    const held = ev.itemStack?.typeId;
    const safe = playerIsSafe(t.rec.o, player);

    if (held === ITEMS.disarm) {
      ev.cancel = true;
      if (ev.isFirstEvent) system.run(() => disarm(player, t));
      return;
    }
    if (t.rec.t === "decoy_chest") {
      ev.cancel = true;
      if (ev.isFirstEvent) system.run(() => useDecoy(player, t));
      return;
    }
    if (!safe) return;
    // Camouflage: use a matching block on your trap to disguise it, or a stick to show it.
    if (held && t.def.skin && (held === "minecraft:stick" || skinFor(held) !== undefined)) {
      ev.cancel = true;
      if (!ev.isFirstEvent) return;
      const skin = held === "minecraft:stick" ? 0 : skinFor(held)!;
      system.run(() => {
        const b = blockAt(block.dimension, block.location);
        if (b) setSkin(b, skin);
        player.onScreenDisplay.setActionBar(skin ? `Disguised as ${SKIN_NAMES[skin].replace(/_/g, " ")}.` : "Disguise removed.");
      });
      return;
    }
    if (!held && t.rec.t === "alarm" && ev.isFirstEvent) {
      ev.cancel = true;
      system.run(() => toggleAlarm(t, player));
    }
  });

  // Holding a disarm kit while sneaking shows traps and tripwires within 8 blocks.
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      if (!p.isSneaking || mainhand(p)?.typeId !== ITEMS.disarm) continue;
      const near = trapsNear(p.dimension.id, p.location, 8);
      for (const t of near) {
        particle(p.dimension, "minecraft:villager_angry", centre(t.pos, 0.9));
        if (t.def.kind === "beam") for (const c of beamOf(t)) particle(p.dimension, "minecraft:redstone_ore_dust_particle", centre(c, 0.4));
      }
      if (near.length) p.onScreenDisplay.setActionBar(`§e${near.length} trap${near.length > 1 ? "s" : ""} nearby`);
    }
  }, 10);
}

