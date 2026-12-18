import type { RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Capture une vue en image PNG (fichier temporaire). Telephone uniquement. */
export async function captureView(ref: RefObject<View | null>): Promise<string | null> {
  return captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
}
