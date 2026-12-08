import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_HEIGHT, christmasTreesOn, floorPlan, landingFor, roomGridNow, setFloorLayouts, stairAngle, type InteriorFloor } from '../game/interior';
import { LOOP, STAIR_BAY, STAIR_HOLE } from '../game/layout';
import { CELL, DOOR, STAIR_CENTER, STAIRWELL, type GridSize } from '../game/floor-layout';
import { THEME } from '../game/theme';
import { christmasTree, lightString } from './christmas';
import type { FloorStyle, InteriorConfig } from '../game/interior-style';
import type { DoorMaterial } from '../game/plan-types';
import type { Pack } from '../models/pack';
import { Builder, glowMaterial, solidMaterial } from './build';
import { SwingDoor } from './swingdoor';
import type { Sim } from './Sim';

const HEIGHT = 2.85, WALL = 0.12, TILE = 2.4, POST = 0.16;
/** The top of a door frame: the leaf is 2.3 m and the lintel 8 cm. */
const DOOR_TOP = 2.38;
const PALETTE = {
  upper: { wall: '#527b74', trim: '#e3cf9a', ceiling: '#d8cbb1', light: '#fff6e0', floor: ['#efe7da', '#f8f2e8', '#e3dacb'] },
  basement: { wall: '#4d5964', trim: '#5e5040', ceiling: '#333a43', light: '#c4e0cf', floor: ['#2c2f31', '#353737', '#24272b'] },
} as const;
/** Each floor's mood over the colours an admin chose: upstairs pale and soft (a summer heaven), the cellar nearly black. */
function moodStyle(floor: 'upper' | 'basement', style: FloorStyle): FloorStyle {
  const tone = (hex: string, to: string, k: number) => '#' + new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString();
  return floor === 'upper'
    ? { ...style, wall: tone(style.wall, '#f6f0e6', 0.75), trim: tone(style.trim, '#f3e3b8', 0.5), ceiling: tone(style.ceiling, '#ffffff', 0.85) }
    : { ...style, wall: tone(style.wall, '#0d0c10', 0.4), trim: tone(style.trim, '#1a1512', 0.35), ceiling: tone(style.ceiling, '#050407', 0.55) };
}
/** Signs that every floor has, besides the room names. */
const STAIR_LABELS = ['СХОДИ', 'ВГОРУ', 'ВНИЗ', 'ВИХІД', 'ПІДВАЛ', '1 ПОВЕРХ', '2 ПОВЕРХ'];
/** The opening in the upper floor round the stairs. */
const HOLE_HALF = 0.95, HOLE_FRONT = -12.7;
/** Half the gap in the front rail upstairs. */
const GAP = 0.45;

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
  texture.anisotropy = 4;
  return texture;
}

/** Room names and stair signs on one sheet: one texture, one draw call, any text. */
interface Atlas { texture: THREE.CanvasTexture; index: Map<string, number>; rows: number }
const SIGN_W = 320, SIGN_H = 96, SIGN_COLUMNS = 4;
function plaqueAtlas(labels: string[]): Atlas {
  const list = [...new Set(labels)], rows = Math.max(1, Math.ceil(list.length / SIGN_COLUMNS));
  const canvas = document.createElement('canvas');
  canvas.width = SIGN_COLUMNS * SIGN_W; canvas.height = rows * SIGN_H;
  const ctx = canvas.getContext('2d')!;
  list.forEach((text, index) => {
    const x = (index % SIGN_COLUMNS) * SIGN_W, y = Math.floor(index / SIGN_COLUMNS) * SIGN_H;
    ctx.fillStyle = '#283b37'; ctx.fillRect(x + 4, y + 4, SIGN_W - 8, SIGN_H - 8);
    ctx.strokeStyle = '#d7b26d'; ctx.lineWidth = 5; ctx.strokeRect(x + 9, y + 9, SIGN_W - 18, SIGN_H - 18);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff2d6';
    let size = 44;
    do { ctx.font = `800 ${size}px Nunito, sans-serif`; if (ctx.measureText(text).width <= SIGN_W - 46) break; size -= 2; } while (size > 20);
    ctx.fillText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 2, SIGN_W - 46);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, index: new Map(list.map((label, i) => [label, i])), rows };
}

