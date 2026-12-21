/**
 * Programmes sur 4 semaines.
 *
 * Regles d'ecriture :
 * - on ne garde que ce qui a un effet demontre ou un resultat visible (coiffure, barbe, maquillage) ;
 * - chaque programme dit ce qu'il ne peut PAS changer (`limits`) ;
 * - pas de promesse sur les os du visage, pas de medicament sans avis medical, pas de regime ;
 * - les identifiants des taches (`peau_w1_t1`...) servent a la progression deja enregistree : ne pas les changer.
 */
export interface ProgrammeTask {
  id: string;
  label: string;
  /** Comment faire, en une phrase. */
  how: string;
}

export interface ProgrammeWeek {
  weekNumber: number;
  title: string;
  tasks: ProgrammeTask[];
}

export interface Programme {
  id: string;
  image: number;
  /** Temps moyen par jour. */
  minutes: number;
  /** Quand voir un premier resultat. */
  firstResult: string;
  /** Pourquoi ca marche. */
  why: string;
  /** Ce que le programme ne change pas. */
  limits: string;
  /** Materiel necessaire. */
  needs: string;
  weeks: ProgrammeWeek[];
}

type Week = [title: string, tasks: [label: string, how: string][]];

function build(id: string, image: number, info: Omit<Programme, 'id' | 'image' | 'weeks'>, weeks: Week[]): Programme {
  return {
    id,
    image,
    ...info,
    weeks: weeks.map(([title, tasks], w) => ({
      weekNumber: w + 1,
      title,
      tasks: tasks.map(([label, how], t) => ({ id: `${id}_w${w + 1}_t${t + 1}`, label, how })),
    })),
  };
}

/* ---------- Programmes communs (seule la photo change) ---------- */

const hyoide = (image: number) =>
  build(
    'hyoide',
    image,
    {
      minutes: 6,
      firstResult: '4 semaines',
      why: 'Une tête penchée en avant tasse la peau sous le menton. Redresser le cou dégage tout de suite cette zone, et les exercices aident à garder la position.',
      limits: 'Un double menton installé ou héréditaire ne disparaît pas avec des exercices. Un médecin peut dire ce qui est possible.',
      needs: 'Un mur, un tapis',
    },
    [
      ['Prendre le bon axe', [
        ['Menton rentré, allongé : 2 × 10', 'Sur le dos, glisse le menton vers la gorge comme pour faire un double menton. Tiens 5 secondes, sans décoller la tête.'],
        ['Téléphone à hauteur des yeux', 'Monte le téléphone au lieu de baisser la tête.'],
        ['Photo de profil de départ', 'Debout, regard droit, même lumière. Elle servira de repère en semaine 4.'],
      ]],
      ['Renforcer le devant du cou', [
        ['Menton rentré, debout : 3 × 10', 'Dos au mur, l’arrière du crâne touche le mur. Tiens 5 secondes.'],
        ['Tête décollée : 3 × 15 secondes', 'Sur le dos, rentre le menton puis décolle la tête de 2 cm. Arrête si le cou tremble ou fait mal.'],
        ['Étirer la poitrine : 2 × 30 secondes', 'Avant-bras contre un cadre de porte, avance d’un pas.'],
      ]],
      ['Tenir plus longtemps', [
        ['Tête décollée : 3 × 25 secondes', 'Même mouvement, sans bloquer la respiration.'],
        ['Serrer les omoplates : 3 × 12', 'Coudes pliés, tire-les en arrière et vers le bas.'],
        ['Dîner moins salé', 'Le sel du soir se voit au réveil dans le bas du visage.'],
      ]],
      ['Garder le résultat', [
        ['Routine complète 4 fois cette semaine', 'Menton rentré, tête décollée, omoplates : 6 minutes.'],
        ['Écran d’ordinateur relevé', 'Le haut de l’écran arrive au niveau des yeux.'],
        ['Refaire la photo de profil', 'Même endroit, même lumière qu’en semaine 1.'],
      ]],
    ],
  );

