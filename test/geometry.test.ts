import { describe, expect, it } from "vitest";
import { aimVelocity, beamCells, cellKey, dirFromVector, floodFill, isBehind, parseCellKey, pullTowards } from "../src/core/geometry";

describe("cell keys", () => {
  it("round-trip", () => {
    const k = cellKey("minecraft:overworld", { x: -3, y: 64, z: 10 });
    expect(parseCellKey(k)).toEqual({ dim: "minecraft:overworld", pos: { x: -3, y: 64, z: 10 } });
  });
});

describe("dirFromVector", () => {
  it("picks the dominant axis", () => {
    expect(dirFromVector({ x: 0.9, z: 0.1 })).toBe("e");
    expect(dirFromVector({ x: -0.9, z: 0.3 })).toBe("w");
    expect(dirFromVector({ x: 0.2, z: 0.8 })).toBe("s");
    expect(dirFromVector({ x: 0.2, z: -0.8 })).toBe("n");
  });
});

describe("beamCells", () => {
  it("runs until blocked", () => {
    const wall = 4;
    const cells = beamCells({ x: 0, y: 0, z: 0 }, "e", 10, (p) => p.x < wall);
    expect(cells.map((c) => c.x)).toEqual([1, 2, 3]);
  });
  it("stops at max length", () => {
    expect(beamCells({ x: 0, y: 5, z: 0 }, "n", 10, () => true)).toHaveLength(10);
    expect(beamCells({ x: 0, y: 5, z: 0 }, "n", 10, () => true)[0]).toEqual({ x: 0, y: 5, z: -1 });
  });
});

describe("isBehind", () => {
  it("is true when the victim faces away from the attacker", () => {
    // victim looks north (-z); attacker is south of them, so the attack goes north too
    expect(isBehind({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -1 })).toBe(true);
  });
  it("is false face to face", () => {
    expect(isBehind({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 })).toBe(false);
  });
  it("is false from the side", () => {
    expect(isBehind({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 })).toBe(false);
  });
  it("ignores looking up or down", () => {
    expect(isBehind({ x: 0, y: -0.95, z: -0.3 }, { x: 0, y: 0.5, z: -1 })).toBe(true);
  });
});

describe("aimVelocity", () => {
  it("aims along the line with a little lift for gravity", () => {
    const v = aimVelocity({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 2);
    expect(v.x).toBeCloseTo(2);
    expect(v.y).toBeGreaterThan(0);
    expect(v.z).toBeCloseTo(0);
  });
  it("lands near the target when simulated", () => {
    const from = { x: 0, y: 0, z: 0 };
    const to = { x: 12, y: 1, z: 5 };
    const g = 0.05;
    const v = aimVelocity(from, to, 1.8, g);
    let p = { ...from };
    let vy = v.y;
    const ticks = Math.round(Math.hypot(12, 1, 5) / 1.8);
    for (let i = 0; i < ticks; i++) {
      p = { x: p.x + v.x, y: p.y + vy, z: p.z + v.z };
      vy -= g;
    }
    expect(Math.abs(p.y - to.y)).toBeLessThan(1);
  });
});

describe("pullTowards", () => {
  it("pulls horizontally toward the target and caps strength", () => {
    const { horizontal, vertical } = pullTowards({ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 });
    expect(horizontal.x).toBeCloseTo(4);
    expect(horizontal.z).toBeCloseTo(0);
    expect(vertical).toBeGreaterThanOrEqual(0.4);
  });
  it("lifts more for higher targets", () => {
    const low = pullTowards({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }).vertical;
    const high = pullTowards({ x: 0, y: 0, z: 0 }, { x: 5, y: 8, z: 0 }).vertical;
    expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThanOrEqual(1.6);
  });
});

describe("floodFill", () => {
  it("fills a closed room and stops", () => {
    // a 3x2x3 room of air surrounded by walls
    const air = (p: { x: number; y: number; z: number }) => p.x >= 0 && p.x < 3 && p.y >= 0 && p.y < 2 && p.z >= 0 && p.z < 3;
    const { cells, hitLimit } = floodFill([{ x: 1, y: 0, z: 1 }], air, { limit: 100, radius: 5 });
    expect(cells).toHaveLength(18);
    expect(hitLimit).toBe(false);
  });
  it("reports open spaces", () => {
    const { cells, hitLimit } = floodFill([{ x: 0, y: 0, z: 0 }], () => true, { limit: 50, radius: 5 });
    expect(cells).toHaveLength(50);
    expect(hitLimit).toBe(true);
  });
  it("can stay on one level", () => {
    const floor = (p: { x: number; y: number; z: number }) => Math.abs(p.x) <= 1 && Math.abs(p.z) <= 1;
    const { cells } = floodFill([{ x: 0, y: 0, z: 0 }], floor, { limit: 100, radius: 8, flat: true });
    expect(cells).toHaveLength(9);
    expect(cells.every((c) => c.y === 0)).toBe(true);
  });
});
