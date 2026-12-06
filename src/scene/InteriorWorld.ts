import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_HEIGHT, STAIR_LANDING, christmasTreesOn, floorPlan, type InteriorFloor } from '../game/interior';
import { THEME } from '../game/theme';
import { christmasTree, lightString } from './christmas';
import type { FloorStyle, InteriorConfig } from '../game/interior-style';
import type { DoorMaterial } from '../game/plan-types';
import type { Pack } from '../models/pack';
import { Builder, glowMaterial, solidMaterial } from './build';
import { buildDoor } from './doors';

const HEIGHT = 2.85, WALL = 0.12, PLAQUE_COLUMNS = 4, PLAQUE_ROWS = 3, PLAQUE_SIZE = 256;
const PALETTE = {
  upper: { wall: '#527b74', trim: '#c79a4e', ceiling: '#d8cbb1', light: '#ffe2a8', floor: ['#927654', '#a88a64', '#786148'] },
  basement: { wall: '#4d5964', trim: '#b08c54', ceiling: '#333a43', light: '#c4e0cf', floor: ['#62686b', '#777977', '#51565d'] },
} as const;
const PLAQUE_LABELS = [
  'Бібліотека', 'Зала відпочинку', 'Гостьова', 'Кабінет',
  'Винний льох', 'Сховище', 'Комора', 'Стара шахта',
  'СХОДИ', 'ВГОРУ', 'У ПІДВАЛ',
];
const PLAQUE_INDEX = new Map(PLAQUE_LABELS.map((label, index) => [label, index]));

function floorTexture(floor: 'upper' | 'basement', kind: FloorStyle['floorTexture']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!, colors = PALETTE[floor].floor, base = floor === 'upper' ? '#463a32' : '#373d43';
  ctx.fillStyle = base; ctx.fillRect(0, 0, c.width, c.height);
  if (kind === 'oak') {
    for (let row = 0; row < 8; row++) for (let col = -1; col < 3; col++) {
      const x = col * 64 + (row % 2) * 32, y = row * 16, k = Math.abs(Math.sin(col * 21.3 + row * 71.9) * 43758.5) % 1;
      ctx.fillStyle = colors[Math.floor(k * colors.length)]; ctx.fillRect(x + 1, y + 1, 62, 14);
      ctx.fillStyle = 'rgba(255,235,190,0.12)'; ctx.fillRect(x + 1, y + 1, 62, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 1, y + 13, 62, 2);
    }
  } else if (kind === 'checker') {
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      ctx.fillStyle = colors[(row + col) % colors.length]; ctx.fillRect(col * 16, row * 16, 16, 16);
    }
  } else {
    for (let row = 0; row < 8; row++) for (let col = -1; col < 9; col++) {
      const x = col * 16 + (row % 2) * 8, y = row * 16, k = Math.abs(Math.sin(col * 21.3 + row * 71.9) * 43758.5) % 1;
      ctx.fillStyle = colors[Math.floor(k * colors.length)]; ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = 'rgba(255,235,190,0.12)'; ctx.fillRect(x + 1, y + 1, 14, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 1, y + 13, 14, 2);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 2;
  return texture;
}

/** Wallpaper in flat tones of white, so the floor's wall colour tints it: bands, lattice, raised panels, or plaster blocks. */
function wallpaperTexture(kind: FloorStyle['wallpaper']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  if (kind === 'stripe') {
    for (let x = 0; x < 128; x += 32) { ctx.fillStyle = '#dedede'; ctx.fillRect(x + 16, 0, 16, 128); ctx.fillStyle = '#c4c4c4'; ctx.fillRect(x + 14, 0, 2, 128); ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x + 4, 0, 2, 128); }
  } else if (kind === 'diamond') {
    for (let y = -64; y < 192; y += 32) for (let x = -64; x < 192; x += 32) {
      ctx.fillStyle = '#e6e6e6'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y); ctx.lineTo(x, y + 14); ctx.lineTo(x - 14, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cfcfcf'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f7f7f7'; ctx.fillRect(x + 14, y + 14, 4, 4);
    }
  } else if (kind === 'panel') {
    for (let x = 0; x < 128; x += 64) {
      ctx.fillStyle = '#ececec'; ctx.fillRect(x + 6, 6, 52, 116);
      ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.moveTo(x + 6, 6); ctx.lineTo(x + 58, 6); ctx.lineTo(x + 50, 14); ctx.lineTo(x + 14, 14); ctx.lineTo(x + 14, 114); ctx.lineTo(x + 6, 122); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cdcdcd'; ctx.beginPath(); ctx.moveTo(x + 58, 6); ctx.lineTo(x + 58, 122); ctx.lineTo(x + 6, 122); ctx.lineTo(x + 14, 114); ctx.lineTo(x + 50, 114); ctx.lineTo(x + 50, 14); ctx.closePath(); ctx.fill();
    }
  } else {
    for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
      const x = col * 32 + (row % 2) * 16, y = row * 16, k = Math.abs(Math.sin(col * 12.9 + row * 78.2) * 43758.5) % 1;
      ctx.fillStyle = k < 0.33 ? '#f6f6f6' : k < 0.66 ? '#ececec' : '#e2e2e2'; ctx.fillRect(x + 1, y + 1, 30, 14);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1.6);
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 4;
  return texture;
}

function plaqueAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = PLAQUE_COLUMNS * PLAQUE_SIZE; canvas.height = PLAQUE_ROWS * PLAQUE_SIZE;
  const ctx = canvas.getContext('2d')!;
  PLAQUE_LABELS.forEach((text, index) => {
    const x = (index % PLAQUE_COLUMNS) * PLAQUE_SIZE, y = Math.floor(index / PLAQUE_COLUMNS) * PLAQUE_SIZE;
    ctx.fillStyle = '#283b37'; ctx.fillRect(x + 8, y + 8, PLAQUE_SIZE - 16, PLAQUE_SIZE - 16);
    ctx.strokeStyle = '#d7b26d'; ctx.lineWidth = 8; ctx.strokeRect(x + 14, y + 14, PLAQUE_SIZE - 28, PLAQUE_SIZE - 28);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff2d6';
    let size = 38;
    do { ctx.font = `800 ${size}px Nunito, sans-serif`; if (ctx.measureText(text).width <= PLAQUE_SIZE - 42) break; size -= 2; } while (size > 20);
    ctx.fillText(text, x + PLAQUE_SIZE / 2, y + PLAQUE_SIZE / 2, PLAQUE_SIZE - 42);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

interface Plaque { text: string; x: number; y: number; z: number; w: number; h: number }
function plaquesGeometry(items: Plaque[]): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const item of items) {
    const index = PLAQUE_INDEX.get(item.text);
    if (index === undefined) throw new Error(`Unknown interior plaque: ${item.text}`);
    const col = index % PLAQUE_COLUMNS, row = Math.floor(index / PLAQUE_COLUMNS);
    const u0 = col / PLAQUE_COLUMNS + 0.025, u1 = (col + 1) / PLAQUE_COLUMNS - 0.025;
    const v0 = 1 - (row + 1) / PLAQUE_ROWS + 0.025, v1 = 1 - row / PLAQUE_ROWS - 0.025;
    const x0 = item.x - item.w / 2, x1 = item.x + item.w / 2, y0 = item.y - item.h / 2, y1 = item.y + item.h / 2, n = positions.length / 3;
    positions.push(x0, y0, item.z, x1, y0, item.z, x1, y1, item.z, x0, y1, item.z);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function floorSlab(group: THREE.Group, texture: THREE.Texture): void {
  const mat = new THREE.MeshLambertMaterial({ map: texture, color: '#c8b7a0' });
  const parts = [[21.3, 15.3, 0, -3], [10.2, 4.2, -6.15, -12.6], [10.2, 4.2, 6.15, -12.6]].map(([w, d, x, z]) =>
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, -0.04, z));
  const geometry = mergeGeometries(parts);
  if (!geometry) throw new Error('Could not build interior floor');
  parts.forEach((part) => part.dispose());
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.receiveShadow = true;
  group.add(mesh);
}

export class InteriorWorld {
  readonly root = new THREE.Group();
  readonly clickables: THREE.Mesh[] = [];
  private groups = new Map<'upper' | 'basement', THREE.Group>();
  private floorPicks = new Map<'upper' | 'basement', THREE.Mesh>();
  private generatedTextures: THREE.Texture[] = [];
  private plaqueMaterial = new THREE.MeshBasicMaterial({ map: plaqueAtlas(), side: THREE.DoubleSide });
  private currentFloor: InteriorFloor = 'ground';
  private lower = new THREE.Group();
  private upper = new THREE.Group();
  private plaques: THREE.Mesh[] = [];

  constructor(private pack: Pack, config: InteriorConfig) {
    this.buildStaircase(pack);
    this.apply(config);
  }

  apply(config: InteriorConfig): void {
    for (const group of this.groups.values()) {
      for (const pick of this.floorPicks.values()) if (pick.parent === group) group.remove(pick);
      this.root.remove(group);
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) if (material !== solidMaterial && material !== glowMaterial && material !== this.plaqueMaterial) material.dispose();
      });
    }
    this.groups.clear();
    this.generatedTextures.forEach((texture) => texture.dispose());
    this.generatedTextures = [];
    for (const floor of ['upper', 'basement'] as const) this.buildFloor(floor, this.pack, config.floors[floor], config.furniture);
    this.setFloor(this.currentFloor);
  }

  private buildFloor(floor: 'upper' | 'basement', pack: Pack, style: FloorStyle, furniture: Record<string, string>): void {
    const plan = floorPlan(floor), palette = PALETTE[floor], group = new THREE.Group(), b = new Builder(pack);
    group.name = `interior-${floor}`;
    group.position.y = FLOOR_HEIGHT[floor];
    const floorMap = floorTexture(floor, style.floorTexture), wallpaper = wallpaperTexture(style.wallpaper);
    this.generatedTextures.push(floorMap, wallpaper);
    floorSlab(group, floorMap);
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(21.3, 19.5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: style.ceiling }));
    shell.position.set(0, HEIGHT, -4.75); group.add(shell);
    const wallMaterial = new THREE.MeshLambertMaterial({ color: style.wall, map: wallpaper });
    const addWall = (w: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, HEIGHT, WALL).translate(x, HEIGHT / 2, z), wallMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    for (const wall of plan.walls) {
      if (wall.axis === 'x') addWall(wall.w, wall.x, wall.z);
      else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(wall.w, HEIGHT, wall.d).translate(wall.x, HEIGHT / 2, wall.z), wallMaterial);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (wall.axis === 'x') b.box(style.trim, wall.w, 0.08, wall.d + 0.02, wall.x, 0.12, wall.z);
      else b.box(style.trim, wall.w + 0.02, 0.08, wall.d, wall.x, 0.12, wall.z);
    }
    // Dado: walnut panelling on both faces of every wall, with a brass rail on top and a brass crown under the ceiling.
    for (const wall of plan.walls) for (const k of [-1, 1]) {
      const long = wall.axis === 'x';
      const [bw, bd, ox, oz] = long ? [wall.w, 0.04, 0, k * (WALL / 2 + 0.02)] : [0.04, wall.d, k * (WALL / 2 + 0.02), 0];
      b.box('#5f3d29', bw, 1.05, bd, wall.x + ox, 0.55, wall.z + oz);
      b.box(palette.trim, long ? wall.w : 0.06, 0.04, long ? 0.06 : wall.d, wall.x + ox, 1.1, wall.z + oz);
      b.box(palette.trim, long ? wall.w : 0.06, 0.06, long ? 0.06 : wall.d, wall.x + ox, HEIGHT - 0.04, wall.z + oz);
    }
    // Every doorway gets a door in its own material, slid back against the wall beside the opening.
    const leaves: DoorMaterial[] = floor === 'upper' ? ['wood', 'glass', 'oak', 'frosted'] : ['oak', 'metal', 'wood'];
    plan.doors.forEach((door, i) => {
      const vertical = door.axis === 'z', leaf = buildDoor({ id: `${floor}-${i}`, label: '', axis: door.axis, at: door.at, from: door.center - 0.6, to: door.center + 0.6, h: 2.3 }, leaves[i % leaves.length]);
      if (vertical) { leaf.position.set(door.at, 0, door.center); leaf.rotation.y = -Math.PI / 2; } else leaf.position.set(door.center, 0, door.at);
      group.add(leaf);
    });
    for (const room of plan.rooms) {
      b.box(style.trim, 0.14, HEIGHT, 0.14, room.x - 1.42, HEIGHT / 2, room.z - 1.42);
      b.box(style.trim, 0.14, HEIGHT, 0.14, room.x + 1.42, HEIGHT / 2, room.z + 1.42);
    }
    for (const x of [-0.72, 0.72]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(WALL, HEIGHT, 3.9).translate(x, HEIGHT / 2, -12.55), wallMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const prop of plan.props) b.model(furniture[prop.id] ?? prop.model, prop.x, 0, prop.z, prop.yaw);
    if (THEME.christmas) {
      for (const t of christmasTreesOn(floor)) christmasTree(b, t.x, t.z, 2.1);
      for (const wall of plan.walls) if (wall.length >= 1.5) {
        const h = wall.length / 2, [ax, az, ex, ez] = wall.axis === 'x' ? [wall.x - h, wall.z, wall.x + h, wall.z] : [wall.x, wall.z - h, wall.x, wall.z + h];
        lightString(b, [ax, HEIGHT - 0.3, az], [ex, HEIGHT - 0.3, ez], 3, 0.15);
      }
    }

    const roomSigns = floor === 'upper'
      ? [[3, 1, 'Бібліотека'], [5, 3, 'Зала відпочинку'], [1, 4, 'Гостьова'], [5, 0, 'Кабінет']]
      : [[3, 1, 'Винний льох'], [5, 3, 'Сховище'], [1, 4, 'Комора'], [5, 0, 'Стара шахта']];
    const signItems = roomSigns.map(([col, row, text]) => {
      const cell = plan.rooms.find((p) => p.col === col && p.row === row)!;
      return { text: String(text), x: cell.x, y: 2.25, z: cell.z - 1.4, w: 1.25, h: 0.32 };
    });
    signItems.push({ text: 'СХОДИ', x: 0, y: 2, z: STAIR_LANDING.z + 0.25, w: 1.25, h: 0.32 });
    group.add(new THREE.Mesh(plaquesGeometry(signItems), this.plaqueMaterial));

    // Every room has a warm ceiling lamp, so no cell is dark; the bigger rooms below also hang a pendant.
    for (const room of plan.rooms) { b.box(palette.light, 0.7, 0.04, 0.7, room.x, HEIGHT - 0.04, room.z, true); b.box(palette.trim, 0.8, 0.03, 0.8, room.x, HEIGHT - 0.075, room.z); }
    for (const [col, row] of [[3, 1], [5, 3], [1, 4], [5, 0], [1, 1]] as const) {
      const at = plan.rooms.find((p) => p.col === col && p.row === row)!;
      const light = floor === 'upper' && col === 3 && row === 1 ? 'library-chandelier' : 'globe-pendant';
      b.model(light, at.x, HEIGHT - (light === 'library-chandelier' ? 1.05 : 0.8), at.z);
      b.box(palette.light, 0.12, 0.08, 0.12, at.x, 1.98, at.z, true);
    }
    b.build(group, false);

    let pick = this.floorPicks.get(floor);
    if (!pick) {
      pick = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.4, 0.42), new THREE.MeshBasicMaterial({ visible: false }));
      this.floorPicks.set(floor, pick);
      this.clickables.push(pick);
    }
    pick.position.set(0, 1.2, STAIR_LANDING.z); pick.userData = { floorPortal: floor, targetFloor: floor, floorLayer: floor };
    group.add(pick);
    this.root.add(group); this.groups.set(floor, group);
  }

  private buildStaircase(pack: Pack): void {
    const cx = STAIR_LANDING.x, cz = STAIR_LANDING.z, total = 32, rise = 7.6 / total, lowerB = new Builder(pack), upperB = new Builder(pack);
    for (let i = 0; i < total; i++) {
      const b = i < total / 2 ? lowerB : upperB;
      const a = i / total * Math.PI * 4, r = 0.52, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      b.box(i % 2 ? '#68442f' : '#795336', 1.15, 0.14, 0.34, x, -3.8 + (i + 0.5) * rise, z);
      b.rod('#a98651', [cx + Math.cos(a) * 0.98, -3.8 + (i + 0.5) * rise + 0.75, cz + Math.sin(a) * 0.98], [cx + Math.cos(a + Math.PI * 4 / total) * 0.98, -3.8 + (i + 1.5) * rise + 0.75, cz + Math.sin(a + Math.PI * 4 / total) * 0.98], 0.035);
    }
    lowerB.cyl('#553c2e', 0.12, 0.18, 3.8, cx, -1.9, cz, 12); upperB.cyl('#553c2e', 0.12, 0.18, 3.8, cx, 1.9, cz, 12);
    // The flight below the ground floor belongs to the cellar and the flight above it to the upper floor: from the ground floor no stair is drawn at all.
    lowerB.build(this.lower, false); upperB.build(this.upper, false); this.root.add(this.lower, this.upper);
    for (const [floor, x] of [['ground', -0.38], ['ground', 0.38], ['upper', 0], ['basement', 0]] as const) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.3, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
      mesh.position.set(x, FLOOR_HEIGHT[floor] + 1.15, cz - 0.55);
      mesh.userData = { floorPortal: true, floorLayer: floor };
      this.root.add(mesh); this.clickables.push(mesh);
    }
    const stairUp = new THREE.Mesh(plaquesGeometry([{ text: 'ВГОРУ', x: -0.4, y: 2.1, z: cz - 0.35, w: 0.7, h: 0.28 }]), this.plaqueMaterial);
    const stairDown = new THREE.Mesh(plaquesGeometry([{ text: 'У ПІДВАЛ', x: 0.4, y: 2.1, z: cz - 0.35, w: 0.9, h: 0.28 }]), this.plaqueMaterial);
    this.plaques = [stairUp, stairDown]; this.root.add(stairUp, stairDown);
  }

  setFloor(floor: InteriorFloor): void {
    this.currentFloor = floor;
    this.lower.visible = floor === 'basement'; this.upper.visible = floor === 'upper';
    for (const p of this.plaques) p.visible = floor === 'ground';
    for (const [id, group] of this.groups) group.visible = id === floor;
    for (const mesh of this.clickables) mesh.visible = mesh.userData.floorLayer === floor;
  }
}
