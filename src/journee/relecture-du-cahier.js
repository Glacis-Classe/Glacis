/* Relire un cahier journal Word : quels fichiers du dossier sont à lire, ce que chacun apporte aux jours préparés, ce qu'il faut
   en retenir pour la prochaine fois et ce qu'il faut en dire.
   Couche : fonctions (journee/), sans écran ni écriture. Emploie la lecture du fichier (lecture-cahier-journal.js), la reprise
     d'un jour (reprise-du-cahier.js), la comparaison (ecart-du-cahier.js) et le socle (empreinte.js, travail-remplacant.js) ;
     employé par le cahier journal (cahier-journal.js, qui enregistre) et l'écriture du fichier Word (cahier-journal-word.js).
   Données : aucune en propre ; lit les fichiers .docx du sous-dossier « cahier-journal » et la dernière lecture de chacun
     (Store « cj », lectures) ; rend celle à enregistrer.
   Accroches : aucune.
   Pourquoi ainsi : lire un fichier prend du temps, pendant lequel l'enseignant continue ; ce qu'il apporte se calcule donc
     ensuite, d'un trait, sur ce que Glacis sait à ce moment-là. */
import { ModeRemplacant } from "../coeur/edition.js";
import { Empreinte } from "../coeur/empreinte.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { ditParLeWord, empreinteDe, etaitRemplie, ligneRetenue, riensDeNeuf } from "./ecart-du-cahier.js";
import { lireLesJours, semaineTypeDuJour } from "./lecture-cahier-journal.js";
import { remarque } from "./remarques-de-lecture.js";
import { reprendreLeJour, SOURCE_CAHIER, travailleDansGlacis } from "./reprise-du-cahier.js";

/** @typedef {import("./ecart-du-cahier.js").LigneRetenue} LigneRetenue */
/** @typedef {import("./ecart-du-cahier.js").CeQuiEstDit} CeQuiEstDit */
/** @typedef {import("./lecture-cahier-journal.js").LectureEnCours} LectureEnCours */
/** @typedef {import("./lecture-cahier-journal.js").CreneauLu} CreneauLu */
/** @typedef {import("./remarques-de-lecture.js").Remarque} Remarque */
/** @typedef {import("./edt-modele.js").LectureDUnCahier} LectureDUnCahier */
/** Un cahier lu : son nom, sa date, l'empreinte de ses octets et ce qui y est écrit.
 *  @typedef {{nom: string, modif: number, contenu: string, lecture: LectureEnCours}} CahierLu */
/** Un jour à enregistrer : le plan de tous les niveaux, et d'où il vient.
 *  @typedef {{plan: import("./edt-modele.js").CreneauDuPlan[], complet: true, source: string}} JourAEnregistrer */
/** Ce qu'un cahier apporte : les jours à enregistrer, la lecture à retenir, ce qu'il faut dire.
 *  @typedef {{jours: Record<string, JourAEnregistrer>, lecture: LectureDUnCahier, remarques: Remarque[]}} CahierRepris */

/** Un cahier journal à lire dans le dossier : un .docx, ni fichier temporaire de Word (« ~$ ») ni fichier caché.
 *  @param {string} nom @param {EntreeDeLaClasse} entree @returns {entree is FichierDeLaClasse} */
function estUnCahierJournal(nom, entree) {
  return entree.kind === "file" && /\.docx$/i.test(nom) && !nom.startsWith("~$") && !nom.startsWith(".");
}
/** Le nom et la date d'un fichier, pour ne pas le rouvrir. @param {File} fichier */
const nomEtDate = ({ name, lastModified }) => `${name} ${lastModified}`;
/** Les cahiers du dossier à lire : nouveaux, d'une autre date que celle qui est notée (même plus ancienne : la copie faite à la
 *  maison garde la sienne), ou lus par une version de Glacis qui ne retenait pas ce qu'ils disent.
 *  Du plus ancien au plus récent : deux cahiers de la même semaine peuvent y être, et c'est le dernier enregistré qui doit
 *  rester. À la même seconde, « semaine (2).docx » passe après « semaine.docx ».
 *  @param {DossierDeLaClasse} dossier @param {Set<string>} dejaOuverts ceux qui n'ont rien donné de neuf (nomEtDate)
 *  @returns {Promise<File[]>} */
