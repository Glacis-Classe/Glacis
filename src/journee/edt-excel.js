/* L'emploi du temps et Excel, à la demande (décision D1 du 10 novembre 2026 : Glacis est la seule référence, le fichier
   Excel n'est plus relu tout seul, il sert à importer et à exporter) : la lecture d'un classeur et l'import avec aperçu.
   · IMPORTER (choisirEtImporter, importer, apercu, appliquer) : un classeur au format du modèle (feuilles Semaine type,
     Variantes, Types d'activités) ou une GRILLE (jours en colonnes, plages horaires dans la première colonne : grille).
     L'aperçu montre les différences jour par jour (activités ajoutées, retirées, modifiées) ; rien ne change avant
     « Appliquer ». Chaque créneau reprend l'identifiant du même créneau de Glacis (rapprocher) et garde ce qui n'existe
     que dans Glacis (description, documents joints, rituel rattaché…). Une matière devinée d'après le nom est signalée,
     à confirmer d'un clic. L'import est un geste de Préparer : « Annuler » le défait.
   · EXPORTER : edt-excel-export.js, partie de EdtXlsx (declarerPartie).
   Couche : fonctions (journee/). Emploie le modèle (edt-modele.js : l'écriture passe par EdtDonnees, et son historique
     pour « Annuler »), les listes de créneaux, les niveaux de la classe et le socle (lireXlsx, cheminsXlsx :
     coeur/xlsx-lecture.js).
   Données : lit reglages/emploi-du-temps.xlsx (ou le fichier choisi) ; écrit l'emploi du temps par EdtDonnees.ecrireEdt.
   Accroches : aucune ; la section des Réglages (edt-reglages.js) et Préparer appellent EdtXlsx.
   Pourquoi ainsi : la lecture des feuilles, la grille et l'aperçu sont coupés en étapes ; l'objet est écrit en deux fichiers (lecture et import ici, export à part). */
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, heureTexte, majuscule, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { ICONES, svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { Dialogue } from "../coeur/dialogues.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { Code } from "../coeur/code-protection.js";
import { dateDuTexte } from "../calendrier/calendrier.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Creneaux } from "./glisser-creneaux.js";
import { devinerType, EdtDonnees, trierPlan, TYPES_BASE } from "./edt-modele.js";

/** Le nom du fichier Excel de l'emploi du temps, dans le sous-dossier « reglages » du dossier de la classe. */
const EDT_XLSX = "emploi-du-temps.xlsx";
/** Les noms de couleurs reconnus dans la feuille « Types d'activités » (nom → couleur). */
const EDT_COULEURS = {
  bleu: "#2f6fd6",
  "bleu ciel": "#1e9bd7",
  marine: "#1f4e8c",
  turquoise: "#0b8f8f",
  vert: "#2a8f51",
  "vert clair": "#6aa84f",
  orange: "#d9601f",
  rouge: "#d23b3b",
  rose: "#c7486c",
  prune: "#b83c86",
  violet: "#7048c2",
  ocre: "#b07a14",
  marron: "#7a4e2d",
  ardoise: "#56687b",
  gris: "#8a919b",
};
const TYPES_NOMS = {
  rituel: "rituel",
  francais: "francais",
  maths: "maths",
  mathematiques: "maths",
  eps: "eps",
  anglais: "anglais",
  musique: "musique",
  "education musicale": "musique",
  arts: "arts",
  "arts plastiques": "arts",
  "questionner le monde": "qlm",
  emc: "emc",
  pause: "pause",
};
/* ce que le fichier décrit d'un créneau ; le reste (description, documents joints, rituel rattaché…) n'existe que dans Glacis */
const EDT_CHAMPS_FICHIER = ["debut", "fin", "titre", "type", "icone", "detail", "niveau", "variantesParNiveau", "avec"];
/** Les jours de la semaine type, dans l'ordre des feuilles. */
const EDT_JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
/** L'emploi du temps et Excel : lire un classeur (analyser, grille), l'importer avec aperçu (choisirEtImporter, importer, apercu, appliquer), l'exporter (edt-excel-export.js : classeur, exporter, telecharger). */
const EdtXlsx = {
  /** Une partie de l'objet écrite dans un autre fichier (edt-excel-export.js : exporter) ajoute ses membres ; elle ne
   *  remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`EdtXlsx.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /** Lit une heure dans une cellule (nombre Excel ou texte). */
  heure(valeur) {
    if (typeof valeur === "number") {
      const minutes = Math.round((valeur % 1) * 1440);
      return minutes > 0 && minutes < 1440
        ? String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0")
        : null;
    }
    const morceaux = String(valeur ?? "")
      .trim()
      .match(/^(\d{1,2})\s*(?:[:hH.]\s*(\d{1,2})?)?\s*(?:min)?$/);
    if (!morceaux) return null;
    const h = +morceaux[1],
      minutes = +(morceaux[2] || 0);
    return h < 24 && minutes < 60 ? String(h).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") : null;
  },
  /** Lit une date dans une cellule. */
  date(valeur) {
    if (typeof valeur === "number" && valeur > 30000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(valeur) * 864e5);
      return date.toISOString().slice(0, 10);
    }
    const texte = String(valeur ?? "").trim();
    let trouve;
    if ((trouve = texte.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/))) {
      const y = trouve[3].length === 2 ? 2000 + +trouve[3] : +trouve[3];
      return `${y}-${String(trouve[2]).padStart(2, "0")}-${String(trouve[1]).padStart(2, "0")}`;
    }
    if ((trouve = texte.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${trouve[1]}-${trouve[2]}-${trouve[3]}`;
    return null;
  },
  /** Lit un nom de jour dans une cellule. */
  jour(valeur) {
    const texte = texteDeRecherche(valeur);
    if (!texte) return null;
    if (/^tous|^chaque/.test(texte)) return "tous";
    return (
      ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"].find(j => j.startsWith(texte.slice(0, 3))) || null
    );
  },
  /* repère les colonnes par leur titre (l'ordre des colonnes n'a pas d'importance) */
  tableau(lignes) {
    const ligneEntete = lignes.findIndex(
      ligne => ligne && ligne.filter(cellule => cellule !== "" && cellule != null).length >= 2
    );
    if (ligneEntete < 0) return { cols: {}, rows: [] };
    const colonnes = {},
      entetes = [];
    (lignes[ligneEntete] || []).forEach((titre, i) => {
      const n = texteDeRecherche(titre),
        k = n.split(" ")[0];
      entetes[i] = String(titre ?? "");
      if (n && !(n in colonnes)) colonnes[n] = i;
      if (k && !(k in colonnes)) colonnes[k] = i;
    });
    const rows = [];
    for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++) {
      const ligne = lignes[numeroLigne];
      if (!ligne || !ligne.some(cellule => cellule !== "" && cellule != null)) continue;
      rows.push({ n: numeroLigne + 1, get: k => (colonnes[k] == null ? "" : (ligne[colonnes[k]] ?? "")) });
    }
    /* colonnes du second niveau : « Activité CE1 », « Détail CE1 »… */
    const niveaux = [
      ...new Set(entetes.map(entete => texteDeRecherche(entete).match(/^activite (.+)$/)?.[1]).filter(Boolean)),
    ].map(nomMinuscule => ({
      cle: nomMinuscule,
      nom: NIVEAUX.find(niveau => texteDeRecherche(niveau) === nomMinuscule) || nomMinuscule.toUpperCase(),
    }));
    return { cols: colonnes, rows, niveaux };
  },
  /* ---------- LIRE UN CLASSEUR : le modèle de Glacis, sinon une grille ---------- */
  analyser(feuilles) {
    if (Object.keys(feuilles).some(cle => /semaine/.test(texteDeRecherche(cle))))
      return { ...this.analyserFeuilles(feuilles), format: "liste" };
    const analyse = this.analyserGrille(feuilles);
    if (analyse) return analyse;
    throw new Error(
      "ni feuille « Semaine type » ni grille d'emploi du temps (les jours en colonnes, les horaires dans la première colonne)"
    );
  },
  /* un créneau lu porte _devine ({type, icone}) quand sa matière ou son icône n'est pas écrite dans le fichier (retiré par rapprocher) */
  analyserFeuilles(feuilles) {
    const trouver = motif => Object.keys(feuilles).find(cle => motif.test(texteDeRecherche(cle)));
    const feuilleSemaine = trouver(/semaine/),
      feuilleVariantes = trouver(/variante/),
      feuilleTypes = trouver(/^types?\b/);
    if (!feuilleSemaine) throw new Error("feuille « Semaine type » introuvable");
    /* la lecture en cours : les alertes (feuille, ligne, message), les types d'activités et leurs noms */
    const rapport = { alertes: [], types: {}, parNom: {} };
    this.lireTypes(feuilles, feuilleTypes, rapport);
    const jours = this.lireSemaineType(feuilles, feuilleSemaine, rapport);
    const variantes = this.lireVariantes(feuilles, feuilleVariantes, rapport);
    return { version: 2, source: "xlsx", jours, variantes, types: rapport.types, alertes: rapport.alertes };
  },
  /* les types d'activités : ceux de base, complétés ou renommés par la feuille « Types d'activités » (fT) */
  lireTypes(feuilles, feuilleTypes, rapport) {
    const types = rapport.types,
      parNom = rapport.parNom;
    for (const [k, type] of Object.entries(TYPES_BASE)) types[k] = { nom: type.nom, icone: type.icone };
    Object.entries(types).forEach(([cle, type]) => (parNom[texteDeRecherche(type.nom)] = cle));
    if (feuilleTypes) {
      for (const ligneTableau of this.tableau(feuilles[feuilleTypes]).rows) {
        const nom = String(ligneTableau.get("type")).trim();
        if (!nom) continue;
        const code = TYPES_NOMS[texteDeRecherche(nom)] || "x-" + texteDeRecherche(nom).replace(/ /g, "-");
        const couleurNom = texteDeRecherche(ligneTableau.get("couleur")).replace(/ +/g, " "),
          brut = String(ligneTableau.get("couleur")).trim();
        const couleurHex =
          EDT_COULEURS[couleurNom] || (/^#?[0-9a-f]{6}$/i.test(brut) ? "#" + brut.replace("#", "") : null);
        if (brut && !couleurHex)
          rapport.alertes.push({ feuille: feuilleTypes, n: ligneTableau.n, message: `couleur inconnue « ${brut} »` });
        const iconeTexte = String(ligneTableau.get("icone")).trim();
        if (iconeTexte && !ICONES[iconeTexte])
          rapport.alertes.push({
            feuille: feuilleTypes,
            n: ligneTableau.n,
            message: `icône inconnue « ${iconeTexte} »`,
          });
        types[code] = {
          nom,
          icone: ICONES[iconeTexte] ? iconeTexte : types[code]?.icone || "etoile",
          ...(couleurHex ? { couleur: couleurHex } : types[code]?.couleur ? { couleur: types[code].couleur } : {}),
        };
        parNom[texteDeRecherche(nom)] = code;
      }
    }
  },
  /* une ligne de la semaine type ou des variantes (feuille f) : le créneau, ou null (alerte notée) */
  lireCreneau(ligneTableau, feuille, rapport) {
    // lignes inutilisables (sans nom, heure illisible, fin qui n'est pas après le début) : alerte notée et ligne écartée
    const debut = this.heure(ligneTableau.get("debut")),
      fin = this.heure(ligneTableau.get("fin")),
      titre = String(ligneTableau.get("activite")).trim();
    if (!titre) {
      rapport.alertes.push({ feuille: feuille, n: ligneTableau.n, message: "nom de l'activité manquant" });
      return null;
    }
    if (!debut || !fin) {
      rapport.alertes.push({
        feuille: feuille,
        n: ligneTableau.n,
        message: `heure illisible (« ${!debut ? ligneTableau.get("debut") : ligneTableau.get("fin")} »)`,
      });
      return null;
    }
    if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut)) {
      rapport.alertes.push({
        feuille: feuille,
        n: ligneTableau.n,
        message: `la fin (${fin}) n'est pas après le début (${debut})`,
      });
      return null;
    }
    // type : celui du tableau s'il est connu, sinon deviné d'après le titre (alerte si le type écrit est inconnu)
    const nomType = String(ligneTableau.get("type")).trim(),
      typeDevine = devinerType(titre),
      connu = nomType ? rapport.parNom[texteDeRecherche(nomType)] || TYPES_NOMS[texteDeRecherche(nomType)] : null;
    if (nomType && !connu)
      rapport.alertes.push({
        feuille: feuille,
        n: ligneTableau.n,
        message: `type inconnu « ${nomType} » : type deviné d'après le nom`,
      });
    const type = connu || typeDevine.type,
      tDevine = !connu;
    // icône : celle du tableau si Glacis la connaît, sinon celle du type ou celle devinée d'après le titre
    const iconeTexte = String(ligneTableau.get("icone")).trim();
    let icone = ICONES[iconeTexte]
      ? iconeTexte
      : typeDevine.type === type
        ? typeDevine.icone
        : rapport.types[type]?.icone || typeDevine.icone;
    if (iconeTexte && !ICONES[iconeTexte])
      rapport.alertes.push({ feuille: feuille, n: ligneTableau.n, message: `icône inconnue « ${iconeTexte} »` });
    // _devine marque ce que Glacis a deviné (type, icône) faute de valeur reconnue dans le fichier
    const creneau = { debut, fin, titre, type, icone, detail: String(ligneTableau.get("detail") ?? "").trim() };
    if (tDevine || !ICONES[iconeTexte]) creneau._devine = { type: tDevine, icone: !ICONES[iconeTexte] };
    // cours double : activité et détail propres à chaque niveau
    for (const colonneNiveau of ligneTableau.niveaux || []) {
      const texteNiveau = String(ligneTableau.get("activite " + colonneNiveau.cle) ?? "").trim();
      if (texteNiveau)
        (creneau.variantesParNiveau ||= {})[colonneNiveau.nom] = {
          titre: texteNiveau,
          detail: String(ligneTableau.get("detail " + colonneNiveau.cle) ?? "").trim(),
        };
    }
    // « Avec l'enseignant » : tous, ou un niveau
    const avec = texteDeRecherche(ligneTableau.get("avec"));
    if (avec)
      creneau.avec = /deux|tous|ensemble/.test(avec)
        ? "tous"
        : NIVEAUX.find(niveau => texteDeRecherche(niveau) === avec) || avec.toUpperCase();
    // niveau du créneau ; vide, « tous » ou « classe » : pour toute la classe
    const niveauTexte = texteDeRecherche(ligneTableau.get("niveau"));
    if (niveauTexte && !/deux|tous|ensemble|classe/.test(niveauTexte)) {
      const niveau = NIVEAUX.find(nomNiveau => texteDeRecherche(nomNiveau) === niveauTexte);
      if (niveau) creneau.niveau = niveau;
      else
        rapport.alertes.push({
          feuille: feuille,
          n: ligneTableau.n,
          message: `niveau inconnu « ${ligneTableau.get("niveau")} » (CP, CE1… ou vide pour toute la classe)`,
        });
    }
    return creneau;
  },
  /* la feuille « Semaine type » (fS) : les créneaux de chaque jour */
  lireSemaineType(feuilles, feuilleSemaine, rapport) {
    const jours = {};
    const tableauSemaine = this.tableau(feuilles[feuilleSemaine]);
    for (const ligneTableau of tableauSemaine.rows) {
      ligneTableau.niveaux = tableauSemaine.niveaux;
      const j = this.jour(ligneTableau.get("jour"));
      if (!j || j === "tous") {
        rapport.alertes.push({
          feuille: feuilleSemaine,
          n: ligneTableau.n,
          message: `jour illisible (« ${ligneTableau.get("jour")} »)`,
        });
        continue;
      }
      const creneau = this.lireCreneau(ligneTableau, feuilleSemaine, rapport);
      if (creneau) (jours[j] ||= []).push(creneau);
    }
    this.chevauchements(jours, feuilleSemaine, rapport.alertes);
    if (!Object.keys(jours).length) throw new Error("aucune activité lisible dans « Semaine type »");
    return jours;
  },
  /* la feuille « Variantes » (fV), facultative : les périodes particulières, créneaux regroupés par période */
  lireVariantes(feuilles, feuilleVariantes, rapport) {
    // chaque ligne de « Variantes » est un créneau ; les lignes de mêmes nom, dates, jour et portée forment une variante
    const groupes = {};
    const tableauVariantes = feuilleVariantes ? this.tableau(feuilles[feuilleVariantes]) : { rows: [], niveaux: [] };
    for (const ligneTableau of tableauVariantes.rows) {
      ligneTableau.niveaux = tableauVariantes.niveaux;
      // colonne « Active » à non, n, 0 ou false : la ligne est ignorée
      const act = texteDeRecherche(ligneTableau.get("active"));
      if (act === "non" || act === "n" || act === "0" || act === "false" || ligneTableau.get("active") === false)
        continue;
      // nom (« Variante » si vide), dates (« Au » vaut « Du » si vide) et jour ; date ou jour illisible : alerte et ligne écartée
      const nom = String(ligneTableau.get("variante")).trim() || "Variante",
        debutPeriode = this.date(ligneTableau.get("du")),
        finPeriode = this.date(ligneTableau.get("au")) || debutPeriode,
        jour = this.jour(ligneTableau.get("jour"));
      if (!debutPeriode) {
        rapport.alertes.push({
          feuille: feuilleVariantes,
          n: ligneTableau.n,
          message: `date « Du » illisible (« ${ligneTableau.get("du")} »)`,
        });
        continue;
      }
      if (finPeriode < debutPeriode) {
        rapport.alertes.push({
          feuille: feuilleVariantes,
          n: ligneTableau.n,
          message: "la date « Au » est avant la date « Du »",
        });
        continue;
      }
      if (!jour) {
        rapport.alertes.push({
          feuille: feuilleVariantes,
          n: ligneTableau.n,
          message: `jour illisible (« ${ligneTableau.get("jour")} »)`,
        });
        continue;
      }
      // portée « journée entière » : la variante remplace toute la journée ; sinon, seulement les créneaux qu'elle chevauche
      const portee = /journee|entiere|tout/.test(texteDeRecherche(ligneTableau.get("portee"))) ? "journee" : "creneaux";
      const creneau = this.lireCreneau(ligneTableau, feuilleVariantes, rapport);
      if (!creneau) continue;
      // le créneau rejoint sa variante, créée à sa première ligne
      const k = [nom, debutPeriode, finPeriode, jour, portee].join("|");
      (groupes[k] ||= { nom, du: debutPeriode, au: finPeriode, jour, portee, creneaux: [] }).creneaux.push(creneau);
    }
    // les créneaux de chaque variante sont rangés par heure de début
    const variantes = Object.values(groupes);
    variantes.forEach(variante =>
      variante.creneaux.sort(
        (premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)
      )
    );
    return variantes;
  },

  /* chevauchements : seulement entre créneaux d'un même fil (un créneau d'un niveau peut recouvrir un créneau de toute la classe) */
  chevauchements(jours, fichier, alertes) {
    const premierNiveau = niveauxClasse()[0],
      fil = activite => (!activite.niveau || activite.niveau === premierNiveau ? "" : activite.niveau);
    for (const [j, ligne] of Object.entries(jours)) {
      ligne.sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
      for (const k of new Set(ligne.map(fil))) {
        const memeNiveau = ligne.filter(activite => fil(activite) === k);
        for (let i = 1; i < memeNiveau.length; i++)
          if (minutesDepuisMinuit(memeNiveau[i].debut) < minutesDepuisMinuit(memeNiveau[i - 1].fin))
            alertes.push({
              feuille: fichier,
              n: null,
              message: `${j}${k ? " (" + k + ")" : ""} : « ${memeNiveau[i - 1].titre} » et « ${memeNiveau[i].titre} » se chevauchent`,
            });
      }
    }
  },
  /* ---------- UNE GRILLE : les jours en colonnes ----------
     · la première ligne qui nomme au moins deux jours donne les colonnes ; la colonne des horaires est, à gauche, celle qui a
       le plus de plages lisibles (« 8 h 30 – 9 h 00 », « 8:30-9:00 », ou une heure seule : la fin est alors dans la colonne
       voisine, « Début » puis « Fin », ou au début de la ligne suivante) ;
     · dans une case : la première ligne est le titre, la suite le détail ; une case fusionnée vers le bas prolonge le créneau,
       une case fusionnée en largeur vaut pour chaque jour qu'elle couvre ; une ligne qui porte ses propres horaires
       (« ANGLAIS 14 h 00 – 14 h 25 ») commence un autre créneau dans la même case ;
     · un titre tout en capitales est remis en minuscules (sigles gardés) ; la matière est devinée d'après le titre. */
  H: "(\\d{1,2})\\s*(?:h|H|:)\\s*(\\d{2})?",
  /** Écrit une heure et des minutes au format « 08:30 ». */
  hhmm(h, minutes) {
    return +h < 24 && +(minutes || 0) < 60
      ? String(+h).padStart(2, "0") + ":" + String(+(minutes || 0)).padStart(2, "0")
      : null;
  },
  /** Cherche une plage horaire (début – fin) dans un texte. */
  plageDans(texte) {
    const trouve = String(texte ?? "").match(new RegExp(this.H + "\\s*(?:[–—-]|à)\\s*" + this.H));
    if (!trouve) return null;
    const debut = this.hhmm(trouve[1], trouve[2]),
      fin = this.hhmm(trouve[3], trouve[4]);
    if (!debut || !fin || minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut)) return null;
    return { debut, fin, i: trouve.index, n: trouve[0].length };
  },
  /** Lit une plage horaire dans une cellule. */
  plage(valeur) {
    if (typeof valeur === "number") {
      const h = this.heure(valeur);
      return h ? { debut: h } : null;
    }
    const ligne = String(valeur ?? "")
      .trim()
      .split(/\r?\n/)[0]
      ?.trim();
    if (!ligne) return null;
    const creneauHeures = this.plageDans(ligne);
    if (creneauHeures) return { debut: creneauHeures.debut, fin: creneauHeures.fin };
    const trouve = ligne.match(new RegExp("^" + this.H + "$")),
      h = trouve && this.hhmm(trouve[1], trouve[2]);
    return h ? { debut: h } : null;
  },
  SIGLES: new Set([
    "EPS",
    "APQ",
    "APC",
    "EMC",
    "QLM",
    "LVE",
    "CP",
    "CE1",
    "CE2",
    "CM1",
    "CM2",
    "BCD",
    "CDI",
    "AESH",
    "ULIS",
    "RASED",
    "TBI",
    "ENI",
    "PPRE",
    "USEP",
  ]),
  majuscules(texte) {
    return /\p{Lu}/u.test(texte) && !/\p{Ll}/u.test(texte);
  },
  /** Remet un titre en minuscules, avec des majuscules aux bons endroits. */
  casse(texte) {
    texte = String(texte ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (!this.majuscules(texte)) return texte;
    let premier = true;
    return texte.replace(/[\p{L}\d]+(?:['’][\p{L}\d]+)*/gu, w => {
      let motCasse = this.SIGLES.has(w) || (!premier && /^[A-Z]$/.test(w)) ? w : w.toLocaleLowerCase("fr");
      if (premier) {
        motCasse = motCasse.charAt(0).toLocaleUpperCase("fr") + motCasse.slice(1);
        premier = false;
      }
      return motCasse;
    });
  },
  /* une case de la grille → [{debut, fin, titre, detail}] */
  caseGrille(texte, debut, fin) {
    const out = [];
    let courant = null;
    /** Sépare le titre d'une activité de son détail. */
    const titre = (creneau, texte) => {
      const trouve = texte.match(/^(.+?)\s+·\s+(.+)$/);
      if (trouve && this.majuscules(trouve[1]) && !this.majuscules(trouve[2])) {
        creneau.titre = trouve[1];
        creneau.detail.unshift(trouve[2]);
      } else creneau.titre = texte;
    };
    for (const ligne of String(texte)
      .split(/\r?\n/)
      .map(ligne => ligne.replace(/\s+/g, " ").trim())
      .filter(Boolean)) {
      const creneauHeures = this.plageDans(ligne);
      const reste = creneauHeures
        ? (ligne.slice(0, creneauHeures.i) + " " + ligne.slice(creneauHeures.i + creneauHeures.n))
            .replace(/\(\s*\d+\s*min\s*\)/gi, "")
            .replace(/\s+/g, " ")
            .trim()
            .replace(/^[·:,;—–-]+\s*|\s*[·:,;—–-]+$/g, "")
            .trim()
        : ligne;
      if (creneauHeures && !reste) {
        if (courant && !courant.plage) courant.plage = creneauHeures;
        else if (!courant) out.push((courant = { plage: creneauHeures, detail: [] }));
        continue;
      }
      if (creneauHeures) {
        if (courant && !courant.titre) {
          titre(courant, reste);
          courant.plage ||= creneauHeures;
        } else {
          out.push((courant = { plage: creneauHeures, detail: [] }));
          titre(courant, reste);
        }
        continue;
      }
      if (!courant) {
        out.push((courant = { detail: [] }));
        titre(courant, ligne);
      } else if (!courant.titre) titre(courant, ligne);
      else courant.detail.push(ligne);
    }
    out.forEach(
      (activite, indice) => (activite.debut = activite.plage?.debut || (indice ? out[indice - 1].fin : debut) || debut)
    );
    out.forEach((activite, indice) => {
      activite.fin = activite.plage?.fin || out[indice + 1]?.plage?.debut || fin;
      if (indice < out.length - 1 && !out[indice + 1].plage) out[indice + 1].debut = activite.fin;
    });
    return out
      .filter(activite => activite.titre && minutesDepuisMinuit(activite.fin) > minutesDepuisMinuit(activite.debut))
      .map(activite => ({
        debut: activite.debut,
        fin: activite.fin,
        titre: this.casse(activite.titre),
        detail: activite.detail.join(" · "),
      }));
  },
  /** Lit une feuille en grille (jours en colonnes, heures en lignes). */
  analyserGrille(feuilles) {
    for (const [nom, lignes] of Object.entries(feuilles)) {
      const analyse = this.grille(lignes || [], nom);
      if (analyse) return analyse;
    }
    return null;
  },
  /** Lit une feuille en grille et rend les créneaux de chaque jour. */
  grille(lignes, feuille) {
    const entete = this.grilleEntete(lignes);
    if (!entete) return null;
    const { hi: ligneEntete, cols: colonnes } = entete;
    const premiere = Math.min(...Object.keys(colonnes).map(Number));
    const { ch: colonneHeures, max } = this.grilleColonneHeures(lignes, ligneEntete, premiere);
    if (colonneHeures < 0) return null;
    const plages = this.grillePlages(lignes, ligneEntete, colonneHeures, premiere, max);
    const fus = lignes.fusions || [],
      alertes = [],
      jours = {};
    for (const [colonneTexte, j] of Object.entries(colonnes)) {
      const colonne = +colonneTexte;
      for (const [numeroLigne, creneauHeures] of plages) {
        const fusion = fus.find(
          zoneFusionnee =>
            numeroLigne >= zoneFusionnee.r1 &&
            numeroLigne <= zoneFusionnee.r2 &&
            colonne >= zoneFusionnee.c1 &&
            colonne <= zoneFusionnee.c2
        );
        if (fusion && fusion.r1 !== numeroLigne) continue; // suite d'une case fusionnée vers le bas : déjà lue
        const cellule = fusion ? lignes[fusion.r1]?.[fusion.c1] : lignes[numeroLigne]?.[colonne];
        if (cellule == null || String(cellule).trim() === "") continue;
        let fin = creneauHeures.fin;
        if (fusion)
          for (const [numeroFin, plageFin] of plages)
            if (numeroFin > numeroLigne && numeroFin <= fusion.r2) fin = plageFin.fin;
        for (const x of this.caseGrille(String(cellule), creneauHeures.debut, fin)) {
          const typeDevine = devinerType(x.titre);
          (jours[j] ||= []).push({
            debut: x.debut,
            fin: x.fin,
            titre: x.titre,
            type: typeDevine.type,
            icone: typeDevine.icone,
            detail: x.detail,
            _devine: { type: true, icone: true },
          });
        }
      }
    }
    if (!Object.keys(jours).length) return null;
    this.chevauchements(jours, feuille, alertes);
    return { version: 2, source: "xlsx", format: "grille", feuille, jours, variantes: null, types: null, alertes };
  },
  /* la ligne des jours (dans les 40 premières) : au moins deux colonnes portent un nom de jour ; {hi, cols}, ou null */
  grilleEntete(lignes) {
    /** Dit si le texte est un nom de jour. */
    const jourSeul = texte => {
      if (typeof texte !== "string") return null;
      const normalise = texteDeRecherche(texte);
      return EDT_JOURS.find(j => normalise === j || normalise.startsWith(j + " ")) || null;
    };
    let ligneEntete = -1,
      colonnesDeLEntete = {};
    for (let numeroLigne = 0; numeroLigne < Math.min(lignes.length, 40) && ligneEntete < 0; numeroLigne++) {
      const colonnes = {};
      (lignes[numeroLigne] || []).forEach((cellule, i) => {
        const j = jourSeul(cellule);
        if (j && !Object.values(colonnes).includes(j)) colonnes[i] = j;
      });
      if (Object.keys(colonnes).length >= 2) {
        ligneEntete = numeroLigne;
        colonnesDeLEntete = colonnes;
      }
    }
    return ligneEntete < 0 ? null : { hi: ligneEntete, cols: colonnesDeLEntete };
  },
  /* la colonne des horaires, avant la première colonne de jour : celle qui a le plus de plages lisibles ; ch = -1 sinon */
  grilleColonneHeures(lignes, ligneEntete, premiere) {
    let colonneHeures = -1,
      max = 0;
    for (let colonne = 0; colonne < premiere; colonne++) {
      let n = 0;
      for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++)
        if (this.plage(lignes[numeroLigne]?.[colonne])) n++;
      if (n > max) {
        max = n;
        colonneHeures = colonne;
      }
    }
    return { ch: colonneHeures, max };
  },
  /* les plages, ligne par ligne ; une heure seule finit à l'heure de la colonne voisine (« Début », « Fin »), sinon au
     début de la ligne suivante */
  grillePlages(lignes, ligneEntete, colonneHeures, premiere, max) {
    const seule = (numeroLigne, colonne) => {
      const creneauHeures = this.plage(lignes[numeroLigne]?.[colonne]);
      return creneauHeures && !creneauHeures.fin ? creneauHeures.debut : null;
    };
    let nombrePlages = 0;
    for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++)
      if (seule(numeroLigne, colonneHeures) && seule(numeroLigne, colonneHeures + 1)) nombrePlages++;
    const colonneFin = colonneHeures + 1 < premiere && nombrePlages >= max / 2 ? colonneHeures + 1 : -1;
    const plages = new Map();
    let der = null;
    for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++) {
      const creneauHeures = this.plage(lignes[numeroLigne]?.[colonneHeures]);
      if (!creneauHeures) continue;
      const feuille = colonneFin >= 0 && !creneauHeures.fin ? seule(numeroLigne, colonneFin) : null;
      if (feuille && minutesDepuisMinuit(feuille) > minutesDepuisMinuit(creneauHeures.debut))
        creneauHeures.fin = feuille;
      if (der && !der.fin) der.fin = creneauHeures.debut;
      plages.set(numeroLigne, (der = { ...creneauHeures }));
    }
    for (const [numeroLigne, creneauHeures] of plages)
      if (!creneauHeures.fin || minutesDepuisMinuit(creneauHeures.fin) <= minutesDepuisMinuit(creneauHeures.debut))
        plages.delete(numeroLigne);
    return plages;
  },

  /* ---------- RAPPROCHER : l'emploi du temps lu et celui de Glacis ----------
     Rend {e, diff} : e est l'emploi du temps à écrire ; une grille ne décrit que la semaine type (périodes particulières
     et matières de Glacis gardées). Pour chaque créneau retrouvé (Creneaux.ids) : matière et icône de Glacis si le
     fichier ne les donne pas, champs propres à Glacis gardés ; diff liste, jour par jour, ajouts, retraits, modifications. */
  valeurChamp(activite, k) {
    const valeur = activite?.[k];
    return k === "variantesParNiveau"
      ? valeur && Object.keys(valeur).length
        ? JSON.stringify(valeur)
        : ""
      : (valeur ?? "");
  },
  champsChanges(premier, activite) {
    return EDT_CHAMPS_FICHIER.filter(champ => this.valeurChamp(premier, champ) !== this.valeurChamp(activite, champ));
  },
  /** Rapproche les créneaux importés de ceux qui existent déjà (ajoutés, retirés, modifiés). */
  lier(nouveaux, avant, lieu, diff) {
    avant = (avant || []).filter(premier => premier && typeof premier === "object");
    Creneaux.ids(nouveaux, avant);
    const parId = new Map(avant.filter(premier => premier.id).map(premier => [premier.id, premier]));
    const resultat = { ajouts: [], retraits: [], modifs: [], memes: 0 };
    for (const activite of nouveaux) {
      const premier = parId.get(activite.id),
        typeDevine = activite._devine || {};
      delete activite._devine;
      if (!premier) {
        resultat.ajouts.push(activite);
        if (typeDevine.type) diff?.devines.push({ s: activite, ou: lieu });
        continue;
      }
      if (typeDevine.type) {
        activite.type = premier.type;
        if (typeDevine.icone) activite.icone = premier.icone;
      } else if (typeDevine.icone && premier.type === activite.type) activite.icone = premier.icone;
      if (activite.icone === undefined) delete activite.icone;
      let garde = false;
      for (const k of Object.keys(premier))
        if (k !== "id" && k !== "variante" && !EDT_CHAMPS_FICHIER.includes(k) && !(k in activite)) {
          activite[k] = structuredClone(premier[k]);
          garde = true;
        }
      const colonneHeures = this.champsChanges(premier, activite);
      if (colonneHeures.length) resultat.modifs.push({ s: activite, a: premier, champs: colonneHeures, garde });
      else resultat.memes++;
    }
    resultat.retraits = avant.filter(premier => !nouveaux.some(activite => activite.id === premier.id));
    return resultat;
  },
  /** Complète les types d'activité avec ceux de base. */
  typesComplets(texte) {
    const complets = {};
    for (const [k, x] of Object.entries(TYPES_BASE)) complets[k] = { nom: x.nom, icone: x.icone };
    for (const [k, x] of Object.entries(texte || {}))
      complets[k] = { nom: x.nom, icone: x.icone, ...(x.couleur ? { couleur: String(x.couleur).toLowerCase() } : {}) };
    return complets;
  },
  /** Compare l'emploi du temps importé à l'actuel et dresse la liste des différences. */
  rapprocher(analyse, ancien = Store.get("edt"), { fichier = "", dossier = null } = {}) {
    const grille = analyse.format === "grille";
    const e = {
      version: 2,
      source: "xlsx",
      jours: structuredClone(analyse.jours),
      variantes: structuredClone(grille ? ancien.variantes || [] : analyse.variantes || []),
      types: structuredClone(grille ? ancien.types || {} : analyse.types || {}),
      alertes: analyse.alertes || [],
      importe: { fichier, quand: new Date().toISOString(), format: analyse.format || "liste" },
    };
    for (const k of ["exporte", "fichier", "remp", "alternance", "cibles"])
      if (ancien[k] !== undefined) e[k] = structuredClone(ancien[k]); // réglages propres à Glacis
    if (dossier) e.fichier = dossier;
    const diff = {
      jours: [],
      variantes: { ajouts: [], retraits: [], modifs: [] },
      types: [],
      devines: [],
      format: e.importe.format,
    };
    for (const j of EDT_JOURS.filter(j => e.jours[j] || ancien.jours?.[j])) {
      const nouveaux = e.jours[j] || [],
        resultat = this.lier(nouveaux, ancien.jours?.[j], j, diff);
      if (e.jours[j]) e.jours[j] = trierPlan(nouveaux);
      diff.jours.push({ j, ...resultat, total: nouveaux.length });
    }
    if (!grille) {
      const avec = [...(ancien.variantes || [])],
        cle = variante => [variante.du, variante.au, variante.portee].join("|"),
        memes = (x, variante) => x.nom === variante.nom && x.jour === variante.jour;
      for (const variante of e.variantes) {
        const k = avec.findIndex(existante => memes(existante, variante) && cle(existante) === cle(variante)),
          rangAncien = k >= 0 ? k : avec.findIndex(existante => memes(existante, variante)),
          premier = rangAncien >= 0 ? avec.splice(rangAncien, 1)[0] : null;
        const resultat = this.lier(variante.creneaux, premier?.creneaux, variante.nom, null);
        if (!premier) diff.variantes.ajouts.push(variante);
        else if (
          cle(premier) !== cle(variante) ||
          resultat.ajouts.length ||
          resultat.retraits.length ||
          resultat.modifs.length
        )
          diff.variantes.modifs.push(variante);
      }
      diff.variantes.retraits = avec;
      const typesAvant = this.typesComplets(ancien.types),
        typesApres = this.typesComplets(e.types);
      for (const [k, type] of Object.entries(typesApres))
        if (JSON.stringify(type) !== JSON.stringify(typesAvant[k]))
          diff.types.push({ k, t: type, nouveau: !typesAvant[k] });
      for (const k of Object.keys(typesAvant))
        if (!typesApres[k]) diff.types.push({ k, t: typesAvant[k], retire: true });
    }
    diff.vide =
      diff.jours.every(
        donneesJour => !donneesJour.ajouts.length && !donneesJour.retraits.length && !donneesJour.modifs.length
      ) &&
      !diff.variantes.ajouts.length &&
      !diff.variantes.retraits.length &&
      !diff.variantes.modifs.length &&
      !diff.types.length;
    return { e, diff };
  },
  /* ---------- IMPORTER ---------- */
  async handle(creer) {
    if (!Store.dir) return null;
    try {
      return await (await Store.sousDossier(["reglages"], !!creer)).getFileHandle(EDT_XLSX, { create: !!creer });
    } catch {
      return null;
    }
  },
  /** Dit à quelles périodes la modification s'applique. */
  quand(x) {
    return x
      ? new Date(x).toLocaleString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
  },
  /* « Importer depuis Excel… » : le fichier du dossier (reglages/emploi-du-temps.xlsx) ou un autre, puis l'aperçu */
  async choisirEtImporter() {
    const h = await this.handle();
    let fichier = null,
      dossier = false;
    const fichierDisque = h ? await h.getFile().catch(() => null) : null;
    if (fichierDisque?.size) {
      const reponse = await Dialogue.ouvrir(
        `<h3>Importer un emploi du temps</h3>
        <p class="small">Glacis lit le classeur, puis montre ce qui changerait avant d'appliquer quoi que ce soit.</p>
        <div class="edtSrc"><button class="btn actionPrincipale" data-fichier-dossier>${svg("excel")}<span><b>Le fichier du dossier</b><small>Glacis/reglages/${EDT_XLSX} · modifié ${esc(this.quand(fichierDisque.lastModified))}</small></span></button>
          <button class="btn" data-choix-autre-fichier>${svg("dossier")}<span><b>Un autre fichier…</b><small>Le modèle de Glacis ou une grille (jours en colonnes)</small></span></button></div>
        <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
        (dialogue, fermer) => {
          $("[data-fichier-dossier]", dialogue).onclick = () => fermer("d");
          $("[data-choix-autre-fichier]", dialogue).onclick = () => fermer("a");
          $("[data-annuler]", dialogue).onclick = () => fermer(null);
          setTimeout(() => $("[data-fichier-dossier]", dialogue).focus(), 30);
        }
      );
      if (!reponse) return false;
      if (reponse === "d") {
        fichier = fichierDisque;
        dossier = true;
      }
    }
    if (!fichier) fichier = await this.choisirFichier();
    if (!fichier) return false;
    return this.importer(fichier, { dossier });
  },
  /** Fait choisir le fichier Excel à importer. */
  choisirFichier() {
    if (EnLigne.reservee("fichier")) return Promise.resolve(null); // ce champ, hors de la page, échappe au garde-fou commun
    return new Promise(resoudre => {
      const i = el("input", { type: "file", accept: ".xlsx" });
      i.onchange = () => resoudre(i.files[0] || null);
      i.addEventListener("cancel", () => resoudre(null));
      i.click();
    });
  },
  /* lit le fichier, montre l'aperçu ; rend true si l'import a été appliqué */
  async importer(fichier, { dossier = false } = {}) {
    let analyse;
    try {
      analyse = this.analyser(await lireXlsx(await fichier.arrayBuffer()));
    } catch (err) {
      toast(`Emploi du temps : fichier Excel non lu (${esc(err.message)}). Rien n'a changé.`, "warn");
      return false;
    }
    const { e, diff } = this.rapprocher(analyse, Store.get("edt"), {
      fichier: fichier.name,
      dossier: dossier ? { nom: fichier.name, modif: fichier.lastModified, taille: fichier.size } : null,
    });
    if (!(await this.apercu(e, diff, fichier))) return false;
    if (!(await Code.exiger("Emploi du temps"))) return false;
    await this.appliquer(e);
    return true;
  },
  /* l'aperçu des différences : rend true (« Appliquer ») ou false ; une matière devinée se confirme ou se change ici */
  apercu(e, diff, fichier) {
    const types = this.typesComplets(e.types);
    const { corps: corpsJours, nbCh: nombreChangements } = this.apercuJours(diff, types);
    const corps = corpsJours + this.apercuAutres(diff);
    const html = this.apercuHtml(e, diff, fichier, corps, nombreChangements);
    return Dialogue.ouvrir(html, (dialogue, fermer) => {
      dialogue.classList.add("edtAp");
      /** Valide l'aperçu de l'import. */
      const confirmer = k => {
        const x = diff.devines[+k],
          valeur = $(`[data-dv-sel="${k}"]`, dialogue).value;
        if (valeur !== x.s.type) {
          x.s.type = valeur;
          x.s.icone = types[valeur]?.icone || x.s.icone;
        }
        $(`[data-matiere-devinee="${k}"]`, dialogue).classList.add("ok");
      };
      dialogue
        .querySelectorAll("[data-dv-sel]")
        .forEach(selecteur => (selecteur.onchange = () => confirmer(selecteur.dataset.dvSel)));
      dialogue
        .querySelectorAll("[data-dv-ok]")
        .forEach(second => (second.onclick = () => confirmer(second.dataset.dvOk)));
      $("[data-annuler]", dialogue).onclick = () => fermer(false);
      const bouton = $("[data-ok]", dialogue);
      if (bouton) {
        bouton.onclick = () => fermer(true);
        setTimeout(() => bouton.focus(), 30);
      }
    }).then(valide => !!valide);
  },
  /* les lignes de l'aperçu : une activité ajoutée (+), retirée (−) ou modifiée (~), avec sa matière devinée à confirmer */
  apercuOutils(diff, types) {
    const h = activite =>
      `${heureTexte(minutesDepuisMinuit(activite.debut))} – ${heureTexte(minutesDepuisMinuit(activite.fin))}`;
    const NOMS = {
      debut: "début",
      fin: "fin",
      titre: "titre",
      type: "matière",
      icone: "icône",
      detail: "détail",
      niveau: "niveau",
      variantesParNiveau: "autres niveaux",
      avec: "avec l'enseignant",
    };
    const court = texte => ((texte = String(texte)).length > 48 ? texte.slice(0, 46).trim() + "…" : texte);
    /** Lit un champ d'un créneau pour l'affichage. */
    const valeur = (activite, k) =>
      k === "debut" || k === "fin"
        ? heureTexte(minutesDepuisMinuit(activite[k]))
        : k === "type"
          ? types[activite.type]?.nom || activite.type || "—"
          : k === "variantesParNiveau"
            ? "…"
            : activite[k]
              ? `« ${court(activite[k])} »`
              : "vide";
    const dev = new Map(diff.devines.map((devine, indice) => [devine.s, indice]));
    const ligne = (classeCss, signe, activite, apres = "") =>
      `<li class="${classeCss}"><b>${signe}</b><span class="edtApH">${h(activite)}</span><span class="edtApT">${esc(activite.titre)}${activite.niveau ? ` <small>(${esc(activite.niveau)})</small>` : ""}</span>${apres}</li>`;
    /** Propose un type d'activité deviné d'après le titre. */
    const devine = activite => {
      const k = dev.get(activite);
      if (k == null) return "";
      return `<span class="edtDev" data-matiere-devinee="${k}" title="Matière devinée d'après le nom : confirmez-la ou choisissez-en une autre"><select data-dv-sel="${k}" aria-label="Matière de « ${esc(activite.titre)} »">${Object.entries(
        types
      )
        .map(
          ([creneau, libelle]) =>
            `<option value="${esc(creneau)}"${creneau === activite.type ? " selected" : ""}>${esc(libelle.nom)}</option>`
        )
        .join(
          ""
        )}</select><button class="btn mini" data-dv-ok="${k}" title="Confirmer cette matière">${svg("coche")}</button></span>`;
    };
    return { NOMS, val: valeur, ligne, devine };
  },
  /* jour par jour : ce qui change (corps) et le nombre de changements (nbCh) */
  apercuJours(diff, types) {
    const { NOMS, val: valeur, ligne, devine } = this.apercuOutils(diff, types);
    // pour chaque jour : une phrase s'il est inchangé, sinon la liste des activités ajoutées, retirées ou modifiées
    let corps = "",
      nombreChangements = 0;
    for (const x of diff.jours) {
      const n = x.ajouts.length + x.retraits.length + x.modifs.length;
      nombreChangements += n;
      if (!n) {
        corps += `<p class="edtApRien"><b>${majuscule(x.j)}</b> : aucun changement (${x.memes} activité${x.memes > 1 ? "s" : ""}).</p>`;
        continue;
      }
      // résumé chiffré du jour, par exemple « 2 ajoutées · 1 modifiée »
      const parts = [
        x.ajouts.length && `${x.ajouts.length} ajoutée${x.ajouts.length > 1 ? "s" : ""}`,
        x.retraits.length && `${x.retraits.length} retirée${x.retraits.length > 1 ? "s" : ""}`,
        x.modifs.length && `${x.modifs.length} modifiée${x.modifs.length > 1 ? "s" : ""}`,
        x.memes && `${x.memes} inchangée${x.memes > 1 ? "s" : ""}`,
      ]
        .filter(Boolean)
        .join(" · ");
      // lignes du jour : « + » ajoutée, « − » retirée, « ~ » modifiée, rangées par heure de début
      const items = [
        ...x.ajouts.map(activite => ({ s: activite, h: ligne("aj", "+", activite, devine(activite)) })),
        ...x.retraits.map(activite => ({ s: activite, h: ligne("re", "−", activite) })),
        ...x.modifs.map(morceaux => ({
          s: morceaux.s,
          h: ligne(
            "mo",
            "~",
            morceaux.s,
            `<small>${morceaux.champs
              .map(champ => `${NOMS[champ]} : ${valeur(morceaux.a, champ)} → ${valeur(morceaux.s, champ)}`)
              .map(esc)
              .join(
                " · "
              )}${morceaux.garde && morceaux.champs.includes("titre") ? " · description et documents gardés" : ""}</small>`
          ),
        })),
      ].sort((premier, second) => minutesDepuisMinuit(premier.s.debut) - minutesDepuisMinuit(second.s.debut));
      corps += `<section class="edtApJ"><h4>${majuscule(x.j)} <span class="small">${parts}</span></h4><ul>${items.map(i => i.h).join("")}</ul></section>`;
    }
    return { corps, nbCh: nombreChangements };
  },
  /* les périodes particulières et les matières qui changent */
  apercuAutres(diff) {
    let corps = "";
    const diffVariantes = diff.variantes,
      nombreVariantes = diffVariantes.ajouts.length + diffVariantes.retraits.length + diffVariantes.modifs.length;
    if (nombreVariantes)
      corps += `<section class="edtApJ"><h4>Périodes particulières</h4><ul>${[
        ...diffVariantes.ajouts.map(variante => ["aj", "+", variante]),
        ...diffVariantes.retraits.map(variante => ["re", "−", variante]),
        ...diffVariantes.modifs.map(variante => ["mo", "~", variante]),
      ]
        .map(
          ([classeCss, signe, variante]) =>
            `<li class="${classeCss}"><b>${signe}</b><span class="edtApT">${esc(variante.nom)}</span><small>${esc(variante.jour === "tous" ? "tous les jours" : variante.jour)} · du ${esc(dateTexte(dateDuTexte(variante.du)).split(" ").slice(1, 3).join(" "))} au ${esc(dateTexte(dateDuTexte(variante.au)).split(" ").slice(1, 3).join(" "))}</small></li>`
        )
        .join("")}</ul></section>`;
    if (diff.types.length)
      corps += `<section class="edtApJ"><h4>Matières</h4><ul>${diff.types.map(type => `<li class="${type.retire ? "re" : type.nouveau ? "aj" : "mo"}"><b>${type.retire ? "−" : type.nouveau ? "+" : "~"}</b><span class="edtApT">${esc(type.t.nom)}</span>${type.t.couleur ? `<i class="edtApC" style="background:${esc(type.t.couleur)}"></i>` : ""}</li>`).join("")}</ul></section>`;
    return corps;
  },
  /* la fenêtre de l'aperçu : le fichier, ce qui change, les lignes à vérifier, Annuler et Appliquer */
  apercuHtml(e, diff, fichier, corps, nombreChangements) {
    const alertes = e.alertes || [];
    const nombreActivites = Object.values(e.jours).reduce((premier, ligne) => premier + ligne.length, 0),
      nombreJours = Object.keys(e.jours).length;
    return `<h3>Importer l'emploi du temps : aperçu</h3>
      <p class="small">« ${esc(fichier?.name || EDT_XLSX)} » · ${diff.format === "grille" ? "grille (jours en colonnes)" : "modèle de Glacis"} · ${nombreJours} jour${nombreJours > 1 ? "s" : ""}, ${nombreActivites} activité${nombreActivites > 1 ? "s" : ""}.
        ${diff.vide ? "" : "Rien ne change avant « Appliquer ». Les activités retrouvées gardent ce qui a été ajouté dans Glacis (description, documents joints, rituel rattaché)."}
        ${diff.format === "grille" ? " Une grille ne décrit que la semaine : les périodes particulières et les couleurs des matières de Glacis sont gardées." : ""}</p>
      ${diff.vide ? `<p class="edtApVide">${svg("coche")} Aucune différence : l'emploi du temps de Glacis est déjà celui de ce fichier.</p>` : ""}
      ${diff.devines.length ? `<p class="small edtApDev">${diff.devines.length} matière${diff.devines.length > 1 ? "s" : ""} devinée${diff.devines.length > 1 ? "s" : ""} d'après le nom (cadre pointillé) : ✓ pour confirmer, ou choisissez la bonne.</p>` : ""}
      ${
        alertes.length
          ? `<details class="rgAlerte edtApAl"${diff.vide ? "" : " open"}><summary><b>${alertes.length} ligne${alertes.length > 1 ? "s" : ""} à vérifier</b> (ignorée${alertes.length > 1 ? "s" : ""} ou devinée${alertes.length > 1 ? "s" : ""})</summary><ul>${alertes
              .slice(0, 20)
              .map(
                premier =>
                  `<li>${esc(premier.feuille)}${premier.n ? `, ligne ${premier.n}` : ""} : ${esc(premier.message)}</li>`
              )
              .join("")}</ul></details>`
          : ""
      }
      ${diff.vide ? "" : `<div class="edtApCorps">${corps}</div>`}
      <div class="boutonsDialogue">${
        diff.vide
          ? `<span style="flex:1"></span><button class="btn actionPrincipale" data-annuler>Fermer</button>`
          : `<button class="btn" data-annuler>Annuler</button><span style="flex:1"></span><button class="btn actionPrincipale" data-ok>Appliquer (${nombreChangements} changement${nombreChangements > 1 ? "s" : ""})</button>`
      }</div>`;
  },

  /* écrit l'emploi du temps importé : un geste (« Annuler » le défait) ; une journée déjà commencée garde son déroulé */
  appliquer(e) {
    return EdtDonnees.historique.lot("Import du fichier Excel", async () => {
      const avant = EdtDonnees.avantChangement();
      EdtDonnees.ecrireEdt(e); // Journée, Préparer, calendrier, minuteur et Réglages suivent (⚓ edt:change)
      return EdtDonnees.figer(avant, "journée commencée avant l'import du fichier Excel");
    });
  },
};

export { EDT_XLSX, EDT_COULEURS, EDT_JOURS, EdtXlsx };
