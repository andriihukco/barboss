import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLIGHTS, FLIGHT_WIDTH, FLOOR_HEIGHT, christmasTreesOn, floorPlan, landingFor, roomGridNow, setFloorLayouts, type Flight, type InteriorFloor } from '../game/interior';
import { LOOP, STAIR_BAY } from '../game/layout';
import { CELL, DOOR, STAIRWELL, type GridSize } from '../game/floor-layout';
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
const STAIR_LABELS = ['СХОДИ', 'ВГОРУ', 'ВНИЗ', 'ВИХІД', 'ПІДВАЛ', '2 ПОВЕРХ'];
/** The opening in the upper floor over the flight down: its half width and its front edge. */
const HOLE_HALF = 0.45, HOLE_FRONT = -12.7;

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
  /** Warm amber pad/rim for the UP flight on the ground floor. */
  private padWarmMaterial = new THREE.MeshBasicMaterial({ color: '#ffb840', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  private rimWarmMaterial = new THREE.MeshBasicMaterial({ color: '#ffb840', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  private currentFloor: InteriorFloor = 'ground';
  /** The stairs of the cellar and of upstairs, each drawn only on its own floor. */
  private lower = new THREE.Group();
  private upper = new THREE.Group();
  /** The two stairs of the ground floor with their shafts. */
  private foot = new THREE.Group();
  private pads = new Map<InteriorFloor, THREE.Object3D>();
  private doors = new Map<'upper' | 'basement', SwingDoor[]>();
  private atlas: Atlas | null = null;
  private built = 0;
  /** Moves the spiders, once they are loaded. */
  private creep: ((time: number) => void) | null = null;
  /** The corridor's meadow and cave: drawn and animated only while somebody is near the back of the bar. */
  private meadow: THREE.Object3D | null = null;
  private nearBack = false;
  private meadowStep: ((time: number) => void) | null = null;
  private meadowAsked = false;
  private time = 0;
  private glow = 0;

  constructor(private pack: Pack, config: InteriorConfig) {
    this.root.add(this.lower, this.upper, this.foot);
    for (const f of FLIGHTS) {
      const pick = new THREE.Mesh(new THREE.BoxGeometry(FLIGHT_WIDTH + 0.2, 2.2, f.run), new THREE.MeshBasicMaterial({ visible: false }));
      pick.position.set(f.x, FLOOR_HEIGHT[f.floor] + 1.1, f.foot - f.run / 2); pick.userData = { floorPortal: f.to, floorLayer: f.floor };
      this.root.add(pick); this.clickables.push(pick);
    }
    this.apply(config);
  }

  private clear(group: THREE.Object3D): void {
    for (const child of [...group.children]) {
      group.remove(child);
      child.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
        object.geometry.dispose();
        if (object instanceof THREE.InstancedMesh) object.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) if (material !== solidMaterial && material !== glowMaterial && material !== this.plaqueMaterial && material !== this.padMaterial && material !== this.rimMaterial && material !== this.padWarmMaterial && material !== this.rimWarmMaterial && !(object.userData.keepMaterial)) material.dispose();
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
    const pad = new THREE.Group(), room = floor === 'upper' ? roomGridNow() : null, exit = room ? landingFor(floor) : null;
    // A small one in front of each flight (amber for the warm way up from the ground floor), a wider one on the way out of a room.
    const spots = exit ? [{ x: exit.x, z: exit.z, r: 0.8, warm: false }] : FLIGHTS.filter((f) => f.floor === floor).map((f) => ({ x: f.x, z: f.foot + 0.48, r: 0.44, warm: floor === 'ground' && f.rise > 0 }));
    for (const { x, z, r, warm } of spots) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.05, 32).rotateX(-Math.PI / 2), warm ? this.padWarmMaterial : this.padMaterial);
      const rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.07, r, 32).rotateX(-Math.PI / 2), warm ? this.rimWarmMaterial : this.rimMaterial);
      disc.renderOrder = rim.renderOrder = 3;
      disc.position.set(x, 0.02, z); rim.position.set(x, 0.022, z);
      pad.add(disc, rim);
    }
    pad.position.y = FLOOR_HEIGHT[floor];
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
    // The hole upstairs gets a brass balustrade round its three closed sides; the first step is the open one.
    if (floor === 'upper' && !room) {
      const x = HOLE_HALF + 0.06, back = STAIRWELL.z0 + 0.12;
      for (const k of [-x, x]) { b.rod(palette.trim, [k, 1, HOLE_FRONT], [k, 1, back], 0.025); for (const z of [HOLE_FRONT, (HOLE_FRONT + back) / 2, back]) b.cyl(palette.trim, 0.03, 0.03, 1, k, 0.5, z, 6); }
      b.rod(palette.trim, [-x, 1, back], [x, 1, back], 0.025);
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

  /** The straight flights (game/flights) and the closed shafts they run into: on the ground floor a warm bright one up and a dark one down,
   *  upstairs a pit under the hole, in the cellar a black way up. Nothing here crosses a floor or lies in the same plane as one. */
  private buildStaircase(): void {
    for (const g of [this.lower, this.upper, this.foot]) this.clear(g);
    this.creep = null;
    const lowerB = new Builder(this.pack), upperB = new Builder(this.pack), footB = new Builder(this.pack), c = LOOP.corridor;
    const half = FLIGHT_WIDTH / 2, side = half + 0.1;
    const flight = (floor: InteriorFloor, to: InteriorFloor) => FLIGHTS.find((f) => f.floor === floor && f.to === to)!;
    const up = flight('ground', 'upper'), down = flight('ground', 'basement'), upper = flight('upper', 'ground'), cellar = flight('basement', 'ground');
    /** A box from its corners: easier to keep faces apart than centres and sizes. */
    const block = (b: Builder, color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, glow = false) => b.box(color, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, glow);
    /** Solid steps standing on `bottom`; a step's top is at the height the hero walks over its middle. */
    const steps = (b: Builder, f: Flight, bottom: number, tread: readonly [string, string], nosing: string) => {
      const n = 10, deep = f.run / n, y = FLOOR_HEIGHT[f.floor];
      for (let i = 0; i < n; i++) {
        const top = y + (f.rise * (i + 0.5)) / n, z1 = f.foot - i * deep;
        block(b, tread[i % 2], f.x - half, f.x + half, bottom, top, z1 - deep, z1);
        block(b, nosing, f.x - half - 0.005, f.x + half + 0.005, top - 0.025, top + 0.012, z1 - 0.045, z1 + 0.008);
      }
    };
    /** Handrails with posts on both sides of a flight that goes up. */
    const rails = (b: Builder, f: Flight, color: string) => {
      const y = FLOOR_HEIGHT[f.floor], end = f.foot - f.run;
      for (const x of [f.x - half + 0.02, f.x + half - 0.02]) {
        b.rod(color, [x, y + 0.9, f.foot], [x, y + f.rise + 0.9, end], 0.022);
        for (const k of [0.02, 0.5, 0.98]) b.rod(color, [x, y + f.rise * k - 0.05, f.foot - f.run * k], [x, y + f.rise * k + 0.9, f.foot - f.run * k], 0.016);
      }
    };

    // ---- ground floor, up: warm wood into a tall cream shaft with a sunny window at the top ----
    const behind = c.z0 - 0.1, upEnd = up.foot - up.run - 0.15, face = c.z0 + 0.05;
    steps(footB, up, -0.05, ['#d39a55', '#c0843f'], '#ffd98a');
    rails(footB, up, '#ffd27a');
    for (const x of [-1, 1]) block(footB, '#f2d9a6', up.x + x * side - 0.05, up.x + x * side + 0.05, 0, 4.4, upEnd, behind);
    block(footB, '#f7e3b5', up.x - side, up.x + side, 0, 4.4, upEnd - 0.1, upEnd);
    block(footB, '#fff1cf', up.x - side, up.x + side, 4.4, 4.5, upEnd, behind);
    block(footB, '#f2d9a6', up.x - side, up.x + side, 2.72, 4.4, behind, behind + 0.08);
    block(footB, '#fff3c4', up.x - 0.3, up.x + 0.3, 2.35, 3.8, upEnd, upEnd + 0.02, true);
    block(footB, '#c79a4e', up.x - 0.02, up.x + 0.02, 2.35, 3.8, upEnd + 0.02, upEnd + 0.035);
    block(footB, '#c79a4e', up.x - 0.3, up.x + 0.3, 3.05, 3.09, upEnd + 0.02, upEnd + 0.035);
    for (const x of [-1, 1]) for (const y of [2.1, 3.3]) block(footB, '#ffd9a0', up.x + x * (half + 0.03) - 0.02, up.x + x * (half + 0.03) + 0.02, y, y + 0.22, behind - 0.7, behind - 0.55, true);
    // Round the opening: sunny paint, a gold frame with bulbs, a potted plant on each side.
    for (const x of [-1, 1]) {
      const near = up.x + x * (half + 0.05), far = up.x + x * (half + 0.42);
      block(footB, '#e8ad45', Math.min(near, far), Math.max(near, far), 0, 2.7, c.z0 + 0.04, face);
      block(footB, '#ffd27a', near - 0.035, near + 0.035, 0, 2.3, face, face + 0.04);
      for (let y = 0.25; y < 2.3; y += 0.3) block(footB, y % 0.6 < 0.3 ? '#fff6d8' : '#ffb65c', near - 0.03, near + 0.03, y, y + 0.06, face + 0.04, face + 0.09, true);
      const px = up.x + x * (half + 0.24);
      footB.cyl('#b5603c', 0.1, 0.075, 0.2, px, 0.1, c.z0 + 0.19, 8);
      for (const [dy, r, color] of [[0.3, 0.13, '#4f9a45'], [0.44, 0.1, '#6cbb52'], [0.55, 0.06, '#8fd36a']] as const) footB.cyl(color, 0, r, 0.18, px, dy, c.z0 + 0.19, 7);
      for (const [dx, dy] of [[-0.06, 0.4], [0.07, 0.34], [0.01, 0.52]]) block(footB, '#ffe066', px + dx - 0.02, px + dx + 0.02, dy, dy + 0.04, c.z0 + 0.27, c.z0 + 0.3, true);
    }
    block(footB, '#ffd27a', up.x - half - 0.08, up.x + half + 0.08, 2.3, 2.36, face, face + 0.04);

    // ---- ground floor, down: cold dark steps into a stone pit and a black passage behind the wall ----
    const dnEnd = down.foot - down.run - 0.15, deep = -2.8, rim = -0.045;
    steps(footB, down, deep, ['#46414b', '#38343d'], '#625c68');
    // A cold edge on each step, fainter the deeper it goes: the dark still reads as stairs.
    for (let i = 0; i < 8; i++) block(footB, ['#6d7a8a', '#5c6776', '#4c5562', '#3f4651', '#343a43', '#2b3037', '#24282e', '#1e2126'][i], down.x - half + 0.03, down.x + half - 0.03, (down.rise * (i + 0.5)) / 10 + 0.012, (down.rise * (i + 0.5)) / 10 + 0.018, down.foot - (i * down.run) / 10 - 0.045, down.foot - (i * down.run) / 10, true);
    for (const x of [-1, 1]) {
      block(footB, '#1f1d24', down.x + x * side - 0.05, down.x + x * side + 0.05, deep, rim, dnEnd, down.foot);
      block(footB, '#19171d', down.x + x * side - 0.05, down.x + x * side + 0.05, rim, 2.35, dnEnd, behind);
    }
    block(footB, '#1f1d24', down.x - side, down.x + side, deep, rim, down.foot, down.foot + 0.1);
    block(footB, '#121116', down.x - side, down.x + side, deep, 2.35, dnEnd - 0.1, dnEnd);
    block(footB, '#121116', down.x - side, down.x + side, 2.35, 2.45, dnEnd, behind);
    block(footB, '#141318', down.x - side, down.x + side, deep - 0.1, deep, dnEnd, down.foot);
    block(footB, '#6f9a72', down.x - 0.05, down.x + 0.05, 0.15, 0.27, dnEnd, dnEnd + 0.05, true);
    for (const x of [-1, 1]) {
      const near = down.x + x * (half + 0.05), far = down.x + x * (half + 0.42), post = down.x + x * (half + 0.07);
      block(footB, '#221d29', Math.min(near, far), Math.max(near, far), 0, 2.7, c.z0 + 0.04, face);
      // Old stone blocks round the opening, and an iron rail round the hole.
      for (let y = 0, i = 0; y < 2.3; y += 0.33, i++) block(footB, i % 2 ? '#3a3640' : '#2d2a33', near - 0.05, near + 0.05, y, y + 0.31, face, face + 0.04);
      footB.rod('#57525e', [post, 0.9, c.z0 + 0.12], [post, 0.9, down.foot - 0.04], 0.022);
      for (let z = c.z0 + 0.14; z < down.foot; z += 0.39) footB.rod('#47434e', [post, 0, z], [post, 0.9, z], 0.016);
    }
    block(footB, '#3a3640', down.x - half - 0.1, down.x + half + 0.1, 2.3, 2.37, face, face + 0.04);

    // ---- upstairs: the flight down in a pit under the hole in the floor ----
    const y2 = FLOOR_HEIGHT.upper, pit = y2 - 1.8, lip = y2 - 0.045, top = upper.foot - upper.run - 0.1;
    steps(upperB, upper, pit, ['#e2c79a', '#d3b583'], '#fff0c8');
    for (const x of [-1, 1]) block(upperB, '#8d7358', upper.x + x * side - 0.05, upper.x + x * side + 0.05, pit, lip, top, upper.foot);
    block(upperB, '#8d7358', upper.x - side, upper.x + side, pit, lip, top - 0.1, top);
    block(upperB, '#8d7358', upper.x - side, upper.x + side, pit, lip, upper.foot, upper.foot + 0.1);
    block(upperB, '#6f5943', upper.x - side, upper.x + side, pit - 0.1, pit, top, upper.foot);
    block(upperB, '#ffd9a0', upper.x - 0.14, upper.x + 0.14, y2 - 0.5, y2 - 0.38, top, top + 0.03, true);

    // ---- cellar: the flight up into a black doorway in the stairwell's end wall ----
    const y0 = FLOOR_HEIGHT.basement, wall = cellar.foot - cellar.run;
    steps(lowerB, cellar, y0 - 0.05, ['#4a4038', '#3d352e'], '#6b5a45');
    rails(lowerB, cellar, '#57525e');
    block(lowerB, '#050407', cellar.x - half - 0.05, cellar.x + half + 0.05, y0, y0 + 2.75, wall - 0.04, wall - 0.02);
    block(lowerB, '#8a6a3a', cellar.x - 0.07, cellar.x + 0.07, y0 + 2.28, y0 + 2.38, wall - 0.02, wall + 0.02, true);
    lowerB.cyl('#6f7d82', 0.04, 0.04, 2.8, STAIRWELL.x1 - 0.18, y0 + 1.4, STAIRWELL.z0 + 0.18, 6);

    lowerB.build(this.lower, false); upperB.build(this.upper, false); footB.build(this.foot, false);
    const atlas = this.atlas ?? plaqueAtlas(STAIR_LABELS), signs = (to: THREE.Group, list: Plaque[]) => to.add(new THREE.Mesh(plaquesGeometry(list, atlas), this.plaqueMaterial));
    signs(this.lower, [{ text: 'ПІДВАЛ', x: cellar.x, y: y0 + 2.55, z: wall + 0.03, w: 0.8, h: 0.24, facing: 1 }]);
    signs(this.upper, [{ text: '2 ПОВЕРХ', x: upper.x, y: y2 + 2.25, z: STAIRWELL.z0 + 0.1, w: 0.9, h: 0.27, facing: 1 }]);
    signs(this.foot, [
      { text: 'СХОДИ', x: 0, y: 2.3, z: STAIR_BAY.z1 - 0.03, w: 1.25, h: 0.375, facing: -1 },
      { text: 'ВГОРУ', x: up.x, y: 2.52, z: face + 0.05, w: 0.85, h: 0.26, facing: 1 },
      { text: 'ПІДВАЛ', x: down.x, y: 2.52, z: face + 0.05, w: 0.85, h: 0.26, facing: 1 },
    ]);
    // Spiders and cobwebs come after the first screen. A newer rebuild makes this one's late arrival stale.
    const built = ++this.built;
    void import('./stairdecor').then(({ stairDecor }) => {
      if (built !== this.built) return;
      const d = stairDecor();
      this.foot.add(d.foot); this.lower.add(d.lower); this.creep = (time) => { d.update(time); this.meadowStep?.(time); };
    });
    this.meadow = null; this.meadowStep = null; this.meadowAsked = false;
  }

  setFloor(floor: InteriorFloor): void {
    this.currentFloor = floor;
    this.lower.visible = floor === 'basement'; this.upper.visible = floor === 'upper'; this.foot.visible = floor === 'ground';
    for (const [id, pad] of this.pads) pad.visible = id === floor;
    for (const [id, group] of this.groups) group.visible = id === floor;
    for (const mesh of this.clickables) mesh.visible = mesh.userData.floorLayer === floor;
  }

  /** Per frame: the pad in front of the stairs glows, and the doors of the floor the player is on swing for whoever holds a handle. */
  update(dt: number, floor: InteriorFloor, near: boolean, people: Sim[], z = 0): void {
    this.time += dt;
    this.nearBack = z < -8.5;
    // Built the first time somebody comes near, not while the first screen loads.
    if (this.nearBack && !this.meadowAsked && this.built) {
      this.meadowAsked = true;
      const built = this.built;
      void import('./corridordecor').then(({ corridorDecor }) => {
        if (built !== this.built) return;
        const z = corridorDecor();
        this.foot.add(z.group); this.meadow = z.group; this.meadowStep = (time) => { if (this.nearBack) z.update(time); };
      });
    }
    if (this.meadow) this.meadow.visible = this.nearBack;
    this.glow += ((near ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 8));
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    this.padMaterial.opacity = 0.14 + this.glow * (0.2 + 0.14 * pulse);
    this.rimMaterial.opacity = 0.4 + this.glow * (0.3 + 0.3 * pulse);
    this.padWarmMaterial.opacity = 0.14 + this.glow * (0.2 + 0.14 * pulse);
    this.rimWarmMaterial.opacity = 0.4 + this.glow * (0.3 + 0.3 * pulse);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) this.creep?.(this.time);
    if (floor === 'upper' || floor === 'basement') for (const door of this.doors.get(floor) ?? []) door.update(dt, people, null, still);
  }
}
