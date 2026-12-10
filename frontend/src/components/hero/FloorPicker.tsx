"use client";

import type { Floor } from "@/lib/project";
import {
  setHoveredLevel,
  toggleSelectedLevel,
  useHoveredLevel,
  useSelectedLevel,
} from "./floor-selection";

type FloorPickerProps = {
  floors: Floor[];
};

export default function FloorPicker({ floors }: FloorPickerProps) {
  const selected = useSelectedLevel();
  const hovered = useHoveredLevel();
  const active = hovered ?? selected;

  return (
    <nav
      aria-label="Floors"
      className="pointer-events-auto absolute right-4 bottom-4 left-4 flex flex-wrap gap-2 lg:top-1/2 lg:right-auto lg:bottom-auto lg:left-6 lg:w-56 lg:-translate-y-1/2 lg:flex-col lg:flex-nowrap lg:gap-1"
    >
      {floors.map((floor) => {
        const available = floor.apartments.filter((unit) => unit.available).length;
        const isActive = active === floor.level;
        const isSelected = selected === floor.level;
        const accent = floor.level === 5 ? "#d8b070" : "#5ec8ff";

        return (
          <button
            key={floor.level}
            type="button"
            aria-pressed={isSelected}
            onMouseEnter={() => setHoveredLevel(floor.level)}
            onMouseLeave={() => setHoveredLevel(null)}
            onClick={() => toggleSelectedLevel(floor.level)}
            className={`floor-picker-item shrink-0 rounded-md border border-white/10 px-3 py-2 text-left transition-colors lg:rounded-none lg:border-0 lg:border-l-2 lg:bg-transparent lg:py-2.5 lg:pr-2 lg:pl-4 ${
              isActive ? "bg-white/10" : "bg-transparent"
            }`}
            style={{
              color: isActive ? "#f2f3f5" : "#8a94a6",
              borderLeftColor: isActive ? accent : undefined,
            }}
          >
            <span className="block text-sm font-medium">{floor.label}</span>
            <span className="mt-0.5 block text-[11px]" style={{ color: "#8a94a6" }}>
              {`${available} of ${floor.apartments.length} available`}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
