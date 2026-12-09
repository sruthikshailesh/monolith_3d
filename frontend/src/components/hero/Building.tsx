"use client";

import { Edges } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

import type { Floor } from "@/lib/project";
import {
  BASE_DEPTH,
  FLOOR_HEIGHT,
  PLINTH_HEIGHT,
  SLAB_THICKNESS,
  apartmentLayout,
  balconyDepth,
  floorDepth,
  floorOffsetX,
  floorWidth,
  floorY,
  revealAmount,
} from "./building-geometry";

const COOL = "#5ec8ff";
const WARM = "#c9a46a";
const GREEN = "#1f3b2c";
const GREEN_LIGHT = "#2a4d38";
const FRAME = "#1a2028";

type ProgressRef = RefObject<number>;

type BuildingProps = {
  floors: Floor[];
  progress: ProgressRef;
  reducedMotion: boolean;
};

type FloorBlockProps = {
  floor: Floor;
  progress: ProgressRef;
  reducedMotion: boolean;
};

function FloorBlock({ floor, progress, reducedMotion }: FloorBlockProps) {
  const width = floorWidth(floor);
  const depth = floorDepth(floor.level);
  const offset = floorOffsetX(floor.level);
  const baseY = floorY(floor.level);
  const bodyHeight = FLOOR_HEIGHT - SLAB_THICKNESS;
  const isPenthouse = floor.level === 5;
  const terraceDepth = balconyDepth(floor.level);
  const glassHeight = FLOOR_HEIGHT * 0.55;
  const glassY = baseY + SLAB_THICKNESS + bodyHeight / 2;
  const glassTop = glassY + glassHeight / 2;

  const bays = useMemo(() => apartmentLayout(floor), [floor]);

  // One glass material per bay, so availability and level 5 color stay separate.
  const glassMaterials = useMemo(
    () =>
      bays.map(
        (bay) =>
          new THREE.MeshStandardMaterial({
            color: isPenthouse ? "#1d1a14" : bay.available ? "#0d1a24" : "#0a0c0f",
            emissive: new THREE.Color(isPenthouse ? WARM : COOL),
            emissiveIntensity: 0,
            metalness: 0.2,
            roughness: 0.35,
          })
      ),
    [bays, isPenthouse]
  );

  useEffect(
    () => () => {
      glassMaterials.forEach((material) => material.dispose());
    },
    [glassMaterials]
  );

  const edgesRef = useRef<THREE.Mesh | null>(null);

  useFrame(() => {
    const p = progress.current ?? 0;
    const reveal =
      reducedMotion && p > 0.6 ? 1 : revealAmount(floor.level, p);

    glassMaterials.forEach((material, index) => {
      const available = bays[index]?.available ?? false;
      material.emissiveIntensity = reveal * (available ? 1.4 : 0.25);
    });

    const edgeMaterial = edgesRef.current?.material as THREE.Material | undefined;
    if (edgeMaterial) {
      edgeMaterial.transparent = true;
      edgeMaterial.opacity = reveal * 0.6;
    }
  });

  return (
    <group name={`floor-${floor.level}`}>
      {/* Slab with a soft edge highlight. */}
      <mesh position={[offset, baseY + SLAB_THICKNESS / 2, 0]}>
        <boxGeometry args={[width, SLAB_THICKNESS, depth]} />
        <meshStandardMaterial color="#101418" metalness={0.5} roughness={0.4} />
        <Edges
          ref={(node) => {
            edgesRef.current = node as unknown as THREE.Mesh | null;
          }}
          color={COOL}
          transparent
          opacity={0}
        />
      </mesh>

      {/* Body. */}
      <mesh position={[offset, baseY + SLAB_THICKNESS + bodyHeight / 2, 0]}>
        <boxGeometry args={[width, bodyHeight, depth]} />
        <meshStandardMaterial color="#0b0e12" metalness={0.3} roughness={0.5} />
      </mesh>

      {/* Balcony slab on the front face. */}
      <mesh
        position={[
          offset,
          baseY + SLAB_THICKNESS + 0.06,
          depth / 2 + terraceDepth / 2 - 0.06,
        ]}
      >
        <boxGeometry args={[width * 0.92, 0.1, terraceDepth]} />
        <meshStandardMaterial color="#15191f" metalness={0.4} roughness={0.45} />
      </mesh>

      {/* One glass bay per apartment, framed by two mullions. */}
      {bays.map((bay, index) => {
        const bayWidth = bay.width * 0.8;
        const glassZ = depth / 2 + 0.04;
        const frameZ = depth / 2 + 0.09;

        return (
          <group key={bay.id} name={`bay-${bay.id}`}>
            <mesh
              position={[offset + bay.x, glassY, glassZ]}
              material={glassMaterials[index]}
            >
              <boxGeometry args={[bayWidth, glassHeight, 0.06]} />
            </mesh>

            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[offset + bay.x + side * (bayWidth / 2), glassY, frameZ]}
              >
                <boxGeometry args={[0.04, glassHeight, 0.06]} />
                <meshStandardMaterial
                  color={FRAME}
                  metalness={0.6}
                  roughness={0.3}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Spandrel band across the top of the glass line. */}
      <mesh position={[offset, glassTop + 0.03, depth / 2 + 0.06]}>
        <boxGeometry args={[width, 0.05, 0.08]} />
        <meshStandardMaterial color={FRAME} metalness={0.6} roughness={0.3} />
      </mesh>

      {isPenthouse ? (
        <>
          {/* Rooftop garden and gold rail on the roof. */}
          <mesh
            position={[offset - width * 0.2, baseY + FLOOR_HEIGHT + 0.12, -depth * 0.2]}
          >
            <boxGeometry args={[1.2, 0.24, 0.9]} />
            <meshStandardMaterial color={GREEN} metalness={0.05} roughness={0.9} />
          </mesh>
          <mesh
            position={[offset + width * 0.18, baseY + FLOOR_HEIGHT + 0.12, -depth * 0.1]}
          >
            <boxGeometry args={[0.9, 0.24, 0.8]} />
            <meshStandardMaterial color={GREEN} metalness={0.05} roughness={0.9} />
          </mesh>
          <mesh position={[offset, baseY + FLOOR_HEIGHT + 0.14, depth / 2 + 0.02]}>
            <boxGeometry args={[width * 0.94, 0.06, 0.05]} />
            <meshStandardMaterial
              color={WARM}
              emissive={new THREE.Color(WARM)}
              emissiveIntensity={0.35}
              metalness={0.7}
              roughness={0.3}
            />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

const PLANTER_COUNT = 28;

export default function Building({ floors, progress, reducedMotion }: BuildingProps) {
  const ordered = useMemo(
    () => [...floors].sort((a, b) => a.level - b.level),
    [floors]
  );

  // Podium: 2 units of plinth on every side of the widest floor.
  const plinthWidth = Math.max(...floors.map(floorWidth)) + 4;
  const plinthDepth = BASE_DEPTH + 4;

  // Planting ring around the full perimeter, placed by index so it never changes.
  const planting = useMemo(() => {
    const ringWidth = plinthWidth + 1.6;
    const ringDepth = plinthDepth + 1.6;
    const halfW = ringWidth / 2;
    const halfD = ringDepth / 2;
    const perimeter = 2 * (ringWidth + ringDepth);

    return Array.from({ length: PLANTER_COUNT }, (_, i) => {
      const t = (i / PLANTER_COUNT) * perimeter;
      let x = 0;
      let z = 0;

      if (t < ringWidth) {
        x = -halfW + t;
        z = halfD;
      } else if (t < ringWidth + ringDepth) {
        x = halfW;
        z = halfD - (t - ringWidth);
      } else if (t < 2 * ringWidth + ringDepth) {
        x = halfW - (t - ringWidth - ringDepth);
        z = -halfD;
      } else {
        x = -halfW;
        z = -halfD + (t - 2 * ringWidth - ringDepth);
      }

      return {
        key: `plant-${i}`,
        x,
        z,
        width: 0.45 + ((i * 3) % 3) * 0.1,
        depth: 0.45 + ((i * 5) % 3) * 0.1,
        height: 0.5 + ((i * 7) % 7) * 0.1,
        color: i % 3 === 0 ? GREEN_LIGHT : GREEN,
      };
    });
  }, [plinthWidth, plinthDepth]);

  return (
    <group name="building">
      {/* Ground */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#07090c" metalness={0} roughness={1} />
      </mesh>

      {/* Plinth */}
      <mesh position={[0, PLINTH_HEIGHT / 2, 0]}>
        <boxGeometry args={[plinthWidth, PLINTH_HEIGHT, plinthDepth]} />
        <meshStandardMaterial color="#15181d" metalness={0.35} roughness={0.6} />
      </mesh>

      {/* Planter bed along the front of the podium. */}
      <mesh position={[0, 0.125, plinthDepth / 2 + 0.5]}>
        <boxGeometry args={[plinthWidth + 1.6, 0.25, 0.6]} />
        <meshStandardMaterial color={GREEN} metalness={0.05} roughness={0.9} />
      </mesh>

      {planting.map((plant) => (
        <mesh key={plant.key} position={[plant.x, plant.height / 2, plant.z]}>
          <boxGeometry args={[plant.width, plant.height, plant.depth]} />
          <meshStandardMaterial
            color={plant.color}
            metalness={0.05}
            roughness={0.9}
          />
        </mesh>
      ))}

      {ordered.map((floor) => (
        <FloorBlock
          key={floor.level}
          floor={floor}
          progress={progress}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}
