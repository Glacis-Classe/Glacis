/* =====================================================================
   LES SONS — script de l'appli
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Ce que fait l'appli : pour chaque son du CP (dans l'ordre de la progression de la classe), une séance en activités
   courtes à projeter : découvrir le son, l'entendre (phonologie), le lire (fusion, syllabes, mots) et l'écrire.
   Chaque question montre sa réponse avec « Voir » (tout d'un coup) ou par un clic sur l'image ou la case.
   Données : reglages.json (son affiché, surlignage) et seances.json (séances faites et en cours, comme dans Vocabulaire),
   par le pont de Glacis ; ouverte seule, l'appli les garde dans le navigateur.
   Modes (déclarés au canevas commun, posés dans la barre de menus de Glacis) : Découvrir, Écouter, Lire, Écrire.
   Pourquoi ainsi : tout ce que les élèves lisent a été contrôlé décodable à la construction (construire.py) ; le
   script ne fait qu'afficher des morceaux déjà colorés. Aucune voix de synthèse : l'adulte lit.
   ===================================================================== */
// les petits outils communs des applis (voir l'en-tête de _canevas/canevas.js)
const { chercher, html, poser } = Canevas;
const DONNEES = DONNEES_SONS; // écrites par construire.py, dans le script qui précède
// les adresses des images sont écrites en lignes courtes dans la page : on les recolle
const IMAGES = Object.fromEntries(
  Object.entries(IMAGES_SONS).map(([nom, adresse]) => [nom, adresse.replace(/\s+/g, "")])
);
const ETAPES = DONNEES.etapes;
const CLE_REGLAGES = "applis-classe.les-sons";
const CLE_SEANCES = "applis-classe.les-sons.seances";

/* ---------- les activités d'une séance, dans l'ordre où on les fait ---------- */
const MODES = [
  { id: "decouvrir", nom: "Découvrir", icone: "lettre" },
  { id: "ecouter", nom: "Écouter", icone: "son" },
  { id: "lire", nom: "Lire", icone: "abc" },
  { id: "ecrire", nom: "Écrire", icone: "ardoise" },
];
const ACTIVITES = {
  son: { mode: "decouvrir", nom: "Le son", reponse: false },
  phrase: { mode: "decouvrir", nom: "Je répète", reponse: false },
  regle: { mode: "decouvrir", nom: "Je retiens", reponse: false },
  lettres: { mode: "decouvrir", nom: "La lettre", reponse: true },
  ecoute: { mode: "ecouter", nom: "J'entends ?", reponse: true },
  ou: { mode: "ecouter", nom: "Où ?", reponse: true },
  tri: { mode: "ecouter", nom: "Quel son ?", reponse: true },
  paires: { mode: "ecouter", nom: "Pareil ?", reponse: true },
  fusion: { mode: "lire", nom: "Je fusionne", reponse: true },
  syl: { mode: "lire", nom: "Syllabes", reponse: false, pasAPas: true },
  mots: { mode: "lire", nom: "Mots", reponse: false, pasAPas: true },
  code: { mode: "ecrire", nom: "J'écris", reponse: true },
};
const ORDRE = Object.keys(ACTIVITES);
const etape = id => ETAPES.find(candidate => candidate.id === id) || ETAPES[0];
const deroule = son => ORDRE.filter(activite => activite === "son" || son[activite]);

/* ---------- état de l'appli ---------- */
const etat = {
  id: ETAPES[0].id,
  rang: 0,
  vue: "activite",
  periode: 1,
  surligner: true,
  pasAPas: false,
  curseur: 0,
  seances: { faites: {}, encours: {} },
};
const son = () => etape(etat.id);
const activite = () => deroule(son())[etat.rang];
/** La date d'ici (« 2026-11-05 »), et non celle de Londres, en retard d'un jour entre minuit et 1 h, ou 2 h en été. */
const aujourdhui = () => {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(nombre => String(nombre).padStart(2, "0"))
    .join("-");
};
const dateCourte = iso =>
  new Date(iso + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }).replace(".", "");

