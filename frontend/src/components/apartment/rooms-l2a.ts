export type RoomKind =
  | "living"
  | "kitchen"
  | "entry"
  | "bath"
  | "bedroom"
  | "balcony";

export type Room = {
  id: string;
  name: string;
  kind: RoomKind;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
};

/** Rooms for apartment L2-A, in metres. x and z are the room centre. */
export const rooms: Room[] = [
  { id: "living", name: "Living", kind: "living", x: 6.7, z: 2.0, w: 4.6, d: 4.0, h: 2.7 },
  { id: "kitchen", name: "Kitchen", kind: "kitchen", x: 1.5, z: 5.6, w: 3.0, d: 3.2, h: 2.7 },
  { id: "entry", name: "Entry", kind: "entry", x: 4.0, z: 5.6, w: 2.0, d: 3.2, h: 2.7 },
  { id: "bath", name: "Bathroom", kind: "bath", x: 7.0, z: 5.6, w: 4.0, d: 3.2, h: 2.7 },
  { id: "bedroom", name: "Bedroom", kind: "bedroom", x: 2.2, z: 2.0, w: 4.4, d: 4.0, h: 2.7 },
  { id: "balcony", name: "Balcony", kind: "balcony", x: -0.4, z: 3.6, w: 0.8, d: 7.2, h: 2.7 },
];

export function roomArea(room: Room): number {
  return room.w * room.d;
}

export default rooms;
