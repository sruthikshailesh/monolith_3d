"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { Project } from "@/lib/project";
import { smoothstep } from "./building-geometry";
import FloorPicker from "./FloorPicker";
import FloorWidget from "./FloorWidget";
import PlanTransition from "./PlanTransition";

const BuildingScene = dynamic(() => import("./BuildingScene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0b0e]">
      <span className="text-xs tracking-[0.5em] text-neutral-500">MONOLITH</span>
    </div>
  ),
});

type HeroScrollProps = {
  project: Project;
};

type WebglState = "checking" | "ready" | "unsupported";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

let webglSupport: boolean | null = null;

function readWebglSupport(): WebglState {
  if (webglSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      webglSupport = Boolean(context);
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport ? "ready" : "unsupported";
}

function subscribeWebglSupport() {
  return () => {};
}

export default function HeroScroll({ project }: HeroScrollProps) {
  const trackRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const lastRef = useRef(-1);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );
  const [paused, setPaused] = useState(false);

  const webgl = useSyncExternalStore(
    subscribeWebglSupport,
    readWebglSupport,
    () => "checking" as WebglState
  );

  // Scroll progress, written to a ref and to CSS variables. No React state.
  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    let frame = 0;

    const update = () => {
      const rect = track.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const raw = total > 0 ? -rect.top / total : 0;
      const progress = Math.min(1, Math.max(0, raw));

      if (Math.abs(progress - lastRef.current) < 0.001) return;
      lastRef.current = progress;
      progressRef.current = progress;

      stage.style.setProperty("--p", progress.toFixed(4));
      stage.style.setProperty(
        "--e",
        smoothstep(0.2, 0.65, progress).toFixed(4)
      );
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    progressRef.current = 0;
    stage.style.setProperty("--p", "0");
    stage.style.setProperty("--e", "0");

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Stop rendering while the hero is off screen.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setPaused(!entry.isIntersecting);
      },
      { threshold: 0 }
    );

    observer.observe(stage);
    return () => observer.disconnect();
  }, [webgl]);

  if (webgl === "unsupported") {
    return (
      <section className="relative flex min-h-[70vh] items-center justify-center bg-[#0a0b0e] px-6">
        <div className="text-center">
          <h1 className="text-5xl font-semibold tracking-[0.2em] uppercase sm:text-7xl">
            {project.name}
          </h1>
          <p className="mt-6 text-base text-neutral-300 sm:text-lg">{project.tagline}</p>
          <p className="mt-2 text-sm text-neutral-400">{project.location}</p>
        </div>
      </section>
    );
  }

  return (
    <section ref={trackRef} aria-label={`${project.name} building`} className="relative h-[300vh] bg-[#0a0b0e]">
      <div
        ref={stageRef}
        className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden bg-[#0a0b0e] [--e:0] [--end-scale:0.66] [--p:0] sm:[--end-scale:0.79]"
      >
        {/* Graphite gradient, from CSS so the canvas stays transparent. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "linear-gradient(to top, #0a0b0e 0%, #101218 55%, #14161c 100%)",
          }}
        />

        {/* Dusk glow behind the upper half of the tower. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(circle at 50% 38%, rgba(58, 46, 40, 0.2) 0%, rgba(58, 46, 40, 0) 55%)",
          }}
        />

        {webgl === "ready" ? (
          <div className="absolute inset-0 z-0">
            <BuildingScene
              floors={project.floors}
              progressRef={progressRef}
              reducedMotion={reducedMotion}
              paused={paused}
            />
          </div>
        ) : null}

        {webgl === "ready" ? <PlanTransition reducedMotion={reducedMotion} /> : null}

        {/* Floor picker and glass widget, faded in by scroll progress. */}
        {webgl === "ready" ? (
          <div
            className="pointer-events-none absolute inset-0 z-20"
            style={{ opacity: "calc((var(--p) - 0.6) * 4)" }}
          >
            <FloorPicker floors={project.floors} />
            <FloorWidget floors={project.floors} />
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-0 z-10">
          <h1
            className="absolute origin-left text-6xl font-semibold tracking-[0.06em] whitespace-nowrap uppercase sm:text-8xl sm:tracking-[0.18em]"
            style={{
              left: "calc(1.5rem * var(--e) + 50% * (1 - var(--e)))",
              top: "calc(1.75rem * var(--e) + 50% * (1 - var(--e)))",
              transform:
                "translate(calc(-50% * (1 - var(--e))), -50%) scale(calc(1 - var(--end-scale) * var(--e)))",
            }}
          >
            {project.name}
          </h1>

          <p
            className="absolute bottom-[26%] left-1/2 w-full max-w-md -translate-x-1/2 px-6 text-center text-base text-neutral-400 sm:text-lg"
            style={{ opacity: "calc(1 - var(--p) * 2.857)" }}
          >
            {project.tagline}
          </p>

          <p
            className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs tracking-[0.3em] text-neutral-500 uppercase"
            style={{ opacity: "calc(1 - var(--p) * 6.667)" }}
          >
            Scroll to reveal
          </p>

          <a
            href="#contact"
            className="pointer-events-auto absolute top-6 right-6 rounded-full border border-neutral-700 px-4 py-2 text-xs text-neutral-200 transition-colors hover:border-neutral-400 hover:text-neutral-50"
          >
            Book a viewing
          </a>
        </div>
      </div>
    </section>
  );
}
