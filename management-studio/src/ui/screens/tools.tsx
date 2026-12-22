import React, { useMemo, useState } from 'react';
import { Platform, Share, Text, TextInput, View } from 'react-native';
import { useStore } from '../../store/game-store';
import { Btn, Card, H, Notice, P, Pill, Row, Screen, TopBar, useRender, useTheme, fs } from '../components';
import {
  QUADRANT_LABEL, evalEisenhower, evalGrow, evalRaci, evalSbi, evalSmart, growExport, raciExport, sbiExport, smartExport,
  type EisenTask, type GrowInput, type Quadrant, type Raci, type RaciInput, type SbiInput, type SmartInput, type ToolEval,
} from '../../engine/tools';
import type { ToolId } from '../../engine/types';
import { toolInfo } from '../tool-info';

const DEFAULT_EISEN: EisenTask[] = [
  { id: 'a', label: 'Panne bloquante chez un client, à régler avant 15 h', urgent: true, important: true },
  { id: 'b', label: 'Préparer la formation de l’équipe (dans un mois)', urgent: false, important: true },
  { id: 'c', label: 'Répondre à un appel commercial non sollicité', urgent: true, important: false },
  { id: 'd', label: 'Ranger d’anciens fichiers partagés', urgent: false, important: false },
];
const DEFAULT_RACI = { tasks: ['Rédiger le plan', 'Valider le plan', 'Informer les clients'], people: ['Vous', 'Emma', 'Lucas'] };

async function doExport(text: string) {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) { await navigator.clipboard.writeText(text); return 'Copié dans le presse-papiers.'; }
    await Share.share({ message: text });
    return 'Partagé.';
  } catch { return 'Export impossible sur cet appareil.'; }
}

function Field({ label, value, onChange, hint, lines = 2 }: { label: string; value: string; onChange: (v: string) => void; hint?: string; lines?: number }) {
  const th = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: th.text, fontWeight: '700', fontSize: fs(th, 14) }}>{label}</Text>
      {hint ? <Text style={{ color: th.sub, fontSize: fs(th, 12) }}>{hint}</Text> : null}
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline numberOfLines={lines} placeholderTextColor={th.sub}
        style={{ minHeight: 40 * (lines / 2), backgroundColor: th.card2, color: th.text, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: th.border, fontSize: fs(th, 15), textAlignVertical: 'top' }} />
    </View>
  );
}

