// Generates the block, item, entity and recipe definitions, the textures, and the language files.
// Run with `npm run gen`. Output is committed so the packs work without running this.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Canvas } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BP = join(ROOT, "packs/AssassinsToolboxBP");
const RP = join(ROOT, "packs/AssassinsToolboxRP");
const FORMAT = "1.21.60";
const NS = "atb";
const catalog = JSON.parse(readFileSync(join(ROOT, "src/core/catalog.json"), "utf8"));

const write = (path, data) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + "\n");
};

// Start clean so removed things don't linger.
for (const d of ["blocks", "items", "entities", "recipes"]) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ["textures", "entity", "models"]) rmSync(join(RP, d), { recursive: true, force: true });

const lang = [];
const terrain = {};
const itemAtlas = {};

// ---------------------------------------------------------------- pixel art
// Sprites are 16x16 ASCII art. Each character picks a colour from the palette; "." is clear.
const PAL = {
  ".": [0, 0, 0, 0],
  k: [24, 24, 28],
  K: [52, 52, 58],
  g: [96, 96, 104],
  G: [140, 140, 148],
  w: [200, 200, 208],
  W: [240, 240, 245],
  r: [150, 28, 28],
  R: [215, 50, 40],
  o: [235, 120, 30],
  y: [250, 210, 60],
  l: [90, 170, 40],
  L: [150, 220, 80],
  b: [40, 80, 200],
  B: [90, 160, 240],
  c: [110, 70, 40],
  C: [160, 110, 60],
  t: [200, 160, 100],
  p: [80, 40, 110],
  P: [130, 70, 170],
  s: [70, 70, 74],
  S: [110, 110, 116],
};

function sprite(rows, bg) {
  const c = new Canvas(16, 16);
  if (bg) c.fill(bg);
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== " " && ch !== "." && c.set(x, y, PAL[ch])));
  return c;
}

function noisy(base, spread, seed = 1) {
  const c = new Canvas(16, 16);
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const n = Math.round((rnd() - 0.5) * spread);
      c.set(x, y, base.map((v) => Math.max(0, Math.min(255, v + n))));
    }
  return c;
}

function overlay(c, rows) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== " " && ch !== "." && c.set(x, y, PAL[ch])));
  return c;
}

function saveBlockTex(name, canvas) {
  const rel = `textures/blocks/atb/${name}`;
  write(join(RP, rel + ".png"), canvas.png());
  terrain[`atb_${name}`] = { textures: rel };
}
function saveItemTex(name, canvas) {
  const rel = `textures/items/atb/${name}`;
  write(join(RP, rel + ".png"), canvas.png());
  itemAtlas[`atb_${name}`] = { textures: rel };
}

// Plate background: dark stone with a bevelled rim.
function plateBase() {
  const c = noisy([92, 92, 98], 18, 7);
  for (let i = 0; i < 16; i++) {
    c.set(i, 0, PAL.G);
    c.set(0, i, PAL.G);
    c.set(i, 15, PAL.k);
    c.set(15, i, PAL.k);
  }
  return c;
}

