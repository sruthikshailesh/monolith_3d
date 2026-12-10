"use client";

import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

import type { Floor } from "@/lib/project";
import {
  BAY_GAP,
  BAY_PITCH,
  BAY_WIDTH,
  BODY_DEPTH,
  FLOOR_HEIGHT,
  PODIUM_HEIGHT,
  RECESS_DEPTH,
  SLAB_THICKNESS,
  apartmentLayout,
  floorDepth,
  floorWidth,
  floorY,
  podiumDepth,
  podiumWidth,
  revealAmount,
} from "./building-geometry";
import {
  getHoveredLevel,
  getSelectedLevel,
  setHoveredLevel,
  toggleSelectedLevel,
} from "./floor-selection";

const WALL = "#a39d95";
const SLAB = "#8e8880";
const SOFFIT = "#2b2b2e";
const WOOD = "#8c6239";
const GLASS = "#1c2630";
const RAILING = "#bfd6dc";
const PLANTER = "#2f4a36";
const PLANTING = "#3f6b4a";
const GOLD = "#d8b070";
const LOBBY_LIGHT = "#ffd9a0";
const WARM = "#ffcf8a";
const COOL = "#7fb4e0";
const DARK_WINDOW = "#14181e";

const ACCENT = "#5ec8ff";

type ProgressRef = RefObject<number>;

type BuildingProps = {
  floors: Floor[];
  progress: ProgressRef;
};

type FloorBlockProps = {
  floor: Floor;
  progress: ProgressRef;
};

type Palette = {
  wall: THREE.MeshStandardMaterial;
  slab: THREE.MeshStandardMaterial;
  soffit: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  railing: THREE.MeshStandardMaterial;
  planter: THREE.MeshStandardMaterial;
  planting: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  unitGlass: THREE.MeshStandardMaterial[];
  sideGlass: THREE.MeshStandardMaterial;
};

