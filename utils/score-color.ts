/**
 * Couleurs des notes. Regle de la marque :
 * rouge = probleme / note basse, orange = note moyenne, vert = bonne note / potentiel.
 * L'indigo (couleur de la marque) n'est jamais utilise pour juger une note.
 */
export const SCORE_RED = '#FF3B30';
export const SCORE_ORANGE = '#FF9500';
export const SCORE_GREEN = '#34C759';

/** Couleur d'une note (sur 10 par defaut, ou sur `max`). */
export function scoreColor(score: number, max = 10): string {
  const ratio = max > 0 ? score / max : 0;
  if (ratio < 0.5) return SCORE_RED;
  if (ratio < 0.7) return SCORE_ORANGE;
  return SCORE_GREEN;
}

/** Fond tres leger d'une couleur de note (pastilles, barres de fond). */
export function softColor(hex: string, alpha = 0.12): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
