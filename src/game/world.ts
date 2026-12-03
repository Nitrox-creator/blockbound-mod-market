// Voxel world data and chunk meshing. Plain TS + three geometry, no React.
import * as THREE from "three";

export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5, SAND: 6, PLANKS: 7, BRICK: 8, GLASS: 9, BONFIRE: 10, COBBLE: 11, CRAFTING_TABLE: 12, SNOW: 13 } as const;
const EXTRA_BLOCK_GROUPS = [
  { category: "Bois", color: "#96653f", names: ["Tronc de chêne", "Planches de chêne", "Tronc de bouleau", "Planches de bouleau", "Tronc de sapin", "Planches de sapin", "Tronc de jungle", "Planches de jungle", "Tronc d'acacia", "Planches d'acacia"] },
  { category: "Pierre", color: "#858585", names: ["Granite", "Granite poli", "Diorite", "Diorite polie", "Andésite", "Andésite polie", "Ardoise", "Pavé d'ardoise", "Pierre taillée", "Pierre moussue"] },
  { category: "Minerais", color: "#969696", names: ["Minerai de charbon", "Minerai de fer", "Minerai d'or", "Minerai de cuivre", "Minerai de lapis", "Minerai de redstone", "Minerai d'émeraude", "Minerai de diamant", "Minerai d'obsidienne", "Bloc de charbon"] },
  { category: "Couleurs", color: "#d94b4b", names: ["Laine rouge", "Laine orange", "Laine jaune", "Laine verte", "Laine cyan", "Laine bleue", "Laine violette", "Laine rose", "Laine blanche", "Laine noire"] },
  { category: "Verre", color: "#94cce3", names: ["Verre rouge", "Verre orange", "Verre jaune", "Verre vert", "Verre cyan", "Verre bleu", "Verre violet", "Verre rose", "Verre fumé", "Verre lumineux"] },
  { category: "Nature", color: "#579445", names: ["Terre enracinée", "Terre stérile", "Bloc d'herbe haute", "Bloc de mousse", "Bloc d'argile", "Bloc de neige", "Glace", "Glace compacte", "Bloc de boue", "Bloc de champignons"] },
  { category: "Décoration", color: "#bd9b72", names: ["Briques de pierre", "Briques du Nether", "Brique rouge", "Bloc de quartz", "Quartz taillé", "Bloc de cuivre", "Cuivre taillé", "Bloc de terre cuite", "Bloc de marbre", "Bloc de basalte"] },
  { category: "Sombre", color: "#542c5e", names: ["Bloc d'obsidienne", "Obsidienne pleureuse", "Pierre du Nether", "Pierre noire", "Pierre noire polie", "Bloc de magma", "Bloc de netherrack", "Bloc de prismarine", "Prismarine sombre", "Bloc de sculk"] },
  { category: "Métaux", color: "#c5a94d", names: ["Bloc de fer", "Bloc d'or", "Bloc de cuivre", "Bloc de diamant", "Bloc d'émeraude", "Bloc de lapis-lazuli", "Bloc de redstone", "Bloc de quartz", "Bloc d'améthyste", "Bloc de cuivre oxydé"] },
  { category: "Construction", color: "#7894ae", names: ["Escaliers de pierre", "Dalles de pierre", "Mur de pierre", "Briques de grès", "Grès rouge", "Bloc de terre cuite rouge", "Bloc de terre cuite bleue", "Bloc de terre cuite verte", "Bloc de prismarine claire", "Bloc lumineux"] },
] as const;

