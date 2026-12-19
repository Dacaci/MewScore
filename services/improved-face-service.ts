import type { UserGender } from '@/types/firebase';

/**
 * "Ton visage a X" : une version amelioree de la photo de l'utilisateur, generee par Google (Nano Banana).
 * Meme personne, memes traits : on ne corrige que ce qui se travaille vraiment (peau, cernes, sourcils, cheveux...).
 * Cout : environ 0,034 $ par image en 1K. On ne genere que pour les abonnes (ou un rapport detaille).
 */
const IMAGE_MODEL = process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3';
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const REQUEST_TIMEOUT_MS = 60_000;

export function isImprovedFaceAvailable(): boolean {
  return Boolean(API_KEY);
}

function buildPrompt(gender: UserGender | null | undefined, problems: string[]): string {
  const person = gender === 'femme' ? 'woman' : gender === 'homme' ? 'man' : 'person';
  const focus = problems.length > 0 ? ` Focus especially on these points (in French): ${problems.slice(0, 5).join(', ')}.` : '';
  return (
    `Edit this selfie to show the same ${person} at their realistic best, as if after 2 to 3 months of a good routine.` +
    ' Keep exactly the same identity, face shape, bone structure, ethnicity, age, expression, framing, background and clothes.' +
    ' Only improve what can really be improved: clearer and more even skin, fewer blemishes and dark circles,' +
    ' rested eyes, well-groomed eyebrows, healthier and better styled hair, a slightly leaner and more defined jawline,' +
    ' healthy glow and flattering soft natural light.' +
    focus +
    ' The result must be photorealistic and believable, not a filter, no heavy makeup, no beauty-app smoothing, no text.'
  );
}

/** Renvoie l'image amelioree en data URI, ou null si la generation echoue (la carte se masque alors). */
export async function generateImprovedFace({
  photoBase64,
  gender,
  problems,
}: {
  photoBase64: string;
  gender?: UserGender | null;
  problems: string[];
}): Promise<string | null> {
  if (!API_KEY || !photoBase64) return null;

  const data = photoBase64.replace(/^data:[^;]+;base64,/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY,
        'Api-Revision': API_REVISION,
      },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        input: [
          { type: 'text', text: buildPrompt(gender, problems) },
          { type: 'image', mime_type: 'image/jpeg', data },
        ],
        response_format: { type: 'image', aspect_ratio: '3:4', image_size: '1K', mime_type: 'image/jpeg' },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text();
      console.warn('[ImprovedFace] API error', response.status, body.slice(0, 200));
      return null;
    }

    const json = await response.json();
    type Block = { type?: string; data?: string; mime_type?: string };
    const steps: { type?: string; content?: Block[] }[] = json.steps ?? [];
    for (const step of steps) {
      if (step.type !== 'model_output') continue;
      const image = step.content?.find((c) => c.type === 'image' && c.data);
      if (image?.data) return `data:${image.mime_type ?? 'image/jpeg'};base64,${image.data}`;
    }
    console.warn('[ImprovedFace] Pas d\'image dans la reponse');
    return null;
  } catch (error) {
    console.warn('[ImprovedFace] Generation impossible', error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
