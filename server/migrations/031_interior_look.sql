-- Upper floor and cellar get real wallpaper and floors. Only an interior nobody has restyled yet is touched:
-- a floor whose settings are still the original plain/flagstone defaults. Anything an admin saved stays as it is.
update public.interior_settings
   set config = jsonb_set(config, '{floors,upper}', config #> '{floors,upper}' || '{"wallpaper":"stripe","floorTexture":"oak"}'::jsonb),
       updated_at = now()
 where one
   and config #>> '{floors,upper,wallpaper}' = 'plain' and config #>> '{floors,upper,floorTexture}' = 'flagstone';

update public.interior_settings
   set config = jsonb_set(config, '{floors,basement}', config #> '{floors,basement}' || '{"wallpaper":"panel"}'::jsonb),
       updated_at = now()
 where one
   and config #>> '{floors,basement,wallpaper}' = 'plain' and config #>> '{floors,basement,floorTexture}' = 'flagstone';
