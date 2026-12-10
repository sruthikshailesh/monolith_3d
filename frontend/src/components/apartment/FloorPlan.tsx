"use client";

import type { Apartment } from "@/lib/project";
import { layoutForBedrooms } from "./layouts";
import type { RoomKind, RoomRect } from "./layouts";

const FILL: Record<RoomKind, string> = {
  living: "#5a4632",
  kitchen: "#5a4632",
  bedroom: "#4a3a2c",
  bath: "#cfd4da",
  balcony: "#3b3f47",
  entry: "#2a2d33",
  storage: "#2a2d33",
};

const WALL = "#1a1d24";
const LABEL = "#e6e1d8";
const AREA = "#8a94a6";
const FURNITURE = "#23262c";
const FURNITURE_LIGHT = "#3a3f47";

/** One unit is 0.9 m, so one square unit is 0.81 m². */
function areaOf(room: RoomRect): string {
  return `${(room.w * room.h * 0.81).toFixed(1)} m²`;
}

function Furniture({ room }: { room: RoomRect }) {
  const { x, y, w, h, kind } = room;
  const cx = x + w / 2;

  if (kind === "bedroom") {
    const bedW = Math.min(w * 0.55, 13);
    const bedH = Math.min(h * 0.5, 9);
    return (
      <g>
        <rect x={cx - bedW / 2} y={y + 3} width={bedW} height={bedH} rx={0.5} fill={FURNITURE} />
        <rect
          x={cx - bedW / 2 + 1}
          y={y + 4}
          width={bedW / 2 - 1.4}
          height={2}
          fill={FURNITURE_LIGHT}
        />
        <rect
          x={cx + 0.4}
          y={y + 4}
          width={bedW / 2 - 1.4}
          height={2}
          fill={FURNITURE_LIGHT}
        />
        <rect x={x + 1.5} y={y + h - 5} width={Math.min(w * 0.4, 9)} height={2.4} fill={FURNITURE} />
      </g>
    );
  }

  if (kind === "living") {
    const sofaW = Math.min(w * 0.5, 16);
    return (
      <g>
        <rect
          x={cx - sofaW / 2}
          y={y + h - 10}
          width={sofaW}
          height={4}
          rx={0.6}
          fill={FURNITURE}
        />
        <rect x={x + 2} y={y + 4} width={Math.min(w * 0.35, 12)} height={2} fill={FURNITURE} />
        <circle cx={cx} cy={y + h - 12} r={2.4} fill={FURNITURE} />
      </g>
    );
  }

  if (kind === "kitchen") {
    return (
      <g>
        <rect x={x + 1.5} y={y + 1.5} width={w - 3} height={2.6} fill={FURNITURE} />
        <circle cx={x + 5} cy={y + 2.8} r={1.1} fill={FURNITURE_LIGHT} />
        <circle cx={x + 8.4} cy={y + 2.8} r={1.1} fill={FURNITURE_LIGHT} />
        <rect x={x + 1.5} y={y + 5.5} width={2.6} height={Math.min(h * 0.4, 8)} fill={FURNITURE} />
      </g>
    );
  }

  if (kind === "bath") {
    return (
      <g>
        <rect x={x + 1.5} y={y + 1.5} width={Math.min(w * 0.55, 8)} height={4} rx={1} fill={FURNITURE} />
        <circle cx={x + w - 4} cy={y + 4} r={1.8} fill={FURNITURE} />
        <circle cx={x + 4} cy={y + h - 4} r={1.5} fill={FURNITURE_LIGHT} />
      </g>
    );
  }

  if (kind === "balcony") {
    return (
      <g>
        {[0.15, 0.55].map((t) => (
          <rect
            key={t}
            x={x + w * t}
            y={y + h / 2 - 2}
            width={Math.min(w * 0.18, 6)}
            height={4}
            fill={FURNITURE}
          />
        ))}
      </g>
    );
  }

  return null;
}

export default function FloorPlan({ apartment }: { apartment: Apartment }) {
  const rooms = layoutForBedrooms(apartment.bedrooms);
  const path =
    "M4 76 L4 4 L96 4 L96 76 L4 76";

  return (
    <svg
      viewBox="0 0 100 88"
      role="img"
      aria-label={`Floor plan of ${apartment.id}, ${apartment.type}, with ${apartment.bedrooms} bedrooms`}
      className="h-auto w-full max-w-[720px]"
    >
      <title>{`${apartment.id} floor plan`}</title>

      {rooms.map((room) => (
        <g key={room.name} className="fp-room">
          <rect
            className="fp-shape"
            x={room.x}
            y={room.y}
            width={room.w}
            height={room.h}
            fill={FILL[room.kind]}
            fillOpacity={room.kind === "bath" ? 0.9 : 1}
            stroke={WALL}
            strokeWidth={0.6}
            strokeDasharray={room.kind === "balcony" ? "1.4 1.1" : undefined}
          />
          <Furniture room={room} />
          <text
            x={room.x + room.w / 2}
            y={room.y + room.h / 2 - 0.6}
            textAnchor="middle"
            fontSize={2.5}
            fill={room.kind === "bath" ? "#23262c" : LABEL}
          >
            {room.name}
          </text>
          <text
            x={room.x + room.w / 2}
            y={room.y + room.h / 2 + 2.6}
            textAnchor="middle"
            fontSize={2}
            fill={room.kind === "bath" ? "#4a5058" : AREA}
          >
            {areaOf(room)}
          </text>
        </g>
      ))}

      {/* Outer wall line */}
      <path d={path} fill="none" stroke={WALL} strokeWidth={1.2} />

      {/* North arrow */}
      <g transform="translate(91 79)">
        <path d="M0 5 L2.4 0 L4.8 5 L2.4 3.8 Z" fill="#8a94a6" />
        <text x={2.4} y={9} textAnchor="middle" fontSize={2.6} fill="#8a94a6">
          N
        </text>
      </g>

      {/* Scale bar: 10 units is 9 m */}
      <g transform="translate(6 79)">
        <line x1={0} y1={0} x2={10} y2={0} stroke="#8a94a6" strokeWidth={0.5} />
        <line x1={0} y1={-1} x2={0} y2={1} stroke="#8a94a6" strokeWidth={0.5} />
        <line x1={10} y1={-1} x2={10} y2={1} stroke="#8a94a6" strokeWidth={0.5} />
        <text x={10} y={-2} textAnchor="middle" fontSize={2.4} fill="#8a94a6">
          9 m
        </text>
      </g>
    </svg>
  );
}
