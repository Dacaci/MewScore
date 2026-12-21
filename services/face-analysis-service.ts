import { DESIGN_PREVIEW } from '@/config/design-preview';
import { PREVIEW_ATTRIBUTES, PREVIEW_METRICS, PREVIEW_SCORES, PREVIEW_TEXTS } from '@/config/preview-scans';
import { FacePPResponse, FacePPAttributes, PSLTier, TIER_INFO, UserGender, DetailedScores, LandmarkMetrics } from '@/types/firebase';
import type { FacialMetricKey } from '@/services/landmark-metrics-service';
import { analyzeWithGemini, isGeminiConfigured, type LooksmaxingTip } from './gemini-service';
import { calculateDetailedScores, getBeautyScore, getBestFeature, SCORE_LABELS, type PhotoScores } from './score-mapping-service';
import { computeLandmarkMetrics, MAX_PITCH, MAX_YAW } from './landmark-metrics-service';
import { buildFaceMap, type FaceMap } from './face-map';
import type { PreparedPhoto } from './photo-store';

const FACEPP_API_URL = 'https://api-us.faceplusplus.com/facepp/v3/detect';
const API_KEY = process.env.EXPO_PUBLIC_FACEPP_API_KEY;
const API_SECRET = process.env.EXPO_PUBLIC_FACEPP_API_SECRET;

export interface AnalysisResult {
  pslRating: number; // 1-10 PSL scale
  tier: PSLTier;
  percentile: number;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  summary?: string;
  rawData?: FacePPAttributes;
  usedGemini?: boolean;
  // New features
  detailedScores?: DetailedScores;
  bestFeature?: string;
  /** Métriques faciales dérivées des landmarks (indépendantes du score PSL). */
  landmarkMetrics?: LandmarkMetrics;
  /** Descriptions personnalisées par métrique (générées par Gemini). */
  metricDescriptions?: Partial<Record<FacialMetricKey, string>>;
  /** Conseils looksmaxing (Gemini ou fallback général). */
  looksmaxingTips?: LooksmaxingTip[];
  /** Position des zones du visage sur la photo, pour y poser les problemes. */
  faceMap?: FaceMap;
  /** Vrai si la tete etait un peu tournee : les mesures sont moins precises. */
  tiltedPose?: boolean;
}

export interface AnalysisError {
  code: 'NO_FACE' | 'POSE' | 'BLURRY' | 'API_ERROR' | 'TIMEOUT' | 'CONFIG_ERROR';
  message: string;
}

// Convert beauty score (0-100) to PSL rating (1-10)
function calculatePSL(beautyScore: number): number {
  return Math.max(1, Math.min(10, beautyScore / 10));
}

// Get tier from PSL rating
export function getTier(psl: number): PSLTier {
  if (psl >= 8) return 'gigachad';
  if (psl >= 7) return 'chad';
  if (psl >= 6) return 'chadlite';
  if (psl >= 5) return 'htn';
  if (psl >= 4) return 'mtn';
  if (psl >= 3) return 'ltn';
  return 'subhuman';
}

/** Seuils PSL minimum par palier (pour afficher "prochain palier : X") */
const TIER_MIN_PSL: Record<PSLTier, number> = {
  subhuman: 0,
  ltn: 3,
  mtn: 4,
  htn: 5,
  chadlite: 6,
  chad: 7,
  gigachad: 8,
};

const TIER_ORDER: PSLTier[] = ['subhuman', 'ltn', 'mtn', 'htn', 'chadlite', 'chad', 'gigachad'];

/**
 * Retourne le prochain palier a atteindre et le nombre de points manquants.
 * Null si deja au palier max (gigachad).
 */
export function getNextTierGoal(psl: number): {
  nextTier: PSLTier;
  nextMin: number;
  gap: number;
  label: string;
} | null {
  const currentTier = getTier(psl);
  const currentIndex = TIER_ORDER.indexOf(currentTier);
  if (currentIndex < 0 || currentIndex >= TIER_ORDER.length - 1) return null;
  const nextTier = TIER_ORDER[currentIndex + 1];
  const nextMin = TIER_MIN_PSL[nextTier];
  const gap = Math.round((nextMin - psl) * 10) / 10;
  if (gap <= 0) return null;
  return {
    nextTier,
    nextMin,
    gap,
    label: TIER_INFO[nextTier].label,
  };
}

/** Part des gens mieux notes (« top X % ») aux seuils des niveaux ; entre deux seuils, valeur progressive. */
const TOP_PERCENT: [psl: number, top: number][] = [
  [1, 97], [3, 75], [4, 55], [5, 35], [6, 15], [7, 5], [8, 1],
];

