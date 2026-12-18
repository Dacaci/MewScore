/**
 * Note atteignable en corrigeant ses problemes : celle calculee par l'analyse detaillee
 * quand elle existe, sinon +1,5 (gain moyen annonce), plafonnee a 10.
 * Utilisee partout (resultat, accueil, paywall) pour afficher le meme chiffre.
 */
export function estimatePotential(score: number, computed?: number | null): number | null {
  const estimated =
    typeof computed === 'number' && computed > score + 0.05 ? computed : Math.min(10, score + 1.5);
  const rounded = Math.round(estimated * 10) / 10;
  return rounded > score ? rounded : null;
}
