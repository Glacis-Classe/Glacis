/* L'emploi du temps et Excel, lecture d'une GRILLE (jours en colonnes, plages horaires dans la première colonne) : les
   heures et les plages écrites dans les cases, le titre remis en minuscules, chaque case découpée en créneaux, la
   feuille lue jour par jour (cases fusionnées comprises).
   Couche : fonctions (journee/). Partie de EdtXlsx (edt-excel.js), ajoutée par EdtXlsx.declarerPartie ; emploie le
     modèle (edt-modele.js : devinerType) et le socle (temps).
   Données : aucune ; lit les lignes d'une feuille déjà ouverte par edt-excel.js.
   Accroches : aucune.
   Pourquoi ainsi : la lecture d'une grille, faite de fonctions pures, forme un tout ; à part, elle garde edt-excel.js
     sous les 1 000 lignes de code. La ligne des jours et la colonne des horaires restent dans edt-excel.js. */

import { minutesDepuisMinuit } from "../coeur/temps.js";
import { EdtXlsx } from "./edt-excel.js";
import { devinerType } from "./edt-modele.js";

/** @typedef {import("./edt-excel.js").EdtXlsxEntier} EdtXlsxEntier */
/** @typedef {import("./edt-excel.js").LignesDeFeuille} LignesDeFeuille */
/** @typedef {import("./edt-excel.js").FeuillesDuClasseur} FeuillesDuClasseur */
/** @typedef {import("./edt-excel.js").ZoneFusionnee} ZoneFusionnee */
/** @typedef {import("./edt-excel.js").PlageLue} PlageLue */
/** @typedef {import("./edt-excel.js").CreneauImporte} CreneauImporte */
/** @typedef {import("./edt-excel.js").AlerteDeLecture} AlerteDeLecture */
/** @typedef {import("./edt-excel.js").AnalyseDuClasseur} AnalyseDuClasseur */
/** @typedef {import("./edt-excel.js").ValeurDeCase} ValeurDeCase */
/** Une plage de la colonne des horaires, sa fin trouvée. @typedef {{debut: string, fin: string}} PlageEntiere */
/** Une activité d'une case, une fois ses heures fixées. @typedef {{debut: string, fin: string, titre: string, detail: string}} ActiviteDeLaCase */
/** Les membres de EdtXlsx écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{H: string, hhmm: (h: string|number, minutes?: string|number) => ?string,
 *    plageDans: (texte: ValeurDeCase|undefined) => ?{debut: string, fin: string, i: number, n: number},
 *    plage: (valeur: ValeurDeCase|undefined) => ?PlageLue,
 *    SIGLES: Set<string>, majuscules: (texte: string) => boolean, casse: (texte: ValeurDeCase|undefined) => string,
 *    caseGrille: (texte: string, debut: string, fin: string) => ActiviteDeLaCase[],
 *    analyserGrille: (feuilles: FeuillesDuClasseur) => ?AnalyseDuClasseur,
 *    grille: (lignes: LignesDeFeuille, feuille: string) => ?AnalyseDuClasseur,
 *    creneauxDeLaCase: (lignes: LignesDeFeuille, plages: Map<number, PlageEntiere>, numeroLigne: number,
 *      colonne: number, creneauHeures: PlageEntiere) => ActiviteDeLaCase[],
 *    grillePlages: (lignes: LignesDeFeuille, ligneEntete: number, colonneHeures: number, premiere: number,
 *      max: number) => Map<number, PlageEntiere>}} MembresDeLaGrille */
/** Une activité lue dans une case de la grille : son titre et son détail, ses heures écrites (« plage ») ou déduites.
 *  @typedef {{plage?: ?PlageLue, detail: string[], titre?: string, debut?: string, fin?: string}} ActiviteDeCase */

/** la case (numeroLigne, colonne) est dans cette zone fusionnée
 * @param {ZoneFusionnee} zone @param {number} numeroLigne @param {number} colonne */
function dansLaFusion(zone, numeroLigne, colonne) {
  return (
    numeroLigne >= zone.ligneDebut &&
    numeroLigne <= zone.ligneFin &&
    colonne >= zone.colonneDebut &&
    colonne <= zone.colonneFin
  );
}

/** une case fusionnée vers le bas finit avec la dernière plage qu'elle couvre
 * @param {Map<number, PlageEntiere>} plages @param {number} numeroLigne @param {ZoneFusionnee|undefined} fusion
 * @param {string} fin @returns {string} */
function finDeLaCase(plages, numeroLigne, fusion, fin) {
  if (!fusion) return fin;
  for (const [numeroFin, plageFin] of plages)
    if (numeroFin > numeroLigne && numeroFin <= fusion.ligneFin) fin = plageFin.fin;
  return fin;
}

/** un créneau lu dans une case : sa matière et son icône sont devinées d'après le titre (marquées à confirmer)
 * @param {ActiviteDeLaCase} caseLue @returns {CreneauImporte} */
function creneauDevine(caseLue) {
  const typeDevine = devinerType(caseLue.titre);
  return {
    debut: caseLue.debut,
    fin: caseLue.fin,
    titre: caseLue.titre,
    type: typeDevine.type,
    icone: typeDevine.icone,
    detail: caseLue.detail,
    _devine: { type: true, icone: true, presence: true },
  };
}

