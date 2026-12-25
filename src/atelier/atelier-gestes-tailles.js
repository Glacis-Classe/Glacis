/* Atelier, tailles et formes des éléments : la taille de chaque sorte d'élément, qui découle de son contenu, et la forme
   qu'il prend à la pose (lignes Seyès, tableau de nombres, quadrillage, image).
   Couche : fonctions (atelier/). Emploie atelier.js (mesures), texte-riche.js et coeur/page.js.
   Données : rien ne s'enregistre ici : des fonctions qui lisent un élément et rendent sa taille ou sa forme.
   Accroches : aucune ; atelier-gestes.js consulte ces deux tables à chaque pose et à chaque redimensionnement.
   Pourquoi ainsi : une table par sorte de question (taille, forme), indexée par le type de l'élément, pour qu'ajouter un
     type d'élément ne demande pas de toucher aux gestes. */

import { Atelier } from "./atelier.js";

/** Une fonction par sorte d'élément, qui reçoit un élément de cette sorte et change sa taille ou sa forme.
 *  @typedef {Array<[SorteDElement, (e: never) => unknown]>} TaillesParSorte */

/* ---------- la taille de chaque sorte d'élément, qui découle de son contenu ---------- */

/* une opération : des cases carrées ; une largeur changée à la main change la taille des cases */
function tailleOperation(/** @type {ElementDeSorte<"operation">} */ e) {
  const pose = Atelier.poseOp(e);
  e.tailleCase = Atelier.bornes(+e.tailleCase || 6, 4, 12);
  if (e.colonnes && Math.abs(e.w - e.tailleCase * e.colonnes) > 0.4)
    e.tailleCase = Atelier.bornes(Math.round((e.w / e.colonnes) * 2) / 2, 4, 12);
  e.colonnes = pose.colonnes;
  e.w = e.tailleCase * pose.colonnes;
  e.h = Math.round(Atelier.hOp(pose, e.tailleCase) * 100) / 100;
}

/* une réponse : des lignes l'une sous l'autre, ou une rangée de cases après l'étiquette */
function tailleReponse(/** @type {ElementDeSorte<"reponse">} */ e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 20);
  e.nbc = Atelier.bornes(Math.round(+e.nbc || 1), 1, 12);
  e.esp = +e.esp || 10;
  if (e.forme === "cases") {
    e.h = e.esp;
    e.w = Atelier.largeurEtiquette(e) + e.nbc * (e.esp + 2);
  } else e.h = e.n * e.esp;
}

/* du matériel de numération : la place des plaques, barres, cubes ou jetons */
function tailleMateriel(/** @type {ElementDeSorte<"materiel">} */ e) {
  e.cote = Atelier.bornes(+e.cote || 3, 2, 12);
  e.n = Atelier.bornes(Math.round(+e.n || 0), 0, 100);
  e.centaines = Atelier.bornes(Math.round(+e.centaines || 0), 0, 9);
  e.dizaines = Atelier.bornes(Math.round(+e.dizaines || 0), 0, 19);
  e.unites = Atelier.bornes(Math.round(+e.unites || 0), 0, 19);
  const geometrie = Atelier.geoMat(e);
  e.w = Math.round(geometrie.w * 100) / 100;
  e.h = Math.round(geometrie.h * 100) / 100;
}

/* une horloge : ronde, avec la place de l'heure écrite en chiffres dessous */
function tailleHorloge(/** @type {ElementDeSorte<"horloge">} */ e) {
  e.w = Atelier.bornes(e.w, 20, 120);
  e.h = e.w + (e.numerique && e.numerique !== "aucun" ? 11 : 0);
}

/* une fraction : n parts dont k sont colorées ; le disque est carré, la droite a une hauteur fixe */
function tailleFraction(/** @type {ElementDeSorte<"fraction">} */ e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 20);
  e.partsColoriees = Atelier.bornes(Math.round(+e.partsColoriees || 0), 0, e.n);
  e.unites = Atelier.bornes(Math.round(+e.unites || 1), 1, 10);
  if (e.modele === "disque") e.h = e.w;
  else if (e.modele === "droite") e.h = 16;
  else e.h = Math.max(5, e.h);
}

/* un dessin : la hauteur ajoute la place du mot écrit sous le dessin */
function tailleDessin(/** @type {ElementDeSorte<"dessin">} */ e) {
  e.w = Atelier.bornes(+e.w || 24, 8, 140);
  e.taille = Atelier.bornes(+e.taille || 14, 8, 40);
  e.h = Math.round((e.w + (e.mot ? e.taille * 0.3528 * 1.45 : 0)) * 100) / 100;
}

/* des mots à relier : un pas (e.pas mm) par mot de la colonne la plus longue */
function tailleRelier(/** @type {ElementDeSorte<"relier">} */ e) {
  const nombreLignes = Math.max(Atelier.liste(e.gauche).length, Atelier.liste(e.droite).length, 1);
  e.pas = Atelier.bornes(+e.pas || 14, 7, 40);
  e.taille = Atelier.bornes(+e.taille || 15, 8, 40);
  e.h = nombreLignes * e.pas;
  e.w = Math.max(40, e.w);
}

/* des étiquettes : la hauteur découle de leur rangement */
function tailleEtiquettes(/** @type {ElementDeSorte<"etiquettes">} */ e) {
  e.taille = Atelier.bornes(+e.taille || 16, 8, 48);
  e.w = Math.max(20, e.w);
  e.h = Math.round(Atelier.placerEtiq(e).h * 100) / 100;
}

/* la hauteur d'une frise suit la police : en dates, l'axe puis deux rangées d'évènements (trois dès cinq) ;
   en cases, la rangée de cases et les bornes */
