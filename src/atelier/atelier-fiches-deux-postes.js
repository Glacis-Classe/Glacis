/* Atelier, une fiche changée sur deux postes : ouverte ici, enregistrée là-bas entre-temps. « Enregistrer » compare la fiche
   ouverte, celle d'ici et celle du dossier, et dit quoi garder :
   · changée d'un seul côté : ce changement, d'où qu'il vienne ;
   · complétée des deux côtés de deux façons : les deux versions ;
   · nom et rangement : celui d'ici s'il a été changé ici, sinon celui du dossier.
   Couche : fonctions pures (atelier/) ; employé par atelier-fiches.js. Ne connaît ni la page ni le dossier.
   Données : aucune ; reçoit des empreintes de fiche (Atelier.signature).
   Accroches : aucune.
   Pourquoi ainsi : la fiche ouverte n'a pas besoin d'être gardée en double. Son empreinte à l'ouverture est déjà rangée avec le
     brouillon (elle dit si la fiche est « modifiée ») : elle survit à la fermeture de Glacis, et les brouillons d'avant ce
     module l'ont aussi. Une empreinte illisible ne ressemble à rien : dans le doute, les deux versions sont gardées. */

/** Une fiche lue dans son empreinte : ce qu'elle contient (format, pages, note), son nom et son rangement.
 *  @typedef {{contenu: string, nom?: string, niveau?: string, domaine?: string, sous?: string}} FicheComparee */
/** Ce qu'il faut garder : le contenu « d'ici », celui « de là-bas » ou « les deux » ; le nom et le rangement de la fiche.
 *  @typedef {{contenu: "ici" | "laBas" | "lesDeux", rangement: Omit<FicheComparee, "contenu">}} FicheReunie */

/** Le repère d'un brouillon, tel que l'Atelier l'écrit aujourd'hui : avant la 6.2, il nommait la consigne que suit une icône,
 *  par un identifiant que la relecture remplace. @param {string} empreinte @returns {string} */
const repereRelu = empreinte => empreinte.replace(/"attache":"[^"]*"/g, '"attache":true');

/** Les identifiants ne comptent pas : celui d'un élément change quand la fiche est relue (Atelier.elementPropre).
 *  @param {string} empreinte @returns {FicheComparee} */
function lireLEmpreinte(empreinte) {
  try {
    const { nom, niveau, domaine, sous, ...contenu } = JSON.parse(empreinte, (cle, valeur) =>
      cle === "id" ? undefined : valeur
    );
    return { contenu: JSON.stringify(contenu), nom, niveau, domaine, sous };
  } catch {
    return { contenu: "" };
  }
}

/** Quel contenu garder. @param {string} ouverte @param {string} ici @param {string} laBas */
function contenuAGarder(ouverte, ici, laBas) {
  if (laBas === ouverte || laBas === ici) return "ici";
  return ici === ouverte ? "laBas" : "lesDeux";
}

/** Réunit la fiche d'ici et celle de l'autre poste, à partir de la fiche telle qu'elle a été ouverte (trois empreintes).
 *  @param {string} empreinteOuverte @param {string} empreinteDIci @param {string} empreinteDeLaBas @returns {FicheReunie} */
function reunirLaFiche(empreinteOuverte, empreinteDIci, empreinteDeLaBas) {
  const ouverte = lireLEmpreinte(empreinteOuverte),
    ici = lireLEmpreinte(empreinteDIci),
    laBas = lireLEmpreinte(empreinteDeLaBas),
    // une partie (« nombres ») n'a de sens que dans son domaine : les deux vont ensemble
    range = ici.domaine !== ouverte.domaine || ici.sous !== ouverte.sous ? ici : laBas;
  return {
    contenu: contenuAGarder(ouverte.contenu, ici.contenu, laBas.contenu),
    rangement: {
      nom: ici.nom === ouverte.nom ? laBas.nom : ici.nom,
      niveau: ici.niveau === ouverte.niveau ? laBas.niveau : ici.niveau,
      domaine: range.domaine,
      sous: range.sous,
    },
  };
}

/** Deux empreintes disent-elles la même fiche (contenu, nom et rangement) ? @param {string} premiere @param {string} seconde */
const memeFiche = (premiere, seconde) =>
  JSON.stringify(lireLEmpreinte(premiere)) === JSON.stringify(lireLEmpreinte(seconde));

export { repereRelu, reunirLaFiche, memeFiche };
