import type { FacePPLandmark } from '@/types/firebase';

/** Endroits du visage ou l'on peut poser un probleme. */
export type FaceSpot =
  | 'forehead'
  | 'leftBrow'
  | 'rightBrow'
  | 'leftUnderEye'
  | 'rightUnderEye'
  | 'leftCheek'
  | 'rightCheek'
  | 'nose'
  | 'mouth'
  | 'chin'
  | 'leftJaw'
  | 'rightJaw';

export interface FacePoint {
  x: number;
  y: number;
}

/**
 * Positions des zones du visage, de 0 a 1 par rapport a la photo (0,5 = le milieu).
 * Elles restent justes quelle que soit la taille a laquelle le telephone affiche la photo.
 */
export interface FaceMap {
  /** Largeur / hauteur de la photo analysee. */
  photoRatio: number;
  rect: { left: number; top: number; width: number; height: number };
  spots: Record<FaceSpot, FacePoint>;
}

const mid = (a: FacePoint, b: FacePoint): FacePoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Construit la carte du visage a partir des points renvoyes par l'analyse. */
export function buildFaceMap(
  rect: FaceMap['rect'],
  landmark: FacePPLandmark | undefined,
  photo: { width: number; height: number },
): FaceMap | undefined {
  if (!landmark || !photo.width || !photo.height) return undefined;
  try {
    const l = landmark;
    const eyeGap = Math.abs(l.right_eye_center.x - l.left_eye_center.x) || rect.width * 0.35;
    const below = eyeGap * 0.28;
    const browTop = Math.min(l.left_eyebrow_upper_middle.y, l.right_eyebrow_upper_middle.y);
    const spots: Record<FaceSpot, FacePoint> = {
      forehead: { x: (l.left_eye_center.x + l.right_eye_center.x) / 2, y: browTop - eyeGap * 0.45 },
      leftBrow: l.left_eyebrow_upper_middle,
      rightBrow: l.right_eyebrow_upper_middle,
      leftUnderEye: { x: l.left_eye_bottom.x, y: l.left_eye_bottom.y + below },
      rightUnderEye: { x: l.right_eye_bottom.x, y: l.right_eye_bottom.y + below },
      leftCheek: mid(l.contour_left3, l.nose_left),
      rightCheek: mid(l.contour_right3, l.nose_right),
      nose: l.nose_tip,
      mouth: mid(l.mouth_upper_lip_top, l.mouth_lower_lip_bottom),
      chin: { x: l.contour_chin.x, y: l.contour_chin.y - eyeGap * 0.15 },
      leftJaw: l.contour_left6,
      rightJaw: l.contour_right6,
    };
    const relative = (p: FacePoint): FacePoint => ({ x: p.x / photo.width, y: p.y / photo.height });
    return {
      photoRatio: photo.width / photo.height,
      rect: {
        left: rect.left / photo.width,
        top: rect.top / photo.height,
        width: rect.width / photo.width,
        height: rect.height / photo.height,
      },
      spots: Object.fromEntries(
        (Object.keys(spots) as FaceSpot[]).map((key) => [key, relative(spots[key])]),
      ) as Record<FaceSpot, FacePoint>,
    };
  } catch {
    return undefined;
  }
}

/** Mots cles d'un probleme -> zones possibles, dans l'ordre de preference. */
const RULES: { test: RegExp; spots: FaceSpot[] }[] = [
  { test: /cerne|poche|yeux|œil|oeil|regard|paupi|canthal/i, spots: ['leftUnderEye', 'rightUnderEye'] },
  { test: /sourcil/i, spots: ['rightBrow', 'leftBrow'] },
  { test: /m[aâ]choire|jaw|ovale|contour/i, spots: ['leftJaw', 'rightJaw', 'chin'] },
  { test: /menton/i, spots: ['chin'] },
  { test: /l[eè]vre|bouche|sourire|dent/i, spots: ['mouth'] },
  { test: /nez|nasal/i, spots: ['nose'] },
  { test: /cheveu|coiffure|front|calvitie|golfe/i, spots: ['forehead'] },
  { test: /pommette/i, spots: ['leftCheek', 'rightCheek'] },
  {
    test: /peau|teint|acn|bouton|tache|pigment|ride|pore|[ée]clat|terne|rougeur|cicatrice|grain/i,
    spots: ['rightCheek', 'leftCheek', 'forehead', 'chin'],
  },
  { test: /sym[ée]trie|proportion|harmonie|ratio/i, spots: ['nose', 'forehead'] },
];

const FALLBACK: FaceSpot[] = ['rightCheek', 'forehead', 'chin', 'leftCheek', 'leftJaw', 'nose'];

/** Associe chaque probleme a une zone du visage, sans en mettre deux au meme endroit. */
export function placeProblems(problems: string[]): { label: string; spot: FaceSpot }[] {
  const used = new Set<FaceSpot>();
  return problems.map((label) => {
    const rule = RULES.find((r) => r.test.test(label));
    const candidates = [...(rule?.spots ?? []), ...FALLBACK];
    const spot = candidates.find((s) => !used.has(s)) ?? candidates[0];
    used.add(spot);
    return { label: shortLabel(label), spot };
  });
}

/** Libelle court pour une etiquette posee sur la photo ("Cernes marqués - prioritaire" -> "Cernes marqués"). */
function shortLabel(text: string): string {
  const cleaned = text.split(/ [-–—(:]/)[0].trim();
  return cleaned;
}
