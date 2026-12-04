/* Hairstyles, beards, hats, glasses, pets and colours are now sold. Players keep what they already wear. */
update public.profiles p set owned = (
  select coalesce(array_agg(distinct i), '{}') from unnest(p.owned || array[
    'hair:' || (p.appearance ->> 'hair'), 'hat:' || (p.appearance ->> 'hat'), 'glasses:' || (p.appearance ->> 'glasses'),
    'beard:' || (p.appearance ->> 'beard'), 'pet:' || (p.appearance ->> 'pet'),
    'colour:' || (p.appearance ->> 'skin'), 'colour:' || (p.appearance ->> 'hairColor'), 'colour:' || (p.appearance ->> 'topColor'),
    'colour:' || (p.appearance ->> 'layerColor'), 'colour:' || (p.appearance ->> 'bottomColor'), 'colour:' || (p.appearance ->> 'shoeColor')
  ]) as i where i is not null
) where p.appearance is not null;
