import { describe, expect, it } from "vitest";
import { SKIN_NAMES, skinFor, trapDef, TRAPS } from "../src/core/catalog";
import { bladeBonus, disarmChance, knifeDamage } from "../src/core/odds";

describe("catalog", () => {
  it("has unique trap ids", () => {
    expect(new Set(TRAPS.map((t) => t.id)).size).toBe(TRAPS.length);
  });
  it("looks traps up by block id", () => {
    expect(trapDef("atb:landmine")?.kind).toBe("plate");
    expect(trapDef("atb:false_floor")?.kind).toBe("floor");
    expect(trapDef("minecraft:stone")).toBeUndefined();
  });
  it("maps vanilla blocks to camouflage", () => {
    expect(SKIN_NAMES[skinFor("minecraft:grass_block")!]).toBe("grass");
    expect(SKIN_NAMES[skinFor("minecraft:cobbled_deepslate")!]).toBe("deepslate");
    expect(skinFor("minecraft:diamond_block")).toBeUndefined();
    expect(SKIN_NAMES[0]).toBe("plain");
  });
});

describe("tool rules", () => {
  it("backstabs hit harder", () => {
    expect(knifeDamage(true)).toBeGreaterThan(knifeDamage(false));
    expect(bladeBonus(false, true)).toBe(0);
    expect(bladeBonus(true, true)).toBeGreaterThan(bladeBonus(true, false));
  });
  it("sneaking makes disarming safer", () => {
    expect(disarmChance(true)).toBeGreaterThan(disarmChance(false));
  });
});