async function cahiersARelire(dossier, dejaOuverts) {
  const { imports = {}, lectures = {} } = Store.get("cj"),
    /** @type {File[]} */
    aLire = [];
  for await (const [nom, poignee] of dossier.entries()) {
    if (!estUnCahierJournal(nom, poignee)) continue;
    const fichier = await poignee.getFile().catch((/** @type {Error} */ erreur) => {
      JournalErreurs.rattrapee(erreur, "cahier journal : un cahier déposé ne s'ouvre pas"); // les autres sont lus
      return null;
    });
    if (!fichier || dejaOuverts.has(nomEtDate(fichier))) continue;
    if (!lectures[nom] || imports[nom] !== fichier.lastModified) aLire.push(fichier);
  }
  return aLire.sort(
    (premier, second) => premier.lastModified - second.lastModified || premier.name.length - second.name.length
  );
}

/** Ouvre un cahier et lit ce qui y est écrit. @param {Blob} fichier @param {string} nom il peut dire la semaine
 *  @param {number} [modif] sa date @returns {Promise<CahierLu>} */
async function ouvrirLeCahier(fichier, nom, modif = 0) {
  const octets = await fichier.arrayBuffer();
  return { nom, modif, contenu: await Empreinte.sha256(octets), lecture: await lireLesJours(octets, nom) };
}

/** Un jour vient-il d'un cahier du dossier enregistré après celui-ci ? Un cahier resté illisible un moment (tenu par un autre
 *  logiciel, pas encore téléchargé) ne remplace pas ce qu'un plus récent a dit. @param {string} jour @param {CahierLu} cahier */
function vientDUnCahierPlusRecent(jour, cahier) {
  const { jours, imports } = Store.get("cj"),
    source = jours?.[jour]?.source || "";
  if (!source.startsWith(SOURCE_CAHIER)) return false;
  const nom = source.slice(SOURCE_CAHIER.length).replace(/ \(modifié dans Glacis\)$/, "");
  return nom !== cahier.nom && imports?.[nom] > cahier.modif;
}

/** Vrai si ces lignes lues continuent un cahier que Glacis a écrit : elles en redisent, pour plus de la moitié, ce qui n'était pas
 *  dans l'emploi du temps. Des lignes vides et des pauses se ressemblent dans tous les cahiers d'une classe.
 *  @param {LigneRetenue[]} retenues ce que disait ce cahier @param {CeQuiEstDit[]} dits @param {string} jour */
function enEstUneCopie(retenues, dits, jour) {
  const prevues = semaineTypeDuJour(jour).map(({ id }) => id),
    remplies = retenues.filter(
      retenue =>
        !prevues.includes(retenue.id) || ["contenu", "materiel", "diff"].some(colonne => etaitRemplie(colonne, retenue))
    ),
    redites = remplies.filter(retenue => dits.some(dit => riensDeNeuf(dit, retenue)));
  return !remplies.length || redites.length * 2 > remplies.length;
}
/** Ce que ce cahier disait d'un jour à sa dernière lecture. Un cahier jamais lu (copié sous un autre nom, refait) se compare à
 *  celui qui lui ressemble le plus ce jour-là ; à égalité, au dernier lu. Un jour préparé dans Glacis, il ne continue ni un
 *  cahier enregistré après lui, ni celui que Glacis a écrit s'il n'en est pas une copie : ce qui lui manque n'a pas été retiré.
 *  @param {CahierLu} cahier @param {string} jour « AAAA-MM-JJ » @param {CreneauLu[]} lues
 *  @returns {LigneRetenue[]|undefined} rien s'il ne continue aucun cahier */
