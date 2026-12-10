"use client";

import { useEffect, useRef, useState } from "react";

import ApartmentPlan from "@/components/apartment/ApartmentPlan";
import { rooms } from "@/components/apartment/rooms-l2a";

type Phase = "building" | "lifting" | "plan" | "returning";

type State = {
  phase: Phase;
  startMs: number;
  duration: number;
  reducedMotion: boolean;
};

let state: State = {
  phase: "building",
  startMs: 0,
  duration: 3,
  reducedMotion: false,
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function getTransitionPhase(): Phase {
  return state.phase;
}

export function getTransitionStart(): number {
  return state.startMs;
}

export function isTransitionReducedMotion(): boolean {
  return state.reducedMotion;
}

export function setTransitionReducedMotion(value: boolean): void {
  state = { ...state, reducedMotion: value };
}

export function getForwardElapsed(): number {
  if (state.phase === "building") return 0;
  const elapsed = (performance.now() - state.startMs) / 1000;
  const scaled = (elapsed / Math.max(state.duration, 0.001)) * 3;
  const clamped = Math.min(3, Math.max(0, scaled));
  if (state.phase === "lifting") return clamped;
  if (state.phase === "plan") return 3;
  if (state.phase === "returning") return Math.max(0, 3 - clamped);
  return 0;
}

function setPhase(phase: Phase): void {
  const duration = state.reducedMotion ? 0.2 : 3.0;
  state = { ...state, phase, startMs: performance.now(), duration };
  emit();
}

export function startPlanTransition(): void {
  if (state.phase !== "building") return;
  setPhase("lifting");
}

export function startReturnTransition(): void {
  if (state.phase !== "plan" && state.phase !== "lifting") return;
  setPhase("returning");
}

export function completeLift(): void {
  if (state.phase === "lifting") setPhase("plan");
}

export function completeReturn(): void {
  if (state.phase === "returning") setPhase("building");
}

export function subscribeTransition(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type PlanTransitionProps = {
  reducedMotion: boolean;
};

export default function PlanTransition({ reducedMotion }: PlanTransitionProps) {
  const [planVisible, setPlanVisible] = useState(false);
  const [buttonLabel, setButtonLabel] = useState("Back to building");

  const timeoutsRef = useRef<number[]>([]);

  useEffect(() => {
    setTransitionReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const clearTimers = () => {
      timeoutsRef.current.forEach((id) => window.clearTimeout(id));
      timeoutsRef.current = [];
    };

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timeoutsRef.current.push(id);
    };

    const unsub = subscribeTransition(() => {
      const phase = getTransitionPhase();
      clearTimers();

      if (phase === "lifting") {
        const dur = reducedMotion ? 0.2 : 3.0;
        const mountDelay = (1.6 / 3) * dur * 1000;
        schedule(() => setPlanVisible(true), reducedMotion ? 200 : mountDelay);
        schedule(() => completeLift(), dur * 1000);
      } else if (phase === "returning") {
        const dur = reducedMotion ? 0.2 : 3.0;
        const hideDelay = (1.4 / 3) * dur * 1000;
        schedule(() => setPlanVisible(false), reducedMotion ? 200 : hideDelay);
        schedule(() => completeReturn(), dur * 1000);
      } else if (phase === "plan") {
        setPlanVisible(true);
        setButtonLabel("Back to building");
      } else if (phase === "building") {
        setPlanVisible(false);
      }
    });

    return () => {
      unsub();
      clearTimers();
    };
  }, [reducedMotion]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && getTransitionPhase() === "plan") {
        startReturnTransition();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fadeDuration = reducedMotion ? 0.2 : 0.8;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30"
      style={{
        opacity: planVisible ? 1 : 0,
        transition: `opacity ${fadeDuration}s ease`,
        pointerEvents: planVisible ? "auto" : "none",
      }}
    >
      <button
        type="button"
        onClick={() => startReturnTransition()}
        aria-label="Back to building"
        className="pointer-events-auto absolute top-4 left-4 rounded-full border border-white/20 bg-[rgba(14,16,22,0.7)] px-4 py-2 text-xs tracking-wide text-neutral-200 backdrop-blur transition-colors hover:border-white/40 hover:text-neutral-50"
      >
        {buttonLabel}
      </button>

      <div className="absolute inset-0 flex items-center justify-center p-6">
        <div className="max-h-full w-full max-w-[720px] overflow-auto">
          <ApartmentPlan
            rooms={rooms}
            title="Floor plan"
            animateLabels
            reducedMotion={reducedMotion}
          />
        </div>
      </div>
    </div>
  );
}

