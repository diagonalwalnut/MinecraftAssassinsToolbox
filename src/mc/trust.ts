// Trust lists (who your traps ignore), the Trust Ledger item, and the /atb:trust commands.
import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  Entity,
  GameMode,
  Player,
  StartupEvent,
  system,
  world,
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { isTrusted, trust, TrustLists, untrust } from "../core/trust";
import { loadJson, saveJson } from "./storage";
import { tell } from "./util";

const KEY = "atb:trust";
/** Player property: when set, your own traps go off on you (for testing in single player). */
const SELF_TEST = "atb:self_test";
let lists: TrustLists = {};

export function loadTrust(): void {
  lists = loadJson<TrustLists>(KEY) ?? {};
}
const save = () => saveJson(KEY, lists);

export const trustedBy = (ownerId: string) => [...(lists[ownerId] ?? [])];

/** True when `ownerId`'s traps and devices should leave this player alone. */
export function playerIsSafe(ownerId: string, player: Player): boolean {
  return isTrusted(lists, ownerId, player.id);
}

/**
 * Whether a trap or device owned by `ownerId` should go after this entity: players who aren't the
 * owner or trusted (and aren't spectating), and hostile mobs. Animals, villagers and pets are left
 * alone.
 */
export function isTarget(ownerId: string, e: Entity): boolean {
  try {
    if (!e.isValid) return false;
    if (e instanceof Player) {
      if (e.getGameMode() === GameMode.Spectator) return false;
      if (e.id === ownerId && e.getDynamicProperty(SELF_TEST)) return true;
      return !isTrusted(lists, ownerId, e.id);
    }
    return e.matches({ families: ["monster"] });
  } catch {
    return false;
  }
}

/** Online players who are the owner or on their trust list (for alarm messages). */
export function friendsOnline(ownerId: string): Player[] {
  return world.getAllPlayers().filter((p) => isTrusted(lists, ownerId, p.id));
}

function addTrust(owner: Player, other: Player): void {
  if (other.id === owner.id) return tell(owner, "Your traps already ignore you.");
  if (trust(lists, owner.id, { id: other.id, name: other.name })) {
    save();
    tell(owner, `§a${other.name} is now trusted.§r Your traps, turrets, and alarms will ignore them.`);
    tell(other, `${owner.name} trusts you now. Their traps won't go off on you.`);
  } else tell(owner, `${other.name} is already trusted.`);
}

function removeTrust(owner: Player, id: string, name: string): void {
  if (untrust(lists, owner.id, id)) {
    save();
    tell(owner, `§c${name} is no longer trusted.`);
  } else tell(owner, `${name} wasn't on your trust list.`);
}

function listTrust(owner: Player): void {
  const names = trustedBy(owner.id).map((e) => e.name);
  tell(owner, names.length ? `Trusted: ${names.join(", ")}` : "You don't trust anyone yet. Use the Trust Ledger or /atb:trust.");
}

/** The Trust Ledger: tap a name to trust or untrust them. */
export function openLedger(owner: Player): void {
  const online = world.getAllPlayers().filter((p) => p.id !== owner.id);
  const offline = trustedBy(owner.id).filter((e) => !online.some((p) => p.id === e.id));
  type Row = { id: string; name: string; trusted: boolean; player?: Player };
  const rows: Row[] = [
    ...online.map((p) => ({ id: p.id, name: p.name, trusted: isTrusted(lists, owner.id, p.id), player: p })),
    ...offline.map((e) => ({ id: e.id, name: e.name, trusted: true })),
  ];
  const form = new ActionFormData()
    .title("Trust Ledger")
    .body(
      rows.length
        ? "Your traps, turrets, and alarms ignore trusted players. Tap a name to change it."
        : "Nobody else is online. Trusted players who are offline will show here too.",
    );
  for (const r of rows) form.button(`${r.trusted ? "§2Trusted" : "§4Not trusted"}§r  ${r.name}${r.player ? "" : " §7(offline)"}`);
  form.button("Close");
  form.show(owner).then((res) => {
    if (res.canceled || res.selection === undefined || res.selection >= rows.length) return;
    const r = rows[res.selection];
    if (r.trusted) removeTrust(owner, r.id, r.name);
    else if (r.player) addTrust(owner, r.player);
  });
}

export function registerTrustCommands(ev: StartupEvent): void {
  const reg = ev.customCommandRegistry;
  const asPlayer = (origin: { sourceEntity?: Entity; initiator?: Entity }) => {
    const e = origin.initiator ?? origin.sourceEntity;
    return e instanceof Player ? e : undefined;
  };
  const notPlayer = { status: CustomCommandStatus.Failure, message: "Only a player can use this." };

  reg.registerCommand(
    {
      name: "atb:trust",
      description: "Your traps, turrets, and alarms will ignore this player",
      permissionLevel: CommandPermissionLevel.Any,
      mandatoryParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
    },
    (origin, targets: Player[]) => {
      const owner = asPlayer(origin);
      if (!owner) return notPlayer;
      system.run(() => targets.forEach((t) => addTrust(owner, t)));
      return { status: CustomCommandStatus.Success };
    },
  );
  reg.registerCommand(
    {
      name: "atb:untrust",
      description: "Your traps will go after this player again",
      permissionLevel: CommandPermissionLevel.Any,
      mandatoryParameters: [{ name: "player", type: CustomCommandParamType.PlayerSelector }],
    },
    (origin, targets: Player[]) => {
      const owner = asPlayer(origin);
      if (!owner) return notPlayer;
      system.run(() => targets.forEach((t) => removeTrust(owner, t.id, t.name)));
      return { status: CustomCommandStatus.Success };
    },
  );
  reg.registerCommand(
    {
      name: "atb:selftest",
      description: "Turn on or off whether your own traps go off on you, for testing",
      permissionLevel: CommandPermissionLevel.Any,
    },
    (origin) => {
      const owner = asPlayer(origin);
      if (!owner) return notPlayer;
      system.run(() => {
        const on = !owner.getDynamicProperty(SELF_TEST);
        owner.setDynamicProperty(SELF_TEST, on || undefined);
        tell(owner, on ? "§eSelf-test on:§r your own traps, turrets, and alarms now go off on you." : "Self-test off: your traps ignore you again.");
      });
      return { status: CustomCommandStatus.Success };
    },
  );
  reg.registerCommand(
    {
      name: "atb:trusted",
      description: "List the players your traps ignore",
      permissionLevel: CommandPermissionLevel.Any,
    },
    (origin) => {
      const owner = asPlayer(origin);
      if (!owner) return notPlayer;
      system.run(() => listTrust(owner));
      return { status: CustomCommandStatus.Success };
    },
  );
}
