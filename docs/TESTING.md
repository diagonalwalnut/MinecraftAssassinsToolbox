# In-game test list (v0.1)

Import `AssassinsToolbox_vX.Y.Z.mcaddon` (from `releases/`, `npm run package`, or the Build workflow's artifact on GitHub), then make a **Creative** test world with both packs active. Run `/atb:selftest` so your own traps go off on you, or spawn zombies to walk into them. Several numbers (launch distance, damage, timings) are first guesses; tell me what feels off.

## Placing and camouflage
- [ ] Every trap and tool shows up in the Creative inventory with its name and icon.
- [ ] Place a plate on grass, stone, and planks: it takes that look. On an odd block (diamond) it keeps its own symbol.
- [ ] Use a stone block on a placed plate: it turns to stone and you keep the stone in your hand. A stick shows the trap's own texture.
- [ ] The action bar says "<Trap> armed" when you place one.

## Plates
- [ ] Landmine: explodes once, then it's gone.
- [ ] Launch Plate: throws you the way you faced when placing it. **How far?** (aiming for ~8-10 blocks)
- [ ] Arrow Plate with 2 Dart Launchers on the walls nearby: each launcher fires twice at you. Without launchers: arrows drop from above.
- [ ] Poison Dart Plate: same, and hits poison you. Trap arrows disappear after landing.
- [ ] Crusher Plate indoors: gravel falls from the ceiling and you take damage. Outdoors: gravel falls from ~6 up.
- [ ] Flame Jet Plate: you catch fire and the floor around you lights up.
- [ ] Flood Plate in a small room: the room fills with water, then drains after ~10 seconds. Outdoors: only the spot around you.
- [ ] Smoke Trap Plate: blindness and darkness.
- [ ] Bear Trap: snaps shut (model changes), holds you for 3 seconds, then opens again.
- [ ] Spikes at the bottom of a pit: repeated damage while standing in them.
- [ ] Caltrops: slow you and hurt a little.

## Floors and tripwires
- [ ] False Floor over a lava pit: a 3x3 patch drops out together when you step on it, and comes back after 5 seconds.
- [ ] Launch Tripwire Post: place it facing away from you, walk back through the line: you're thrown back.
- [ ] Snare Tripwire Post: you're lifted, then stuck in cobweb that disappears after ~8 seconds.
- [ ] A block placed in the tripwire's path shortens it.

## Devices
- [ ] Arrow Turret shoots a zombie within 16 blocks, but not through walls.
- [ ] Turret doesn't shoot you (with self-test off) or a trusted friend.
- [ ] Alarm: a second player (or you with self-test on) walking near it rings the bell and sends a chat alert. Tap with an empty hand to include hostile mobs.
- [ ] Decoy Chest: opened by someone else, it explodes. Sneak-use it yourself to switch to ambush: zombies and silverfish appear instead.

## Trust and disarming (needs a second player for full testing)
- [ ] Trust Ledger lists online players; tapping toggles trusted. `/atb:trust`, `/atb:untrust`, `/atb:trusted` work.
- [ ] A trusted friend walks over your traps safely; an untrusted one sets them off.
- [ ] Disarm Kit on your own trap picks it up. On someone else's: usually disarms (owner gets a message), sometimes sets it off.
- [ ] Sneaking with a Disarm Kit shows angry-villager puffs on nearby traps and red dust along tripwires.

## Assassin tools
- [ ] Smoke Bomb: you go invisible with speed; nearby mobs and players are blinded.
- [ ] Throwing Knife: damages a mob; more from behind. Misses drop the knife back.
- [ ] Caltrop Pouch: thrown on the ground leaves 2-4 caltrops.
- [ ] Grappling Hook: aim at a wall or ceiling and get pulled toward it, landing softly. Hook a mob to pull it to you. **Does the pull feel right?**
- [ ] Poison Vial: next 3 hits poison, then a message says it wore off. You get the bottle back.
- [ ] Hidden Blade: "Backstab!" and big damage from behind.
- [ ] Disguise Cloak: wear it and sneak: you go invisible.