const SYMBOLS = {
  landmine: [
    "................",
    "................",
    "................",
    "......kkkk......",
    "....kkKKKKkk....",
    "....kKKRRKKk....",
    "...kKKRRRRKKk...",
    "...kKRRWRRRKk...",
    "...kKRRRRRRKk...",
    "...kKKRRRRKKk...",
    "....kKKRRKKk....",
    "....kkKKKKkk....",
    "......kkkk......",
    "................",
    "................",
    "................",
  ],
  launch_plate: [
    "................",
    "................",
    ".......LL.......",
    "......LLLL......",
    ".....LL..LL.....",
    "....LL....LL....",
    "...LL......LL...",
    ".......LL.......",
    "......LLLL......",
    ".....LL..LL.....",
    "....LL....LL....",
    "...LL......LL...",
    "................",
    "................",
    "................",
    "................",
  ],
  arrow_plate: [
    "................",
    "................",
    ".......W........",
    "......WWW.......",
    ".....WWWWW......",
    ".......C........",
    ".......C........",
    ".......C........",
    ".......C........",
    ".......C........",
    "......wCw.......",
    ".....w.C.w......",
    "....w..C..w.....",
    "................",
    "................",
    "................",
  ],
  poison_plate: [
    "................",
    "................",
    ".......l........",
    "......lLl.......",
    "......lLl.......",
    ".....lLLLl......",
    ".....lLLLl......",
    "....lLLWLLl.....",
    "....lLWLLLl.....",
    "....lLLLLLl.....",
    "....llLLLll.....",
    ".....lllll......",
    "................",
    "................",
    "................",
    "................",
  ],
  crusher_plate: [
    "................",
    "................",
    "...wwwwwwwwww...",
    "...wGGGGGGGGw...",
    "...wwwwwwwwww...",
    "......wGGw......",
    "......wGGw......",
    "....wwwGGwww....",
    "....wGGGGGGw....",
    "....wwwwwwww....",
    "................",
    "..R..R..R..R....",
    "...R..R..R..R...",
    "................",
    "................",
    "................",
  ],
  flame_plate: [
    "................",
    "................",
    ".......o........",
    "......oo........",
    "......oRo.......",
    ".....oRRo...o...",
    "....oRRyRo.oo...",
    "....oRyyRooRo...",
    "...oRRyyyRRRo...",
    "...oRyyWyyRRo...",
    "...oRyyWWyyRo...",
    "....oRyyyyRo....",
    ".....ooooooo....",
    "................",
    "................",
    "................",
  ],
  flood_plate: [
    "................",
    "................",
    "................",
    "..B...B...B...B.",
    ".BbB.BbB.BbB.Bb.",
    "Bb..Bb..Bb..Bb..",
    "................",
    "..B...B...B...B.",
    ".BbB.BbB.BbB.Bb.",
    "Bb..Bb..Bb..Bb..",
    "................",
    "..B...B...B...B.",
    ".BbB.BbB.BbB.Bb.",
    "Bb..Bb..Bb..Bb..",
    "................",
    "................",
  ],
  smoke_plate: [
    "................",
    "................",
    "................",
    "......www.......",
    "....wwWWWww.....",
    "...wWWWWWWWw....",
    "..wWWWwwWWWWw...",
    "..wWWw..wWWWw...",
    "...ww....www....",
    "......ww........",
    ".....wWWw.......",
    ".....wWWw.......",
    "......ww........",
    "................",
    "................",
    "................",
  ],
};

// ---------------------------------------------------------------- geometry
const FULL = "minecraft:geometry.full_block";
function cube(origin, size) {
  const f = (w, h) => ({ uv: [0, 0], uv_size: [Math.min(16, w), Math.min(16, h)] });
  return {
    origin,
    size,
    uv: {
      north: f(size[0], size[1]),
      south: f(size[0], size[1]),
      east: f(size[2], size[1]),
      west: f(size[2], size[1]),
      up: f(size[0], size[2]),
      down: f(size[0], size[2]),
    },
  };
}
function geo(id, cubes) {
  return {
    format_version: "1.12.0",
    "minecraft:geometry": [
      { description: { identifier: `geometry.atb_${id}`, texture_width: 16, texture_height: 16 }, bones: [{ name: "root", pivot: [0, 0, 0], cubes }] },
    ],
  };
}
const geometries = {
  plate: geo("plate", [cube([-8, 0, -8], [16, 1, 16])]),
  caltrops: geo("caltrops", [cube([-8, 0, -8], [16, 1, 16])]),
  spikes: geo(
    "spikes",
    [-5, 0, 5].flatMap((x, i) => [-5, 0, 5].map((z, j) => cube([x - 1, 0, z - 1], [2, 6 + ((i + j) % 3) * 3, 2]))).concat([cube([-8, 0, -8], [16, 1, 16])]),
  ),
  bear_trap: geo("bear_trap", [
    cube([-6, 0, -6], [12, 1, 12]),
    ...[-5, -2, 1, 4].flatMap((x) => [cube([x, 1, -6], [1, 2, 1]), cube([x, 1, 5], [1, 2, 1])]),
    cube([-1, 1, -1], [2, 1, 2]),
  ]),
  bear_trap_sprung: geo("bear_trap_sprung", [
    cube([-6, 0, -6], [12, 1, 12]),
    cube([-6, 1, -1], [12, 6, 1]),
    cube([-6, 1, 0], [12, 6, 1]),
  ]),
  turret: geo("turret", [cube([-7, 0, -7], [14, 10, 14]), cube([-4, 10, -4], [8, 5, 8]), cube([-1, 11, -10], [2, 2, 6])]),
  chest: geo("chest", [cube([-7, 0, -7], [14, 14, 14])]),
};
for (const [k, g] of Object.entries(geometries)) write(join(RP, `models/blocks/atb_${k}.geo.json`), g);