export const EXTRA_BLOCKS = EXTRA_BLOCK_GROUPS.flatMap((group, groupIndex) =>
  group.names.map((name, index) => ({
    id: 14 + groupIndex * 10 + index,
    name,
    category: group.category,
    color: group.color,
  })),
);
const BASE_BLOCKS = [
  { id: 1, name: "Herbe", category: "Nature", color: "#60a03a" },
  { id: 2, name: "Terre", category: "Nature", color: "#866043" },
  { id: 3, name: "Pierre", category: "Pierre", color: "#808080" },
  { id: 4, name: "Bois", category: "Bois", color: "#6e5232" },
  { id: 5, name: "Feuilles", category: "Nature", color: "#3a7828" },
  { id: 6, name: "Sable", category: "Nature", color: "#ded096" },
  { id: 7, name: "Planches", category: "Bois", color: "#aa804e" },
  { id: 8, name: "Briques", category: "Pierre", color: "#aa804e" },
  { id: 9, name: "Verre", category: "Verre", color: "#a9c8dc" },
  { id: 10, name: "Feu de camp", category: "Décoration", color: "#f07820" },
  { id: 11, name: "Pavé", category: "Pierre", color: "#707070" },
  { id: 12, name: "Table de craft", category: "Utilitaire", color: "#966535" },
  { id: 13, name: "Neige", category: "Nature", color: "#ebf2f8" },
] as const;
export const BLOCK_CATALOG = [...BASE_BLOCKS, ...EXTRA_BLOCKS];
export const BLOCK_NAMES: Record<number, string> = Object.fromEntries(BLOCK_CATALOG.map(({ id, name }) => [id, name]));
export const BLOCK_CATEGORIES = ["Tous", ...new Set(BLOCK_CATALOG.map(({ category }) => category))];
// tile indices in the atlas: [top, side, bottom]
const BASE_FACES: Record<number, [number, number, number]> = {
  1: [0, 1, 2], 2: [2, 2, 2], 3: [3, 3, 3], 4: [5, 4, 5], 5: [6, 6, 6], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 12, 12], 11: [13, 13, 13], 12: [14, 8, 2], 13: [15, 15, 15],
};
export const FACES: Record<number, [number, number, number]> = {
  ...BASE_FACES,
  ...Object.fromEntries(EXTRA_BLOCKS.map(({ id }) => [id, [id, id, id]])),
};
export const isTransparent = (b: number) => b === B.AIR || b === B.LEAVES || b === B.GLASS;
export const isSolid = (b: number) => b !== B.AIR;

export const SX = 128, SY = 64, SZ = 128, CH = 16;

function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, seed: number) {
  let s = 0, amp = 1, f = 1, n = 0;
  for (let i = 0; i < 4; i++) { s += vnoise(x * f, y * f, seed + i) * amp; n += amp; amp *= 0.5; f *= 2; }
  return s / n;
}

export class World {
  data: Uint8Array;
  constructor(public seed: number, public size = SX, public biomes = true) {
    this.data = new Uint8Array(size * SY * size);
    this.generate();
  }
  idx(x: number, y: number, z: number) { return x + this.size * (z + this.size * y); }
  get(x: number, y: number, z: number) {
    if (x < 0 || y < 0 || z < 0 || x >= this.size || y >= SY || z >= this.size) return y < 0 ? B.STONE : B.AIR;
    return this.data[this.idx(x, y, z)] ?? 0;
  }
  set(x: number, y: number, z: number, b: number) {
    if (x < 0 || y < 0 || z < 0 || x >= this.size || y >= SY || z >= this.size) return;
    this.data[this.idx(x, y, z)] = b;
  }
  heightAt(x: number, z: number) {
    for (let y = SY - 1; y >= 0; y--) if (isSolid(this.get(x, y, z))) return y + 1;
    return 0;
  }
  biomeAt(x: number, z: number) {
    if (!this.biomes) return "Plaines";
    const climate = fbm(x / 70, z / 70, this.seed + 901);
    if (climate > 0.68) return "Désert";
    if (climate < 0.28) return "Montagnes";
    if (climate < 0.43) return "Forêt";
    return "Plaines";
  }
  generate() {
    const s = this.seed;
    for (let x = 0; x < this.size; x++) for (let z = 0; z < this.size; z++) {
      const biome = this.biomeAt(x, z);
      const m = fbm(x / 60, z / 60, s + 50);
      const elevation = biome === "Montagnes" ? 9 : biome === "Désert" ? -3 : 0;
      const h = Math.min(SY - 8, Math.floor(14 + fbm(x / 28, z / 28, s) * 14 + m * m * 22 + elevation));
      for (let y = 0; y < h; y++) {
        let b: number = B.STONE;
        if (y === h - 1) b = biome === "Désert" || (!this.biomes && h < 21) ? B.SAND : biome === "Montagnes" ? B.SNOW : B.GRASS;
        else if (y > h - 4) b = biome === "Désert" || (!this.biomes && h < 21) ? B.SAND : B.DIRT;
        this.set(x, y, z, b);
      }
      const treeChance = biome === "Forêt" ? 0.05 : biome === "Plaines" ? 0.012 : 0;
      if (h >= 21 && treeChance > 0 && x > 3 && z > 3 && x < this.size - 4 && z < this.size - 4 && hash(x, z, s + 7) < treeChance) this.tree(x, h, z);
    }
  }
  tree(x: number, y: number, z: number) {
    const t = 4 + Math.floor(hash(x, z, 3) * 3);
    for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      const r = dy > 0 ? 1 : 2;
      if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      if (this.get(x + dx, y + t + dy, z + dz) === B.AIR) this.set(x + dx, y + t + dy, z + dz, B.LEAVES);
    }
    for (let i = 0; i < t; i++) this.set(x, y + i, z, B.WOOD);
  }
}

