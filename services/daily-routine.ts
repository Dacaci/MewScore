import AsyncStorage from '@react-native-async-storage/async-storage';

import { programmesFor, type Programme } from '@/constants/programmes';
import type { DetailedScores } from '@/types/firebase';

/** Duree du programme. */
export const PROGRAM_DAYS = 30;

const START_KEY = 'program30:start';
const DONE_KEY = (day: string) => `program30:done:${day}`;
const STREAK_KEY = 'program30:streak';

export interface RoutineTask {
  id: string;
  label: string;
}

export interface ProgramState {
  /** Jour du programme (1 a 30). */
  day: number;
  daysLeft: number;
  streak: number;
  tasks: RoutineTask[];
  doneIds: string[];
  /** Nom de la zone travaillee en priorite. */
  focus: string;
}

/** Zone la plus basse -> programme qui la travaille, et son nom affiche. */
const ZONE_PROGRAMME: Record<keyof DetailedScores, { id: string; label: string }> = {
  skin: { id: 'peau', label: 'Peau' },
  glow: { id: 'peau', label: 'Éclat' },
  eyeArea: { id: 'yeux', label: 'Yeux' },
  eyebrows: { id: 'sourcils', label: 'Sourcils' },
  hair: { id: 'cheveux', label: 'Cheveux' },
  jawline: { id: 'machoire', label: 'Mâchoire' },
  cheekbones: { id: 'machoire', label: 'Pommettes' },
  symmetry: { id: 'symetrie', label: 'Symétrie' },
  harmony: { id: 'posture', label: 'Harmonie' },
};

const BASICS: (RoutineTask & { overlap: RegExp })[] = [
  { id: 'base_eau', label: 'Boire de l’eau à chaque repas', overlap: /boire/i },
  { id: 'base_sommeil', label: 'Dormir 7 à 9 h', overlap: /dorm|sommeil|coucher|nuit|au lit/i },
  { id: 'base_soleil', label: 'Mettre de la crème solaire', overlap: /solaire|spf/i },
];

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetween(fromKey: string, toKey: string): number {
  const from = new Date(`${fromKey}T12:00:00`);
  const to = new Date(`${toKey}T12:00:00`);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

function weakestZone(scores?: DetailedScores): keyof DetailedScores {
  if (!scores) return 'skin';
  const entries = Object.entries(scores) as [keyof DetailedScores, number][];
  const valid = entries.filter(([k, v]) => typeof v === 'number' && k in ZONE_PROGRAMME);
  if (valid.length === 0) return 'skin';
  return valid.sort((a, b) => a[1] - b[1])[0][0];
}

/** Programme qui travaille la zone la plus basse du dernier scan. */
export function recommendedProgramme(
  scores: DetailedScores | undefined,
  gender: string | null | undefined,
): Programme {
  const list = programmesFor(gender);
  const { id } = ZONE_PROGRAMME[weakestZone(scores)];
  // Le programme Sourcils n'existe que pour les femmes : chez l'homme, c'est Regard qui les traite.
  return list.find((p) => p.id === id) ?? list.find((p) => p.id === 'yeux') ?? list[0];
}

/** Routine du jour : 2 exercices du programme de la zone la plus basse + 1 habitude de base. */
function buildTasks(programme: Programme | undefined, day: number): RoutineTask[] {
  const week = programme?.weeks[Math.min(programme.weeks.length - 1, Math.floor((day - 1) / 7))];
  const pool = week?.tasks ?? [];
  const picked: RoutineTask[] = [];
  for (let i = 0; i < pool.length && picked.length < 2; i++) {
    picked.push(pool[(day + i) % pool.length]);
  }
  // Une habitude de base qui ne repete pas deja une tache du jour.
  const basics = BASICS.filter((b) => !picked.some((t) => b.overlap.test(t.label)));
  const basic = basics[day % Math.max(1, basics.length)] ?? BASICS[0];
  picked.push({ id: basic.id, label: basic.label });
  return picked;
}

export async function loadProgram(
  scores: DetailedScores | undefined,
  gender: string | null | undefined,
): Promise<ProgramState> {
  const today = todayKey();
  let start = await AsyncStorage.getItem(START_KEY);
  if (!start) {
    start = today;
    await AsyncStorage.setItem(START_KEY, start);
  }
  const day = Math.min(PROGRAM_DAYS, Math.max(1, daysBetween(start, today) + 1));

  const target = ZONE_PROGRAMME[weakestZone(scores)];
  const programme = recommendedProgramme(scores, gender);

  const doneRaw = await AsyncStorage.getItem(DONE_KEY(today));
  const doneIds: string[] = doneRaw ? JSON.parse(doneRaw) : [];

  return {
    day,
    daysLeft: PROGRAM_DAYS - day,
    streak: await readStreak(today),
    tasks: buildTasks(programme, day),
    doneIds,
    focus: target.label,
  };
}

async function readStreak(today: string): Promise<number> {
  const raw = await AsyncStorage.getItem(STREAK_KEY);
  if (!raw) return 0;
  const { count, last } = JSON.parse(raw) as { count: number; last: string };
  // La serie tient si le dernier jour complet est aujourd'hui ou hier.
  return daysBetween(last, today) <= 1 ? count : 0;
}

/**
 * Coche ou decoche une tache. La journee compte pour la serie quand toutes les taches
 * accessibles (requiredIds) sont faites. Renvoie les taches faites et la serie a jour.
 */
export async function toggleTask(
  taskId: string,
  requiredIds: string[],
): Promise<{ doneIds: string[]; streak: number }> {
  const today = todayKey();
  const raw = await AsyncStorage.getItem(DONE_KEY(today));
  const current: string[] = raw ? JSON.parse(raw) : [];
  const doneIds = current.includes(taskId) ? current.filter((id) => id !== taskId) : [...current, taskId];
  await AsyncStorage.setItem(DONE_KEY(today), JSON.stringify(doneIds));

  // Journee complete : la serie avance d'un jour (une seule fois par jour).
  if (requiredIds.every((id) => doneIds.includes(id))) {
    const streakRaw = await AsyncStorage.getItem(STREAK_KEY);
    const prev = streakRaw ? (JSON.parse(streakRaw) as { count: number; last: string }) : null;
    if (!prev || prev.last !== today) {
      const count = prev && daysBetween(prev.last, today) === 1 ? prev.count + 1 : 1;
      await AsyncStorage.setItem(STREAK_KEY, JSON.stringify({ count, last: today }));
    }
  }
  return { doneIds, streak: await readStreak(today) };
}
