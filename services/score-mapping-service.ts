import { scoreColor } from '@/utils/score-color';
import type { ExtraScores } from '@/services/landmark-metrics-service';
import type { FacePPAttributes, DetailedScores, LandmarkMetrics, UserGender } from '@/types/firebase';

/** Notes donnees en regardant directement la photo (analyse detaillee). null = zone non visible. */
export type PhotoScores = Partial<Record<keyof DetailedScores, number | null>>;

function clamp(value: number, min: number = 0, max: number = 100): number {
  return Math.max(min, Math.min(max, value));
}

export function getBeautyScore(beauty: FacePPAttributes['beauty'], gender?: UserGender | null): number {
  if (gender === 'homme') return beauty.male_score;
  if (gender === 'femme') return beauty.female_score;
  return (beauty.female_score + beauty.male_score) / 2;
}

/**
 * Note de peau. L'analyse renvoie des taux de detection, pas des notes : une belle peau a
 * souvent un taux "health" de 15 a 30 sur 100. On part donc surtout de ce qui se voit
 * (boutons, taches), et "health" n'est qu'un bonus.
 */
function skinScore(skin: FacePPAttributes['skinstatus']): number {
  const marks = clamp(skin.acne * 0.6 + skin.stain * 0.4) / 100;
  const bonus = Math.sqrt(clamp(skin.health) / 100);
  return 25 + 55 * (1 - marks) + 18 * bonus;
}

/**
 * Notes par zone (0 a 100), a partir des mesures du visage et de l'etat de la peau.
 * La note generale compte pour une part, car une zone se juge aussi dans l'ensemble du visage.
 * Les cheveux ne sont notes que si la photo a ete lue : aucune mesure ne les couvre.
 */
export function calculateDetailedScores(
  attributes: FacePPAttributes,
  gender?: UserGender | null,
  measured?: { metrics: LandmarkMetrics; extras: ExtraScores } | null,
  photo?: PhotoScores | null,
): DetailedScores {
  const beauty = getBeautyScore(attributes.beauty, gender);
  const { skinstatus } = attributes;
  const blend = (value: number | undefined, weight: number) =>
    value === undefined ? beauty : value * weight + beauty * (1 - weight);

  const skin = skinScore(skinstatus);
  const freshEyes = 96 - clamp(skinstatus.dark_circle) * 0.8;
  const glow = skin * 0.5 + (50 + 45 * Math.sqrt(clamp(skinstatus.health) / 100)) * 0.5;

  const base = {
    symmetry: measured?.metrics.symmetry.score ?? beauty,
    skin,
    jawline: blend(measured?.metrics.jawAngle.score, 0.5),
    eyeArea: freshEyes * 0.45 + blend(measured?.metrics.canthalTilt.score, 0.45) * 0.55,
    cheekbones: blend(measured?.extras.cheekbones, 0.45),
    eyebrows: blend(measured?.extras.eyebrows, 0.5),
    glow,
    harmony: blend(measured?.extras.proportions, 0.5),
  };

  const scores = {} as DetailedScores;
  for (const key of Object.keys(base) as (keyof typeof base)[]) {
    const seen = photo?.[key];
    // La lecture de la photo affine la mesure sans la remplacer.
    const value = typeof seen === 'number' ? base[key] * 0.6 + clamp(seen) * 0.4 : base[key];
    scores[key] = Math.round(clamp(value));
  }
  if (typeof photo?.hair === 'number') scores.hair = Math.round(clamp(photo.hair));
  return scores;
}

// Score labels for display
export const SCORE_LABELS: Record<keyof DetailedScores, { label: string }> = {
  symmetry: { label: 'Symétrie' },
  skin: { label: 'Peau' },
  jawline: { label: 'Mâchoire' },
  eyeArea: { label: 'Yeux' },
  cheekbones: { label: 'Pommettes' },
  eyebrows: { label: 'Sourcils' },
  glow: { label: 'Éclat' },
  hair: { label: 'Cheveux' },
  harmony: { label: 'Harmonie' },
};

// Get the best feature from detailed scores
export function getBestFeature(scores: DetailedScores): keyof DetailedScores {
  let best: keyof DetailedScores = 'harmony';
  let maxScore = 0;

  (Object.keys(scores) as Array<keyof DetailedScores>).forEach((key) => {
    const score = scores[key] ?? 0;
    if (score > maxScore) {
      maxScore = score;
      best = key;
    }
  });

  return best;
}

// Couleur d'une note sur 100 : rouge (basse), orange (moyenne), vert (bonne).
export function getScoreColor(score: number): string {
  return scoreColor(score, 100);
}

// Calculate average of all detailed scores
export function getAverageDetailedScore(scores: DetailedScores): number {
  const values = Object.values(scores);
  return Math.round(values.reduce((sum, val) => sum + val, 0) / values.length);
}
