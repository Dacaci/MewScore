/**
 * Mise en page commune a tous les ecrans.
 */
export const Layout = {
  /** Marge a gauche et a droite de chaque ecran. */
  screenPaddingHorizontal: 20,
  /** Espace au-dessus du titre (sous la barre d'etat). */
  screenPaddingTop: 64,
  /** Espace entre deux cartes d'un meme groupe. */
  cardGap: 12,
  /** Espace entre deux groupes : nettement plus grand, c'est lui qui separe les sujets. */
  sectionGap: 32,
  cardPadding: 18,
} as const;

/** Un seul arrondi par type d'element. */
export const Radius = {
  card: 20,
  control: 14,
  image: 14,
} as const;