/* ---------- données : par le pont dans Glacis, sinon dans le navigateur ---------- */
const Donnees = {
  pont: false,
  async demarrer() {
    this.pont = !!(window.MaClasse && (await MaClasse.pret.catch(() => false)));
  },
  // lit un fichier de données (réglages ou séances) ; rend `defaut` s'il n'existe pas encore
  async lire(fichier, cle, defaut) {
    if (this.pont) return (await MaClasse.lireJSON(fichier, defaut).catch(() => defaut)) || defaut;
    try {
      return JSON.parse(localStorage.getItem(cle) || "null") || defaut;
    } catch (e) {
      return defaut;
    }
  },
  // écrit un fichier de données ; dans un cadre protégé sans pont, il n'y a rien à garder
  ecrire(fichier, cle, valeur) {
    if (this.pont) return MaClasse.ecrireJSON(fichier, valeur).catch(e => console.warn(fichier, e));
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {
      /* cadre protégé : rien à garder */
    }
  },
};
const sauverReglages = () => Donnees.ecrire("reglages.json", CLE_REGLAGES, { id: etat.id, surligner: etat.surligner });
const sauverSeances = () => Donnees.ecrire("seances.json", CLE_SEANCES, etat.seances);

/* ---------- séances faites et en cours (comme Vocabulaire : on reprend là où on s'était arrêté) ---------- */
// note où en est la séance du son affiché : finie à la dernière activité, en cours entre les deux
function noterProgression() {
  const liste = deroule(son());
  const { faites, encours } = etat.seances;
  if (etat.rang >= liste.length - 1) {
    faites[etat.id] = faites[etat.id] || aujourdhui();
    delete encours[etat.id];
  } else if (etat.rang > 0) {
    encours[etat.id] = { rang: etat.rang, total: liste.length, date: aujourdhui() };
  }
  sauverSeances();
}
const prochainSon = () => ETAPES.find(candidate => !etat.seances.faites[candidate.id]);

/* ---------- morceaux colorés : [texte, « h » graphème étudié | « m » muet | « n »] ---------- */
/** La classe CSS d'un morceau de mot : lettre muette, graphème étudié (surligné si l'option est active) ou aucune. */
const classeDuMorceau = style => {
  if (style === "m") return "lettreMuette";
  return style === "h" && etat.surligner ? "grapheme" : "";
};
/** Le nombre de colonnes pour afficher des mots : 2 jusqu'à 6 mots, 3 jusqu'à 12, 4 au-delà. */
const colonnesDeMots = nombre => {
  if (nombre <= 6) return 2;
  return nombre <= 12 ? 3 : 4;
};
/** Un mot découpé en morceaux : les lettres muettes (et les graphèmes surlignés si l'option est active) sont mises en forme. */
const riche = morceaux =>
  morceaux.map(([texte, style]) => {
    const classe = classeDuMorceau(style);
    return classe ? html`<span class="${classe}">${texte}</span>` : texte;
  });
// Balise d'une illustration. Le navigateur la fabrique à partir des données intégrées (IMAGES) : la page ne contient
// ainsi aucune adresse d'image écrite en dur, ce que Glacis exige d'une appli d'un seul tenant.
const image = nom => {
  const balise = document.createElement("img");
  balise.src = IMAGES[nom];
  balise.alt = "";
  balise.draggable = false;
  const baliseHtml = balise.outerHTML; // l'image et son adresse viennent des données intégrées, jamais d'un texte saisi
  return html.brut(baliseHtml);
};
const numero = rang => html`<span class="numeroCarte">${rang + 1}</span>`;
// la pastille « juste » (coche) ou « faux » (croix) d'une réponse
const marque = juste =>
  html`<span class="marque ${juste ? "oui" : "non"}"><svg viewBox="0 0 24 24">${juste ? html`<path d="M6 12.5l4 4 8-9"/>` : html`<path d="M7 7l10 10M17 7L7 17"/>`}</svg></span>`;
const OREILLE =
  '<svg class="oreille" viewBox="0 0 24 24"><path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3.5 6.5S11 20 9 19"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1.2-1 1.6-1.4 2.4"/></svg>';
const MAISON =
  '<svg class="boutonMaison" viewBox="0 0 24 24"><path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.2 9.6V19a1 1 0 0 0 1 1h3.3v-5h3v5h3.3a1 1 0 0 0 1-1V9.6"/></svg>';
const ARDOISE =
  '<svg class="ardoise" viewBox="0 0 48 34"><rect x="2" y="2" width="44" height="30" rx="4"/><path d="M12 20c4-8 7 4 11-3s6 2 13-2"/></svg>';

/* ---------- grilles de cartes : 1 rangée jusqu'à 4, puis 2 rangées ---------- */
function grille(cartes, classe = "") {
  const n = cartes.length,
    colonnes = n <= 4 ? n : Math.ceil(n / 2),
    rangees = n <= 4 ? 1 : 2;
  return html`<div class="grille ${classe}" style="--colonnes:${colonnes};--rangees:${rangees}">${cartes}</div>`;
}
