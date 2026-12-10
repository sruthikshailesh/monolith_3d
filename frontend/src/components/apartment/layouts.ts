export type RoomKind =
  | "living"
  | "kitchen"
  | "bedroom"
  | "bath"
  | "balcony"
  | "entry"
  | "storage";

export type RoomRect = {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: RoomKind;
};

/** One fixed plan per bedroom count, in a 100 by 80 unit space. */
const ONE_BED: RoomRect[] = [
  { name: "Living", x: 4, y: 4, w: 56, h: 40, kind: "living" },
  { name: "Bedroom", x: 60, y: 4, w: 36, h: 40, kind: "bedroom" },
  { name: "Kitchen", x: 4, y: 44, w: 28, h: 32, kind: "kitchen" },
  { name: "Entry", x: 32, y: 44, w: 12, h: 32, kind: "entry" },
  { name: "Bath", x: 44, y: 44, w: 18, h: 32, kind: "bath" },
  { name: "Balcony", x: 62, y: 44, w: 34, h: 32, kind: "balcony" },
];

const TWO_BED: RoomRect[] = [
  { name: "Living", x: 4, y: 4, w: 52, h: 38, kind: "living" },
  { name: "Kitchen", x: 4, y: 42, w: 24, h: 34, kind: "kitchen" },
  { name: "Entry", x: 28, y: 42, w: 12, h: 34, kind: "entry" },
  { name: "Bath", x: 40, y: 42, w: 16, h: 34, kind: "bath" },
  { name: "Bedroom 1", x: 56, y: 4, w: 40, h: 26, kind: "bedroom" },
  { name: "Bedroom 2", x: 56, y: 30, w: 40, h: 22, kind: "bedroom" },
  { name: "Balcony", x: 56, y: 52, w: 40, h: 24, kind: "balcony" },
];

const THREE_BED: RoomRect[] = [
  { name: "Balcony", x: 4, y: 4, w: 46, h: 10, kind: "balcony" },
  { name: "Living", x: 4, y: 14, w: 46, h: 24, kind: "living" },
  { name: "Kitchen", x: 4, y: 38, w: 22, h: 18, kind: "kitchen" },
  { name: "Bath", x: 26, y: 38, w: 24, h: 18, kind: "bath" },
  { name: "Entry", x: 4, y: 56, w: 20, h: 20, kind: "entry" },
  { name: "Storage", x: 24, y: 56, w: 26, h: 20, kind: "storage" },
  { name: "Bedroom 1", x: 50, y: 4, w: 22, h: 32, kind: "bedroom" },
  { name: "Bedroom 2", x: 50, y: 36, w: 22, h: 40, kind: "bedroom" },
  { name: "Bedroom 3", x: 72, y: 4, w: 24, h: 40, kind: "bedroom" },
  { name: "Bath 2", x: 72, y: 44, w: 24, h: 32, kind: "bath" },
];

const FOUR_BED: RoomRect[] = [
  { name: "Balcony", x: 4, y: 4, w: 44, h: 8, kind: "balcony" },
  { name: "Living", x: 4, y: 12, w: 44, h: 26, kind: "living" },
  { name: "Kitchen", x: 4, y: 38, w: 24, h: 18, kind: "kitchen" },
  { name: "Bath", x: 28, y: 38, w: 20, h: 18, kind: "bath" },
  { name: "Entry", x: 4, y: 56, w: 18, h: 20, kind: "entry" },
  { name: "Storage", x: 22, y: 56, w: 26, h: 20, kind: "storage" },
  { name: "Bedroom 1", x: 48, y: 4, w: 24, h: 26, kind: "bedroom" },
  { name: "Bedroom 2", x: 48, y: 30, w: 24, h: 24, kind: "bedroom" },
  { name: "Bedroom 3", x: 48, y: 54, w: 24, h: 22, kind: "bedroom" },
  { name: "Bedroom 4", x: 72, y: 4, w: 24, h: 34, kind: "bedroom" },
  { name: "Balcony 2", x: 72, y: 38, w: 24, h: 10, kind: "balcony" },
  { name: "Bath 2", x: 72, y: 48, w: 24, h: 28, kind: "bath" },
];

export function layoutForBedrooms(bedrooms: number): RoomRect[] {
  if (bedrooms <= 1) return ONE_BED;
  if (bedrooms === 2) return TWO_BED;
  if (bedrooms === 3) return THREE_BED;
  return FOUR_BED;
}

/** Total plan area of the rooms, in plan units squared. */
export function planUnitArea(rooms: RoomRect[]): number {
  return rooms.reduce((sum, room) => sum + room.w * room.h, 0);
}

/** One sq ft is 0.0929 m². */
export const SQFT_TO_SQM = 0.0929;

/**
 * Metres per plan unit, so the drawn rooms add up to the real area.
 * A 1,280 sq ft unit over 6,624 plan units gives about 0.134 m per unit.
 */
export function metresPerUnit(rooms: RoomRect[], areaSqft: number): number {
  const planArea = planUnitArea(rooms);
  if (planArea <= 0 || areaSqft <= 0) return 0;
  return Math.sqrt((areaSqft * SQFT_TO_SQM) / planArea);
}

/** Rooms that can carry a 360 view, in tab order. */
export function tourRooms(rooms: RoomRect[]): { kind: RoomKind; label: string }[] {
  const out: { kind: RoomKind; label: string }[] = [];
  if (rooms.some((room) => room.kind === "living")) {
    out.push({ kind: "living", label: "Living room" });
  }
  if (rooms.some((room) => room.kind === "bedroom")) {
    out.push({ kind: "bedroom", label: "Bedroom" });
  }
  return out;
}
