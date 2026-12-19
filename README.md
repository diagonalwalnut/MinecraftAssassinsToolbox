# Assassin's Toolbox for Minecraft Bedrock

Traps for defending your base, tools for sneaking into someone else's, and everything in between. Traps never go off on the player who placed them or on anyone they trust.

## Download

The newest version is always at [diagonalwalnut.com/download/assassins-toolbox](https://diagonalwalnut.com/download/assassins-toolbox/), which points at [`releases/latest/download/AssassinsToolbox.mcaddon`](https://github.com/diagonalwalnut/MinecraftAssassinsToolbox/releases/latest/download/AssassinsToolbox.mcaddon). Prebuilt files for the current version are also committed in [`releases/`](releases/).

**Windows:** double-click the `.mcaddon`, then turn on *Assassin's Toolbox* under Behavior Packs and Resource Packs for your world. No experiments needed. **Consoles and Realms:** set the world up on a PC, upload it to a Realm, and play it on your console.

Everything is in the Creative inventory (search for the names below) and has a survival crafting recipe.

## Traps

Plates are thin, sit on the floor, and go off when an intruder or a hostile mob steps on them. Most plates reset after 2 seconds.

| Trap | What it does | Recipe (shapeless unless noted) |
| --- | --- | --- |
| **Landmine** | Explodes like TNT. One use. | stone pressure plate + TNT |
| **Launch Plate** | Throws them several blocks the way you were facing when you placed it. | plate + slime ball + piston |
| **Arrow Plate** | Every **Dart Launcher** within 12 blocks fires two arrows at them. With no launchers, arrows drop from above. | plate + 3 arrows + redstone |
| **Poison Dart Plate** | Same, with poisoned darts. | Arrow Plate + spider eye |
| **Crusher Plate** | Gravel drops from the ceiling and crushes them (9 damage, slowness). | plate + 2 gravel + iron ingot |
| **Flame Jet Plate** | Sets them on fire and lights the floor around them. | plate + flint and steel + coal |
| **Flood Plate** | Fills the room with water for 10 seconds (just around them if they're outdoors). | plate + water bucket |
| **Smoke Trap Plate** | Blindness, darkness, and slowness for everyone hostile within 5 blocks. | plate + gunpowder + coal |
| **Bear Trap** | Snaps shut: 4 damage and holds them in place for 3 seconds. Visible. | shaped: iron ingots around a string |
| **Spikes** | Hurts anything standing in them. Put them at the bottom of a pit. | shaped: 3 iron, 3 stone (makes 2) |
| **Caltrops** | Small damage and heavy slowness while they walk through. Also thrown from a Caltrop Pouch. | Caltrop Pouch |
| **False Floor** | A solid-looking floor. When someone walks on it, it and every False Floor block joined to it drop away for 5 seconds. Build a lava or spike pit under it. | piston + redstone + 4 cobblestone (makes 4) |
| **Launch Tripwire Post** | An invisible tripwire runs from the post toward where you stood, up to 10 blocks. Crossing it throws them back the way they came. | tripwire hook + slime ball + piston |
| **Snare Tripwire Post** | Same tripwire; yanks them into the air and leaves them hanging in cobweb for 8 seconds. | tripwire hook + 3 string |
| **Dart Launcher** | A wall block that fires for nearby Arrow and Poison Dart Plates. | dispenser + stone |
| **Arrow Turret** | Shoots the nearest intruder or hostile mob it can see within 16 blocks, once a second. | shaped: observer, dispenser, cobblestone, redstone |

Trap arrows vanish when they land, so turrets can't be farmed for arrows.

## Home defense

- **Owner and trust list.** Traps, turrets, and alarms ignore the player who placed them and anyone on that player's trust list. Use the **Trust Ledger** (book + gold ingot) to tap names on and off the list, or the commands `/atb:trust <player>`, `/atb:untrust <player>` and `/atb:trusted`. Trust is one-way: trusting a friend doesn't make their traps safe for you.
- **Alarm Block.** Rings and sends you and your trusted friends a chat alert when an intruder comes within 10 blocks. Tap it with an empty hand to switch between players only and players plus hostile mobs. (note block + observer)
- **Decoy Chest.** Looks like loot. When anyone else opens it, it explodes, or in ambush mode it releases zombies and silverfish. Sneak and use it to switch modes. (chest + TNT)
- **Camouflage.** Plates, false floors, tripwire posts, dart launchers, and alarms take on the look of the block they sit on or next to: stone, cobblestone, dirt, grass, sand, oak or spruce planks, stone bricks, deepslate, sandstone, or gravel. To change it, use one of those blocks on your trap. Use a stick to show the trap's own texture again.
- **Disarm Kit.** Use it on someone else's trap to defuse it and keep it. It works 60% of the time, or 85% if you're sneaking; otherwise the trap goes off on you. Sneak while holding it to see traps and tripwires within 8 blocks. On your own traps it just picks them up. Mining someone else's trap without a kit has a 50% chance to set it off. (shears + stick + string)

## Assassin tools

- **Smoke Bomb** (throw): you turn invisible for 10 seconds with a burst of speed; everyone else within 5 blocks is blinded. (gunpowder + coal + string, makes 2)
- **Throwing Knife** (throw): 5 damage, 10 from behind. Pick it back up where it lands. (iron ingot diagonal over a stick, makes 4)
- **Caltrop Pouch** (throw): scatters caltrops where it lands. (iron ingot + flint + leather, makes 4)
- **Grappling Hook** (use): fires a hook and pulls you to the block it hits, with a soft landing. Hook a mob or player to yank them toward you. 64 uses. (tripwire hook + lead + iron ingot)
- **Poison Vial** (use): coats your weapon, so your next 3 hits poison. (glass bottle + spider eye + sugar)
- **Hidden Blade**: 6 damage weapon. Hitting from behind adds 10 more, or 14 while sneaking. (shaped: iron ingots and leather)
- **Disguise Cloak** (chestplate): while you sneak in it you're invisible, so mobs lose track of you. (shaped: leather around black wool)

## Testing on your own

Your traps ignore you, so in single player use a zombie, or run `/atb:selftest` to let your own traps, turrets, and alarms go off on you. Run it again to turn it off. See [docs/TESTING.md](docs/TESTING.md) for the in-game test list.

## Versioning and releases

The version lives in `VERSION` (semantic versioning) and shows in each pack's description in Minecraft's pack list. In-game pack names never change, because a new name makes Minecraft treat it as a different add-on; only the versioned file names in `releases/` carry the version.

To release: bump `VERSION` in your PR and run `npm run release`, which stamps the version into both manifests and rebuilds the files in `releases/`. When the PR merges to `main`, the Release workflow publishes GitHub Release `vX.Y.Z` with the files attached, including the fixed-name `AssassinsToolbox.mcaddon` that the website links to. The version on diagonalwalnut.com is read from the latest release, so it updates on its own. If `VERSION` was not bumped, no new release is made.

## Development

Requires Node 22.

```
npm install
npm test            # unit tests for the geometry, trust, and tool rules
npm run typecheck
npm run gen         # regenerate block/item/entity/recipe JSON, textures, and language files (output is committed)
npm run package     # stamps VERSION into the manifests and builds dist/AssassinsToolbox_vX.Y.Z.mcaddon (+ .mcpack files)
npm run release     # same, and copies the files into releases/ for committing
```

- `src/core/` is pure logic with no Minecraft imports. `src/core/catalog.json` lists every trap and camouflage skin, and is read by both the script and the asset generator.
- `src/mc/` is the Minecraft side: `registry.ts` (who owns which trap), `scanner.ts` (noticing people on plates and tripwires, and near turrets and alarms), `effects.ts` (what each trap does), `defense.ts` (placing, camouflage, disarming, decoys), `tools.ts` (assassin tools), and `trust.ts` (trust lists, ledger, and commands).
- Only stable `@minecraft/server` and `@minecraft/server-ui` APIs are used, so no experiments are needed.