function surface(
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

function paletteMaterials(set: Palette): THREE.MeshStandardMaterial[] {
  return [
    set.wall,
    set.slab,
    set.soffit,
    set.wood,
    set.railing,
    set.planter,
    set.planting,
    set.gold,
    set.sideGlass,
    ...set.unitGlass,
  ];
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

function FloorBlock({ floor, progress }: FloorBlockProps) {
  const width = floorWidth(floor);
  const depth = floorDepth(floor.level);
  const baseY = floorY(floor.level);
  const bodyHeight = FLOOR_HEIGHT - SLAB_THICKNESS;
  const frontZ = depth / 2;
  const bodyFrontZ = frontZ - RECESS_DEPTH;
  const slabY = baseY + bodyHeight + SLAB_THICKNESS / 2;
  const bodyY = baseY + bodyHeight / 2;
  const isPenthouse = floor.level === 5;
  const bays = useMemo(() => apartmentLayout(floor), [floor]);

  const { palette, intensities, sideStrength } = useMemo(() => {
    const strengths: number[] = [];

    const unitGlass = bays.map((bay, index) => {
      const warm = bay.available && (index + floor.level) % 3 === 0;
      const color = isPenthouse
        ? GOLD
        : !bay.available
          ? DARK_WINDOW
          : warm
            ? WARM
            : COOL;
      const strength = isPenthouse ? 1.1 : !bay.available ? 0.03 : warm ? 0.9 : 0.25;
      strengths.push(strength);

      return surface(GLASS, {
        roughness: 0.08,
        metalness: 0.4,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0,
      });
    });

    // Side windows alternate warm and cool by floor, never all warm.
    const sideWarm = floor.level % 2 === 0;
    const strength = sideWarm ? 0.9 : 0.25;

    const set: Palette = {
      wall: surface(WALL, { roughness: 0.85, metalness: 0.02 }),
      slab: surface(SLAB, { roughness: 0.8, metalness: 0.02 }),
      soffit: surface(SOFFIT, { roughness: 0.9, metalness: 0.02 }),
      wood: surface(WOOD, { roughness: 0.7, metalness: 0.02 }),
      railing: surface(RAILING, { roughness: 0.1, metalness: 0.1 }),
      planter: surface(PLANTER, { roughness: 0.85, metalness: 0.02 }),
      planting: surface(PLANTING, { roughness: 0.9, metalness: 0.02 }),
      gold: surface(GOLD, {
        roughness: 0.35,
        metalness: 0.6,
        emissive: new THREE.Color(GOLD),
        emissiveIntensity: 0,
      }),
      unitGlass,
      sideGlass: surface(GLASS, {
        roughness: 0.08,
        metalness: 0.4,
        emissive: new THREE.Color(sideWarm ? WARM : COOL),
        emissiveIntensity: 0,
      }),
    };

    return { palette: set, intensities: strengths, sideStrength: strength };
  }, [bays, floor.level, isPenthouse]);

  const paletteRef = useRef<Palette | null>(null);

  useEffect(() => {
    paletteRef.current = palette;
    return () => {
      paletteMaterials(palette).forEach((material) => material.dispose());
      paletteRef.current = null;
    };
  }, [palette]);

  // Floor outline, shown on hover and selection.
  const outline = useMemo(() => {
    const box = new THREE.BoxGeometry(
      width + 0.8,
      FLOOR_HEIGHT + 0.02,
      depth + 0.6
    );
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
    const reveal = revealAmount(floor.level, p);
    const selected = getSelectedLevel();
    const hovered = getHoveredLevel();
    const isSelected = selected === floor.level;
    const isDimmed = selected !== null && !isSelected;
    const set = paletteRef.current;
    if (!set) return;

    set.wall.opacity = reveal;
    set.slab.opacity = reveal;
    set.soffit.opacity = reveal;
    set.wood.opacity = reveal;
    set.planter.opacity = reveal;
    set.planting.opacity = reveal;
    set.gold.opacity = reveal;
    set.gold.emissiveIntensity = reveal * 0.2;
    // The railing panel is tinted glass, so it stays mostly clear.
    set.railing.opacity = reveal * 0.22;

    // Selection multiplies the reveal, it never replaces it.
    const boost = isSelected ? 1.4 : isDimmed ? 0.35 : 1;

    set.unitGlass.forEach((material, index) => {
      material.opacity = reveal;
      material.emissiveIntensity = reveal * (intensities[index] ?? 0) * boost;
    });

    set.sideGlass.opacity = reveal;
    set.sideGlass.emissiveIntensity = reveal * sideStrength;

    const line = outlineRef.current;
    if (line) {
      line.opacity = reveal * (isSelected ? 1 : hovered === floor.level ? 0.8 : 0);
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

  const boundaries = useMemo(
    () =>
      Array.from(
        { length: bays.length + 1 },
        (_, index) => -width / 2 + 0.4 + index * BAY_PITCH
      ),
    [bays.length, width]
  );

  const screenWidth = BAY_WIDTH * 0.8;
  const slatStep = screenWidth / 7;
  const screenHeight = bodyHeight * 0.8;

  const roofY = baseY + FLOOR_HEIGHT;
  const roofHalfW = (width + 0.8) / 2;
  const roofHalfD = (depth + 0.6) / 2;
  const pergolaZ = [depth / 2 - 0.9, depth / 2 - 0.55, depth / 2 - 0.2];

  return (
    <group name={`floor-${floor.level}`}>
      {/* Cantilever slab at the top of the floor */}
      <mesh position={[0, slabY, 0]}>
        <boxGeometry args={[width + 0.8, SLAB_THICKNESS, depth + 0.6]} />
        <primitive object={palette.slab} attach="material" />
      </mesh>

      {/* Dark soffit under the cantilever */}
      <mesh position={[0, slabY - SLAB_THICKNESS / 2 - 0.02, 0]}>
        <boxGeometry args={[width + 0.7, 0.04, depth + 0.5]} />
        <primitive object={palette.soffit} attach="material" />
      </mesh>

      {/* Concrete body, set back by the recess depth */}
      <mesh
        position={[0, bodyY, -RECESS_DEPTH / 2]}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <boxGeometry args={[width, bodyHeight, depth - RECESS_DEPTH]} />
        <primitive object={palette.wall} attach="material" />
      </mesh>

      <lineSegments
        geometry={outline.geometry}
        material={outline.material}
        position={[0, baseY + FLOOR_HEIGHT / 2, 0]}
        renderOrder={2}
      />

      {bays.map((bay) => {
        const isScreenBay = bay.bayIndex % 2 === 0;

        return (
          <group key={bay.id} name={`bay-${bay.id}`}>
            {/* Dark back of the recess */}
            <mesh position={[bay.x, bodyY, bodyFrontZ + 0.02]}>
              <boxGeometry args={[BAY_WIDTH, bodyHeight - 0.1, 0.04]} />
              <primitive object={palette.soffit} attach="material" />
            </mesh>

            {/* Unit glass, behind the screen or the railing */}
            <mesh
              position={[bay.x, baseY + FLOOR_HEIGHT * 0.5, bodyFrontZ + 0.1]}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
              onClick={handleClick}
            >
              <boxGeometry
                args={[BAY_WIDTH * 0.85, FLOOR_HEIGHT * 0.65, 0.04]}
              />
              <primitive object={palette.unitGlass[bay.bayIndex]} attach="material" />
            </mesh>

            {isScreenBay ? (
              // Vertical wood slat screen
              Array.from({ length: 8 }, (_, slat) => (
                <mesh
                  key={`slat-${slat}`}
                  position={[
                    bay.x - screenWidth / 2 + slat * slatStep,
                    baseY + bodyHeight / 2,
                    frontZ - 0.12,
                  ]}
                >
                  <boxGeometry args={[0.05, screenHeight, 0.12]} />
                  <primitive object={palette.wood} attach="material" />
                </mesh>
              ))
            ) : (
              // Glass balcony: railing, planter and planting
              <>
                <mesh position={[bay.x, baseY + 0.25, frontZ - 0.08]}>
                  <boxGeometry args={[BAY_WIDTH * 0.9, 0.5, 0.03]} />
                  <primitive object={palette.railing} attach="material" />
                </mesh>

                <mesh position={[bay.x, baseY + 0.11, frontZ - 0.34]}>
                  <boxGeometry args={[BAY_WIDTH * 0.9, 0.22, 0.28]} />
                  <primitive object={palette.planter} attach="material" />
                </mesh>

                {[-0.26, 0, 0.26].map((offset) => (
                  <mesh
                    key={`plant-${offset}`}
                    position={[bay.x + offset, baseY + 0.28, frontZ - 0.34]}
                  >
                    <boxGeometry args={[0.22, 0.12, 0.22]} />
                    <primitive object={palette.planting} attach="material" />
                  </mesh>
                ))}

                {isPenthouse ? (
                  <mesh position={[bay.x, baseY + 0.51, frontZ - 0.08]}>
                    <boxGeometry args={[BAY_WIDTH * 0.9, 0.03, 0.03]} />
                    <primitive object={palette.gold} attach="material" />
                  </mesh>
                ) : null}
              </>
            )}
          </group>
        );
      })}

      {/* Concrete columns between the recessed bays */}
      {boundaries.map((x, index) => (
        <mesh
          key={`column-${index}`}
          position={[x, bodyY, frontZ - RECESS_DEPTH / 2]}
        >
          <boxGeometry args={[BAY_GAP, bodyHeight, RECESS_DEPTH]} />
          <primitive object={palette.wall} attach="material" />
        </mesh>
      ))}

      {/* Vertical window openings on both side walls */}
      {[-1, 1].map((side) => (
        <mesh
          key={`side-window-${side}`}
          position={[side * (width / 2 - 0.01), baseY + FLOOR_HEIGHT * 0.5, 0]}
          rotation={[0, (side * Math.PI) / 2, 0]}
        >
          <boxGeometry args={[0.5, 0.9, 0.06]} />
          <primitive object={palette.sideGlass} attach="material" />
        </mesh>
      ))}

      {isPenthouse ? (
        <>
          {/* Parapet around the roof edge */}
          <mesh position={[0, roofY + 0.125, roofHalfD - 0.05]}>
            <boxGeometry args={[width + 0.8, 0.25, 0.1]} />
            <primitive object={palette.wall} attach="material" />
          </mesh>
          <mesh position={[0, roofY + 0.125, -roofHalfD + 0.05]}>
            <boxGeometry args={[width + 0.8, 0.25, 0.1]} />
            <primitive object={palette.wall} attach="material" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`parapet-${side}`}
              position={[side * (roofHalfW - 0.05), roofY + 0.125, 0]}
            >
              <boxGeometry args={[0.1, 0.25, depth + 0.6]} />
              <primitive object={palette.wall} attach="material" />
            </mesh>
          ))}

          {/* Rooftop planter at the roof edge */}
          <mesh position={[-1.2, roofY + 0.2, roofHalfD - 0.6]}>
            <boxGeometry args={[1.6, 0.4, 1.0]} />
            <primitive object={palette.planter} attach="material" />
          </mesh>
          <mesh position={[-1.2, roofY + 0.46, roofHalfD - 0.6]}>
            <boxGeometry args={[1.4, 0.12, 0.8]} />
            <primitive object={palette.planting} attach="material" />
          </mesh>

          {/* Small pergola: 4 posts and 3 beams */}
          {[-0.4, 1.4].flatMap((x) =>
            [depth / 2 - 0.9, depth / 2 - 0.2].map((z) => (
              <mesh key={`post-${x}-${z}`} position={[x, roofY + 0.45, z]}>
                <boxGeometry args={[0.05, 0.9, 0.05]} />
                <primitive object={palette.soffit} attach="material" />
              </mesh>
            ))
          )}
          {pergolaZ.map((z) => (
            <mesh key={`beam-${z}`} position={[0.5, roofY + 0.9, z]}>
              <boxGeometry args={[1.9, 0.04, 0.04]} />
              <primitive object={palette.soffit} attach="material" />
            </mesh>
          ))}
        </>
      ) : null}
    </group>
  );
}

type PodiumPalette = {
  wall: THREE.MeshStandardMaterial;
  slab: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  planter: THREE.MeshStandardMaterial;
  planting: THREE.MeshStandardMaterial;
  lobby: THREE.MeshStandardMaterial;
};

type PodiumProps = {
  floors: Floor[];
  progress: ProgressRef;
};

function Podium({ floors, progress }: PodiumProps) {
  const width = podiumWidth(floors);
  const depth = podiumDepth();
  const halfW = width / 2;
  const halfD = depth / 2;

  const lobby = useMemo(() => {
    const bays = apartmentLayout(floors[0]);
    if (bays.length < 2) return { x: 0, width: Math.min(1.9, width - 1) };
    const start = Math.floor((bays.length - 2) / 2);
    const left = bays[start];
    const right = bays[start + 1];
    return {
      x: (left.x + right.x) / 2,
      width: right.x - left.x + BAY_WIDTH,
    };
  }, [floors, width]);

  const palette: PodiumPalette = useMemo(
    () => ({
      wall: surface(WALL, { roughness: 0.85, metalness: 0.02 }),
      slab: surface(SLAB, { roughness: 0.8, metalness: 0.02 }),
      wood: surface(WOOD, { roughness: 0.7, metalness: 0.02 }),
      planter: surface(PLANTER, { roughness: 0.85, metalness: 0.02 }),
      planting: surface(PLANTING, { roughness: 0.9, metalness: 0.02 }),
      lobby: surface(GLASS, {
        roughness: 0.08,
        metalness: 0.4,
        emissive: new THREE.Color(LOBBY_LIGHT),
        emissiveIntensity: 0,
      }),
    }),
    []
  );

  const paletteRef = useRef<PodiumPalette | null>(null);

  useEffect(() => {
    paletteRef.current = palette;
    return () => {
      Object.values(palette).forEach((material) => material.dispose());
      paletteRef.current = null;
    };
  }, [palette]);

  useFrame(() => {
    const reveal = revealAmount(1, progress.current ?? 0);
    const set = paletteRef.current;
    if (!set) return;

    set.wall.opacity = reveal;
    set.slab.opacity = reveal;
    set.wood.opacity = reveal;
    set.planter.opacity = reveal;
    set.planting.opacity = reveal;
    set.lobby.opacity = reveal;
    set.lobby.emissiveIntensity = reveal * 0.6;
  });

  // Planters along the podium front and sides, one every 1.2 units.
  const planters = useMemo(() => {
    const items: { key: string; x: number; z: number; rotation: number }[] = [];
    const frontCount = Math.max(2, Math.round(width / 1.2));

    for (let i = 0; i < frontCount; i += 1) {
      items.push({
        key: `front-${i}`,
        x: -halfW + (i + 0.5) * (width / frontCount),
        z: halfD + 0.35,
        rotation: 0,
      });
    }

    const sideCount = Math.max(2, Math.round(depth / 1.2));
    for (const side of [-1, 1]) {
      for (let i = 0; i < sideCount; i += 1) {
        items.push({
          key: `side-${side}-${i}`,
          x: side * (halfW + 0.35),
          z: -halfD + (i + 0.5) * (depth / sideCount),
          rotation: Math.PI / 2,
        });
      }
    }

    return items;
  }, [width, depth, halfW, halfD]);

  const gateSlatStep = 1.6 / 10;
  const gateLeft = 1.5 - 0.8;
  const lobbyLeft = lobby.x - lobby.width / 2;
  const lobbyRight = lobby.x + lobby.width / 2;

  return (
    <group name="podium">
      {/* Podium, open in the middle so the lobby sits in a real recess */}
      <mesh position={[(-halfW + lobbyLeft) / 2, PODIUM_HEIGHT / 2, 0]}>
        <boxGeometry args={[lobbyLeft + halfW, PODIUM_HEIGHT, depth]} />
        <primitive object={palette.wall} attach="material" />
      </mesh>
      <mesh position={[(halfW + lobbyRight) / 2, PODIUM_HEIGHT / 2, 0]}>
        <boxGeometry args={[halfW - lobbyRight, PODIUM_HEIGHT, depth]} />
        <primitive object={palette.wall} attach="material" />
      </mesh>
      <mesh position={[lobby.x, 1.1, 0]}>
        <boxGeometry args={[lobby.width, 0.2, depth]} />
        <primitive object={palette.wall} attach="material" />
      </mesh>

      {/* Recessed lobby glazing with warm light */}
      <mesh position={[lobby.x, 0.5, halfD - 0.4]}>
        <boxGeometry args={[lobby.width, 0.9, 0.06]} />
        <primitive object={palette.lobby} attach="material" />
      </mesh>

      {/* Dark ceiling over the lobby recess */}
      <mesh position={[lobby.x, 0.98, halfD - 0.2]}>
        <boxGeometry args={[lobby.width, 0.04, 0.4]} />
        <primitive object={palette.planter} attach="material" />
      </mesh>

      {/* Canopy above the lobby */}
      <mesh position={[lobby.x, PODIUM_HEIGHT - 0.05, halfD + 0.4]}>
        <boxGeometry args={[2.2, 0.1, 1.2]} />
        <primitive object={palette.slab} attach="material" />
      </mesh>

      {/* Wood slat gate beside the lobby */}
      {Array.from({ length: 10 }, (_, slat) => (
        <mesh
          key={`gate-${slat}`}
          position={[gateLeft + slat * gateSlatStep, 0.5, halfD + 0.02]}
        >
          <boxGeometry args={[0.09, 1.0, 0.06]} />
          <primitive object={palette.wood} attach="material" />
        </mesh>
      ))}

      {planters.map((planter) => (
        <group
          key={planter.key}
          position={[planter.x, 0, planter.z]}
          rotation={[0, planter.rotation, 0]}
        >
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[1.0, 0.4, 0.5]} />
            <primitive object={palette.planter} attach="material" />
          </mesh>
          {[-0.24, 0.24].map((offset) => (
            <mesh key={offset} position={[offset, 0.46, 0]}>
              <boxGeometry args={[0.34, 0.12, 0.34]} />
              <primitive object={palette.planting} attach="material" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

type BuildingDetailsProps = {
  progress: ProgressRef;
  finX: number;
  finHeight: number;
};

function WoodFin({ progress, finX, finHeight }: BuildingDetailsProps) {
  const materials = useMemo(
    () => ({
      wood: surface(WOOD, { roughness: 0.7, metalness: 0.02 }),
      slat: surface(SOFFIT, { roughness: 0.9, metalness: 0.02 }),
    }),
    []
  );

  const materialsRef = useRef<typeof materials | null>(null);

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.wood.dispose();
      materials.slat.dispose();
      materialsRef.current = null;
    };
  }, [materials]);

  useFrame(() => {
    // The fin stands the full height, so it arrives with the top floor.
    const reveal = revealAmount(5, progress.current ?? 0);
    const set = materialsRef.current;
    if (!set) return;
    set.wood.opacity = reveal;
    set.slat.opacity = reveal;
  });

  const z = BODY_DEPTH / 2 - 0.125;

  return (
    <group name="wood-fin">
      <mesh position={[finX, PODIUM_HEIGHT + finHeight / 2, z]}>
        <boxGeometry args={[0.7, finHeight, 0.25]} />
        <primitive object={materials.wood} attach="material" />
      </mesh>
      {Array.from({ length: 6 }, (_, slat) => (
        <mesh
          key={`fin-slat-${slat}`}
          position={[finX - 0.28 + slat * (0.56 / 5), PODIUM_HEIGHT + finHeight / 2, z + 0.13]}
        >
          <boxGeometry args={[0.03, finHeight, 0.03]} />
          <primitive object={materials.slat} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

export default function Building({ floors, progress }: BuildingProps) {
  const ordered = useMemo(
    () => [...floors].sort((a, b) => a.level - b.level),
    [floors]
  );

  const maxWidth = Math.max(...floors.map(floorWidth));
  const finHeight = ordered.length * FLOOR_HEIGHT;

  return (
    <group name="building">
      <Podium floors={ordered} progress={progress} />

      {ordered.map((floor) => (
        <FloorBlock key={floor.level} floor={floor} progress={progress} />
      ))}

      <WoodFin
        progress={progress}
        finX={maxWidth / 2 + 0.3}
        finHeight={finHeight}
      />
    </group>
  );
}
