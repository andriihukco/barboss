# Nightclub Bar Refactoring Plan

## Overview
Transform the bar into a darker nightclub lounge with comprehensive gameplay mechanics and asset integration.

## Asset Sources
1. **Kenney Retro Textures Fantasy**: https://kenney.nl/assets/retro-textures-fantasy
2. **Polyfork Assets**: https://polyfork.dev/assets (3,841 free low-poly models)
3. **Additional Kenney Assets**: General asset library

## Phase 1: Atmosphere & Lighting (Dark Nightclub)
- [ ] Replace current bright lighting with darker, moody ambiance
- [ ] Add colored spot lights (blue, purple, red)
- [ ] Implement dynamic shadows
- [ ] Add fog/haze effect
- [ ] Darker wall materials and floor textures
- [ ] Implement flickering neon sign system (like examples provided)

## Phase 2: Neon Sign System
- [ ] Create NeonSignManager class
- [ ] Implement different flicker patterns:
  - Steady glow
  - Random flicker
  - Flash pattern
  - Wave effect
- [ ] Add customizable colors (yellow, blue, cyan, pink, purple)
- [ ] Add glow/bloom post-processing effect

## Phase 3: Dish Washing Gameplay
- [ ] Create WashingStation class
- [ ] Add sink 3D model interaction
- [ ] Implement first-person sink view mode
- [ ] Button mechanics:
  - Rinse button
  - Soap button  
  - Scrub button
  - Dry button
- [ ] Dirt/cleanliness progress system
- [ ] Particle effects for water/soap
- [ ] Sound effects
- [ ] Scoring/rewards system

## Phase 4: Cocktail Creation Mechanics
- [ ] Create CocktailStation class
- [ ] Add bottle rack system
- [ ] Implement ingredient selection UI
- [ ] Pour mechanics with timing
- [ ] Shake/mix animations
- [ ] Recipe system with difficulty levels
- [ ] Visual feedback for correctness
- [ ] Customer satisfaction system

## Phase 5: Chess & Board Games
- [ ] Add chess table model
- [ ] Implement chess board interaction
- [ ] Chess piece movement system
- [ ] Turn-based multiplayer support
- [ ] Add checkers as alternative
- [ ] Timer system
- [ ] Spectator mode

## Phase 6: Additional Games Integration
- [ ] Darts game
- [ ] Card games (poker table)
- [ ] Slot machine
- [ ] Arcade cabinets
- [ ] Jukebox interaction

## Phase 7: Asset Integration
### Polyfork Assets to Add:
- [ ] Bottles (various alcohol types)
- [ ] Glasses (wine, beer, cocktail)
- [ ] Hats (fedora, cap, beanie)
- [ ] Clothing items
- [ ] Decorative items
- [ ] Plants and greenery
- [ ] Bar accessories

### Character Customization:
- [ ] Hat system
- [ ] Clothing selection
- [ ] Accessories
- [ ] Save/load outfit system

## Phase 8: Texture Integration
- [ ] Download Kenney Retro Textures Fantasy pack
- [ ] Apply retro textures to walls
- [ ] Apply textures to floors
- [ ] Texture bar counter
- [ ] Texture furniture

## Technical Implementation

### New Files to Create:
1. `src/scene/NightclubLighting.ts` - Lighting system
2. `src/scene/NeonSignManager.ts` - Animated neon signs
3. `src/game/WashingStation.ts` - Dish washing game
4. `src/game/CocktailStation.ts` - Cocktail making game
5. `src/game/ChessGame.ts` - Chess implementation
6. `src/game/AssetManager.ts` - Asset loading/management
7. `src/models/bottles.ts` - Bottle models
8. `src/models/clothing.ts` - Clothing system
9. `src/ui/MiniGame.tsx` - Mini-game UI wrapper

### Modified Files:
1. `src/scene/Engine.ts` - Integrate new systems
2. `src/scene/room.ts` - Update lighting/materials
3. `src/scene/gamesroom.ts` - Add chess table
4. `src/scene/textures.ts` - New texture loading
5. `src/game/layout.ts` - New station positions

## Asset Download Script
Create automated script to:
1. Download Kenney texture pack
2. Parse polyfork.dev asset list
3. Download selected 3D models
4. Organize in public/assets/

## Implementation Priority
1. **Phase 1** (Critical): Dark atmosphere
2. **Phase 2** (High): Neon signs  
3. **Phase 3** (High): Dish washing
4. **Phase 4** (High): Cocktail making
5. **Phase 5** (Medium): Chess
6. **Phase 6** (Medium): Additional games
7. **Phase 7** (Medium): Asset integration
8. **Phase 8** (Low): Texture refinement

## Success Criteria
- [ ] Bar has dark nightclub atmosphere
- [ ] Neon sign flickers realistically
- [ ] Dish washing is fun and logical
- [ ] Cocktail creation is engaging
- [ ] Chess is fully playable
- [ ] 50+ new assets integrated
- [ ] All textures from Kenney pack applied
- [ ] Performance maintained (60fps)
