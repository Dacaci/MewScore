import type { RefObject } from 'react';
import type { View } from 'react-native';

/** Sur le web, pas de capture d'image : le partage se fait en texte. */
export async function captureView(_ref: RefObject<View | null>): Promise<string | null> {
  return null;
}