export function calculatePercentile(psl: number): number {
  if (psl <= TOP_PERCENT[0][0]) return TOP_PERCENT[0][1];
  for (let i = 1; i < TOP_PERCENT.length; i++) {
    const [low, topLow] = TOP_PERCENT[i - 1];
    const [high, topHigh] = TOP_PERCENT[i];
    if (psl <= high) return Math.round(topLow + ((psl - low) / (high - low)) * (topHigh - topLow));
  }
  return 1;
}

/** Points forts et points faibles tires des notes par zone, si l'analyse redigee n'est pas disponible. */
const ZONE_STRENGTHS: Partial<Record<keyof DetailedScores, string>> = {
  symmetry: 'Visage symétrique',
  skin: 'Peau nette',
  jawline: 'Mâchoire bien dessinée',
  eyeArea: 'Regard reposé',
  cheekbones: 'Pommettes marquées',
  eyebrows: 'Sourcils équilibrés',
  glow: 'Teint lumineux',
  harmony: 'Proportions équilibrées',
};

function identifyStrengthsBasic(scores: DetailedScores): string[] {
  return (Object.keys(ZONE_STRENGTHS) as (keyof DetailedScores)[])
    .filter((key) => (scores[key] ?? 0) >= 75)
    .sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0))
    .slice(0, 4)
    .map((key) => ZONE_STRENGTHS[key]!);
}

function identifyWeaknessesBasic({ skinstatus }: FacePPAttributes): string[] {
  const weaknesses: string[] = [];
  if (skinstatus.dark_circle >= 25) weaknesses.push('Cernes visibles');
  if (skinstatus.acne >= 20) weaknesses.push('Boutons et imperfections');
  if (skinstatus.stain >= 25) weaknesses.push('Taches sur la peau');
  // Les autres problemes viennent des zones les plus basses (utils/problems.ts).
  return weaknesses;
}

/** Conseils generaux si l'analyse redigee n'est pas disponible. */
const LOOKSMAXING_TIPS_FALLBACK: LooksmaxingTip[] = [
  { title: 'Crème solaire', description: 'SPF 30 ou plus chaque matin, même quand il fait gris. C’est le geste qui protège le mieux des taches et des rides, et il ne coûte presque rien.' },
  { title: 'Routine du soir', description: 'Nettoyant doux, puis hydratant. Une fois l’habitude prise, ajoute un seul produit actif à la fois : tu sauras ce qui marche pour toi.' },
  { title: 'Sommeil', description: '7 à 9 heures, à heures fixes. Les cernes et les poches se voient dès la première nuit courte, et s’atténuent en quelques jours de bon sommeil.' },
  { title: 'Posture', description: 'Tête au-dessus des épaules et écran à hauteur des yeux. La ligne de mâchoire paraît plus nette tout de suite, sur les photos comme en vrai.' },
  { title: 'Coupe et sourcils', description: 'Une coupe adaptée à la forme du visage et des sourcils nettoyés changent plus un visage que n’importe quel exercice. Demande l’avis d’un professionnel.' },
  { title: 'Sel et alcool', description: 'Les deux font gonfler le visage le lendemain. Réduis-les 48 h avant une photo ou un rendez-vous important.' },
];

function identifyImprovementsBasic({ skinstatus }: FacePPAttributes, gender?: UserGender | null): string[] {
  const improvements: string[] = [];
  if (skinstatus.dark_circle >= 25) improvements.push('Couche-toi à heure fixe et vise 7 à 9 h de sommeil');
  if (skinstatus.acne >= 20) improvements.push('Ajoute un soin à l’acide salicylique le soir, 2 à 3 fois par semaine');
  if (skinstatus.stain >= 25) improvements.push('Vitamine C le matin et crème solaire SPF 50 chaque jour');
  improvements.push('Hydrate ta peau matin et soir');
  improvements.push('Garde la tête droite, écran à hauteur des yeux');
  improvements.push(
    gender === 'homme'
      ? 'Une barbe courte et bien délimitée dessine la mâchoire'
      : 'Des sourcils nettoyés et brossés ouvrent le regard',
  );
  return improvements.slice(0, 5);
}

