"use client";

import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

import type { Floor } from "@/lib/project";
import {
  BALCONY_DEPTH,
  BAY_GAP,
  BAY_PITCH,
  BAY_WIDTH,
  FLOOR_HEIGHT,
  PODIUM_HEIGHT,
  RECESS_DEPTH,
  SLAB_SIDE_OVERHANG,
  SLAB_THICKNESS,
  apartmentLayout,
  floorDepth,
  floorWidth,
  floorY,
  podiumDepth,
  podiumWidth,
  revealAmount,
  smoothstep,
} from "./building-geometry";
import {
  getHoveredLevel,
  getSelectedLevel,
  setHoveredLevel,
  toggleSelectedLevel,
} from "./floor-selection";
import {
  getForwardElapsed,
  isTransitionReducedMotion,
  startPlanTransition,
} from "./PlanTransition";

const WALL = "#a39d95";
const SLAB = "#c0b9ae";
const SOFFIT = "#2b2b2e";
const WOOD = "#6b4a2e";
const GLASS = "#26323d";
const SKY_GLINT = "#a9c6de";
const RAIL_GLASS = "#cfdfe6";
const RAIL_METAL = "#9aa3a8";
const PLANTER = "#26382b";
const PLANTING = "#3f6b4a";
const GOLD = "#d8b070";
const LOBBY_LIGHT = "#ffd9a0";
const WARM = "#ffcf8a";
const COOL = "#7fb4e0";
const DARK_WINDOW = "#14181e";

const ACCENT = "#5ec8ff";

