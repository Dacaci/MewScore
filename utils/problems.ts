import type { DetailedScores } from '@/types/firebase';

/** Nombre de problemes affiches a chaque scan. */
export const MIN_PROBLEMS = 3;
export const MAX_PROBLEMS = 6;

/** Une zone sous ce seuil (sur 100) compte comme un probleme. */
const ZONE_THRESHOLD = 75;

/** Formulation d'un probleme pour chaque zone notee. Les cheveux n'en font pas partie : ils ne sont pas toujours notes. */
const ZONE_PROBLEMS: Partial<Record<keyof DetailedScores, string>> = {
  eyeArea: 'Cernes et regard fatigué',
  skin: 'Grain de peau irrégulier',
  glow: 'Teint terne',
  eyebrows: 'Sourcils peu définis',
  jawline: 'Mâchoire peu définie',
  cheekbones: 'Pommettes peu marquées',
  symmetry: 'Légère asymétrie du visage',
  harmony: 'Proportions à équilibrer',
};

/** Sujet d'un probleme, pour ne pas afficher deux fois la meme chose avec des mots differents. */
const TOPICS: [string, RegExp][] = [
  ['regard', /cerne|poche|yeux|œil|oeil|regard|paupi|canthal/i],
  ['sourcils', /sourcil/i],
  ['machoire', /m[aâ]choire|jaw|ovale|menton|contour/i],
  ['pommettes', /pommette/i],
  ['teint', /teint|[ée]clat|terne|glow/i],
  ['peau', /peau|acn|bouton|tache|pigment|ride|pore|rougeur|cicatrice|grain/i],
  ['symetrie', /sym[ée]trie/i],
  ['proportions', /proportion|harmonie|ratio/i],
  ['nez', /nez|nasal/i],
  ['bouche', /l[eè]vre|bouche|sourire|dent/i],
  ['cheveux', /cheveu|coiffure|front|calvitie|golfe/i],
];

function topicOf(text: string): string {
  return TOPICS.find(([, re]) => re.test(text))?.[0] ?? text.toLowerCase().trim();
}

/**
 * Liste des problemes d'un scan : ceux de l'analyse detaillee, puis ceux des metriques,
 * puis les zones les plus faibles. Sans doublon, entre MIN_PROBLEMS et MAX_PROBLEMS.
 */
export function collectProblems(
  sources: (string[] | undefined | null)[],
  scores?: DetailedScores | null,
): string[] {
  const out: string[] = [];
  const topics = new Set<string>();
  const add = (text: string) => {
    const topic = topicOf(text);
    if (topics.has(topic) || out.length >= MAX_PROBLEMS) return;
    topics.add(topic);
    out.push(text);
  };

  sources.forEach((list) => list?.forEach((p) => p && add(p)));

  if (scores) {
    const zones = (Object.keys(ZONE_PROBLEMS) as (keyof DetailedScores)[])
      .filter((k) => typeof scores[k] === 'number')
      .sort((a, b) => (scores[a] ?? 0) - (scores[b] ?? 0));
    // D'abord les zones vraiment faibles, puis les plus basses pour atteindre le minimum.
    zones.filter((k) => (scores[k] ?? 100) < ZONE_THRESHOLD).forEach((k) => add(ZONE_PROBLEMS[k]!));
    for (const k of zones) {
      if (out.length >= MIN_PROBLEMS) break;
      add(ZONE_PROBLEMS[k]!);
    }
  }

  return out;
}
