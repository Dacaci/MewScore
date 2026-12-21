import type { DetailedScores, FacePPAttributes, LandmarkMetrics, PSLTier, UserGender } from '@/types/firebase';
import { getTier } from './face-analysis-service';
import {
  FACIAL_METRIC_INFO,
  formatMetric,
  metricPosition,
  metricReference,
  type FacialMetricKey,
} from './landmark-metrics-service';
import { calculateDetailedScores } from './score-mapping-service';

export type ScoreLevel = 'critical' | 'warning' | 'good';

export interface ActionTip {
  title: string;
  description: string;
}

export interface MetricAnalysis {
  name: string;
  /** Sur 100. */
  score: number;
  level: ScoreLevel;
  /** Mesure affichee (ex. « 47 % ») et sa zone de reference, si la ligne vient d'une mesure. */
  value?: string;
  ideal?: string;
  /** Place sur la regle de reference. */
  place?: { position: number; from: number; to: number } | null;
  description: string;
  tips: ActionTip[];
}

export interface CategoryAnalysis {
  name: string;
  subtitle: string;
  score: number;
  level: ScoreLevel;
  metrics: MetricAnalysis[];
}

export interface LooksmaxAnalysis {
  pslRating: number;
  tier: PSLTier;
  potentialPSL: number;
  categories: CategoryAnalysis[];
  priorities: ActionTip[];
  strengths: string[];
  /** Problemes a afficher (nom court de la zone concernee). */
  problems: string[];
}

/** Memes seuils que les couleurs des notes (utils/score-color.ts). */
function levelOf(score: number): ScoreLevel {
  if (score >= 70) return 'good';
  if (score >= 50) return 'warning';
  return 'critical';
}

const average = (values: number[]) => Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);

/** Conseils par sujet. Uniquement des gestes realistes, sans promesse sur les os. */
function tipsFor(gender: UserGender | null | undefined, age: number | null) {
  const man = gender === 'homme';
  return {
    skin: [
      { title: 'Nettoyer sans décaper', description: 'Un nettoyant doux matin et soir. Une peau qui tire après le lavage, c’est un produit trop fort.' },
      { title: 'Crème solaire chaque matin', description: 'SPF 50, même en hiver. C’est elle qui évite les taches et les rides.' },
      ...(age !== null && age >= 25
        ? [{ title: 'Rétinol le soir', description: 'Commence à 0,2–0,3 %, deux soirs par semaine, puis augmente si ta peau le supporte. À éviter pendant une grossesse.' }]
        : [{ title: 'Hydratant léger', description: 'Matin et soir. Avant 25 ans, pas besoin d’anti-âge.' }]),
    ],
    acne: [
      { title: 'Acide salicylique', description: '2 %, deux à trois soirs par semaine, sur les zones à boutons. Il débouche les pores.' },
      { title: 'Ne pas percer', description: 'Un bouton percé laisse souvent une marque qui dure des mois. Un patch hydrocolloïde fait mieux.' },
      { title: 'Voir un médecin si ça dure', description: 'Après 3 mois de routine sans progrès, un dermatologue a des traitements bien plus efficaces.' },
    ],
    stain: [
      { title: 'Vitamine C le matin', description: 'Avant la crème solaire. Compte 8 à 12 semaines pour voir le teint s’unifier.' },
      { title: 'Niacinamide', description: 'Entre 4 et 5 % suffisent. Elle calme les rougeurs et atténue les marques.' },
    ],
    eyes: [
      { title: 'Heures de sommeil fixes', description: '7 à 9 h, avec le même lever chaque jour. Une nuit trop courte se voit souvent autour des yeux.' },
      { title: 'Froid au réveil', description: 'Deux cuillères froides sur les poches pendant 5 minutes. L’effet dure quelques heures.' },
      { title: 'Contour des yeux à la caféine', description: 'Il dégonfle un peu le matin. Des cernes creux ou héréditaires, eux, se camouflent plus qu’ils ne se soignent.' },
    ],
    jaw: [
      man
        ? { title: 'Barbe courte bien délimitée', description: '3 à 5 mm, avec une ligne nette sous la mâchoire. L’effet est immédiat.' }
        : { title: 'Ombre sous la mâchoire', description: 'Une poudre un ton plus foncée, bien estompée vers le cou, dessine le contour.' },
      { title: 'Tête droite', description: 'Rentre légèrement le menton, écran à hauteur des yeux. Une tête en avant efface la mâchoire.' },
      { title: 'Moins de sel et d’alcool', description: 'Ils font gonfler le bas du visage dès le lendemain.' },
    ],
    symmetry: [
      { title: 'Raie et volume', description: 'Déplacer la raie ou donner du volume du côté le plus étroit rééquilibre le visage.' },
      { title: 'Mâcher des deux côtés', description: 'Et varier le côté sur lequel tu dors. Une asymétrie marquée ou récente se montre à un médecin.' },
    ],
    proportions: [
      { title: 'Coupe adaptée à la forme du visage', description: 'Volume sur le dessus pour un visage large, sur les côtés pour un visage long. Montre une photo de face à ton coiffeur.' },
    ],
    eyeShape: [
      { title: 'Sourcils dégagés', description: 'Nettoie sous la ligne, jamais au-dessus. Le regard paraît tout de suite plus ouvert.' },
      ...(gender !== 'femme' ? [] : [{ title: 'Trait d’eyeliner étiré', description: 'Remonte légèrement la pointe vers la tempe pour relever le coin de l’œil.' }]),
    ],
    lips: [{ title: 'Baume tous les soirs', description: 'Des lèvres hydratées paraissent plus pleines. Choisis un baume avec SPF pour la journée.' }],
  };
}

