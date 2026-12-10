"use client";

import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

import type { Floor } from "@/lib/project";
import {
  getHoveredLevel,
  getSelectedLevel,
  setHoveredLevel,
  toggleSelectedLevel,
} from "./floor-selection";
import {
  BAY_GAP,
  BAY_PITCH,
  BAY_WIDTH,
  BASE_DEPTH,
  FLOOR_HEIGHT,
  PLINTH_HEIGHT,
  PLINTH_MARGIN,
  SLAB_THICKNESS,
  apartmentLayout,
  balconyDepth,
  floorDepth,
  floorWidth,
  floorY,
  revealAmount,
  smoothstep,
} from "./building-geometry";

// Four facade colors plus the planting tone.
const BODY = "#d6d2cb";
const SLAB = "#9c9890";
const BALCONY = "#e8e4dd";
const GLASS = "#1a2029";
const METAL = "#2a2d33";
const GOLD = "#d8b070";
const PLANT = "#24402f";

const WARM = "#ffd39a";
const COOL = "#7fb4e0";
const DARK_WINDOW = "#14181e";
const ACCENT = "#5ec8ff";

const FADE_END = 0.25;
// How deep the glazing sits behind the body face.
const RECESS = 0.55;

type ProgressRef = RefObject<number>;

type BuildingProps = {
  floors: Floor[];
  progress: ProgressRef;
};

type FloorBlockProps = {
  floor: Floor;
  progress: ProgressRef;
};

type FloorMaterials = {
  body: THREE.MeshStandardMaterial;
  slab: THREE.MeshStandardMaterial;
  balcony: THREE.MeshStandardMaterial;
  rail: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  plant: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial[];
  lobby: THREE.MeshStandardMaterial | null;
};

function standard(
  color: string,
  extra: THREE.MeshStandardMaterialParameters = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    transparent: true,
    opacity: 0,
    ...extra,
  });
}

function disposeSet(set: FloorMaterials) {
  set.body.dispose();
  set.slab.dispose();
  set.balcony.dispose();
  set.rail.dispose();
  set.gold.dispose();
  set.plant.dispose();
  set.glass.forEach((material) => material.dispose());
  set.lobby?.dispose();
}

// One shared frame pointer, so moving between meshes of the same floor does
// not clear the hover between them.
let hoverClearFrame: number | null = null;

function hoverFloor(level: number) {
  if (hoverClearFrame !== null) {
    cancelAnimationFrame(hoverClearFrame);
    hoverClearFrame = null;
  }
  setHoveredLevel(level);
  document.body.style.cursor = "pointer";
}

function leaveFloor(level: number) {
  if (hoverClearFrame !== null) cancelAnimationFrame(hoverClearFrame);
  hoverClearFrame = requestAnimationFrame(() => {
    hoverClearFrame = null;
    if (getHoveredLevel() === level) {
      setHoveredLevel(null);
      document.body.style.cursor = "";
    }
  });
}

/** The two bays that carry the ground-floor lobby. */
function lobbyBays(count: number): number[] {
  if (count < 2) return [];
  const start = Math.max(0, Math.floor((count - 2) / 2));
  return [start, start + 1];
}

