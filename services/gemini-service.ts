import type { FacePPAttributes, UserGender, LandmarkMetrics } from '@/types/firebase';
import {
  FACIAL_METRIC_INFO,
  FACIAL_METRIC_ORDER,
  formatMetric,
  type FacialMetricKey,
} from '@/services/landmark-metrics-service';
import type { PhotoScores } from '@/services/score-mapping-service';

// gemini-2.0-flash a ete arrete par Google le 1er juin 2026 : remplacant officiel = gemini-3.6-flash.
const GEMINI_MODEL = 'gemini-3.6-flash';
/** Modele rapide : prend le relais quand le principal est surcharge. */
const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const REQUEST_TIMEOUT_MS = 25_000;
/** Sans reponse du modele principal apres ce delai, le modele rapide est lance en parallele. */
const FAST_MODEL_DELAY_MS = 8_000;

export interface GeminiAnalysisInput {
  gender: UserGender | null | undefined;
  age: number | null | undefined;
  pslRating: number;
  tier: string;
  percentile: number;
  faceAttributes: FacePPAttributes;
  /** Métriques faciales calculées (landmarks). Si présent, Gemini renvoie aussi metricDescriptions. */
  landmarkMetrics?: LandmarkMetrics | null;
  /** Photo deja redressee et reduite (jpeg). Permet de noter ce que les mesures ne voient pas. */
  photoBase64?: string;
}

export interface LooksmaxingTip {
  title: string;
  description: string;
}

export interface GeminiAnalysisResult {
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  summary: string;
  /** Une phrase de description personnalisée par métrique (clé = nom technique, ex. fwhr, canthalTilt). */
  metricDescriptions?: Partial<Record<FacialMetricKey, string>>;
  /** Conseils looksmaxing adaptés aux données du client (structure, peau, style). */
  looksmaxingTips?: LooksmaxingTip[];
  /** Notes par zone, lues directement sur la photo. */
  zoneScores?: PhotoScores;
}

function buildMetricsSection(metrics: LandmarkMetrics): string {
  return FACIAL_METRIC_ORDER.filter((key) => metrics[key])
    .map((key) => {
      const info = FACIAL_METRIC_INFO[key];
      return `- ${info.label} (${key}) : ${formatMetric(key, metrics)}, note ${metrics[key]?.score}/100, référence ${info.ideal}`;
    })
    .join('\n');
}

function buildPrompt(input: GeminiAnalysisInput, withPhoto: boolean): string {
  const genderLabel = input.gender === 'homme' ? 'homme' : input.gender === 'femme' ? 'femme' : 'personne';
  const attrs = input.faceAttributes;
  const age = input.age ?? attrs.age?.value;
  const metrics = input.landmarkMetrics;
  const keys = metrics ? FACIAL_METRIC_ORDER.filter((key) => metrics[key]) : [];

  return `Tu conseilles une personne sur son apparence : soin de la peau, regard, coiffure, style. ${withPhoto ? 'Tu vois sa photo, prise de face. Décris seulement ce qui est visible.' : ''}

PERSONNE : ${genderLabel}${age ? `, ${age} ans` : ''}. Note générale : ${input.pslRating.toFixed(1).replace('.', ',')} sur 10.

PEAU (taux de détection de 0 à 100, 0 = rien de visible) : cernes ${attrs.skinstatus.dark_circle.toFixed(0)}, boutons ${attrs.skinstatus.acne.toFixed(0)}, taches ${attrs.skinstatus.stain.toFixed(0)}.
${metrics ? `\nMESURES DU VISAGE :\n${buildMetricsSection(metrics)}\n` : ''}
CE QUE TU RENVOIES :
- strengths : 3 à 4 vrais atouts, 2 à 5 mots chacun.
- weaknesses : 4 à 5 points à travailler, 2 à 4 mots, chacun nomme la zone (ex. « Cernes marqués », « Teint terne »). Du plus visible au moins visible. Ne cite pas une mesure notée au-dessus de 80.
- improvements : 5 à 6 gestes précis, une phrase chacun, avec le quand et le combien.
- summary : 2 phrases. La première dit ce qui ressort de ce visage, la seconde par quoi commencer.
- looksmaxingTips : 4 à 6 conseils. title : 1 à 4 mots. description : 2 phrases concrètes.
${withPhoto ? `- zoneScores : note de 0 à 100 ce qui est visible. 90 remarquable, 75 très bien, 60 moyen, 45 à travailler, 25 gros point faible. Utilise toute l’échelle. null si la zone est cachée ou coupée. Zones : skin (grain, boutons), eyeArea (cernes, poches), jawline (netteté), cheekbones (relief), eyebrows (forme, densité), hair (densité, coupe, entretien ; un crâne rasé net est une bonne note), glow (éclat du teint).\n` : ''}${keys.length ? `- metricDescriptions : une phrase par mesure, qui situe la valeur de cette personne par rapport à la référence.\n` : ''}
RÈGLES :
- Français correct, avec tous les accents. Tutoiement. Phrases courtes et simples, comme un ami qui s’y connaît.
- Pas de jargon, pas de mot anglais inutile, pas d’emoji, pas de superlatif, pas de flatterie.
- Ne parle jamais d’algorithme, d’intelligence artificielle ni de la façon dont l’analyse est faite.
- Ne promets jamais de changer les os du visage. Reste sur ce qui marche : peau, sommeil, sourcils, coiffure, ${input.gender === 'femme' ? 'maquillage' : 'barbe'}, posture.
- Aucun conseil de régime, de perte de poids ou de médicament.
- Bienveillant et honnête : on parle de ce qui se travaille, jamais de défaut.

Réponds uniquement avec ce JSON :
{
  "strengths": ["..."],
  "weaknesses": ["..."],
  "improvements": ["..."],
  "summary": "...",
  "looksmaxingTips": [{"title": "...", "description": "..."}]${withPhoto ? `,
  "zoneScores": {"skin": 0, "eyeArea": 0, "jawline": 0, "cheekbones": 0, "eyebrows": 0, "hair": 0, "glow": 0}` : ''}${keys.length ? `,
  "metricDescriptions": {${keys.map((k) => `"${k}": "..."`).join(', ')}}` : ''}
}`;
}