const posture = (image: number) =>
  build(
    'posture',
    image,
    {
      minutes: 8,
      firstResult: '4 semaines',
      why: 'Les essais cliniques montrent que des exercices réguliers réduisent la tête en avant en quelques semaines. Un cou long et des épaules ouvertes changent toute la silhouette, photos comprises.',
      limits: 'Une douleur qui dure, des fourmillements ou une scoliose se montrent à un médecin ou à un kiné.',
      needs: 'Un mur, un élastique',
    },
    [
      ['Sentir la bonne position', [
        ['Menton rentré : 2 × 10', 'Recule la tête à l’horizontale, regard droit. Tiens 5 secondes.'],
        ['Contre le mur, 1 minute', 'Talons, fesses, haut du dos et tête touchent le mur.'],
        ['Se lever toutes les 45 minutes', 'Un rappel sur le téléphone suffit. Une minute debout.'],
      ]],
      ['Ouvrir le haut du dos', [
        ['Anges au mur : 2 × 10', 'Dos au mur, monte et descends les bras sans les décoller.'],
        ['Étirer la poitrine : 2 × 30 secondes', 'Avant-bras contre un cadre de porte, avance d’un pas.'],
        ['Menton rentré : 3 × 10', 'Debout, sans lever ni baisser le menton.'],
      ]],
      ['Renforcer', [
        ['Tirage à l’élastique : 3 × 12', 'Tire les coudes en arrière, serre les omoplates une seconde.'],
        ['Gainage : 3 × 30 secondes', 'Sur les avant-bras, corps aligné, regard vers le sol.'],
        ['Écran à hauteur des yeux', 'Une pile de livres sous l’ordinateur suffit.'],
      ]],
      ['En faire un réflexe', [
        ['Tirage : 3 × 15', 'Élastique un peu plus tendu, mouvement lent.'],
        ['Marcher 20 minutes, regard loin', 'Fixe un point à l’horizon et laisse les épaules descendre.'],
        ['Photo de profil comparée', 'Regarde si l’oreille se rapproche de l’aplomb de l’épaule.'],
      ]],
    ],
  );

const sommeil = (image: number) =>
  build(
    'sommeil',
    image,
    {
      minutes: 10,
      firstResult: '1 à 2 semaines',
      why: 'Deux nuits très courtes suffisent à changer la mine chez beaucoup de gens. Se lever à heure fixe est ce qui règle le mieux le sommeil.',
      limits: 'Des cernes héréditaires ou creux restent, même bien reposé. Des ronflements forts ou une fatigue qui dure se montrent à un médecin.',
      needs: 'Un réveil, un masque de nuit',
    },
    [
      ['Fixer les heures', [
        ['Se lever à la même heure chaque jour', 'Week-end compris, à 30 minutes près.'],
        ['Viser 7 à 9 heures au lit', 'Compte à rebours depuis l’heure du réveil.'],
        ['Pas de café après 14 h', 'La caféine met environ 5 heures à diminuer de moitié.'],
      ]],
      ['Préparer la nuit', [
        ['Chambre à 18 ou 19 °C', 'Une pièce fraîche aide à s’endormir et à rester endormi.'],
        ['Écrans éteints 45 minutes avant', 'Laisse le téléphone charger dans une autre pièce.'],
        ['Noir complet', 'Volets, rideaux ou masque de nuit.'],
      ]],
      ['Caler l’horloge', [
        ['10 minutes dehors le matin', 'Même par temps gris, la lumière du jour règle le rythme.'],
        ['Dîner 2 à 3 heures avant de dormir', 'Avec peu de sel et sans alcool pour éviter le visage gonflé.'],
        ['Tête un peu surélevée', 'Un second oreiller plat limite les poches au réveil.'],
      ]],
      ['Tenir dans la durée', [
        ['7 nuits de suite aux mêmes heures', 'Si tu en rates une, garde quand même l’heure de lever.'],
        ['Sieste de 20 minutes maximum', 'Avant 15 h, avec un réveil.'],
        ['Photo du matin comparée', 'Sans crème, près d’une fenêtre, à la même heure qu’au début.'],
      ]],
    ],
  );

const symetrie = (image: number, woman: boolean) =>
  build(
    'symetrie',
    image,
    {
      minutes: 5,
      firstResult: 'dès la 1re semaine',
      why: 'Tous les visages sont un peu asymétriques. La coiffure, les sourcils et l’angle de la photo rééquilibrent l’ensemble bien plus vite que n’importe quel exercice.',
      limits: 'Les os ne bougent pas. Une asymétrie apparue d’un coup est une urgence : appelle le 15.',
      needs: 'Un miroir, un peigne',
    },
    [
      ['Repérer', [
        ['Photo de face, neutre', 'Téléphone à hauteur des yeux, à 1,5 m, sans sourire.'],
        ['Trouver son meilleur côté', 'Une photo de trois quarts de chaque côté, même lumière.'],
        ['Mâcher des deux côtés', 'Si un côté fait mal, prends rendez-vous chez le dentiste.'],
      ]],
      ['Rééquilibrer avec la coiffure', [
        ['Changer la raie de côté', 'Place-la du côté le plus étroit pour lui donner du volume.'],
        ['Égaliser les sourcils', 'Travaille celui qui est le plus fourni, poil par poil, sous la ligne.'],
        ['Ne plus poser la joue sur la main', 'Surtout au bureau : ça marque la peau et tend la mâchoire.'],
      ]],
      woman
        ? ['Rééquilibrer avec la lumière', [
            ['Ombrer le côté le plus large', 'Un ton plus foncé, sous la pommette, bien estompé.'],
            ['Trait d’eyeliner ajusté', 'Un peu plus épais sur l’œil le plus petit.'],
            ['Épaules au même niveau', 'Change le sac d’épaule un jour sur deux.'],
          ]]
        : ['Rééquilibrer avec la barbe', [
            ['Tracer les deux joues à la même hauteur', 'Prends le bas de l’oreille et le coin des lèvres comme repères.'],
            ['Laisser 1 mm de plus du côté étroit', 'Cela suffit à équilibrer la mâchoire.'],
            ['Épaules au même niveau', 'Change le sac d’épaule un jour sur deux.'],
          ]],
      ['Installer', [
        ['Coupe pensée pour ton visage', 'Montre la photo de face à ton coiffeur et demande-lui où ajouter du volume.'],
        ['S’entraîner à la photo', 'Menton légèrement baissé, tête tournée de 10 à 15° vers ton meilleur côté.'],
        ['Refaire la photo de face', 'Compare avec celle de la semaine 1.'],
      ]],
    ],
  );

