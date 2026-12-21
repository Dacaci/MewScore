import { Timestamp } from 'firebase/firestore';

import type { DetailedScores, FacePPAttributes, LandmarkMetrics } from '@/types/firebase';

/** Donnees de demonstration du mode apercu design (developpement uniquement, jamais en production). */
export const PREVIEW_ATTRIBUTES: FacePPAttributes = {
  beauty: { female_score: 71, male_score: 68 },
  skinstatus: { dark_circle: 38, stain: 22, acne: 18, health: 9 },
  age: { value: 27 },
  gender: { value: 'Male' },
  emotion: { neutral: 80, happiness: 20 },
  facequality: { value: 88, threshold: 70 },
};

/** Mesures reelles de la photo de demonstration. */
export const PREVIEW_METRICS: LandmarkMetrics = {
  symmetry: { value: 0.5, score: 93 },
  ipdRatio: { value: 46, score: 95 },
  canthalTilt: { value: 4.3, score: 96 },
  fwhr: { value: 1.71, score: 93 },
  faceThirds: { middle: 51, lower: 49, score: 92 },
  midfaceRatio: { value: 1.05, score: 90 },
  jawAngle: { value: 137, score: 89 },
  noseRatio: { value: 25, score: 94 },
  mouthRatio: { value: 36, score: 92 },
  lipRatio: { value: 1.7, score: 92 },
  philtrumToChinRatio: { value: 0.43, score: 94 },
};

export const PREVIEW_SCORES: DetailedScores = {
  symmetry: 82,
  skin: 61,
  jawline: 74,
  eyeArea: 48,
  cheekbones: 77,
  eyebrows: 63,
  glow: 66,
  harmony: 79,
};

export const PREVIEW_TEXTS = {
  strengths: ['Visage bien équilibré', 'Regard droit et symétrique', 'Mâchoire régulière'],
  weaknesses: ['Cernes marqués', 'Teint un peu terne', 'Sourcils peu définis'],
  summary:
    'Tes traits sont bien équilibrés, surtout les yeux et la mâchoire. Commence par le contour des yeux : c’est ce qui fatigue le plus ton visage.',
  tips: [
    { title: 'Dégonfler le contour des yeux', description: 'Chaque matin, 5 minutes de froid puis un soin à la caféine. L’effet dure quelques heures.' },
    { title: 'Réveiller le teint', description: 'Vitamine C le matin, puis crème solaire SPF 50. Compte 8 semaines pour voir la différence.' },
    { title: 'Nettoyer les sourcils', description: 'Enlève seulement les poils sous la ligne, une fois par semaine. Brosse vers le haut avant de couper.' },
  ],
};

const NOTES = [6.8, 6.6, 6.7, 6.3, 6.4, 6.1];

export const PREVIEW_SCANS = NOTES.map((pslRating, i) => ({
  id: `apercu-${i}`,
  photoUrl: '',
  pslRating,
  tier: 'chadlite' as const,
  percentile: 7,
  createdAt: Timestamp.fromMillis(Date.now() - i * 14 * 86_400_000 - 3_600_000),
  strengths: PREVIEW_TEXTS.strengths,
  weaknesses: PREVIEW_TEXTS.weaknesses,
  improvements: [],
  rawAttributes: PREVIEW_ATTRIBUTES,
  detailedScores: PREVIEW_SCORES,
  landmarkMetrics: PREVIEW_METRICS,
}));