export function ToolScreen({ tool, actionId }: { tool: ToolId; actionId?: string }) {
  const th = useTheme();
  const st = useStore();
  const render = useRender();
  const info = toolInfo(tool)!;
  const run = st.active()?.run;
  const mission = run ? st.content.missions[run.missionId] : undefined;
  const action = mission?.actions.find((a) => a.id === actionId);
  const data = (action?.tool?.data ?? {}) as { tasks?: unknown; people?: string[] };

  const [result, setResult] = useState<ToolEval | null>(null);
  const [exportText, setExportText] = useState<string>('');
  const [msg, setMsg] = useState('');

  // états des outils
  const eisenTasks = (Array.isArray(data.tasks) && tool === 'eisenhower' ? data.tasks : DEFAULT_EISEN) as EisenTask[];
  const [placed, setPlaced] = useState<Record<string, Quadrant | undefined>>({});
  const [smart, setSmart] = useState<SmartInput>({ specific: '', measurable: '', achievable: '', relevant: '', timebound: '' });
  const raciBase = tool === 'raci' && Array.isArray(data.tasks) ? { tasks: data.tasks as string[], people: data.people ?? [] } : DEFAULT_RACI;
  const [grid, setGrid] = useState<Raci[][]>(() => raciBase.tasks.map(() => raciBase.people.map(() => '' as Raci)));
  const [sbi, setSbi] = useState<SbiInput>({ situation: '', behavior: '', impact: '', next: '' });
  const [grow, setGrow] = useState<GrowInput>({ goal: '', reality: '', options: '', will: '' });

  const evaluate = () => {
    let r: ToolEval; let ex = '';
    if (tool === 'eisenhower') r = evalEisenhower(eisenTasks, placed);
    else if (tool === 'smart') { r = evalSmart(smart); ex = smartExport(smart); }
    else if (tool === 'raci') { const i: RaciInput = { ...raciBase, grid }; r = evalRaci(i); ex = raciExport(i); }
    else if (tool === 'sbi') { r = evalSbi(sbi); ex = sbiExport(sbi); }
    else { r = evalGrow(grow); ex = growExport(grow); }
    setResult(r); setExportText(ex);
  };

  const useInMission = () => {
    if (!result || !actionId) return;
    const res = st.act(actionId, { toolQuality: result.quality });
    if (res.ok) st.back();
  };

  const cycleRaci = (r: number, c: number) => {
    const order: Raci[] = ['', 'R', 'A', 'C', 'I'];
    setGrid((g) => g.map((row, ri) => (ri !== r ? row : row.map((v, ci) => (ci !== c ? v : order[(order.indexOf(v) + 1) % order.length])))));
  };

  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={info.name} />
      <Screen>
        <Card><P>{info.summary}</P><P dim size={13}>Quand l’utiliser : {info.when}</P><P dim size={13}>Exemple : {info.example}</P></Card>
        {action ? <Notice>Utilisation en mission : atteignez une qualité d’au moins {action.tool?.minQuality ?? 60}/100 pour obtenir l’effet attendu. Coût : {action.cost} unité(s) de temps.</Notice> : null}

        {tool === 'eisenhower' && eisenTasks.map((t) => (
          <Card key={t.id}>
            <P>{render(t.label)}</P>
            <Row wrap>
              {(['do', 'plan', 'delegate', 'drop'] as Quadrant[]).map((q) => (
                <Btn key={q} small kind={placed[t.id] === q ? 'primary' : 'secondary'} label={QUADRANT_LABEL[q]} onPress={() => setPlaced((p) => ({ ...p, [t.id]: q }))} />
              ))}
            </Row>
          </Card>
        ))}

        {tool === 'smart' && <>
          <Field label="S — Spécifique" hint="Quoi, pour qui, pourquoi ?" value={smart.specific} onChange={(v) => setSmart({ ...smart, specific: v })} />
          <Field label="M — Mesurable" hint="Un chiffre, un indicateur." value={smart.measurable} onChange={(v) => setSmart({ ...smart, measurable: v })} />
          <Field label="A — Atteignable" hint="Avec quelles ressources ?" value={smart.achievable} onChange={(v) => setSmart({ ...smart, achievable: v })} />
          <Field label="R — Réaliste / pertinent" hint="Pourquoi est-ce important pour l’équipe ?" value={smart.relevant} onChange={(v) => setSmart({ ...smart, relevant: v })} />
          <Field label="T — Temporel" hint="Quelle échéance ?" value={smart.timebound} onChange={(v) => setSmart({ ...smart, timebound: v })} />
        </>}

        {tool === 'raci' && <Card>
          <Text style={{ color: th.sub, fontSize: fs(th, 12) }}>Touchez une case pour changer : R (réalise), A (approuve — un seul), C (consulté), I (informé).</Text>
          <Row><View style={{ flex: 2 }} />{raciBase.people.map((p) => <Text key={p} style={{ flex: 1, textAlign: 'center', color: th.text, fontWeight: '700', fontSize: fs(th, 12) }}>{p}</Text>)}</Row>
          {raciBase.tasks.map((t, r) => (
            <Row key={t}>
              <Text style={{ flex: 2, color: th.text, fontSize: fs(th, 13) }}>{render(t)}</Text>
              {raciBase.people.map((p, c) => <View key={p} style={{ flex: 1, alignItems: 'center' }}><Btn small kind={grid[r][c] ? 'primary' : 'secondary'} label={grid[r][c] || '·'} a11y={`${t}, ${p}, ${grid[r][c] || 'vide'}`} onPress={() => cycleRaci(r, c)} /></View>)}
            </Row>
          ))}
        </Card>}

        {tool === 'sbi' && <>
          <Field label="Situation" hint="Quand, où ?" value={sbi.situation} onChange={(v) => setSbi({ ...sbi, situation: v })} />
          <Field label="Comportement" hint="Ce que vous avez observé, sans jugement ni « toujours / jamais »." value={sbi.behavior} onChange={(v) => setSbi({ ...sbi, behavior: v })} />
          <Field label="Impact" hint="L’effet concret sur l’équipe, le client, le résultat." value={sbi.impact} onChange={(v) => setSbi({ ...sbi, impact: v })} />
          <Field label="Suite" hint="Ce que vous proposez ou demandez." value={sbi.next} onChange={(v) => setSbi({ ...sbi, next: v })} />
        </>}

        {tool === 'grow' && <>
          <Field label="G — Goal (objectif)" value={grow.goal} onChange={(v) => setGrow({ ...grow, goal: v })} />
          <Field label="R — Reality (réalité)" value={grow.reality} onChange={(v) => setGrow({ ...grow, reality: v })} />
          <Field label="O — Options (une par ligne)" lines={4} value={grow.options} onChange={(v) => setGrow({ ...grow, options: v })} />
          <Field label="W — Will (engagement)" value={grow.will} onChange={(v) => setGrow({ ...grow, will: v })} />
        </>}

        <Btn label="Évaluer mon travail" onPress={evaluate} />
        {result ? (
          <Card accent={result.quality >= 75 ? th.good : th.warn}>
            <H size={18}>Qualité : {result.quality}/100</H>
            {result.feedback.length === 0 ? <P>Excellent : rien à corriger.</P> : result.feedback.map((f, i) => <P key={i} dim>• {render(f)}</P>)}
            {action ? <Btn label={result.quality >= (action.tool?.minQuality ?? 60) ? 'Utiliser dans la mission' : 'Utiliser quand même (effet réduit)'} kind="gold" onPress={useInMission} /> : null}
            {exportText ? <Btn kind="secondary" label="Exporter / copier le modèle" onPress={async () => setMsg(await doExport(exportText))} /> : null}
            {msg ? <Pill label={msg} color={th.accent2} /> : null}
          </Card>
        ) : null}
      </Screen>
    </View>
  );
}
