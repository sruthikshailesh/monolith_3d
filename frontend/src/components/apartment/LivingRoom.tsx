"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { rooms } from "./rooms-l2a";
import { getMaterials } from "./materials";

const living = rooms.find((room) => room.id === "living")!;

function LookAt() {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.lookAt(0.6, 0.9, -1.2);
  }, [camera]);
  return null;
}

function SceneSetup() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    /* eslint-disable react-hooks/immutability */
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

export default function LivingRoom() {
  const materials = useMemo(() => getMaterials(), []);

  const w = living.w;
  const d = living.d;
  const h = living.h;
  const halfW = w / 2;
  const halfD = d / 2;

  return (
    <Canvas
      camera={{ position: [-1.0, 1.5, 2.8], fov: 55 }}
      gl={{ antialias: true }}
    >
      <SceneSetup />
      <LookAt />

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

      {/* Floor */}
      <mesh position={[0, -0.005, 0]} material={materials.oakFloor} receiveShadow>
        <boxGeometry args={[w, 0.01, d]} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, h / 2, -halfD]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[w, h, 0.12]} />
      </mesh>
      {/* Left wall */}
      <mesh position={[-halfW, h / 2, 0]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[0.12, h, d]} />
      </mesh>
      {/* Right wall segments around window */}
      <mesh position={[halfW, 0.15, 0]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[0.12, 0.3, d]} />
      </mesh>
      <mesh position={[halfW, 1.7 + 0.5, 0]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[0.12, 1.0, d]} />
      </mesh>
      <mesh position={[halfW, 1.0, -1.4]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[0.12, 1.4, 1.2]} />
      </mesh>
      <mesh position={[halfW, 1.0, 1.4]} material={materials.plasterWall} receiveShadow>
        <boxGeometry args={[0.12, 1.4, 1.2]} />
      </mesh>
      {/* Window fill */}
      <mesh
        position={[halfW - 0.01, 1.0, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        material={materials.windowGlass}
      >
        <planeGeometry args={[1.6, 1.4]} />
      </mesh>

      {/* Sofa */}
      <group position={[0, 0, -1.8]}>
        <mesh position={[0, 0.225, 0]} material={materials.sofaFabric} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.45, 0.9]} />
        </mesh>
        <mesh position={[0, 0.7, -0.275]} material={materials.sofaFabric} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.5, 0.35]} />
        </mesh>
        <mesh position={[-0.6, 0.5, 0]} material={materials.sofaFabric} castShadow>
          <boxGeometry args={[0.4, 0.1, 0.4]} />
        </mesh>
        <mesh position={[0.6, 0.5, 0]} material={materials.sofaFabric} castShadow>
          <boxGeometry args={[0.4, 0.1, 0.4]} />
        </mesh>
      </group>

      {/* Rug */}
      <mesh position={[0.3, 0.005, -0.6]} material={materials.creamRug} receiveShadow>
        <boxGeometry args={[2.6, 0.01, 1.9]} />
      </mesh>

      {/* Coffee table */}
      <mesh position={[0.3, 0.21, -0.6]} material={materials.lacqueredOak} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.42, 24]} />
      </mesh>

      {/* Floor lamp */}
      <group position={[halfW - 0.3, 0, -halfD + 0.3]}>
        <mesh position={[0, 0.75, 0]} material={materials.lacqueredOak} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 1.5, 12]} />
        </mesh>
        <mesh position={[0, 1.675, 0]} material={materials.lampShade}>
          <cylinderGeometry args={[0.22, 0.3, 0.35, 16]} />
        </mesh>
        <pointLight
          position={[0, 1.6, 0]}
          color="#ffd9a0"
          intensity={6}
          distance={5}
          decay={2}
        />
      </group>

      {/* Plant */}
      <group position={[halfW - 0.6, 0, 0.5]}>
        <mesh position={[0, 0.2, 0]} material={materials.pot} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.4, 16]} />
        </mesh>
        <mesh position={[0, 0.6, 0]} material={materials.plantLeaves} castShadow>
          <sphereGeometry args={[0.28, 16, 12]} />
        </mesh>
        <mesh position={[0.15, 0.85, 0.1]} material={materials.plantLeaves} castShadow>
          <sphereGeometry args={[0.22, 16, 12]} />
        </mesh>
        <mesh position={[-0.12, 0.8, -0.08]} material={materials.plantLeaves} castShadow>
          <sphereGeometry args={[0.2, 16, 12]} />
        </mesh>
      </group>

      {/* Cabinet */}
      <mesh position={[halfW - 0.25, 0.25, 1.2]} material={materials.lacqueredOak} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.5, 1.2]} />
      </mesh>
    </Canvas>
  );
}
