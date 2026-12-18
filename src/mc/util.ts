import { Block, BlockPermutation, Dimension, Entity, EntityComponentTypes, EquipmentSlot, GameMode, ItemStack, Player, system } from "@minecraft/server";
import { Pos } from "../core/geometry";

type StateValue = boolean | number | string;

/** Custom block states aren't in the vanilla typings, so go through a loose signature. */
export function withStates(perm: BlockPermutation, states: Record<string, StateValue>): BlockPermutation {
  let p = perm;
  for (const [k, v] of Object.entries(states)) {
    p = (p as unknown as { withState(n: string, v: StateValue): BlockPermutation }).withState(k, v);
  }
  return p;
}

export function getState<T extends StateValue>(perm: BlockPermutation, name: string): T | undefined {
  try {
    return (perm as unknown as { getState(n: string): T | undefined }).getState(name);
  } catch {
    return undefined;
  }
}

export function resolvePermutation(typeId: string, states?: Record<string, StateValue>): BlockPermutation {
  return (BlockPermutation as unknown as { resolve(t: string, s?: Record<string, StateValue>): BlockPermutation }).resolve(
    typeId,
    states,
  );
}

/** Get a block, or undefined if its chunk isn't loaded. */
export function blockAt(dim: Dimension, p: Pos): Block | undefined {
  try {
    return dim.getBlock(p);
  } catch {
    return undefined;
  }
}

/** Sets a block to a type if the spot is loaded. Returns true on success. */
export function setBlock(dim: Dimension, p: Pos, typeId: string): boolean {
  const b = blockAt(dim, p);
  if (!b) return false;
  try {
    b.setPermutation(resolvePermutation(typeId));
    return true;
  } catch {
    return false;
  }
}

const PASSABLE = new Set([
  "minecraft:short_grass",
  "minecraft:tall_grass",
  "minecraft:fern",
  "minecraft:large_fern",
  "minecraft:snow_layer",
  "minecraft:torch",
  "minecraft:redstone_wire",
  "minecraft:light_block",
  "minecraft:deadbush",
  "minecraft:dandelion",
  "minecraft:poppy",
]);

/** True for air and plants/thin things a person can walk through. */
export function isOpen(b: Block | undefined): boolean {
  if (!b) return false;
  return b.isAir || PASSABLE.has(b.typeId) || b.typeId.endsWith("_carpet") || b.typeId.endsWith("pressure_plate");
}

export function tell(player: Player | undefined, text: string): void {
  try {
    player?.sendMessage(`§8[§cAssassin§8]§r ${text}`);
  } catch {
    // player left
  }
}

export function sound(dim: Dimension, at: Pos, id: string, pitch = 1, volume = 1): void {
  try {
    dim.playSound(id, at, { pitch, volume });
  } catch {
    // unloaded
  }
}

export function particle(dim: Dimension, id: string, at: Pos): void {
  try {
    dim.spawnParticle(id, at);
  } catch {
    // unloaded or unknown particle
  }
}

export function isValid(e: Entity | undefined): e is Entity {
  try {
    return !!e && e.isValid;
  } catch {
    return false;
  }
}

export function mainhand(player: Player): ItemStack | undefined {
  try {
    return player.getComponent(EntityComponentTypes.Equippable)?.getEquipment(EquipmentSlot.Mainhand);
  } catch {
    return undefined;
  }
}

export function setMainhand(player: Player, item: ItemStack | undefined): void {
  player.getComponent(EntityComponentTypes.Equippable)?.setEquipment(EquipmentSlot.Mainhand, item);
}

export function isCreative(player: Player): boolean {
  try {
    return player.getGameMode() === GameMode.Creative;
  } catch {
    return false;
  }
}

/** Uses up one of the held item (not in Creative). */
export function consumeHeld(player: Player, replaceWith?: string): void {
  if (isCreative(player)) return;
  const item = mainhand(player);
  if (!item) return;
  if (item.amount > 1) {
    item.amount -= 1;
    setMainhand(player, item);
  } else setMainhand(player, undefined);
  if (replaceWith) give(player, new ItemStack(replaceWith, 1));
}

/** Wears down the held item by one use; breaks it at zero. */
export function wearHeld(player: Player, uses = 1): void {
  if (isCreative(player)) return;
  const item = mainhand(player);
  if (!item) return;
  const dur = item.getComponent("minecraft:durability");
  if (!dur) return;
  if (dur.damage + uses >= dur.maxDurability) {
    setMainhand(player, undefined);
    sound(player.dimension, player.location, "random.break");
    return;
  }
  dur.damage += uses;
  setMainhand(player, item);
}

export function give(player: Player, item: ItemStack): void {
  const left = player.getComponent(EntityComponentTypes.Inventory)?.container?.addItem(item);
  if (left) player.dimension.spawnItem(left, player.location);
}

export const later = (ticks: number, fn: () => void) =>
  system.runTimeout(() => {
    try {
      fn();
    } catch (e) {
      console.warn(`[atb] ${e}`);
    }
  }, ticks);
