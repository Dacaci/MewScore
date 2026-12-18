/** Note au format francais : 7.8 -> "7,8". */
export function formatScore(score: number): string {
  return score.toFixed(1).replace('.', ',');
}