function derniereLectureDuJour({ nom, modif }, jour, lues) {
  const { lectures = {}, imports = {} } = Store.get("cj");
  if (lectures[nom]?.jours[jour]) return lectures[nom].jours[jour].map(ligneRetenue);
  const dits = lues.map(lue => ditParLeWord(lue, null)),
    prepare = travailleDansGlacis(jour),
    candidates = Object.entries(lectures).flatMap(([autre, { jours, ecritParGlacis }]) => {
      if (!jours[jour]) return [];
      const retenues = jours[jour].map(ligneRetenue),
        date = imports[autre] ?? 0,
        sansRapport = date > modif || (ecritParGlacis && !enEstUneCopie(retenues, dits, jour));
      if (prepare && sansRapport) return [];
      const pareilles = dits.filter(dit =>
        retenues.some((/** @type {LigneRetenue} */ retenue) => riensDeNeuf(dit, retenue))
      ).length;
      return [{ retenues, pareilles, date }];
    });
  candidates.sort((premier, second) => second.pareilles - premier.pareilles || second.date - premier.date);
  return candidates[0]?.retenues;
}
/** Vrai si un cahier peut redire ce que Glacis a écrit dans un cahier de la même semaine : il l'a déjà fait, ou il est nouveau.
 *  @param {CahierLu} cahier */
function vientPeutEtreDeGlacis({ nom, lecture }) {
  const { lectures = {} } = Store.get("cj"),
    duMemeJour = (/** @type {LectureDUnCahier} */ { jours }) => Object.keys(lecture.jours).some(jour => jours[jour]);
  if (lectures[nom]) return !!lectures[nom].ecritParGlacis;
  return Object.values(lectures).some(autre => autre.ecritParGlacis && duMemeJour(autre));
}

/** Ce qui fait reconnaître une ligne sur toute la largeur : « Bilan », pour « Bilan : à reprendre lundi », récrit chaque jour.
 *  @param {{texte: string}} ligne */
const debutDeLaLigne = ({ texte }) => texte.split(/\s:/)[0];
/** L'empreinte de ce que Glacis ne lit pas dans un cahier, et qui se dit une seule fois : le titre d'une colonne inconnue, une
 *  ligne sur toute la largeur. @param {LectureEnCours} lecture */
const empreintesIgnorees = ({ colonnesIgnorees, lignesLarges }) =>
  [...colonnesIgnorees, ...lignesLarges.map(debutDeLaLigne)].map(empreinteDe);

/** Ce qui n'a pas pu être lu dans le fichier. Un tableau sans heures, à côté d'un autre qui a donné les activités du jour, n'est
 *  pas un emploi du temps (une liste de matériel).
 *  @param {CahierLu} cahier @param {string[]} dejaDites ce qui a déjà été dit (empreintesIgnorees) @returns {Remarque[]} */
function remarquesDuFichier({ nom, lecture }, dejaDites) {
  const { jours, tableauxNonLus, lignesSansTitre, colonnesIgnorees, lignesLarges } = lecture,
    nouvelle = (/** @type {string} */ texte) => !dejaDites.includes(empreinteDe(texte)),
    tableaux = [...tableauxNonLus].filter(([jour, aDesHeures]) => aDesHeures || !jours[jour]?.length),
    vide = !tableaux.length && !lignesSansTitre.size && !Object.values(jours).some(lues => lues.length);
  return [
    ...(vide ? [remarque("aucuneJournee", "", `« ${nom} »`)] : []),
    ...tableaux.map(([jour]) => remarque("tableau", jour)),
    ...[...lignesSansTitre].map(jour => remarque("sansTitre", jour)),
    ...lignesLarges.filter(ligne => nouvelle(debutDeLaLigne(ligne))).map(({ jour }) => remarque("largeur", jour)),
    ...[...colonnesIgnorees]
      .filter(nouvelle)
      .map(titre => remarque("colonne", "", titre ? `« ${titre} »` : "sans titre")),
  ];
}

