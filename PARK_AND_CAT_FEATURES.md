# Park Zone & Cat Easter Egg Features

## 🌳 Park Zone (Opposite to Bar)

A new park zone has been added opposite to the bar entrance, providing a peaceful smoking area for players.

### Features:
- **Location**: Opposite side of the bar entrance (negative Z coordinates)
- **Smoking Area**: Open space with benches and ash urns where players can smoke
- **Barrier System**: Visual park area behind a barrier - players can see trees and planters but cannot enter the deeper park zone
- **Benches**: Two park benches where players can sit and rest
- **Trash Bins**: Multiple ash urns for disposing cigarettes
- **Ambiance**: Trees and planter boxes visible behind the barrier

### Park Layout:
```
Street (Bar Side)
       |
       |  
   [BAR ZONE]
       |
     (z=0)
       |
       v
  Smoking Area (accessible)
  - Benches at z=-9.5
  - Ash urns at z=-9 and z=-9.5
  - Cat hole at z=-8.5 🐱
       |
  === BARRIER (z=-10.5) ===
       |
  Visual Park (not accessible)
  - Trees and planters
  - Background scenery
```

## 🐱 Cat Easter Egg

A special cat easter egg has been implemented near the park entry. The cat lives in a hole and occasionally comes out for players to interact with.

### Features:

#### Cat Behavior:
- **Random Appearances**: Cat comes out randomly (30-120 seconds outside, 60-180 seconds inside)
- **Multiple Animations**: Idle, sitting, stretching, and walking behaviors
- **Roaming**: When out, the cat wanders within 2 meters of its hole
- **Natural Movement**: Cat position changes gradually with smooth animations

#### Interaction:
- **Petting**: Players can click on the cat to pet it when close enough (<1.5m)
- **Rewards**: Petting gives:
  - +1 Aura/Karma point
  - +15 Fun
  - +5 Social
- **Cooldown**: 5-minute cooldown between petting sessions
- **Visual Feedback**: Cat glows slightly when being petted

#### Cat Model:
- Based on cat model from [polymolly.dev](https://polymolly.dev/)
- Using `cat-ginger` model by default (orange/ginger cat)
- Full 3D mesh with proper lighting and shadows
- Clickable interaction zone

### Technical Implementation:

#### New Files:
- `src/game/cat.ts` - Cat behavior logic and state management
- `src/scene/Cat.ts` - 3D cat mesh and rendering
- `src/game/layout.ts` - Updated with park zone and cat position constants

#### Integration Points:
- Cat is initialized in `Engine.init()`
- Cat state updates every frame in `Engine.tick()`
- Click handler in `Engine.click()` handles cat interactions
- Proper disposal in `Engine.dispose()`

### How to Find the Cat:

1. Exit the bar and head to the opposite side (behind the bar)
2. Look for the park zone with benches
3. Near the entry to the park smoking area, there's a small hole (around z=-8.5)
4. The cat will occasionally appear near this hole
5. When the cat is out, you can click on it to pet it!
6. The cat may be:
   - Sitting peacefully
   - Stretching
   - Walking around its area
   - Or just standing idle

### Configuration:

Cat behavior can be adjusted in `src/game/cat.ts`:
- `OUT_TIME`: How long cat stays outside (default: 30-120 seconds)
- `IN_TIME`: How long cat stays inside hole (default: 60-180 seconds)
- `PET_COOLDOWN`: Cooldown between petting (default: 300 seconds / 5 minutes)
- `roamRadius`: How far cat wanders from hole (default: 2 meters)

## 🎮 Testing the Features

All existing tests pass with the new features:
```bash
npm run test:ci
# ✅ 53/53 tests passing
```

The park zone is properly integrated with the navigation system, and all seats are reachable.

## 🚀 Deployment

Use the new automated deployment script:
```bash
npm run deploy
```

This will:
1. Run all tests
2. Type-check the codebase
3. Lint the code
4. Build for production
5. Push to GitHub
6. Deploy to Railway or Cloudflare Workers

---

**Enjoy the new peaceful park zone and find the hidden cat! 🐱🌳**
