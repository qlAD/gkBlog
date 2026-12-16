/* eslint-disable react/no-unknown-property */
import { ContactShadows } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const BLOCK = 0.38;
const GROUND_Y = -1.65;

const GRASS_PALETTE = ["#56a83c", "#63b746", "#70c550", "#7dd35b", "#8ade67"];
const DIRT_PALETTE = ["#7a5135", "#875b3b", "#946542", "#a06e49"];
const STONE_PALETTE = ["#767c88", "#838995", "#9096a2", "#9fa5b1"];
const WOOD_PALETTE = ["#6b4a2c", "#7a5633", "#89623a", "#986e42"];
const LEAF_PALETTE = ["#348a3a", "#419b44", "#4eab4d", "#5cba57"];

type Rng = () => number;

function createRng(seed: number): Rng {
  let state = seed > 0 ? Math.floor(seed) : 1;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function pick<T>(palette: T[], rng: Rng): T {
  return palette[Math.floor(rng() * palette.length)];
}

function pixelBaseCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
} {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const image = ctx.createImageData(size, size);
  return { canvas, ctx, image };
}

function colorToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function writePixel(
  image: ImageData,
  size: number,
  x: number,
  y: number,
  rgb: [number, number, number],
) {
  const [r, g, b] = rgb;
  const pixels = image.data;
  const offset = (y * size + x) * 4;
  pixels[offset] = r;
  pixels[offset + 1] = g;
  pixels[offset + 2] = b;
  pixels[offset + 3] = 255;
}

function finishTexture(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  image: ImageData,
): THREE.CanvasTexture {
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeNoiseTexture(
  palette: string[],
  seed: number,
): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx, image } = pixelBaseCanvas(size);
  const rng = createRng(seed);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      writePixel(image, size, x, y, colorToRgb(pick(palette, rng)));
    }
  }
  return finishTexture(canvas, ctx, image);
}

function makeGrassSideTexture(seed: number): THREE.CanvasTexture {
  const size = 16;
  const { canvas, ctx, image } = pixelBaseCanvas(size);
  const rng = createRng(seed);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let palette = DIRT_PALETTE;
      if (y < 3) {
        palette = GRASS_PALETTE;
      } else if (y === 3 && rng() > 0.55) {
        palette = GRASS_PALETTE;
      } else if (y === 4 && rng() > 0.85) {
        palette = GRASS_PALETTE;
      }
      writePixel(image, size, x, y, colorToRgb(pick(palette, rng)));
    }
  }
  return finishTexture(canvas, ctx, image);
}

function makeGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(255,240,210,0.85)");
  gradient.addColorStop(0.55, "rgba(255,200,140,0.35)");
  gradient.addColorStop(1, "rgba(255,180,120,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function makeBeamTexture(): THREE.CanvasTexture {
  const width = 64;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const data = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    const vertical = Math.sin(Math.PI * v) ** 1.5;
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      const horizontal = Math.sin(Math.PI * u) ** 2;
      const alpha = Math.round(255 * vertical * horizontal);
      const offset = (y * width + x) * 4;
      data.data[offset] = 255;
      data.data[offset + 1] = 226;
      data.data[offset + 2] = 180;
      data.data[offset + 3] = alpha;
    }
  }
  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface BlockSpec {
  key: string;
  position: [number, number, number];
  variant: number;
}

function buildIsland(): {
  grass: BlockSpec[];
  dirt: BlockSpec[];
  stone: BlockSpec[];
} {
  const rng = createRng(1337);
  const grass: BlockSpec[] = [];
  const dirt: BlockSpec[] = [];
  const stone: BlockSpec[] = [];
  for (let gx = -2; gx <= 2; gx += 1) {
    for (let gz = -2; gz <= 2; gz += 1) {
      grass.push({
        key: `g-${gx}-${gz}`,
        position: [gx * BLOCK, GROUND_Y - BLOCK / 2, gz * BLOCK],
        variant: Math.floor(rng() * 3),
      });
    }
  }
  for (let gx = -1; gx <= 1; gx += 1) {
    for (let gz = -1; gz <= -1; gz += 1) {
      dirt.push({
        key: `d-${gx}-${gz}`,
        position: [gx * BLOCK, GROUND_Y - BLOCK * 1.5, gz * BLOCK],
        variant: Math.floor(rng() * 2),
      });
    }
  }
  return { grass, dirt, stone };
}

