"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent, RefObject } from "react";
import * as THREE from "three";

import { layoutForBedrooms, tourRooms } from "./layouts";
import type { RoomKind } from "./layouts";

const PANORAMAS: Record<"living" | "bedroom", string> = {
  living: "/panoramas/living.jpg",
  bedroom: "/panoramas/bedroom.jpg",
};

const MAX_PITCH = (60 * Math.PI) / 180;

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

function usePanorama(url: string): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();

    loader.load(url, (loaded) => {
      if (!active) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.mapping = THREE.EquirectangularReflectionMapping;
      setTexture(loaded);
    });

    return () => {
      active = false;
    };
  }, [url]);

  return texture;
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

function Panorama({ texture }: { texture: THREE.Texture }) {
  return (
    <mesh>
      <sphereGeometry args={[50, 64, 40]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

type RoomTourProps = {
  bedrooms: number;
};

export default function RoomTour({ bedrooms }: RoomTourProps) {
  const rooms = tourRooms(layoutForBedrooms(bedrooms));
  const [activeKind, setActiveKind] = useState<RoomKind>(rooms[0]?.kind ?? "living");

  const yaw = useRef(0);
  const pitch = useRef(0);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const supported = useSyncExternalStore(
    subscribeWebglSupport,
    readWebglSupport,
    () => "checking" as WebglState
  );

  const url =
    activeKind === "bedroom" ? PANORAMAS.bedroom : PANORAMAS.living;
  const texture = usePanorama(url);

  // Each room starts looking straight ahead.
  useEffect(() => {
    yaw.current = 0;
    pitch.current = 0;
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
            camera={{ fov: 72, near: 0.1, far: 120, position: [0, 0, 0] }}
            gl={{ antialias: true }}
          >
            <ViewController yaw={yaw} pitch={pitch} />
            {texture ? <Panorama texture={texture} /> : null}
          </Canvas>
        ) : null}

        {supported !== "unsupported" && !texture ? (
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
