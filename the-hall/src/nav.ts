// Level topology: named zones (boxes with a height range), door portals between them, and walkable
// floor surfaces. Used for camera labels, fog/gain moods, hint context and the anomaly director.
// Zones and floors carry Y so floors can be stacked (L1 above L0, B3 below B2) without special cases.

export interface Zone { id: string; label: string; x0: number; x1: number; z0: number; z1: number; floor: number; y0?: number; y1?: number }
/** A walkable surface. `h` gives the height at (x, z) for ramps; otherwise it is flat at `y`. */
export interface Floor { x0: number; x1: number; z0: number; z1: number; y: number; h?: (x: number, z: number) => number }
export interface Portal { a: string; b: string; pa: [number, number]; pb: [number, number]; enabled: boolean }

export const STAIR_X0 = 36, STAIR_X1 = 44, BASEMENT_Y = -3.6;
/** L1 (admin floor) walking height, and the L0 ceiling every unranged collider sits under. */
export const L1_Y = 4.0, L0_TOP = 3.6, ROOF_Y = 7.9;
/** Fire stair between security and storage: bottom landing at L0, one straight flight north up to L1. */
export const FIRE = { x0: 20.4, x1: 23.6, z0: -38.1, z1: -30.4, rampZ0: -36.4 };
/** Roof stair: east of the L1 stair hall, one flight east up to a rooftop penthouse. */
export const RSTAIR = { x0: 27.4, x1: 35, z0: -30.4, z1: -28, rampX0: 27.8, rampX1: 33.4 };
/** Roof deck (over L1 and the void north of it). */
export const ROOF = { x0: 3, x1: 35, z0: -31, z1: -20 };

export const ZONES: Zone[] = [
  { id: 'A', label: 'CORRIDOR A', x0: -2.2, x1: 2.2, z0: -36, z1: 0.4, floor: 0 },
  { id: 'R1', label: 'ROOM 1', x0: 2.4, x1: 8.2, z0: -11, z1: -5, floor: 0 },
  { id: 'R2', label: 'PUMP ROOM 07', x0: 2.4, x1: 8.2, z0: -28, z1: -22, floor: 0 },
  { id: 'J', label: 'JUNCTION', x0: -2.2, x1: 2.4, z0: -44.3, z1: -36, floor: 0 },
  { id: 'B', label: 'CORRIDOR B', x0: 2.4, x1: STAIR_X0, z0: -42.5, z1: -38.5, floor: 0 },
  { id: 'LOCK', label: 'LOCKER ROOM', x0: 8, x1: 16, z0: -50.5, z1: -42.7, floor: 0 },
  { id: 'SEC', label: 'SECURITY', x0: 14, x1: 20, z0: -38.3, z1: -32, floor: 0 },
  { id: 'STOR', label: 'STORAGE', x0: 24, x1: 31, z0: -38.3, z1: -32, floor: 0 },
  { id: 'STAIR', label: 'STAIRWELL', x0: STAIR_X0, x1: STAIR_X1, z0: -42.5, z1: -38.5, floor: 0 },
  { id: 'BOIL', label: 'BOILER ROOM B2', x0: STAIR_X1, x1: 56, z0: -48, z1: -33, floor: BASEMENT_Y },
  // L1 (admin floor), above the void north of security; reached by the fire stair
  { id: 'FIRE', label: 'FIRE STAIR', x0: FIRE.x0, x1: FIRE.x1, z0: FIRE.z0, z1: FIRE.z1, floor: 0, y1: L1_Y + 3.4 },
  { id: 'L1H', label: 'L1 STAIR HALL', x0: 18, x1: 27, z0: -30.4, z1: -24, floor: L1_Y, y0: L1_Y - 0.3 },
  { id: 'L1C', label: 'L1 CORRIDOR', x0: 9.6, x1: 18, z0: -28.6, z1: -25.8, floor: L1_Y, y0: L1_Y - 0.3 },
  { id: 'RST', label: 'ROOF STAIR', x0: RSTAIR.x0, x1: RSTAIR.x1, z0: RSTAIR.z0, z1: RSTAIR.z1, floor: L1_Y, y0: L1_Y - 0.3, y1: ROOF_Y + 2.6 },
  { id: 'ROOF', label: 'ROOF', x0: ROOF.x0, x1: ROOF.x1, z0: ROOF.z0, z1: ROOF.z1, floor: ROOF_Y, y0: ROOF_Y - 0.3, y1: ROOF_Y + 6 },
  { id: 'DISP', label: 'DISPATCH', x0: 3, x1: 9.2, z0: -31, z1: -23.4, floor: L1_Y, y0: L1_Y - 0.3 },
];

