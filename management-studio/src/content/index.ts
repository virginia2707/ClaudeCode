import type { Mission, NpcDef, Resource } from '../engine/types';
import type { Content } from '../engine/content-types';
import npcsJson from './npcs.fr.json';
import resourcesJson from './resources.fr.json';
import m01 from './missions/m01.json';
import m02 from './missions/m02.json';
import m03 from './missions/m03.json';
import m04 from './missions/m04.json';
import m05 from './missions/m05.json';
import m06 from './missions/m06.json';
import m07 from './missions/m07.json';
import m08 from './missions/m08.json';
import m09 from './missions/m09.json';
import m10 from './missions/m10.json';

/**
 * Registre des missions. Pour ajouter une mission : déposer `missions/mXX.json` et
 * l'ajouter ici (voir docs/ADD_MISSION.md). Le moteur ne change pas.
 */
const MISSION_FILES = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10] as unknown as Mission[];

export function loadContent(): Content {
  const missions: Record<string, Mission> = {};
  for (const m of MISSION_FILES) missions[m.id] = m;
  const npcs: Record<string, NpcDef> = {};
  for (const n of npcsJson as unknown as NpcDef[]) npcs[n.id] = n;
  const resources: Record<string, Resource> = {};
  for (const r of resourcesJson as unknown as Resource[]) resources[r.id] = r;
  const missionOrder = MISSION_FILES.slice().sort((a, b) => a.order - b.order).map((m) => m.id);
  return { missions, missionOrder, npcs, resources };
}
