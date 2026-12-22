// Valide tout le contenu (missions, dialogues, références) et affiche des statistiques.
// Usage : npm run validate:content
import { loadContent } from '../src/content';
import { validateContent } from '../src/engine/validate';

const c = loadContent();
const errors = validateContent(c);
const ms = Object.values(c.missions);
console.log(`${ms.length} missions, ${Object.keys(c.npcs).length} PNJ, ${Object.keys(c.resources).length} fiches`);
for (const m of ms) {
  const nodes = Object.values(m.dialogues).reduce((s, d) => s + Object.keys(d.nodes).length, 0);
  console.log(`  ${m.id} monde ${m.world} — ${m.actions.length} actions, ${Object.keys(m.dialogues).length} dialogues (${nodes} nœuds), ${m.endings.length} fins, ${m.events.length} événements`);
}
if (errors.length) { console.error('\nERREURS :'); for (const e of errors) console.error(' - ' + e); process.exit(1); }
console.log('\nContenu valide.');
