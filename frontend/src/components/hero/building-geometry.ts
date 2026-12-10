import type { Floor } from "@/lib/project";

/**
 * Pure geometry and math for the hero building.
 * No React, no three.js: only numbers that the renderer reads.
 *
 * One grid for every floor: bays sit on BAY_PITCH, every floor is centered on
 * x = 0, and upper floors step back in depth only.
 */

export const BAY_WIDTH = 0.9;
export const BAY_GAP = 0.1;
export const BAY_PITCH = BAY_WIDTH + BAY_GAP;

export const FLOOR_HEIGHT = 1.35;
export const SLAB_THICKNESS = 0.22;
export const BODY_DEPTH = 5.2;
export const BASE_DEPTH = BODY_DEPTH;

export const PODIUM_HEIGHT = 1.2;
export const PODIUM_MARGIN = 0.8;
export const PODIUM_DEPTH_MARGIN = 0.6;

/** The recess is cut this far into the front face. */
export const RECESS_DEPTH = 1.1;

/** The slab is this deep in front of the front face, so balconies have depth. */
export const BALCONY_DEPTH = 1.2;

/** The slab also runs this far past each side wall. */
export const SLAB_SIDE_OVERHANG = 0.4;

export const SETBACK_PER_LEVEL = 0.3;
export const MIN_DEPTH = 3.6;

// Kept for older imports. The layout below no longer uses margins or offsets.
export const UNIT_WIDTH = BAY_WIDTH;
export const UNIT_GAP = BAY_GAP;
export const FLOOR_MARGIN = 0;
export const FLOOR_OFFSET = 0;
export const PLINTH_HEIGHT = PODIUM_HEIGHT;
export const PLINTH_MARGIN = PODIUM_MARGIN;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Width of a floor: one bay per apartment plus a 0.4 margin on each side. */
export function floorWidth(floor: Floor): number {
  return Math.max(1, floor.apartments.length) * BAY_PITCH + 0.8;
}

/** Upper floors are shallower only. Width stays on the same grid. */
export function floorDepth(level: number): number {
  return Math.max(
    MIN_DEPTH,
    BODY_DEPTH - Math.max(level - 1, 0) * SETBACK_PER_LEVEL
  );
}

/** Every floor is centered. Kept for compatibility. */
export function floorOffsetX(): number {
  return 0;
}

/** Bottom of a floor, on top of the podium. */
export function floorY(level: number): number {
  return PODIUM_HEIGHT + (level - 1) * FLOOR_HEIGHT;
}

export function balconyDepth(): number {
  return BALCONY_DEPTH;
}

/** Podium width: the widest floor plus 0.8 on each side. */
export function podiumWidth(floors: Floor[]): number {
  return Math.max(...floors.map(floorWidth)) + PODIUM_MARGIN * 2;
}

/** Podium depth: the body depth plus 0.6 on each side. */
export function podiumDepth(): number {
  return BODY_DEPTH + PODIUM_DEPTH_MARGIN * 2;
}

export type BayLayout = {
  id: string;
  x: number;
  width: number;
  bayIndex: number;
  available: boolean;
  level: number;
};

/** One bay per apartment, centered on x = 0, in the order of project.json. */
export function apartmentLayout(floor: Floor): BayLayout[] {
  const width = floorWidth(floor);
  const firstCenter = -width / 2 + 0.4 + BAY_PITCH / 2;

  return floor.apartments.map((apartment, index) => ({
    id: apartment.id,
    x: firstCenter + index * BAY_PITCH,
    width: BAY_WIDTH,
    bayIndex: index,
    available: apartment.available,
    level: floor.level,
  }));
}

/** 0 to 1 reveal per level. Level 1 brightens first, level 5 last. */
export function revealAmount(level: number, progress: number): number {
  return clamp(progress * 1.5 - (level - 1) * 0.16, 0, 1);
}

export type CameraState = {
  angle: number;
  distance: number;
  height: number;
  lookAtY: number;
};

export function cameraState(progress: number): CameraState {
  const p = clamp(progress, 0, 1);
  return {
    angle: 0.5 + p * 0.6,
    distance: lerp(26, 20, smoothstep(0.3, 1, p)),
    height: 4.6,
    lookAtY: lerp(4.2, 4.4, p),
  };
}
