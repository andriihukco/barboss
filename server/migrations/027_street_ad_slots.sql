-- Two more ad places, on the street: the bus shelter (7) and the info pillar across the road (8).
alter table public.ad_slots drop constraint ad_slots_slot_check;
alter table public.ad_slots add constraint ad_slots_slot_check check (slot between 1 and 8);
insert into public.ad_slots (slot, title, subtitle, color, min_bid) values
  (7, 'Тут може бути ваша реклама', 'Автобусна зупинка', '#7a2b35', 200),
  (8, 'Тут може бути ваша реклама', 'Інформаційна тумба', '#37614a', 200)
on conflict (slot) do nothing;