function hauteurDeFrise(/** @type {ElementDeSorte<"frise">} */ e) {
  const taillePolice = e.taille * 0.3528;
  if (e.modele !== "dates") {
    const bornes = Atelier.liste(e.bornes).length ? 2.6 + taillePolice * 0.85 * 1.2 : 0;
    return 1.5 + Math.max(8, taillePolice * 2.4) + 1.5 + bornes;
  }
  const nombreEvenements = Atelier.evenements(e.evenements).length;
  if (!nombreEvenements) return taillePolice * 1.4 + 6;
  return taillePolice * 1.4 + 3 + 6 + (nombreEvenements > 4 ? 3 : 2) * (taillePolice * 1.6 + 3);
}

/* une frise : au moins 40 mm de large */
function tailleFrise(/** @type {ElementDeSorte<"frise">} */ e) {
  e.taille = Atelier.bornes(+e.taille || 12, 8, 28);
  e.w = Math.max(40, e.w);
  e.h = Math.round(hauteurDeFrise(e) * 100) / 100;
}

/* un graphique garde au moins 40 mm de large et 30 mm de haut */
function tailleGraphique(/** @type {ElementDeSorte<"graphique">} */ e) {
  e.taille = Atelier.bornes(+e.taille || 11, 8, 24);
  e.w = Math.max(40, e.w);
  e.h = Math.max(30, e.h);
}

/* des sons : de 1 à 8 cases carrées, espacées d'un quart de case ; la largeur découle de la hauteur */
function tailleSons(/** @type {ElementDeSorte<"sons">} */ e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 8);
  e.caseColoriee = Atelier.bornes(Math.round(+e.caseColoriee || 0), 0, e.n);
  e.h = Atelier.bornes(+e.h || 9, 5, 24);
  e.w = Math.round((e.n * e.h + (e.n - 1) * e.h * 0.25) * 100) / 100;
}

/* un tableau : au moins 5 mm par ligne et 8 mm par colonne */
function tailleTableau(/** @type {ElementDeSorte<"tableau">} */ e) {
  e.lignes = Atelier.bornes(Math.round(+e.lignes || 1), 1, 20);
  e.colonnes = Atelier.bornes(Math.round(+e.colonnes || 1), 1, 10);
  e.taille = Atelier.bornes(+e.taille || 12, 8, 28);
  e.h = Math.max(5 * e.lignes, e.h);
  e.w = Math.max(8 * e.colonnes, e.w);
}

/** La fonction qui calcule la taille de chaque sorte d'élément d'après son contenu (les autres gardent celle qu'on leur
 *  donne). */
const TAILLE_SELON_LE_TYPE = new Map(
  /** @type {TaillesParSorte} */ ([
    ["operation", tailleOperation],
    ["reponse", tailleReponse],
    ["barres", (/** @type {ElementDeSorte<"barres">} */ e) => (e.h = e.modele === "comparaison" ? 24 : 17)],
    ["materiel", tailleMateriel],
    ["horloge", tailleHorloge],
    [
      "monnaie",
      (/** @type {ElementDeSorte<"monnaie">} */ e) => {
        e.w = Math.max(30, e.w);
        e.h = Math.round(Atelier.placerMonnaie(e).h * 100) / 100;
      },
    ],
    ["fraction", tailleFraction],
    ["dessin", tailleDessin],
    ["relier", tailleRelier],
    ["etiquettes", tailleEtiquettes],
    ["frise", tailleFrise],
    ["graphique", tailleGraphique],
    ["sons", tailleSons],
    ["tableau", tailleTableau],
  ])
);

/* des lignes Seyès : des carreaux entiers (un carreau = 4 interlignes) */
function formeSeyes(/** @type {ElementDeSorte<"seyes">} */ e) {
  const marge = 4 * e.pas;
  e.h = Math.max(marge, Math.round(e.h / marge) * marge);
  e.w = Math.max(marge, Math.round(e.w / marge) * marge);
}

/* un tableau des nombres : des cases carrées, de 1 à 10 lignes de dix */
function formeTableauDesNombres(/** @type {ElementDeSorte<"tabnombres">} */ e) {
  e.lignes = Math.max(1, Math.min(10, +e.lignes || 1));
  e.w = Math.max(40, e.w);
  e.h = (e.w / 10) * e.lignes;
}

/* un quadrillage : des carreaux entiers */
function formeQuadrillage(/** @type {ElementDeSorte<"quadrillage">} */ e) {
  e.w = Math.max(e.pas, Math.round(e.w / e.pas) * e.pas);
  e.h = Math.max(e.pas, Math.round(e.h / e.pas) * e.pas);
}

/* une image aux proportions gardées : la hauteur suit la largeur */
function formeImage(/** @type {ElementDeSorte<"image">} */ e) {
  if (e.prop && e.ratio) e.h = Math.max(2, Math.round((e.w / e.ratio) * 10) / 10);
}

/** La fonction qui règle la forme de chaque sorte d'élément une fois sa taille calculée : carreaux entiers,
 *  cases carrées, proportions. */
const FORME_SELON_LE_TYPE = new Map(
  /** @type {TaillesParSorte} */ ([
    ["seyes", formeSeyes],
    ["tabnombres", formeTableauDesNombres],
    [
      "numeration",
      (/** @type {ElementDeSorte<"numeration">} */ e) => (e.lignes = Math.max(1, Math.min(8, +e.lignes || 1))),
    ],
    ["quadrillage", formeQuadrillage],
    ["icone", (/** @type {ElementDeSorte<"icone">} */ e) => (e.h = e.w = Math.max(4, Math.min(40, e.w)))],
    ["droite", (/** @type {ElementDeSorte<"droite">} */ e) => (e.h = 16)],
    ["image", formeImage],
  ])
);

export { TAILLE_SELON_LE_TYPE, FORME_SELON_LE_TYPE };
