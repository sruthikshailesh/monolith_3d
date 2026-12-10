import * as THREE from "three";

type Materials = {
  oakFloor: THREE.MeshStandardMaterial;
  plasterWall: THREE.MeshStandardMaterial;
  sofaFabric: THREE.MeshStandardMaterial;
  creamRug: THREE.MeshStandardMaterial;
  lacqueredOak: THREE.MeshStandardMaterial;
  lampShade: THREE.MeshStandardMaterial;
  plantLeaves: THREE.MeshStandardMaterial;
  pot: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
};

let cached: Materials | null = null;

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function mixHex(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 255) + ((((pb >> shift) & 255) - ((pa >> shift) & 255)) * t));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function oakFloorTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(1024);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rand = seeded(17);
  const size = 1024;

  ctx.fillStyle = "#8c6a48";
  ctx.fillRect(0, 0, size, size);

  const tile = 128;
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      // Left plank
      ctx.save();
      ctx.translate(x + tile / 2, y + tile / 2);
      ctx.rotate(-Math.PI / 4);
      const shade1 = mixHex("#8c6a48", "#6b4f35", rand() * 0.7);
      ctx.fillStyle = shade1;
      ctx.fillRect(-24, -tile / 2, 48, tile);
      // grain
      for (let g = 0; g < 6; g += 1) {
        ctx.strokeStyle = `rgba(40, 26, 14, ${0.04 + rand() * 0.06})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const gy = -tile / 2 + rand() * tile;
        ctx.moveTo(-24, gy);
        ctx.lineTo(24, gy + (rand() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.restore();

      // Right plank
      ctx.save();
      ctx.translate(x + tile / 2, y + tile / 2);
      ctx.rotate(Math.PI / 4);
      const shade2 = mixHex("#8c6a48", "#6b4f35", rand() * 0.7);
      ctx.fillStyle = shade2;
      ctx.fillRect(-24, -tile / 2, 48, tile);
      for (let g = 0; g < 6; g += 1) {
        ctx.strokeStyle = `rgba(40, 26, 14, ${0.04 + rand() * 0.06})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const gy = -tile / 2 + rand() * tile;
        ctx.moveTo(-24, gy);
        ctx.lineTo(24, gy + (rand() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Seams
  ctx.strokeStyle = "rgba(30, 18, 10, 0.25)";
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      ctx.strokeRect(x, y, tile, tile);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

function plasterTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(512);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rand = seeded(29);
  const size = 512;

  ctx.fillStyle = "#d8d2c8";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 12000; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark
      ? `rgba(120, 112, 100, ${0.04 + rand() * 0.05})`
      : `rgba(255, 252, 244, ${0.04 + rand() * 0.06})`;
    ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function fabricTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(256);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rand = seeded(53);
  const size = 256;

  ctx.fillStyle = "#6f6a63";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.06)";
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

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function rugTexture(): THREE.CanvasTexture | null {
  const made = makeCanvas(256);
  if (!made) return null;
  const { canvas, ctx } = made;
  const rand = seeded(71);
  const size = 256;

  ctx.fillStyle = "#e6dfd3";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3000; i += 1) {
    ctx.fillStyle = `rgba(120, 100, 80, ${rand() * 0.06})`;
    ctx.fillRect(rand() * size, rand() * size, 1, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function getMaterials(): Materials {
  if (cached) return cached;

  const floorMap = oakFloorTexture();
  const wallMap = plasterTexture();
  const fabricMap = fabricTexture();
  const rugMap = rugTexture();

  cached = {
    oakFloor: new THREE.MeshStandardMaterial({
      map: floorMap ?? undefined,
      color: floorMap ? "#ffffff" : "#8c6a48",
      roughness: 0.6,
    }),
    plasterWall: new THREE.MeshStandardMaterial({
      map: wallMap ?? undefined,
      color: wallMap ? "#ffffff" : "#d8d2c8",
      roughness: 0.9,
    }),
    sofaFabric: new THREE.MeshStandardMaterial({
      map: fabricMap ?? undefined,
      color: fabricMap ? "#ffffff" : "#6f6a63",
      roughness: 0.95,
    }),
    creamRug: new THREE.MeshStandardMaterial({
      map: rugMap ?? undefined,
      color: rugMap ? "#ffffff" : "#e6dfd3",
      roughness: 1,
    }),
    lacqueredOak: new THREE.MeshStandardMaterial({
      color: "#8c6a48",
      roughness: 0.45,
    }),
    lampShade: new THREE.MeshStandardMaterial({
      color: "#efe3cc",
      emissive: "#ffd9a0",
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide,
    }),
    plantLeaves: new THREE.MeshStandardMaterial({
      color: "#4f6b48",
      roughness: 0.8,
    }),
    pot: new THREE.MeshStandardMaterial({
      color: "#c9bca8",
      roughness: 0.7,
    }),
    windowGlass: new THREE.MeshStandardMaterial({
      color: "#e9ecef",
      emissive: "#dde6ee",
      emissiveIntensity: 0.9,
    }),
  };

  return cached;
}
