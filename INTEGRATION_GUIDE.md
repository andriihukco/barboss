# Nightclub Features Integration Guide

This guide explains how to integrate all the new nightclub features into the existing BarBoss application.

## Files Created

### Core Systems
1. **NightclubLighting.ts** - Dark atmosphere lighting system
2. **NeonSignManager.ts** - Animated neon signs with flickering
3. **WashingStation.ts** - Dish washing gameplay
4. **CocktailStation.ts** - Cocktail creation gameplay
5. **ChessGame.ts** - Chess board game
6. **AssetManager.ts** - External asset loading
7. **MiniGameUI.tsx** - React UI for mini-games
8. **nightclub-styles.css** - Nightclub theme styles

### Scripts
1. **download-assets.js** - Asset download automation

## Integration Steps

### Step 1: Import Styles
Add to `src/index.css` or `src/main.tsx`:

```typescript
import './nightclub-styles.css';
```

### Step 2: Update Engine.ts

Add these imports at the top of `src/scene/Engine.ts`:

```typescript
import { NightclubLighting } from './NightclubLighting';
import { NeonSignManager } from './NeonSignManager';
import { WashingStation } from '../game/WashingStation';
import { CocktailStation } from '../game/CocktailStation';
import { ChessGame } from '../game/ChessGame';
```

Add these properties to the Engine class:

```typescript
private nightclubLighting!: NightclubLighting;
private neonSignManager!: NeonSignManager;
private washingStation!: WashingStation;
private cocktailStation!: CocktailStation;
private chessGame!: ChessGame;
```

In the Engine constructor, after scene setup:

```typescript
// Setup nightclub atmosphere
this.nightclubLighting = new NightclubLighting(this.scene);
this.nightclubLighting.addFog();

// Setup neon signs
this.neonSignManager = new NeonSignManager(this.scene);

// Add main bar sign
this.neonSignManager.addSign({
  text: 'BAR',
  position: new THREE.Vector3(DOOR_X, 2.5, -HALF_D + 0.3),
  color: '#ffe066',
  glowColor: '#ffb545',
  size: 0.8,
  pattern: 'buzz',
  intensity: 2.0,
});

// Add "OPEN" sign
this.neonSignManager.addSign({
  text: 'OPEN',
  position: new THREE.Vector3(DOOR_X - 1, 2.2, -HALF_D + 0.25),
  color: '#00ffff',
  glowColor: '#06b6d4',
  size: 0.3,
  pattern: 'flash',
  intensity: 1.5,
});
```

Add game stations (find appropriate positions in your layout):

```typescript
// Washing station in backroom
this.washingStation = new WashingStation({
  position: new THREE.Vector3(-8, 0, -8),
  rotation: Math.PI / 2,
}, this.camera);

this.washingStation.onDishComplete = (dishId, score) => {
  console.log(`Dish complete! Score: ${score}`);
  // Add to player score, trigger event, etc.
};

// Cocktail station at bar
this.cocktailStation = new CocktailStation(
  new THREE.Vector3(-3, 0, -3)
);

this.cocktailStation.onCocktailComplete = (name, quality) => {
  console.log(`${name} complete! Quality: ${quality}`);
};

// Chess in games room
this.chessGame = new ChessGame(
  new THREE.Vector3(-5, 0.8, 0)
);

this.chessGame.onMove = (move) => {
  console.log('Chess move:', move);
};

// Add to scene
this.scene.add(this.washingStation.root);
this.scene.add(this.cocktailStation.root);
this.scene.add(this.chessGame.root);
```

Update the tick method:

```typescript
tick(dt: number): void {
  // ... existing tick code ...
  
  // Update nightclub systems
  this.nightclubLighting.tick(dt);
  this.neonSignManager.tick(dt);
  this.washingStation.tick(dt);
  this.cocktailStation.tick(dt);
  
  // ... rest of tick code ...
}
```

Add interaction handlers:

```typescript
// In your click/interaction handler
if (this.washingStation.isPlayerNear(this.player.position)) {
  this.washingStation.enterFirstPersonView();
  // Show WashingGameUI
}

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'e' && this.washingStation.isPlayerNear(this.player.position)) {
    this.washingStation.enterFirstPersonView();
  }
  if (e.key === 'Escape') {
    this.washingStation.exitFirstPersonView();
  }
});
```

### Step 3: Update App.tsx

Import and add UI state:

```typescript
import { MiniGameUI } from './ui/MiniGameUI';
import { useState } from 'react';

function App() {
  const [currentMiniGame, setCurrentMiniGame] = useState<'washing' | 'cocktail' | 'chess' | null>(null);

  return (
    <div className="app">
      {/* Existing UI components */}
      
      <MiniGameUI 
        gameType={currentMiniGame}
        onClose={() => setCurrentMiniGame(null)}
      />
    </div>
  );
}
```

