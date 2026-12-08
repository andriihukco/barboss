import { EFFECTS, isCocktail, type Beverage, type Kind } from '../game/content';

/** The menu's sections: name, the kinds in it, and what a working player picks from to serve one of them. */
export const SECTIONS: [string, Kind[], string][] = [['Коктейлі', ['cocktail'], ''], ['Кава й чай', ['coffee', 'tea'], 'Кавомашина'], ['Соки', ['soft'], 'Сік'], ['Пиво', ['beer'], 'Кран'], ['Вино', ['wine'], 'Пляшка'], ['Міцне', ['spirit'], 'Пляшка']];
export const sectionOf = (d: Beverage) => SECTIONS.find((s) => s[1].includes(d.kind))!;
const NEED: Record<string, string> = { thirst: 'спрага', energy: 'енергія', fun: 'настрій' };
/** What the glass does to the drinker. */
export const effects = (d: Beverage): string => {
  const { gives, liver } = EFFECTS[d.kind], text = [...Object.entries(gives).map(([k, v]) => `${NEED[k]}\u00a0+${v}`), ...(liver ? ['печінка\u00a0' + `−${-liver}`] : [])].join(', ');
  return text[0].toUpperCase() + text.slice(1);
};
/** A cocktail's recipe, otherwise what the glass does. */
export const about = (d: Beverage): string => (isCocktail(d) ? `${d.base}, ${d.mixer.toLowerCase()}, ${d.garnish.toLowerCase()}` : effects(d));
