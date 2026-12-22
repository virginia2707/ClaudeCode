// Outil de test : fabrique une sauvegarde après N missions jouées au meilleur parcours (pour tests manuels / e2e).
// Usage : npx tsx scripts/make-save.ts <nbMissions> > save.json
import { content, newGame, play } from '../tests/helpers';
import { MemoryStorage } from '../src/save/storage';
import { SaveManager } from '../src/save/save-manager';

const n = parseInt(process.argv[2] ?? '2', 10);
const s = newGame();
for (const id of content.missionOrder.slice(0, n)) play(s, content.missions[id], content.missions[id].walkthroughs!.best);
(async () => {
  const st = new MemoryStorage();
  const sm = new SaveManager(st);
  await sm.save('auto', s);
  process.stdout.write((await sm.exportSlot('auto')) ?? '');
})();