export async function analyzeFace(
  photo: PreparedPhoto,
  includeDetails: boolean,
  gender?: UserGender | null,
  age?: number | null
): Promise<{ success: true; result: AnalysisResult } | { success: false; error: AnalysisError }> {
  if (DESIGN_PREVIEW) return previewAnalysis(gender);
  // Check API configuration
  if (!API_KEY || !API_SECRET || API_KEY === 'your_api_key_here') {
    return {
      success: false,
      error: {
        code: 'CONFIG_ERROR',
        message: 'L’analyse est indisponible pour le moment.',
      },
    };
  }

  try {
    // Prepare form data
    const formData = new FormData();
    formData.append('api_key', API_KEY);
    formData.append('api_secret', API_SECRET);
    formData.append('image_base64', photo.base64);
    formData.append('return_attributes', 'beauty,skinstatus,age,gender,emotion,facequality,headpose');
    formData.append('return_landmark', '1');

    // Call Face++ API with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    const response = await fetch(FACEPP_API_URL, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        error: {
          code: 'API_ERROR',
          message: "L’analyse n’a pas abouti. Réessaie dans un instant.",
        },
      };
    }

    const data: FacePPResponse = await response.json();

    // Check for API error
    if (data.error_message) {
      console.error('Face++ API error:', data.error_message);
      return {
        success: false,
        error: {
          code: 'API_ERROR',
          message: "L’analyse n’a pas abouti. Réessaie dans un instant.",
        },
      };
    }

    // Check if face was detected
    if (!data.faces || data.faces.length === 0) {
      return {
        success: false,
        error: {
          code: 'NO_FACE',
          message: 'Aucun visage détecté. Reprends la photo de face, en pleine lumière.',
        },
      };
    }

    // S'il y a plusieurs personnes, on garde le visage le plus grand.
    const face = data.faces.reduce((best, f) =>
      f.face_rectangle.width * f.face_rectangle.height > best.face_rectangle.width * best.face_rectangle.height ? f : best,
    );
    const { attributes } = face;
    const pose = attributes?.headpose;
    const turned = pose ? Math.max(Math.abs(pose.yaw_angle), Math.abs(pose.pitch_angle)) : 0;

    // Check if beauty attribute is available
    if (!attributes?.beauty) {
      return {
        success: false,
        error: {
          code: 'API_ERROR',
          message: "L’analyse n’a pas pu se terminer. Réessaie dans un instant.",
        },
      };
    }

    // De profil, ni les mesures ni la note n'ont de sens : on demande une autre photo.
    if (pose && (Math.abs(pose.yaw_angle) > MAX_YAW || Math.abs(pose.pitch_angle) > MAX_PITCH)) {
      return {
        success: false,
        error: { code: 'POSE', message: 'Ton visage est tourné. Reprends la photo bien de face, téléphone à hauteur des yeux.' },
      };
    }

    // Check face quality
    if (attributes.facequality && attributes.facequality.value < attributes.facequality.threshold * 0.5) {
      return {
        success: false,
        error: {
          code: turned > 14 ? 'POSE' : 'BLURRY',
          message:
            turned > 14
              ? 'Ton visage est un peu tourné. Reprends la photo bien de face.'
              : 'La photo est trop floue. Reprends-la en restant immobile, en pleine lumière.',
        },
      };
    }

    // Calculate PSL rating
    const beautyAvg = getBeautyScore(attributes.beauty, gender);
    const pslRating = Math.round(calculatePSL(beautyAvg) * 10) / 10;
    const tier = getTier(pslRating);
    const percentile = calculatePercentile(pslRating);

    let measured: ReturnType<typeof computeLandmarkMetrics> | undefined;
    if (face.landmark) {
      try {
        measured = computeLandmarkMetrics(face.landmark, { pose, gender });
      } catch (e) {
        console.warn('Landmark metrics computation failed:', e);
      }
    }

    const landmarkMetrics = measured?.metrics;
    const measuredScores = calculateDetailedScores(attributes, gender, measured);

    // Try Gemini for intelligent analysis
    let strengths: string[];
    let weaknesses: string[];
    let improvements: string[];
    let summary: string | undefined;
    let usedGemini = false;
    let metricDescriptions: AnalysisResult['metricDescriptions'];
    let looksmaxingTips: LooksmaxingTip[] = LOOKSMAXING_TIPS_FALLBACK;
    let photoScores: PhotoScores | undefined;

    if (isGeminiConfigured() && includeDetails) {
      const geminiResult = await analyzeWithGemini({
        gender,
        age,
        pslRating,
        tier,
        percentile,
        faceAttributes: attributes,
        landmarkMetrics: landmarkMetrics ?? undefined,
        photoBase64: photo.base64,
      });

      if (geminiResult) {
        strengths = geminiResult.strengths;
        weaknesses = geminiResult.weaknesses;
        improvements = geminiResult.improvements;
        summary = geminiResult.summary;
        metricDescriptions = geminiResult.metricDescriptions;
        photoScores = geminiResult.zoneScores;
        if (geminiResult.looksmaxingTips && geminiResult.looksmaxingTips.length > 0) {
          looksmaxingTips = geminiResult.looksmaxingTips;
        }
        usedGemini = true;
      } else {
        // Fallback to basic rules
        strengths = identifyStrengthsBasic(measuredScores);
        weaknesses = identifyWeaknessesBasic(attributes);
        improvements = identifyImprovementsBasic(attributes, gender);
      }
    } else {
      // Basic rule-based analysis
      strengths = identifyStrengthsBasic(measuredScores);
      weaknesses = identifyWeaknessesBasic(attributes);
      improvements = identifyImprovementsBasic(attributes, gender);
    }

    // Calculate detailed scores
    const detailedScores = photoScores
      ? calculateDetailedScores(attributes, gender, measured, photoScores)
      : measuredScores;
    const bestFeatureKey = getBestFeature(detailedScores);
    const bestFeature = SCORE_LABELS[bestFeatureKey].label;

    // Build result
    const result: AnalysisResult = {
      pslRating,
      tier,
      percentile,
      strengths,
      weaknesses,
      improvements,
      detailedScores,
      bestFeature,
    };

    if (summary) {
      result.summary = summary;
    }
    if (usedGemini) {
      result.usedGemini = usedGemini;
    }
    if (includeDetails) {
      result.rawData = attributes;
    }

    if (landmarkMetrics) result.landmarkMetrics = landmarkMetrics;
    const faceMap = buildFaceMap(face.face_rectangle, face.landmark, photo);
    if (faceMap) result.faceMap = faceMap;
    if (measured && measured.confidence < 0.75) result.tiltedPose = true;
    if (metricDescriptions && Object.keys(metricDescriptions).length > 0) result.metricDescriptions = metricDescriptions;
    if (includeDetails) result.looksmaxingTips = looksmaxingTips;

    return { success: true, result };
  } catch (error) {
    console.error('Face analysis error:', error);

    if (error instanceof Error && error.name === 'AbortError') {
      return {
        success: false,
        error: {
          code: 'TIMEOUT',
          message: 'La connexion est trop lente. Vérifie ton réseau et réessaie.',
        },
      };
    }

    return {
      success: false,
      error: {
        code: 'API_ERROR',
        message: "L’analyse n’a pas abouti. Réessaie dans un instant.",
      },
    };
  }
}