// ---------------------------------------------------------------- camouflage skins
const SKINS = catalog.skins;
SKINS.forEach((s, i) => {
  if (!i) return;
  terrain[`atb_skin_${s.name}_top`] = { textures: s.top };
  terrain[`atb_skin_${s.name}_side`] = { textures: s.side };
});

// ---------------------------------------------------------------- block textures
const tex = {};
for (const [id, rows] of Object.entries(SYMBOLS)) {
  saveBlockTex(id, overlay(plateBase(), rows));
  tex[id] = { top: `atb_${id}`, side: `atb_${id}` };
}

// False floor: stone bricks with a crack (looks like nothing special on purpose; the plain look
// is still slightly "off" so a careful player can spot it).
{
  const c = noisy([122, 122, 126], 14, 3);
  for (let x = 0; x < 16; x++) {
    c.set(x, 7, PAL.g);
    c.set(x, 15, PAL.g);
  }
  for (let y = 0; y < 7; y++) c.set(7, y, PAL.g);
  for (let y = 8; y < 15; y++) c.set(0, y, PAL.g);
  for (const [x, y] of [[3, 2], [4, 3], [4, 4], [5, 5], [10, 9], [11, 10], [11, 11], [12, 12], [12, 13]]) c.set(x, y, PAL.k);
  saveBlockTex("false_floor", c);
  tex.false_floor = { top: "atb_false_floor", side: "atb_false_floor" };
}

const woodPost = (seed) => {
  const c = noisy([120, 84, 48], 16, seed);
  for (let y = 0; y < 16; y++) {
    c.set(0, y, PAL.c);
    c.set(15, y, PAL.c);
  }
  return c;
};
saveBlockTex(
  "tripwire_launcher",
  overlay(woodPost(5), [
    "................",
    "......kkkk......",
    ".....kGGGGk.....",
    ".....kG..Gk.....",
    "......k..Gk.....",
    ".........Gk.....",
    "........kGk.....",
    "......kkGk......",
    "......kGk.......",
    "......kGk.......",
    ".......L........",
    "......LLL.......",
    ".....LL.LL......",
    "....LL...LL.....",
    "................",
    "................",
  ]),
);
saveBlockTex(
  "tripwire_snare",
  overlay(woodPost(6), [
    "................",
    "......kkkk......",
    ".....kGGGGk.....",
    ".....kG..Gk.....",
    "......k..Gk.....",
    ".........Gk.....",
    "........kGk.....",
    "......kkGk......",
    "......kGk.......",
    "...W..W..W..W...",
    "....W.W.W..W....",
    "WWWWWWWWWWWWWWWW",
    "....W.W.W..W....",
    "...W..W..W..W...",
    "................",
    "................",
  ]),
);
tex.tripwire_launcher = { top: "atb_tripwire_launcher", side: "atb_tripwire_launcher" };
tex.tripwire_snare = { top: "atb_tripwire_snare", side: "atb_tripwire_snare" };

{
  const c = noisy([110, 110, 114], 16, 9);
  for (const [x, y] of [[3, 3], [7, 3], [11, 3], [3, 7], [7, 7], [11, 7], [3, 11], [7, 11], [11, 11]]) {
    c.fill(PAL.k, x, y, 2, 2);
  }
  saveBlockTex("dart_launcher", c);
  tex.dart_launcher = { top: "atb_dart_launcher", side: "atb_dart_launcher" };
}

