import type { Floor } from "@/lib/project";

/**
 * Pure geometry and math for the hero building.
 * No React, no three.js: only numbers that the renderer reads.
 */

export const FLOOR_HEIGHT = 1.45;
export const SLAB_THICKNESS = 0.14;
export const BASE_DEPTH = 6;
export const PLINTH_HEIGHT = 0.5;

export const UNIT_WIDTH = 0.9;
export const UNIT_GAP = 0.08;
export const FLOOR_MARGIN = 0.8;
export const SETBACK_PER_LEVEL = 0.55;
export const MIN_DEPTH = 2.8;
export const FLOOR_OFFSET = 0.32;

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

/** Width of a floor: one bay per apartment plus side margins. Never below 4. */
export function floorWidth(floor: Floor): number {
  const count = floor.apartments.length;
  const width = count * UNIT_WIDTH + Math.max(count - 1, 0) * UNIT_GAP + FLOOR_MARGIN;
  return Math.max(4, width);
}

/** Upper floors are shallower, which makes the stepped massing. */
export function floorDepth(level: number): number {
  return Math.max(MIN_DEPTH, BASE_DEPTH - Math.max(level - 1, 0) * SETBACK_PER_LEVEL);
}

/** A slight zigzag between consecutive levels. Level 1 stays centered. */
export function floorOffsetX(level: number): number {
  if (level <= 1) return 0;
  return level % 2 === 0 ? FLOOR_OFFSET : -FLOOR_OFFSET;
}

/** Bottom of the slab for a level, on top of the plinth. */
export function floorY(level: number): number {
  return (level - 1) * FLOOR_HEIGHT + PLINTH_HEIGHT;
}

export function balconyDepth(level: number): number {
  return level === 5 ? 1.3 : 0.75;
}

export type BayLayout = {
  id: string;
  x: number;
  width: number;
  available: boolean;
};

/** One bay per apartment, left to right, in the order of project.json. */
export function apartmentLayout(floor: Floor): BayLayout[] {
  const total =
    floor.apartments.length * UNIT_WIDTH + Math.max(floor.apartments.length - 1, 0) * UNIT_GAP;
  const start = -total / 2 + UNIT_WIDTH / 2;

  return floor.apartments.map((apartment, index) => ({
    id: apartment.id,
    x: start + index * (UNIT_WIDTH + UNIT_GAP),
    width: UNIT_WIDTH,
    available: apartment.available,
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
    angle: 0.6 + p * 1.1,
    distance: lerp(22, 15, smoothstep(0.55, 1, p)),
    height: lerp(4, 7, p),
    lookAtY: lerp(4.6, 4.0, p),
  };
}
