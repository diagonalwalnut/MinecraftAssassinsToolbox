// Assassin tools: smoke bombs, throwing knives, caltrops, grappling hook, poison vial,
// hidden blade and the disguise cloak.
import {
  Entity,
  EntityComponentTypes,
  EntityDamageCause,
  EquipmentSlot,
  ItemStack,
  Player,
  system,
  world,
} from "@minecraft/server";
import { add, centre, floorPos, isBehind, Pos, pullTowards, scale, sub } from "../core/geometry";
import { bladeBonus, knifeDamage, POISON_HITS } from "../core/odds";
import { smokeCloud } from "./effects";
import { addTrap } from "./registry";
import { isTarget } from "./trust";
import { blockAt, consumeHeld, isOpen, isValid, later, mainhand, particle, setBlock, sound, tell, wearHeld } from "./util";

export const ITEMS = {
  smokeBomb: "atb:smoke_bomb",
  knife: "atb:throwing_knife",
  caltrops: "atb:caltrop_pouch",
  grapple: "atb:grappling_hook",
  poison: "atb:poison_vial",
  blade: "atb:hidden_blade",
  cloak: "atb:disguise_cloak",
  disarm: "atb:disarm_kit",
  ledger: "atb:trust_ledger",
};

const PROJ = {
  smoke: "atb:smoke_bomb_thrown",
  knife: "atb:knife_thrown",
  caltrops: "atb:caltrops_thrown",
  hook: "atb:grapple_hook",
};

const POISON_PROP = "atb:poison_hits";

function smokeBurst(source: Entity | undefined, dim: Entity["dimension"], at: Pos): void {
  smokeCloud(dim, at, 3);
  sound(dim, at, "random.fizz", 0.5, 1.5);
  if (source instanceof Player) {
    source.addEffect("invisibility", 200, { showParticles: false });
    source.addEffect("speed", 100, { amplifier: 1, showParticles: false });
  }
  for (const e of dim.getEntities({ location: at, maxDistance: 5 })) {
    if (e.id === source?.id) continue;
    if (source ? !isTarget(source.id, e) : !(e instanceof Player)) continue;
    e.addEffect("blindness", 120);
    e.addEffect("slowness", 60, { amplifier: 1 });
  }
}

/** Finds a floor spot near `at` where caltrops can sit: an open cell with something solid below. */
function caltropSpot(dim: Entity["dimension"], at: Pos): Pos | undefined {
  let p = floorPos(at);
  for (let i = 0; i < 4; i++) {
    const here = blockAt(dim, p);
    const below = blockAt(dim, { ...p, y: p.y - 1 });
    if (here?.isAir && below && !isOpen(below) && !below.isLiquid) return p;
    if (!isOpen(here)) p = { ...p, y: p.y + 1 };
    else p = { ...p, y: p.y - 1 };
  }
  return undefined;
}

function scatterCaltrops(owner: Entity | undefined, dim: Entity["dimension"], at: Pos): void {
  const spots = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5).slice(0, 3);
  spots.unshift([0, 0]);
  const done = new Set<string>();
  for (const [dx, dz] of spots) {
    const p = caltropSpot(dim, { x: at.x + dx, y: at.y + 0.2, z: at.z + dz });
    if (!p || done.has(`${p.x},${p.y},${p.z}`)) continue;
    done.add(`${p.x},${p.y},${p.z}`);
    if (!setBlock(dim, p, "atb:caltrops")) continue;
    const name = owner instanceof Player ? owner.name : "nobody";
    addTrap(dim, p, { t: "caltrops", o: owner?.id ?? "none", on: name });
  }
  sound(dim, at, "random.anvil_land", 2, 0.3);
}

const hooks = new Map<string, Player>();
const lastGrapple = new Map<string, number>();

function throwHook(player: Player): void {
  const now = system.currentTick;
  if ((lastGrapple.get(player.id) ?? -99) > now - 15) return;
  lastGrapple.set(player.id, now);
  const view = player.getViewDirection();
  const from = add(player.getHeadLocation(), scale(view, 0.8));
  try {
    const hook = player.dimension.spawnEntity(PROJ.hook, from);
    const proj = hook.getComponent(EntityComponentTypes.Projectile);
    if (proj) {
      proj.owner = player;
      proj.shoot(scale(view, 2.4));
    }
    hooks.set(hook.id, player);
    sound(player.dimension, from, "random.bow", 0.6);
    later(40, () => {
      hooks.delete(hook.id);
      if (isValid(hook)) hook.remove();
    });
  } catch (e) {
    console.warn(`[atb] grapple: ${e}`);
  }
}

function pull(player: Player, to: Pos): void {
  const { horizontal, vertical } = pullTowards(player.location, to);
  player.applyKnockback(horizontal, vertical);
  // Catch them softly at the other end.
  later(8, () => isValid(player) && player.addEffect("slow_falling", 40, { showParticles: false }));
  sound(player.dimension, player.location, "random.bowhit", 0.7);
  wearHeld(player);
}

/** Draws the rope from the player to the hook point. */
function rope(player: Player, to: Pos): void {
  const from = player.getHeadLocation();
  const d = sub(to, from);
  const steps = Math.min(24, Math.ceil(Math.hypot(d.x, d.y, d.z) * 1.5));
  for (let i = 1; i < steps; i++) particle(player.dimension, "minecraft:basic_crit_particle", add(from, scale(d, i / steps)));
}