saveBlockTex(
  "alarm",
  overlay(noisy([180, 120, 70], 20, 11), [
    "................",
    ".......yy.......",
    "......yyyy......",
    ".....yWyyyy.....",
    ".....yWyyyy.....",
    ".....yyyyyy.....",
    "....yyyyyyyy....",
    "....yyyyyyyy....",
    "...yyyyyyyyyy...",
    "...cccccccccc...",
    "......yyyy......",
    ".......yy.......",
    "................",
    "..R..........R..",
    ".R............R.",
    "................",
  ]),
);
tex.alarm = { top: "atb_alarm", side: "atb_alarm" };

saveBlockTex("turret_side", overlay(noisy([70, 70, 76], 16, 13), ["", "", "", "", "", ".......kk.......", ".......kk.......", ".......kk.......", "....kkkkkkkk....", ".......kk.......", ".......kk.......", ".......kk.......", "", "", "", ""].map((r) => r.padEnd(16, "."))));
saveBlockTex("decoy_chest", (() => {
  const c = noisy([150, 100, 50], 18, 17);
  for (let x = 0; x < 16; x++) {
    c.set(x, 0, PAL.c);
    c.set(x, 15, PAL.c);
    c.set(x, 5, PAL.c);
  }
  for (let y = 0; y < 16; y++) {
    c.set(0, y, PAL.c);
    c.set(15, y, PAL.c);
  }
  c.fill(PAL.G, 7, 4, 2, 3);
  return c;
})());
saveBlockTex("iron", noisy([150, 150, 156], 30, 19));
saveBlockTex(
  "caltrops",
  sprite([
    "................",
    "..S.............",
    ".SgS......S.....",
    "..S......SgS....",
    "..........S.....",
    "................",
    ".....S..........",
    "....SgS.......S.",
    ".....S.......SgS",
    "..............S.",
    "..S.............",
    ".SgS.....S......",
    "..S.....SgS.....",
    ".........S......",
    "................",
    "................",
  ]),
);

// ---------------------------------------------------------------- blocks
const mat = (top, side, render = "opaque") => ({
  "*": { texture: side, render_method: render },
  up: { texture: top, render_method: render },
  ...(top !== side ? { down: { texture: side, render_method: render } } : {}),
});

const SHAPE = {
  plate: { geometry: "geometry.atb_plate", collision: false, selection: { origin: [-8, 0, -8], size: [16, 1, 16] }, seconds: 0.6 },
  full: { geometry: FULL, collision: true, seconds: 1.5 },
  caltrops: { geometry: "geometry.atb_caltrops", collision: false, selection: { origin: [-8, 0, -8], size: [16, 1, 16] }, seconds: 0.2 },
  spikes: { geometry: "geometry.atb_spikes", collision: false, selection: { origin: [-8, 0, -8], size: [16, 12, 16] }, seconds: 1 },
  bear_trap: { geometry: "geometry.atb_bear_trap", collision: false, selection: { origin: [-6, 0, -6], size: [12, 3, 12] }, seconds: 1 },
  turret: { geometry: "geometry.atb_turret", collision: { origin: [-7, 0, -7], size: [14, 15, 14] }, selection: { origin: [-7, 0, -7], size: [14, 15, 14] }, seconds: 2 },
  chest: { geometry: "geometry.atb_chest", collision: { origin: [-7, 0, -7], size: [14, 14, 14] }, selection: { origin: [-7, 0, -7], size: [14, 14, 14] }, seconds: 2.5 },
};

const OWN_MAT = {
  bear_trap: mat("atb_iron", "atb_iron", "alpha_test"),
  spikes: mat("atb_iron", "atb_iron", "alpha_test"),
  caltrops: mat("atb_caltrops", "atb_caltrops", "alpha_test"),
  arrow_turret: mat("atb_turret_side", "atb_turret_side"),
  decoy_chest: mat("atb_decoy_chest", "atb_decoy_chest"),
};

