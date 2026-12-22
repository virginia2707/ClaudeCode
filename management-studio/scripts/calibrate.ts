// Outil d'écriture de contenu : calibre maxPoints sur le meilleur parcours scripté de chaque mission
// et résout les seuils symboliques "@0.8" (fractions du maximum) des fins en points absolus.
// Usage : npx tsx scripts/calibrate.ts
import fs from 'node:fs';
import path from 'node:path';
import { content, newGame, play } from '../tests/helpers';

const dir = path.join(__dirname, '../src/content/missions');
const state = newGame();
for (const id of content.missionOrder) {
  const file = path.join(dir, `${id}.json`);
  const m = JSON.parse(fs.readFileSync(file, 'utf-8'));
  state.grade = Math.max(state.grade, m.minGrade);
  const res = play(state, content.missions[id], m.walkthroughs.best);
  const max = Math.max(1, res.points);
  m.maxPoints = max;
  const fix = (o: unknown): void => {
    if (Array.isArray(o)) o.forEach(fix);
    else if (o && typeof o === 'object') {
      const r = o as Record<string, unknown>;
      if (typeof r.value === 'string' && r.value.startsWith('@')) r.value = Math.round(parseFloat(r.value.slice(1)) * max);
      Object.values(r).forEach(fix);
    }
  };
  fix(m.endings);
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
  console.log(id, 'best points =', max);
}
