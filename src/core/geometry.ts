// Pure vector and grid helpers. No Minecraft imports, so these can be unit tested.

export interface Pos {
  x: number;
  y: number;
  z: number;
}

export type Dir = "n" | "e" | "s" | "w";

export const DIRS: Record<Dir, { x: number; z: number }> = {
  n: { x: 0, z: -1 },
  e: { x: 1, z: 0 },
  s: { x: 0, z: 1 },
  w: { x: -1, z: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = { n: "s", s: "n", e: "w", w: "e" };

/** Grid key for a block in a dimension. */
export const cellKey = (dim: string, p: Pos) => `${dim}|${p.x}|${p.y}|${p.z}`;

export function parseCellKey(key: string): { dim: string; pos: Pos } {
  const [dim, x, y, z] = key.split("|");
  return { dim, pos: { x: Number(x), y: Number(y), z: Number(z) } };
}

export const floorPos = (p: Pos): Pos => ({ x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) });
export const add = (a: Pos, b: Pos): Pos => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Pos, b: Pos): Pos => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Pos, k: number): Pos => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const length = (a: Pos) => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Pos, b: Pos) => length(sub(a, b));
export const centre = (p: Pos, dy = 0.5): Pos => ({ x: p.x + 0.5, y: p.y + dy, z: p.z + 0.5 });

export function normalize(a: Pos): Pos {
  const l = length(a);
  return l === 0 ? { x: 0, y: 0, z: 0 } : scale(a, 1 / l);
}

/** The cardinal direction closest to a horizontal view vector. */
export function dirFromVector(v: { x: number; z: number }): Dir {
  if (Math.abs(v.x) > Math.abs(v.z)) return v.x > 0 ? "e" : "w";
  return v.z > 0 ? "s" : "n";
}

/**
 * The cells a tripwire beam passes through: straight out from the post in `dir`, stopping at the
 * first blocked cell or after `max` cells.
 */
export function beamCells(post: Pos, dir: Dir, max: number, isOpen: (p: Pos) => boolean): Pos[] {
  const d = DIRS[dir];
  const out: Pos[] = [];
  for (let i = 1; i <= max; i++) {
    const p = { x: post.x + d.x * i, y: post.y, z: post.z + d.z * i };
    if (!isOpen(p)) break;
    out.push(p);
  }
  return out;
}

/**
 * True when the attacker is behind the victim: the victim is looking away from the attacker.
 * `victimView` is the victim's view direction, `attackDir` points from the attacker to the victim.
 * Only horizontal components count, so looking up or down doesn't matter.
 */
export function isBehind(victimView: Pos, attackDir: Pos, threshold = 0.5): boolean {
  const v = normalize({ x: victimView.x, y: 0, z: victimView.z });
  const a = normalize({ x: attackDir.x, y: 0, z: attackDir.z });
  if (length(v) === 0 || length(a) === 0) return false;
  return v.x * a.x + v.z * a.z >= threshold;
}

/**
 * Velocity (blocks per tick) for a projectile fired from `from` at `to` with roughly `speed`,
 * aimed a little high so gravity brings it onto the target.
 */
export function aimVelocity(from: Pos, to: Pos, speed: number, gravity = 0.05): Pos {
  const d = sub(to, from);
  const dist = length(d);
  if (dist === 0) return { x: 0, y: speed, z: 0 };
  const ticks = dist / speed;
  const drop = 0.5 * gravity * ticks * ticks;
  const v = scale(normalize(d), speed);
  return { x: v.x, y: v.y + drop / ticks, z: v.z };
}

/**
 * Knockback that pulls something at `from` toward `to` (grappling hook). Returns the horizontal
 * force and the vertical strength for Entity.applyKnockback.
 */
export function pullTowards(from: Pos, to: Pos): { horizontal: { x: number; z: number }; vertical: number } {
  const d = sub(to, from);
  const flat = Math.hypot(d.x, d.z);
  const strength = Math.min(flat * 0.3, 4);
  const horizontal = flat === 0 ? { x: 0, z: 0 } : { x: (d.x / flat) * strength, z: (d.z / flat) * strength };
  const vertical = Math.max(0.4, Math.min(1.6, d.y * 0.12 + 0.55));
  return { horizontal, vertical };
}

/**
 * Breadth-first fill over grid cells. `canEnter` decides which cells join; the fill stops after
 * `limit` cells or when a cell is further than `radius` (Chebyshev) from the start.
 */
export function floodFill(
  starts: Pos[],
  canEnter: (p: Pos) => boolean,
  opts: { limit: number; radius: number; flat?: boolean },
): { cells: Pos[]; hitLimit: boolean } {
  const origin = starts[0];
  const seen = new Set<string>();
  const queue: Pos[] = [];
  const cells: Pos[] = [];
  const k = (p: Pos) => `${p.x},${p.y},${p.z}`;
  for (const s of starts) {
    if (!seen.has(k(s)) && canEnter(s)) {
      seen.add(k(s));
      queue.push(s);
    }
  }
  const steps: Pos[] = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
    ...(opts.flat ? [] : [{ x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }]),
  ];
  let hitLimit = false;
  while (queue.length) {
    const p = queue.shift()!;
    cells.push(p);
    if (cells.length >= opts.limit) {
      hitLimit = queue.length > 0;
      break;
    }
    for (const s of steps) {
      const n = add(p, s);
      const key = k(n);
      if (seen.has(key)) continue;
      seen.add(key);
      const far = Math.max(Math.abs(n.x - origin.x), Math.abs(n.y - origin.y), Math.abs(n.z - origin.z)) > opts.radius;
      if (far) {
        hitLimit = true;
        continue;
      }
      if (canEnter(n)) queue.push(n);
    }
  }
  return { cells, hitLimit };
}