const blockSounds = {};
for (const t of catalog.traps) {
  const id = `${NS}:${t.id}`;
  const shape = SHAPE[t.shape];
  const base = OWN_MAT[t.id] ?? mat(tex[t.id].top, tex[t.id].side, t.shape === "plate" ? "alpha_test" : "opaque");
  const states = {};
  const permutations = [];
  if (t.skin) {
    states["atb:skin"] = { values: { min: 0, max: SKINS.length - 1 } };
    SKINS.forEach((s, i) => {
      if (!i) return;
      permutations.push({
        condition: `q.block_state('atb:skin') == ${i}`,
        components: {
          "minecraft:material_instances": t.shape === "plate"
            ? mat(`atb_skin_${s.name}_top`, `atb_skin_${s.name}_top`)
            : mat(`atb_skin_${s.name}_top`, `atb_skin_${s.name}_side`),
        },
      });
    });
  }
  if (t.id === "bear_trap") {
    states["atb:sprung"] = [false, true];
    permutations.push({ condition: "q.block_state('atb:sprung')", components: { "minecraft:geometry": "geometry.atb_bear_trap_sprung" } });
  }
  const components = {
    "minecraft:geometry": shape.geometry,
    "minecraft:material_instances": base,
    "minecraft:collision_box": shape.collision,
    ...(shape.selection ? { "minecraft:selection_box": shape.selection } : {}),
    "minecraft:destructible_by_mining": { seconds_to_destroy: shape.seconds },
    "minecraft:destructible_by_explosion": { explosion_resistance: t.shape === "full" ? 6 : 1 },
    "minecraft:display_name": `tile.${id}.name`,
    "minecraft:map_color": "#5a5a60",
  };
  if (shape.geometry !== FULL) components["minecraft:light_dampening"] = 0;
  write(join(BP, `blocks/${t.id}.json`), {
    format_version: FORMAT,
    "minecraft:block": {
      description: { identifier: id, menu_category: { category: "items" }, ...(Object.keys(states).length ? { states } : {}) },
      components,
      ...(permutations.length ? { permutations } : {}),
    },
  });
  lang.push(`tile.${id}.name=${t.name}`);
  blockSounds[id] = { sound: t.shape === "full" || t.shape === "plate" ? "stone" : t.shape === "chest" ? "wood" : "metal" };
}
write(join(RP, "blocks.json"), { format_version: [1, 1, 0], ...blockSounds });