// Export tier info helper
export function getTierInfo(tier: PSLTier) {
  return TIER_INFO[tier];
}

/** Points reels de la photo de demonstration (mode apercu uniquement). */
const PREVIEW_FACE_MAP: FaceMap = {
  photoRatio: 1.833,
  rect: {
    left: 0.406,
    top: 0.309,
    width: 0.189,
    height: 0.346
  },
  spots: {
    forehead: { x: 0.499, y: 0.235 },
    leftBrow: { x: 0.449, y: 0.311 },
    rightBrow: { x: 0.546, y: 0.307 },
    leftUnderEye: { x: 0.455, y: 0.431 },
    rightUnderEye: { x: 0.544, y: 0.427 },
    leftCheek: { x: 0.444, y: 0.467 },
    rightCheek: { x: 0.557, y: 0.462 },
    nose: { x: 0.499, y: 0.462 },
    mouth: { x: 0.5, y: 0.551 },
    chin: { x: 0.504, y: 0.631 },
    leftJaw: { x: 0.431, y: 0.566 },
    rightJaw: { x: 0.575, y: 0.564 }
  }
};

/** Analyse fictive du mode apercu design (developpement uniquement, jamais en production). */
async function previewAnalysis(
  gender?: UserGender | null
): Promise<{ success: true; result: AnalysisResult }> {
  await new Promise((resolve) => setTimeout(resolve, 2500));
  return {
    success: true,
    result: {
      pslRating: 6.8,
      tier: getTier(6.8),
      percentile: calculatePercentile(6.8),
      strengths: PREVIEW_TEXTS.strengths,
      weaknesses: PREVIEW_TEXTS.weaknesses,
      improvements: [],
      summary: PREVIEW_TEXTS.summary,
      looksmaxingTips: PREVIEW_TEXTS.tips,
      rawData: { ...PREVIEW_ATTRIBUTES, gender: { value: gender === 'femme' ? 'Female' : 'Male' } },
      landmarkMetrics: PREVIEW_METRICS,
      faceMap: PREVIEW_FACE_MAP,
      detailedScores: PREVIEW_SCORES,
    },
  };
}
