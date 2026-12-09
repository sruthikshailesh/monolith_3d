"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import type { Floor } from "@/lib/project";
import Building from "./Building";
import { cameraState } from "./building-geometry";

type BuildingSceneProps = {
  floors: Floor[];
  progressRef: RefObject<number>;
  reducedMotion: boolean;
  paused: boolean;
};

const FOV = 35;
// Width the camera must frame, in world units: the plinth plus some air.
const FIT_WIDTH = 9;
// Extra distance for narrow screens, so the whole tower fits.
const NARROW_PULLBACK = 4;
const NARROW_MAX_WIDTH = 640;

function CameraRig({ progress }: { progress: RefObject<number> }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const narrowRef = useRef(false);

  // Read the window width here, not in React state, so scroll stays cheap.
  useEffect(() => {
    const update = () => {
      narrowRef.current = window.innerWidth < NARROW_MAX_WIDTH;
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useFrame(() => {
    const p = progress.current ?? 0;
    const state = cameraState(p);

    // On narrow screens the horizontal field is small, so pull back to fit.
    const aspect = size.width / Math.max(size.height, 1);
    const tanHalf = Math.tan((Math.PI * FOV) / 360);
    const fitDistance = FIT_WIDTH / (2 * tanHalf * Math.max(aspect, 0.3));
    const distance = Math.max(
      state.distance + (narrowRef.current ? NARROW_PULLBACK : 0),
      fitDistance
    );

    camera.position.set(
      Math.cos(state.angle) * distance,
      state.height,
      Math.sin(state.angle) * distance
    );
    camera.lookAt(0, state.lookAtY, 0);
  });

  return null;
}

export default function BuildingScene({
  floors,
  progressRef,
  reducedMotion,
  paused,
}: BuildingSceneProps) {
  const initial = cameraState(0);

  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={paused ? "demand" : "always"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{
        position: [
          Math.cos(initial.angle) * initial.distance,
          initial.height,
          Math.sin(initial.angle) * initial.distance,
        ],
        fov: FOV,
        near: 0.1,
        far: 200,
      }}
    >
      <color attach="background" args={["#050608"]} />
      <fog attach="fog" args={["#050608", 22, 60]} />

      <CameraRig progress={progressRef} />

      <ambientLight intensity={0.15} />
      <directionalLight position={[6, 10, 5]} intensity={0.6} />
      <pointLight position={[0, 0.8, 4]} color="#5ec8ff" intensity={0.8} distance={20} />

      <Building floors={floors} progress={progressRef} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
