"use client";

/* eslint-disable react-hooks/immutability */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import LivingRoom from "./LivingRoom";

type Kind = "living" | "kitchen" | "bedroom" | "bath" | "entry" | "balcony";

type RoomInteriorProps = {
  kind: Kind;
  w: number;
  d: number;
  h: number;
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

const START_YAW = Math.atan2(0.6 - -1.0, -(-1.2 - 2.8));
const PITCH_LIMIT = 0.785;
const DRIFT_SPEED = 0.01;
const DRIFT_LIMIT = 0.25;
const RESUME_DELAY = 4000;

function LookController() {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);

  const yaw = useRef(START_YAW);
  const pitch = useRef(0);
  const dragging = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const lastEventTime = useRef<number>(0);
  const driftDir = useRef(1);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );

  useEffect(() => {
    lastEventTime.current = performance.now();
    const canvas = gl.domElement;
    canvas.style.touchAction = "none";

    const onDown = (e: PointerEvent) => {
      dragging.current = true;
      last.current = { x: e.clientX, y: e.clientY };
      lastEventTime.current = performance.now();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging.current || !last.current) return;
      const dx = e.clientX - last.current.x;
      const dy = e.clientY - last.current.y;
      last.current = { x: e.clientX, y: e.clientY };
      lastEventTime.current = performance.now();
      yaw.current -= dx * 0.004;
      pitch.current -= dy * 0.004;
      if (pitch.current > PITCH_LIMIT) pitch.current = PITCH_LIMIT;
      if (pitch.current < -PITCH_LIMIT) pitch.current = -PITCH_LIMIT;
    };

    const onUp = (e: PointerEvent) => {
      dragging.current = false;
      last.current = null;
      lastEventTime.current = performance.now();
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [gl]);

  useFrame((_, delta) => {
    if (!reducedMotion && !dragging.current) {
      const now = performance.now();
      if (now - lastEventTime.current > RESUME_DELAY) {
        const offset = yaw.current - START_YAW;
        if (offset > DRIFT_LIMIT) driftDir.current = -1;
        else if (offset < -DRIFT_LIMIT) driftDir.current = 1;
        yaw.current += driftDir.current * DRIFT_SPEED * delta;
      }
    }

    camera.quaternion.setFromEuler(
      new THREE.Euler(pitch.current, yaw.current, 0, "YXZ")
    );
  });

  return null;
}

function SceneSetup() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;

    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.35;
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTex.dispose();
    };
  }, [gl, scene]);
  return null;
}

function RoomShell({ w, d, h, floorColor, wallColor }: { w: number; d: number; h: number; floorColor: string; wallColor: string }) {
  const halfW = w / 2;
  const halfD = d / 2;
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.6 }), [floorColor]);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9 }), [wallColor]);
  useEffect(() => () => { floorMat.dispose(); wallMat.dispose(); }, [floorMat, wallMat]);
  return (
    <group>
      <mesh position={[0, -0.005, 0]} material={floorMat} receiveShadow>
        <boxGeometry args={[w, 0.01, d]} />
      </mesh>
      <mesh position={[0, h / 2, -halfD]} material={wallMat} receiveShadow>
        <boxGeometry args={[w, h, 0.12]} />
      </mesh>
      <mesh position={[-halfW, h / 2, 0]} material={wallMat} receiveShadow>
        <boxGeometry args={[0.12, h, d]} />
      </mesh>
      <mesh position={[halfW, h / 2, 0]} material={wallMat} receiveShadow>
        <boxGeometry args={[0.12, h, d]} />
      </mesh>
    </group>
  );
}