/** `facing` -1 is a sign meant to be read from the north (the text is turned round, so it is not mirrored). */
interface Plaque { text: string; x: number; y: number; z: number; w: number; h: number; facing?: 1 | -1 }
function plaquesGeometry(items: Plaque[], atlas: Atlas): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const item of items) {
    const index = atlas.index.get(item.text);
    if (index === undefined) continue;
    const col = index % SIGN_COLUMNS, row = Math.floor(index / SIGN_COLUMNS);
    const left = col / SIGN_COLUMNS + 0.004, right = (col + 1) / SIGN_COLUMNS - 0.004, u0 = item.facing === -1 ? right : left, u1 = item.facing === -1 ? left : right;
    const v0 = 1 - (row + 1) / atlas.rows + 0.004, v1 = 1 - row / atlas.rows - 0.004;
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

/** The floor: the 7 x 5 cells, the stairwell's front, and its back, which upstairs has an opening for the stairs. */
function floorSlab(group: THREE.Group, texture: THREE.Texture, hole: boolean, room: GridSize | null): void {
  const mat = new THREE.MeshLambertMaterial({ map: texture, color: '#c8b7a0' });
  const w = STAIRWELL.x1 - STAIRWELL.x0 + WALL * 2, back = STAIRWELL.z0 - 0.1, frontEdge = HOLE_FRONT, front = -10.65;
  // A room of a player is one plain slab: no stairwell in front of it or behind it.
  const rects: [number, number, number, number][] = room ? [[room.cols * CELL + 0.3, room.rows * CELL + 0.3, room.x0 + (room.cols * CELL) / 2, room.z0 + (room.rows * CELL) / 2]] : [[21.3, 15.3, 0, -3], [w, front - frontEdge, 0, (front + frontEdge) / 2]];
  if (room) void 0; else if (hole) { const side = w / 2 - HOLE_HALF; for (const k of [-1, 1]) rects.push([side, frontEdge - back, k * (HOLE_HALF + side / 2), (frontEdge + back) / 2]); } else rects.push([w, frontEdge - back, 0, (frontEdge + back) / 2]);
  const parts = rects.map(([pw, pd, x, z]) => new THREE.PlaneGeometry(pw, pd).rotateX(-Math.PI / 2).translate(x, -0.04, z));
  const geometry = mergeGeometries(parts);
  if (!geometry) throw new Error('Could not build interior floor');
  parts.forEach((part) => part.dispose());
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.receiveShadow = true;
  group.add(mesh);
}

/** A wall block whose wallpaper is laid out in metres, so the pattern is the same size on a short wall and a long one. */
function wallBlock(w: number, h: number, d: number, x: number, z: number, y0 = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y0 + h / 2, z), p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const across = Math.abs(n.getX(i)) > 0.5, top = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, (across ? p.getZ(i) : p.getX(i)) / TILE, (top ? p.getZ(i) : p.getY(i)) / TILE);
  }
  return g;
}

export class InteriorWorld {
  readonly root = new THREE.Group();
  readonly clickables: THREE.Mesh[] = [];
  private groups = new Map<'upper' | 'basement', THREE.Group>();
  private generatedTextures: THREE.Texture[] = [];
  private plaqueMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private padMaterial = new THREE.MeshBasicMaterial({ color: '#38d6ff', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  private rimMaterial = new THREE.MeshBasicMaterial({ color: '#38d6ff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  private currentFloor: InteriorFloor = 'ground';
  /** The flight under the ground floor (seen from the cellar) and the flight above it (seen from the ground floor and from upstairs). */
  private lower = new THREE.Group();
  private upper = new THREE.Group();
  /** What stands at the foot of the stairs on the ground floor only: the shaft above the corridor, the hole down with its rail and pit, the signs. */
  private foot = new THREE.Group();
  private pads = new Map<InteriorFloor, THREE.Object3D>();
  private picks = new Map<InteriorFloor, THREE.Mesh>();
  private doors = new Map<'upper' | 'basement', SwingDoor[]>();
  private atlas: Atlas | null = null;
  private time = 0;
  private glow = 0;

  constructor(private pack: Pack, config: InteriorConfig) {
    this.root.add(this.lower, this.upper, this.foot);
    for (const floor of ['ground', 'upper', 'basement'] as const) {
      const pick = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.4, 1.9), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.set(STAIR_CENTER.x, FLOOR_HEIGHT[floor] + 1.2, STAIR_CENTER.z); pick.userData = { floorPortal: true, floorLayer: floor };
      this.picks.set(floor, pick); this.root.add(pick); this.clickables.push(pick);
    }
    this.apply(config);
  }

  private clear(group: THREE.Object3D): void {
    for (const child of [...group.children]) {
      group.remove(child);
      child.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) if (material !== solidMaterial && material !== glowMaterial && material !== this.plaqueMaterial && material !== this.padMaterial && material !== this.rimMaterial && !(object.userData.keepMaterial)) material.dispose();
      });
    }
  }