export const PORTALS: Portal[] = [
  { a: 'A', b: 'R1', pa: [1.4, -7.2], pb: [3.4, -7.2], enabled: true },
  { a: 'A', b: 'R2', pa: [1.4, -24], pb: [3.4, -24], enabled: true },
  { a: 'A', b: 'J', pa: [0, -35], pb: [0, -37.2], enabled: true },
  { a: 'J', b: 'B', pa: [1.2, -40.5], pb: [3.4, -40.5], enabled: true },
  { a: 'B', b: 'LOCK', pa: [11, -41.5], pb: [11, -43.8], enabled: true },
  { a: 'B', b: 'SEC', pa: [17, -39.5], pb: [17, -37.2], enabled: false },
  { a: 'B', b: 'STOR', pa: [27.5, -39.5], pb: [27.5, -37.2], enabled: true },
  { a: 'B', b: 'STAIR', pa: [35, -40.5], pb: [37, -40.5], enabled: true },
  { a: 'STAIR', b: 'BOIL', pa: [43, -40.5], pb: [45, -40.5], enabled: true },
  { a: 'SEC', b: 'FIRE', pa: [19.4, -37.2], pb: [21.2, -37.2], enabled: false },
  { a: 'FIRE', b: 'L1H', pa: [22, -31.2], pb: [22, -29.4], enabled: true },
  { a: 'L1H', b: 'L1C', pa: [18.8, -27.2], pb: [17.2, -27.2], enabled: true },
  { a: 'L1C', b: 'DISP', pa: [10.2, -27.2], pb: [8.6, -27.2], enabled: true },
  { a: 'L1H', b: 'RST', pa: [26.4, -29.6], pb: [28.0, -29.6], enabled: true },
  { a: 'RST', b: 'ROOF', pa: [34.2, -28.6], pb: [34.2, -27.0], enabled: true },
];

const zy0 = (z: Zone) => z.y0 ?? z.floor - 1;
const zy1 = (z: Zone) => z.y1 ?? z.floor + 3.4;

/** The zone at (x, z); with a height, zones on other floors at the same x/z are ruled out. */
export function zoneOf(x: number, z: number, y?: number): Zone {
  let best = ZONES[0], bd = Infinity;
  for (const zn of ZONES) {
    const dx = Math.max(zn.x0 - x, 0, x - zn.x1), dz = Math.max(zn.z0 - z, 0, z - zn.z1);
    const dy = y === undefined ? 0 : Math.max(zy0(zn) - y, 0, y - zy1(zn)) * 4;
    const d = dx * dx + dz * dz + dy * dy;
    if (d === 0) return zn;
    if (d < bd) { bd = d; best = zn; }
  }
  return best;
}

export const FLOORS: Floor[] = [
  { x0: -Infinity, x1: STAIR_X0, z0: -Infinity, z1: Infinity, y: 0 },
  // stairwell: a straight ramp (visual steps match within a few cm)
  { x0: STAIR_X0, x1: STAIR_X1, z0: -43, z1: -38, y: 0, h: (x) => ((x - STAIR_X0) / (STAIR_X1 - STAIR_X0)) * BASEMENT_Y },
  { x0: STAIR_X0, x1: STAIR_X1 - 1e-6, z0: -Infinity, z1: Infinity, y: 0 }, // stair landing walls / outside the ramp band
  { x0: STAIR_X1, x1: Infinity, z0: -Infinity, z1: Infinity, y: BASEMENT_Y },
  // fire stair: straight flight north, L0 -> L1
  { x0: FIRE.x0, x1: FIRE.x1, z0: FIRE.rampZ0, z1: FIRE.z1, y: 0, h: (_x, z) => Math.min(L1_Y, Math.max(0, ((z - FIRE.rampZ0) / (FIRE.z1 - FIRE.rampZ0)) * L1_Y)) },
  { x0: 3, x1: 27, z0: -31, z1: -23.4, y: L1_Y }, // L1 slab
  { x0: 27, x1: RSTAIR.rampX0, z0: RSTAIR.z0, z1: RSTAIR.z1, y: L1_Y }, // roof stair, bottom landing
  { x0: RSTAIR.rampX0, x1: RSTAIR.rampX1, z0: RSTAIR.z0, z1: RSTAIR.z1, y: L1_Y, h: (x) => L1_Y + Math.min(1, Math.max(0, (x - RSTAIR.rampX0) / (RSTAIR.rampX1 - RSTAIR.rampX0))) * (ROOF_Y - L1_Y) },
  { x0: ROOF.x0, x1: ROOF.x1, z0: ROOF.z0, z1: ROOF.z1, y: ROOF_Y }, // roof deck (and the penthouse landing)
];

/** Walkable floor height under (x, z): the highest surface not more than a step above `y`
 *  (default: the highest surface there). */
export function groundY(x: number, z: number, y = Infinity) {
  let best = -Infinity, fallback = -Infinity;
  for (const f of FLOORS) {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
    const h = f.h ? f.h(x, z) : f.y;
    if (h <= y + 0.6 && h > best) best = h;
    if (h > fallback) fallback = h;
    if (f.h) return h; // a ramp wins where it exists
  }
  return best > -Infinity ? best : fallback > -Infinity ? fallback : 0;
}

export function setPortal(zone: string, enabled: boolean) {
  for (const p of PORTALS) if (p.a === zone || p.b === zone) p.enabled = enabled;
}
