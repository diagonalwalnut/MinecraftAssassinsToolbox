import { system, world } from "@minecraft/server";
import { startDefense } from "./mc/defense";
import { loadTraps } from "./mc/registry";
import { startScanner } from "./mc/scanner";
import { startTools } from "./mc/tools";
import { loadTrust, openLedger, registerTrustCommands } from "./mc/trust";
import { ITEMS } from "./mc/tools";

system.beforeEvents.startup.subscribe((ev) => registerTrustCommands(ev));

world.afterEvents.worldLoad.subscribe(() => {
  loadTraps();
  loadTrust();
  startScanner();
  startTools();
  startDefense();
  world.afterEvents.itemUse.subscribe((ev) => {
    if (ev.itemStack.typeId === ITEMS.ledger) openLedger(ev.source);
  });
});