// ---------------------------------------------------------------- items
const ITEM_ART = {
  smoke_bomb: [
    "................",
    "..........y.....",
    ".........yo.....",
    "........cc......",
    ".......c........",
    ".....kkkkk......",
    "....kKKKKKk.....",
    "...kKKgKKKKk....",
    "...kKgKKKKKk....",
    "...kKKKKKKKk....",
    "...kKKKKKKKk....",
    "...kKKKKKKKk....",
    "....kKKKKKk.....",
    ".....kkkkk......",
    "................",
    "................",
  ],
  throwing_knife: [
    "................",
    "............W...",
    "...........WG...",
    "..........WG....",
    ".........WG.....",
    "........WG......",
    ".......WG.......",
    "......WG........",
    "....kk.G........",
    ".....kk.........",
    "....c.k.........",
    "...c............",
    "..c.............",
    ".k..............",
    "................",
    "................",
  ],
  caltrop_pouch: [
    "................",
    "................",
    "......cCCc......",
    ".......cc.......",
    ".....cCCCCc.....",
    "....cCCCCCCc....",
    "...cCCtCCCCCc...",
    "...cCtCCCCCCc...",
    "...cCCCCCCCCc...",
    "...cCCCSCCCCc...",
    "...cCCSgSCCCc...",
    "....cCCSCCCc....",
    ".....cccccc.....",
    "................",
    "................",
    "................",
  ],
  grappling_hook: [
    "................",
    "...G.......G....",
    "...GG.....GG....",
    "....GG...GG.....",
    ".....GGGGG......",
    ".......G........",
    ".......G........",
    ".......G........",
    ".......t........",
    "........t.......",
    ".......t........",
    "......t.........",
    ".......t........",
    "........t.......",
    ".......t........",
    "................",
  ],
  poison_vial: [
    "................",
    "......cc........",
    "......cc........",
    ".....wWWw.......",
    "......ww........",
    ".....w..w.......",
    "....w....w......",
    "...wLLLLLLw.....",
    "...wLWLLLLw.....",
    "...wLLLLLLw.....",
    "...wlLLLLLw.....",
    "....wllllw......",
    ".....wwww.......",
    "................",
    "................",
    "................",
  ],
  hidden_blade: [
    "................",
    ".............W..",
    "............WG..",
    "...........WG...",
    "..........WG....",
    ".........WG.....",
    "........WG......",
    "...ccccWG.......",
    "..cCCCCcc.......",
    "..cCyCCCc.......",
    "..cCCCCCc.......",
    "..cCCyCCc.......",
    "..cCCCCCc.......",
    "...ccccc........",
    "................",
    "................",
  ],
  disguise_cloak: [
    "................",
    ".....kkkkkk.....",
    "....kKKKKKKk....",
    "...kKKpppKKKk...",
    "...kKpPPPpKKk...",
    "..kKKpPPPpKKKk..",
    "..kKKKpppKKKKk..",
    "..kKKKKKKKKKKk..",
    "..kKKKKKKKKKKk..",
    ".kKKKKKKKKKKKKk.",
    ".kKKKKKKKKKKKKk.",
    ".kKKKKKKKKKKKKk.",
    ".kKKKKKKKKKKKKk.",
    ".kkkkkkkkkkkkkk.",
    "................",
    "................",
  ],
  disarm_kit: [
    "................",
    "................",
    ".....cccccc.....",
    "....c......c....",
    "...cCCCCCCCCc...",
    "...cCCCCCCCCc...",
    "...cCCGCCGCCc...",
    "...cCCCGGCCCc...",
    "...cCCCGGCCCc...",
    "...cCCRCCRCCc...",
    "...cCRRCCRRCc...",
    "...cCCCCCCCCc...",
    "...cccccccccc...",
    "................",
    "................",
    "................",
  ],
  trust_ledger: [
    "................",
    "...rrrrrrrrrr...",
    "...rRRRRRRRRWr..",
    "...rRRRRRRRRWr..",
    "...rRyyyyyyRWr..",
    "...rRRRRRRRRWr..",
    "...rRRRllRRRWr..",
    "...rRRllllRRWr..",
    "...rRRRllRRRWr..",
    "...rRRRRRRRRWr..",
    "...rRRRRRRRRWr..",
    "...rRRRRRRRRWr..",
    "...rrrrrrrrrWr..",
    "....l.....rrr...",
    "....l...........",
    "................",
  ],
};
for (const [id, rows] of Object.entries(ITEM_ART)) saveItemTex(id, sprite(rows));

const ITEMS = {
  smoke_bomb: { name: "Smoke Bomb", stack: 16, throw: "smoke_bomb_thrown" },
  throwing_knife: { name: "Throwing Knife", stack: 16, throw: "knife_thrown" },
  caltrop_pouch: { name: "Caltrop Pouch", stack: 16, throw: "caltrops_thrown" },
  grappling_hook: { name: "Grappling Hook", stack: 1, durability: 64 },
  poison_vial: { name: "Poison Vial", stack: 16 },
  hidden_blade: { name: "Hidden Blade", stack: 1, durability: 400, weapon: 6 },
  disguise_cloak: { name: "Disguise Cloak", stack: 1, durability: 240, wear: true },
  disarm_kit: { name: "Disarm Kit", stack: 1, durability: 32 },
  trust_ledger: { name: "Trust Ledger", stack: 1 },
};
for (const [id, it] of Object.entries(ITEMS)) {
  const c = {
    "minecraft:icon": { textures: { default: `atb_${id}` } },
    "minecraft:display_name": { value: `item.${NS}:${id}.name` },
    "minecraft:max_stack_size": it.stack,
  };
  if (it.durability) c["minecraft:durability"] = { max_durability: it.durability };
  if (it.throw) {
    c["minecraft:throwable"] = { do_swing_animation: true, launch_power_scale: 1.0, max_launch_power: 1.0 };
    c["minecraft:projectile"] = { projectile_entity: `${NS}:${it.throw}`, minimum_critical_power: 1.0 };
  }
  if (it.weapon) {
    c["minecraft:damage"] = { value: it.weapon };
    c["minecraft:hand_equipped"] = { value: true };
    c["minecraft:enchantable"] = { slot: "sword", value: 14 };
    c["minecraft:can_destroy_in_creative"] = { value: false };
  }
  if (it.wear) {
    c["minecraft:wearable"] = { slot: "slot.armor.chest", protection: 3 };
    c["minecraft:enchantable"] = { slot: "armor_torso", value: 12 };
  }
  write(join(BP, `items/${id}.json`), {
    format_version: FORMAT,
    "minecraft:item": { description: { identifier: `${NS}:${id}`, menu_category: { category: "equipment" } }, components: c },
  });
  lang.push(`item.${NS}:${id}.name=${it.name}`);
}