function FloorBlock({ floor, progress }: FloorBlockProps) {
  const width = floorWidth(floor);
  const depth = floorDepth(floor.level);
  const baseY = floorY(floor.level);
  const bodyHeight = FLOOR_HEIGHT - SLAB_THICKNESS;
  const isPenthouse = floor.level === 5;
  const isGround = floor.level === 1;

  const frontZ = depth / 2;
  const glassZ = frontZ - 0.2;
  const glassWidth = BAY_WIDTH * 0.85;
  const glassHeight = FLOOR_HEIGHT * 0.7;
  const glassY = baseY + FLOOR_HEIGHT / 2;
  const bandY = baseY + SLAB_THICKNESS;

  const deckDepth = balconyDepth(floor.level);
  const deckWidth = BAY_WIDTH * 0.9;
  const deckY = baseY + SLAB_THICKNESS + 0.04;
  const deckZ = frontZ - 0.02 + deckDepth / 2;
  const deckTopY = baseY + SLAB_THICKNESS + 0.08;
  const railZ = deckZ + deckDepth / 2 - 0.0125;

  const bays = useMemo(() => apartmentLayout(floor), [floor]);
  const lobby = useMemo(
    () => (isGround ? lobbyBays(bays.length) : []),
    [isGround, bays.length]
  );

  const { materials, intensities } = useMemo(() => {
    const glass: THREE.MeshStandardMaterial[] = [];
    const strengths: number[] = [];

    bays.forEach((bay, index) => {
      const warm = bay.available && (index + floor.level) % 3 === 0;
      const emissive = isPenthouse
        ? GOLD
        : !bay.available
          ? DARK_WINDOW
          : warm
            ? WARM
            : COOL;
      const strength = isPenthouse ? 1.1 : !bay.available ? 0.04 : warm ? 0.9 : 0.25;

      glass.push(
        standard(GLASS, {
          roughness: 0.1,
          metalness: 0.5,
          emissive: new THREE.Color(emissive),
          emissiveIntensity: 0,
        })
      );
      strengths.push(strength);
    });

    const set: FloorMaterials = {
      body: standard(BODY, { roughness: 0.7, metalness: 0.05 }),
      slab: standard(SLAB, { roughness: 0.65, metalness: 0.1 }),
      balcony: standard(BALCONY, { roughness: 0.6, metalness: 0.05 }),
      rail: standard(METAL, { roughness: 0.3, metalness: 0.6 }),
      gold: standard(GOLD, {
        roughness: 0.35,
        metalness: 0.6,
        emissive: new THREE.Color(GOLD),
        emissiveIntensity: 0.2,
      }),
      plant: standard(PLANT, { roughness: 0.9, metalness: 0.05 }),
      glass,
      lobby: isGround
        ? standard(GLASS, {
            roughness: 0.12,
            metalness: 0.45,
            emissive: new THREE.Color(WARM),
            emissiveIntensity: 0,
          })
        : null,
    };

    return { materials: set, intensities: strengths };
  }, [bays, isGround, isPenthouse, floor.level]);

  const materialsRef = useRef<FloorMaterials | null>(null);

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      disposeSet(materials);
      materialsRef.current = null;
    };
  }, [materials]);

  // Outline of the floor volume. It is only visible on hover or selection.
  const outline = useMemo(() => {
    // A hair larger than the massing, so the line is not hidden inside it.
    const box = new THREE.BoxGeometry(width + 0.06, FLOOR_HEIGHT + 0.02, depth + 0.06);
    const geometry = new THREE.EdgesGeometry(box);
    box.dispose();

    return {
      geometry,
      material: new THREE.LineBasicMaterial({
        color: isPenthouse ? GOLD : ACCENT,
        transparent: true,
        opacity: 0,
      }),
    };
  }, [width, depth, isPenthouse]);

  const outlineRef = useRef<THREE.LineBasicMaterial | null>(null);

  useEffect(() => {
    outlineRef.current = outline.material;
    return () => {
      outline.geometry.dispose();
      outline.material.dispose();
      outlineRef.current = null;
    };
  }, [outline]);

  useFrame(() => {
    const p = progress.current ?? 0;
    const fade = smoothstep(0, FADE_END, p);
    const reveal = revealAmount(floor.level, p);
    const selected = getSelectedLevel();
    const hovered = getHoveredLevel();
    const isSelected = selected === floor.level;
    const isDimmed = selected !== null && !isSelected;
    const set = materialsRef.current;
    if (!set) return;

    set.body.opacity = fade;
    set.slab.opacity = fade;
    set.balcony.opacity = fade;
    // The railing panel is a dark glass sheet, so it does not block the bay.
    set.rail.opacity = fade * 0.6;
    set.gold.opacity = fade;
    set.plant.opacity = fade;

    // Selection multiplies the reveal, it never replaces it.
    const boost = isSelected ? 1.4 : isDimmed ? 0.35 : 1;

    set.glass.forEach((material, index) => {
      material.opacity = fade;
      material.emissiveIntensity = reveal * (intensities[index] ?? 0) * boost;
    });

    if (set.lobby) {
      set.lobby.opacity = fade;
      set.lobby.emissiveIntensity = reveal * 0.5;
    }

    const line = outlineRef.current;
    if (line) {
      line.opacity = fade * (isSelected ? 1 : hovered === floor.level ? 0.8 : 0);
    }
  });

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    hoverFloor(floor.level);
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    leaveFloor(floor.level);
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    toggleSelectedLevel(floor.level);
  };

  // One pier and one fin on every bay boundary.
  const boundaries = useMemo(
    () =>
      Array.from(
        { length: bays.length + 1 },
        (_, index) => -width / 2 + index * BAY_PITCH
      ),
    [bays.length, width]
  );

  const lobbyGlow = materials.lobby;
  const lobbySpan =
    lobby.length === 2
      ? {
          x: (bays[lobby[0]].x + bays[lobby[1]].x) / 2,
          width: 2 * BAY_PITCH - BAY_GAP + 0.2,
        }
      : null;

  return (
    <group name={`floor-${floor.level}`}>
      {/* Slab */}
      <mesh position={[0, baseY + SLAB_THICKNESS / 2, 0]}>
        <boxGeometry args={[width, SLAB_THICKNESS, depth]} />
        <primitive object={materials.slab} attach="material" />
      </mesh>

      {/* Solid core behind the facade, so the frame has a back */}
      <mesh
        position={[0, baseY + SLAB_THICKNESS + bodyHeight / 2, -RECESS / 2]}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <boxGeometry args={[width - 0.04, bodyHeight, depth - RECESS]} />
        <primitive object={materials.body} attach="material" />
      </mesh>

      {/* Floor outline, shown on hover and selection */}
      <lineSegments
        geometry={outline.geometry}
        material={outline.material}
        position={[0, baseY + FLOOR_HEIGHT / 2, 0]}
        renderOrder={2}
      />

      {/* Glass bays, set 0.2 behind the body face */}
      {bays.map((bay, index) =>
        lobby.includes(index) ? null : (
          <group key={bay.id} name={`bay-${bay.id}`}>
            <mesh
              position={[bay.x, glassY, glassZ]}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
              onClick={handleClick}
            >
              <boxGeometry args={[glassWidth, glassHeight, 0.06]} />
              <primitive object={materials.glass[index]} attach="material" />
            </mesh>

            {/* Mullions at the bay edges, flush with the recess */}
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[bay.x + side * (bay.width / 2), glassY, glassZ + 0.02]}
              >
                <boxGeometry args={[0.03, glassHeight, 0.05]} />
                <primitive object={materials.rail} attach="material" />
              </mesh>
            ))}

            {/* Balcony, aligned to the bay */}
            <mesh position={[bay.x, deckY, deckZ]}>
              <boxGeometry args={[deckWidth, 0.08, deckDepth]} />
              <primitive object={materials.balcony} attach="material" />
            </mesh>

            {/* Railing: one front bar and two corner posts */}
            <mesh position={[bay.x, deckTopY + 0.21, railZ]}>
              <boxGeometry args={[deckWidth, 0.42, 0.025]} />
              <primitive object={materials.rail} attach="material" />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh
                key={`post-${side}`}
                position={[bay.x + side * (deckWidth / 2 - 0.0125), deckTopY + 0.21, railZ]}
              >
                <boxGeometry args={[0.025, 0.42, 0.025]} />
                <primitive object={materials.rail} attach="material" />
              </mesh>
            ))}
          </group>
        )
      )}

      {/* Piers between the bays, full body depth */}
      {boundaries.map((x, index) => (
        <mesh
          key={`pier-${index}`}
          position={[x, baseY + SLAB_THICKNESS + bodyHeight / 2, -RECESS / 2]}
        >
          <boxGeometry args={[BAY_GAP, bodyHeight, RECESS]} />
          <primitive object={materials.body} attach="material" />
        </mesh>
      ))}

      {/* Sill and head bands that frame the glazing */}
      <mesh position={[0, bandY + 0.04, -RECESS / 2]}>
        <boxGeometry args={[width, 0.08, RECESS]} />
        <primitive object={materials.body} attach="material" />
      </mesh>
      <mesh position={[0, bandY + bodyHeight - 0.04, -RECESS / 2]}>
        <boxGeometry args={[width, 0.08, RECESS]} />
        <primitive object={materials.body} attach="material" />
      </mesh>

      {/* Fins on every bay boundary, protruding from the body face */}
      {boundaries.map((x, index) => (
        <mesh
          key={`fin-${index}`}
          position={[x, baseY + FLOOR_HEIGHT / 2, frontZ + 0.17]}
        >
          <boxGeometry args={[0.06, FLOOR_HEIGHT, 0.4]} />
          <primitive object={materials.slab} attach="material" />
        </mesh>
      ))}

      {/* Spandrel band at the top of the floor */}
      <mesh position={[0, baseY + FLOOR_HEIGHT - 0.025, frontZ + 0.03]}>
        <boxGeometry args={[width, 0.05, 0.06]} />
        <primitive object={materials.slab} attach="material" />
      </mesh>

      {/* Lobby: centered glass over the middle two bays, recessed 0.3 */}
      {lobbyGlow && lobbySpan ? (
        <mesh position={[lobbySpan.x, glassY, frontZ - RECESS + 0.05]}>
          <boxGeometry args={[lobbySpan.width, glassHeight + 0.14, 0.06]} />
          <primitive object={lobbyGlow} attach="material" />
        </mesh>
      ) : null}

      {/* Canopy above the lobby, at the floor spandrel height */}
      {lobbySpan ? (
        <mesh position={[lobbySpan.x, baseY + FLOOR_HEIGHT - 0.025, frontZ + 0.35]}>
          <boxGeometry args={[lobbySpan.width + 0.4, 0.08, 0.9]} />
          <primitive object={materials.balcony} attach="material" />
        </mesh>
      ) : null}

      {isPenthouse ? (
        <>
          {/* Parapet around the roof edge */}
          <mesh position={[0, baseY + FLOOR_HEIGHT + 0.1, depth / 2 - 0.04]}>
            <boxGeometry args={[width, 0.2, 0.08]} />
            <primitive object={materials.body} attach="material" />
          </mesh>
          <mesh position={[0, baseY + FLOOR_HEIGHT + 0.1, -depth / 2 + 0.04]}>
            <boxGeometry args={[width, 0.2, 0.08]} />
            <primitive object={materials.body} attach="material" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`parapet-${side}`}
              position={[side * (width / 2 - 0.04), baseY + FLOOR_HEIGHT + 0.1, 0]}
            >
              <boxGeometry args={[0.08, 0.2, depth]} />
              <primitive object={materials.body} attach="material" />
            </mesh>
          ))}

          {/* Crown, one bay narrower on each side and 0.9 shallower */}
          <mesh position={[0, baseY + FLOOR_HEIGHT + 0.25, 0]}>
            <boxGeometry args={[width - 2 * BAY_PITCH, 0.5, depth - 0.9]} />
            <primitive object={materials.balcony} attach="material" />
          </mesh>
          <mesh position={[0, baseY + FLOOR_HEIGHT + 0.52, 0]}>
            <boxGeometry args={[width - 2 * BAY_PITCH, 0.04, depth - 0.9]} />
            <primitive object={materials.gold} attach="material" />
          </mesh>

          {/* Rooftop terrace on the front strip: one planted bed and a pergola */}
          <mesh position={[0, baseY + FLOOR_HEIGHT + 0.1, depth / 2 - 0.22]}>
            <boxGeometry args={[1.2, 0.2, 0.28]} />
            <primitive object={materials.plant} attach="material" />
          </mesh>
          {[-0.85, 0.85].flatMap((x) =>
            [depth / 2 - 0.35, depth / 2 - 0.05].map((z) => (
              <mesh
                key={`pergola-post-${x}-${z}`}
                position={[x, baseY + FLOOR_HEIGHT + 0.45, z]}
              >
                <boxGeometry args={[0.05, 0.9, 0.05]} />
                <primitive object={materials.rail} attach="material" />
              </mesh>
            ))
          )}
          {[depth / 2 - 0.35, depth / 2 - 0.2, depth / 2 - 0.05].map((z) => (
            <mesh key={`pergola-beam-${z}`} position={[0, baseY + FLOOR_HEIGHT + 0.9, z]}>
              <boxGeometry args={[1.75, 0.04, 0.04]} />
              <primitive object={materials.rail} attach="material" />
            </mesh>
          ))}
        </>
      ) : null}
    </group>
  );
}