/* ---------- Hommes ---------- */

export const PROGRAMMES: Programme[] = [
  build(
    'peau',
    require('@/assets/images/programmes/covers/m-peau.jpg'),
    {
      minutes: 5,
      firstResult: '4 à 8 semaines',
      why: 'Nettoyer, hydrater, protéger du soleil : c’est la base sur laquelle les dermatologues s’accordent. Le rétinol vient ensuite, pour le grain de peau et les marques.',
      limits: 'L’acné qui fait mal ou laisse des cicatrices se soigne chez un médecin, pas avec des cosmétiques.',
      needs: 'Nettoyant doux, crème, SPF 50, rétinol 0,2 %',
    },
    [
      ['La base', [
        ['Nettoyant doux matin et soir', '30 secondes du bout des doigts, eau tiède, puis tamponne.'],
        ['Crème sur peau encore humide', 'Une noisette. Texture gel si ta peau brille.'],
        ['SPF 50 chaque matin', 'Deux doigts de produit pour le visage et le cou, même l’hiver.'],
      ]],
      ['Régler le rasage', [
        ['Raser après la douche', 'Lame propre, dans le sens du poil, sans repasser.'],
        ['Acide salicylique 2 %, 2 soirs', 'Sur les zones à boutons et à poils incarnés. Pas le jour du rasage.'],
        ['Taie d’oreiller changée', 'Une fois par semaine, comme la serviette du visage.'],
      ]],
      ['Ajouter un actif', [
        ['Rétinol 0,2 %, 2 soirs', 'Un petit pois sur peau sèche, puis la crème. Pas le même soir que l’acide.'],
        ['Vitamine C le matin', 'Avant la crème solaire, contre les taches et le teint terne.'],
        ['Écran solaire remis à midi', 'Si tu passes plus de 2 heures dehors.'],
      ]],
      ['Tenir le rythme', [
        ['Rétinol 3 soirs si tout va bien', 'Ça pique ou pèle ? Reviens à 2 soirs pendant deux semaines.'],
        ['Un seul nouveau produit à la fois', 'Attends 3 semaines avant d’en ajouter un autre.'],
        ['Photo à la lumière du jour', 'Même fenêtre, même heure. Le vrai bilan se fait à 12 semaines.'],
      ]],
    ],
  ),
  build(
    'machoire',
    require('@/assets/images/programmes/covers/m-machoire.jpg'),
    {
      minutes: 5,
      firstResult: 'dès le 1er jour',
      why: 'Une barbe bien tracée, une tête droite et un visage moins gonflé font ressortir la mâchoire que tu as déjà.',
      limits: 'Aucune étude ne prouve que le « mewing » redessine la mâchoire, et les orthodontistes alertent sur les dents qui bougent. Serrer les dents fatigue l’articulation. On ne fait ni l’un ni l’autre ici.',
      needs: 'Tondeuse à sabots, miroir',
    },
    [
      ['Dessiner la ligne', [
        ['Tracer la ligne du cou', 'Deux doigts au-dessus de la pomme d’Adam, en courbe d’une oreille à l’autre. Rase tout dessous.'],
        ['Barbe à 3–5 mm, plus courte sur les joues', 'Un cran de moins sur les côtés affine le visage.'],
        ['Photo de trois quarts', 'Lumière de côté : c’est elle qui montre la mâchoire.'],
      ]],
      ['Dégonfler', [
        ['Moins de sel le soir', 'Plats préparés, charcuterie et chips gonflent le visage au réveil.'],
        ['Sans alcool cette semaine', 'Compare ta mine du matin avec celle de la semaine dernière.'],
        ['Eau froide au réveil, 1 minute', 'L’effet dure quelques heures : utile avant une photo.'],
      ]],
      ['Redresser', [
        ['Menton rentré : 3 × 10', 'Recule la tête à l’horizontale et tiens 5 secondes.'],
        ['Relâcher la mâchoire', 'Dents écartées, lèvres fermées. Vérifie trois fois par jour.'],
        ['Téléphone à hauteur des yeux', 'Tête baissée, la mâchoire se perd dans le cou.'],
      ]],
      ['Entretenir', [
        ['Contours refaits tous les 3 jours', 'Cou et joues, 3 minutes.'],
        ['Dégradé sur les côtés', 'Des tempes courtes élargissent visuellement la mâchoire.'],
        ['Refaire la photo de trois quarts', 'Même lumière qu’en semaine 1.'],
      ]],
    ],
  ),
  build(
    'yeux',
    require('@/assets/images/programmes/covers/m-yeux.jpg'),
    {
      minutes: 4,
      firstResult: '1 à 4 semaines',
      why: 'Des sourcils propres, moins de poches et des yeux moins secs : le regard paraît plus ouvert et plus net.',
      limits: 'Les cernes creux ou héréditaires s’atténuent peu avec une crème. Un dermatologue peut proposer mieux.',
      needs: 'Pince à épiler, contour caféine, SPF',
    },
    [
      ['Reposer', [
        ['Même heure de coucher', '7 heures minimum, 5 nuits sur 7.'],
        ['Froid sur les poches, 5 minutes', 'Deux cuillères sorties du frigo, sans appuyer.'],
        ['Règle 20-20-20', 'Toutes les 20 minutes, regarde à 6 mètres pendant 20 secondes.'],
      ]],
      ['Nettoyer les sourcils', [
        ['Dégager entre les sourcils', 'Rien au-delà de l’alignement du coin de l’œil.'],
        ['Couper les poils trop longs', 'Brosse vers le haut et coupe seulement ce qui dépasse.'],
        ['Contour à la caféine le matin', 'Une goutte par œil, tapotée. L’effet est léger et dure quelques heures.'],
      ]],
      ['Protéger', [
        ['SPF autour des yeux', 'Le soleil fonce les cernes et creuse les ridules.'],
        ['Lunettes de soleil UV 400', 'Elles évitent aussi de plisser les yeux.'],
        ['Ne plus se frotter les yeux', 'Allergies ? Demande un collyre au pharmacien.'],
      ]],
      ['Installer', [
        ['Sourcils : 2 minutes par semaine', 'Uniquement les poils qui repoussent sous la ligne.'],
        ['Crème au rétinol douce, 2 soirs', 'Une formule faite pour le contour, sur l’os et jamais sur la paupière.'],
        ['Photo de près comparée', 'Même heure, même fenêtre.'],
      ]],
    ],
  ),
  build(
    'cheveux',
    require('@/assets/images/programmes/covers/m-cheveux.jpg'),
    {
      minutes: 5,
      firstResult: 'dès la 1re coupe',
      why: 'La coupe est ce qui change le plus un visage, et le plus vite. Un cuir chevelu propre et la bonne matière font le reste.',
      limits: 'Aucun shampoing ne fait repousser les cheveux. Si tu en perds, suis plutôt le programme Chute de cheveux.',
      needs: 'Shampoing doux, pâte mate, sèche-cheveux',
    },
    [
      ['Choisir la coupe', [
        ['Trouver la forme de ton visage', 'Rond : volume en haut, côtés courts. Long : garde de la longueur sur les côtés.'],
        ['Garder 3 photos de modèles', 'Avec la même texture de cheveux que toi.'],
        ['Prendre rendez-vous', 'Demande comment la coiffer chez toi, et filme le geste.'],
      ]],
      ['Laver juste', [
        ['Shampoing tous les 2 à 3 jours', 'Tous les jours si tes cheveux graissent vite, avec une formule douce.'],
        ['Après-shampoing sur les longueurs', 'Une minute, puis rince à l’eau tiède.'],
        ['Pellicules : shampoing traitant', 'Demande au pharmacien. En général 2 fois par semaine, 5 minutes de pose.'],
      ]],
      ['Coiffer', [
        ['Sécher à l’air tiède', 'Dans le sens du volume, à 15 cm.'],
        ['Une noisette de pâte mate', 'Chauffe-la dans les mains et pars de l’arrière.'],
        ['Nuque et tempes propres', 'À la tondeuse, tous les 10 jours.'],
      ]],
      ['Entretenir', [
        ['Coupe toutes les 3 à 5 semaines', 'Réserve la prochaine en sortant.'],
        ['Protéines à chaque repas', 'Œufs, poisson, légumineuses : le cheveu en est fait.'],
        ['Comparer avant et après', 'De face et de profil.'],
      ]],
    ],
  ),
  build(
    'calvitie',
    require('@/assets/images/programmes/covers/m-calvitie.jpg'),
    {
      minutes: 4,
      firstResult: '4 à 6 mois',
      why: 'Plus on agit tôt, plus on garde de cheveux. Et une coupe adaptée se voit dès aujourd’hui.',
      limits: 'Compléments, sérums et massages ne remplacent pas un traitement. Le finastéride se discute avec un médecin : il a des effets indésirables sérieux, dont des troubles de l’humeur.',
      needs: 'Tondeuse, appareil photo',
    },
    [
      ['Faire le point', [
        ['4 photos de référence', 'Front, deux tempes, sommet du crâne. Cheveux secs, même lampe.'],
        ['Noter les antécédents', 'Père, mère, grands-parents : utile au médecin.'],
        ['Rendez-vous chez le dermatologue', 'Une chute rapide ou par plaques passe en priorité.'],
      ]],
      ['Parler traitement', [
        ['Demander l’avis du pharmacien', 'Le minoxidil 5 % est réservé aux hommes adultes. Signale tout problème de cœur ou de tension.'],
        ['Décider sans se presser', 'Si le traitement s’arrête, le bénéfice s’en va avec. Mieux vaut le savoir avant.'],
        ['Shampoing doux', 'Il ne fait pas tomber les cheveux : ceux du siphon étaient déjà en fin de vie.'],
      ]],
      ['Changer la coupe', [
        ['Raccourcir les côtés', 'Moins de contraste avec le dessus, donc une impression de densité.'],
        ['Finition mate', 'Le gel et la cire brillante laissent voir le crâne.'],
        ['Essayer très court', 'À 3 mm, avec une barbe courte, l’ensemble est net.'],
      ]],
      ['Suivre', [
        ['Refaire les 4 photos', 'Une fois par mois, pas plus : au quotidien on ne voit rien.'],
        ['SPF ou casquette', 'Le crâne dégarni brûle vite.'],
        ['Bilan prévu à 6 mois', 'Avant, il est trop tôt pour juger un traitement.'],
      ]],
    ],
  ),
  posture(require('@/assets/images/programmes/covers/m-posture.jpg')),
  build(
    'cou',
    require('@/assets/images/programmes/covers/m-cou.jpg'),
    {
      minutes: 10,
      firstResult: '6 à 8 semaines',
      why: 'Le cou est un muscle comme un autre : il s’épaissit avec un entraînement progressif, et il encadre mieux la mâchoire.',
      limits: 'Pas de charge si tu as mal au cou, des fourmillements dans les bras ou un ancien traumatisme : vois d’abord un médecin.',
      needs: 'Une serviette, un élastique',
    },
    [
      ['Sans charge', [
        ['Pousser contre la main : 2 × 20 secondes', 'Front, arrière, côtés. La tête ne bouge pas, force à moitié.'],
        ['Menton rentré : 3 × 10', 'La base de tous les exercices du cou.'],
        ['3 séances dans la semaine', 'Un jour de repos entre chaque.'],
      ]],
      ['Bouger lentement', [
        ['Flexion allongée : 3 × 12', 'Sur le dos, menton rentré, monte la tête en 2 secondes, descends en 3.'],
        ['Extension sur le ventre : 3 × 12', 'Tête au bord du lit, remonte jusqu’à l’alignement, pas plus haut.'],
        ['Haussements d’épaules : 3 × 15', 'Avec deux sacs ou des haltères, sans rouler les épaules.'],
      ]],
      ['Ajouter de la résistance', [
        ['Flexion avec serviette : 3 × 15', 'Une serviette pliée et une main légère sur le front.'],
        ['Côtés à l’élastique : 3 × 12', 'Élastique fixé à hauteur de tête, mouvement court.'],
        ['Étirer après la séance', '30 secondes par côté, sans tirer sur la tête.'],
      ]],
      ['Progresser', [
        ['2 répétitions de plus par série', 'Avant de penser à alourdir.'],
        ['SPF et crème jusqu’au col', 'Le cou marque le soleil aussi vite que le visage.'],
        ['Mesurer le tour de cou', 'Même endroit, même heure. Compte 6 à 8 semaines pour un vrai changement.'],
      ]],
    ],
  ),
  hyoide(require('@/assets/images/programmes/covers/m-hyoide.jpg')),
  sommeil(require('@/assets/images/programmes/covers/m-sommeil.jpg')),
  symetrie(require('@/assets/images/programmes/covers/m-symetrie.jpg'), false),
];