  /** The drawing and colours of the floors as they are built now. */
  config!: InteriorConfig;
  apply(config: InteriorConfig, room: GridSize | null = null): void {
    this.config = config;
    for (const group of this.groups.values()) { this.root.remove(group); this.clear(group); }
    for (const pad of this.pads.values()) { this.root.remove(pad); this.clear(pad); }
    this.groups.clear(); this.pads.clear(); this.doors.clear();
    this.generatedTextures.forEach((texture) => texture.dispose());
    this.generatedTextures = [];
    setFloorLayouts(config.layouts, room);
    this.atlas?.texture.dispose();
    this.atlas = plaqueAtlas([...STAIR_LABELS, ...(['upper', 'basement'] as const).flatMap((floor) => Object.values(config.layouts[floor].names))]);
    this.plaqueMaterial.map = this.atlas.texture; this.plaqueMaterial.needsUpdate = true;
    this.buildStaircase();
    for (const floor of ['upper', 'basement'] as const) this.buildFloor(floor, this.pack, config.floors[floor], this.atlas);
    for (const floor of ['ground', 'upper', 'basement'] as const) this.buildPad(floor);
    this.setFloor(this.currentFloor);
  }

  /** The lit area in front of the stairs: a disc and a rim on the floor that glow stronger as the player steps into it. */
  private buildPad(floor: InteriorFloor): void {
    const at = landingFor(floor), pad = new THREE.Group();
    // On the ground floor the whole bay in front of the stairs glows, so both ways on (up on the left, down on the right) are lit.
    const bay = floor === 'ground' && !roomGridNow(), w = (STAIR_BAY.x1 - STAIR_BAY.x0) / 2 - 0.12, d0 = LOOP.wallZ + 0.02 - at.z, d1 = STAIR_BAY.z1 - 0.12 - at.z;
    const rect = (inset: number) => { const r = 0.35 - inset, x0 = -w + inset, x1 = w - inset, z0 = d0 + inset, z1 = d1 - inset, sh = new THREE.Shape();
      sh.moveTo(x0 + r, z0); sh.lineTo(x1 - r, z0); sh.quadraticCurveTo(x1, z0, x1, z0 + r); sh.lineTo(x1, z1 - r); sh.quadraticCurveTo(x1, z1, x1 - r, z1);
      sh.lineTo(x0 + r, z1); sh.quadraticCurveTo(x0, z1, x0, z1 - r); sh.lineTo(x0, z0 + r); sh.quadraticCurveTo(x0, z0, x0 + r, z0); return sh; };
    const ring = () => { const sh = rect(0), inner = rect(0.08); sh.holes.push(new THREE.Path(inner.getPoints(6).reverse())); return sh; };
    // A shape is drawn in x and y; laid flat, its y must become +z, so it is turned the other way round the x axis.
    const disc = new THREE.Mesh(bay ? new THREE.ShapeGeometry(rect(0), 6).rotateX(Math.PI / 2) : new THREE.CircleGeometry(0.75, 40).rotateX(-Math.PI / 2), this.padMaterial);
    const rim = new THREE.Mesh(bay ? new THREE.ShapeGeometry(ring(), 6).rotateX(Math.PI / 2) : new THREE.RingGeometry(0.72, 0.8, 40).rotateX(-Math.PI / 2), this.rimMaterial);
    disc.renderOrder = rim.renderOrder = 3; rim.position.y = 0.002;
    pad.add(disc, rim); pad.position.set(at.x, FLOOR_HEIGHT[floor] + 0.02, at.z);
    this.pads.set(floor, pad); this.root.add(pad);
  }

