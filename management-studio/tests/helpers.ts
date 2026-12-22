import { loadContent } from '../src/content';
import type { Content } from '../src/engine/content-types';
import { createGame, startMission, performAction, chooseDialogue, advanceDialogue, finishMission, currentNode, clearRun } from '../src/engine/game';
import type { GameState, Mission, Profile, Walkthrough, MissionResult } from '../src/engine/types';

export const content: Content = loadContent();

export const profile: Profile = {
  name: 'Alex', sector: 'commerce', experience: 'junior', goals: ['Progresser'],
  avatar: { skin: '#E8B796', hair: 'short', hairColor: '#222', outfit: '#7C3AED', accessory: 'none' },
};

export const newGame = (): GameState => createGame(profile, content, 0);

/** Joue un parcours scripté (actions + indices de choix). Retourne le résultat. */
export function play(state: GameState, mission: Mission, wt: Walkthrough): MissionResult {
  const r = startMission(state, mission, content);
  if (!r.ok) throw new Error(r.error);
  for (const step of wt.steps) {
    const res = performAction(state, mission, content, step.action, { assignment: step.assign, toolQuality: step.toolQuality });
    if (!res.ok) throw new Error(`${mission.id}/${step.action}: ${res.error}`);
    if (res.dialogueStarted) {
      const picks = step.choices ?? [];
      let i = 0;
      let guard = 0;
      while (state.run?.dialogue && guard++ < 50) {
        const node = currentNode(state, mission)!;
        if (node.choices.length) {
          const pick = picks[i++] ?? 0;
          const c = node.choices[Math.min(pick, node.choices.length - 1)];
          chooseDialogue(state, mission, c.index);
        } else advanceDialogue(state, mission);
      }
    }
  }
  const result = finishMission(state, mission, content);
  clearRun(state);
  return result;
}