function KitchenInterior({ w, d, h }: { w: number; d: number; h: number }) {
  const cabinetMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.6 }), []);
  const quartzMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e8e4dd", roughness: 0.3 }), []);
  const stoolMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8c6a48", roughness: 0.5 }), []);
  useEffect(() => () => { cabinetMat.dispose(); quartzMat.dispose(); stoolMat.dispose(); }, [cabinetMat, quartzMat, stoolMat]);
  const halfD = d / 2;
  return (
    <group>
      <RoomShell w={w} d={d} h={h} floorColor="#8c6a48" wallColor="#d8d2c8" />
      {/* Counter along back wall */}
      <mesh position={[0, 0.45, -halfD + 0.3]} material={cabinetMat}>
        <boxGeometry args={[w * 0.9, 0.9, 0.6]} />
      </mesh>
      <mesh position={[0, 0.92, -halfD + 0.3]} material={quartzMat}>
        <boxGeometry args={[w * 0.9, 0.04, 0.6]} />
      </mesh>
      {/* Sink */}
      <mesh position={[-0.5, 0.94, -halfD + 0.3]} material={quartzMat}>
        <boxGeometry args={[0.5, 0.02, 0.4]} />
      </mesh>
      {/* Range hood */}
      <mesh position={[0.8, h - 0.3, -halfD + 0.3]} material={cabinetMat}>
        <boxGeometry args={[0.8, 0.4, 0.5]} />
      </mesh>
      {/* Island */}
      <mesh position={[0, 0.45, 0]} material={cabinetMat}>
        <boxGeometry args={[w * 0.4, 0.9, 0.8]} />
      </mesh>
      <mesh position={[0, 0.92, 0]} material={quartzMat}>
        <boxGeometry args={[w * 0.4, 0.04, 0.8]} />
      </mesh>
      {/* Bar stools */}
      <mesh position={[-0.4, 0.35, 0.7]} material={stoolMat}>
        <cylinderGeometry args={[0.18, 0.18, 0.7, 12]} />
      </mesh>
      <mesh position={[0.4, 0.35, 0.7]} material={stoolMat}>
        <cylinderGeometry args={[0.18, 0.18, 0.7, 12]} />
      </mesh>
    </group>
  );
}

function BedroomInterior({ w, d, h }: { w: number; d: number; h: number }) {
  const oakMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8c6a48", roughness: 0.6 }), []);
  const fabricMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6f6a63", roughness: 0.9 }), []);
  const whiteMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }), []);
  const throwMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a3530", roughness: 0.9 }), []);
  const lampMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#efe3cc", emissive: "#ffd9a0", emissiveIntensity: 0.4 }), []);
  useEffect(() => () => { oakMat.dispose(); fabricMat.dispose(); whiteMat.dispose(); throwMat.dispose(); lampMat.dispose(); }, [oakMat, fabricMat, whiteMat, throwMat, lampMat]);
  const halfW = w / 2;
  return (
    <group>
      <RoomShell w={w} d={d} h={h} floorColor="#8c6a48" wallColor="#d8d2c8" />
      {/* Bed */}
      <mesh position={[0, 0.2, -0.5]} material={oakMat}>
        <boxGeometry args={[1.6, 0.4, 2.0]} />
      </mesh>
      <mesh position={[0, 0.5, -0.5]} material={fabricMat}>
        <boxGeometry args={[1.5, 0.15, 1.9]} />
      </mesh>
      {/* Headboard */}
      <mesh position={[0, 0.8, -1.45]} material={fabricMat}>
        <boxGeometry args={[1.7, 0.8, 0.15]} />
      </mesh>
      {/* Pillows */}
      <mesh position={[-0.35, 0.62, -1.2]} material={whiteMat}>
        <boxGeometry args={[0.6, 0.12, 0.4]} />
      </mesh>
      <mesh position={[0.35, 0.62, -1.2]} material={whiteMat}>
        <boxGeometry args={[0.6, 0.12, 0.4]} />
      </mesh>
      {/* Throw */}
      <mesh position={[0, 0.55, 0.3]} material={throwMat}>
        <boxGeometry args={[1.4, 0.08, 0.7]} />
      </mesh>
      {/* Bedside tables */}
      <mesh position={[-1.1, 0.25, -1.2]} material={oakMat}>
        <boxGeometry args={[0.4, 0.5, 0.4]} />
      </mesh>
      <mesh position={[1.1, 0.25, -1.2]} material={oakMat}>
        <boxGeometry args={[0.4, 0.5, 0.4]} />
      </mesh>
      {/* Lamps */}
      <mesh position={[-1.1, 0.6, -1.2]} material={lampMat}>
        <cylinderGeometry args={[0.12, 0.15, 0.3, 12]} />
      </mesh>
      <mesh position={[1.1, 0.6, -1.2]} material={lampMat}>
        <cylinderGeometry args={[0.12, 0.15, 0.3, 12]} />
      </mesh>
      {/* Wardrobe */}
      <mesh position={[halfW - 0.35, 1.0, 0]} material={oakMat}>
        <boxGeometry args={[0.7, 2.0, 1.8]} />
      </mesh>
    </group>
  );
}

