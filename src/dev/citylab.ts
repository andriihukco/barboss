/**
 * City lab (dev only, not part of the production build):
 * renders a 3×3 block of OSM city tiles as block-style 3D in Three.js.
 * Open /citylab.html on the dev server.
 *
 * URL params:
 *   ?fixture=1   offline mode — built-in tile, no server auth needed
 *   ?ride=1      switch to first-person ride mode (WASD/arrows or on-screen stick)
 *   ?winter=1    start in winter colour scheme
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  type OsmTile,
  BUILD_GENERIC, BUILD_RESIDENTIAL, BUILD_COMMERCIAL,
  SURF_ASPHALT, SURF_CONCRETE,
} from '../game/osmTile';
import { buildTileMesh, disposeTile, tileTriangles } from '../scene/cityTile';
import { loadTile, tilePosition } from '../scene/cityTiles';
import { CityRide, type RideInput } from '../scene/CityRide';

// ---- URL params -------------------------------------------------------------
const params     = new URLSearchParams(location.search);
const useFixture = params.has('fixture');
const rideMode   = params.has('ride');
let   winter     = params.has('winter');

// ---- built-in fixture for ?fixture=1 (offline / no auth) -------------------
function makeFixtureTile(seed = 0): OsmTile {
  const offset = seed * 7; // vary buildings a bit per tile
  return {
    version: 1, originLat: 50.45, originLon: 30.52, scale: 1,
    buildings: [
      { x:  30 + offset % 20, z:  30, w: 20, d: 15, h: 12, yaw: 0,    type: BUILD_GENERIC },
      { x:  80, z:  60, w: 25, d: 18, h: 20 + offset % 8, yaw: 0.3,  type: BUILD_RESIDENTIAL },
      { x: 140, z:  90, w: 30, d: 22, h: 10, yaw: 0,    type: BUILD_COMMERCIAL },
      { x:  50, z: 150, w: 10, d:  8, h:  8, yaw: 0,    type: BUILD_GENERIC },
      { x: 170, z: 170, w: 12, d: 12, h: 15, yaw: 0.6,  type: BUILD_RESIDENTIAL },
      // small building below 12 m² threshold — should be dropped
      { x: 190, z: 190, w:  2, d:  2, h:  3, yaw: 0,    type: BUILD_GENERIC },
    ],
    roads: [
      { points: [{ x:   0, z: 100 }, { x: 200, z: 100 }], width: 10, surface: SURF_ASPHALT },
      { points: [{ x: 100, z:   0 }, { x: 100, z: 200 }], width:  8, surface: SURF_CONCRETE },
      { points: [{ x:   0, z:  50 }, { x:  60, z:  50 }, { x: 60, z: 100 }], width: 6, surface: SURF_ASPHALT },
    ],
    water: [
      { points: [{ x: 140, z: 120 }, { x: 180, z: 120 }, { x: 180, z: 160 }, { x: 140, z: 160 }] },
    ],
  };
}

// Legacy alias for the original fixture (backward compatibility with existing orbit mode)
const FIXTURE = makeFixtureTile(0);

// ---- shared renderer --------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ---- shared camera ----------------------------------------------------------
const camera = new THREE.PerspectiveCamera(45, 1, 1, 2000);

// ---- HTML overlays ----------------------------------------------------------
const statsEl = document.createElement('div');
statsEl.style.cssText = [
  'position:fixed;top:12px;left:12px',
  'color:#fff;background:rgba(0,0,0,0.6)',
  'padding:8px 12px;border-radius:8px',
  'font:12px/1.6 monospace;white-space:pre',
  'pointer-events:none',
].join(';');
document.body.appendChild(statsEl);

const attrEl = document.createElement('div');
attrEl.innerHTML =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" ' +
  'style="color:#333;text-decoration:none">© OpenStreetMap contributors</a>';
attrEl.style.cssText = [
  'position:fixed;bottom:8px;right:8px',
  'background:rgba(255,255,255,0.82);padding:3px 7px',
  'border-radius:4px;font:11px sans-serif',
].join(';');
document.body.appendChild(attrEl);

const winterBtn = document.createElement('button');
winterBtn.title = 'Переключити зима/літо';
winterBtn.style.cssText = [
  'position:fixed;top:12px;right:12px',
  'padding:8px 18px;border-radius:8px;border:0',
  'background:#efebe4;color:#1a1a1c;font:14px sans-serif;cursor:pointer',
].join(';');
winterBtn.textContent = winter ? 'Літо' : 'Зима';
document.body.appendChild(winterBtn);

// ---- resize -----------------------------------------------------------------
function resize(): void {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ==============================================================================
// RIDE MODE
// ==============================================================================

function initRideMode(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c8d4e0');
  scene.fog = new THREE.Fog('#c8d4e0', 300, 1200);

  // Injected loader: fixture returns varied tiles; real mode uses the server.
  const fixtureLoader = async (tz: number, tx: number): Promise<OsmTile | null> => {
    return makeFixtureTile(Math.abs(tz * 31 + tx * 17));
  };

  const ride = new CityRide({
    winter,
    loader: useFixture ? fixtureLoader : undefined,
  });
  scene.add(ride.root);

  // Camera initial position (behind rider)
  camera.position.set(0, 3, -6);
  camera.lookAt(0, 0, 0);

  // ---- on-screen controls overlay -----------------------------------------
  const ctrlEl = document.createElement('div');
  ctrlEl.style.cssText = [
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%)',
    'color:rgba(255,255,255,0.75);background:rgba(0,0,0,0.5)',
    'padding:6px 14px;border-radius:8px;font:11px sans-serif',
    'pointer-events:none',
  ].join(';');
  ctrlEl.textContent = 'WASD / стрілки — рух';
  document.body.appendChild(ctrlEl);

  // ---- keyboard input -----------------------------------------------------
  const keys = new Set<string>();
  addEventListener('keydown', e => {
    if (!e.repeat) keys.add(e.code);
    if (['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))
      e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  function readInput(): RideInput {
    const fwd = (keys.has('KeyW') || keys.has('ArrowUp')   ? 1 : 0)
              - (keys.has('KeyS') || keys.has('ArrowDown')  ? 1 : 0);
    const trn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)
              - (keys.has('KeyA') || keys.has('ArrowLeft')  ? 1 : 0);
    return { forward: fwd, turn: trn };
  }

  // ---- boundary feedback --------------------------------------------------
  ride.onBoundary(() => {
    const flash = document.createElement('div');
    flash.textContent = 'Край міста';
    flash.style.cssText = [
      'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%)',
      'color:#fff;font:600 18px sans-serif',
      'background:rgba(179,18,61,0.8);padding:10px 22px;border-radius:10px',
      'pointer-events:none;animation:fadeout 1.2s forwards',
    ].join(';');
    if (!document.getElementById('cr-anim')) {
      const style = document.createElement('style');
      style.id = 'cr-anim';
      style.textContent = '@keyframes fadeout{from{opacity:1}to{opacity:0}}';
      document.head.appendChild(style);
    }
    document.body.appendChild(flash);
    flash.addEventListener('animationend', () => flash.remove());
  });

  // ---- winter toggle in ride mode -----------------------------------------
  winterBtn.addEventListener('click', () => {
    // Reinitialise ride — simplest approach for a dev page.
    winter = !winter;
    winterBtn.textContent = winter ? 'Літо' : 'Зима';
    ride.dispose();
    scene.clear();
    location.reload();
  });

  // ---- render loop --------------------------------------------------------
  let prev = performance.now();
  let frameN = 0;
  function animate(): void {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt  = Math.min((now - prev) / 1_000, 0.1); // cap at 100 ms
    prev = now;
    frameN++;

    ride.update(dt, readInput());
    ride.updateCamera(camera, dt);

    renderer.render(scene, camera);

    if (frameN % 20 === 0) {
      const tile = ride.riderTile;
      const pos  = ride.riderPos;
      const failed = ride.failedTiles;
      statsEl.textContent = [
        `Режим: їзда${useFixture ? ' [fixture]' : ''}${winter ? ' зима' : ''}`,
        `Позиція: (${pos.x.toFixed(0)}, ${pos.z.toFixed(0)}) м`,
        `Тайл гравця: (${tile.tz}, ${tile.tx})`,
        `Завантажено: ${ride.loadedTileCount}  Вантажиться: ${ride.inflightTileCount}  Помилки: ${failed.length}`,
        `Трикутники: ${ride.triangleCount().toLocaleString()}`,
        `Draw calls: ${renderer.info.render.calls}`,
        `FPS: ${(1 / dt).toFixed(0)}`,
      ].join('\n');
    }
  }

  animate();
}

// ==============================================================================
// ORBIT MODE (original)
// ==============================================================================

function initOrbitMode(): void {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c8d4e0');
  scene.fog = new THREE.Fog('#c8d4e0', 400, 1400);

  // ambient + directional sun
  scene.add(new THREE.AmbientLight('#ffffff', 0.55));
  const sun = new THREE.DirectionalLight('#fff8e8', 1.3);
  sun.position.set(200, 500, -150);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far  = 1500;
  sun.shadow.camera.left = -400; sun.shadow.camera.right = 400;
  sun.shadow.camera.top  =  400; sun.shadow.camera.bottom = -400;
  scene.add(sun);

  // ground (covers full 3×3 grid + margin)
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshLambertMaterial({ color: '#a0987a' }),
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(100, 0, 100);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  camera.position.set(100, 440, -260);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(100, 0, 100);
  controls.maxPolarAngle = Math.PI / 2.1;
  controls.update();

  // ---- tile state -----------------------------------------------------------
  interface TileEntry { tz: number; tx: number; group: THREE.Group }
  const tileEntries: TileEntry[] = [];

  function clearTiles(): void {
    for (const e of tileEntries) { disposeTile(e.group); scene.remove(e.group); }
    tileEntries.length = 0;
  }

  function placeTile(tz: number, tx: number, tile: OsmTile): void {
    const group = buildTileMesh(tile, { winter });
    const pos   = tilePosition(tz, tx);
    group.position.set(pos.x, pos.y, pos.z);
    scene.add(group);
    tileEntries.push({ tz, tx, group });
  }

  async function loadAll(): Promise<void> {
    clearTiles();
    for (let tz = -1; tz <= 1; tz++) {
      for (let tx = -1; tx <= 1; tx++) {
        if (useFixture) {
          placeTile(tz, tx, FIXTURE);
        } else {
          const tile = await loadTile(tz, tx).catch((e: unknown) => {
            console.warn(`[citylab] tile (${tz},${tx}) failed:`, e);
            return null;
          });
          if (tile) placeTile(tz, tx, tile);
        }
      }
    }
  }

  winterBtn.addEventListener('click', () => {
    winter = !winter;
    winterBtn.textContent = winter ? 'Літо' : 'Зима';
    void loadAll();
  });

  // ---- render loop + stats --------------------------------------------------
  let frameN = 0;
  function animate(): void {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    frameN++;
    if (frameN % 20 === 0) refreshStats();
  }

  function refreshStats(): void {
    const rows = tileEntries.map(e => {
      const t    = tileTriangles(e.group);
      const over = t > 20_000 ? ' !' : '';
      return `  tile(${e.tz},${e.tx}): ${t.toLocaleString()} tris${over}`;
    });
    const total  = tileEntries.reduce((s, e) => s + tileTriangles(e.group), 0);
    const mode   = useFixture ? ' [fixture]' : '';
    statsEl.textContent = [
      `Режим: огляд${winter ? ' зима' : ''}${mode}`,
      `Тайлів: ${tileEntries.length}`,
      ...rows,
      `Всього: ${total.toLocaleString()} tris`,
      `Draw calls: ${renderer.info.render.calls}`,
    ].join('\n');
  }

  animate();
  void loadAll();
  refreshStats();
}

// ==============================================================================
// Entry point
// ==============================================================================

if (rideMode) {
  initRideMode();
} else {
  initOrbitMode();
}
