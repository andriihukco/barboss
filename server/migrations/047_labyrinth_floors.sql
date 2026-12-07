-- The upper floor and the cellar were redrawn as two small labyrinths: fewer rooms off a corridor that winds round the floor
-- (src/game/floor-designs.ts). A saved drawing is dropped so the built-in plans show; the colours and wallpapers an admin chose stay.
-- Version 1 settings are read with the built-in plans (sanitizeInteriorConfig).
update public.interior_settings
   set config = jsonb_set(config - 'layouts', '{version}', '1'::jsonb),
       updated_at = now()
 where one and config ? 'layouts';