const TREE_BASE: [number, number] = [-2 * BLOCK, -2 * BLOCK];
const TREE_BLOCKS: Array<{
  position: [number, number, number];
  leaf: boolean;
}> = [
  {
    position: [TREE_BASE[0], GROUND_Y + BLOCK * 0.5, TREE_BASE[1]],
    leaf: false,
  },
  {
    position: [TREE_BASE[0], GROUND_Y + BLOCK * 1.5, TREE_BASE[1]],
    leaf: false,
  },
  {
    position: [TREE_BASE[0], GROUND_Y + BLOCK * 2.5, TREE_BASE[1]],
    leaf: false,
  },
  {
    position: [TREE_BASE[0], GROUND_Y + BLOCK * 3.35, TREE_BASE[1]],
    leaf: true,
  },
];

function buildLeaves(): Array<[number, number, number]> {
  const [tx, tz] = TREE_BASE;
  const top = GROUND_Y + BLOCK * 3.35;
  const leaves: Array<[number, number, number]> = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const isCenter = dx === 0 && dz === 0;
      const isCorner = Math.abs(dx) === 1 && Math.abs(dz) === 1;
      if (!isCenter && !isCorner) {
        leaves.push([
          tx + dx * BLOCK * 0.82,
          top - BLOCK * 0.25,
          tz + dz * BLOCK * 0.82,
        ]);
        if ((dx === 0) !== (dz === 0)) {
          leaves.push([
            tx + dx * BLOCK * 0.82,
            top + BLOCK * 0.72,
            tz + dz * BLOCK * 0.82,
          ]);
        }
      }
    }
  }
  leaves.push([tx, top + BLOCK * 1.15, tz]);
  return leaves;
}

const FLOWERS: Array<{
  position: [number, number, number];
  color: string;
}> = [
  { position: [BLOCK * 1.5, GROUND_Y, -BLOCK * 1.2], color: "#ff5d73" },
  { position: [BLOCK * 0.8, GROUND_Y, BLOCK * 1.5], color: "#ffd166" },
  { position: [-BLOCK * 1.5, GROUND_Y, BLOCK * 0.4], color: "#7ad7ff" },
];

const GLOW_POSITION: [number, number, number] = [
  BLOCK * 2,
  GROUND_Y + 0.17,
  BLOCK * 1,
];
const CLOUD_SPECS = [
  {
    base: [-1.35, 1.95, -4.0] as [number, number, number],
    phase: 0,
    boxes: [
      [0, 0, 0, 0.5],
      [0.45, 0.04, 0.08, 0.4],
      [-0.4, -0.04, 0.08, 0.36],
      [0.04, 0.26, 0, 0.3],
    ],
  },
  {
    base: [1.3, 2.35, -4.7] as [number, number, number],
    phase: 1.7,
    boxes: [
      [0, 0, 0, 0.45],
      [-0.42, 0, 0, 0.36],
      [0.42, -0.04, 0, 0.38],
      [0.04, 0.24, 0, 0.28],
    ],
  },
  {
    base: [-0.1, 2.55, -5.0] as [number, number, number],
    phase: 3.1,
    boxes: [
      [0, 0, 0, 0.4],
      [0.36, 0.02, 0, 0.32],
      [-0.34, 0.02, 0, 0.34],
    ],
  },
  {
    base: [1.55, 1.85, -3.6] as [number, number, number],
    phase: 4.4,
    boxes: [
      [0, 0, 0, 0.36],
      [-0.34, -0.02, 0, 0.3],
    ],
  },
];

const PARTICLE_COUNT = 64;

function VoxelCloud({
  spec,
  dark,
}: {
  spec: (typeof CLOUD_SPECS)[number];
  dark: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.x =
      spec.base[0] + Math.sin(t * 0.06 + spec.phase) * 1.3;
    ref.current.position.y =
      spec.base[1] + Math.sin(t * 0.11 + spec.phase) * 0.06;
  });
  return (
    <group ref={ref} position={spec.base}>
      {spec.boxes.map((box, index) => (
        <mesh
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          position={[box[0], box[1], box[2]]}
          scale={box[3]}
        >
          <boxGeometry args={[1, 0.55, 0.7]} />
          <meshStandardMaterial
            color={dark ? "#98a4e2" : "#ffffff"}
            emissive={dark ? "#5c6bd8" : "#ffe3cf"}
            emissiveIntensity={dark ? 0.4 : 0.18}
            roughness={1}
            transparent
            opacity={dark ? 0.88 : 0.95}
          />
        </mesh>
      ))}
    </group>
  );
}