const DIRS: { n: [number, number, number]; c: [number, number, number][]; shade: number; face: 0 | 1 | 2 }[] = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.8, face: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.8, face: 1 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1, face: 0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.5, face: 2 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.65, face: 1 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.65, face: 1 },
];

export const TILES = 128;
export function buildChunk(w: World, cx: number, cz: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], nor: number[] = [], ind: number[] = [];
  for (let y = 0; y < SY; y++) for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
    const x = cx * CH + lx, z = cz * CH + lz;
    if (x >= w.size || z >= w.size) continue;
    const b = w.get(x, y, z);
    if (b === B.AIR) continue;
    const f = FACES[b];
    if (!f) continue;
    for (const d of DIRS) {
      const nb = w.get(x + d.n[0], y + d.n[1], z + d.n[2]);
      if (!isTransparent(nb) || (nb === b && b !== B.LEAVES)) continue;
      const tile = f[d.face];
      const u0 = tile / TILES, u1 = (tile + 1) / TILES;
      const base = pos.length / 3;
      for (const c of d.c) {
        pos.push(x + c[0], y + c[1], z + c[2]);
        nor.push(d.n[0], d.n[1], d.n[2]);
        col.push(d.shade, d.shade, d.shade);
      }
      uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
      ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  g.computeBoundingSphere();
  return g;
}

export function makeAtlas(): THREE.CanvasTexture {
  const P = 16;
  const cv = document.createElement("canvas");
  cv.width = P * TILES; cv.height = P;
  const ctx = cv.getContext("2d")!;
  let seed = 1234;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const paint = (t: number, fn: (x: number, y: number) => [number, number, number, number?]) => {
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
      const [r, g, b, a = 1] = fn(x, y);
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a})`;
      ctx.fillRect(t * P + x, y, 1, 1);
    }
  };
  const n = (base: [number, number, number], v: number) => { const k = 1 + (rnd() - 0.5) * v; return [base[0] * k, base[1] * k, base[2] * k] as [number, number, number]; };
  paint(0, () => n([96, 160, 58], 0.35));
  paint(1, (_x, y) => (y < 3 + (rnd() < 0.4 ? 1 : 0) ? n([96, 160, 58], 0.3) : n([134, 96, 67], 0.3)));
  paint(2, () => n([134, 96, 67], 0.35));
  paint(3, () => n([128, 128, 128], 0.3));
  paint(4, (x) => (x % 4 === 0 ? n([80, 58, 35], 0.2) : n([110, 82, 50], 0.2)));
  paint(5, (x, y) => { const r = Math.hypot(x - 7.5, y - 7.5); return Math.floor(r) % 3 === 0 ? n([140, 105, 62], 0.1) : n([176, 140, 86], 0.1); });
  paint(6, () => (rnd() < 0.2 ? [0, 0, 0, 0] : n([58, 120, 40], 0.5)));
  paint(7, () => n([222, 208, 150], 0.15));
  paint(8, (_x, y) => (y % 4 === 3 ? n([120, 88, 52], 0.1) : n([170, 128, 78], 0.15)));
  paint(9, (x, y) => (y % 4 === 3 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0 ? n([180, 170, 160], 0.1) : n([150, 62, 50], 0.2)));
  paint(10, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? [220, 235, 240, 1] : [200, 225, 240, 0.15]));
  paint(11, (x, y) => { const r = Math.hypot(x - 7.5, y - 7.5); return r < 3 ? [255, 230, 120] : r < 6 ? n([255, 120, 30], 0.3) : n([70, 50, 40], 0.3); });
  paint(12, (_x, y) => (y < 5 ? n([255, 140, 40], 0.4) : n([80, 60, 45], 0.3)));
  paint(13, () => n([110, 110, 110], 0.6));
  paint(14, (x, y) => (y < 4 ? n([153, 103, 53], 0.18) : x % 4 === 0 ? n([91, 56, 31], 0.2) : n([132, 84, 43], 0.18)));
  paint(15, () => n([235, 242, 248], 0.12));
  for (const block of EXTRA_BLOCKS) {
    const color = Number.parseInt(block.color.slice(1), 16);
    const base: [number, number, number] = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
    paint(block.id, (x, y) => {
      const variation = ((x * 17 + y * 31 + block.id * 13) % 7 - 3) * 0.06;
      const seam = (block.category === "Bois" && x % 5 === 0) || (block.category === "Pierre" && (x + y * 3) % 11 === 0);
      const factor = seam ? 0.55 : 1 + variation;
      return [base[0] * factor, base[1] * factor, base[2] * factor];
    });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  return tex;
}
