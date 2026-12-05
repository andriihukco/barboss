# Neon Sign Implementation Examples

This document shows how to create neon signs like the examples you provided.

## Example 1: Yellow "BB" Sign (Classic Neon Style)

Based on your first image with warm yellow/gold neon letters on brick wall.

```typescript
// Main bar sign - warm yellow glow
neonSignManager.addSign({
  text: 'BB',
  position: new THREE.Vector3(0, 2.5, -HALF_D + 0.25),
  color: '#ffe066',        // Warm yellow
  glowColor: '#ffb545',    // Golden glow
  size: 1.2,               // Large
  pattern: 'buzz',         // Slight flicker like old neon
  intensity: 2.5,
});
```

**Effect**: Warm yellow letters with golden halo, subtle buzzing flicker

## Example 2: Blue "Bar Boss" Sign (Cool Blue Neon)

Based on your second image with cyan/blue neon script on textured wall.

```typescript
// Blue script neon sign
neonSignManager.addSign({
  text: 'Bar Boss',
  position: new THREE.Vector3(0, 2.3, -HALF_D + 0.25),
  color: '#5fd4ff',        // Bright cyan
  glowColor: '#06b6d4',    // Deep cyan glow
  size: 0.8,
  pattern: 'steady',       // Smooth steady glow
  intensity: 2.0,
});
```

**Effect**: Cool blue script with cyan glow, smooth and steady

## Flicker Pattern Comparisons

### Steady (Smooth Breathing)
```typescript
pattern: 'steady'
// Best for: Main signs, professional look
// Effect: Very subtle pulse (95-100% brightness)
```

### Buzz (Classic Neon)
```typescript
pattern: 'buzz'
// Best for: Vintage neon look
// Effect: High-frequency flicker like old tubes
```

### Random (Dramatic)
```typescript
pattern: 'random'
// Best for: Attention-grabbing signs
// Effect: Unpredictable flickers, 10-100% brightness
```

### Flash (Eye-catching)
```typescript
pattern: 'flash'
// Best for: "OPEN" signs, promotions
// Effect: On/off strobe effect
```

### Wave (Smooth Animation)
```typescript
pattern: 'wave'
// Best for: Decorative signs
// Effect: Smooth sine wave 50-100% brightness
```

### Dying (Broken Tube)
```typescript
pattern: 'dying'
// Best for: Atmospheric effect, abandoned areas
// Effect: Erratic on/off, failing tube
```

## Complete Bar Setup Example

```typescript
// Main entrance sign - Yellow/Gold (like your first image)
neonSignManager.addSign({
  text: 'BAR',
  position: new THREE.Vector3(DOOR_X, 2.6, -HALF_D + 0.3),
  color: '#ffe066',
  glowColor: '#ffb545',
  size: 1.0,
  pattern: 'buzz',
  intensity: 2.5,
});

// Secondary name sign - Blue script (like your second image)
neonSignManager.addSign({
  text: 'Boss',
  position: new THREE.Vector3(DOOR_X, 1.9, -HALF_D + 0.25),
  color: '#5fd4ff',
  glowColor: '#06b6d4',
  size: 0.6,
  pattern: 'steady',
  intensity: 1.8,
});

// "OPEN" sign - Flashing cyan
neonSignManager.addSign({
  text: 'OPEN',
  position: new THREE.Vector3(DOOR_X - 1.2, 2.2, -HALF_D + 0.2),
  color: '#00ffff',
  glowColor: '#06b6d4',
  size: 0.3,
  pattern: 'flash',
  intensity: 1.5,
});

// Interior "DRINKS" sign - Pink neon
neonSignManager.addSign({
  text: 'DRINKS',
  position: new THREE.Vector3(-3, 2.4, -HALF_D + 0.2),
  color: '#ff6b9d',
  glowColor: '#ff0080',
  size: 0.5,
  pattern: 'wave',
  intensity: 1.6,
});

// Dance floor sign - Purple
neonSignManager.addSign({
  text: 'DANCE',
  position: new THREE.Vector3(2, 2.5, -HALF_D + 0.2),
  color: '#9d4edd',
  glowColor: '#7b2cbf',
  size: 0.5,
  pattern: 'wave',
  intensity: 1.8,
});

// VIP area - Gold
neonSignManager.addSign({
  text: 'VIP',
  position: new THREE.Vector3(-6, 2.3, -HALF_D + 0.2),
  color: '#ffd700',
  glowColor: '#ffed4e',
  size: 0.4,
  pattern: 'steady',
  intensity: 2.0,
});
```

## Color Palette Reference

### Warm Colors (Like First Image)
```typescript
// Warm Yellow/Gold
color: '#ffe066'      // Letter color
glowColor: '#ffb545'  // Glow/halo

// Orange
color: '#ffa500'
glowColor: '#ff8c00'

// Red
color: '#ff4444'
glowColor: '#ff0000'
```