function DustParticles() {
  const pointsRef = useRef<THREE.Points>(null);
  const { geometry, basePositions } = useMemo(() => {
    const rng = createRng(4242);
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const base = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const x = (rng() - 0.5) * 4.6;
      const y = -1.2 + rng() * 3.6;
      const z = -2.2 + rng() * 3.4;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, basePositions: base };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const attribute = geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const array = attribute.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const index = i * 3;
      let y = array[index + 1] + delta * 0.09;
      if (y > 2.4) y = -1.3;
      array[index] =
        basePositions[index] +
        Math.sin(t * 0.6 + basePositions[index + 2] * 2.2) * 0.16;
      array[index + 1] = y;
    }
    attribute.needsUpdate = true;
    if (pointsRef.current) {
      pointsRef.current.rotation.y = Math.sin(t * 0.05) * 0.08;
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#ffe0ae"
        size={0.07}
        sizeAttenuation
        transparent
        opacity={0.85}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

function GodRays({ dark }: { dark: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const texture = useMemo(() => makeBeamTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = 0.9 + Math.sin(t * 0.35) * 0.06;
    groupRef.current.rotation.z = Math.sin(t * 0.22) * 0.025;
  });
  const beams = [
    { x: 1.0, y: 0.55, w: 0.65, h: 4.4, rot: -0.55, opacity: 0.1 },
    { x: 0.65, y: 0.35, w: 0.45, h: 3.8, rot: -0.5, opacity: 0.08 },
    { x: 1.35, y: 0.7, w: 0.4, h: 3.6, rot: -0.6, opacity: 0.07 },
  ];
  return (
    <group ref={groupRef} position={[0, 0.7, -3.6]}>
      {beams.map((beam, index) => (
        <mesh
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          position={[beam.x, beam.y - 0.9, 0]}
          rotation={[0, 0, beam.rot]}
        >
          <planeGeometry args={[beam.w, beam.h]} />
          <meshBasicMaterial
            map={texture}
            color={dark ? "#b7d2ff" : "#ffd9a8"}
            transparent
            opacity={beam.opacity * (dark ? 1.35 : 1)}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

const CONFETTI_COLORS = [
  "#ff5d73",
  "#ffd166",
  "#7ad7ff",
  "#b28dff",
  "#7cf29a",
  "#ffffff",
];
const CONFETTI_COUNT = 28;

interface ConfettiPiece {
  base: [number, number, number];
  phase: number;
  speed: number;
  color: string;
  size: number;
}

function Confetti() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const { geometry, material, pieces } = useMemo(() => {
    const rng = createRng(9001);
    const list: ConfettiPiece[] = [];
    for (let i = 0; i < CONFETTI_COUNT; i += 1) {
      list.push({
        base: [(rng() - 0.5) * 4.2, -1.1 + rng() * 3.1, -1.8 + rng() * 3.2],
        phase: rng() * Math.PI * 2,
        speed: 0.35 + rng() * 0.5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 0.055 + rng() * 0.04,
      });
    }
    return {
      geometry: new THREE.BoxGeometry(1, 1, 1),
      material: new THREE.MeshStandardMaterial({
        roughness: 0.5,
        metalness: 0,
      }),
      pieces: list,
    };
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    pieces.forEach((piece, index) => {
      meshRef.current?.setColorAt(index, new THREE.Color(piece.color));
    });
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [pieces]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;
    pieces.forEach((piece, index) => {
      dummy.position.set(
        piece.base[0] + Math.sin(t * 0.45 + piece.phase) * 0.35,
        piece.base[1] + Math.sin(t * piece.speed + piece.phase * 1.3) * 0.32,
        piece.base[2] + Math.cos(t * 0.35 + piece.phase) * 0.25,
      );
      dummy.rotation.set(
        t * piece.speed * 2 + piece.phase,
        t * piece.speed * 1.5,
        t * piece.speed * 1.2,
      );
      dummy.scale.setScalar(piece.size);
      dummy.updateMatrix();
      meshRef.current?.setMatrixAt(index, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CONFETTI_COUNT]}
      frustumCulled={false}
    />
  );
}

function MiniAllay({ glowTexture }: { glowTexture: THREE.Texture }) {
  const groupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      const angle = t * 0.55 + 0.7;
      groupRef.current.position.set(
        Math.sin(angle) * 0.95,
        1.25 + Math.sin(t * 1.9) * 0.15,
        Math.cos(angle) * 0.65 - 0.15,
      );
      groupRef.current.rotation.y = angle + Math.PI;
      groupRef.current.rotation.z = Math.sin(t * 1.9 + 0.6) * 0.12;
    }
    const flap = Math.sin(t * 13) * 0.65;
    if (leftWingRef.current) leftWingRef.current.rotation.z = 0.35 + flap;
    if (rightWingRef.current) rightWingRef.current.rotation.z = -0.35 - flap;
  });

  return (
    <group ref={groupRef}>
      <sprite scale={[1.05, 1.05, 1]}>
        <spriteMaterial
          map={glowTexture}
          color="#7fe4ff"
          transparent
          opacity={0.4}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <mesh castShadow>
        <boxGeometry args={[0.24, 0.22, 0.24]} />
        <meshStandardMaterial
          color="#8feaff"
          emissive="#49c9ff"
          emissiveIntensity={0.55}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, -0.17, 0]} castShadow>
        <boxGeometry args={[0.13, 0.14, 0.13]} />
        <meshStandardMaterial
          color="#7adfff"
          emissive="#3bb8ff"
          emissiveIntensity={0.4}
          roughness={0.55}
        />
      </mesh>
      <group ref={leftWingRef} position={[-0.1, 0.08, 0]}>
        <mesh position={[-0.22, 0, 0]}>
          <boxGeometry args={[0.42, 0.26, 0.035]} />
          <meshStandardMaterial
            color="#dcfbff"
            emissive="#9beeff"
            emissiveIntensity={0.7}
            transparent
            opacity={0.85}
            roughness={0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      <group ref={rightWingRef} position={[0.1, 0.08, 0]}>
        <mesh position={[0.22, 0, 0]}>
          <boxGeometry args={[0.42, 0.26, 0.035]} />
          <meshStandardMaterial
            color="#dcfbff"
            emissive="#9beeff"
            emissiveIntensity={0.7}
            transparent
            opacity={0.85}
            roughness={0.4}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

export default function MinecraftScene({
  isDark = false,
}: {
  isDark?: boolean;
}) {
  const { scene } = useThree();
  useEffect(() => {
    const previousBackground = scene.background;
    scene.background = null;
    return () => {
      scene.background = previousBackground;
    };
  }, [scene]);

  const assets = useMemo(() => {
    const textures = {
      grassTop: [0, 1, 2].map((i) => makeNoiseTexture(GRASS_PALETTE, 100 + i)),
      grassSide: [0, 1, 2].map((i) => makeGrassSideTexture(200 + i)),
      dirt: [0, 1].map((i) => makeNoiseTexture(DIRT_PALETTE, 300 + i)),
      stone: [0, 1].map((i) => makeNoiseTexture(STONE_PALETTE, 400 + i)),
      wood: makeNoiseTexture(WOOD_PALETTE, 500),
      leaves: makeNoiseTexture(LEAF_PALETTE, 600),
      glow: makeGlowTexture(),
    };

    const dirtMaterials = textures.dirt.map(
      (map) =>
        new THREE.MeshStandardMaterial({
          map,
          roughness: 0.95,
          metalness: 0,
        }),
    );
    const grassMaterials = [0, 1, 2].map((i) => {
      const top = new THREE.MeshStandardMaterial({
        map: textures.grassTop[i],
        roughness: 0.92,
        metalness: 0,
      });
      const side = new THREE.MeshStandardMaterial({
        map: textures.grassSide[i],
        roughness: 0.92,
        metalness: 0,
      });
      const underside = dirtMaterials[i % dirtMaterials.length];
      return [side, side, top, underside, side, side];
    });
    const stoneMaterials = textures.stone.map(
      (map) =>
        new THREE.MeshStandardMaterial({
          map,
          roughness: 0.88,
          metalness: 0.04,
        }),
    );
    const woodMaterial = new THREE.MeshStandardMaterial({
      map: textures.wood,
      roughness: 0.95,
      metalness: 0,
    });
    const leafMaterial = new THREE.MeshStandardMaterial({
      map: textures.leaves,
      roughness: 0.95,
      metalness: 0,
    });
    const blockGeometry = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
    const island = buildIsland();
    const leaves = buildLeaves();

    return {
      textures,
      dirtMaterials,
      grassMaterials,
      stoneMaterials,
      woodMaterial,
      leafMaterial,
      blockGeometry,
      island,
      leaves,
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(assets.textures).forEach((value) => {
        if (Array.isArray(value)) {
          value.forEach((texture) => texture.dispose());
        } else {
          (value as THREE.Texture).dispose();
        }
      });
      assets.dirtMaterials.forEach((material) => material.dispose());
      assets.grassMaterials.forEach((materials) =>
        materials.forEach((material) => material.dispose()),
      );
      assets.stoneMaterials.forEach((material) => material.dispose());
      assets.woodMaterial.dispose();
      assets.leafMaterial.dispose();
      assets.blockGeometry.dispose();
    },
    [assets],
  );

  return (
    <>
      <hemisphereLight
        color={isDark ? "#6c7cff" : "#cfe8ff"}
        groundColor={isDark ? "#241a45" : "#5f9a4f"}
        intensity={isDark ? 0.5 : 0.55}
      />
      <ambientLight intensity={isDark ? 0.03 : 0.04} />
      <directionalLight
        position={[-3.8, 6.2, 3.2]}
        intensity={isDark ? 2.0 : 2.4}
        color={isDark ? "#a9c4ff" : "#fff4e2"}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={5}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight
        position={[4, 2.8, -3.5]}
        intensity={isDark ? 0.85 : 0.65}
        color={isDark ? "#ffb066" : "#ffd7a0"}
      />
      <directionalLight
        position={[-2.5, 2.4, -4.2]}
        intensity={isDark ? 0.45 : 0.55}
        color={isDark ? "#8ab4ff" : "#a9d4ff"}
      />
      <pointLight
        position={[GLOW_POSITION[0], GLOW_POSITION[1] + 0.35, GLOW_POSITION[2]]}
        intensity={isDark ? 3.0 : 1.8}
        distance={5}
        decay={2}
        color="#ffb066"
      />

      {assets.island.grass.map((block) => (
        <mesh
          key={block.key}
          geometry={assets.blockGeometry}
          material={assets.grassMaterials[block.variant]}
          position={block.position}
          castShadow
          receiveShadow
        />
      ))}
      {assets.island.dirt.map((block) => (
        <mesh
          key={block.key}
          geometry={assets.blockGeometry}
          material={assets.dirtMaterials[block.variant]}
          position={block.position}
          castShadow
          receiveShadow
        />
      ))}
      {assets.island.stone.map((block) => (
        <mesh
          key={block.key}
          geometry={assets.blockGeometry}
          material={assets.stoneMaterials[block.variant]}
          position={block.position}
          castShadow
          receiveShadow
        />
      ))}

      {TREE_BLOCKS.map((block, index) => (
        <mesh
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          geometry={assets.blockGeometry}
          material={block.leaf ? assets.leafMaterial : assets.woodMaterial}
          position={block.position}
          castShadow
          receiveShadow
        />
      ))}
      {assets.leaves.map((position, index) => (
        <mesh
          // eslint-disable-next-line react/no-array-index-key
          key={index}
          geometry={assets.blockGeometry}
          material={assets.leafMaterial}
          position={position}
          scale={0.86}
          castShadow
          receiveShadow
        />
      ))}

      {FLOWERS.map((flower) => (
        <group key={flower.position.join("-")} position={flower.position}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <boxGeometry args={[0.05, 0.28, 0.05]} />
            <meshStandardMaterial color="#4d8f45" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.31, 0]} castShadow>
            <boxGeometry args={[0.16, 0.16, 0.16]} />
            <meshStandardMaterial
              color={flower.color}
              emissive={flower.color}
              emissiveIntensity={0.35}
              roughness={0.8}
            />
          </mesh>
        </group>
      ))}

      <mesh position={GLOW_POSITION} castShadow>
        <boxGeometry args={[0.34, 0.34, 0.34]} />
        <meshStandardMaterial
          color="#ffe2a3"
          emissive="#ffb347"
          emissiveIntensity={isDark ? 3.0 : 2.4}
          roughness={0.4}
        />
      </mesh>

      <sprite position={[1.25, 1.4, -4.9]} scale={[2.2, 2.2, 1]}>
        <spriteMaterial
          map={assets.textures.glow}
          color={isDark ? "#8fb8ff" : "#ffcf8f"}
          transparent
          opacity={isDark ? 0.75 : 0.8}
          blending={isDark ? THREE.AdditiveBlending : THREE.NormalBlending}
          depthWrite={false}
        />
      </sprite>
      <sprite position={[1.25, 1.4, -4.8]} scale={[0.75, 0.75, 1]}>
        <spriteMaterial
          map={assets.textures.glow}
          color={isDark ? "#e8f3ff" : "#fff7e2"}
          transparent
          opacity={1}
          blending={isDark ? THREE.AdditiveBlending : THREE.NormalBlending}
          depthWrite={false}
        />
      </sprite>

      {CLOUD_SPECS.map((spec, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <VoxelCloud key={index} spec={spec} dark={isDark} />
      ))}

      <GodRays dark={isDark} />
      <DustParticles />
      <Confetti />
      <MiniAllay glowTexture={assets.textures.glow} />
      <ContactShadows
        position={[0, GROUND_Y + 0.01, 0]}
        opacity={isDark ? 0.45 : 0.42}
        scale={4.5}
        blur={2.4}
        far={1.6}
        resolution={256}
        color={isDark ? "#080516" : "#21331a"}
      />
    </>
  );
}