export function analyzeLooksmax(
  attributes: FacePPAttributes,
  originalPSL?: number,
  originalTier?: PSLTier,
  gender?: UserGender | null,
  landmarkMetrics?: LandmarkMetrics | null,
  userAge?: number | null,
  detailedScores?: DetailedScores | null,
): LooksmaxAnalysis {
  const age = userAge ?? attributes.age?.value ?? null;
  const tips = tipsFor(gender, age);
  const zones = detailedScores ?? calculateDetailedScores(attributes, gender);
  const { skinstatus } = attributes;

  const line = (name: string, score: number, good: string, bad: string, advice: ActionTip[]): MetricAnalysis => {
    const level = levelOf(score);
    return { name, score: Math.round(score), level, description: level === 'good' ? good : bad, tips: level === 'good' ? [] : advice };
  };

  /** Ligne issue d'une mesure du visage : valeur, reference et explication. */
  const measure = (key: FacialMetricKey, advice: ActionTip[], zoneScore?: number): MetricAnalysis[] => {
    const metric = landmarkMetrics?.[key];
    if (!landmarkMetrics || !metric) return [];
    const info = FACIAL_METRIC_INFO[key];
    const score = zoneScore ?? metric.score;
    const level = levelOf(score);
    return [
      {
        name: info.label,
        score,
        level,
        value: formatMetric(key, landmarkMetrics),
        ideal: metricReference(key, gender),
        place: metricPosition(key, landmarkMetrics, gender),
        description: info.description,
        tips: level === 'good' ? [] : advice,
      },
    ];
  };

  /** La note d'une categorie vient des memes zones que l'ecran de resultat : les deux ecrans disent la meme chose. */
  const category = (name: string, subtitle: string, scores: number[], metrics: MetricAnalysis[]): CategoryAnalysis => {
    const score = average(scores);
    // Un conseil n'est donne qu'une fois par categorie.
    const shown = new Set<string>();
    const unique = metrics.map((m) => ({
      ...m,
      tips: m.tips.filter((tip) => !shown.has(tip.title) && shown.add(tip.title)),
    }));
    return { name, subtitle, score, level: levelOf(score), metrics: unique };
  };

  const clear = (rate: number) => Math.max(20, 96 - rate * 0.8);

  const categories: CategoryAnalysis[] = [
    category('Peau', 'Grain, éclat, boutons', [zones.skin, zones.glow], [
      line('Peau', zones.skin, 'Peau nette et régulière.', 'Le grain de peau peut être plus régulier.', tips.skin),
      line('Éclat', zones.glow, 'Teint lumineux.', 'Le teint manque d’éclat.', tips.stain),
      line('Boutons', clear(skinstatus.acne), 'Peu ou pas d’imperfections visibles.', 'Des imperfections sont visibles.', tips.acne),
      line('Taches', clear(skinstatus.stain), 'Teint uniforme.', 'Le teint n’est pas uniforme.', tips.stain),
    ]),
    category('Regard', 'Yeux, cernes, sourcils', [zones.eyeArea, zones.eyebrows], [
      line('Yeux', zones.eyeArea, 'Regard ouvert et reposé.', 'Le contour des yeux fatigue ton visage.', tips.eyes),
      line('Cernes', clear(skinstatus.dark_circle), 'Cernes peu visibles.', 'Les cernes fatiguent ton regard.', tips.eyes),
      line('Sourcils', zones.eyebrows, 'Sourcils équilibrés.', 'La forme des sourcils peut être plus nette.', tips.eyeShape),
      ...measure('ipdRatio', tips.eyeShape),
      ...measure('canthalTilt', tips.eyeShape),
    ]),
    category('Structure', 'Mâchoire, pommettes, symétrie', [zones.jawline, zones.cheekbones, zones.symmetry], [
      line('Mâchoire', zones.jawline, 'Mâchoire bien dessinée.', 'Le contour de la mâchoire manque de netteté.', tips.jaw),
      line('Pommettes', zones.cheekbones, 'Pommettes marquées.', 'Les pommettes ressortent peu.', tips.jaw),
      ...measure('symmetry', tips.symmetry, zones.symmetry),
      ...measure('jawAngle', tips.jaw),
    ]),
    category('Proportions', 'Nez, bouche, équilibre', [zones.harmony], [
      line('Harmonie', zones.harmony, 'Les traits s’équilibrent bien.', 'L’équilibre général peut progresser.', tips.proportions),
      ...measure('fwhr', tips.proportions),
      ...measure('faceThirds', tips.proportions),
      ...measure('midfaceRatio', tips.proportions),
      ...measure('noseRatio', []),
      ...measure('mouthRatio', []),
      ...measure('lipRatio', tips.lips),
      ...measure('philtrumToChinRatio', []),
    ]),
  ];

  const pslRating = originalPSL ?? Math.round(average(categories.map((c) => c.score))) / 10;
  const tier = originalTier ?? getTier(pslRating);

  // Ce qui se travaille vraiment : la peau, le regard, les sourcils. La structure bouge peu.
  const gain =
    (100 - zones.skin) * 0.016 + (100 - zones.eyeArea) * 0.012 + (100 - zones.eyebrows) * 0.006 + (100 - zones.glow) * 0.006;
  const potentialPSL = Math.min(10, Math.round((pslRating + Math.min(2, Math.max(0.4, gain))) * 10) / 10);

  const all = categories.flatMap((c) => c.metrics);
  const weakest = all.filter((m) => m.level !== 'good').sort((a, b) => a.score - b.score);

  const seen = new Set<string>();
  const priorities = [...weakest.flatMap((m) => m.tips.slice(0, 2)), ...tips.skin, ...tips.eyes, ...tips.jaw]
    .filter((tip) => {
      if (seen.has(tip.title)) return false;
      seen.add(tip.title);
      return true;
    })
    .slice(0, 4);

  return {
    pslRating,
    tier,
    potentialPSL,
    categories,
    priorities,
    strengths: all.filter((m) => m.score >= 80).sort((a, b) => b.score - a.score).slice(0, 4).map((m) => m.name),
    problems: weakest.filter((m) => !m.value).slice(0, 4).map((m) => m.name),
  };
}

const LEVEL_LABELS: Record<ScoreLevel, string> = {
  good: 'Bon',
  warning: 'À travailler',
  critical: 'Prioritaire',
};

export function getLevelLabel(level: ScoreLevel): string {
  return LEVEL_LABELS[level];
}
