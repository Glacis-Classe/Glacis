/* Le tutoriel vivant, reconnaître les gestes : la liste (classe-de-demonstration/tutoriel-vivant.json) dit, pour chaque geste,
   ce qui prouve qu'il est réussi. Trois sortes de preuves seulement : on a touché tel élément, tel élément se voit, il y en a
   un de plus qu'avant.
   · gestesConnus(gestes) : les gestes dont ce Glacis sait lire toutes les preuves ;
   · nouvelAvancement() : rien n'est fait ;
   · gestesReussis(gestes, avancement, regard) : ce que le dernier regard sur la page vient de réussir ;
   · gesteSuivant(gestes, faits, id) : le prochain geste à faire.
   Couche : haut (accompagnement/). N'emploie aucun module, ne lit pas la page : elle lui est décrite par un « regard » ;
     employé par tutoriel-vivant.js.
   Données : aucune ; l'avancement est gardé par qui l'emploie, le temps de la page.
   Accroches : aucune.
   Pourquoi ainsi : ce moteur ne connaît aucun écran. Quand une version de Glacis change un bouton, seule la liste change ;
     et une liste plus récente que lui ne le casse pas : un geste qu'il ne sait pas reconnaître reste caché. */

/** Une preuve : un sélecteur CSS, sous le nom de sa sorte. @typedef {{toucher?: string, voir?: string, apparait?: string}} Preuve */
/** Une aide : ce qu'il faut toucher, et la phrase qui le dit ; apresPreuves : combien de preuves doivent être passées avant
 *  de la montrer ; zones : 2 si elle ne vaut que sur une page où le volet tient à côté de l'écran, 1 si elle ne vaut que
 *  sur une page plus étroite. @typedef {{cible: string, geste: string, apresPreuves?: number, zones?: 1 | 2}} Aide */
/** Un geste du tutoriel : ses textes, ses images, les aides du départ à l'arrivée, ses preuves dans l'ordre ; apres :
 *  le geste qui doit être réussi avant lui ; aVoir : ce que la bulle ne doit pas cacher.
 *  @typedef {{id: string, jour: string, apres?: string, aVoir?: string, titre: string, consigne: string, decouverte: string, tuile: string,
 *    icone: string, pas: Aide[], reussite: Preuve[]}} Geste */
/** Ce qu'on voit de la page : l'élément touché répond-il à ce sélecteur, et combien d'éléments y répondent.
 *  @typedef {{touche: (selecteur: string) => boolean, compte: (selecteur: string) => number}} Regard */
/** Où en est le visiteur : les gestes réussis, et pour chaque geste commencé, le rang de la preuve attendue et le nombre
 *  d'éléments déjà là. @typedef {{faits: Set<string>, rangs: Map<string, number>, dejaLa: Map<string, number>}} Avancement */

/** Les sortes de preuves que ce moteur sait lire. */
const SORTES = ["toucher", "voir", "apparait"];

/** Les gestes dont toutes les preuves sont lisibles. @param {Geste[]} gestes @returns {Geste[]} */
const gestesConnus = gestes =>
  gestes.filter(
    geste =>
      geste.reussite?.length && geste.reussite.every(preuve => Object.keys(preuve).every(cle => SORTES.includes(cle)))
  );

/** Un avancement neuf : rien n'est fait. @returns {Avancement} */
const nouvelAvancement = () => ({ faits: new Set(), rangs: new Map(), dejaLa: new Map() });

/** Vrai si cette preuve est là. @param {Preuve} preuve @param {Regard} regard @param {number} dejaLa */
function estProuvee({ toucher, voir, apparait }, regard, dejaLa) {
  if (toucher) return regard.touche(toucher);
  if (voir) return regard.compte(voir) > 0;
  return !!apparait && regard.compte(apparait) > dejaLa;
}

/** Vrai si toutes les preuves d'un geste sont passées ; sinon, retient où il en est.
 *  @param {Geste} geste @param {Avancement} avancement @param {Regard} regard */
function estReussi(geste, avancement, regard) {
  const { reussite, id } = geste;
  let rang = avancement.rangs.get(id) ?? 0,
    dernierRegard = regard;
  while (rang < reussite.length && estProuvee(reussite[rang], dernierRegard, avancement.dejaLa.get(id) ?? 0)) {
    /* un clic ne prouve qu'une chose : la preuve suivante attend un autre clic */
    if (reussite[rang].toucher) dernierRegard = { ...regard, touche: () => false };
    rang++;
    const { apparait } = reussite[rang] ?? {};
    if (apparait) avancement.dejaLa.set(id, regard.compte(apparait));
  }
  avancement.rangs.set(id, rang);
  return rang === reussite.length;
}

/** Les gestes que ce regard vient de réussir ; ils sont aussitôt comptés comme faits.
 *  @param {Geste[]} gestes @param {Avancement} avancement @param {Regard} regard @returns {Geste[]} */
function gestesReussis(gestes, avancement, regard) {
  const { faits } = avancement,
    ouverts = gestes.filter(({ id, apres }) => !faits.has(id) && (!apres || faits.has(apres))),
    reussis = ouverts.filter(geste => estReussi(geste, avancement, regard));
  for (const { id } of reussis) faits.add(id);
  return reussis;
}

/** Le prochain geste à faire après celui-ci, en reprenant au début de la semaine s'il le faut ; rien si tout est fait.
 *  @param {Geste[]} gestes @param {Set<string>} faits @param {string} id @returns {Geste | undefined} */
function gesteSuivant(gestes, faits, id) {
  const ici = gestes.findIndex(geste => geste.id === id);
  return [...gestes.slice(ici + 1), ...gestes.slice(0, ici + 1)].find(geste => !faits.has(geste.id));
}

export { gestesConnus, nouvelAvancement, gestesReussis, gesteSuivant };