/* ---------- Femmes ---------- */

export const PROGRAMMES_FEMALE: Programme[] = [
  build(
    'peau',
    require('@/assets/images/programmes/covers/f-peau.jpg'),
    {
      minutes: 6,
      firstResult: '4 à 8 semaines',
      why: 'Nettoyer, hydrater, protéger du soleil : c’est la base sur laquelle les dermatologues s’accordent. Le rétinol vient ensuite, pour le grain de peau et les marques.',
      limits: 'Enceinte ou en projet de grossesse : pas de rétinol, demande une alternative. L’acné qui fait mal ou laisse des cicatrices se soigne chez un médecin.',
      needs: 'Nettoyant doux, crème, SPF 50, rétinol 0,2 %',
    },
    [
      ['La base', [
        ['Démaquillage puis nettoyant doux', 'Le soir, en deux temps. Le matin, l’eau tiède suffit souvent.'],
        ['Crème sur peau encore humide', 'Une noisette, visage et cou.'],
        ['SPF 50 chaque matin', 'Deux doigts de produit. L’indice du fond de teint ne suffit pas.'],
      ]],
      ['Calmer', [
        ['Niacinamide le matin', 'Autour de 5 %. Elle atténue les rougeurs et les marques.'],
        ['Arrêter les gommages à grains', 'Ils irritent. Préfère un acide doux une fois par semaine.'],
        ['Pinceaux lavés', 'Une fois par semaine, à l’eau tiède et au savon.'],
      ]],
      ['Ajouter un actif', [
        ['Rétinol 0,2 %, 2 soirs', 'Un petit pois sur peau sèche, puis la crème.'],
        ['Vitamine C le matin', 'Avant la crème solaire, contre les taches et le teint terne.'],
        ['Soirs de repos', 'Entre deux soirs de rétinol, seulement la crème.'],
      ]],
      ['Tenir le rythme', [
        ['Rétinol 3 soirs si tout va bien', 'Ça pique ou pèle ? Reviens à 2 soirs pendant deux semaines.'],
        ['Un seul nouveau produit à la fois', 'Attends 3 semaines avant d’en ajouter un autre.'],
        ['Photo sans maquillage', 'Même fenêtre, même heure. Le vrai bilan se fait à 12 semaines.'],
      ]],
    ],
  ),
  build(
    'yeux',
    require('@/assets/images/programmes/covers/f-yeux.jpg'),
    {
      minutes: 5,
      firstResult: '1 à 4 semaines',
      why: 'Moins de poches, un correcteur bien posé et des cils courbés : le regard s’ouvre sans surcharge.',
      limits: 'Les cernes creux ou héréditaires s’atténuent peu avec une crème. Le maquillage fait mieux, et un dermatologue peut conseiller.',
      needs: 'Contour caféine, correcteur pêche, recourbe-cils',
    },
    [
      ['Reposer', [
        ['Même heure de coucher', '7 heures minimum, 5 nuits sur 7.'],
        ['Froid sur les poches, 5 minutes', 'Deux cuillères sorties du frigo, sans appuyer.'],
        ['Démaquiller sans frotter', 'Laisse le coton posé 10 secondes avant de glisser.'],
      ]],
      ['Unifier', [
        ['Contour à la caféine le matin', 'Une goutte par œil, tapotée. L’effet est léger et dure quelques heures.'],
        ['Correcteur pêche, puis beige', 'Le pêche annule le bleu, le beige éclaire. Couches très fines.'],
        ['SPF autour des yeux', 'Le soleil fonce les cernes.'],
      ]],
      ['Ouvrir le regard', [
        ['Courber les cils', '10 secondes à la racine, avant le mascara.'],
        ['Trait étiré vers la tempe', 'Suis la ligne de la paupière du bas, sans dépasser le sourcil.'],
        ['Règle 20-20-20', 'Toutes les 20 minutes, regarde à 6 mètres pendant 20 secondes.'],
      ]],
      ['Installer', [
        ['Mascara changé tous les 3 mois', 'Après, il peut irriter les yeux et fait des paquets.'],
        ['Crème au rétinol douce, 2 soirs', 'Une formule pour le contour. Pas pendant une grossesse.'],
        ['Photo de près comparée', 'Sans maquillage, même fenêtre.'],
      ]],
    ],
  ),
  build(
    'sourcils',
    require('@/assets/images/programmes/covers/f-sourcils.jpg'),
    {
      minutes: 3,
      firstResult: '2 à 4 semaines',
      why: 'Les sourcils encadrent tout le visage. Un sourcil fourni et naturel rajeunit : on épile moins, on brosse plus.',
      limits: 'Un sourcil épilé pendant des années ne repousse pas toujours. Une chute soudaine se montre à un médecin.',
      needs: 'Pince, brosse, crayon fin, gel',
    },
    [
      ['Laisser repousser', [
        ['Ne rien épiler', 'Deux semaines sans pince, même si ça démange.'],
        ['Prendre les 3 repères', 'Avec un crayon posé sur l’aile du nez : début, sommet et fin du sourcil.'],
        ['Brosser vers le haut', 'Chaque matin, pour voir la vraie forme.'],
      ]],
      ['Combler en attendant', [
        ['Petits traits au crayon', 'Un ton plus clair que tes cheveux, dans le sens du poil.'],
        ['Garder le début léger', 'La tête du sourcil se brosse, elle ne se dessine pas.'],
        ['Gel transparent', 'Il fixe toute la journée et donne du volume.'],
      ]],
      ['Nettoyer', [
        ['Épiler seulement sous la ligne', 'Un poil à la fois, et recule du miroir entre chaque.'],
        ['Couper ce qui dépasse', 'Sourcil brossé vers le haut, petits ciseaux.'],
        ['Laminage, si tu veux', 'En institut, avec un test d’allergie 48 h avant. Il tient quelques semaines.'],
      ]],
      ['Entretenir', [
        ['5 minutes par semaine', 'Uniquement les repousses sous la ligne.'],
        ['Teinture, si tes poils sont clairs', 'Test d’allergie obligatoire 48 h avant.'],
        ['Photo de face comparée', 'Vérifie que les deux sommets sont à la même hauteur.'],
      ]],
    ],
  ),
  build(
    'levres',
    require('@/assets/images/programmes/covers/f-levres.jpg'),
    {
      minutes: 3,
      firstResult: 'dès la 1re semaine',
      why: 'Des lèvres hydratées et un contour bien placé paraissent plus pleines, sans injection.',
      limits: 'Le volume réel ne change pas. Des gerçures qui durent plus de 3 semaines se montrent à un médecin.',
      needs: 'Baume, SPF lèvres, crayon, gloss',
    },
    [
      ['Réparer', [
        ['Baume épais chaque soir', 'Vaseline ou cire, sans menthol ni parfum.'],
        ['SPF 30 sur les lèvres', 'On l’oublie toujours, et elles brûlent.'],
        ['Ne plus se lécher les lèvres', 'La salive les dessèche.'],
      ]],
      ['Lisser', [
        ['Gant humide, 1 fois', 'Petits cercles après la douche. Pas de gommage au sucre si ça tire.'],
        ['Baume 10 minutes avant le maquillage', 'Puis tamponne l’excédent.'],
        ['Trouver ta teinte naturelle', 'Un ton plus foncé que tes lèvres : c’est la plus facile à porter.'],
      ]],
      ['Dessiner', [
        ['Crayon au ras du contour', 'Dépasse d’un millimètre au centre, jamais aux coins.'],
        ['Point de lumière', 'Une touche d’enlumineur sur l’arc du haut.'],
        ['Gloss au centre', 'Seulement sur la lèvre du bas pour l’effet bombé.'],
      ]],
      ['Tenir la journée', [
        ['Crayon sur toute la lèvre', 'Sous le rouge, il prolonge la tenue.'],
        ['Tamponner et refaire une couche', 'Un mouchoir entre les deux.'],
        ['Garder le baume du soir', 'C’est lui qui fait la différence à long terme.'],
      ]],
    ],
  ),
  build(
    'cheveux',
    require('@/assets/images/programmes/covers/f-cheveux.jpg'),
    {
      minutes: 8,
      firstResult: '2 à 4 semaines',
      why: 'Moins de chaleur, moins de tension et une coupe adaptée : les longueurs cassent moins et brillent plus.',
      limits: 'Une chute qui dure plus de 3 mois mérite un avis médical : le fer ou la thyroïde sont souvent en cause.',
      needs: 'Après-shampoing, protection chaleur, brosse douce',
    },
    [
      ['Arrêter d’abîmer', [
        ['Protection avant chaque chaleur', 'Appareil à 180 °C maximum, un seul passage.'],
        ['Élastiques en tissu', 'Une queue de cheval serrée tous les jours casse la ligne du front.'],
        ['Démêler par les pointes', 'Puis remonte, sur cheveux humides avec de l’après-shampoing.'],
      ]],
      ['Laver juste', [
        ['Shampoing sur le cuir chevelu', 'La mousse suffit pour les longueurs.'],
        ['Après-shampoing à chaque lavage', 'Des oreilles aux pointes, 2 minutes.'],
        ['Masque une fois', '10 minutes sous une serviette tiède.'],
      ]],
      ['Mettre en forme', [
        ['Coupe adaptée au visage', 'Mèches à hauteur des pommettes pour adoucir, volume en haut pour allonger.'],
        ['Couper 1 à 2 cm de pointes', 'Une pointe fourchue ne se répare pas.'],
        ['Sécher tête en bas', 'Air tiède à la racine, pour le volume.'],
      ]],
      ['Entretenir', [
        ['2 jours sans chaleur par semaine', 'Tresse lâche la nuit pour des ondulations.'],
        ['Protéines et fer à table', 'Œufs, lentilles, poisson, viande rouge de temps en temps.'],
        ['Photo des longueurs comparée', 'De dos, à la lumière du jour.'],
      ]],
    ],
  ),
  build(
    'machoire',
    require('@/assets/images/programmes/covers/f-machoire.jpg'),
    {
      minutes: 5,
      firstResult: 'dès le 1er jour',
      why: 'Une tête droite, un visage moins gonflé et une ombre bien placée dessinent l’ovale que tu as déjà.',
      limits: 'Aucune étude ne prouve que le « mewing » redessine la mâchoire. Le gua sha dégonfle au mieux quelques heures, il ne sculpte pas.',
      needs: 'Poudre mate, pinceau, gua sha (facultatif)',
    },
    [
      ['Dégonfler', [
        ['Moins de sel le soir', 'Plats préparés et charcuterie gonflent le visage au réveil.'],
        ['Massage 3 minutes', 'Avec une huile, du menton vers l’oreille puis le long du cou. Pression légère.'],
        ['Photo de trois quarts', 'Lumière de côté : c’est elle qui montre l’ovale.'],
      ]],
      ['Redresser', [
        ['Menton rentré : 3 × 10', 'Recule la tête à l’horizontale et tiens 5 secondes.'],
        ['Relâcher la mâchoire', 'Dents écartées, lèvres fermées. Vérifie trois fois par jour.'],
        ['Téléphone à hauteur des yeux', 'Tête baissée, l’ovale se perd dans le cou.'],
      ]],
      ['Dessiner', [
        ['Ombre sous la mâchoire', 'Un ton plus foncé, mat, estompé vers le cou.'],
        ['Cheveux qui dégagent un côté', 'Une mèche derrière l’oreille suffit à montrer la ligne.'],
        ['Rétinol jusqu’au cou, 2 soirs', 'Pour la fermeté, sur plusieurs mois. Pas pendant une grossesse.'],
      ]],
      ['Entretenir', [
        ['Massage 3 fois par semaine', 'Le matin, avant le maquillage.'],
        ['SPF sous la mâchoire', 'On oublie presque toujours cette zone.'],
        ['Refaire la photo de trois quarts', 'Même lumière qu’en semaine 1.'],
      ]],
    ],
  ),
  posture(require('@/assets/images/programmes/covers/f-posture.jpg')),
  hyoide(require('@/assets/images/programmes/covers/f-hyoide.jpg')),
  sommeil(require('@/assets/images/programmes/covers/f-sommeil.jpg')),
  symetrie(require('@/assets/images/programmes/covers/f-symetrie.jpg'), true),
];