/**
 * Pourquoi Gemini peut ne pas repondre (resultat null) :
 * - Cle API absente ou invalide
 * - Timeout reseau (requete trop lente)
 * - Quota / rate limit Google (429)
 * - Erreur serveur Google (5xx)
 * - Reponse vide (safety block ou pas de "candidates")
 * - JSON invalide ou structure inattendue dans la reponse
 */
export async function analyzeWithGemini(input: GeminiAnalysisInput): Promise<GeminiAnalysisResult | null> {
  if (!API_KEY) {
    console.warn('[Gemini] Cle API non configuree, fallback analyse par regles');
    return null;
  }

  const doRequest = async (
    model: string,
    withPhoto: boolean,
    controller: AbortController,
  ): Promise<GeminiAnalysisResult | null> => {
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const prompt = buildPrompt(input, withPhoto);
      const parts = withPhoto
        ? [{ inline_data: { mime_type: 'image/jpeg', data: input.photoBase64 } }, { text: prompt }]
        : [{ text: prompt }];
      const response = await fetch(`${GEMINI_API_BASE}/${model}:generateContent?key=${API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          // temperature/topK/topP sont deprecies sur Gemini 3 : Google demande de les retirer.
          // maxOutputTokens inclut les tokens de reflexion, d'ou la marge.
          generationConfig: {
            maxOutputTokens: 16384,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        console.warn('[Gemini] Rate limit (429), quota depasse - reessayer plus tard');
        return null;
      }
      if (!response.ok) {
        const body = await response.text();
        console.error('[Gemini] API error', response.status, body.slice(0, 200));
        return null;
      }

      const data = await response.json();
      // Gemini 3 peut ajouter des parts sans texte (metadonnees) : on concatene tous les textes.
      const answer: { text?: string }[] = data.candidates?.[0]?.content?.parts ?? [];
      const text = answer.map((p) => p.text ?? '').join('').trim();
      if (!text) {
        const blockReason = data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason ?? 'inconnu';
        console.warn('[Gemini] Pas de texte dans la reponse (finishReason/block:', blockReason, ')');
        return null;
      }

      // Parse JSON from the response (handle markdown code blocks)
      let jsonText = text;
      const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) jsonText = jsonMatch[1];

      const result = JSON.parse(jsonText.trim()) as GeminiAnalysisResult;

      if (!Array.isArray(result.strengths) || !Array.isArray(result.weaknesses) ||
          !Array.isArray(result.improvements) || typeof result.summary !== 'string') {
        console.warn('[Gemini] Structure JSON invalide (strengths/weaknesses/summary manquants)');
        return null;
      }

      if (result.metricDescriptions != null && typeof result.metricDescriptions !== 'object') {
        delete result.metricDescriptions;
      }
      if (result.metricDescriptions) {
        const cleaned: Partial<Record<FacialMetricKey, string>> = {};
        for (const [k, v] of Object.entries(result.metricDescriptions)) {
          if (typeof v === 'string' && v.trim()) cleaned[k as FacialMetricKey] = v.trim();
        }
        result.metricDescriptions = cleaned;
      }

      if (result.zoneScores) {
        const scores = Object.entries(result.zoneScores).filter(
          ([, v]) => typeof v === 'number' && v >= 0 && v <= 100,
        );
        result.zoneScores = Object.fromEntries(scores) as PhotoScores;
      }

      if (result.looksmaxingTips != null && Array.isArray(result.looksmaxingTips)) {
        result.looksmaxingTips = result.looksmaxingTips
          .filter((t): t is { title: string; description: string } =>
            t && typeof t.title === 'string' && typeof t.description === 'string' && t.title.trim() !== '' && t.description.trim() !== '')
          .map((t) => ({ title: t.title.trim(), description: t.description.trim() }));
      } else {
        delete result.looksmaxingTips;
      }

      return result;
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          console.warn('[Gemini]', model, 'interrompu (trop lent ou deja remplace)');
        } else if (err instanceof SyntaxError) {
          console.warn('[Gemini] Reponse JSON invalide:', err.message);
        } else {
          console.warn('[Gemini] Erreur reseau ou inattendue:', err.message);
        }
      } else {
        console.warn('[Gemini] Erreur inconnue:', err);
      }
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const hasPhoto = Boolean(input.photoBase64);
  const main = new AbortController();
  const fast = new AbortController();

  // La premiere bonne reponse gagne ; l'autre demande est arretee.
  const mainAnswer = doRequest(GEMINI_MODEL, hasPhoto, main);
  let delayId: ReturnType<typeof setTimeout> | undefined;
  const wait = new Promise<void>((resolve) => {
    delayId = setTimeout(resolve, FAST_MODEL_DELAY_MS);
  });

  const early = await Promise.race([mainAnswer, wait.then(() => undefined)]);
  clearTimeout(delayId);
  if (early) return early;

  const fastAnswer = doRequest(GEMINI_FAST_MODEL, hasPhoto, fast);
  const first = await Promise.race([
    mainAnswer.then((result) => result ?? fastAnswer),
    fastAnswer.then((result) => result ?? mainAnswer),
  ]);
  main.abort();
  fast.abort();
  return first;
}

export function isGeminiConfigured(): boolean {
  return !!API_KEY && API_KEY !== 'your_gemini_api_key_here';
}