/** Un jour lu, tel qu'il s'enregistre : son plan, et une source qui dit s'il garde un travail fait dans Glacis.
 *  @param {string} jour @param {import("./edt-modele.js").CreneauDuPlan[]} plan @param {string} nom celui du cahier
 *  @param {boolean} toutSuivre @returns {JourAEnregistrer} */
function jourAEnregistrer(jour, plan, nom, toutSuivre) {
  const modifie = !toutSuivre && travailleDansGlacis(jour);
  return { plan, complet: true, source: SOURCE_CAHIER + nom + (modifie ? " (modifié dans Glacis)" : "") };
}

/** Vrai si l'enseignant, de retour, voit encore la journée du remplaçant à la place de la sienne. @param {string} jour */
const journeeDuRemplacantDevant = jour => !!TravailRemplacant.programme(jour) && !ModeRemplacant.actif();

/** Ce qu'un cahier apporte aux jours préparés, comparé à sa dernière lecture et à ce que Glacis a maintenant.
 *  @param {CahierLu} cahier @param {{toutSuivre?: boolean}} [options] toutSuivre : l'enseignant l'a choisi lui-même, il est
 *  suivi en entier @returns {CahierRepris} */
function reprendreLeCahier(cahier, { toutSuivre = false } = {}) {
  const { nom, contenu, lecture } = cahier,
    { jours: lignes, ignorees: dejaDites = [] } = Store.get("cj").lectures?.[nom] ?? { jours: {} },
    /** @type {CahierRepris} */
    repris = {
      jours: {},
      remarques: remarquesDuFichier(cahier, toutSuivre ? [] : dejaDites),
      lecture: { contenu, jours: { ...lignes } },
    };
  for (const [jour, lues] of Object.entries(lecture.jours)) {
    if (!lues.length) continue;
    const leJour = reprendreLeJour(jour, lues, {
      retenues: derniereLectureDuJour(cahier, jour, lues),
      toutSuivre,
      sansReprendre: !toutSuivre && vientDUnCahierPlusRecent(jour, cahier),
      incomplet: lecture.incomplets.has(jour),
    });
    repris.lecture.jours[jour] = leJour.lignes;
    repris.remarques.push(...leJour.remarques);
    if (leJour.differe) repris.remarques.push(remarque("ancien", jour, `« ${nom} »`));
    if (!leJour.plan) continue;
    repris.jours[jour] = jourAEnregistrer(jour, leJour.plan, nom, toutSuivre);
    if (journeeDuRemplacantDevant(jour)) repris.remarques.push(remarque("remplacant", jour));
  }
  const ignorees = [...new Set([...dejaDites, ...empreintesIgnorees(lecture)])];
  if (ignorees.length) repris.lecture.ignorees = ignorees;
  if (vientPeutEtreDeGlacis(cahier)) repris.lecture.ecritParGlacis = true;
  return repris;
}

/** Ce que dit un cahier, à retenir sans rien en reprendre : Glacis vient de l'écrire, ou l'a déjà suivi (sans avoir retenu d'où il
 *  venait : il est pris pour l'un des siens).
 *  @param {CahierLu} cahier @returns {LectureDUnCahier} */
function retenirLeCahier({ contenu, lecture }) {
  const jours = Object.entries(lecture.jours).filter(([, lues]) => lues.length),
    lignes = jours.map(([jour, lues]) => [jour, reprendreLeJour(jour, lues, { sansReprendre: true }).lignes]),
    ignorees = empreintesIgnorees(lecture);
  return { contenu, jours: Object.fromEntries(lignes), ...(ignorees.length && { ignorees }), ecritParGlacis: true };
}

export { nomEtDate, cahiersARelire, ouvrirLeCahier, reprendreLeCahier, retenirLeCahier };