### Step 4: Update Game Layout

Add station positions to `src/game/layout.ts`:

```typescript
// Washing station position
export const WASHING_STATION = { x: -8, z: -8 };

// Cocktail station position
export const COCKTAIL_STATION = { x: -3, z: -3 };

// Chess table position
export const CHESS_TABLE = { x: -5, z: 0 };
```

### Step 5: Update Materials for Dark Theme

In `src/scene/room.ts`, update colors:

```typescript
// Change from bright colors to darker nightclub colors
const PAINT = '#2a1f35'; // Darker purple-grey
const WALNUT = '#1a0f15'; // Darker brown
const CEIL = '#1a1530'; // Dark ceiling
```

### Step 6: Download Assets

Run the asset download script:

```bash
chmod +x scripts/download-assets.js
node scripts/download-assets.js
```

Manually download if needed:
- Kenney Textures: https://kenney.nl/assets/retro-textures-fantasy
- Browse Polyfork: https://polyfork.dev/assets

### Step 7: Apply Textures

Use AssetManager to load and apply textures:

```typescript
import { globalAssetManager, KENNEY_TEXTURES } from '../game/AssetManager';

// Load textures
await globalAssetManager.loadBatch(KENNEY_TEXTURES);

// Apply to materials
const wallTexture = globalAssetManager.get('texture-brick-wall');
if (wallTexture) {
  wallTexture.wrapS = wallTexture.wrapT = THREE.RepeatWrapping;
  wallTexture.repeat.set(4, 2);
  wallMaterial.map = wallTexture;
  wallMaterial.needsUpdate = true;
}
```

## Testing

### Test Lighting
1. Launch app: `npm run dev`
2. Verify dark atmosphere
3. Check colored spotlights
4. Confirm fog effect

### Test Neon Signs
1. Look for flickering bar sign
2. Check different flicker patterns
3. Verify glow effects

### Test Dish Washing
1. Approach washing station
2. Press 'E' to interact
3. Try all washing actions
4. Complete a dish

### Test Cocktails
1. Approach cocktail station
2. Select a recipe
3. Execute steps
4. Complete cocktail

### Test Chess
1. Find chess board in games room
2. Click to select pieces
3. Move pieces
4. Verify rules

## Customization

### Change Neon Sign
```typescript
this.neonSignManager.addSign({
  text: 'YOUR TEXT',
  position: new THREE.Vector3(x, y, z),
  color: '#ff00ff', // Pink
  glowColor: '#ff00ff',
  size: 1.0,
  pattern: 'wave', // 'steady' | 'random' | 'flash' | 'wave' | 'buzz' | 'dying'
  intensity: 2.0,
});
```

### Add New Cocktail Recipe
Edit `src/game/CocktailStation.ts`:

```typescript
{
  name: 'My Cocktail',
  difficulty: 3,
  price: 200,
  ingredients: ['vodka', 'orange-juice'],
  steps: [
    { type: 'pour', ingredient: 'vodka', amount: 50 },
    { type: 'pour', ingredient: 'orange-juice', amount: 100 },
    { type: 'stir', duration: 2 },
  ],
}
```

### Adjust Lighting
In `NightclubLighting.ts`, modify:

```typescript
// Change ambient darkness
const ambient = new THREE.AmbientLight('#1a1530', 0.15); // Lower = darker

// Add more spotlights
this.addSpotlight(x, y, z, tx, ty, tz, '#color', intensity, angle, penumbra);
```

## Performance Tips

1. **Optimize particle count** in WashingStation (reduce from 100 to 50)
2. **Lower shadow map size** for performance
3. **Reduce neon sign complexity** for mobile
4. **Use LOD** for distant objects
5. **Pool dish objects** instead of creating/destroying

## Troubleshooting

### Signs not visible
- Check z-position (should be in front of wall)
- Verify intensity > 0
- Check camera is facing sign

### Lighting too dark
- Increase ambient light intensity
- Add more point lights
- Reduce fog density

### Game UI not showing
- Verify CSS is imported
- Check z-index (should be > 1000)
- Confirm state management

### Assets not loading
- Check network tab for 404s
- Verify asset URLs
- Check CORS settings

## Next Steps

1. **Add more games**: Darts, cards, slots
2. **Clothing system**: Hats, outfits from polyfork
3. **More cocktails**: Expand recipe list
4. **Multiplayer mini-games**: Chess with other players
5. **Leaderboards**: Track high scores
6. **Achievements**: Unlock rewards

## Resources

- Three.js Docs: https://threejs.org/docs/
- Kenney Assets: https://kenney.nl/assets
- Polyfork Assets: https://polyfork.dev/assets
- WebGL Fundamentals: https://webglfundamentals.org/
