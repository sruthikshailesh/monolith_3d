import type { Floor } from "@/lib/project";

/**
 * Pure geometry and math for the hero building.
 * No React, no three.js: only numbers that the renderer reads.
 *
 * One strict grid: every floor is centered on x = 0 and every bay sits on
 * BAY_PITCH. Setbacks happen in depth only.
 */

export const BAY_WIDTH = 0.9;
export const BAY_GAP = 0.1;
export const BAY_PITCH = BAY_WIDTH + BAY_GAP;

export const FLOOR_HEIGHT = 1.35;
export const SLAB_THICKNESS = 0.12;
export const BASE_DEPTH = 6;
export const PLINTH_HEIGHT = 0.4;
export const PLINTH_MARGIN = 1.2;

export const SETBACK_PER_LEVEL = 0.4;
export const MIN_DEPTH = 3;

// Kept for older imports. The layout below no longer uses margins or gaps.
export const UNIT_WIDTH = BAY_WIDTH;
export const UNIT_GAP = BAY_GAP;
export const FLOOR_MARGIN = 0;
export const FLOOR_OFFSET = 0;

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

/** Width of a floor: one bay per apartment, no side margins. */
export function floorWidth(floor: Floor): number {
  return Math.max(1, floor.apartments.length) * BAY_PITCH;
}

/** Upper floors are shallower only. Width stays on the same grid. */
export function floorDepth(level: number): number {
  return Math.max(MIN_DEPTH, BASE_DEPTH - Math.max(level - 1, 0) * SETBACK_PER_LEVEL);
}

/** Bottom of the slab for a level, on top of the plinth. */
export function floorY(level: number): number {
  return (level - 1) * FLOOR_HEIGHT + PLINTH_HEIGHT;
}

export function balconyDepth(level: number): number {
  return level === 5 ? 1.4 : 0.9;
}

export type BayLayout = {
  id: string;
  x: number;
  width: number;
  available: boolean;
  level: number;
};

/** One bay per apartment, centered on x = 0, in the order of project.json. */
export function apartmentLayout(floor: Floor): BayLayout[] {
  const width = floorWidth(floor);
  const start = -width / 2 + BAY_PITCH / 2;

  return floor.apartments.map((apartment, index) => ({
    id: apartment.id,
    x: start + index * BAY_PITCH,
    width: BAY_WIDTH,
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
    angle: 0.5 + p * 0.7,
    distance: lerp(26, 20, smoothstep(0.3, 1, p)),
    height: 4.4,
    lookAtY: lerp(4, 4.6, p),
  };
}
