-- The whole bar menu: coffee and tea, juices, beer and cider, wine and spirits. Each is served in a glass or a cup, so it fills the
-- bar's till and leaves a glass to wash, like a cocktail (012_house.sql, 037_glass_return.sql). Prices match DRINKS in src/game/content.ts.
insert into public.catalog (id, price, stock, qty, bar, glass)
select id, price, null, 0, true, true from (values
  ('espresso', 35), ('americano', 40), ('cappuccino', 55), ('latte', 60), ('orange-coffee', 65), ('tea', 30),
  ('juice-orange', 45), ('juice-apple', 40), ('juice-tomato', 40), ('lemonade', 45),
  ('beer-light', 60), ('beer-dark', 65), ('cider', 65),
  ('wine-red', 80), ('wine-white', 80), ('wine-sparkling', 90),
  ('vodka', 50), ('whisky', 90), ('gin', 85), ('rum', 80), ('tequila', 80), ('cognac', 100)
) as d(id, price);
