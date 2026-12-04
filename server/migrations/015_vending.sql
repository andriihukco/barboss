-- More food and drinks in the vending machine on the street. They are eaten on the spot, and the money goes to the bar's till.
insert into public.catalog (id, price, stock, qty, bar, glass) values
  ('red-bull', 65, null, 0, true, false), ('zhyvchyk', 35, null, 0, true, false), ('kvas', 35, null, 0, true, false), ('soda', 25, null, 0, true, false),
  ('sausage-roll', 50, null, 0, true, false), ('mivina', 30, null, 0, true, false), ('seeds', 30, null, 0, true, false), ('corn-puffs', 35, null, 0, true, false),
  ('curd-bar', 30, null, 0, true, false), ('chocolate', 40, null, 0, true, false);