export function programmesFor(gender?: string | null): Programme[] {
  return gender === 'femme' ? PROGRAMMES_FEMALE : PROGRAMMES;
}

export function countTasks(programme: Programme): number {
  return programme.weeks.reduce((total, week) => total + week.tasks.length, 0);
}

/** Taches cochees qui existent encore dans le programme. */
export function countChecked(programme: Programme, checked: string[]): number {
  const ids = new Set(programme.weeks.flatMap((week) => week.tasks.map((task) => task.id)));
  return new Set(checked.filter((id) => ids.has(id))).size;
}

export const PROGRAMME_LABELS: Record<string, { fr: string; en: string; descFr: string; descEn: string }> = {
  peau: {
    fr: 'Peau',
    en: 'Skin',
    descFr: 'Une routine courte pour un grain plus lisse et moins de marques',
    descEn: 'A short routine for smoother skin and fewer marks',
  },
  machoire: {
    fr: 'Mâchoire',
    en: 'Jawline',
    descFr: 'Faire ressortir la ligne que tu as déjà',
    descEn: 'Bring out the line you already have',
  },
  yeux: {
    fr: 'Regard',
    en: 'Eyes',
    descFr: 'Moins de poches, un regard plus ouvert',
    descEn: 'Less puffiness, a more open look',
  },
  cheveux: {
    fr: 'Cheveux',
    en: 'Hair',
    descFr: 'La bonne coupe et les bons gestes',
    descEn: 'The right cut and the right habits',
  },
  calvitie: {
    fr: 'Chute de cheveux',
    en: 'Hair loss',
    descFr: 'Agir tôt, avec ce qui marche vraiment',
    descEn: 'Act early, with what actually works',
  },
  posture: {
    fr: 'Posture',
    en: 'Posture',
    descFr: 'Une tête droite et des épaules ouvertes',
    descEn: 'Head up, shoulders open',
  },
  cou: {
    fr: 'Cou',
    en: 'Neck',
    descFr: 'Un cou plus fort pour mieux encadrer le visage',
    descEn: 'A stronger neck that frames the face',
  },
  hyoide: {
    fr: 'Sous le menton',
    en: 'Under the chin',
    descFr: 'Dégager l’angle entre le menton et le cou',
    descEn: 'Clear the angle between chin and neck',
  },
  sommeil: {
    fr: 'Sommeil',
    en: 'Sleep',
    descFr: 'Des nuits régulières, une meilleure mine',
    descEn: 'Regular nights, a fresher face',
  },
  symetrie: {
    fr: 'Symétrie',
    en: 'Symmetry',
    descFr: 'Rééquilibrer le visage par la coiffure et l’angle',
    descEn: 'Balance the face with hair and angles',
  },
  sourcils: {
    fr: 'Sourcils',
    en: 'Eyebrows',
    descFr: 'Fournis, nets et naturels',
    descEn: 'Full, clean and natural',
  },
  levres: {
    fr: 'Lèvres',
    en: 'Lips',
    descFr: 'Plus lisses et mieux dessinées',
    descEn: 'Smoother and better defined',
  },
};