/** Vertical gap between wood slats on a screen bay. */
const SLAT_APART = 0.12;
const SLAT_COUNT = 8;
const SLAT_WIDTH = 0.05;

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
  railMetal: THREE.MeshStandardMaterial;
  glint: THREE.MeshStandardMaterial;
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
    set.railMetal,
    set.glint,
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

  // The balcony floor is the slab of the floor below, which reaches out
  // BALCONY_DEPTH in front of this floor's front face.
  const railZ = frontZ + BALCONY_DEPTH - 0.09;
  const planterZ = frontZ + BALCONY_DEPTH - 0.32;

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
      const strength = isPenthouse
        ? 1.1
        : !bay.available
          ? 0.03
          : warm
            ? 0.9
            : 0.25;
      strengths.push(strength);

      return surface(GLASS, {
        roughness: 0.1,
        metalness: 0.5,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0,
      });
    });

    // Side windows alternate warm and cool by floor, never all warm.
    const sideWarm = floor.level % 2 === 0;
    const strength = sideWarm ? 0.9 : 0.25;

    const set: Palette = {
      wall: surface(WALL, { roughness: 0.85, metalness: 0.02 }),
      slab: surface(SLAB, { roughness: 0.82, metalness: 0.02 }),
      soffit: surface(SOFFIT, { roughness: 0.9, metalness: 0.02 }),
      wood: surface(WOOD, { roughness: 0.72, metalness: 0.02 }),
      railing: surface(RAIL_GLASS, {
        roughness: 0.1,
        metalness: 0.5,
        emissive: new THREE.Color(COOL),
        emissiveIntensity: 0,
      }),
      railMetal: surface(RAIL_METAL, { roughness: 0.4, metalness: 0.6 }),
      glint: surface(SKY_GLINT, {
        roughness: 0.1,
        metalness: 0.4,
        emissive: new THREE.Color(SKY_GLINT),
        emissiveIntensity: 0,
      }),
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
        roughness: 0.1,
        metalness: 0.5,
        emissive: new THREE.Color(sideWarm ? WARM : COOL),
        emissiveIntensity: 0,
      }),
    };

    return { palette: set, intensities: strengths, sideStrength: strength };
  }, [bays, floor.level, isPenthouse]);

  const paletteRef = useRef<Palette | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);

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
      width + SLAB_SIDE_OVERHANG * 2,
      FLOOR_HEIGHT + 0.02,
      depth + BALCONY_DEPTH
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

    const fe = getForwardElapsed();
    const reducedMotion = isTransitionReducedMotion();

    // Transform the floor group for the plan transition.
    const group = groupRef.current;
    if (group) {
      if (reducedMotion) {
        group.position.z = 0;
        group.position.y = 0;
        group.rotation.x = 0;
      } else if (floor.level === 2) {
        const liftP = smoothstep(0.4, 1.8, fe);
        group.position.y = 2 * liftP;
        group.rotation.x = -Math.PI / 2 * liftP;
        group.position.z = 0;
      } else {
        const slideP = smoothstep(0, 0.8, fe);
        group.position.z = 1.5 * slideP;
        group.position.y = 0;
        group.rotation.x = 0;
      }
    }

    // Opacity factor driven by the transition.
    const factor =
      floor.level === 2
        ? 1 - smoothstep(1.6, 2.4, fe)
        : 1 - 0.92 * smoothstep(0, 0.8, fe);

    set.wall.opacity = reveal * factor;
    set.slab.opacity = reveal * factor;
    set.soffit.opacity = reveal * factor;
    set.wood.opacity = reveal * factor;
    set.railMetal.opacity = reveal * factor;
    set.planter.opacity = reveal * factor;
    set.planting.opacity = reveal * factor;
    set.gold.opacity = reveal * factor;
    set.gold.emissiveIntensity = reveal * 0.2 * factor;
    // The railing panel is tinted glass, so it stays mostly clear.
    set.railing.opacity = reveal * 0.34 * factor;
    set.railing.emissiveIntensity = reveal * 0.3 * factor;
    set.glint.opacity = reveal * 0.1 * factor;

    // Selection multiplies the reveal, it never replaces it.
    const boost = isSelected ? 1.4 : isDimmed ? 0.35 : 1;

    set.unitGlass.forEach((material, index) => {
      material.opacity = reveal * factor;
      material.emissiveIntensity = reveal * (intensities[index] ?? 0) * boost * factor;
    });

    set.sideGlass.opacity = reveal * factor;
    set.sideGlass.emissiveIntensity = reveal * sideStrength * factor;

    const line = outlineRef.current;
    if (line) {
      line.opacity =
        reveal * factor * (isSelected ? 1 : hovered === floor.level ? 0.8 : 0);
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
    if (floor.level === 2) startPlanTransition();
  };

  const boundaries = useMemo(
    () =>
      Array.from(
        { length: bays.length + 1 },
        (_, index) => -width / 2 + 0.4 + index * BAY_PITCH
      ),
    [bays.length, width]
  );

  const screenHeight = bodyHeight * 0.8;
  const screenWidth = (SLAT_COUNT - 1) * SLAT_APART + SLAT_WIDTH;
  const windowWidth = BAY_WIDTH * 0.82;
  const windowHeight = FLOOR_HEIGHT * 0.72;
  const windowY = baseY + bodyHeight * 0.52;

  const roofY = baseY + FLOOR_HEIGHT;
  const roofW = width + SLAB_SIDE_OVERHANG * 2;
  const roofD = depth + BALCONY_DEPTH;
  const roofZ = BALCONY_DEPTH / 2;
  const roofHalfW = roofW / 2;
  const roofFrontZ = roofZ + roofD / 2;
  const roofBackZ = roofZ - roofD / 2;

  return (
    <group ref={groupRef} name={`floor-${floor.level}`}>
      {/* Cantilever slab: it reaches out in front, over the balcony below */}
      <mesh position={[0, slabY, BALCONY_DEPTH / 2]}>
        <boxGeometry args={[roofW, SLAB_THICKNESS, roofD]} />
        <primitive object={palette.slab} attach="material" />
      </mesh>

      {/* Dark soffit on the underside of the cantilever */}
      <mesh position={[0, slabY - SLAB_THICKNESS / 2 - 0.025, BALCONY_DEPTH / 2]}>
        <boxGeometry args={[roofW - 0.04, 0.05, roofD - 0.04]} />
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
        position={[0, baseY + FLOOR_HEIGHT / 2, BALCONY_DEPTH / 2]}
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

            {/* Unit glass, at the back of the recess */}
            <mesh
              position={[bay.x, windowY, bodyFrontZ + 0.12]}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
              onClick={handleClick}
            >
              <boxGeometry args={[windowWidth, windowHeight, 0.04]} />
              <primitive
                object={palette.unitGlass[bay.bayIndex]}
                attach="material"
              />
            </mesh>

            {/* A faint sky reflection across the top of the glass */}
            <mesh position={[bay.x, windowY + windowHeight * 0.22, bodyFrontZ + 0.16]}>
              <planeGeometry args={[windowWidth * 0.82, windowHeight * 0.4]} />
              <primitive object={palette.glint} attach="material" />
            </mesh>

            {isScreenBay ? (
              // Vertical wood slat screen, 8 thin slats on one pitch
              Array.from({ length: SLAT_COUNT }, (_, slat) => (
                <mesh
                  key={`slat-${slat}`}
                  position={[
                    bay.x - screenWidth / 2 + SLAT_WIDTH / 2 + slat * SLAT_APART,
                    baseY + bodyHeight / 2,
                    frontZ - 0.3,
                  ]}
                >
                  <boxGeometry args={[SLAT_WIDTH, screenHeight, 0.08]} />
                  <primitive object={palette.wood} attach="material" />
                </mesh>
              ))
            ) : (
              // Balcony: clear glass rail on the slab edge, planter inside it
              <>
                <mesh position={[bay.x, baseY + 0.33, railZ]}>
                  <boxGeometry args={[BAY_WIDTH * 0.92, 0.62, 0.03]} />
                  <primitive object={palette.railing} attach="material" />
                </mesh>

                {/* Shoe rail at the slab, handrail and two posts */}
                <mesh position={[bay.x, baseY + 0.03, railZ]}>
                  <boxGeometry args={[BAY_WIDTH * 0.94, 0.06, 0.06]} />
                  <primitive object={palette.railMetal} attach="material" />
                </mesh>
                <mesh position={[bay.x, baseY + 0.64, railZ]}>
                  <boxGeometry args={[BAY_WIDTH * 0.94, 0.035, 0.05]} />
                  <primitive object={palette.railMetal} attach="material" />
                </mesh>
                {[-1, 1].map((side) => (
                  <mesh
                    key={`rail-post-${side}`}
                    position={[
                      bay.x + side * (BAY_WIDTH * 0.46 - 0.015),
                      baseY + 0.33,
                      railZ,
                    ]}
                  >
                    <boxGeometry args={[0.03, 0.62, 0.05]} />
                    <primitive object={palette.railMetal} attach="material" />
                  </mesh>
                ))}

                <mesh position={[bay.x, baseY + 0.12, planterZ]}>
                  <boxGeometry args={[BAY_WIDTH * 0.86, 0.24, 0.26]} />
                  <primitive object={palette.planter} attach="material" />
                </mesh>

                {[-0.24, 0, 0.24].map((offset) => (
                  <mesh
                    key={`plant-${offset}`}
                    position={[bay.x + offset, baseY + 0.29, planterZ]}
                  >
                    <boxGeometry args={[0.19, 0.1, 0.18]} />
                    <primitive object={palette.planting} attach="material" />
                  </mesh>
                ))}

                {isPenthouse ? (
                  <mesh position={[bay.x, baseY + 0.67, railZ]}>
                    <boxGeometry args={[BAY_WIDTH * 0.94, 0.03, 0.03]} />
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

      {/* One window opening on each side wall */}
      {[-1, 1].map((side) => (
        <group key={`side-window-${side}`}>
          <mesh
            position={[side * (width / 2 + 0.002), windowY, 0.2]}
            rotation={[0, (side * Math.PI) / 2, 0]}
          >
            <boxGeometry args={[0.78, 0.98, 0.02]} />
            <primitive object={palette.soffit} attach="material" />
          </mesh>
          <mesh
            position={[side * (width / 2 + 0.009), windowY, 0.2]}
            rotation={[0, (side * Math.PI) / 2, 0]}
          >
            <boxGeometry args={[0.6, 0.84, 0.02]} />
            <primitive object={palette.sideGlass} attach="material" />
          </mesh>
        </group>
      ))}

      {isPenthouse ? (
        <>
          {/* Parapet around the roof edge */}
          <mesh position={[0, roofY + 0.125, roofFrontZ - 0.05]}>
            <boxGeometry args={[roofW, 0.25, 0.1]} />
            <primitive object={palette.wall} attach="material" />
          </mesh>
          <mesh position={[0, roofY + 0.125, roofBackZ + 0.05]}>
            <boxGeometry args={[roofW, 0.25, 0.1]} />
            <primitive object={palette.wall} attach="material" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`parapet-${side}`}
              position={[side * (roofHalfW - 0.05), roofY + 0.125, roofZ]}
            >
              <boxGeometry args={[0.1, 0.25, roofD]} />
              <primitive object={palette.wall} attach="material" />
            </mesh>
          ))}

          {/* Rooftop planter at the roof edge */}
          <mesh position={[-1.2, roofY + 0.2, roofFrontZ - 0.7]}>
            <boxGeometry args={[1.6, 0.4, 1.0]} />
            <primitive object={palette.planter} attach="material" />
          </mesh>
          <mesh position={[-1.2, roofY + 0.46, roofFrontZ - 0.7]}>
            <boxGeometry args={[1.4, 0.12, 0.8]} />
            <primitive object={palette.planting} attach="material" />
          </mesh>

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
  dark: THREE.MeshStandardMaterial;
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
      slab: surface(SLAB, { roughness: 0.82, metalness: 0.02 }),
      wood: surface(WOOD, { roughness: 0.72, metalness: 0.02 }),
      planter: surface(PLANTER, { roughness: 0.85, metalness: 0.02 }),
      planting: surface(PLANTING, { roughness: 0.9, metalness: 0.02 }),
      dark: surface(SOFFIT, { roughness: 0.9, metalness: 0.02 }),
      lobby: surface(GLASS, {
        roughness: 0.1,
        metalness: 0.5,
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
    set.dark.opacity = reveal;
    set.lobby.opacity = reveal;
    set.lobby.emissiveIntensity = reveal * 0.5;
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

      {/* Recessed dark lobby glazing, with warm light */}
      <mesh position={[lobby.x, 0.5, halfD - 0.8]}>
        <boxGeometry args={[lobby.width, 0.9, 0.06]} />
        <primitive object={palette.lobby} attach="material" />
      </mesh>

      {/* Dark ceiling over the lobby recess */}
      <mesh position={[lobby.x, 0.98, halfD - 0.4]}>
        <boxGeometry args={[lobby.width, 0.04, 0.8]} />
        <primitive object={palette.dark} attach="material" />
      </mesh>

      {/* Canopy above the lobby */}
      <mesh position={[lobby.x, PODIUM_HEIGHT - 0.05, halfD + 0.35]}>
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

type WoodFinProps = {
  progress: ProgressRef;
  floors: Floor[];
  finX: number;
};

/**
 * One wood fin from podium to crown on the right of the front face. It steps
 * back with each floor, so it stays flush with the stepped facade.
 */
function WoodFin({ progress, floors, finX }: WoodFinProps) {
  const materials = useMemo(
    () => ({
      wood: surface(WOOD, { roughness: 0.72, metalness: 0.02 }),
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

  return (
    <group name="wood-fin">
      {floors.map((floor) => {
        const z = floorDepth(floor.level) / 2 - 0.125;
        const y = floorY(floor.level) + FLOOR_HEIGHT / 2;

        return (
          <group key={`fin-${floor.level}`}>
            <mesh position={[finX, y, z]}>
              <boxGeometry args={[0.5, FLOOR_HEIGHT, 0.25]} />
              <primitive object={materials.wood} attach="material" />
            </mesh>
            {Array.from({ length: 6 }, (_, slat) => (
              <mesh
                key={`fin-slat-${slat}`}
                position={[finX - 0.2 + slat * 0.08, y, z + 0.135]}
              >
                <boxGeometry args={[0.025, FLOOR_HEIGHT, 0.03]} />
                <primitive object={materials.slat} attach="material" />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export default function Building({ floors, progress }: BuildingProps) {
  const ordered = useMemo(
    () => [...floors].sort((a, b) => a.level - b.level),
    [floors]
  );

  const maxWidth = Math.max(...floors.map(floorWidth));

  return (
    <group name="building">
      <Podium floors={ordered} progress={progress} />

      {ordered.map((floor) => (
        <FloorBlock key={floor.level} floor={floor} progress={progress} />
      ))}

      <WoodFin
        progress={progress}
        floors={ordered}
        finX={maxWidth / 2 + 0.26}
      />
    </group>
  );
}
