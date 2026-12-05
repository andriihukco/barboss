#!/usr/bin/env node

/**
 * Asset downloader for BarBoss Nightclub
 * Downloads textures and models from Kenney.nl and polyfork.dev
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const mkdir = promisify(fs.mkdir);
const writeFile = promisify(fs.writeFile);

// Asset directories
const ASSETS_DIR = path.join(__dirname, '../public/assets');
const TEXTURES_DIR = path.join(ASSETS_DIR, 'textures/kenney');
const MODELS_DIR = path.join(ASSETS_DIR, 'models');

// Kenney Retro Textures Fantasy - actual download URLs
const KENNEY_DOWNLOAD_URL = 'https://kenney.nl/content/3-assets/519-retro-textures-fantasy/retrotexturesfantasy.zip';

// Polyfork assets list (commonly available)
const POLYFORK_ASSETS = [
  // Note: These are example URLs - actual polyfork assets would need proper endpoint
  'https://polyfork.dev/models/bottle-wine.glb',
  'https://polyfork.dev/models/bottle-beer.glb',
  'https://polyfork.dev/models/glass-wine.glb',
  'https://polyfork.dev/models/glass-beer.glb',
  // Add more as discovered
];

/**
 * Download file from URL
 */
function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(dest);
    
    protocol.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Handle redirect
        file.close();
        fs.unlinkSync(dest);
        return downloadFile(response.headers.location, dest)
          .then(resolve)
          .catch(reject);
      }
      
      if (response.statusCode !== 200) {
        file.close();
        fs.unlinkSync(dest);
        return reject(new Error(`Failed to download: ${response.statusCode}`));
      }

      response.pipe(file);
      
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      file.close();
      fs.unlinkSync(dest);
      reject(err);
    });
  });
}

/**
 * Ensure directory exists
 */
async function ensureDir(dir) {
  try {
    await mkdir(dir, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
}

/**
 * Download Kenney textures
 */
async function downloadKenneyTextures() {
  console.log('📦 Downloading Kenney Retro Textures Fantasy...');
  
  await ensureDir(TEXTURES_DIR);
  
  const zipPath = path.join(TEXTURES_DIR, 'kenney-textures.zip');
  
  try {
    await downloadFile(KENNEY_DOWNLOAD_URL, zipPath);
    console.log('✅ Kenney textures downloaded');
    console.log('⚠️  Please extract the zip file manually to:', TEXTURES_DIR);
  } catch (error) {
    console.error('❌ Failed to download Kenney textures:', error.message);
    console.log('💡 Manual download: https://kenney.nl/assets/retro-textures-fantasy');
  }
}

/**
 * Download Polyfork models
 */
async function downloadPolyforkAssets() {
  console.log('📦 Downloading Polyfork.dev assets...');
  
  await ensureDir(MODELS_DIR);
  
  for (const url of POLYFORK_ASSETS) {
    const filename = path.basename(url);
    const dest = path.join(MODELS_DIR, filename);
    
    try {
      await downloadFile(url, dest);
      console.log(`✅ Downloaded: ${filename}`);
    } catch (error) {
      console.error(`❌ Failed to download ${filename}:`, error.message);
    }
  }
}

/**
 * Generate asset manifest
 */
async function generateManifest() {
  console.log('📝 Generating asset manifest...');
  
  const manifest = {
    version: '1.0.0',
    generated: new Date().toISOString(),
    textures: {
      kenney: {
        source: 'https://kenney.nl/assets/retro-textures-fantasy',
        license: 'CC0 1.0 Universal',
        path: 'textures/kenney/',
      },
    },
    models: {
      polyfork: {
        source: 'https://polyfork.dev/assets',
        license: 'Commercial use allowed, check individual assets',
        path: 'models/',
      },
    },
    categories: {
      bottles: ['bottle-wine', 'bottle-beer', 'bottle-vodka', 'bottle-whiskey'],
      glasses: ['glass-wine', 'glass-beer', 'glass-cocktail', 'glass-shot'],
      hats: ['hat-fedora', 'hat-cap', 'hat-beanie', 'hat-tophat'],
      decor: ['plant-pot', 'plant-cactus', 'lamp-table', 'lamp-floor'],
      equipment: ['shaker', 'ice-bucket', 'tray', 'jigger'],
      food: ['pizza', 'burger', 'fries', 'nachos'],
    },
  };
  
  const manifestPath = path.join(ASSETS_DIR, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('✅ Manifest generated:', manifestPath);
}

/**
 * Create README for assets
 */
async function createReadme() {
  const readme = `# BarBoss Assets

This directory contains third-party assets used in BarBoss Nightclub.

## Sources

### Kenney.nl - Retro Textures Fantasy
- **URL**: https://kenney.nl/assets/retro-textures-fantasy
- **License**: CC0 1.0 Universal (Public Domain)
- **Usage**: Wall textures, floor textures, general surfaces

### Polyfork.dev
- **URL**: https://polyfork.dev/assets
- **License**: Free for commercial use (verify individual assets)
- **Usage**: 3D models for bottles, glasses, hats, furniture, etc.

## Directory Structure

\`\`\`
assets/
├── textures/
│   └── kenney/          # Kenney retro textures
│       ├── brick_*.png
│       ├── wood_*.png
│       └── ...
├── models/              # 3D models from polyfork
│   ├── bottle-*.glb
│   ├── glass-*.glb
│   ├── hat-*.glb
│   └── ...
└── manifest.json        # Asset catalog
\`\`\`

## Usage

Assets are loaded via the AssetManager in \`src/game/AssetManager.ts\`.

## License Compliance

- **Kenney assets**: CC0 (no attribution required, but appreciated)
- **Polyfork assets**: Commercial use allowed, check individual licenses
- **Attribution**: See individual asset pages for specific requirements

## Manual Download

If automatic download fails:

1. **Kenney Textures**: Download from https://kenney.nl/assets/retro-textures-fantasy
2. **Polyfork Models**: Browse https://polyfork.dev/assets and download desired models

Extract to the appropriate directories above.
`;

  await writeFile(path.join(ASSETS_DIR, 'README.md'), readme);
  console.log('✅ README created');
}

/**
 * Main function
 */
async function main() {
  console.log('🚀 BarBoss Asset Downloader\n');
  
  try {
    await ensureDir(ASSETS_DIR);
    await ensureDir(TEXTURES_DIR);
    await ensureDir(MODELS_DIR);
    
    await downloadKenneyTextures();
    await downloadPolyforkAssets();
    await generateManifest();
    await createReadme();
    
    console.log('\n✨ Asset download complete!');
    console.log('\n📋 Next steps:');
    console.log('1. Extract any downloaded .zip files');
    console.log('2. Verify asset licenses for your use case');
    console.log('3. Run the app: npm run dev');
    
  } catch (error) {
    console.error('\n❌ Error during asset download:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { downloadFile, ensureDir };
