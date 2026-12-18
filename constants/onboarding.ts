import type { UserConcern, UserGoal } from '@/types/firebase';

export const GOAL_LABELS: Record<UserGoal, string> = {
  connaitre: 'Connaître ma note',
  peau: 'Avoir une plus belle peau',
  visage: 'Mettre mon visage en valeur',
  confiance: 'Prendre confiance en moi',
};

export const CONCERNS: { value: UserConcern; label: string; hint: string }[] = [
  {
    value: 'peau',
    label: 'Ma peau',
    hint: 'Teint, imperfections, éclat',
  },
  {
    value: 'machoire',
    label: 'Ma mâchoire',
    hint: 'Ovale, menton, joues',
  },
  {
    value: 'regard',
    label: 'Mon regard',
    hint: 'Yeux, cernes, sourcils',
  },
  {
    value: 'cheveux',
    label: 'Mes cheveux',
    hint: 'Coiffure, densité, front',
  },
  {
    value: 'symetrie',
    label: 'Ma symétrie',
    hint: 'Proportions, harmonie',
  },
  {
    value: 'levres',
    label: 'Mon sourire',
    hint: 'Lèvres, dents',
  },
];

export const CONCERN_LABELS: Record<UserConcern, string> = Object.fromEntries(
  CONCERNS.map((c) => [c.value, c.label.replace(/^(Ma|Mon|Mes) /, '')]),
) as Record<UserConcern, string>;