/* la colonne voisine des horaires donne les fins (« Début », « Fin ») quand la moitié des lignes au moins y ont une
   heure seule, comme dans la colonne des horaires ; -1 sinon */
/** @param {LignesDeFeuille} lignes @param {number} ligneEntete @param {number} colonneHeures @param {number} premiere
 *  @param {number} max @param {function(number, number): ?string} seule */
function colonneDesFins(lignes, ligneEntete, colonneHeures, premiere, max, seule) {
  let nombrePlages = 0;
  for (let numeroLigne = ligneEntete + 1; numeroLigne < lignes.length; numeroLigne++)
    if (seule(numeroLigne, colonneHeures) && seule(numeroLigne, colonneHeures + 1)) nombrePlages++;
  return colonneHeures + 1 < premiere && nombrePlages >= max / 2 ? colonneHeures + 1 : -1;
}

/** La lecture d'une grille (membres de EdtXlsx) ; « satisfies » vérifie les membres, et leur « this » est EdtXlsx entier. */
EdtXlsx.declarerPartie(
  /** @satisfies {MembresDeLaGrille & ThisType<EdtXlsxEntier>} */ ({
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
      return { debut, fin, i: /** @type {number} */ (trouve.index), n: trouve[0].length };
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
      return texte.replace(/[\p{L}\d]+(?:['’][\p{L}\d]+)*/gu, (/** @type {string} */ w) => {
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
      /** @type {ActiviteDeCase[]} */
      const out = [];
      /** @type {?ActiviteDeCase} */
      let courant = null;
      /** Sépare le titre d'une activité de son détail. @param {ActiviteDeCase} creneau @param {string} texte */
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
        (activite, indice) =>
          (activite.debut = activite.plage?.debut || (indice ? out[indice - 1].fin : debut) || debut)
      );
      out.forEach((activite, indice) => {
        activite.fin = activite.plage?.fin || out[indice + 1]?.plage?.debut || fin;
        if (indice < out.length - 1 && !out[indice + 1].plage) out[indice + 1].debut = activite.fin;
      });
      /* chaque activité a maintenant son début et sa fin (au pire ceux de la case) */
      return /** @type {Array<ActiviteDeCase & {debut: string, fin: string}>} */ (out)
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
      const { ligneEntete, colonnes } = entete;
      const premiere = Math.min(...Object.keys(colonnes).map(Number));
      const { colonneHeures, max } = this.grilleColonneHeures(lignes, ligneEntete, premiere);
      if (colonneHeures < 0) return null;
      const plages = this.grillePlages(lignes, ligneEntete, colonneHeures, premiere, max);
      const alertes = /** @type {AlerteDeLecture[]} */ ([]),
        jours = /** @type {Object<string, CreneauImporte[]>} */ ({});
      for (const [colonneTexte, j] of Object.entries(colonnes)) {
        for (const [numeroLigne, creneauHeures] of plages)
          for (const creneauDeLaCase of this.creneauxDeLaCase(
            lignes,
            plages,
            numeroLigne,
            +colonneTexte,
            creneauHeures
          ))
            (jours[j] ||= []).push(creneauDevine(creneauDeLaCase));
      }
      if (!Object.keys(jours).length) return null;
      this.chevauchements(jours, feuille, alertes);
      return { version: 2, source: "xlsx", format: "grille", feuille, jours, variantes: null, types: null, alertes };
    },
    /** Les activités écrites dans la case d'un jour et d'une plage (aucune si la case est vide ou suit une fusion). */
    creneauxDeLaCase(lignes, plages, numeroLigne, colonne, creneauHeures) {
      const fusion = (lignes.fusions || []).find(zoneFusionnee => dansLaFusion(zoneFusionnee, numeroLigne, colonne));
      if (fusion && fusion.ligneDebut !== numeroLigne) return []; // suite d'une case fusionnée vers le bas : déjà lue
      const cellule = fusion ? lignes[fusion.ligneDebut]?.[fusion.colonneDebut] : lignes[numeroLigne]?.[colonne];
      if (cellule == null || String(cellule).trim() === "") return [];
      const fin = finDeLaCase(plages, numeroLigne, fusion, creneauHeures.fin);
      return this.caseGrille(String(cellule), creneauHeures.debut, fin);
    },
    /* les plages, ligne par ligne ; une heure seule finit à l'heure de la colonne voisine (« Début », « Fin »), sinon au
     début de la ligne suivante */
    grillePlages(lignes, ligneEntete, colonneHeures, premiere, max) {
      /* l'heure seule écrite dans une case (null si la case a une plage entière ou rien) */
      const seule = (/** @type {number} */ numeroLigne, /** @type {number} */ colonne) => {
        const creneauHeures = this.plage(lignes[numeroLigne]?.[colonne]);
        return creneauHeures && !creneauHeures.fin ? creneauHeures.debut : null;
      };
      const colonneFin = colonneDesFins(lignes, ligneEntete, colonneHeures, premiere, max, seule);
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
  })
);