export function startTools(): void {
  world.afterEvents.itemUse.subscribe((ev) => {
    const { itemStack: item, source: player } = ev;
    if (item.typeId === ITEMS.grapple) throwHook(player);
    else if (item.typeId === ITEMS.poison) {
      player.setDynamicProperty(POISON_PROP, POISON_HITS);
      consumeHeld(player, "minecraft:glass_bottle");
      sound(player.dimension, player.location, "random.drink");
      particle(player.dimension, "minecraft:mobspell_emitter", player.location);
      tell(player, `Blade coated. Your next ${POISON_HITS} hits poison.`);
    }
  });

  world.afterEvents.projectileHitBlock.subscribe((ev) => {
    const { projectile, source, dimension: dim, location } = ev;
    let typeId: string;
    try {
      typeId = projectile.typeId;
    } catch {
      return;
    }
    if (projectile.hasTag?.("atb_dart")) {
      projectile.remove();
      return;
    }
    if (typeId === PROJ.smoke) smokeBurst(source, dim, location);
    else if (typeId === PROJ.caltrops) scatterCaltrops(source, dim, location);
    else if (typeId === PROJ.knife) dim.spawnItem(new ItemStack(ITEMS.knife, 1), location);
    else if (typeId === PROJ.hook) {
      const player = hooks.get(projectile.id) ?? (source instanceof Player ? source : undefined);
      hooks.delete(projectile.id);
      if (player && player.dimension.id === dim.id) {
        rope(player, location);
        pull(player, location);
      }
    } else return;
    projectile.remove();
  });

  world.afterEvents.projectileHitEntity.subscribe((ev) => {
    const { projectile, source, dimension: dim, location } = ev;
    const target = ev.getEntityHit()?.entity;
    let typeId: string;
    try {
      typeId = projectile.typeId;
    } catch {
      return;
    }
    if (projectile.hasTag?.("atb_poison") && target) {
      target.addEffect("poison", 120, { amplifier: 1 });
      return;
    }
    if (!target) return;
    if (typeId === PROJ.smoke) smokeBurst(source, dim, location);
    else if (typeId === PROJ.caltrops) scatterCaltrops(source, dim, location);
    else if (typeId === PROJ.knife) {
      const from = source?.location ?? location;
      const behind = isBehind(target.getViewDirection(), sub(target.location, from));
      target.applyDamage(knifeDamage(behind), { cause: EntityDamageCause.entityAttack, damagingEntity: source });
      if (behind) particle(dim, "minecraft:critical_hit_emitter", centre(floorPos(target.location), 1));
      if (Math.random() < 0.5) dim.spawnItem(new ItemStack(ITEMS.knife, 1), location);
    } else if (typeId === PROJ.hook) {
      // Hooking a mob or player yanks them toward you.
      const player = hooks.get(projectile.id) ?? (source instanceof Player ? source : undefined);
      hooks.delete(projectile.id);
      if (player) {
        const { horizontal } = pullTowards(target.location, player.location);
        target.applyKnockback(horizontal, 0.4);
        rope(player, target.location);
        wearHeld(player);
      }
    } else return;
    projectile.remove();
  });

  world.afterEvents.entityHitEntity.subscribe((ev) => {
    const attacker = ev.damagingEntity;
    const target = ev.hitEntity;
    if (!(attacker instanceof Player) || !isValid(target)) return;

    const coats = (attacker.getDynamicProperty(POISON_PROP) as number | undefined) ?? 0;
    if (coats > 0) {
      target.addEffect("poison", 120, { amplifier: 1 });
      attacker.setDynamicProperty(POISON_PROP, coats - 1 || undefined);
      if (coats === 1) tell(attacker, "The poison has worn off your blade.");
    }

    if (mainhand(attacker)?.typeId === ITEMS.blade) {
      const behind = isBehind(target.getViewDirection(), sub(target.location, attacker.location));
      const bonus = bladeBonus(behind, attacker.isSneaking);
      if (bonus) {
        // The normal hit already landed; damage dealt during the hurt cooldown only counts the part
        // above it, so ask for the total.
        target.applyDamage(6 + bonus, { cause: EntityDamageCause.entityAttack, damagingEntity: attacker });
        particle(target.dimension, "minecraft:critical_hit_emitter", { ...target.location, y: target.location.y + 1 });
        sound(target.dimension, target.location, "item.trident.hit", 0.8);
        attacker.onScreenDisplay.setActionBar("§cBackstab!");
      }
      wearHeld(attacker);
    }
  });

  // Disguise cloak: while you wear it and sneak, you turn invisible, and mobs lose track of you.
  system.runInterval(() => {
    for (const p of world.getAllPlayers()) {
      try {
        const chest = p.getComponent(EntityComponentTypes.Equippable)?.getEquipment(EquipmentSlot.Chest);
        if (chest?.typeId === ITEMS.cloak && p.isSneaking) p.addEffect("invisibility", 25, { showParticles: false });
      } catch {
        // player leaving
      }
    }
  }, 10);
}
