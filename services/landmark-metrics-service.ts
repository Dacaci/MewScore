import type { FacePPHeadPose, FacePPLandmark, LandmarkPoint, LandmarkMetrics, UserGender } from '@/types/firebase';

/**
 * Mesures du visage a partir des points renvoyes par l'analyse.
 *
 * Trois regles :
 * 1. On redresse d'abord le visage (la ligne des yeux devient horizontale).
 * 2. La largeur du visage se mesure aux pommettes, son point le plus large.
 * 3. Une note depend de l'ecart a la zone de reference, compte en variations normales
 *    entre les gens (`spread`) : un petit ecart coute peu, et une mesure ne vaut jamais 0.
 */

function dist(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function mid(p: LandmarkPoint, q: LandmarkPoint): LandmarkPoint {
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

const DEG = 180 / Math.PI;

/** Note au bord de la zone de reference, et plancher tres loin de cette zone. */
const EDGE_SCORE = 86;
const FLOOR_SCORE = 28;

interface Reference {
  min: number;
  max: number;
  /** Variation normale entre deux personnes. */
  spread: number;
}

/**
 * Note de 0 a 100. Dans la zone de reference : 86 a 98. A une variation normale de la zone : ~75.
 * A deux : ~54. Au-dela, la note tend vers 28.
 */
export function scoreFromReference(value: number, { min, max, spread }: Reference): number {
  if (!Number.isFinite(value)) return 60;
  const center = (min + max) / 2;
  const half = (max - min) / 2;
  const deviation = Math.abs(value - center);
  if (deviation <= half) return 98 - (deviation / half) * (98 - EDGE_SCORE);
  const z = (deviation - half) / spread;
  return FLOOR_SCORE + (EDGE_SCORE - FLOOR_SCORE) * Math.exp((-z * z) / 5);
}

/**
 * Zones de reference, mesurees avec ces memes points. Elles sont larges expres :
 * la largeur du nez ou l'ecart des yeux varient beaucoup selon les origines.
 */
const REFERENCES = {
  fwhr: { min: 1.6, max: 2.0, spread: 0.16 },
  midShare: { min: 45, max: 53, spread: 3.5 },
  canthalTilt: { min: 1.5, max: 8, spread: 2.6 },
  ipdRatio: { min: 44, max: 50, spread: 3 },
  noseRatio: { min: 23, max: 29.5, spread: 3 },
  mouthRatio: { min: 34, max: 42, spread: 4 },
  lipRatio: { min: 1.2, max: 1.9, spread: 0.4 },
  philtrumToChin: { min: 0.28, max: 0.5, spread: 0.12 },
  midfaceRatio: { min: 0.9, max: 1.08, spread: 0.09 },
  jawAngleMan: { min: 128, max: 138, spread: 5 },
  jawAngleWoman: { min: 131, max: 142, spread: 5 },
  cheekTaper: { min: 0.72, max: 0.82, spread: 0.05 },
  symmetry: { min: -1.2, max: 1.2, spread: 1.1 },
  browShape: { min: 3.5, max: 10, spread: 3 },
  browBalance: { min: -1.5, max: 1.5, spread: 1.5 },
} satisfies Record<string, Reference>;

/** Notes calculees qui n'ont pas leur propre ligne dans les metriques, mais servent aux zones. */
export interface ExtraScores {
  /** Relief des pommettes : rapport entre la largeur aux pommettes et a la machoire. */
  cheekbones: number;
  /** Forme et equilibre des sourcils. */
  eyebrows: number;
  /** Equilibre general des proportions. */
  proportions: number;
}

/** Au-dela de cet angle, un visage tourne fausse les mesures. */
export const MAX_YAW = 28;
export const MAX_PITCH = 28;

/**
 * Confiance dans les mesures selon l'orientation de la tete : 1 de face, puis moins.
 * Une mesure peu fiable est ramenee vers une note neutre au lieu de penaliser la personne.
 */
export function poseConfidence(pose?: FacePPHeadPose | null): number {
  if (!pose) return 0.85;
  const fade = (angle: number, ok: number, max: number) =>
    1 - Math.min(1, Math.max(0, (Math.abs(angle) - ok) / (max - ok)));
  return Math.max(0.3, fade(pose.yaw_angle, 8, 32) * fade(pose.pitch_angle, 12, 34));
}

/** Tourne tous les points pour que la ligne des yeux soit horizontale. */
function straighten(landmark: FacePPLandmark): FacePPLandmark {
  const angle = -Math.atan2(
    landmark.right_eye_center.y - landmark.left_eye_center.y,
    landmark.right_eye_center.x - landmark.left_eye_center.x,
  );
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const out: Record<string, LandmarkPoint> = {};
  for (const [key, p] of Object.entries(landmark) as [string, LandmarkPoint][]) {
    out[key] = { x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos };
  }
  return out as unknown as FacePPLandmark;
}

/** Angle (en degres) au point b, entre a et c. */
function angleAt(a: LandmarkPoint, b: LandmarkPoint, c: LandmarkPoint): number {
  let deg = Math.abs((Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * DEG);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

export function computeLandmarkMetrics(
  landmark: FacePPLandmark,
  options: { pose?: FacePPHeadPose | null; gender?: UserGender | null } = {},
): { metrics: LandmarkMetrics; extras: ExtraScores; confidence: number } {
  const l = straighten(landmark);
  const confidence = poseConfidence(options.pose);
  const point = (name: string) => (l as unknown as Record<string, LandmarkPoint>)[name];
  const contourWidth = (i: number) => Math.abs(point(`contour_right${i}`).x - point(`contour_left${i}`).x);

  /** Note ramenee vers 72 (neutre) quand la photo n'est pas prise de face. */
  const rate = (value: number, reference: Reference): number =>
    Math.round(72 + (scoreFromReference(value, reference) - 72) * confidence);
  const round = (value: number, digits: number): number => Number(value.toFixed(digits));

  // Largeur aux pommettes : le plus large des niveaux du contour, des yeux au bas des joues.
  const faceWidth = Math.max(contourWidth(1), contourWidth(2), contourWidth(3), contourWidth(4));
  const share = (value: number) => (value / faceWidth) * 100;

  const browY = mean([l.left_eyebrow_lower_middle.y, l.right_eyebrow_lower_middle.y]);
  const eyeY = mean([l.left_eye_center.y, l.right_eye_center.y]);
  const noseBase = l.nose_contour_lower_middle.y;
  const lipTop = l.mouth_upper_lip_top.y;
  const lipBottom = l.mouth_lower_lip_bottom.y;
  const chin = l.contour_chin.y;

  // Largeur / hauteur : hauteur du sourcil a la levre superieure (definition usuelle du ratio).
  const fwhr = faceWidth / (lipTop - browY);

  // La racine des cheveux n'est pas reperee : on compare le milieu et le bas du visage.
  const middle = ((noseBase - browY) / (chin - browY)) * 100;

  // Inclinaison des yeux : positive quand le coin externe est plus haut que le coin interne.
  const tilt = (inner: LandmarkPoint, outer: LandmarkPoint) =>
    Math.atan2(inner.y - outer.y, Math.abs(outer.x - inner.x)) * DEG;
  const canthalTilt = mean([
    tilt(l.left_eye_right_corner, l.left_eye_left_corner),
    tilt(l.right_eye_left_corner, l.right_eye_right_corner),
  ]);

  const ipd = dist(l.left_eye_pupil, l.right_eye_pupil);
  const ipdRatio = share(ipd);
  const noseRatio = share(dist(l.nose_left, l.nose_right));
  const mouthRatio = share(dist(l.mouth_left_corner, l.mouth_right_corner));

  const upperLip = l.mouth_upper_lip_bottom.y - lipTop;
  const lowerLip = lipBottom - l.mouth_lower_lip_top.y;
  const lipRatio = lowerLip / Math.max(upperLip, 1);

  // Angle de la machoire vue de face : bord du visage -> angle de la machoire -> menton.
  const jawAngle = mean([
    angleAt(l.contour_left1, l.contour_left6, l.contour_chin),
    angleAt(l.contour_right1, l.contour_right6, l.contour_chin),
  ]);

  // Compacite du milieu du visage : ecart des pupilles / distance yeux -> levre superieure.
  const midfaceRatio = ipd / (lipTop - eyeY);
  const philtrumToChin = (lipTop - noseBase) / Math.max(chin - lipBottom, 1);

  // Symetrie : ecart du milieu de chaque paire de points par rapport a l'axe du visage.
  // Contour et traits ont chacun leur axe, car une tete un peu tournee les decale differemment.
  const pairs = {
    outline: [2, 3, 4, 5, 6, 7, 8].map((i) => [point(`contour_left${i}`), point(`contour_right${i}`)]),
    features: [
      [l.left_eye_left_corner, l.right_eye_right_corner],
      [l.left_eye_right_corner, l.right_eye_left_corner],
      [l.left_eyebrow_left_corner, l.right_eyebrow_right_corner],
      [l.left_eyebrow_right_corner, l.right_eyebrow_left_corner],
      [l.nose_left, l.nose_right],
      [l.mouth_left_corner, l.mouth_right_corner],
    ],
  };
  const spreadOf = (group: LandmarkPoint[][]) => {
    const axis = median(group.map(([a, b]) => mid(a, b).x));
    return mean(group.map(([a, b]) => Math.abs(mid(a, b).x - axis)));
  };
  const heightGap = mean(pairs.features.map(([a, b]) => Math.abs(a.y - b.y)));
  const symmetry = share((spreadOf(pairs.outline) + spreadOf(pairs.features) + heightGap) / 3);

  const metrics: LandmarkMetrics = {
    symmetry: { value: round(symmetry, 1), score: rate(symmetry, REFERENCES.symmetry) },
    ipdRatio: { value: round(ipdRatio, 0), score: rate(ipdRatio, REFERENCES.ipdRatio) },
    canthalTilt: { value: round(canthalTilt, 1), score: rate(canthalTilt, REFERENCES.canthalTilt) },
    fwhr: { value: round(fwhr, 2), score: rate(fwhr, REFERENCES.fwhr) },
    faceThirds: {
      middle: round(middle, 0),
      lower: 100 - round(middle, 0),
      score: rate(middle, REFERENCES.midShare),
    },
    midfaceRatio: { value: round(midfaceRatio, 2), score: rate(midfaceRatio, REFERENCES.midfaceRatio) },
    jawAngle: {
      value: round(jawAngle, 0),
      score: rate(jawAngle, options.gender === 'femme' ? REFERENCES.jawAngleWoman : REFERENCES.jawAngleMan),
    },
    noseRatio: { value: round(noseRatio, 0), score: rate(noseRatio, REFERENCES.noseRatio) },
    mouthRatio: { value: round(mouthRatio, 0), score: rate(mouthRatio, REFERENCES.mouthRatio) },
    lipRatio: { value: round(lipRatio, 1), score: rate(lipRatio, REFERENCES.lipRatio) },
    philtrumToChinRatio: { value: round(philtrumToChin, 2), score: rate(philtrumToChin, REFERENCES.philtrumToChin) },
  };

  // Sourcils : hauteur de l'arche, et equilibre entre les deux cotes.
  const arch = (inner: LandmarkPoint, outer: LandmarkPoint, top: LandmarkPoint) =>
    share(mid(inner, outer).y - top.y);
  const leftArch = arch(l.left_eyebrow_right_corner, l.left_eyebrow_left_corner, l.left_eyebrow_upper_middle);
  const rightArch = arch(l.right_eyebrow_left_corner, l.right_eyebrow_right_corner, l.right_eyebrow_upper_middle);
  const leftGap = share(l.left_eye_center.y - l.left_eyebrow_lower_middle.y);
  const rightGap = share(l.right_eye_center.y - l.right_eyebrow_lower_middle.y);

  const extras: ExtraScores = {
    cheekbones: rate(contourWidth(6) / faceWidth, REFERENCES.cheekTaper),
    eyebrows: Math.round(
      rate(mean([leftArch, rightArch]), REFERENCES.browShape) * 0.6 +
        rate(leftGap - rightGap, REFERENCES.browBalance) * 0.4,
    ),
    proportions: Math.round(
      mean([
        metrics.fwhr.score,
        metrics.faceThirds.score,
        metrics.ipdRatio.score,
        metrics.noseRatio.score,
        metrics.mouthRatio.score,
        metrics.midfaceRatio?.score ?? 72,
      ]),
    ),
  };

  return { metrics, extras, confidence };
}

export type FacialMetricKey = keyof LandmarkMetrics;

/** Ordre d'affichage, du plus parlant au plus technique. */
export const FACIAL_METRIC_ORDER: FacialMetricKey[] = [
  'symmetry',
  'ipdRatio',
  'canthalTilt',
  'fwhr',
  'faceThirds',
  'midfaceRatio',
  'jawAngle',
  'noseRatio',
  'mouthRatio',
  'lipRatio',
  'philtrumToChinRatio',
];

const number = (value: number, digits: number) => value.toFixed(digits).replace('.', ',');

/** Valeur d'une metrique telle qu'on l'affiche (ex. « 47 % », « +4,2° »). */
export function formatMetric(key: FacialMetricKey, metrics: LandmarkMetrics): string {
  if (key === 'faceThirds') {
    const { middle, lower } = metrics.faceThirds;
    return `${Math.round(middle)} / ${Math.round(lower)} %`;
  }
  const value = metrics[key]?.value;
  if (typeof value !== 'number') return '–';
  switch (key) {
    case 'symmetry':
      return `${number(value, 1)} %`;
    case 'canthalTilt':
      return `${value >= 0 ? '+' : '−'}${number(Math.abs(value), 1)}°`;
    case 'jawAngle':
      return `${Math.round(value)}°`;
    case 'ipdRatio':
    case 'noseRatio':
    case 'mouthRatio':
      return `${Math.round(value)} %`;
    case 'lipRatio':
      return number(value, 1);
    default:
      return number(value, 2);
  }
}

/** Zone de reference utilisee pour chaque mesure. */
function referenceOf(key: FacialMetricKey, gender?: UserGender | null): Reference {
  switch (key) {
    case 'faceThirds':
      return REFERENCES.midShare;
    case 'jawAngle':
      return gender === 'femme' ? REFERENCES.jawAngleWoman : REFERENCES.jawAngleMan;
    case 'philtrumToChinRatio':
      return REFERENCES.philtrumToChin;
    // L'ecart de symetrie est affiche en valeur absolue : 0 est le meilleur resultat.
    case 'symmetry':
      return { ...REFERENCES.symmetry, min: 0 };
    default:
      return REFERENCES[key];
  }
}

/** Place d'une mesure sur la regle (0 a 1) et bornes de la zone de reference. */
export function metricPosition(
  key: FacialMetricKey,
  metrics: LandmarkMetrics,
  gender?: UserGender | null,
): { position: number; from: number; to: number } | null {
  const value = key === 'faceThirds' ? metrics.faceThirds?.middle : metrics[key]?.value;
  if (typeof value !== 'number') return null;
  const { min, max, spread } = referenceOf(key, gender);
  const low = key === 'symmetry' ? 0 : min - spread * 3;
  const high = max + spread * 3;
  const place = (v: number) => Math.max(0, Math.min(1, (v - low) / (high - low)));
  return { position: place(value), from: place(min), to: place(max) };
}

/** Repere affiche ; l'angle de la machoire n'est pas le meme chez l'homme et chez la femme. */
export function metricReference(key: FacialMetricKey, gender?: UserGender | null): string {
  if (key === 'jawAngle' && gender) {
    const { min, max } = referenceOf(key, gender);
    return `${min} à ${max}°`;
  }
  return FACIAL_METRIC_INFO[key].ideal;
}

export const FACIAL_METRIC_INFO: Record<
  FacialMetricKey,
  { label: string; ideal: string; description: string }
> = {
  symmetry: {
    label: 'Symétrie',
    ideal: 'moins de 1,2 %',
    description:
      'Écart moyen entre les deux côtés du visage. Personne n’est à 0 % : un visage parfaitement symétrique paraît même étrange.',
  },
  ipdRatio: {
    label: 'Espacement des yeux',
    ideal: '44 à 50 %',
    description: 'Distance entre les deux pupilles, comparée à la largeur du visage aux pommettes.',
  },
  canthalTilt: {
    label: 'Inclinaison des yeux',
    ideal: '+1,5 à +8°',
    description: 'Angle entre le coin interne et le coin externe de l’œil. Positif : le coin externe est plus haut.',
  },
  fwhr: {
    label: 'Largeur / hauteur',
    ideal: '1,60 à 2,00',
    description:
      'Largeur aux pommettes divisée par la hauteur entre les sourcils et la lèvre du haut. Plus le chiffre est grand, plus le visage est large.',
  },
  faceThirds: {
    label: 'Milieu / bas du visage',
    ideal: 'autour de 50 / 50',
    description: 'Part du milieu (sourcils à la base du nez) et du bas (base du nez au menton).',
  },
  midfaceRatio: {
    label: 'Milieu du visage',
    ideal: '0,90 à 1,08',
    description:
      'Écart des pupilles comparé à la distance entre les yeux et la bouche. Proche de 1 : un milieu de visage compact.',
  },
  jawAngle: {
    label: 'Angle de la mâchoire',
    ideal: '128 à 142°',
    description: 'Angle de la mâchoire vue de face. Plus il est petit, plus la mâchoire est carrée.',
  },
  noseRatio: {
    label: 'Largeur du nez',
    ideal: '23 à 29 %',
    description: 'Largeur du nez comparée à celle du visage. Elle varie beaucoup selon les origines.',
  },
  mouthRatio: {
    label: 'Largeur de la bouche',
    ideal: '34 à 42 %',
    description: 'Largeur de la bouche au repos, comparée à celle du visage. Un sourire l’élargit.',
  },
  lipRatio: {
    label: 'Lèvre du bas / du haut',
    ideal: '1,2 à 1,9',
    description: 'Épaisseur de la lèvre du bas divisée par celle du haut. La lèvre du bas est presque toujours plus épaisse.',
  },
  philtrumToChinRatio: {
    label: 'Philtrum / menton',
    ideal: '0,28 à 0,50',
    description: 'Hauteur entre le nez et la lèvre du haut, comparée à celle du menton.',
  },
};
