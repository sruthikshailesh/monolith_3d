"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

import type { Floor } from "@/lib/project";
import Building from "./Building";
import { cameraState, smoothstep } from "./building-geometry";

type BuildingSceneProps = {
  floors: Floor[];
  progressRef: RefObject<number>;
  reducedMotion: boolean;
  paused: boolean;
};

const FOV = 35;
// Width the camera must frame, in world units: the plinth diagonal plus air.
const FIT_WIDTH = 10.8;
// Extra distance for narrow screens, so the whole tower fits.
const NARROW_PULLBACK = 4;
const NARROW_MAX_WIDTH = 640;

const SKY_DARK = "#050608";
const CITY_COLOR = "#0c0e12";
const CITY_COUNT = 24;
const FADE_END = 0.25;

/** Small dark texture, so glass and metal have one environment to reflect. */
function SkyEnvironment() {
  const scene = useThree((state) => state.scene);
  const sceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    const target = sceneRef.current;
    if (!target) return;

    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 96;
    const context = canvas.getContext("2d");
    if (!context) return;

    const gradient = context.createLinearGradient(0, 0, 0, 96);
    gradient.addColorStop(0, "#1b2233");
    gradient.addColorStop(0.55, "#10141d");
    gradient.addColorStop(0.86, "#2b2520");
    gradient.addColorStop(1, "#050608");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 96);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;

    target.environment = texture;
    target.environmentIntensity = 0.5;

    return () => {
      target.environment = null;
      texture.dispose();
    };
  }, []);

  return null;
}

function CitySilhouette({ progress }: { progress: RefObject<number> }) {
  // Far skyline behind the building, placed by index so it never changes.
  const blocks = useMemo(
    () =>
      Array.from({ length: CITY_COUNT }, (_, i) => {
        const angle = 3.1 + (i / (CITY_COUNT - 1)) * 2.6;
        const radius = 38 + ((i * 7) % 9) * 2.8;
        const width = 1.6 + ((i * 3) % 4) * 0.45;
        const depth = 1.6 + ((i * 5) % 3) * 0.5;
        const height = 2 + ((i * 13) % 11) * 0.5;

        return {
          key: `city-${i}`,
          x: Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
          width,
          depth,
          height,
        };
      }),
    []
  );

  const materials = useMemo(
    () =>
      blocks.map(() =>
        new THREE.MeshStandardMaterial({
          color: CITY_COLOR,
          metalness: 0.1,
          roughness: 0.9,
          transparent: true,
          opacity: 0,
        })
      ),
    [blocks]
  );

  const materialsRef = useRef<THREE.MeshStandardMaterial[] | null>(null);

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.forEach((material) => material.dispose());
      materialsRef.current = null;
    };
  }, [materials]);

  useFrame(() => {
    const fade = smoothstep(0, FADE_END, progress.current ?? 0);
    materialsRef.current?.forEach((material) => {
      material.opacity = fade;
    });
  });

  return (
    <group name="city">
      {blocks.map((block, index) => (
        <mesh
          key={block.key}
          position={[block.x, (block.height - 6) / 2, block.z]}
          material={materials[index]}
        >
          {/* The block runs below the horizon, so its base never shows. */}
          <boxGeometry args={[block.width, block.height + 6, block.depth]} />
        </mesh>
      ))}
    </group>
  );
}

function CameraRig({
  progress,
  reducedMotion,
}: {
  progress: RefObject<number>;
  reducedMotion: boolean;
}) {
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
    const angle = reducedMotion ? 1.2 : state.angle;

    // On narrow screens the horizontal field is small, so pull back to fit.
    const aspect = size.width / Math.max(size.height, 1);
    const tanHalf = Math.tan((Math.PI * FOV) / 360);
    const fitDistance = FIT_WIDTH / (2 * tanHalf * Math.max(aspect, 0.3));
    const distance = Math.max(
      state.distance + (narrowRef.current ? NARROW_PULLBACK : 0),
      fitDistance
    );

    camera.position.set(
      Math.cos(angle) * distance,
      state.height,
      Math.sin(angle) * distance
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
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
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
      <fog attach="fog" args={[SKY_DARK, 28, 70]} />

      <CameraRig progress={progressRef} reducedMotion={reducedMotion} />
      <SkyEnvironment />

      <ambientLight color="#9aa6bd" intensity={0.65} />
      <directionalLight color="#fff2e4" intensity={1.3} position={[14, 16, 12]} />
      <directionalLight color="#8fb0d8" intensity={0.4} position={[-12, 8, -10]} />

      <CitySilhouette progress={progressRef} />

      <Building floors={floors} progress={progressRef} />
    </Canvas>
  );
}
