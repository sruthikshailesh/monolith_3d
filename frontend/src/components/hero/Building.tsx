"use client";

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
  UNIT_GAP,
  UNIT_WIDTH,
  apartmentLayout,
  balconyDepth,
  floorDepth,
  floorOffsetX,
  floorWidth,
  floorY,
  revealAmount,
} from "./building-geometry";

const BODY = "#d9d2c8";
const SLAB = "#b8b0a6";
const BALCONY = "#ece7df";
const RAIL = "#3a3530";
const GLASS = "#2a3340";
const LIT = "#ffd39a";
const COOL_WINDOW = "#6aa6d6";
const SOLD = "#1a1f28";
const GOLD = "#d8b070";
const GREEN = "#1f3b2c";
const GREEN_LIGHT = "#2a4d38";

const BODY_MATERIAL = {
  color: BODY,
  roughness: 0.75,
  metalness: 0.05,
} as const;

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

/** Bay indexes that carry the ground-floor lobby instead of a window. */
function lobbyBays(count: number): number[] {
  if (count < 3) return [];
  const start = Math.floor((count - 1) / 2);
  return count % 2 === 0 ? [start, start + 1] : [start];
}

function FloorBlock({ floor, progress, reducedMotion }: FloorBlockProps) {
  const width = floorWidth(floor);
  const depth = floorDepth(floor.level);
  const offset = floorOffsetX(floor.level);
  const baseY = floorY(floor.level);
  const bodyHeight = FLOOR_HEIGHT - SLAB_THICKNESS;
  const isPenthouse = floor.level === 5;
  const isGround = floor.level === 1;

  // The front wall sits behind the slab edge, so every window reads as a recess.
  const recess = isGround ? 0.45 : 0.25;
  const wallZ = depth / 2 - recess;
  const bodyDepth = depth - recess;
  const glassHeight = FLOOR_HEIGHT * 0.55;
  const glassY = baseY + SLAB_THICKNESS + bodyHeight / 2;
  const glassTop = glassY + glassHeight / 2;

  const bays = useMemo(() => apartmentLayout(floor), [floor]);
  const lobby = useMemo(
    () => (isGround ? lobbyBays(bays.length) : []),
    [isGround, bays.length]
  );

  // One glass material per bay: warm lit, dim blue-grey, sold, or penthouse gold.
  const { glassMaterials, intensities } = useMemo(() => {
    const materials: THREE.MeshStandardMaterial[] = [];
    const strengths: number[] = [];

    bays.forEach((bay, index) => {
      const warm = bay.available && (index + floor.level) % 3 === 0;
      const emissive = isPenthouse
        ? GOLD
        : !bay.available
          ? SOLD
          : warm
            ? LIT
            : COOL_WINDOW;
      const strength = isPenthouse ? 1.2 : !bay.available ? 0.05 : warm ? 0.9 : 0.25;

      materials.push(
        new THREE.MeshStandardMaterial({
          color: GLASS,
          roughness: 0.12,
          metalness: 0.35,
          emissive: new THREE.Color(emissive),
          emissiveIntensity: 0,
        })
      );
      strengths.push(strength);
    });

    return { glassMaterials: materials, intensities: strengths };
  }, [bays, isPenthouse, floor.level]);

  const lobbyMaterial = useMemo(
    () =>
      isGround
        ? new THREE.MeshStandardMaterial({
            color: GLASS,
            roughness: 0.15,
            metalness: 0.3,
            emissive: new THREE.Color(LIT),
            emissiveIntensity: 0,
          })
        : null,
    [isGround]
  );

  useEffect(
    () => () => {
      glassMaterials.forEach((material) => material.dispose());
    },
    [glassMaterials]
  );

  const lobbyMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    lobbyMaterialRef.current = lobbyMaterial;
    return () => {
      lobbyMaterial?.dispose();
      lobbyMaterialRef.current = null;
    };
  }, [lobbyMaterial]);

  useFrame(() => {
    const p = progress.current ?? 0;
    const reveal = reducedMotion && p > 0.6 ? 1 : revealAmount(floor.level, p);

    glassMaterials.forEach((material, index) => {
      material.emissiveIntensity = reveal * (intensities[index] ?? 0);
    });

    const lobbyGlow = lobbyMaterialRef.current;
    if (lobbyGlow) {
      lobbyGlow.emissiveIntensity = reveal * 0.6;
    }
  });

  const lobbyWidth =
    lobby.length > 0
      ? bays[lobby[lobby.length - 1]].x -
        bays[lobby[0]].x +
        bays[lobby[0]].width -
        0.08
      : 0;

  return (
    <group name={`floor-${floor.level}`}>
      {/* Slab */}
      <mesh position={[offset, baseY + SLAB_THICKNESS / 2, 0]}>
        <boxGeometry args={[width, SLAB_THICKNESS, depth]} />
        <meshStandardMaterial color={SLAB} metalness={0.05} roughness={0.7} />
      </mesh>

      {/* Body, pulled back from the slab edge on the front and the sides */}
      <mesh position={[offset, baseY + SLAB_THICKNESS + bodyHeight / 2, -recess / 2]}>
        <boxGeometry args={[width - 0.24, bodyHeight, bodyDepth]} />
        <meshStandardMaterial {...BODY_MATERIAL} />
      </mesh>

      {/* Inset windows on both side walls, so the tower reads as apartments */}
      {[-1, 1].map((side) =>
        [-1, 1].map((sideZ) => (
          <mesh
            key={`side-window-${side}-${sideZ}`}
            position={[
              offset + side * (width / 2 - 0.1),
              glassY,
              -recess / 2 + sideZ * 0.62,
            ]}
            rotation={[0, (side * Math.PI) / 2, 0]}
            material={
              glassMaterials[(sideZ > 0 ? 1 : 0) % glassMaterials.length]
            }
          >
            <boxGeometry args={[0.8, glassHeight, 0.05]} />
          </mesh>
        ))
      )}

      {/* One balcony per apartment bay, with a railing */}
      {bays.map((bay, index) => {
        if (lobby.includes(index)) return null;

        const stagger = index % 2 === 1 ? 0.15 : 0;
        const deckDepth = balconyDepth(floor.level) + stagger;
        const deckWidth = bay.width - 0.12;
        const deckTop = baseY + SLAB_THICKNESS + 0.1;
        const deckZ = wallZ + deckDepth / 2;

        return (
          <group key={`deck-${bay.id}`}>
            <mesh position={[offset + bay.x, baseY + SLAB_THICKNESS + 0.05, deckZ]}>
              <boxGeometry args={[deckWidth, 0.1, deckDepth]} />
              <meshStandardMaterial color={BALCONY} metalness={0.05} roughness={0.6} />
            </mesh>
            <mesh position={[offset + bay.x, deckTop + 0.225, deckZ + deckDepth / 2 - 0.015]}>
              <boxGeometry args={[deckWidth, 0.45, 0.03]} />
              <meshStandardMaterial color={RAIL} metalness={0.5} roughness={0.35} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[
                  offset + bay.x + side * (deckWidth / 2 - 0.015),
                  deckTop + 0.225,
                  deckZ + deckDepth / 2 - 0.015,
                ]}
              >
                <boxGeometry args={[0.03, 0.45, 0.03]} />
                <meshStandardMaterial color={RAIL} metalness={0.5} roughness={0.35} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Recessed glass, set back from the slab edge */}
      {bays.map((bay, index) =>
        lobby.includes(index) ? null : (
          <group key={bay.id} name={`bay-${bay.id}`}>
            <mesh
              position={[offset + bay.x, glassY, wallZ + 0.03]}
              material={glassMaterials[index]}
            >
              <boxGeometry args={[bay.width * 0.8, glassHeight, 0.06]} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[
                  offset + bay.x + side * ((bay.width * 0.8) / 2),
                  glassY,
                  wallZ + 0.05,
                ]}
              >
                <boxGeometry args={[0.04, glassHeight, 0.05]} />
                <meshStandardMaterial color={SLAB} metalness={0.2} roughness={0.6} />
              </mesh>
            ))}
          </group>
        )
      )}

      {/* Lobby glazing at street level */}
      {lobbyMaterial && lobby.length > 0 ? (
        <mesh
          position={[
            offset + (bays[lobby[0]].x + bays[lobby[lobby.length - 1]].x) / 2,
            baseY + SLAB_THICKNESS + 0.575,
            wallZ + 0.04,
          ]}
          material={lobbyMaterial}
        >
          <boxGeometry args={[lobbyWidth, 1.05, 0.06]} />
        </mesh>
      ) : null}

      {/* Entrance canopy over the lobby */}
      {isGround ? (
        <mesh position={[offset, baseY + FLOOR_HEIGHT - 0.06, wallZ + 0.45]}>
          <boxGeometry args={[1.6, 0.08, 1.0]} />
          <meshStandardMaterial color={BALCONY} metalness={0.1} roughness={0.5} />
        </mesh>
      ) : null}

      {/* Vertical fin between the bays */}
      <mesh
        position={[
          offset + (bays.length % 2 === 0 ? 0 : (UNIT_WIDTH + UNIT_GAP) / 2),
          baseY + FLOOR_HEIGHT / 2,
          wallZ + 0.25,
        ]}
      >
        <boxGeometry args={[0.06, FLOOR_HEIGHT, 0.5]} />
        <meshStandardMaterial color={SLAB} metalness={0.2} roughness={0.6} />
      </mesh>

      {/* Spandrel band at the top of the glass line */}
      <mesh position={[offset, glassTop + 0.03, wallZ + 0.04]}>
        <boxGeometry args={[width, 0.05, 0.08]} />
        <meshStandardMaterial color={SLAB} metalness={0.2} roughness={0.6} />
      </mesh>

      {isPenthouse ? (
        <>
          {/* Parapet around the roof */}
          <mesh position={[offset, baseY + FLOOR_HEIGHT + 0.125, depth / 2 - 0.05]}>
            <boxGeometry args={[width, 0.25, 0.1]} />
            <meshStandardMaterial {...BODY_MATERIAL} />
          </mesh>
          <mesh position={[offset, baseY + FLOOR_HEIGHT + 0.125, -depth / 2 + 0.05]}>
            <boxGeometry args={[width, 0.25, 0.1]} />
            <meshStandardMaterial {...BODY_MATERIAL} />
          </mesh>
          <mesh position={[offset - width / 2 + 0.05, baseY + FLOOR_HEIGHT + 0.125, 0]}>
            <boxGeometry args={[0.1, 0.25, depth]} />
            <meshStandardMaterial {...BODY_MATERIAL} />
          </mesh>
          <mesh position={[offset + width / 2 - 0.05, baseY + FLOOR_HEIGHT + 0.125, 0]}>
            <boxGeometry args={[0.1, 0.25, depth]} />
            <meshStandardMaterial {...BODY_MATERIAL} />
          </mesh>

          {/* Crown: set-back top box with a thin gold cap */}
          <mesh position={[offset, baseY + FLOOR_HEIGHT + 0.3, -0.35]}>
            <boxGeometry args={[width - 1.2, 0.6, depth - 0.7]} />
            <meshStandardMaterial color={BALCONY} metalness={0.1} roughness={0.55} />
          </mesh>
          <mesh position={[offset, baseY + FLOOR_HEIGHT + 0.625, -0.35]}>
            <boxGeometry args={[width - 1.14, 0.05, depth - 0.64]} />
            <meshStandardMaterial
              color={GOLD}
              emissive={new THREE.Color(GOLD)}
              emissiveIntensity={0.25}
              metalness={0.6}
              roughness={0.35}
            />
          </mesh>

          {/* Rooftop terrace: two beds and a pergola on the front strip */}
          {[-1, 1].map((side) => (
            <mesh
              key={`roof-bed-${side}`}
              position={[offset + side * 1.05, baseY + FLOOR_HEIGHT + 0.11, depth / 2 - 0.32]}
            >
              <boxGeometry args={[0.9, 0.22, 0.4]} />
              <meshStandardMaterial color={GREEN_LIGHT} metalness={0.05} roughness={0.9} />
            </mesh>
          ))}
          {[-1, 1].flatMap((side) =>
            [-1, 1].map((sideZ) => (
              <mesh
                key={`pergola-post-${side}-${sideZ}`}
                position={[
                  offset + side * 0.72,
                  baseY + FLOOR_HEIGHT + 0.45,
                  depth / 2 - 0.42 + sideZ * 0.22,
                ]}
              >
                <boxGeometry args={[0.05, 0.9, 0.05]} />
                <meshStandardMaterial color={RAIL} metalness={0.5} roughness={0.35} />
              </mesh>
            ))
          )}
          {[-0.22, 0, 0.22].map((beamZ) => (
            <mesh
              key={`pergola-beam-${beamZ}`}
              position={[
                offset,
                baseY + FLOOR_HEIGHT + 0.9,
                depth / 2 - 0.42 + beamZ,
              ]}
            >
              <boxGeometry args={[1.5, 0.04, 0.04]} />
              <meshStandardMaterial color={RAIL} metalness={0.5} roughness={0.35} />
            </mesh>
          ))}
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

  const plinthWidth = Math.max(...floors.map(floorWidth)) + 4;
  const plinthDepth = BASE_DEPTH + 4;

  // Garden ring around the full perimeter, placed by index so it never changes.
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
        color: i % 4 === 0 ? GREEN : GREEN_LIGHT,
      };
    });
  }, [plinthWidth, plinthDepth]);

  return (
    <group name="building">
      {/* Ground */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#161320" metalness={0} roughness={1} />
      </mesh>

      {/* Plinth */}
      <mesh position={[0, PLINTH_HEIGHT / 2, 0]}>
        <boxGeometry args={[plinthWidth, PLINTH_HEIGHT, plinthDepth]} />
        <meshStandardMaterial color={SLAB} metalness={0.05} roughness={0.85} />
      </mesh>

      {/* Garden bed along the front of the podium */}
      <mesh position={[0, 0.125, plinthDepth / 2 + 0.5]}>
        <boxGeometry args={[plinthWidth + 1.6, 0.25, 0.6]} />
        <meshStandardMaterial color={GREEN_LIGHT} metalness={0.05} roughness={0.9} />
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