function BathInterior({ w, d, h }: { w: number; d: number; h: number }) {
  const marbleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e6e8ea", roughness: 0.3 }), []);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfe2ea", transparent: true, opacity: 0.3, roughness: 0.1 }), []);
  const chromeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b0b0b0", metalness: 0.8, roughness: 0.2 }), []);
  useEffect(() => () => { marbleMat.dispose(); glassMat.dispose(); chromeMat.dispose(); }, [marbleMat, glassMat, chromeMat]);
  const halfW = w / 2;
  const halfD = d / 2;
  return (
    <group>
      <RoomShell w={w} d={d} h={h} floorColor="#e6e8ea" wallColor="#e6e8ea" />
      {/* Bathtub */}
      <mesh position={[-halfW + 0.6, 0.3, -halfD + 0.5]} material={marbleMat}>
        <boxGeometry args={[1.2, 0.6, 0.7]} />
      </mesh>
      {/* Vanity */}
      <mesh position={[halfW - 0.5, 0.4, -halfD + 0.4]} material={marbleMat}>
        <boxGeometry args={[0.9, 0.8, 0.45]} />
      </mesh>
      {/* Mirror */}
      <mesh position={[halfW - 0.5, 1.1, -halfD + 0.15]} material={glassMat}>
        <cylinderGeometry args={[0.3, 0.3, 0.02, 24]} />
      </mesh>
      {/* Toilet */}
      <mesh position={[0, 0.25, halfD - 0.5]} material={marbleMat}>
        <boxGeometry args={[0.4, 0.5, 0.5]} />
      </mesh>
      {/* Shower screen */}
      <mesh position={[halfW - 0.1, 1.0, 0.5]} material={glassMat}>
        <boxGeometry args={[0.05, 2.0, 0.9]} />
      </mesh>
      {/* Tap */}
      <mesh position={[halfW - 0.5, 0.85, -halfD + 0.15]} material={chromeMat}>
        <cylinderGeometry args={[0.03, 0.03, 0.2, 8]} />
      </mesh>
    </group>
  );
}

function EntryInterior({ w, d, h }: { w: number; d: number; h: number }) {
  const oakMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8c6a48", roughness: 0.6 }), []);
  const rugMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e6dfd3", roughness: 1 }), []);
  const consoleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#7a5c3e", roughness: 0.5 }), []);
  const mirrorMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfe2ea", metalness: 0.5, roughness: 0.1 }), []);
  useEffect(() => () => { oakMat.dispose(); rugMat.dispose(); consoleMat.dispose(); mirrorMat.dispose(); }, [oakMat, rugMat, consoleMat, mirrorMat]);
  const halfW = w / 2;
  const halfD = d / 2;
  return (
    <group>
      <RoomShell w={w} d={d} h={h} floorColor="#8c6a48" wallColor="#d8d2c8" />
      {/* Door */}
      <mesh position={[-halfW + 0.45, 1.0, -halfD + 0.06]} material={oakMat}>
        <boxGeometry args={[0.9, 2.0, 0.12]} />
      </mesh>
      {/* Console table */}
      <mesh position={[0, 0.4, -halfD + 0.25]} material={consoleMat}>
        <boxGeometry args={[1.0, 0.8, 0.35]} />
      </mesh>
      {/* Mirror */}
      <mesh position={[0, 1.3, -halfD + 0.15]} material={mirrorMat}>
        <cylinderGeometry args={[0.35, 0.35, 0.02, 24]} />
      </mesh>
      {/* Rug */}
      <mesh position={[0, 0.005, 0]} material={rugMat}>
        <boxGeometry args={[1.2, 0.01, 0.8]} />
      </mesh>
    </group>
  );
}

