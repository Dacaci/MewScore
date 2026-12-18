/**
 * Mode apercu design (developpement uniquement) : EXPO_PUBLIC_DESIGN_PREVIEW=1 dans .env.local.
 * Simule un utilisateur et une analyse pour voir les ecrans sans cles Firebase / Face++.
 * Toujours faux dans l'app publiee (__DEV__ vaut false en production).
 */
export const DESIGN_PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_DESIGN_PREVIEW === '1';

/** Sur le web, ?apercu=visiteur montre l'app comme un visiteur pas encore lance. */
export function isPreviewVisitor(): boolean {
  return (
    DESIGN_PREVIEW &&
    typeof window !== 'undefined' &&
    typeof window.location?.search === 'string' &&
    window.location.search.includes('apercu=visiteur')
  );
}

/** Sur le web, ?apercu=invite montre l'app comme un invite (compte pas encore sauvegarde). */
export function isPreviewGuest(): boolean {
  return (
    DESIGN_PREVIEW &&
    typeof window !== 'undefined' &&
    typeof window.location?.search === 'string' &&
    window.location.search.includes('apercu=invite')
  );
}

/** Sur le web, ?apercu=premium montre l'app comme un abonne (resultats complets). */
export function isPreviewPremium(): boolean {
  return (
    DESIGN_PREVIEW &&
    typeof window !== 'undefined' &&
    typeof window.location?.search === 'string' &&
    window.location.search.includes('apercu=premium')
  );
}

/** Sur le web, &capture=1 affiche les cercles et les points deja remplis (images du Play Store). */
export function isPreviewCapture(): boolean {
  return (
    DESIGN_PREVIEW &&
    typeof window !== 'undefined' &&
    typeof window.location?.search === 'string' &&
    window.location.search.includes('capture=1')
  );
}
