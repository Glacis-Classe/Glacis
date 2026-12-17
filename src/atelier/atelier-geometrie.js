/* Atelier, géométrie : ce que mesure chaque type d'élément et où va chaque chose à l'intérieur.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js (esc), coeur/monnaie-images.js,
     imagier.js et banque.js.
   Données : rien ne s'enregistre ici : des tables fixes (types d'éléments et leurs réglages de départ, teintes, billets et
     pièces) et des mesures calculées sur les éléments d'une fiche (opération posée, étiquettes, relier, graphique…).
   Accroches : ajoute ses membres à Atelier (declarerPartie). */
import { Atelier } from "./atelier.js";
import { AtelierBanque } from "./banque.js";
import { Imagier } from "./imagier.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { esc } from "../coeur/page.js";

Atelier.declarerPartie({
  TYPES: {
    texte: {
      nom: "Texte",
      w: 88,
      h: 8,
      base: {
        texte: "Texte",
        taille: 13,
        interligne: 1.25,
        gras: false,
        italique: false,
        souligne: false,
        couleur: Atelier.COUL[0],
        numero: 0,
      },
    },
    consigne: {
      nom: "Consigne",
      w: 120,
      h: 8,
      base: {
        texte: "Écris les nombres.",
        taille: 13,
        interligne: 1.25,
        gras: true,
        italique: false,
        souligne: false,
        couleur: Atelier.COUL[0],
        numero: 1,
      },
    },
    seyes: { nom: "Lignes Seyès", w: 120, h: 32, base: { pas: 2, style: "pointille", vert: true, lignes: [] } },
    droite: { nom: "Droite graduée", w: 128, h: 16, base: { de: 0, jusqua: 10, pas: 1, etiq: 1, vides: "" } },
    tabnombres: { nom: "Tableau des nombres", w: 80, h: 24, base: { de: 0, lignes: 3, vides: "" } },
    numeration: { nom: "Tableau de numération", w: 48, h: 24, base: { rangs: "cdu", lignes: 2, couleurs: true } },
    balance: { nom: "Balance", w: 60, h: 36, base: { gauche: "8 + 5", droite: "13", etat: "equilibre" } },
    figure: { nom: "Figure", w: 40, h: 40, base: { forme: "carre", cotes: true } },
    quadrillage: { nom: "Quadrillage", w: 60, h: 40, base: { pas: 10 } },
    image: { nom: "Image", w: 60, h: 40, base: { src: "", ratio: 1.5, prop: true, enNoirEtBlanc: false } },
    /* tableau libre, opération posée, zone de réponse, schéma en barres */
    tableau: {
      nom: "Tableau",
      w: 96,
      h: 24,
      base: {
        lignes: 3,
        colonnes: 3,
        entete: true,
        titres1: false,
        largeurPremiereColonne: 1,
        taille: 12,
        aligne: "centre",
        cases: [],
      },
    },
    operation: {
      nom: "Opération posée",
      w: 42,
      h: 30,
      base: {
        operation: "+",
        premier: "46",
        second: "37",
        tailleCase: 6,
        ret: true,
        grille: true,
        avecResultat: false,
        colonnes: 0,
      },
    },
    reponse: {
      nom: "Zone de réponse",
      w: 120,
      h: 10,
      base: { forme: "lignes", label: "Réponse :", n: 1, esp: 10, style: "pointille", nbc: 3 },
    },
    barres: {
      nom: "Schéma en barres",
      w: 120,
      h: 17,
      base: { modele: "parties", parts: "5 ; 3", total: "?", haut: "12", bas: "7", ecart: "?", nbp: 4, part: "?" },
    },
    /* matériel de numération, horloge, monnaie, fractions */
    materiel: {
      nom: "Matériel",
      w: 60,
      h: 30,
      base: { modele: "base10", centaines: 1, dizaines: 3, unites: 4, n: 7, cote: 3 },
    },
    horloge: {
      nom: "Horloge",
      w: 40,
      h: 40,
      base: { heure: "3:00", aiguilles: true, chiffres: true, minutes: false, numerique: "aucun" },
    },
    monnaie: { nom: "Monnaie", w: 90, h: 26, base: { valeurs: "2 € ; 1 € ; 50 c ; 5 €", billets: 0.4 } },
    fraction: {
      nom: "Fraction",
      w: 80,
      h: 12,
      base: { modele: "bande", n: 4, partsColoriees: 1, unites: 2, vides: "" },
    },
    /* dessin de l'imagier, relier, étiquettes, frise, graphique, cases sons */
    dessin: {
      nom: "Dessin",
      w: 24,
      h: 24,
      base: { nom: "chat", enNoirEtBlanc: false, mot: "", cadre: false, taille: 14 },
    },
    relier: {
      nom: "Relier",
      w: 120,
      h: 42,
      base: {
        gauche: "chat ; lune ; vélo",
        droite: "vélo ; chat ; lune",
        dessinsAGauche: true,
        dessinsADroite: false,
        taille: 15,
        pas: 14,
      },
    },
    etiquettes: { nom: "Étiquettes", w: 120, h: 12, base: { mots: "le ; chat ; dort", style: "decouper", taille: 16 } },
    frise: {
      nom: "Frise",
      w: 160,
      h: 16,
      base: {
        modele: "segments",
        cases: "matin ; midi ; après-midi ; soir",
        vides: "",
        bornes: "",
        de: 2000,
        jusqua: 2026,
        pas: 1,
        etiq: 5,
        evenements: "",
        taille: 12,
      },
    },
    graphique: {
      nom: "Graphique",
      w: 100,
      h: 60,
      base: {
        donnees: "lundi : 3 ; mardi : 5 ; jeudi : 2 ; vendredi : 4",
        modele: "barres",
        vides: "",
        max: 0,
        pas: 0,
        titre: "",
        taille: 11,
      },
    },
    sons: { nom: "Cases sons", w: 30, h: 9, base: { n: 3, caseColoriee: 0, forme: "cases" } },
    icone: { nom: "Icône", w: 6, h: 6, base: { i: "ecris", couleur: Atelier.COUL[0] } },
  },

  APERCU: {
    texte: '<path d="M5 6h14M12 6v13" stroke-width="2.2"/>',
    consigne: '<circle cx="6" cy="12" r="3.5" fill="currentColor" stroke="none"/><path d="M12 10h8M12 14h6"/>',
    seyes:
      '<path d="M3 6h18M3 9h18M3 12h18M3 15h18" stroke-width=".7"/><path d="M3 18h18" stroke-width="1.6"/><path d="M8 4v16M14 4v16" stroke-width=".7"/>',
    droite: '<path d="M2 12h20M19 9l3 3-3 3M5 9v6M10 9v6M15 9v6"/>',
    tabnombres: '<path d="M3 5h18v14H3zM3 9.7h18M3 14.3h18M7.5 5v14M12 5v14M16.5 5v14" stroke-width="1.1"/>',
    numeration: '<path d="M3 4h18v16H3zM9 4v16M15 4v16M3 9h18" stroke-width="1.2"/>',
    balance: '<path d="M12 5v13M7 20h10M4 8h16M4 8l-2 6h4zM20 8l-2 6h4z"/>',
    figure: '<path d="M4 20V10h10v10z"/><circle cx="16.5" cy="7.5" r="4"/>',
    quadrillage: '<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18" stroke-width="1.1"/>',
    tableau:
      '<path d="M3 5h18v4.5H3z" fill="currentColor" opacity=".3" stroke="none"/><path d="M3 5h18v14H3zM3 9.5h18M3 14.2h18M9 5v14M15 5v14" stroke-width="1.1"/>',
    operation: '<path d="M4 11.5h4M6 9.5v4M10.5 6.5h8M10.5 11.5h8M4 15.5h16M10.5 19.5h8" stroke-width="1.5"/>',
    materiel:
      '<rect x="2.5" y="4" width="10" height="10"/>' +
      '<path d="M2.5 7.3h10M2.5 10.6h10M5.8 4v10M9.1 4v10" stroke-width=".7"/>' +
      '<rect x="15" y="4" width="2.6" height="10"/><rect x="19.4" y="11.4" width="2.6" height="2.6"/>',
    horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.8 2.2"/>',
    monnaie: '<circle cx="7.5" cy="14.5" r="5"/><rect x="11.5" y="5" width="10" height="7" rx="1"/>',
    dessin:
      '<path d="M12 7.5c-2-2-7.5-1.2-7.5 4 0 5 3.4 9 7.5 8.2 4.1.8 7.5-3.2 7.5-8.2 0-5.2-5.5-6-7.5-4z"/><path d="M12 7.5c0-2 1-3.3 2.4-4.3"/>',
    relier:
      '<circle cx="5" cy="6" r="1.6" fill="currentColor"/><circle cx="19" cy="18" r="1.6" fill="currentColor"/>' +
      '<circle cx="5" cy="18" r="1.6" fill="currentColor"/><circle cx="19" cy="6" r="1.6" fill="currentColor"/>' +
      '<path d="M6.6 6.9l10.8 10.2M6.6 17.1l10.8-10.2"/>',
    etiquettes:
      '<rect x="2.5" y="7" width="8.5" height="10" rx="1" stroke-dasharray="1.6 1.2"/><rect x="13" y="7" width="8.5" height="10" rx="1" stroke-dasharray="1.6 1.2"/>',
    frise: '<path d="M2 8.5h16.5l3.5 3.5-3.5 3.5H2z"/><path d="M8 8.5v7M13.5 8.5v7"/>',
    graphique:
      '<path d="M3.5 3v17.5H21"/><rect x="6.5" y="12" width="3.2" height="8.5"/><rect x="11.5" y="6.5" width="3.2" height="14"/><rect x="16.5" y="10" width="3.2" height="10.5"/>',
    sons: '<rect x="2.5" y="8" width="5.5" height="8"/><rect x="9.25" y="8" width="5.5" height="8" fill="currentColor" opacity=".3"/><rect x="16" y="8" width="5.5" height="8"/>',
    fraction:
      '<path d="M12 12V3a9 9 0 0 1 9 9z" fill="currentColor" opacity=".3" stroke="none"/><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
    reponse: '<path d="M3 8.5h4.5" stroke-width="2"/><path d="M9.5 9h11.5M3 16h18" stroke-dasharray="1.4 1.8"/>',
    barres:
      '<path d="M3 8.5V6.5h18v2" stroke-width="1"/><rect x="3" y="11" width="11" height="7"/><rect x="14" y="11" width="7" height="7"/>',
    image:
      '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.5" r="1.7"/><path d="M4 17l5-5 3.5 3.5 3-3L20 17"/>',
  },

  /* opération posée : où va chaque chiffre. Colonnes de cases (la 1re pour le signe), une rangée de retenues facultative
     (rangée 0, plus basse). + et − : virgules alignées ; × : nombres calés à droite (produits partiels si le 2e nombre a
     plusieurs chiffres) ; ÷ : potence, nombres entiers. Le résultat n'est écrit que sur demande (corrigé, exemple). */
  poseOp(e) {
    const operateur = e.operation || "+",
      /** Sépare un nombre en partie entière et partie décimale. */
      part = texte => {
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
      cases = [],
      traits = [],
      virgules = [],
      rangRetenue = e.ret ? 1 : 0,
      put = (colonne, row, chiffre, gris) => cases.push({ col: colonne, row, chiffre: chiffre, gris });
    /** Écrit un nombre dans les cases, chiffre par chiffre. */
    const ecrire = (n, row, colonneUnites) => {
      [...n.i].reverse().forEach((chiffre, j) => put(colonneUnites - j, row, chiffre));
      [...n.decimales].forEach((chiffre, indice) => put(colonneUnites + 1 + indice, row, chiffre));
      if (n.decimales) virgules.push({ col: colonneUnites, row });
    };
    const pose = {
      operation: operateur,
      premier: nombreA,
      second: nombreB,
      C: cases,
      T: traits,
      V: virgules,
      rangeesRetenue: rangRetenue,
      put,
      ecrire,
    };
    if (operateur === "÷") return Atelier.poseDivision(e, pose);
    if (operateur === "×") return Atelier.poseProduit(e, pose);
    return Atelier.poseSomme(e, pose);
  },

  /* division posée : le dividende, le diviseur, la potence ; quotient et reste sur demande */
  poseDivision(e, pose) {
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
      rows = rangRetenue + 1 + 2 * longueurQuotient;
    [...chiffresA].forEach((chiffre, j) => put(j, rangRetenue, chiffre));
    [...chiffresB].forEach((chiffre, j) => put(longueurA + 1 + j, rangRetenue, chiffre));
    if (e.avecResultat && quotient) {
      [...quotient].forEach((chiffre, j) => put(longueurA + 1 + j, rangRetenue + 1, chiffre));
      [...resteDivision].reverse().forEach((chiffre, j) => put(longueurA - 1 - j, rows - 1, chiffre));
    }
    traits.push({ row: rangRetenue, debutX: longueurA + 0.5, finX: longueurA + 1 + droite });
    return {
      cols: longueurA + 1 + droite,
      rows,
      rangeesRetenue: rangRetenue,
      C: cases,
      T: traits,
      V: virgules,
      barre: longueurA + 0.5,
      de: 1,
    };
  },

  /* multiplication posée : nombres calés à droite, produits partiels si le 2e nombre a plusieurs chiffres */
  poseProduit(e, pose) {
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
    const brut = (texte, row, dec) => {
      [...texte].reverse().forEach((chiffre, j) => put(largeurPose - j, row, chiffre));
      if (dec) virgules.push({ col: largeurPose - dec, row });
    };
    // les nombres, le signe et les traits ; puis, sur demande, les produits partiels et le résultat
    brut(chiffresA, rangRetenue, decimalesA);
    brut(chiffresB, rangRetenue + 1, decimalesB);
    put(0, rangRetenue + 1, "×");
    traits.push({ row: rangRetenue + 1, debutX: 0, finX: largeurPose + 1 });
    const rows = longueurB > 1 ? rangRetenue + 3 + longueurB : rangRetenue + 3;
    if (longueurB > 1) traits.push({ row: rangRetenue + 1 + longueurB, debutX: 0, finX: largeurPose + 1 });
    if (e.avecResultat) {
      const multiplicande = BigInt(chiffresA);
      if (longueurB > 1)
        [...chiffresB].reverse().forEach((chiffre, i) => {
          const produitPartiel = String(multiplicande * BigInt(chiffre));
          [...produitPartiel].reverse().forEach((chiffre, j) => put(largeurPose - i - j, rangRetenue + 2 + i, chiffre));
          for (let zero = 0; zero < i; zero++) put(largeurPose - zero, rangRetenue + 2 + i, "0", true);
        });
      const produitTotal = String(multiplicande * BigInt(chiffresB)).padStart(decimalesA + decimalesB + 1, "0");
      brut(produitTotal, rows - 1, decimalesA + decimalesB);
    }
    return { cols: largeurPose + 1, rows, rangeesRetenue: rangRetenue, C: cases, T: traits, V: virgules, de: 1 };
  },

  /* addition et soustraction posées : virgules alignées, résultat sur demande */
  poseSomme(e, pose) {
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
    traits.push({ row: rangRetenue + 1, debutX: 0, finX: nombreEntiers + nombreDecimales + 1 });
    // résultat sur demande seulement (corrigé) ; calculé en nombres entiers (BigInt) pour éviter les erreurs d'arrondi des décimaux
    if (e.avecResultat) {
      const k = 10n ** BigInt(nombreDecimales),
        ent = n =>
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
      cols: nombreEntiers + nombreDecimales + 1,
      rows: rangRetenue + 3,
      rangeesRetenue: rangRetenue,
      C: cases,
      T: traits,
      V: virgules,
      de: 1,
    };
  },

  /* la hauteur de la bande des retenues, au-dessus des rangées (aucune sans retenue) */
  hauteurDesRetenues: (pose, cote) => (pose.rangeesRetenue ? cote * 0.55 : 0),
  hOp: (pose, cote) => Atelier.hauteurDesRetenues(pose, cote) + (pose.rows - pose.rangeesRetenue) * cote,
  yOp: (pose, cote, row) =>
    row < pose.rangeesRetenue ? 0 : Atelier.hauteurDesRetenues(pose, cote) + (row - pose.rangeesRetenue) * cote,

  /* tableau : bords gauches des colonnes (mm), la première pouvant être plus large */
  colsTab: e => {
    const largeurCol1 = +e.largeurPremiereColonne || 1,
      unite = e.w / (largeurCol1 + e.colonnes - 1),
      x = [0];
    for (let k = 0; k < e.colonnes; k++) x.push(x[k] + (k === 0 ? largeurCol1 : 1) * unite);
    return x;
  },

  /* alignement d'une case : le sien, sinon celui du tableau (la 1re ligne en titre reste centrée) */
  AL: { gauche: "left", centre: "center", droite: "right", justifie: "justify" },

  alignCase: (e, rangee, k) =>
    Atelier.AL[e.als?.[rangee + "," + k]] || (e.entete && rangee === 0 ? "center" : Atelier.AL[e.aligne] || "center"),

  /* la case touchée d'un tableau ou d'une opération (réglée par le ruban) : sa place en mm dans l'objet */
  caseGeo(e, rangee, colonne) {
    if (e.type === "tableau") {
      const x = Atelier.colsTab(e),
        hauteurLigne = e.h / e.lignes;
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

  /** Donne la zone des cases choisies (case, ligne ou colonne). */
  zoneCases(e) {
    const caseActive = Atelier.caseGeo(e, Atelier.caseAct.rangee, Atelier.caseAct.colonne);
    if (Atelier.portee === "case") return caseActive;
    const pose = e.type === "operation" ? Atelier.poseOp(e) : null;
    if (Atelier.portee === "ligne") {
      const departX = pose ? pose.de * e.tailleCase : 0;
      return { ...caseActive, x: departX, w: e.w - departX };
    }
    return { ...caseActive, y: 0, h: e.h };
  },

  /* largeur (mm) de l'étiquette d'une zone de réponse */
  /* listes « a ; b ; c », largeur d'un texte (mm), couleurs douces des frises et graphiques */
  liste: texte =>
    String(texte || "")
      .split(";")
      .map(morceau => morceau.trim())
      .filter(Boolean),

  largeurTexte: (texte, corps, gras = false) => {
    Atelier.c2d.font = `${gras ? "700 " : ""}${(corps * 96) / 72}px "Glacis Lecture", sans-serif`;
    return Atelier.c2d.measureText(String(texte)).width / Atelier.PX;
  },

  PASTEL: ["#dbe5fb", "#fde2c4", "#d4f2d9", "#fbd9e1", "#e8dcfb", "#fff3a3"],

  txtSvg: (x, y, texte, taillePolice, plus = "") =>
    `<text x="${x}" y="${y}" font-size="${taillePolice}" font-family="Glacis Lecture" ${plus}>${esc(texte)}</text>`,

  /* un mot ou son dessin (s'il est dans l'imagier) : centré verticalement sur y */
  itemRelier: (texte, image, x, y, tailleImage, taillePolice) => {
    const k = image && Imagier.trouver(texte);
    return k
      ? `<svg x="${x}" y="${y - tailleImage / 2}" width="${tailleImage}" height="${tailleImage}" viewBox="0 0 100 100">${Imagier.svg(k)}</svg>`
      : Atelier.txtSvg(x, y + taillePolice * 0.35, texte, taillePolice);
  },

  /** Calcule la largeur de la colonne la plus large d'un exercice « relier ». */
  colRelier: (liste, image, tailleImage, corps) =>
    Math.max(
      0,
      ...liste.map(texte => (image && Imagier.trouver(texte) ? tailleImage : Atelier.largeurTexte(texte, corps)))
    ),

  /** Place les étiquettes à découper, ligne après ligne. */
  placerEtiq(e) {
    const corps = +e.taille || 16,
      taillePolice = corps * 0.3528,
      hauteurLigne = Math.round(taillePolice * 2.1 * 10) / 10,
      items = [];
    let x = 0,
      y = 0;
    for (const mot of Atelier.liste(e.mots)) {
      const w = Math.min(e.w, Atelier.largeurTexte(mot, corps) + 5);
      if (x > 0 && x + w > e.w + 0.01) {
        x = 0;
        y += hauteurLigne + 3;
      }
      items.push({ mot: mot, x, y, w });
      x += w + 3;
    }
    return {
      items: items,
      hauteurLigne: hauteurLigne,
      taillePolice: taillePolice,
      h: items.length ? y + hauteurLigne : hauteurLigne,
    };
  },

  /* graphique : « lundi : 3 ; mardi : 5 », graduation « ronde » (1, 2, 5, 10…) */
  donneesGraph: texte =>
    Atelier.liste(texte).map(ligne => {
      const trouve = ligne.match(/^(.*?)\s*:\s*(-?[\d.,]+)\s*$/);
      return trouve
        ? { nom: trouve[1].trim(), valeur: Math.max(0, parseFloat(trouve[2].replace(",", ".")) || 0) }
        : { nom: ligne, valeur: 0 };
    }),

  /** Calcule l'échelle du graphique (maximum et pas). */
  echelleGraph(e, donnees) {
    const maximum = Math.max(1, ...donnees.map(donnee => donnee.valeur)),
      pas =
        +e.pas > 0
          ? +e.pas
          : [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(
              pasPossible => maximum / pasPossible <= 10
            ) || 10000;
    return { pas, max: +e.max > 0 ? +e.max : Math.ceil(maximum / pas) * pas };
  },

  /* frise datée : « 1969 : la Lune ; 1789 : ? » */
  evenements: texte =>
    Atelier.liste(texte)
      .map(ligne => {
        const trouve = ligne.match(/^\s*(-?\d+)\s*:\s*(.*)$/);
        return trouve ? { annee: +trouve[1], texte: trouve[2].trim() } : null;
      })
      .filter(Boolean)
      .sort((premier, second) => premier.annee - second.annee),

  annee: valeur => (valeur < 0 ? "−" + Math.abs(valeur) : String(valeur)),

  /** Calcule la largeur de la plus longue étiquette. */
  largeurEtiquette: e => {
    if (!e.label) return 0;
    Atelier.c2d.font = `${(13 * 96) / 72}px "Glacis Lecture", sans-serif`;
    return Math.ceil(Atelier.c2d.measureText(e.label).width / Atelier.PX) + 2;
  },

  /* schéma en barres : longueurs proportionnelles aux nombres donnés ; « ? » (ce qu'on cherche) prend ce qui reste */
  valeurBarre: texte => {
    const valeur = AtelierBanque.valeur(texte);
    return valeur !== null && valeur > 0 ? valeur : null;
  },

  TEINTES: ["#dbe5fb", "#fde4cf", "#d8efe0", "#ece3fb"],

  /* nombres d'une liste (espaces ou « ; »), décimaux à virgule permis : « 2,5 7 » → [2.5, 7] */
  valeurs: texte =>
    String(texte ?? "")
      .split(/[\s;]+/)
      .map(morceau => parseFloat(morceau.replace(",", ".")))
      .filter(Number.isFinite),

  /* matériel de numération : cadres de dix, jetons groupés par 5, plaques-barres-cubes (couleurs du tableau de numération) */
  geoMat(e) {
    const cote = e.cote,
      pieces = [];
    // cadres de dix (2 rangées de 5 cases), rangés deux par ligne ; les n premières cases sont pleines
    if (e.modele === "cadres") {
      const nombreCadres = Math.max(1, Math.ceil(e.n / 10)),
        colonne = Math.min(nombreCadres, 2),
        ligne = Math.ceil(nombreCadres / 2);
      for (let cadre = 0; cadre < nombreCadres; cadre++)
        for (let i = 0; i < 10; i++)
          pieces.push({
            k: "case",
            x: (cadre % 2) * (5 * cote + 3) + (i % 5) * cote,
            y: Math.floor(cadre / 2) * (2 * cote + 3) + Math.floor(i / 5) * cote,
            plein: cadre * 10 + i < e.n,
          });
      return { P: pieces, w: colonne * 5 * cote + (colonne - 1) * 3, h: ligne * 2 * cote + (ligne - 1) * 3 };
    }
    // jetons : dix par rangée, en deux groupes de cinq séparés par un espace
    if (e.modele === "jetons") {
      const pasJeton = cote * 1.3,
        x = i => (i % 10) * pasJeton + (i % 10 >= 5 ? cote * 0.8 : 0);
      for (let i = 0; i < e.n; i++) pieces.push({ k: "jeton", x: x(i), y: Math.floor(i / 10) * pasJeton });
      const n = Math.max(1, Math.min(e.n, 10));
      return { P: pieces, w: x(n - 1) + cote, h: Math.max(1, Math.ceil(e.n / 10)) * pasJeton - (pasJeton - cote) };
    }
    // plaques (centaines), barres (dizaines) puis cubes (unités), de gauche à droite
    let x = 0;
    for (let i = 0; i < e.centaines; i++) {
      pieces.push({ k: "plaque", x, y: 0 });
      x += 10 * cote + 2;
    }
    for (let i = 0; i < e.dizaines; i++) {
      pieces.push({ k: "barre", x, y: 0 });
      x += cote + 1.2;
    }
    if (e.unites) x += e.dizaines ? 1 : 0;
    // les cubes s'empilent par colonnes de cinq, posées au bas de la hauteur d'une plaque
    for (let i = 0; i < e.unites; i++)
      pieces.push({
        k: "cube",
        x: x + Math.floor(i / 5) * (cote + 1),
        y: 10 * cote - ((i % 5) + 1) * (cote + 0.6) + 0.6,
      });
    // la largeur s'arrête au dernier objet posé, sans l'espace qui le suit
    if (e.unites) x += Math.ceil(e.unites / 5) * (cote + 1) - 1;
    else x -= e.dizaines ? 1.2 : 2;
    return { P: pieces, w: Math.max(cote, x), h: 10 * cote };
  },

  /* heure lue dans « 8:15 », « 8 h 15 », « 8h » */
  lireHeure: texte => {
    const trouve = String(texte ?? "").match(/(\d{1,2})\s*(?:[:hH]\s*(\d{1,2})?)?/);
    return trouve ? [+trouve[1] % 24, Math.min(59, +(trouve[2] || 0))] : [0, 0];
  },

  /* monnaie : « 2 € ; 3 × 1 € ; 50 c ; 0,20 € » → valeurs en centimes, à la taille réelle (billets réduits) */
  lireMonnaie(texte) {
    const valeurs = [];
    for (let x of String(texte ?? "").split(/[;\n]+/)) {
      x = x.trim();
      if (!x) continue;
      let n = 1;
      const multiple = x.match(/^(\d+)\s*[x×]\s*(.+)$/);
      if (multiple) {
        n = Math.min(20, +multiple[1]);
        x = multiple[2];
      }
      const trouve = x.match(/(\d+(?:[,.]\d+)?)\s*(€|euros?|c|cts?|centimes?)?/i);
      if (!trouve) continue;
      const centimes = /^c/i.test(trouve[2] || "")
        ? Math.round(+trouve[1].replace(",", "."))
        : Math.round(+trouve[1].replace(",", ".") * 100);
      if (typeof MONNAIE_IMG !== "undefined" && MONNAIE_IMG[centimes])
        for (let i = 0; i < n; i++) valeurs.push(centimes);
    }
    return valeurs;
  },

  BILLETS: {
    500: [120, 62],
    1000: [127, 67],
    2000: [133, 72],
    5000: [140, 77],
    10000: [147, 77],
    20000: [153, 77],
    50000: [160, 82],
  },
  PIECE_MM: { 1: 16.25, 2: 18.75, 5: 21.25, 10: 19.75, 20: 22.25, 50: 24.25, 100: 23.25, 200: 25.75 },

  /** Place les pièces et les billets, ligne après ligne. */
  placerMonnaie(e) {
    const items = [],
      k = +e.billets || 0.4;
    let x = 0,
      y = 0,
      hauteurLigne = 0,
      rang = [];
    /** Termine la ligne en cours. */
    const fin = () => {
      for (const i of rang) i.y = y + (hauteurLigne - i.h) / 2;
      y += hauteurLigne + 2;
      hauteurLigne = 0;
      rang = [];
      x = 0;
    };
    for (const valeur of Atelier.lireMonnaie(e.valeurs)) {
      const [w, h] = Atelier.BILLETS[valeur]
        ? Atelier.BILLETS[valeur].map(dimension => dimension * k)
        : [Atelier.PIECE_MM[valeur], Atelier.PIECE_MM[valeur]];
      if (x && x + w > e.w) {
        fin();
      }
      const i = { valeur: valeur, x, y: 0, w, h };
      items.push(i);
      rang.push(i);
      x += w + 2;
      hauteurLigne = Math.max(hauteurLigne, h);
    }
    if (rang.length) fin();
    return { items: items, h: Math.max(8, y - 2) };
  },

  /* sommets d'une figure (repère de l'élément), dans l'ordre A, B, C… */
  sommets(e) {
    const w = e.w,
      h = e.h,
      forme = e.forme;
    // le repère est le coin haut gauche de l'élément ; chaque forme rend ses sommets dans l'ordre des lettres A, B, C…
    if (forme === "carre")
      return [
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
      ];
    if (forme === "triangle")
      return [
        [0, 0],
        [0, h],
        [w, h],
      ];
    if (forme === "segment")
      return [
        [0, h / 2],
        [w, h / 2],
      ];
    // losange, parallélogramme et trapèze ont des proportions fixes : seules la largeur et la hauteur de l'élément changent
    if (forme === "losange")
      return [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ];
    if (forme === "parallelogramme")
      return [
        [w * 0.28, 0],
        [w, 0],
        [w * 0.72, h],
        [0, h],
      ];
    if (forme === "trapeze")
      return [
        [w * 0.25, 0],
        [w * 0.75, 0],
        [w, h],
        [0, h],
      ];
    // triangle isocèle (pointe en haut) et triangle quelconque, après le triangle rectangle ci-dessus
    if (forme === "isocele")
      return [
        [w / 2, 0],
        [w, h],
        [0, h],
      ];
    if (forme === "quelconque")
      return [
        [w * 0.3, 0],
        [w, h],
        [0, h * 0.8],
      ];
    // polygone régulier de 3 à 12 côtés : sommets sur un cercle, en partant du haut, dans le sens des aiguilles d'une montre
    if (forme === "polygone") {
      const n = Atelier.bornes(Math.round(+e.n || 5), 3, 12);
      return Array.from({ length: n }, (_, i) => {
        const angle = (i * 2 * Math.PI) / n;
        return [w / 2 + (w / 2) * Math.sin(angle), h / 2 - (h / 2) * Math.cos(angle)];
      });
    }
    // le cercle n'a pas de sommets
    return [];
  },

  /* ce qui s'ajoute à une figure : points nommés, angles droits codés, centre du cercle, axe de symétrie */
  figureExtra(e, sommets) {
    const morceaux = [],
      lettres = [...String(e.points || "").replace(/\s/g, "")],
      centreX = e.w / 2,
      centreY = e.h / 2,
      lettreSvg = (x, y, lettre) =>
        `<text x="${x}" y="${y + 1.3}" text-anchor="middle" font-size="3.8" font-family="Glacis Lecture" font-weight="700">${esc(lettre)}</text>`;
    // le cercle n'a qu'un point à nommer : son centre
    if (e.forme === "cercle") {
      if (e.centre || lettres.length) {
        morceaux.push(`<circle cx="${centreX}" cy="${centreY}" r=".55" fill="#111"/>`);
        if (lettres[0]) morceaux.push(lettreSvg(centreX + 2.4, centreY - 1.6, lettres[0]));
      }
    } else {
      // les lettres des sommets sont poussées à 3 mm vers l'extérieur, à partir du centre de gravité (moyenne des sommets)
      const gravX = sommets.reduce((somme, point) => somme + point[0], 0) / (sommets.length || 1),
        gravY = sommets.reduce((somme, point) => somme + point[1], 0) / (sommets.length || 1);
      sommets.forEach(([x, y], i) => {
        if (!lettres[i]) return;
        const dx = x - gravX,
          dy = e.forme === "segment" ? -1 : y - gravY,
          distance = Math.hypot(dx, dy) || 1;
        morceaux.push(lettreSvg(x + (dx / distance) * 3, y + (dy / distance) * 3, lettres[i]));
      });
    }
    // angles droits codés : quatre pour le carré, un pour le triangle rectangle
    if (e.angles) {
      const coteAngle = Math.min(3, e.w / 5, e.h / 5),
        angleDroit = (x, y, sensX, sensY) =>
          `<path d="M${x + sensX * coteAngle} ${y}V${y + sensY * coteAngle}H${x}" fill="none" stroke="#111" stroke-width=".3"/>`;
      if (e.forme === "carre")
        morceaux.push(
          angleDroit(0, 0, 1, 1),
          angleDroit(e.w, 0, -1, 1),
          angleDroit(e.w, e.h, -1, -1),
          angleDroit(0, e.h, 1, -1)
        );
      if (e.forme === "triangle") morceaux.push(angleDroit(0, e.h, 1, -1));
    }
    // axe de symétrie en pointillés rouges, qui dépasse de 4 mm de chaque côté de la figure
    if (e.axe === "vertical")
      morceaux.push(
        `<path d="M${centreX} -4V${e.h + 4}" stroke="#d23b3b" stroke-width=".45" stroke-dasharray="2 1.2"/>`
      );
    if (e.axe === "horizontal")
      morceaux.push(
        `<path d="M-4 ${centreY}H${e.w + 4}" stroke="#d23b3b" stroke-width=".45" stroke-dasharray="2 1.2"/>`
      );
    return morceaux.join("");
  },
});
