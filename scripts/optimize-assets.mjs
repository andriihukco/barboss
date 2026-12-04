#!/usr/bin/env node
/**
 * 2026 Asset Optimization Pipeline
 * Automates Draco mesh compression, texture resizing (max 1024px), and KTX2 (Basis Universal) conversion
 * for any raw .glb assets placed in ./assets-raw into ./public/assets-opt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RAW_DIR = path.resolve(process.cwd(), 'assets-raw');
const OUT_DIR = path.resolve(process.cwd(), 'public', 'assets-opt');

function run() {
  if (!fs.existsSync(RAW_DIR)) {
    console.log('[optimize-assets] No ./assets-raw directory found; skipping external GLB compression (all vertical-slice geometry is procedural).');
    return;
  }

  const files = fs.readdirSync(RAW_DIR).filter((f) => f.toLowerCase().endsWith('.glb'));
  if (files.length === 0) {
    console.log('[optimize-assets] ./assets-raw is empty; nothing to optimize.');
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const file of files) {
    const inputPath = path.join(RAW_DIR, file);
    const outputPath = path.join(OUT_DIR, file);
    console.log(`[optimize-assets] Optimizing ${file} -> Draco + max 1024px + KTX2...`);
    execFileSync(
      'npx',
      [
        '--yes',
        '@gltf-transform/cli',
        'optimize',
        inputPath,
        outputPath,
        '--compress',
        'draco',
        '--texture-compress',
        'ktx2',
        '--texture-size',
        '1024',
      ],
      { stdio: 'inherit' }
    );
  }
}

run();
