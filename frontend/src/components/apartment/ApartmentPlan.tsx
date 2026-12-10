"use client";

import { useState } from "react";

import RoomModal from "./RoomModal";
import type { Room } from "./rooms-l2a";

type ApartmentPlanProps = {
  rooms: Room[];
  title: string;
  animateLabels?: boolean;
  reducedMotion?: boolean;
};

const SCALE = 40; // px per metre
const WALL_STROKE = 0.12 * SCALE;
const PADDING_M = 1;

const FILL: Record<string, string> = {
  living: "#b89a72",
  kitchen: "#b89a72",
  bedroom: "#9a7c58",
  bath: "#e6e8ea",
  balcony: "#b8bcc2",
  entry: "#8a8f98",
};

export default function ApartmentPlan({
  rooms,
  title,
  animateLabels = false,
  reducedMotion = false,
}: ApartmentPlanProps) {
  const [selected, setSelected] = useState<Room | null>(null);

  // Bounding box in metres.
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const room of rooms) {
    minX = Math.min(minX, room.x - room.w / 2);
    maxX = Math.max(maxX, room.x + room.w / 2);
    minZ = Math.min(minZ, room.z - room.d / 2);
    maxZ = Math.max(maxZ, room.z + room.d / 2);
  }

  const viewW = (maxX - minX + 2 * PADDING_M) * SCALE;
  const viewH = (maxZ - minZ + 2 * PADDING_M) * SCALE;

  const toX = (m: number) => (m - minX + PADDING_M) * SCALE;
  const toY = (m: number) => (m - minZ + PADDING_M) * SCALE;

  const entry = rooms.find((r) => r.kind === "entry");

  const doors = rooms.map((room) => {
    if (!entry || room.id === entry.id) return null;
    const dx = entry.x - room.x;
    const dz = entry.z - room.z;
    const rx = toX(room.x - room.w / 2);
    const ry = toY(room.z - room.d / 2);
    const rw = room.w * SCALE;
    const rh = room.d * SCALE;
    const midX = rx + rw / 2;
    const midY = ry + rh / 2;
    const r = 0.3 * SCALE;
    let path = "";
    if (Math.abs(dx) >= Math.abs(dz)) {
      if (dx > 0) {
        path = `M ${rx + rw} ${midY - r} A ${r} ${r} 0 0 1 ${rx + rw - r} ${midY}`;
      } else {
        path = `M ${rx} ${midY - r} A ${r} ${r} 0 0 0 ${rx + r} ${midY}`;
      }
    } else {
      if (dz > 0) {
        path = `M ${midX - r} ${ry + rh} A ${r} ${r} 0 0 1 ${midX} ${ry + rh - r}`;
      } else {
        path = `M ${midX - r} ${ry} A ${r} ${r} 0 0 0 ${midX} ${ry + r}`;
      }
    }
    return { room, path };
  });

  return (
    <>
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="h-auto w-full"
        role="img"
        aria-label="Floor plan of apartment L2-A, 70.6 square metres"
      >
        <title>{`${title} of apartment L2-A, 70.6 square metres`}</title>
        <style>{`
          .ap-room-group:hover .ap-room { stroke: #d4b06a; }
          @keyframes ap-label-in { from { opacity: 0; } to { opacity: 1; } }
          .ap-label { opacity: 0; animation: ap-label-in 0.15s ease forwards; }
          .ap-label-static { opacity: 1; }
        `}</style>

        {rooms.map((room, index) => {
          const rx = toX(room.x - room.w / 2);
          const ry = toY(room.z - room.d / 2);
          const rw = room.w * SCALE;
          const rh = room.d * SCALE;
          const cx = rx + rw / 2;
          const cy = ry + rh / 2;
          const area = (room.w * room.d).toFixed(1);
          const dashed = room.kind === "balcony";
          return (
            <g key={room.id} className="ap-room-group">
              <rect
                className="ap-room"
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                fill={FILL[room.kind] ?? "#8a8f98"}
                stroke="#1a1d24"
                strokeWidth={WALL_STROKE}
                strokeDasharray={dashed ? "8 6" : undefined}
                style={{ transition: "stroke 0.15s", cursor: "pointer" }}
              />
              <foreignObject x={rx} y={ry} width={rw} height={rh}>
                <button
                  type="button"
                  onClick={() => setSelected(room)}
                  aria-label={`${room.name}, ${area} square metres`}
                  style={{
                    width: "100%",
                    height: "100%",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                  }}
                />
              </foreignObject>
              <g
                className={animateLabels ? "ap-label" : "ap-label-static"}
                style={
                  animateLabels
                    ? {
                        animationDelay: `${reducedMotion ? 0 : 0.6 + index * 0.12}s`,
                      }
                    : undefined
                }
              >
                <text
                  x={cx}
                  y={cy - 6}
                  textAnchor="middle"
                  fontSize={14}
                  fill="#e6e1d8"
                  style={{ pointerEvents: "none" }}
                >
                  {room.name}
                </text>
                <text
                  x={cx}
                  y={cy + 12}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#8a94a6"
                  style={{ pointerEvents: "none" }}
                >
                  {`${area} m²`}
                </text>
              </g>
            </g>
          );
        })}

        {doors.map((d) =>
          d ? (
            <path
              key={`door-${d.room.id}`}
              d={d.path}
              fill="none"
              stroke="#1a1d24"
              strokeWidth={2}
            />
          ) : null
        )}

        {/* Scale bar: 2 m */}
        <g transform={`translate(12, ${viewH - 24})`}>
          <line x1={0} y1={0} x2={2 * SCALE} y2={0} stroke="#8a94a6" strokeWidth={2} />
          <line x1={0} y1={-4} x2={0} y2={4} stroke="#8a94a6" strokeWidth={2} />
          <line x1={2 * SCALE} y1={-4} x2={2 * SCALE} y2={4} stroke="#8a94a6" strokeWidth={2} />
          <text x={SCALE} y={-8} textAnchor="middle" fontSize={10} fill="#8a94a6">
            2 m
          </text>
        </g>

        {/* North arrow */}
        <g transform={`translate(${viewW - 24}, 24)`}>
          <polygon points="0,-10 6,6 -6,6" fill="#8a94a6" />
          <text x={0} y={20} textAnchor="middle" fontSize={10} fill="#8a94a6">
            N
          </text>
        </g>
      </svg>

      <RoomModal
        room={
          selected
            ? {
                kind: selected.kind as RoomModalPropsKind,
                name: selected.name,
                w: selected.w,
                d: selected.d,
                h: selected.h,
              }
            : null
        }
        onClose={() => setSelected(null)}
      />
    </>
  );
}

type RoomModalPropsKind = "living" | "kitchen" | "bedroom" | "bath" | "entry" | "balcony";