  private buildFloor(floor: 'upper' | 'basement', pack: Pack, chosen: FloorStyle, atlas: Atlas): void {
    const style = moodStyle(floor, chosen);
    const plan = floorPlan(floor), palette = PALETTE[floor], group = new THREE.Group(), b = new Builder(pack);
    group.name = `interior-${floor}`;
    group.position.y = FLOOR_HEIGHT[floor];
    const floorMap = floorTexture(floor, style.floorTexture), wallpaper = wallpaperTexture(style.wallpaper);
    this.generatedTextures.push(floorMap, wallpaper);
    const room = floor === 'upper' ? roomGridNow() : null;
    floorSlab(group, floorMap, floor === 'upper', room);
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(room ? room.cols * CELL + 0.3 : 21.3, room ? room.rows * CELL + 0.3 : 19.5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: style.ceiling }));
    if (room) shell.position.set(room.x0 + (room.cols * CELL) / 2, HEIGHT, room.z0 + (room.rows * CELL) / 2); else shell.position.set(0, HEIGHT, -4.75);
    // Upstairs is heaven: no ceiling, an always-bright sky and soft clouds over the walls. A player's room keeps its ceiling.
    // (Built after the first screen: it is not needed until somebody goes upstairs.)
    if (floor === 'upper' && !room) void import('./heaven').then(({ heavenSky }) => group.add(heavenSky(HEIGHT))); else group.add(shell);
    const wallMaterial = new THREE.MeshLambertMaterial({ color: style.wall, map: wallpaper });
    // The wall over every doorway, from the top of the door frame to the ceiling: without it the room next door shows through a slot.
    const headers = plan.doors.map((door) => door.axis === 'x' ? wallBlock(DOOR, HEIGHT - DOOR_TOP, WALL, door.center, door.at, DOOR_TOP) : wallBlock(WALL, HEIGHT - DOOR_TOP, DOOR, door.at, door.center, DOOR_TOP));
    const blocks = [...plan.walls.map((wall) => wallBlock(wall.w, HEIGHT, wall.d, wall.x, wall.z)), ...headers];
    const merged = mergeGeometries(blocks);
    // Indoor walls cast the sun's shadow but do not take it: the floors upstairs and the rooms sit under a ceiling, and the shadows of the houses
    // outside fell through it onto the wallpaper as moving squares.
    if (merged) { const mesh = new THREE.Mesh(merged, wallMaterial); mesh.castShadow = true; mesh.receiveShadow = false; group.add(mesh); }
    blocks.forEach((block) => block.dispose());
    for (const wall of plan.walls) {
      if (wall.axis === 'x') b.box(style.trim, wall.w, 0.08, wall.d + 0.02, wall.x, 0.12, wall.z);
      else b.box(style.trim, wall.w + 0.02, 0.08, wall.d, wall.x, 0.12, wall.z);
      // A post at each end of a wall: corners and the jambs of every doorway.
      const [ax, az, ex, ez] = wall.axis === 'x' ? [wall.x - wall.w / 2, wall.z, wall.x + wall.w / 2, wall.z] : [wall.x, wall.z - wall.d / 2, wall.x, wall.z + wall.d / 2];
      // 16 cm, wider than a door frame's post (14 cm deep): two faces in one plane flicker.
      b.box(style.trim, POST, HEIGHT, POST, ax, HEIGHT / 2, az); b.box(style.trim, POST, HEIGHT, POST, ex, HEIGHT / 2, ez);
    }
    // Dado: walnut panelling on both faces of every wall, with a brass rail on top and a brass crown under the ceiling.
    for (const wall of plan.walls) for (const k of [-1, 1]) {
      const long = wall.axis === 'x';
      const [bw, bd, ox, oz] = long ? [wall.w, 0.04, 0, k * (WALL / 2 + 0.02)] : [0.04, wall.d, k * (WALL / 2 + 0.02), 0];
      b.box('#5f3d29', bw, 1.05, bd, wall.x + ox, 0.55, wall.z + oz);
      b.box(palette.trim, long ? wall.w : 0.06, 0.04, long ? 0.06 : wall.d, wall.x + ox, 1.1, wall.z + oz);
      b.box(palette.trim, long ? wall.w : 0.06, 0.06, long ? 0.06 : wall.d, wall.x + ox, HEIGHT - 0.04, wall.z + oz);
    }
    // The brass crown runs on over each doorway's header.
    for (const door of plan.doors) for (const k of [-1, 1]) {
      if (door.axis === 'x') b.box(palette.trim, DOOR, 0.06, 0.06, door.center, HEIGHT - 0.04, door.at + k * (WALL / 2 + 0.02));
      else b.box(palette.trim, 0.06, 0.06, DOOR, door.at + k * (WALL / 2 + 0.02), HEIGHT - 0.04, door.center);
    }
    // Every doorway has a door that stands shut until somebody takes the handle, as at the entrance.
    const leaves: DoorMaterial[] = floor === 'upper' ? ['wood', 'glass', 'oak', 'frosted'] : ['oak', 'metal', 'wood'], swing: SwingDoor[] = [];
    plan.doors.forEach((door, i) => {
      const leaf = new SwingDoor({ id: `${floor}-${i}`, label: '', axis: door.axis, at: door.at, from: door.center - 0.6, to: door.center + 0.6, h: 2.3 }, leaves[i % leaves.length]);
      group.add(leaf.root); swing.push(leaf);
    });
    this.doors.set(floor, swing);
    for (const prop of plan.props) b.model(prop.model, prop.x, prop.y ?? 0, prop.z, prop.yaw);
    if (THEME.christmas) {
      for (const t of christmasTreesOn(floor)) christmasTree(b, t.x, t.z, 2.1);
      for (const wall of plan.walls) if (wall.length >= 1.5) {
        const h = wall.length / 2, [ax, az, ex, ez] = wall.axis === 'x' ? [wall.x - h, wall.z, wall.x + h, wall.z] : [wall.x, wall.z - h, wall.x, wall.z + h];
        lightString(b, [ax, HEIGHT - 0.3, az], [ex, HEIGHT - 0.3, ez], 3, 0.15);
      }
    }
    // The stairwell opening upstairs gets a brass balustrade round its open sides.
    if (floor === 'upper' && !room) {
      const z = HOLE_FRONT, x = HOLE_HALF, rail = (a: THREE.Vector3Tuple, c: THREE.Vector3Tuple) => b.rod(palette.trim, a, c, 0.025);
      // The front rail has a gap in the middle: the top step is there, and people walk through it onto the floor.
      rail([-x, 1, z], [-GAP, 1, z]); rail([GAP, 1, z], [x, 1, z]); rail([-x, 1, z], [-x, 1, -14.4]); rail([x, 1, z], [x, 1, -14.4]);
      for (const [px, pz] of [[-x, z], [-GAP, z], [GAP, z], [x, z], [-x, -13.5], [x, -13.5]]) b.cyl(palette.trim, 0.03, 0.03, 1, px, 0.5, pz, 6);
    }
    // Signs: every room's name on its north wall, and the stairs' own on the stairwell's door wall.
    const cellOf = (col: number, row: number) => plan.rooms.find((p) => p.col === col && p.row === row)!;
    const signs: Plaque[] = plan.names.map(({ col, row, text }) => { const cell = cellOf(col, row); return { text, x: cell.x, y: 2.55, z: cell.z - 1.4 + 0.08, w: 1.25, h: 0.375, facing: 1 }; });
    const door = STAIRWELL.z1 - WALL / 2 - 0.02;
    if (room) signs.push({ text: 'ВИХІД', x: room.x0 + (room.cols * CELL) / 2, y: 2.3, z: room.z0 + room.rows * CELL - 0.08, w: 1.25, h: 0.375, facing: -1 });
    else signs.push({ text: 'СХОДИ', x: 0, y: 2.55, z: door, w: 1.25, h: 0.375, facing: -1 }, floor === 'upper' ? { text: 'ВНИЗ', x: -1, y: 1.75, z: door, w: 0.8, h: 0.24, facing: -1 } : { text: 'ВГОРУ', x: 1, y: 1.75, z: door, w: 0.8, h: 0.24, facing: -1 });
    group.add(new THREE.Mesh(plaquesGeometry(signs, atlas), this.plaqueMaterial));

    // Upstairs the light comes from the open sky; a room of a player keeps its ceiling lamp and pendants (a chandelier in the grand ones).
    // The cellar has only a weak amber bulb hanging in each named room, and the stairwell's: enough to find the way, not to feel safe.
    if (floor === 'upper' && roomGridNow()) for (const room of plan.rooms) { b.box(palette.light, 0.7, 0.04, 0.7, room.x, HEIGHT - 0.04, room.z, true); b.box(palette.trim, 0.8, 0.03, 0.8, room.x, HEIGHT - 0.075, room.z); }
    if (floor === 'basement') for (const { col, row } of plan.names) {
      const at = cellOf(col, row);
      b.rod('#1a1512', [at.x, HEIGHT, at.z], [at.x, HEIGHT - 0.6, at.z], 0.01); b.box('#a87a3c', 0.09, 0.12, 0.09, at.x, HEIGHT - 0.66, at.z, true);
    }
    if (floor === 'upper' && roomGridNow()) for (const { col, row, text } of plan.names) {
      const at = cellOf(col, row), light = /Салон|Бібліотека/.test(text) ? 'library-chandelier' : 'globe-pendant';
      b.model(light, at.x, HEIGHT - (light === 'library-chandelier' ? 1.05 : 0.8), at.z);
      b.box(palette.light, 0.12, 0.08, 0.12, at.x, 1.98, at.z, true);
    }
    b.build(group, false);
    this.root.add(group); this.groups.set(floor, group);
  }

  /** The spiral stairs, one flight below the ground floor and one above, with their rail; on the ground floor also the shaft, the hole down and the signs.
   *  Low-poly on purpose: flat colours, chunky treads with a brass nosing, a six-sided column, one lamp and one big sign a floor. */
  private buildStaircase(): void {
    for (const g of [this.lower, this.upper, this.foot]) this.clear(g);
    const cx = STAIR_CENTER.x, cz = STAIR_CENTER.z, total = 32, rise = 7.6 / total, R = 0.83, lowerB = new Builder(this.pack), upperB = new Builder(this.pack), footB = new Builder(this.pack);
    const tread = ['#7d5536', '#6c472d'], nosing = '#c79a4e', column = '#4a3a33';
    for (let i = 0; i < total; i++) {
      // Each step lies at the angle its height has on the way (`stairAngle`), so a floor's top step is due south, where people step on and off.
      // The tread's local x runs out from the column and its local z points up the flight; the nosing is on the edge facing down it.
      const b = i < total / 2 ? lowerB : upperB, top = -3.8 + (i + 1) * rise - 0.01, a = stairAngle(top + 0.01), a2 = a + Math.PI / 8;
      const at = (g: THREE.BufferGeometry) => g.rotateY(-a).translate(cx + Math.cos(a) * 0.465, top, cz + Math.sin(a) * 0.465);
      b.add(at(new THREE.BoxGeometry(0.74, 0.16, 0.38).translate(0, -0.08, 0)), tread[i % 2]);
      b.add(at(new THREE.BoxGeometry(0.74, 0.035, 0.05).translate(0, -0.0175, -0.17)), nosing);
      // A bracket under the outer end, so the tread does not float.
      b.add(at(new THREE.BoxGeometry(0.06, 0.12, 0.2).translate(0.3, -0.22, 0)), column);
      if (top + rise + 0.8 < 3.9) {
        b.rod('#a98651', [cx + Math.cos(a) * (R - 0.03), top + 0.8, cz + Math.sin(a) * (R - 0.03)], [cx + Math.cos(a2) * (R - 0.03), top + rise + 0.8, cz + Math.sin(a2) * (R - 0.03)], 0.035);
        if (i % 2 === 0) b.rod('#5a4436', [cx + Math.cos(a) * (R - 0.03), top, cz + Math.sin(a) * (R - 0.03)], [cx + Math.cos(a) * (R - 0.03), top + 0.8, cz + Math.sin(a) * (R - 0.03)], 0.02);
      }
    }
    lowerB.cyl(column, 0.15, 0.2, 3.8, cx, -1.9, cz, 6); upperB.cyl(column, 0.15, 0.2, 3.8, cx, 1.9, cz, 6);
    // Upstairs the column goes on to the ceiling: ending at the floor it stood in the hole as a stump.
    upperB.cyl(column, 0.15, 0.15, HEIGHT - 0.05, cx, 3.8 + (HEIGHT - 0.05) / 2, cz, 6);
    // A flat landing at every floor's level, flush with the floor, from the foot step out to the floor's edge: the flights meet on it,
    // so a floor is a clear stop on the way and never a step in the air over the hole.
    for (const [b, y] of [[lowerB, -3.8], [footB, 0], [upperB, 3.8]] as const) {
      const z0 = cz + 0.2, z1 = cz + 0.95;
      b.box(tread[0], 0.92, 0.06, z1 - z0, cx, y - 0.03, (z0 + z1) / 2);
      b.box(nosing, 0.92, 0.035, 0.05, cx, y + 0.005, z0 + 0.025);
    }
    // A collar where the column meets each floor.
    for (const [b, y] of [[lowerB, -3.8], [lowerB, -0.02], [upperB, 0.02], [upperB, 3.8]] as const) b.cyl(nosing, 0.26, 0.26, 0.08, cx, y + (y > 0 ? -0.04 : 0.04), cz, 6);
    // A pipe up the cellar stairwell's north-east corner, with brackets: down there the shaft is a service way, not a hall.
    // (Not on the flight above: that one is also seen from the ground floor's corridor, where the pipe would stand loose in the way.)
    const { x0, x1, z0, z1 } = STAIRWELL, px = x1 - 0.2, pz = z0 + 0.2;
    lowerB.cyl('#6f7d82', 0.045, 0.045, 3.8, px, -1.9, pz, 6);
    for (const y of [0.9, 2.5]) lowerB.box('#3b4246', 0.14, 0.05, 0.14, px, -3.8 + y, pz);
    // One lamp a floor on the north wall: warm upstairs, a dim amber bulb in the cellar.
    for (const [b, y, glow] of [[lowerB, -3.8, '#8a6a3a'], [upperB, 3.8, '#ffd9a0']] as const) {
      b.box('#2b2622', 0.34, 0.06, 0.16, -0.75, y + 2.3, z0 + 0.12); b.box(glow, 0.26, 0.14, 0.12, -0.75, y + 2.2, z0 + 0.14, true);
    }
    // The shaft between the cellar's ceiling and the ground floor: walking the stairs, the lens passes through it and would see the sky.
    const gap = FLOOR_HEIGHT.basement + HEIGHT, gh = -gap, gy = gap / 2;
    lowerB.box('#3a3f46', WALL, gh, z1 - z0, x0, gy, (z0 + z1) / 2); lowerB.box('#3a3f46', WALL, gh, z1 - z0, x1, gy, (z0 + z1) / 2);
    lowerB.box('#3a3f46', x1 - x0, gh, WALL, 0, gy, z0); lowerB.box('#3a3f46', x1 - x0, gh, WALL, 0, gy, z1);
    lowerB.build(this.lower, false); upperB.build(this.upper, false);
    // A big floor sign on the north wall at every level, read on the way past.
    this.lower.add(new THREE.Mesh(plaquesGeometry([{ text: 'ПІДВАЛ', x: 0.45, y: -3.8 + 2.25, z: z0 + 0.1, w: 0.9, h: 0.27, facing: 1 }], this.atlas ?? plaqueAtlas(STAIR_LABELS)), this.plaqueMaterial));
    this.upper.add(new THREE.Mesh(plaquesGeometry([{ text: '2 ПОВЕРХ', x: 0.45, y: 3.8 + 2.25, z: z0 + 0.1, w: 0.9, h: 0.27, facing: 1 }], this.atlas ?? plaqueAtlas(STAIR_LABELS)), this.plaqueMaterial));
    // On the ground floor the stairs rise through a hole in the corridor's ceiling into a dark shaft; east of the foot the floor is open over the flight down.
    const c = LOOP.corridor, d = c.z1 - c.z0, mid = (c.z0 + c.z1) / 2, wallZ = c.z1 + 0.05;
    // The shaft is tall enough for the lens to look down on the hero from inside it (Stage keeps the lens under 5.2 m here).
    // Nothing else is drawn above the ground floor's ceiling, so its height costs nothing.
    for (const x of [-1, 1]) footB.box('#2b2230', 0.1, 2.75, d, x, 4.075, mid);
    for (const z of [c.z0 - 0.05, wallZ]) footB.box('#2b2230', 2.1, 2.75, 0.1, 0, 4.075, z);
    footB.box('#2b2230', 2.1, 0.1, d + 0.1, 0, 5.45, mid);
    // The hole over the flight down (east of the foot): a brass edge and rail round it, open only at the foot, where the first step down is.
    // Under it a dark pit holds the flight, so through the hole one sees the steps going down and the cellar's lamp, not the void.
    const [h0, h1] = [STAIR_HOLE.x0, STAIR_HOLE.x1], hz0 = c.z0, hz1 = c.z1, pit = '#4f4856', rail = '#c79a4e';
    footB.box(rail, 0.04, 0.03, hz1 - hz0, h1 + 0.02, 0.005, mid); footB.box(rail, 0.04, 0.03, -13.75 - hz0, h0 - 0.02, 0.005, (hz0 - 13.75) / 2);
    footB.rod(rail, [h1 + 0.03, 0.95, hz0 + 0.05], [h1 + 0.03, 0.95, hz1 - 0.05], 0.03); footB.rod(rail, [h0 - 0.03, 0.95, hz0 + 0.05], [h0 - 0.03, 0.95, -13.78], 0.03);
    for (const [x, z] of [[h1 + 0.03, hz0 + 0.08], [h1 + 0.03, mid], [h1 + 0.03, hz1 - 0.08], [h0 - 0.03, hz0 + 0.08], [h0 - 0.03, -13.8]]) footB.cyl(rail, 0.025, 0.025, 0.95, x, 0.475, z, 6);
    const deep = -FLOOR_HEIGHT.basement, py = FLOOR_HEIGHT.basement / 2;
    footB.box(pit, 2.5, 0.05, hz1 - hz0, -0.25, FLOOR_HEIGHT.basement - 0.03, mid);
    footB.box(pit, 0.06, deep, hz1 - hz0, h1 + 0.06, py, mid); footB.box(pit, 0.06, deep, hz1 - hz0, -1.5, py, mid);
    for (const z of [hz0 - 0.02, hz1 + 0.02]) footB.box(pit, 2.5, deep, 0.06, -0.25, py, z);
    // A cool lamp on the pit's east wall, the cellar's light coming up: the hole reads as a way down, not a gap.
    for (const y of [-0.7, -2.4]) { footB.box('#2b2622', 0.06, 0.08, 0.34, h1 + 0.02, y + 0.1, mid); footB.box('#a9dcec', 0.05, 0.12, 0.26, h1 + 0.0, y, mid, true); }
    footB.box('#2b2622', 0.34, 0.06, 0.16, -0.75, 2.6, c.z0 + 0.1); footB.box('#ffe7b8', 0.26, 0.14, 0.12, -0.75, 2.5, c.z0 + 0.12, true);
    footB.build(this.foot, false);
    this.foot.add(new THREE.Mesh(plaquesGeometry([
      { text: 'СХОДИ', x: 0, y: 2.3, z: STAIR_BAY.z1 - 0.03, w: 1.25, h: 0.375, facing: -1 },
      { text: '1 ПОВЕРХ', x: 0.45, y: 2.25, z: c.z0 + 0.03, w: 0.9, h: 0.27, facing: 1 },
      { text: 'ВГОРУ', x: -0.85, y: 1.75, z: STAIR_BAY.z1 - 0.03, w: 0.8, h: 0.24, facing: -1 },
      { text: 'ВНИЗ', x: 0.85, y: 1.75, z: STAIR_BAY.z1 - 0.03, w: 0.8, h: 0.24, facing: -1 },
    ], this.atlas ?? plaqueAtlas(STAIR_LABELS)), this.plaqueMaterial));
  }

  setFloor(floor: InteriorFloor): void {
    this.currentFloor = floor;
    this.lower.visible = floor === 'basement' || floor === 'ground'; this.upper.visible = floor === 'upper' || floor === 'ground'; this.foot.visible = floor === 'ground';
    for (const [id, pad] of this.pads) pad.visible = id === floor;
    for (const [id, group] of this.groups) group.visible = id === floor;
    for (const mesh of this.clickables) mesh.visible = mesh.userData.floorLayer === floor;
  }

  /** Per frame: the pad in front of the stairs glows, and the doors of the floor the player is on swing for whoever holds a handle. */
  update(dt: number, floor: InteriorFloor, near: boolean, people: Sim[]): void {
    this.time += dt;
    this.glow += ((near ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 8));
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    this.padMaterial.opacity = 0.14 + this.glow * (0.2 + 0.14 * pulse);
    this.rimMaterial.opacity = 0.4 + this.glow * (0.3 + 0.3 * pulse);
    if (floor === 'upper' || floor === 'basement') for (const door of this.doors.get(floor) ?? []) door.update(dt, people, null, matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
}
