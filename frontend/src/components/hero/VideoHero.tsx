"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { Project } from "@/lib/project";

type VideoHeroProps = {
  project: Project;
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export default function VideoHero({ project }: VideoHeroProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (reducedMotion) {
      video.pause();
    } else {
      video.play().catch(() => {});
    }
  }, [reducedMotion]);

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  return (
    <section
      aria-label={`${project.name} walkthrough`}
      className="relative w-full min-h-[80vh] md:min-h-screen overflow-hidden bg-[#0a0b0e]"
    >
      <video
        ref={videoRef}
        src="/video/monolith-walkthrough.mp4"
        poster="/video/monolith-walkthrough.jpg"
        autoPlay={!reducedMotion}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Dark gradient overlay from the bottom. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(to top, rgba(10,11,14,0.9) 0%, transparent 100%)",
        }}
      />

      {/* Overlay text, bottom left. */}
      <div className="pointer-events-none absolute bottom-8 left-6 z-10 max-w-xl sm:bottom-12 sm:left-8">
        <h1 className="text-5xl font-semibold tracking-[0.2em] uppercase sm:text-7xl">
          {project.name}
        </h1>
        <p className="mt-4 text-base text-neutral-300 sm:text-lg">
          {project.tagline}
        </p>
        <p className="mt-1 text-sm text-neutral-400">{project.location}</p>
        <a
          href="#building"
          className="pointer-events-auto mt-6 inline-flex items-center rounded-full border border-neutral-700 px-5 py-2.5 text-xs tracking-wide text-neutral-200 transition-colors hover:border-neutral-400 hover:text-neutral-50"
        >
          Explore the building
        </a>
      </div>

      {/* Play button for reduced motion. */}
      {reducedMotion && !isPlaying ? (
        <button
          type="button"
          onClick={handlePlay}
          className="pointer-events-auto absolute bottom-8 right-6 z-20 rounded-full border border-neutral-700 bg-[rgba(14,16,22,0.55)] px-5 py-2.5 text-xs tracking-wide text-neutral-200 backdrop-blur-[18px] transition-colors hover:border-[#d4b06a] hover:text-[#d4b06a] sm:bottom-12 sm:right-8"
          style={{ borderColor: "rgba(255,255,255,0.12)" }}
        >
          Play walkthrough
        </button>
      ) : null}

      {/* Floor links. */}
      <nav aria-label="Floors" className="z-20">
        {/* Desktop: vertical list on the right. */}
        <div className="pointer-events-auto absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col gap-2 md:flex">
          {project.floors.map((floor) => {
            const available = floor.apartments.filter(
              (unit) => unit.available
            ).length;
            return (
              <Link
                key={floor.level}
                href={`/floors/${floor.level}`}
                className="flex min-w-[150px] flex-col gap-0.5 rounded-md px-4 py-3 text-sm transition-colors hover:text-[#d4b06a]"
                style={{
                  background: "rgba(14,16,22,0.55)",
                  backdropFilter: "blur(18px)",
                  WebkitBackdropFilter: "blur(18px)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: "#f2f3f5",
                }}
              >
                <span className="font-medium">{floor.label}</span>
                <span className="text-[11px] text-neutral-400">
                  {`${available} of ${floor.apartments.length} available`}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Mobile: horizontal row at the bottom. */}
        <div className="pointer-events-auto absolute bottom-3 left-0 right-0 flex gap-2 overflow-x-auto px-4 md:hidden">
          {project.floors.map((floor) => {
            const available = floor.apartments.filter(
              (unit) => unit.available
            ).length;
            return (
              <Link
                key={floor.level}
                href={`/floors/${floor.level}`}
                className="shrink-0 rounded-md px-3 py-2 text-xs transition-colors hover:text-[#d4b06a]"
                style={{
                  background: "rgba(14,16,22,0.55)",
                  backdropFilter: "blur(18px)",
                  WebkitBackdropFilter: "blur(18px)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: "#f2f3f5",
                }}
              >
                <span className="block font-medium">{floor.label}</span>
                <span className="block text-[10px] text-neutral-400">
                  {`${available} of ${floor.apartments.length}`}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </section>
  );
}
