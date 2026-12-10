import { describe, expect, it } from 'vitest';
import { BEARD_IDS, HAIRDO_IDS, beard, hairdo } from '../src/models/hairdo';
import { BEARDS, HAIR, sanitizeAppearance, DEFAULT_APPEARANCE } from '../src/models/look';
import { WEAR } from '../src/game/wear';

describe('made hairstyles and beards', () => {
  it('every one in the lists has a generator, and the other way round', () => {
    expect(HAIR.filter(([id]) => id.startsWith('g-')).map(([id]) => id).sort()).toEqual([...HAIRDO_IDS].sort());
    expect(BEARDS.filter(([id]) => id.startsWith('g-')).map(([id]) => id).sort()).toEqual([...BEARD_IDS].sort());
  });
  it('builds a mesh, shares it per colour, and leaves the pack styles alone', () => {
    for (const id of HAIRDO_IDS) expect(hairdo(id, '#222222', 1.2)).not.toBeNull();
    for (const id of BEARD_IDS) expect(beard(id, '#222222', 1.2)).not.toBeNull();
    const a = hairdo('g-afro', '#222222', 1) as any, b = hairdo('g-afro', '#222222', 2) as any;
    expect(a.geometry).toBe(b.geometry);
    expect(hairdo('commuter', '#222222', 1)).toBeNull();
    expect(beard('', '#222222', 1)).toBeNull();
  });
  it('are accepted by the server check and are for sale', () => {
    expect(sanitizeAppearance({ ...DEFAULT_APPEARANCE, hair: 'g-afro', beard: 'g-full' })).toMatchObject({ hair: 'g-afro', beard: 'g-full' });
    expect(sanitizeAppearance({ ...DEFAULT_APPEARANCE, hair: 'g-nope' })?.hair).not.toBe('g-nope');
    expect(WEAR['hair:g-afro']?.price).toBeGreaterThan(0);
    expect(WEAR['beard:g-full']?.price).toBeGreaterThan(0);
  });
});