### Cool Colors (Like Second Image)
```typescript
// Cyan/Blue
color: '#5fd4ff'      // Letter color
glowColor: '#06b6d4'  // Glow/halo

// Deep Blue
color: '#3b82f6'
glowColor: '#1e40af'

// Teal
color: '#14b8a6'
glowColor: '#0d9488'
```

### Vibrant Colors
```typescript
// Hot Pink
color: '#ff6b9d'
glowColor: '#ff0080'

// Purple
color: '#9d4edd'
glowColor: '#7b2cbf'

// Magenta
color: '#d946ef'
glowColor: '#c026d3'

// Lime Green
color: '#84cc16'
glowColor: '#65a30d'
```

## Positioning Tips

```typescript
// Above door (high visibility)
position: new THREE.Vector3(x, 2.5, -HALF_D + 0.3)

// Eye level (easy to read)
position: new THREE.Vector3(x, 1.8, -HALF_D + 0.25)

// Near ceiling (ambient)
position: new THREE.Vector3(x, 2.9, -HALF_D + 0.2)

// Behind bar (backlit)
position: new THREE.Vector3(x, 2.0, -HALF_D - 0.1)
```

## Advanced: Custom Sign Shapes

For custom shapes (arrows, symbols, etc.), you can layer multiple signs:

```typescript
// Arrow pointing right
neonSignManager.addSign({
  text: '→',
  position: new THREE.Vector3(x, y, z),
  color: '#00ffff',
  glowColor: '#00ffff',
  size: 0.4,
  pattern: 'flash',
  intensity: 1.5,
});

// Star symbol
neonSignManager.addSign({
  text: '★',
  position: new THREE.Vector3(x, y, z),
  color: '#ffd700',
  glowColor: '#ffed4e',
  size: 0.3,
  pattern: 'wave',
  intensity: 2.0,
});
```

## Combining Signs (Like Your Images)

Create layered effect with main + accent signs:

```typescript
// Main sign (larger, steady)
const mainSign = neonSignManager.addSign({
  text: 'BAR',
  position: new THREE.Vector3(0, 2.5, -HALF_D + 0.25),
  color: '#ffe066',
  glowColor: '#ffb545',
  size: 1.2,
  pattern: 'steady',
  intensity: 2.5,
});

// Accent sign (smaller, animated)
const accentSign = neonSignManager.addSign({
  text: 'BOSS',
  position: new THREE.Vector3(0, 1.8, -HALF_D + 0.25),
  color: '#5fd4ff',
  glowColor: '#06b6d4',
  size: 0.6,
  pattern: 'wave',
  intensity: 1.8,
});
```

## Replicating Your Images

### Image 1: Yellow "BB" on Brick
```typescript
neonSignManager.addSign({
  text: 'BB',
  position: new THREE.Vector3(0, 2.5, -HALF_D + 0.25),
  color: '#ffe066',        // Matches the warm yellow in image
  glowColor: '#ffb545',    // Golden halo
  size: 1.2,
  pattern: 'buzz',         // Slight vintage flicker
  intensity: 2.5,
});
```

**Additional**: Add subtle brick texture to wall behind for authenticity.

### Image 2: Blue "Bar Boss" Script
```typescript
neonSignManager.addSign({
  text: 'Bar Boss',
  position: new THREE.Vector3(0, 2.3, -HALF_D + 0.25),
  color: '#5fd4ff',        // Matches the cyan/blue in image
  glowColor: '#06b6d4',    // Deep cyan glow
  size: 0.8,
  pattern: 'steady',       // Smooth professional look
  intensity: 2.0,
});
```

**Additional**: Add dark blue wall texture and slight fog for atmosphere.

## Testing Your Signs

```typescript
// Create test function to preview different patterns
function testNeonSign(text: string, position: THREE.Vector3) {
  const patterns = ['steady', 'random', 'flash', 'wave', 'buzz', 'dying'];
  let currentPattern = 0;
  
  const sign = neonSignManager.addSign({
    text,
    position,
    color: '#ffe066',
    glowColor: '#ffb545',
    size: 0.8,
    pattern: patterns[currentPattern] as FlickerPattern,
    intensity: 2.0,
  });
  
  // Press 'N' to cycle patterns
  document.addEventListener('keydown', (e) => {
    if (e.key === 'n') {
      currentPattern = (currentPattern + 1) % patterns.length;
      sign.setPattern(patterns[currentPattern] as FlickerPattern);
      console.log('Pattern:', patterns[currentPattern]);
    }
  });
}
```

## Performance Notes

- Each sign adds 1 point light + 1 mesh + 1 sprite
- Recommended maximum: 10-15 signs for 60 FPS
- Use `intensity` to control brightness and performance
- Disable signs in distant areas when player is far away

## Customization

Change pattern dynamically:

```typescript
// Get sign reference
const mySign = neonSignManager.addSign({...});

// Later, change pattern
mySign.setPattern('flash');  // Now it flashes instead
```

---

**Result**: Your bar will have beautiful flickering neon signs just like the examples you provided! 🎨✨