// ---------------------------------------------------------------- projectiles
const PROJECTILES = {
  smoke_bomb_thrown: { name: "Smoke Bomb", texture: "smoke_bomb", gravity: 0.05, power: 1.2 },
  knife_thrown: { name: "Throwing Knife", texture: "throwing_knife", gravity: 0.025, power: 1.8 },
  caltrops_thrown: { name: "Caltrops", texture: "caltrop_pouch", gravity: 0.05, power: 1.0 },
  grapple_hook: { name: "Grappling Hook", texture: "grappling_hook", gravity: 0.015, power: 2.4 },
};
for (const [id, p] of Object.entries(PROJECTILES)) {
  write(join(BP, `entities/${id}.json`), {
    format_version: FORMAT,
    "minecraft:entity": {
      description: { identifier: `${NS}:${id}`, is_spawnable: false, is_summonable: true, is_experimental: false },
      components: {
        "minecraft:collision_box": { width: 0.25, height: 0.25 },
        "minecraft:projectile": {
          on_hit: { stick_in_ground: { shake_time: 0 } },
          power: p.power,
          gravity: p.gravity,
          angle_offset: 0,
          inertia: 0.99,
          liquid_inertia: 0.6,
          uncertainty_base: 1,
          uncertainty_multiplier: 0,
          anchor: 1,
          offset: [0, -0.1, 0],
        },
        "minecraft:physics": {},
        "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: true },
        "minecraft:despawn": { despawn_from_distance: { min_distance: 64, max_distance: 128 } },
      },
    },
  });
  write(join(RP, `entity/${id}.entity.json`), {
    format_version: "1.10.0",
    "minecraft:client_entity": {
      description: {
        identifier: `${NS}:${id}`,
        materials: { default: "snowball" },
        textures: { default: `textures/items/atb/${p.texture}` },
        geometry: { default: "geometry.item_sprite" },
        render_controllers: ["controller.render.item_sprites"],
        animations: { flying: "animation.actor.billboard" },
        scripts: { animate: ["flying"] },
      },
    },
  });
  lang.push(`entity.${NS}:${id}.name=${p.name}`);
}