function BalconyInterior({ w, d, h }: { w: number; d: number; h: number }) {
  const steelMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2d33", metalness: 0.7, roughness: 0.4 }), []);
  const skyMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#c8d2da" }), []);
  const planterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9bca8", roughness: 0.7 }), []);
  const plantMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4f6b48", roughness: 0.8 }), []);
  const chairMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a8f98", roughness: 0.6 }), []);
  useEffect(() => () => { steelMat.dispose(); skyMat.dispose(); planterMat.dispose(); plantMat.dispose(); chairMat.dispose(); }, [steelMat, skyMat, planterMat, plantMat, chairMat]);
  const halfW = w / 2;
  const halfD = d / 2;
  return (
    <group>
      {/* Floor */}
      <mesh position={[0, -0.005, 0]}>
        <boxGeometry args={[w, 0.01, d]} />
        <meshStandardMaterial color="#b8bcc2" roughness={0.8} />
      </mesh>
      {/* Sky plane */}
      <mesh position={[0, 1.5, -halfD - 1]}>
        <planeGeometry args={[w * 2, h * 2]} />
        <primitive object={skyMat} attach="material" />
      </mesh>
      {/* Railing */}
      {[-halfW + 0.2, 0, halfW - 0.2].map((x, i) => (
        <mesh key={`post-${i}`} position={[x, 0.5, -halfD + 0.1]} material={steelMat}>
          <boxGeometry args={[0.04, 1.0, 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, 1.0, -halfD + 0.1]} material={steelMat}>
        <boxGeometry args={[w, 0.06, 0.04]} />
      </mesh>
      {/* Planter */}
      <mesh position={[halfW - 0.4, 0.2, 0]} material={planterMat}>
        <cylinderGeometry args={[0.2, 0.2, 0.4, 12]} />
      </mesh>
      <mesh position={[halfW - 0.4, 0.55, 0]} material={plantMat}>
        <sphereGeometry args={[0.25, 12, 10]} />
      </mesh>
      {/* Chairs */}
      <mesh position={[-0.6, 0.25, 0.5]} material={chairMat}>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
      </mesh>
      <mesh position={[0.6, 0.25, 0.5]} material={chairMat}>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
      </mesh>
    </group>
  );
}

export default function RoomInterior({ kind, w, d, h }: RoomInteriorProps) {
  if (kind === "living") {
    return <LivingRoom />;
  }

  return (
    <Canvas camera={{ position: [-1.0, 1.5, 2.8], fov: 60 }} gl={{ antialias: true }}>
      <SceneSetup />
      <LookController />
      <hemisphereLight args={["#f2ece2", "#3a2f25", 0.4]} />
      <directionalLight
        position={[3, 3, 1]}
        color="#fff1dc"
        intensity={1.6}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-bias={-0.0005}
      />
      {kind === "kitchen" && <KitchenInterior w={w} d={d} h={h} />}
      {kind === "bedroom" && <BedroomInterior w={w} d={d} h={h} />}
      {kind === "bath" && <BathInterior w={w} d={d} h={h} />}
      {kind === "entry" && <EntryInterior w={w} d={d} h={h} />}
      {kind === "balcony" && <BalconyInterior w={w} d={d} h={h} />}
    </Canvas>
  );
}
