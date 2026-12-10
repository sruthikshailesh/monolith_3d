"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

export type RoomType = "living" | "bedroom";

/** Room shell, in metres. The camera sits inside at eye height 1.5. */
const ROOM = { width: 4.4, height: 3, depth: 4.8 };
const WALL_T = 0.1;
const WINDOW = { left: -0.95, right: 0.95, bottom: 0.95, top: 2.35 };

type Vec3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* Textures, drawn on a canvas at runtime. No image files.            */
/* ------------------------------------------------------------------ */

function mixHex(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(
      ((pa >> shift) & 255) + ((((pb >> shift) & 255) - ((pa >> shift) & 255)) * t)
    );
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function makeCanvas(size: number) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx, size };
}

function toTexture(canvas: HTMLCanvasElement, repeat: [number, number]) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Light wood floor with plank lines and slight colour variation. */
function floorTexture() {
  const made = makeCanvas(512);
  if (!made) return null;
  const { ctx, size } = made;
  const rand = seeded(11);
  const planks = 8;
  const rowH = size / planks;

  for (let i = 0; i < planks; i += 1) {
    const shade = mixHex("#8c6a48", "#6b4f35", rand() * 0.85);
    ctx.fillStyle = shade;
    ctx.fillRect(0, i * rowH, size, rowH);

    // Grain.
    for (let g = 0; g < 14; g += 1) {
      ctx.strokeStyle = `rgba(40, 26, 14, ${0.03 + rand() * 0.05})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const y = i * rowH + rand() * rowH;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * 4, size * 0.7, y + (rand() - 0.5) * 4, size, y);
      ctx.stroke();
    }

    // Plank seam and a staggered end joint.
    ctx.fillStyle = "rgba(30, 18, 10, 0.35)";
    ctx.fillRect(0, i * rowH, size, 1.5);
    const joint = rand() * size;
    ctx.fillRect(joint, i * rowH, 1.5, rowH);
  }

  return toTexture(made.canvas, [2, 2.5]);
}

/** Soft plaster wall. */
function plasterTexture() {
  const made = makeCanvas(512);
  if (!made) return null;
  const { ctx, size } = made;
  const rand = seeded(29);

  ctx.fillStyle = "#d8d2c8";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 9000; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark
      ? `rgba(120, 112, 100, ${0.04 + rand() * 0.05})`
      : `rgba(255, 252, 244, ${0.04 + rand() * 0.06})`;
    ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }

  return toTexture(made.canvas, [1.5, 1]);
}

/** Woven fabric, in the given colour. */
function fabricTexture(color: string) {
  const made = makeCanvas(256);
  if (!made) return null;
  const { ctx, size } = made;
  const rand = seeded(53);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
    ctx.fillRect(0, i, size, 1);
    ctx.fillRect(i, 0, 1, size);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(0, i + 2, size, 1);
    ctx.fillRect(i + 2, 0, 1, size);
  }

  for (let i = 0; i < 2500; i += 1) {
    ctx.fillStyle = `rgba(0, 0, 0, ${rand() * 0.05})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }

  return toTexture(made.canvas, [4, 4]);
}

/** Rug with a simple border. */
function rugTexture() {
  const made = makeCanvas(256);
  if (!made) return null;
  const { ctx, size } = made;
  const rand = seeded(71);

  ctx.fillStyle = "#6f6154";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#94836f";
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = "rgba(30, 24, 18, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, size - 52, size - 52);

  for (let i = 0; i < 3000; i += 1) {
    ctx.fillStyle = `rgba(0, 0, 0, ${rand() * 0.07})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }

  return toTexture(made.canvas, [1, 1]);
}

/** Soft blue-grey sky, seen through the window. */
function skyTexture() {
  const made = makeCanvas(256);
  if (!made) return null;
  const { ctx, size } = made;
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, "#8fa9bd");
  gradient.addColorStop(0.62, "#c3d2dc");
  gradient.addColorStop(0.78, "#dbe3e7");
  gradient.addColorStop(1, "#a8b2b7");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(made.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Materials                                                          */
/* ------------------------------------------------------------------ */

type Skin = {
  floor: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  sofa: THREE.MeshStandardMaterial;
  cushion: THREE.MeshStandardMaterial;
  bed: THREE.MeshStandardMaterial;
  pillow: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  shade: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  sky: THREE.MeshBasicMaterial;
  art: THREE.MeshStandardMaterial;
  plant: THREE.MeshStandardMaterial;
  pot: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
};

function createSkin(): Skin {
  const floorMap = floorTexture();
  const wallMap = plasterTexture();
  const sofaMap = fabricTexture("#7d7768");
  const cushionMap = fabricTexture("#9a8f7c");
  const bedMap = fabricTexture("#cbc4b8");
  const pillowMap = fabricTexture("#e2ddd3");
  const rugMap = rugTexture();
  const skyMap = skyTexture();

  return {
    floor: new THREE.MeshStandardMaterial({
      map: floorMap,
      roughness: 0.55,
      metalness: 0.04,
    }),
    wall: new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95 }),
    ceiling: new THREE.MeshStandardMaterial({
      color: "#e6e0d6",
      roughness: 1,
    }),
    sofa: new THREE.MeshStandardMaterial({ map: sofaMap, roughness: 0.9 }),
    cushion: new THREE.MeshStandardMaterial({ map: cushionMap, roughness: 0.9 }),
    bed: new THREE.MeshStandardMaterial({ map: bedMap, roughness: 0.92 }),
    pillow: new THREE.MeshStandardMaterial({ map: pillowMap, roughness: 0.95 }),
    rug: new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({
      color: "#8a6242",
      roughness: 0.6,
      metalness: 0.05,
    }),
    woodLight: new THREE.MeshStandardMaterial({
      color: "#b08a5f",
      roughness: 0.62,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: "#2c2b29",
      roughness: 0.4,
      metalness: 0.7,
    }),
    shade: new THREE.MeshStandardMaterial({
      color: "#f4e3c8",
      emissive: new THREE.Color("#ffd9a8"),
      emissiveIntensity: 0.9,
      roughness: 0.8,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: "#cfe2ea",
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.3,
      side: THREE.DoubleSide,
    }),
    sky: new THREE.MeshBasicMaterial({ map: skyMap, toneMapped: false }),
    art: new THREE.MeshStandardMaterial({ color: "#3d4a4f", roughness: 0.85 }),
    plant: new THREE.MeshStandardMaterial({ color: "#3f6b4a", roughness: 0.9 }),
    pot: new THREE.MeshStandardMaterial({ color: "#8a8279", roughness: 0.75 }),
    curtain: new THREE.MeshStandardMaterial({
      color: "#cdc6ba",
      roughness: 1,
    }),
  };
}

function disposeSkin(skin: Skin) {
  Object.values(skin).forEach((material) => {
    const textured = material as THREE.MeshStandardMaterial;
    textured.map?.dispose();
    material.dispose();
  });
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */

function Box({
  position,
  size,
  material,
  rotation,
}: {
  position: Vec3;
  size: Vec3;
  material: THREE.Material;
  rotation?: Vec3;
}) {
  return (
    <mesh position={position} rotation={rotation} material={material}>
      <boxGeometry args={size} />
    </mesh>
  );
}

function Cylinder({
  position,
  radius,
  height,
  material,
  radiusTop,
}: {
  position: Vec3;
  radius: number;
  height: number;
  material: THREE.Material;
  radiusTop?: number;
}) {
  return (
    <mesh position={position} material={material}>
      <cylinderGeometry args={[radiusTop ?? radius, radius, height, 20]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Room shell: floor, walls, ceiling, window                          */
/* ------------------------------------------------------------------ */

function RoomShell({ skin }: { skin: Skin }) {
  const { width: W, height: H, depth: D } = ROOM;
  const halfW = W / 2;
  const backZ = -D / 2;
  const wallHeight = H;

  const sideWidth = halfW + WINDOW.left; // 1.25
  const windowWidth = WINDOW.right - WINDOW.left;
  const aboveHeight = H - WINDOW.top;

  return (
    <group name="room-shell">
      {/* Floor and ceiling */}
      <Box position={[0, -0.05, 0]} size={[W + WALL_T * 2, 0.1, D + WALL_T * 2]} material={skin.floor} />
      <Box position={[0, H + 0.05, 0]} size={[W + WALL_T * 2, 0.1, D + WALL_T * 2]} material={skin.ceiling} />

      {/* Back wall, built around the window opening */}
      <Box
        position={[-(halfW - sideWidth / 2), wallHeight / 2, backZ - WALL_T / 2]}
        size={[sideWidth, wallHeight, WALL_T]}
        material={skin.wall}
      />
      <Box
        position={[halfW - sideWidth / 2, wallHeight / 2, backZ - WALL_T / 2]}
        size={[sideWidth, wallHeight, WALL_T]}
        material={skin.wall}
      />
      <Box
        position={[0, WINDOW.bottom / 2, backZ - WALL_T / 2]}
        size={[windowWidth, WINDOW.bottom, WALL_T]}
        material={skin.wall}
      />
      <Box
        position={[0, WINDOW.top + aboveHeight / 2, backZ - WALL_T / 2]}
        size={[windowWidth, aboveHeight, WALL_T]}
        material={skin.wall}
      />

      {/* Side walls, front wall and a door */}
      <Box position={[-(halfW + WALL_T / 2), H / 2, 0]} size={[WALL_T, H, D]} material={skin.wall} />
      <Box position={[halfW + WALL_T / 2, H / 2, 0]} size={[WALL_T, H, D]} material={skin.wall} />
      <Box position={[0, H / 2, D / 2 + WALL_T / 2]} size={[W + WALL_T * 2, H, WALL_T]} material={skin.wall} />
      <Box position={[1.05, 1.05, D / 2 - 0.02]} size={[0.95, 2.1, 0.06]} material={skin.wood} />
      <Box position={[0.55, 1.05, D / 2 - 0.05]} size={[0.06, 2.1, 0.04]} material={skin.metal} />

      {/* Window frame, mullion and glass */}
      <Box position={[0, WINDOW.bottom - 0.03, backZ + 0.06]} size={[windowWidth + 0.12, 0.06, 0.18]} material={skin.woodLight} />
      <Box position={[0, WINDOW.top + 0.03, backZ + 0.06]} size={[windowWidth + 0.12, 0.06, 0.18]} material={skin.woodLight} />
      <Box position={[WINDOW.left - 0.03, (WINDOW.top + WINDOW.bottom) / 2, backZ + 0.06]} size={[0.06, WINDOW.top - WINDOW.bottom, 0.18]} material={skin.woodLight} />
      <Box position={[WINDOW.right + 0.03, (WINDOW.top + WINDOW.bottom) / 2, backZ + 0.06]} size={[0.06, WINDOW.top - WINDOW.bottom, 0.18]} material={skin.woodLight} />
      <Box position={[0, (WINDOW.top + WINDOW.bottom) / 2, backZ + 0.06]} size={[0.04, WINDOW.top - WINDOW.bottom, 0.1]} material={skin.woodLight} />
      <Box position={[0, WINDOW.bottom + 0.04, backZ + 0.16]} size={[windowWidth + 0.24, 0.06, 0.26]} material={skin.woodLight} />

      <mesh position={[0, (WINDOW.top + WINDOW.bottom) / 2, backZ + 0.03]} material={skin.glass}>
        <planeGeometry args={[windowWidth, WINDOW.top - WINDOW.bottom]} />
      </mesh>

      {/* The view outside */}
      <mesh position={[0, 1.6, backZ - 0.8]} material={skin.sky}>
        <planeGeometry args={[3.6, 2.8]} />
      </mesh>

      {/* Curtains at both sides of the window */}
      <Box position={[WINDOW.left - 0.22, 1.62, backZ + 0.14]} size={[0.34, 2.5, 0.1]} material={skin.curtain} />
      <Box position={[WINDOW.right + 0.22, 1.62, backZ + 0.14]} size={[0.34, 2.5, 0.1]} material={skin.curtain} />

      {/* Ceiling light and warm light */}
      <mesh position={[0, H - 0.06, 0]} material={skin.shade}>
        <cylinderGeometry args={[0.26, 0.26, 0.08, 24]} />
      </mesh>
      <pointLight position={[0, H - 0.3, 0]} color="#ffd9a8" intensity={1.2} decay={0} />
      <ambientLight color="#9aa3b5" intensity={0.4} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Furniture: living room                                             */
/* ------------------------------------------------------------------ */

function LivingRoom({ skin }: { skin: Skin }) {
  const { depth: D } = ROOM;

  return (
    <group name="living-room">
      {/* Rug */}
      <Box position={[0, 0.015, 0.25]} size={[2.5, 0.02, 1.9]} material={skin.rug} />

      {/* Sofa along the right wall */}
      <Box position={[1.62, 0.24, 0.35]} size={[0.95, 0.42, 2.2]} material={skin.sofa} />
      <Box position={[2.02, 0.62, 0.35]} size={[0.2, 0.8, 2.2]} material={skin.sofa} />
      <Box position={[1.62, 0.4, -0.8]} size={[0.98, 0.36, 0.2]} material={skin.sofa} />
      <Box position={[1.62, 0.4, 1.5]} size={[0.98, 0.36, 0.2]} material={skin.sofa} />
      {[-0.5, 0.3, 1.1].map((z) => (
        <Box key={`cushion-${z}`} position={[1.58, 0.53, z]} size={[0.8, 0.16, 0.68]} material={skin.cushion} />
      ))}
      <Box position={[2.13, 0.85, -0.35]} size={[0.12, 0.4, 0.38]} material={skin.cushion} />
      <Box position={[2.13, 0.85, 1.05]} size={[0.12, 0.4, 0.38]} material={skin.cushion} />

      {/* Coffee table */}
      <Box position={[0.1, 0.4, 0.2]} size={[1.2, 0.06, 0.66]} material={skin.woodLight} />
      {[
        [-0.44, -0.24],
        [0.64, -0.24],
        [-0.44, 0.64],
        [0.64, 0.64],
      ].map(([x, z]) => (
        <Box key={`leg-${x}-${z}`} position={[x, 0.2, z]} size={[0.05, 0.4, 0.05]} material={skin.metal} />
      ))}
      <Box position={[0.1, 0.45, 0.2]} size={[0.5, 0.03, 0.3]} material={skin.art} />

      {/* Floor lamp in the far left corner */}
      <group position={[-1.6, 0, -1.4]}>
        <Cylinder position={[0, 0.02, 0]} radius={0.16} height={0.04} material={skin.metal} />
        <Cylinder position={[0, 0.78, 0]} radius={0.022} height={1.56} material={skin.metal} />
        <Cylinder position={[0, 1.62, 0]} radius={0.2} height={0.3} radiusTop={0.13} material={skin.shade} />
        <pointLight position={[0, 1.58, 0]} color="#ffcf8a" intensity={0.5} distance={3} decay={0} />
      </group>

      {/* Plant in the other corner */}
      <group position={[-1.75, 0, 1.55]}>
        <Cylinder position={[0, 0.2, 0]} radius={0.18} height={0.4} material={skin.pot} />
        <mesh position={[0, 0.62, 0]} material={skin.plant}>
          <sphereGeometry args={[0.3, 16, 12]} />
        </mesh>
        <mesh position={[0.16, 0.9, 0.05]} material={skin.plant}>
          <sphereGeometry args={[0.2, 14, 10]} />
        </mesh>
      </group>

      {/* Art on the side wall above the sofa */}
      <Box position={[2.18, 1.75, 0.35]} size={[0.04, 0.72, 1.0]} material={skin.art} />
      <Box position={[2.16, 1.75, 0.35]} size={[0.03, 0.62, 0.9]} material={skin.curtain} />

      {/* A low sideboard under the window */}
      <Box position={[0.95, 0.26, -D / 2 + 0.3]} size={[1.1, 0.52, 0.4]} material={skin.wood} />
      <Cylinder position={[0.95, 0.62, -D / 2 + 0.3]} radius={0.09} height={0.2} material={skin.pot} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Furniture: bedroom                                                 */
/* ------------------------------------------------------------------ */

function Bedroom({ skin }: { skin: Skin }) {
  const { depth: D } = ROOM;

  return (
    <group name="bedroom">
      {/* Rug at the foot of the bed */}
      <Box position={[0.35, 0.015, -1.1]} size={[1.9, 0.02, 1.2]} material={skin.rug} />

      {/* Bed, headboard against the right wall */}
      <Box position={[1.1, 0.16, 0.35]} size={[1.95, 0.32, 1.5]} material={skin.wood} />
      <Box position={[1.1, 0.41, 0.35]} size={[1.85, 0.22, 1.4]} material={skin.bed} />
      <Box position={[0.78, 0.56, 0.35]} size={[1.2, 0.12, 1.44]} material={skin.bed} />
      <Box position={[1.4, 0.58, 0.35]} size={[0.26, 0.15, 1.44]} material={skin.pillow} />
      <Box position={[1.83, 0.6, 0.0]} size={[0.36, 0.16, 0.58]} material={skin.pillow} />
      <Box position={[1.83, 0.6, 0.7]} size={[0.36, 0.16, 0.58]} material={skin.pillow} />
      <Box position={[2.17, 0.62, 0.35]} size={[0.08, 1.24, 1.6]} material={skin.sofa} />

      {/* Bedside table with a lamp */}
      <Box position={[1.85, 0.26, -0.75]} size={[0.46, 0.52, 0.46]} material={skin.woodLight} />
      <Cylinder position={[1.85, 0.62, -0.75]} radius={0.045} height={0.2} material={skin.metal} />
      <Cylinder position={[1.85, 0.77, -0.75]} radius={0.13} height={0.16} radiusTop={0.09} material={skin.shade} />
      <pointLight position={[1.85, 0.8, -0.75]} color="#ffcf8a" intensity={0.45} distance={2.6} decay={0} />

      {/* Wardrobe along the left wall */}
      <Box position={[-1.9, 1.15, -1.2]} size={[0.6, 2.3, 1.8]} material={skin.wood} />
      <Box position={[-1.59, 1.15, -1.75]} size={[0.03, 2.2, 0.82]} material={skin.woodLight} />
      <Box position={[-1.59, 1.15, -0.65]} size={[0.03, 2.2, 0.82]} material={skin.woodLight} />
      <Cylinder position={[-1.55, 1.15, -1.36]} radius={0.015} height={0.24} material={skin.metal} />
      <Cylinder position={[-1.55, 1.15, -1.04]} radius={0.015} height={0.24} material={skin.metal} />

      {/* A chair by the window */}
      <Box position={[-1.3, 0.25, -D / 2 + 0.75]} size={[0.55, 0.1, 0.55]} material={skin.cushion} />
      <Box position={[-1.3, 0.55, -D / 2 + 1.01]} size={[0.55, 0.5, 0.08]} material={skin.cushion} />
      {[
        [-1.54, 0.0],
        [-1.06, 0.0],
        [-1.54, 0.48],
        [-1.06, 0.48],
      ].map(([x, z]) => (
        <Box
          key={`chair-leg-${x}-${z}`}
          position={[x, 0.1, -D / 2 + 0.75 + z]}
          size={[0.04, 0.2, 0.04]}
          material={skin.wood}
        />
      ))}

      {/* Art above the bed */}
      <Box position={[2.18, 1.95, 0.35]} size={[0.04, 0.6, 0.9]} material={skin.art} />
      <Box position={[2.16, 1.95, 0.35]} size={[0.03, 0.5, 0.8]} material={skin.curtain} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Scene                                                              */
/* ------------------------------------------------------------------ */

export default function RoomScene({ kind }: { kind: RoomType }) {
  const skin = useMemo(() => createSkin(), []);

  useEffect(() => {
    return () => disposeSkin(skin);
  }, [skin]);

  return (
    <group name={`room-${kind}`}>
      <RoomShell skin={skin} />
      {kind === "bedroom" ? <Bedroom skin={skin} /> : <LivingRoom skin={skin} />}
    </group>
  );
}
