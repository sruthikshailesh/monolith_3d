"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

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

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    float h = clamp(vDirection.y * 1.5 + 0.14, 0.0, 1.0);

    vec3 ground = vec3(0.102, 0.078, 0.125);
    vec3 horizon = vec3(0.941, 0.655, 0.478);
    vec3 middle = vec3(0.541, 0.435, 0.557);
    vec3 top = vec3(0.165, 0.227, 0.361);

    vec3 color = mix(ground, horizon, smoothstep(0.0, 0.2, h));
    color = mix(color, middle, smoothstep(0.2, 0.5, h));
    color = mix(color, top, smoothstep(0.5, 0.95, h));

    vec3 sunDir = normalize(vec3(0.55, 0.16, -0.5));
    float glow = pow(max(dot(normalize(vDirection), sunDir), 0.0), 8.0);
    color += vec3(1.0, 0.62, 0.4) * glow * 0.4;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const CITY_COUNT = 40;

/** Small sky-coloured texture, so glass and metal reflect the sunset. */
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
    gradient.addColorStop(0, "#2a3a5c");
    gradient.addColorStop(0.55, "#8a6f8e");
    gradient.addColorStop(0.82, "#f0a77a");
    gradient.addColorStop(1, "#1a1420");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 96);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;

    target.environment = texture;
    target.environmentIntensity = 0.35;

    return () => {
      target.environment = null;
      texture.dispose();
    };
  }, []);

  return null;
}

function CitySilhouette() {
  // Far skyline, placed by index so it never changes between loads.
  const blocks = useMemo(
    () =>
      Array.from({ length: CITY_COUNT }, (_, i) => {
        const angle = (i / CITY_COUNT) * Math.PI * 2 + 0.35;
        const radius = 30 + ((i * 7) % 11) * 2.1;
        const width = 2 + ((i * 3) % 4) * 0.9;
        const depth = 2 + ((i * 5) % 3) * 1.1;
        const height = 2 + ((i * 11) % 13) * 0.55;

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

  return (
    <group name="city">
      {blocks.map((block) => (
        <mesh key={block.key} position={[block.x, block.height / 2, block.z]}>
          <boxGeometry args={[block.width, block.height, block.depth]} />
          <meshStandardMaterial color="#14121a" metalness={0.1} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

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
      {/* Sky dome */}
      <mesh name="sky">
        <sphereGeometry args={[90, 24, 12]} />
        <shaderMaterial
          vertexShader={SKY_VERTEX}
          fragmentShader={SKY_FRAGMENT}
          side={THREE.BackSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <fog attach="fog" args={["#6b5a6e", 30, 80]} />

      <CameraRig progress={progressRef} />
      <SkyEnvironment />

      <ambientLight color="#6e7a92" intensity={0.45} />
      <directionalLight color="#ffb37a" intensity={1.1} position={[12, 9, 10]} />
      <directionalLight color="#7aa6ff" intensity={0.35} position={[-12, 7, -8]} />

      <CitySilhouette />

      <Building floors={floors} progress={progressRef} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
