import * as THREE from 'three';
import { CCTV } from '../game/cctv';

const W = 320, H = 208, GAP = 0.12;

/**
 * Live pictures from the security cameras while somebody sits in the room: one camera is drawn at a time, so each is a little under two
 * pictures a second old. The same picture goes on the wall screen and into the preview in the list.
 */
export class CctvFeed {
  private targets = CCTV.map(() => new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace }));
  readonly screens = this.targets.map((t) => t.texture);
  private cams = CCTV.map((c) => { const cam = new THREE.PerspectiveCamera(64, W / H, 0.1, 80); cam.position.set(...c.pos); cam.lookAt(...c.at); return cam; });
  private views = new Map<number, HTMLCanvasElement>(); private last: (ImageData | undefined)[] = [];
  private next = 0; private wait = 0; private reading = false;

  /** A preview in the list appears or goes; a new one shows the latest picture at once. */
  view(i: number, canvas: HTMLCanvasElement | null): void {
    if (!canvas) { this.views.delete(i); return; }
    canvas.width = W; canvas.height = H; this.views.set(i, canvas);
    const picture = this.last[i]; if (picture) canvas.getContext('2d')?.putImageData(picture, 0, 0);
  }

  /** `draw` renders the bar as one camera sees it into the target. */
  update(dt: number, renderer: THREE.WebGLRenderer, draw: (target: THREE.WebGLRenderTarget, cam: THREE.Camera) => void): void {
    if ((this.wait -= dt) > 0 || this.reading) return;
    const i = this.next; this.next = (i + 1) % CCTV.length;
    // Until every screen has its first picture they come one after another.
    this.wait = this.last.filter(Boolean).length < CCTV.length ? 0 : GAP;
    draw(this.targets[i], this.cams[i]);
    const raw = new Uint8Array(W * H * 4); this.reading = true;
    renderer.readRenderTargetPixelsAsync(this.targets[i], 0, 0, W, H, raw).then(() => {
      // The graphics card counts rows from the bottom.
      const picture = new ImageData(W, H);
      for (let y = 0; y < H; y++) picture.data.set(raw.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
      this.last[i] = picture; this.views.get(i)?.getContext('2d')?.putImageData(picture, 0, 0);
    }, () => undefined).finally(() => { this.reading = false; });
  }
}