// ---------------------------------------------------------------- recipes
const I = (id) => ({ item: id.includes(":") ? id : `minecraft:${id}` });
function shapeless(id, ingredients, count = 1) {
  write(join(BP, `recipes/${id}.json`), {
    format_version: "1.20.10",
    "minecraft:recipe_shapeless": {
      description: { identifier: `${NS}:${id}` },
      tags: ["crafting_table"],
      ingredients: ingredients.map(I),
      result: { item: `${NS}:${id}`, count },
      unlock: [{ context: "AlwaysUnlocked" }],
    },
  });
}
function shaped(id, pattern, key, count = 1) {
  write(join(BP, `recipes/${id}.json`), {
    format_version: "1.20.10",
    "minecraft:recipe_shaped": {
      description: { identifier: `${NS}:${id}` },
      tags: ["crafting_table"],
      pattern,
      key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, I(v)])),
      result: { item: `${NS}:${id}`, count },
      unlock: [{ context: "AlwaysUnlocked" }],
    },
  });
}
const PLATE = "stone_pressure_plate";
shapeless("landmine", [PLATE, "tnt"]);
shapeless("launch_plate", [PLATE, "slime_ball", "piston"]);
shapeless("arrow_plate", [PLATE, "arrow", "arrow", "arrow", "redstone"]);
shapeless("poison_plate", ["atb:arrow_plate", "spider_eye"]);
shapeless("crusher_plate", [PLATE, "gravel", "gravel", "iron_ingot"]);
shapeless("flame_plate", [PLATE, "flint_and_steel", "coal"]);
shapeless("flood_plate", [PLATE, "water_bucket"]);
shapeless("smoke_plate", [PLATE, "gunpowder", "coal"]);
shaped("bear_trap", ["I I", "ISI", "III"], { I: "iron_ingot", S: "string" });
shaped("spikes", [" I ", "I I", "SSS"], { I: "iron_ingot", S: "stone" }, 2);
shapeless("caltrops", ["atb:caltrop_pouch"]);
shapeless("false_floor", ["piston", "redstone", "cobblestone", "cobblestone", "cobblestone", "cobblestone"], 4);
shapeless("tripwire_launcher", ["tripwire_hook", "slime_ball", "piston"]);
shapeless("tripwire_snare", ["tripwire_hook", "string", "string", "string"]);
shapeless("dart_launcher", ["dispenser", "stone"]);
shaped("arrow_turret", [" O ", "CDC", "CRC"], { O: "observer", C: "cobblestone", D: "dispenser", R: "redstone" });
shapeless("alarm", ["noteblock", "observer"]);
shapeless("decoy_chest", ["chest", "tnt"]);
shapeless("smoke_bomb", ["gunpowder", "coal", "string"], 2);
shaped("throwing_knife", [" I", "S "], { I: "iron_ingot", S: "stick" }, 4);
shapeless("caltrop_pouch", ["iron_ingot", "flint", "leather"], 4);
shapeless("grappling_hook", ["tripwire_hook", "lead", "iron_ingot"]);
shapeless("poison_vial", ["glass_bottle", "spider_eye", "sugar"]);
shaped("hidden_blade", [" I", "LI"], { I: "iron_ingot", L: "leather" });
shaped("disguise_cloak", ["L L", "LWL", "LLL"], { L: "leather", W: "black_wool" });
shapeless("disarm_kit", ["shears", "stick", "string"]);
shapeless("trust_ledger", ["book", "gold_ingot"]);

// ---------------------------------------------------------------- atlases, language, icons
write(join(RP, "textures/terrain_texture.json"), { resource_pack_name: "assassinstoolbox", texture_name: "atlas.terrain", padding: 8, num_mip_levels: 4, texture_data: terrain });
write(join(RP, "textures/item_texture.json"), { resource_pack_name: "assassinstoolbox", texture_name: "atlas.items", texture_data: itemAtlas });

const packLang = (desc) => [`pack.name=Assassin's Toolbox`, `pack.description=${desc}`];
write(join(RP, "texts/en_US.lang"), [...packLang("Textures and models for the Assassin's Toolbox add-on."), ...lang].join("\n") + "\n");
write(join(BP, "texts/en_US.lang"), [...packLang("Traps, assassin tools, and home defense."), ...lang].join("\n") + "\n");
write(join(RP, "texts/languages.json"), ["en_US"]);
write(join(BP, "texts/languages.json"), ["en_US"]);

// Pack icon: a dagger over a dark red shield.
function packIcon() {
  const c = new Canvas(64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x - 31.5, y - 31.5);
      c.set(x, y, d < 30 ? (d < 27 ? [110 - d, 18, 24] : [40, 10, 14]) : [20, 20, 24]);
    }
  const knife = sprite(ITEM_ART.hidden_blade);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4;
      if (knife.px[i + 3]) c.fill([knife.px[i], knife.px[i + 1], knife.px[i + 2]], 8 + x * 3, 8 + y * 3, 3, 3);
    }
  return c;
}
write(join(RP, "pack_icon.png"), packIcon().png());
write(join(BP, "pack_icon.png"), packIcon().png());

console.log(`Generated ${catalog.traps.length} blocks, ${Object.keys(ITEMS).length} items, ${Object.keys(PROJECTILES).length} projectiles.`);