type GroundMaterials = {
  plinth: THREE.MeshStandardMaterial;
  plant: THREE.MeshStandardMaterial;
};

/** One low planted ring around the plinth edge, one box per 2 units. */
function plantingRing(plinthWidth: number, plinthDepth: number) {
  const halfW = plinthWidth / 2 + 0.55;
  const halfD = plinthDepth / 2 + 0.55;
  const boxes: { key: string; x: number; z: number; length: number; rotation: number }[] = [];

  const addEdge = (
    name: string,
    length: number,
    place: (t: number) => { x: number; z: number },
    rotation: number
  ) => {
    const count = Math.max(1, Math.round(length / 2));
    const step = length / count;

    for (let i = 0; i < count; i += 1) {
      const point = place((i + 0.5) * step - length / 2);
      boxes.push({
        key: `${name}-${i}`,
        x: point.x,
        z: point.z,
        length: step - 0.35,
        rotation,
      });
    }
  };

  addEdge("front", halfW * 2, (t) => ({ x: t, z: halfD }), 0);
  addEdge("back", halfW * 2, (t) => ({ x: t, z: -halfD }), 0);
  addEdge("left", halfD * 2, (t) => ({ x: -halfW, z: t }), Math.PI / 2);
  addEdge("right", halfD * 2, (t) => ({ x: halfW, z: t }), Math.PI / 2);

  return boxes;
}

