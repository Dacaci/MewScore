import type { UserConcern, UserGoal } from '@/types/firebase';

export const GOAL_LABELS: Record<UserGoal, string> = {
  connaitre: 'Connaître ma note',
  peau: 'Avoir une plus belle peau',
  visage: 'Mettre mon visage en valeur',
  confiance: 'Prendre confiance en moi',
};

export const CONCERNS: { value: UserConcern; label: string; hint: string; keywords: string[] }[] = [
  {
    value: 'peau',
    label: 'Ma peau',
    hint: 'Teint, imperfections, éclat',
    keywords: ['peau', 'teint', 'acne', 'tache', 'pore', 'ride', 'pigment', 'imperfection', 'eclat', 'grain', 'rougeur'],
  },
  {
    value: 'machoire',
    label: 'Ma mâchoire',
    hint: 'Ovale, menton, joues',
    keywords: ['machoire', 'menton', 'mandib', 'ovale', 'jawline', 'joue', 'pommette', 'gonial', 'maxill'],
  },
  {
    value: 'regard',
    label: 'Mon regard',
    hint: 'Yeux, cernes, sourcils',
    keywords: ['yeux', 'oeil', 'regard', 'cerne', 'sourcil', 'paupiere', 'canthal', 'orbit'],
  },
  {
    value: 'cheveux',
    label: 'Mes cheveux',
    hint: 'Coiffure, densité, front',
    keywords: ['cheveu', 'coiffure', 'calvitie', 'front', 'barbe', 'pilosite', 'capillaire'],
  },
  {
    value: 'symetrie',
    label: 'Ma symétrie',
    hint: 'Proportions, harmonie',
    keywords: ['symetri', 'proportion', 'harmonie', 'equilibre', 'ratio', 'tiers'],
  },
  {
    value: 'levres',
    label: 'Mon sourire',
    hint: 'Lèvres, dents',
    keywords: ['levre', 'sourire', 'dent', 'bouche', 'philtrum'],
  },
];

export const CONCERN_LABELS: Record<UserConcern, string> = Object.fromEntries(
  CONCERNS.map((c) => [c.value, c.label.replace(/^(Ma|Mon|Mes) /, '')]),
) as Record<UserConcern, string>;

/** Minuscules sans accents, sans dependre de String.normalize (absent sur certains moteurs). */
function simplify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[àâä]/g, 'a')
    .replace(/[éèêë]/g, 'e')
    .replace(/[îï]/g, 'i')
    .replace(/[ôö]/g, 'o')
    .replace(/[ùûü]/g, 'u')
    .replace(/ç/g, 'c')
    .replace(/œ/g, 'oe');
}

/**
 * Rapproche les points faibles detectes par l'analyse des zones choisies a l'onboarding.
 * count = nombre de points faibles qui touchent au moins une de ces zones.
 */
export function matchConcerns(weaknesses: string[], concerns: UserConcern[]) {
  const chosen = CONCERNS.filter((c) => concerns.includes(c.value));
  const hitZones = new Set<UserConcern>();
  let count = 0;
  for (const weakness of weaknesses) {
    const text = simplify(weakness);
    let hit = false;
    for (const concern of chosen) {
      if (concern.keywords.some((k) => text.includes(k))) {
        hitZones.add(concern.value);
        hit = true;
      }
    }
    if (hit) count += 1;
  }
  return { count, zones: chosen.map((c) => ({ value: c.value, label: CONCERN_LABELS[c.value], hit: hitZones.has(c.value) })) };
}
