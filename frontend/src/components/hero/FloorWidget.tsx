"use client";

import Link from "next/link";

import type { Floor } from "@/lib/project";
import { useHoveredLevel, useSelectedLevel } from "./floor-selection";
import { startPlanTransition } from "./PlanTransition";

const ACCENT = "#5ec8ff";
const GOLD = "#d8b070";
const SECONDARY = "#8a94a6";

type FloorWidgetProps = {
  floors: Floor[];
};

const CARD_STYLE = {
  background: "rgba(14, 16, 22, 0.55)",
  backdropFilter: "blur(18px)",
  WebkitBackdropFilter: "blur(18px)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 20px 60px rgba(0, 0, 0, 0.45)",
  color: "#f2f3f5",
} as const;

function FloorDetails({ floor }: { floor: Floor }) {
  const accent = floor.level === 5 ? GOLD : ACCENT;
  const available = floor.apartments.filter((unit) => unit.available).length;

  return (
    <div key={floor.level} className="motion-safe:animate-[widget-in_200ms_ease-out]">
      <p
        className="text-[11px] font-medium tracking-[0.22em] uppercase"
        style={{ color: SECONDARY }}
      >
        Floor
      </p>
      <p
        className="mt-1 leading-none font-light"
        style={{ fontSize: 72, letterSpacing: "-0.02em", color: accent }}
      >
        {String(floor.level).padStart(2, "0")}
      </p>
      <p className="mt-2 text-sm" style={{ color: SECONDARY }}>
        {`${available} of ${floor.apartments.length} available`}
      </p>

      <div className="my-4 h-px w-full" style={{ background: "rgba(255,255,255,0.12)" }} />

      <ul className="flex flex-col gap-3">
        {floor.apartments.map((unit) => (
          <li key={unit.id} className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] tracking-[0.14em]" style={{ color: SECONDARY }}>
                {unit.id}
              </p>
              <p className="truncate text-sm text-[#f2f3f5]">{unit.type}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs" style={{ color: SECONDARY }}>
                {`${unit.area.toLocaleString("en-US")} sq ft`}
              </span>
              <span
                aria-hidden
                className="inline-block size-2 rounded-full"
                style={{ background: unit.available ? accent : "#4a4f5a" }}
              />
              <span className="sr-only">{unit.available ? "Available" : "Sold"}</span>
            </div>
          </li>
        ))}
      </ul>

      {floor.level === 2 ? (
        <button
          type="button"
          onClick={() => startPlanTransition()}
          className="mt-5 block w-full rounded-full border px-4 py-2 text-center text-xs tracking-wide transition-colors hover:border-white/40 hover:text-[#f2f3f5]"
          style={{
            borderColor: "rgba(255, 255, 255, 0.22)",
            color: SECONDARY,
          }}
        >
          View floor plan
        </button>
      ) : (
        <Link
          href={`/floors/${floor.level}`}
          className="mt-5 block w-full rounded-full border px-4 py-2 text-center text-xs tracking-wide transition-colors hover:border-white/40 hover:text-[#f2f3f5]"
          style={{
            borderColor: "rgba(255, 255, 255, 0.22)",
            color: SECONDARY,
          }}
        >
          View floor plan
        </Link>
      )}
    </div>
  );
}

export default function FloorWidget({ floors }: FloorWidgetProps) {
  const selected = useSelectedLevel();
  const hovered = useHoveredLevel();
  const level = hovered ?? selected;
  const floor = floors.find((item) => item.level === level) ?? null;

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label={floor ? `${floor.label} details` : "Floor details"}
      className="pointer-events-auto absolute right-4 bottom-[9.5rem] left-4 mx-auto w-auto max-w-[360px] lg:top-1/2 lg:right-8 lg:bottom-auto lg:left-auto lg:w-[340px] lg:max-w-none lg:-translate-y-1/2"
      style={CARD_STYLE}
    >
      {floor ? (
        <FloorDetails floor={floor} />
      ) : (
        <p className="text-sm" style={{ color: SECONDARY }}>
          Hover a floor to explore.
        </p>
      )}
    </div>
  );
}
