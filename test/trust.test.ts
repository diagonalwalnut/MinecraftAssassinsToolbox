import { describe, expect, it } from "vitest";
import { isTrusted, trust, TrustLists, untrust } from "../src/core/trust";

describe("trust lists", () => {
  it("owners always trust themselves", () => {
    expect(isTrusted({}, "a", "a")).toBe(true);
    expect(isTrusted({}, "a", "b")).toBe(false);
  });
  it("adds and removes", () => {
    const l: TrustLists = {};
    expect(trust(l, "a", { id: "b", name: "Bee" })).toBe(true);
    expect(trust(l, "a", { id: "b", name: "Bee2" })).toBe(false);
    expect(l.a[0].name).toBe("Bee2");
    expect(isTrusted(l, "a", "b")).toBe(true);
    expect(isTrusted(l, "b", "a")).toBe(false); // not mutual
    expect(untrust(l, "a", "b")).toBe(true);
    expect(untrust(l, "a", "b")).toBe(false);
    expect(l.a).toBeUndefined();
  });
  it("won't add yourself", () => {
    const l: TrustLists = {};
    expect(trust(l, "a", { id: "a", name: "Me" })).toBe(false);
  });
});
