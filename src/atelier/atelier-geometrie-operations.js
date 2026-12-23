/* Atelier, géométrie des opérations posées : où va chaque chiffre d'une addition, d'une soustraction, d'une multiplication
   ou d'une division posée, la taille de ses rangées de retenues, et la case touchée d'un tableau.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js.
   Données : rien ne s'enregistre ici : des mesures calculées sur les éléments d'une fiche (posées en millimètres).
   Accroches : ajoute ses membres à Atelier (declarerPartie).
   Pourquoi ainsi : les quatre opérations partagent la même grille de cases ; les mesures qui servent aussi aux tableaux
     (colonnes, alignement, case touchée) restent avec elles. */

import { Atelier } from "./atelier.js";

const PARTIE_DES_OPERATIONS_POSEES = {
  /* opération posée : où va chaque chiffre. Colonnes de cases (la 1re pour le signe), une rangée de retenues facultative
     (rangée 0, plus basse). + et − : virgules alignées ; × : nombres calés à droite (produits partiels si le 2e nombre a
     plusieurs chiffres) ; ÷ : potence, nombres entiers. Le résultat n'est écrit que sur demande (corrigé, exemple). */
  /** @returns {import('./atelier.js').PoseAtelier} */
  poseOp(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const operateur = e.operation || "+",
      /** Sépare un nombre en partie entière et partie décimale. */
      part = (/** @type {string} */ texte) => {
        const [i = "", decimales = ""] = String(texte ?? "")
          .replace(/\s/g, "")
          .replace(".", ",")
          .split(",");
        const chiffresEntiers = i.replace(/\D/g, ""),
          chiffresDecimaux = decimales.replace(/\D/g, "");
        return { i: chiffresEntiers || (chiffresDecimaux ? "0" : ""), decimales: chiffresDecimaux };
      };
    const nombreA = part(e.premier),
      nombreB = part(e.second),
      cases = /** @type {import('./atelier.js').ChiffrePose[]} */ ([]),
      traits = /** @type {import('./atelier.js').TraitPose[]} */ ([]),
      virgules = /** @type {import('./atelier.js').VirgulePose[]} */ ([]),
      rangRetenue = e.ret ? 1 : 0,
      /* pose un chiffre dans la case (colonne, rangée) ; gris : une retenue */
      put = (
        /** @type {number} */ colonne,
        /** @type {number} */ rangee,
        /** @type {string} */ chiffre,
        gris = false
      ) => cases.push({ colonne: colonne, rangee, chiffre, gris });
    /** Écrit un nombre dans les cases, chiffre par chiffre. */
    const ecrire = (
      /** @type {import('./atelier.js').NombrePose} */ n,
      /** @type {number} */ rangee,
      /** @type {number} */ colonneUnites
    ) => {
      [...n.i].reverse().forEach((chiffre, j) => put(colonneUnites - j, rangee, chiffre));
      [...n.decimales].forEach((chiffre, indice) => put(colonneUnites + 1 + indice, rangee, chiffre));
      if (n.decimales) virgules.push({ colonne: colonneUnites, rangee });
    };
    const pose = /** @type {import('./atelier.js').PoseEnCours} */ ({
      operation: operateur,
      premier: nombreA,
      second: nombreB,
      C: cases,
      T: traits,
      V: virgules,
      rangeesRetenue: rangRetenue,
      rangees: 0,
      colonnes: 0,
      de: 0,
      put,
      ecrire,
    });
    if (operateur === "÷") return Atelier.poseDivision(e, pose);
    if (operateur === "×") return Atelier.poseProduit(e, pose);
    return Atelier.poseSomme(e, pose);
  },

  /* division posée : le dividende, le diviseur, la potence ; quotient et reste sur demande */
  /** @returns {import('./atelier.js').PoseAtelier} */
  poseDivision(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {import('./atelier.js').PoseEnCours} */ pose
  ) {
    const {
      premier: nombreA,
      second: nombreB,
      C: cases,
      T: traits,
      V: virgules,
      rangeesRetenue: rangRetenue,
      put,
    } = pose;
    const chiffresA = (nombreA.i + nombreA.decimales).replace(/^0+(?=\d)/, "") || "0",
      chiffresB = (nombreB.i + nombreB.decimales).replace(/^0+(?=\d)/, "") || "0",
      dividende = BigInt(chiffresA),
      diviseur = BigInt(chiffresB),
      quotient = diviseur > 0n ? String(dividende / diviseur) : "",
      resteDivision = diviseur > 0n ? String(dividende % diviseur) : "";
    const longueurA = chiffresA.length,
      longueurQuotient = Math.max(1, quotient.length),
      droite = Math.max(chiffresB.length, longueurQuotient) + 1,
      rangees = rangRetenue + 1 + 2 * longueurQuotient;
    [...chiffresA].forEach((chiffre, j) => put(j, rangRetenue, chiffre));
    [...chiffresB].forEach((chiffre, j) => put(longueurA + 1 + j, rangRetenue, chiffre));
    if (e.avecResultat && quotient) {
      [...quotient].forEach((chiffre, j) => put(longueurA + 1 + j, rangRetenue + 1, chiffre));
      [...resteDivision].reverse().forEach((chiffre, j) => put(longueurA - 1 - j, rangees - 1, chiffre));
    }
    traits.push({ rangee: rangRetenue, debutX: longueurA + 0.5, finX: longueurA + 1 + droite });
    return {
      colonnes: longueurA + 1 + droite,
      rangees,
      rangeesRetenue: rangRetenue,
      C: cases,
      T: traits,
      V: virgules,
      barre: longueurA + 0.5,
      de: 1,
    };
  },

  /* multiplication posée : nombres calés à droite, produits partiels si le 2e nombre a plusieurs chiffres */
  poseProduit(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {import('./atelier.js').PoseEnCours} */ pose
  ) {
    const {
      premier: nombreA,
      second: nombreB,
      C: cases,
      T: traits,
      V: virgules,
      rangeesRetenue: rangRetenue,
      put,
    } = pose;
    // les deux nombres, sans virgule, calés à droite
    const decimalesA = nombreA.decimales.length,
      decimalesB = nombreB.decimales.length,
      chiffresA = (nombreA.i + nombreA.decimales).replace(/^0+(?=\d)/, "") || "0",
      chiffresB = (nombreB.i + nombreB.decimales).replace(/^0+(?=\d)/, "") || "0",
      longueurA = chiffresA.length,
      longueurB = chiffresB.length,
      largeurPose = longueurA + longueurB;
    const brut = (/** @type {string} */ texte, /** @type {number} */ rangee, /** @type {number} */ dec) => {
      [...texte].reverse().forEach((chiffre, j) => put(largeurPose - j, rangee, chiffre));
      if (dec) virgules.push({ colonne: largeurPose - dec, rangee });
    };
    // les nombres, le signe et les traits ; puis, sur demande, les produits partiels et le résultat
    brut(chiffresA, rangRetenue, decimalesA);
    brut(chiffresB, rangRetenue + 1, decimalesB);
    put(0, rangRetenue + 1, "×");
    traits.push({ rangee: rangRetenue + 1, debutX: 0, finX: largeurPose + 1 });
    const rangees = longueurB > 1 ? rangRetenue + 3 + longueurB : rangRetenue + 3;
    if (longueurB > 1) traits.push({ rangee: rangRetenue + 1 + longueurB, debutX: 0, finX: largeurPose + 1 });
    if (e.avecResultat) {
      const multiplicande = BigInt(chiffresA);
      if (longueurB > 1)
        [...chiffresB].reverse().forEach((chiffre, i) => {
          const produitPartiel = String(multiplicande * BigInt(chiffre));
          [...produitPartiel].reverse().forEach((chiffre, j) => put(largeurPose - i - j, rangRetenue + 2 + i, chiffre));
          for (let zero = 0; zero < i; zero++) put(largeurPose - zero, rangRetenue + 2 + i, "0", true);
        });
      const produitTotal = String(multiplicande * BigInt(chiffresB)).padStart(decimalesA + decimalesB + 1, "0");
      brut(produitTotal, rangees - 1, decimalesA + decimalesB);
    }
    return { colonnes: largeurPose + 1, rangees, rangeesRetenue: rangRetenue, C: cases, T: traits, V: virgules, de: 1 };
  },

  /* addition et soustraction posées : virgules alignées, résultat sur demande */
  poseSomme(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {import('./atelier.js').PoseEnCours} */ pose
  ) {
    const {
      operation: operateur,
      premier: nombreA,
      second: nombreB,
      C: cases,
      T: traits,
      V: virgules,
      rangeesRetenue: rangRetenue,
      put,
      ecrire,
    } = pose;
    const nombreDecimales = Math.max(nombreA.decimales.length, nombreB.decimales.length),
      nombreEntiers = Math.max(nombreA.i.length, nombreB.i.length) + (operateur === "+" ? 1 : 0);
    // les deux nombres sont calés sur la colonne des unités : les virgules s'alignent d'elles-mêmes
    ecrire(nombreA, rangRetenue, nombreEntiers);
    ecrire(nombreB, rangRetenue + 1, nombreEntiers);
    // le signe dans la première colonne, puis le trait sous le deuxième nombre
    put(0, rangRetenue + 1, operateur === "−" || operateur === "-" ? "−" : "+");
    traits.push({ rangee: rangRetenue + 1, debutX: 0, finX: nombreEntiers + nombreDecimales + 1 });
    // résultat sur demande seulement (corrigé) ; calculé en nombres entiers (BigInt) pour éviter les erreurs d'arrondi des décimaux
    if (e.avecResultat) {
      const k = 10n ** BigInt(nombreDecimales),
        ent = (/** @type {import('./atelier.js').NombrePose} */ n) =>
          BigInt(n.i || "0") * k + BigInt((n.decimales + "0".repeat(nombreDecimales)).slice(0, nombreDecimales) || "0"),
        resultatEntier = operateur === "+" ? ent(nombreA) + ent(nombreB) : ent(nombreA) - ent(nombreB);
      // un résultat négatif (soustraction impossible) n'est pas écrit
      if (resultatEntier >= 0n) {
        const texteResultat = String(resultatEntier).padStart(nombreDecimales + 1, "0");
        ecrire(
          {
            i: nombreDecimales ? texteResultat.slice(0, -nombreDecimales) : texteResultat,
            decimales: nombreDecimales ? texteResultat.slice(-nombreDecimales) : "",
          },
          rangRetenue + 2,
          nombreEntiers
        );
      }
    }
    // la mise en page : une colonne de signe ; la rangée des retenues (si demandée), deux nombres et le résultat
    return {
      colonnes: nombreEntiers + nombreDecimales + 1,
      rangees: rangRetenue + 3,
      rangeesRetenue: rangRetenue,
      C: cases,
      T: traits,
      V: virgules,
      de: 1,
    };
  },

  /* la hauteur de la bande des retenues, au-dessus des rangées (aucune sans retenue) */
  /** @returns {number} */
  hauteurDesRetenues: (/** @type {import('./atelier.js').PoseAtelier} */ pose, /** @type {number} */ cote) =>
    pose.rangeesRetenue ? cote * 0.55 : 0,
  /** @returns {number} */
  hOp: (/** @type {import('./atelier.js').PoseAtelier} */ pose, /** @type {number} */ cote) =>
    Atelier.hauteurDesRetenues(pose, cote) + (pose.rangees - pose.rangeesRetenue) * cote,
  /* l'ordonnée (mm) d'une rangée de l'opération : les retenues sont en haut, dans leur bande, puis une rangée par case */
  /** @returns {number} */
  yOp: (
    /** @type {import('./atelier.js').PoseAtelier} */ pose,
    /** @type {number} */ cote,
    /** @type {number} */ rangee
  ) =>
    rangee < pose.rangeesRetenue ? 0 : Atelier.hauteurDesRetenues(pose, cote) + (rangee - pose.rangeesRetenue) * cote,

  /* tableau : bords gauches des colonnes (mm), la première pouvant être plus large */
  /** @returns {number[]} */
  colonnesDuTableau: (/** @type {import('./atelier.js').ElementAtelier} */ e) => {
    const largeurCol1 = +e.largeurPremiereColonne || 1,
      unite = e.w / (largeurCol1 + e.colonnes - 1),
      x = [0];
    for (let k = 0; k < e.colonnes; k++) x.push(x[k] + (k === 0 ? largeurCol1 : 1) * unite);
    return x;
  },

  /* alignement d'une case : le sien, sinon celui du tableau (la 1re ligne en titre reste centrée) */
  AL: /** @type {Record<string, string>} */ ({
    gauche: "left",
    centre: "center",
    droite: "right",
    justifie: "justify",
  }),

  /* l'alignement (valeur CSS) d'une case : le sien, sinon celui du tableau */
  /** @returns {string} */
  alignCase: (
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number} */ rangee,
    /** @type {number} */ k
  ) =>
    Atelier.AL[/** @type {string} */ (e.als?.[rangee + "," + k])] ||
    (e.entete && rangee === 0 ? "center" : Atelier.AL[e.aligne] || "center"),

  /* la case touchée d'un tableau ou d'une opération (réglée par le ruban) : sa place en mm dans l'objet */
  /** @returns {Rectangle} */
  caseGeo(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number} */ rangee,
    /** @type {number} */ colonne
  ) {
    if (e.type === "tableau") {
      const x = Atelier.colonnesDuTableau(e),
        hauteurLigne = e.h / /** @type {number} */ (e.lignes);
      return { x: x[colonne], y: rangee * hauteurLigne, w: x[colonne + 1] - x[colonne], h: hauteurLigne };
    }
    const pose = Atelier.poseOp(e);
    return {
      x: colonne * e.tailleCase,
      y: Atelier.yOp(pose, e.tailleCase, rangee),
      w: e.tailleCase,
      h: rangee < pose.rangeesRetenue ? e.tailleCase * 0.55 : e.tailleCase,
    };
  },

  /** Donne la zone des cases choisies (case, ligne ou colonne). @returns {Rectangle} */
  zoneCases(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const touchee = /** @type {import('./atelier-gestes.js').CaseTouchee} */ (Atelier.caseAct),
      caseActive = Atelier.caseGeo(e, touchee.rangee, touchee.colonne);
    if (Atelier.portee === "case") return caseActive;
    const pose = e.type === "operation" ? Atelier.poseOp(e) : null;
    if (Atelier.portee === "ligne") {
      const departX = pose ? pose.de * e.tailleCase : 0;
      return { ...caseActive, x: departX, w: e.w - departX };
    }
    return { ...caseActive, y: 0, h: e.h };
  },
};
Atelier.declarerPartie(PARTIE_DES_OPERATIONS_POSEES);
/** Les membres des opérations posées (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DES_OPERATIONS_POSEES} MembresDeLaGeometrieDesOperations */
