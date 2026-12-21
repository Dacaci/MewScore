import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * La photo analysee, gardee en memoire (trop lourde pour passer dans l'adresse de l'ecran).
 * `width` / `height` sont les dimensions exactes du fichier envoye a l'analyse.
 */
export interface PreparedPhoto {
  uri: string;
  base64: string;
  width: number;
  height: number;
}

/** Largeur envoyee a l'analyse : assez pour mesurer le visage, assez legere pour partir vite. */
const TARGET_WIDTH = 1080;

let current: PreparedPhoto | null = null;

/**
 * Remet la photo a plat une fois pour toutes : orientation et effet miroir appliques, taille reduite.
 * L'analyse, l'affichage et l'historique utilisent ensuite ce meme fichier : les points poses
 * sur le visage tombent donc au bon endroit, et l'envoi est plus rapide.
 */
export async function preparePhoto(photo: {
  uri: string;
  width?: number;
  base64?: string | null;
}): Promise<PreparedPhoto | null> {
  current = null;
  const context = ImageManipulator.manipulate(photo.uri);
  if (!photo.width || photo.width > TARGET_WIDTH) context.resize({ width: TARGET_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
  if (!saved.base64) return null;
  current = { uri: saved.uri, base64: saved.base64, width: saved.width, height: saved.height };
  return current;
}

export function getPreparedPhoto(): PreparedPhoto | null {
  return current;
}

export function clearPreparedPhoto(): void {
  current = null;
}
