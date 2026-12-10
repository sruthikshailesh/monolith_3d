"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent, RefObject } from "react";

import { layoutForBedrooms, tourRooms } from "./layouts";
import type { RoomKind } from "./layouts";
import RoomScene from "./RoomScene";

const MAX_PITCH = (45 * Math.PI) / 180;
const MIN_FOV = 55;
const MAX_FOV = 75;

/** Camera sits inside the room, near the front-left corner, at eye height. */
const EYE: [number, number, number] = [-1.05, 1.5, 1.95];
/** Start turned a little right, so the sofa or bed is in view with the window. */
const START_YAW = -0.3;
/** Start looking a little down, so the floor and rug show. */
const START_PITCH = -0.06;

type WebglState = "checking" | "ready" | "unsupported";

let webglSupport: boolean | null = null;

function readWebglSupport(): WebglState {
  if (webglSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      webglSupport = Boolean(
        canvas.getContext("webgl2") ?? canvas.getContext("webgl")
      );
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport ? "ready" : "unsupported";
}

function subscribeWebglSupport() {
  return () => {};
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Keep the field of view between 55 and 75 degrees for the viewer's shape. */
function fovFor(width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  return clamp(85 - 20 * aspect, MIN_FOV, MAX_FOV);
}

// Kept out of the component body: the camera is three.js state, not React state.
type PerspectiveLike = { fov: number; updateProjectionMatrix: () => void };

function applyFov(camera: PerspectiveLike, fov: number) {
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function ViewController({
  yaw,
  pitch,
}: {
  yaw: RefObject<number>;
  pitch: RefObject<number>;
}) {
  const camera = useThree((state) => state.camera);

  useFrame(() => {
    camera.rotation.set(pitch.current ?? 0, yaw.current ?? 0, 0, "YXZ");
  });

  return null;
}

function CameraFit() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const fov = fovFor(size.width, size.height);

  useFrame(() => {
    applyFov(camera as unknown as PerspectiveLike, fov);
  });

  return null;
}

type RoomTourProps = {
  bedrooms: number;
};

export default function RoomTour({ bedrooms }: RoomTourProps) {
  const rooms = tourRooms(layoutForBedrooms(bedrooms));
  const [activeKind, setActiveKind] = useState<RoomKind>(
    rooms[0]?.kind ?? "living"
  );

  const yaw = useRef(START_YAW);
  const pitch = useRef(START_PITCH);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const supported = useSyncExternalStore(
    subscribeWebglSupport,
    readWebglSupport,
    () => "checking" as WebglState
  );

  // Each room starts from the same view: the window and the far corner.
  useEffect(() => {
    yaw.current = START_YAW;
    pitch.current = START_PITCH;
  }, [activeKind]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    drag.current = { x: event.clientX, y: event.clientY };

    // Horizontal is free to turn all the way around.
    yaw.current -= dx * 0.005;
    pitch.current = clamp(pitch.current - dy * 0.004, -MAX_PITCH, MAX_PITCH);
  };

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div>
      <div role="tablist" aria-label="Rooms" className="mb-3 flex flex-wrap gap-2">
        {rooms.map((room) => {
          const isActive = room.kind === activeKind;
          return (
            <button
              key={room.kind}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveKind(room.kind)}
              className="rounded-full border px-4 py-2 text-xs tracking-wide transition-colors"
              style={{
                borderColor: isActive ? "#5ec8ff" : "rgba(255,255,255,0.14)",
                color: isActive ? "#f2f3f5" : "#8a94a6",
                background: isActive ? "rgba(94,200,255,0.12)" : "transparent",
              }}
            >
              {room.label}
            </button>
          );
        })}
      </div>

      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative h-[300px] touch-none overflow-hidden rounded-2xl sm:h-[420px]"
        style={{ border: "1px solid rgba(255, 255, 255, 0.12)", cursor: "grab" }}
      >
        {supported === "unsupported" ? (
          <div className="flex h-full items-center justify-center px-6 text-center">
            <p className="text-sm" style={{ color: "#8a94a6" }}>
              360° view needs WebGL.
            </p>
          </div>
        ) : supported === "ready" ? (
          <Canvas
            dpr={[1, 1.5]}
            camera={{ fov: 62, near: 0.05, far: 40, position: EYE }}
            gl={{ antialias: true }}
          >
            <color attach="background" args={["#1b1d22"]} />
            <CameraFit />
            <ViewController yaw={yaw} pitch={pitch} />
            <RoomScene
              key={activeKind}
              kind={activeKind === "bedroom" ? "bedroom" : "living"}
            />
          </Canvas>
        ) : null}

        {supported === "checking" ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0a0b0e]">
            <p className="text-sm" style={{ color: "#8a94a6" }}>
              Loading room…
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