export default function Building({ floors, progress }: BuildingProps) {
  const ordered = useMemo(
    () => [...floors].sort((a, b) => a.level - b.level),
    [floors]
  );

  const plinthWidth = Math.max(...floors.map(floorWidth)) + PLINTH_MARGIN * 2;
  const plinthDepth = BASE_DEPTH + PLINTH_MARGIN * 2;

  const planting = useMemo(
    () => plantingRing(plinthWidth, plinthDepth),
    [plinthWidth, plinthDepth]
  );

  const materials: GroundMaterials = useMemo(
    () => ({
      plinth: standard(SLAB, { roughness: 0.8, metalness: 0.05 }),
      plant: standard(PLANT, { roughness: 0.9, metalness: 0.05 }),
    }),
    []
  );

  const materialsRef = useRef<GroundMaterials | null>(null);

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.plinth.dispose();
      materials.plant.dispose();
      materialsRef.current = null;
    };
  }, [materials]);

  useFrame(() => {
    const set = materialsRef.current;
    if (!set) return;
    const fade = smoothstep(0, FADE_END, progress.current ?? 0);
    set.plinth.opacity = fade;
    set.plant.opacity = fade;
  });

  return (
    <group name="building">
      {/* Plinth, centered on x = 0 and z = 0 */}
      <mesh position={[0, PLINTH_HEIGHT / 2, 0]}>
        <boxGeometry args={[plinthWidth, PLINTH_HEIGHT, plinthDepth]} />
        <primitive object={materials.plinth} attach="material" />
      </mesh>

      {planting.map((box) => (
        <mesh
          key={box.key}
          position={[box.x, 0.175, box.z]}
          rotation={[0, box.rotation, 0]}
        >
          <boxGeometry args={[box.length, 0.35, 0.5]} />
          <primitive object={materials.plant} attach="material" />
        </mesh>
      ))}

      {ordered.map((floor) => (
        <FloorBlock key={floor.level} floor={floor} progress={progress} />
      ))}
    </group>
  );
}
