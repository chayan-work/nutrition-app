import type { FoodItem } from './types';

/** Common alternate spellings/names so "chapati", "anda", "dahi" etc. all find the right food. */
const ALIASES: Record<string, string[]> = {
  roti: ['chapati', 'chapatti', 'phulka', 'rotli'],
  curd: ['dahi', 'yogurt', 'yoghurt'],
  egg: ['anda', 'ande'],
  chole: ['chana masala', 'chickpea curry', 'chhole'],
  chickpeas: ['chana', 'kabuli', 'garbanzo'],
  rajma: ['kidney bean', 'kidney beans'],
  dal: ['daal', 'lentil', 'lentils'],
  paneer: ['cottage cheese'],
  potato: ['aloo', 'alu'],
  spinach: ['palak'],
  cauliflower: ['gobi', 'phool gobhi'],
  okra: ['bhindi', 'ladyfinger'],
  cucumber: ['kheera', 'khira'],
  tomato: ['tamatar'],
  onion: ['pyaz', 'pyaaz'],
  chicken: ['murgh', 'murg'],
  mutton: ['lamb', 'goat'],
  rice: ['chawal', 'bhat'],
  poha: ['flattened rice', 'aval'],
  buttermilk: ['chaas', 'chach', 'mattha'],
  banana: ['kela'],
  gourd: ['lauki', 'ghiya', 'dudhi'],
  sprouts: ['sprouted', 'ankurit'],
  oats: ['oatmeal', 'porridge'],
  makhana: ['fox nut', 'lotus seed', 'phool makhana'],
  soya: ['soy', 'nutrela', 'meal maker'],
};

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

function expandTokens(tokens: string[]): string[][] {
  return tokens.map((t) => {
    const group = [t];
    for (const [key, alts] of Object.entries(ALIASES)) {
      if (key === t || alts.includes(t)) group.push(key, ...alts);
    }
    return group;
  });
}

/** Score each food: all query tokens (or an alias) must appear. Prefix/word-start matches rank higher. */
export function searchFoods(foods: FoodItem[], query: string, limit = 40): FoodItem[] {
  const q = norm(query);
  if (!q) return [];
  const groups = expandTokens(q.split(' '));
  const scored: { food: FoodItem; score: number }[] = [];
  for (const food of foods) {
    const hay = norm(`${food.name} ${food.category}`);
    const words = hay.split(' ');
    let total = 0;
    let ok = true;
    for (const group of groups) {
      let best = 0;
      for (const g of group) {
        if (words.includes(g)) best = Math.max(best, 10);
        else if (words.some((w) => w.startsWith(g))) best = Math.max(best, 6);
        else if (g.length > 2 && hay.includes(g)) best = Math.max(best, 3);
      }
      if (best === 0) { ok = false; break; }
      total += best;
    }
    if (!ok) continue;
    if (hay.startsWith(q)) total += 5;
    total -= hay.length / 100; // prefer shorter names on ties
    scored.push({ food, score: total });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.food);
}
