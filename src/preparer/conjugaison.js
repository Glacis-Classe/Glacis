/* PRÉPARER › CONJUGAISON : moteur de conjugaison + fiches et corrigés
   Temps : présent, imparfait, futur, passé composé, passé simple,
   plus-que-parfait, conditionnel présent, impératif présent.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 (commun-a4.js).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « conjug » (par A4).
   Accroches : aucune. */
import { $, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Preparer } from "./preparer.js";

/** Les temps de conjugaison des fiches (nom, couleur, mot qui les annonce : « Hier, »…). */
const CJ_TEMPS = {
  present: { nom: "Présent", couleur: "#2f6fd6", marqueur: "Aujourd'hui," },
  imparfait: { nom: "Imparfait", couleur: "#8e44ad", marqueur: "Autrefois," },
  futur: { nom: "Futur", couleur: "#2a8f51", marqueur: "Demain," },
  pc: { nom: "Passé composé", couleur: "#d23b3b", marqueur: "Hier," },
  ps: { nom: "Passé simple", couleur: "#b5651d", marqueur: "Il y a très longtemps," },
  pqp: { nom: "Plus-que-parfait", couleur: "#c2185b", marqueur: "La veille," },
  cond: { nom: "Conditionnel présent", couleur: "#00838f", marqueur: "" },
  imperatif: { nom: "Impératif présent", couleur: "#e0761e", marqueur: "" },
};
/* 3e groupe et irréguliers : présent, radical de l'imparfait, radical du futur, passé simple, participe, impératif (tu, nous, vous) */
const CJ_IRR = {
  être: ["suis es est sommes êtes sont", "ét", "ser", "fus fus fut fûmes fûtes furent", "été", "sois soyons soyez"],
  avoir: ["ai as a avons avez ont", "av", "aur", "eus eus eut eûmes eûtes eurent", "eu", "aie ayons ayez"],
  aller: [
    "vais vas va allons allez vont",
    "all",
    "ir",
    "allai allas alla allâmes allâtes allèrent",
    "allé",
    "va allons allez",
  ],
  dire: ["dis dis dit disons dites disent", "dis", "dir", "dis dis dit dîmes dîtes dirent", "dit", "dis disons dites"],
  faire: [
    "fais fais fait faisons faites font",
    "fais",
    "fer",
    "fis fis fit fîmes fîtes firent",
    "fait",
    "fais faisons faites",
  ],
  pouvoir: ["peux peux peut pouvons pouvez peuvent", "pouv", "pourr", "pus pus put pûmes pûtes purent", "pu", ""],
  prendre: [
    "prends prends prend prenons prenez prennent",
    "pren",
    "prendr",
    "pris pris prit prîmes prîtes prirent",
    "pris",
    "prends prenons prenez",
  ],
  venir: [
    "viens viens vient venons venez viennent",
    "ven",
    "viendr",
    "vins vins vint vînmes vîntes vinrent",
    "venu",
    "viens venons venez",
  ],
  voir: [
    "vois vois voit voyons voyez voient",
    "voy",
    "verr",
    "vis vis vit vîmes vîtes virent",
    "vu",
    "vois voyons voyez",
  ],
  vouloir: [
    "veux veux veut voulons voulez veulent",
    "voul",
    "voudr",
    "voulus voulus voulut voulûmes voulûtes voulurent",
    "voulu",
    "veuille veuillons veuillez",
  ],
  partir: [
    "pars pars part partons partez partent",
    "part",
    "partir",
    "partis partis partit partîmes partîtes partirent",
    "parti",
    "pars partons partez",
  ],
  mettre: [
    "mets mets met mettons mettez mettent",
    "mett",
    "mettr",
    "mis mis mit mîmes mîtes mirent",
    "mis",
    "mets mettons mettez",
  ],
  savoir: [
    "sais sais sait savons savez savent",
    "sav",
    "saur",
    "sus sus sut sûmes sûtes surent",
    "su",
    "sache sachons sachez",
  ],
  devoir: ["dois dois doit devons devez doivent", "dev", "devr", "dus dus dut dûmes dûtes durent", "dû", ""],
  lire: ["lis lis lit lisons lisez lisent", "lis", "lir", "lus lus lut lûmes lûtes lurent", "lu", "lis lisons lisez"],
  écrire: [
    "écris écris écrit écrivons écrivez écrivent",
    "écriv",
    "écrir",
    "écrivis écrivis écrivit écrivîmes écrivîtes écrivirent",
    "écrit",
    "écris écrivons écrivez",
  ],
};
const CJ_ETRE = new Set([
  "aller",
  "venir",
  "partir",
  "arriver",
  "entrer",
  "rester",
  "tomber",
  "rentrer",
  "monter",
  "sortir",
  "devenir",
  "revenir",
]);
const CJ_DOUBLE = new Set(["appeler", "rappeler", "jeter", "rejeter", "épeler", "projeter", "feuilleter"]);
const CJ_2E = new Set([
  "finir",
  "choisir",
  "grandir",
  "rougir",
  "remplir",
  "réfléchir",
  "réussir",
  "obéir",
  "punir",
  "salir",
  "nourrir",
  "bâtir",
]);
/* compléments pour les phrases (courts, du quotidien) */
const CJ_COMPL = {
  être: "à l'école",
  avoir: "un vélo rouge",
  aller: "à la piscine",
  dire: "bonjour",
  faire: "un gâteau",
  pouvoir: "jouer dehors",
  prendre: "le bus",
  venir: "à la fête",
  voir: "un oiseau",
  vouloir: "une glace",
  partir: "en vacances",
  mettre: "un manteau",
  savoir: "nager",
  devoir: "ranger la classe",
  lire: "une histoire",
  écrire: "une lettre",
  chanter: "une chanson",
  jouer: "au ballon",
  aimer: "les fraises",
  regarder: "la lune",
  danser: "dans la cour",
  écouter: "la musique",
  marcher: "dans le parc",
  parler: "à la maîtresse",
  dessiner: "un chat",
  travailler: "en silence",
  arriver: "à l'école",
  tomber: "dans la neige",
  rester: "à la maison",
  entrer: "dans la classe",
  commencer: "la dictée",
  lancer: "la balle",
  manger: "une pomme",
  nager: "dans la mer",
  ranger: "les jouets",
  appeler: "le chat",
  jeter: "les papiers",
  acheter: "du pain",
  lever: "la main",
  préférer: "le chocolat",
  répéter: "la phrase",
  nettoyer: "la table",
  payer: "le pain",
  essuyer: "la vaisselle",
  crier: "très fort",
  oublier: "le cahier",
  colorier: "le dessin",
  finir: "le puzzle",
  choisir: "un livre",
  grandir: "vite",
  rougir: "de plaisir",
  remplir: "le verre",
};
const CJ_GROUPES = [
  ["Être et avoir", ["être", "avoir"]],
  [
    "1er groupe",
    [
      "chanter",
      "jouer",
      "aimer",
      "regarder",
      "danser",
      "écouter",
      "marcher",
      "parler",
      "dessiner",
      "travailler",
      "arriver",
      "tomber",
      "rester",
      "entrer",
    ],
  ],
  ["-cer et -ger", ["commencer", "lancer", "manger", "nager", "ranger"]],
  ["e → è, consonne doublée", ["acheter", "lever", "appeler", "jeter"]],
  ["é → è", ["préférer", "répéter"]],
  ["-yer", ["nettoyer", "payer", "essuyer"]],
  ["-ier", ["crier", "oublier", "colorier"]],
  ["2e groupe", ["finir", "choisir", "grandir", "rougir", "remplir"]],
  [
    "3e groupe",
    [
      "aller",
      "dire",
      "faire",
      "pouvoir",
      "prendre",
      "venir",
      "voir",
      "vouloir",
      "partir",
      "mettre",
      "savoir",
      "devoir",
      "lire",
      "écrire",
    ],
  ],
];
/* l'accord du participe passé avec « être » : féminin, pluriel, ou « (e)s » quand le genre n'est pas connu */
function accordDuParticipe(genre, pluriel) {
  if (genre === "f") return pluriel ? "es" : "e";
  if (genre === "?") return pluriel ? "(e)s" : "(e)";
  return pluriel ? "s" : "";
}
/* les personnes d'un temps : à l'impératif, seulement tu, nous, vous (tu si aucune n'est choisie) */
function personnesPourLeTemps(temps, personnesChoisies) {
  if (temps !== "imperatif") return personnesChoisies;
  return personnesChoisies
    .filter(personne => [1, 3, 4].includes(personne))
    .concat(personnesChoisies.some(personne => [1, 3, 4].includes(personne)) ? [] : [1]);
}
/* le pronom d'une ligne d'un tableau de conjugaison (« j' » devant une voyelle ; rien à l'impératif) */
function pronomDuTableau(temps, personne, forme) {
  if (temps === "imperatif") return "";
  if (personne === 0 && forme && /^[aeéèêiîoôuûh]/i.test(forme.mot)) return "j'";
  return ["je", "tu", "il / elle", "nous", "vous", "ils / elles"][personne];
}
/* une forme et sa variante permise (je paie ou je paye), gardée seulement si elle est différente */
function avecVariante(principale, variante) {
  return { mot: principale, alt: variante && variante !== principale ? variante : null };
}
/* les verbes d'un temps : pouvoir et devoir n'ont pas d'impératif */
function verbesPourLeTemps(temps, verbesChoisis) {
  return temps === "imperatif" ? verbesChoisis.filter(verbe => !["pouvoir", "devoir"].includes(verbe)) : verbesChoisis;
}
/* les verbes, temps et personnes choisis, ou ceux de départ quand une liste est vide */
function choixDuModele(modele) {
  return {
    verbesChoisis: modele.verbes.length ? modele.verbes : ["être"],
    tempsChoisis: modele.temps.length ? modele.temps : ["present"],
    personnesChoisies: modele.personnes.length ? modele.personnes : [0, 1, 2, 3, 4, 5],
  };
}
/* un groupe de verbes du formulaire : sa case (tout le groupe), puis une pastille par verbe */
function groupeDeVerbesHtml(groupe, verbes, verbesChoisis) {
  const pastilles = verbes.map(
    verbe =>
      `<label class="pastilleChoix${verbesChoisis.has(verbe) ? " on" : ""}">` +
      `<input type="checkbox" data-v="${verbe}"${verbesChoisis.has(verbe) ? " checked" : ""}>${verbe}</label>`
  );
  return (
    `<div class="conjugaisonGroupe"><label class="caseACocher conjugaisonGroupeTitre"><input type="checkbox" ` +
    `data-groupe="${esc(groupe)}"${verbes.every(verbe => verbesChoisis.has(verbe)) ? " checked" : ""}> <b>${groupe}</b></label>
        <div class="conjugaisonGroupeVerbes">${pastilles.join("")}</div></div>`
  );
}
/* les pastilles des personnes du formulaire (je, tu, il / elle…) */
function personnesHtml(modele) {
  return ["je", "tu", "il / elle", "nous", "vous", "ils / elles"]
    .map(
      (pronom, personne) =>
        `<label class="pastilleChoix${modele.personnes.includes(personne) ? " on" : ""}"><input type="checkbox" ` +
        `data-personne="${personne}"${modele.personnes.includes(personne) ? " checked" : ""}>${pronom}</label>`
    )
    .join("");
}
/** La conjugaison des verbes des fiches de Préparer (formes de chaque personne et de chaque temps). */
const Conjug = {
  E_IMP: ["ais", "ais", "ait", "ions", "iez", "aient"],
  E_FUT: ["ai", "as", "a", "ons", "ez", "ont"],
  /* le groupe du verbe : 3 pour un verbe irrégulier, 2 pour un verbe en -ir de la liste, 1 pour un verbe en -er */
  groupe(verbe) {
    if (CJ_IRR[verbe]) return 3;
    if (CJ_2E.has(verbe)) return 2;
    return verbe.endsWith("er") ? 1 : 3;
  },
  /* radical d'un verbe en -er devant une terminaison donnée */
  rad1(verbe, fin) {
    let radical = verbe.slice(0, -2);
    const dur = /^[aoâ]/.test(fin); // devant a, o : ç et ge
    if (dur && radical.endsWith("c")) radical = radical.slice(0, -1) + "ç";
    if (dur && radical.endsWith("g")) radical += "e";
    return radical;
  },
  /* formes « e muet » : je, tu, il, ils (présent), tu (impératif), futur et conditionnel */
  muet(verbe, radical, futur) {
    let alt = null;
    if (CJ_DOUBLE.has(verbe)) radical = radical + radical.slice(-1);
    else if (/[^é]e[bcdfghjklmnpqrstvwxz]$/.test(radical) || /^e[bcdfghjklmnpqrstvwxz]$/.test(radical))
      radical = radical.replace(/e([bcdfghjklmnpqrstvwxz])$/, "è$1");
    else if (!futur && /é[bcdfghjklmnpqrstvwxz]+$/.test(radical))
      radical = radical.replace(/é([bcdfghjklmnpqrstvwxz]+)$/, "è$1");
    else if (futur && /é[bcdfghjklmnpqrstvwxz]+$/.test(radical))
      alt = radical.replace(/é([bcdfghjklmnpqrstvwxz]+)$/, "è$1");
    else if (/[ou]y$/.test(radical)) radical = radical.slice(0, -1) + "i";
    else if (/ay$/.test(radical)) {
      alt = radical;
      radical = radical.slice(0, -1) + "i";
    }
    return { radical: radical, alt };
  },
  /* forme simple : {f, alt} */
  simple(verbe, temps, personne) {
    const irr = CJ_IRR[verbe];
    if (irr) {
      const forme = this.simpleIrregulier(irr, temps, personne);
      if (forme !== undefined) return forme;
    }
    if (this.groupe(verbe) === 2) {
      const forme = this.simpleDeuxiemeGroupe(verbe, temps, personne);
      if (forme !== undefined) return forme;
    }
    return this.simplePremierGroupe(verbe, temps, personne);
  },
  /* un verbe irrégulier, d'après sa ligne de CJ_IRR (undefined : un temps qu'elle ne donne pas) */
  simpleIrregulier(irr, temps, personne) {
    const [formesPresent, radicalImparfait, radicalFutur, passeSimple, , imperatif] = irr;
    if (temps === "present") return { mot: formesPresent.split(" ")[personne] };
    if (temps === "imparfait") return { mot: radicalImparfait + this.E_IMP[personne] };
    if (temps === "futur") return { mot: radicalFutur + this.E_FUT[personne] };
    if (temps === "cond") return { mot: radicalFutur + this.E_IMP[personne] };
    if (temps === "ps") return { mot: passeSimple.split(" ")[personne] };
    if (temps === "imperatif") {
      const k = { 1: 0, 3: 1, 4: 2 }[personne];
      return imperatif && k != null ? { mot: imperatif.split(" ")[k] } : null;
    }
    return undefined;
  },
  /* un verbe du 2e groupe (finir : je finis, nous finissons) ; undefined : un autre temps */
  simpleDeuxiemeGroupe(verbe, temps, personne) {
    const radical = verbe.slice(0, -2);
    if (temps === "present") return { mot: radical + ["is", "is", "it", "issons", "issez", "issent"][personne] };
    if (temps === "imparfait") return { mot: radical + "iss" + this.E_IMP[personne] };
    if (temps === "futur") return { mot: verbe + this.E_FUT[personne] };
    if (temps === "cond") return { mot: verbe + this.E_IMP[personne] };
    if (temps === "ps") return { mot: radical + ["is", "is", "it", "îmes", "îtes", "irent"][personne] };
    if (temps === "imperatif") {
      const k = { 1: 0, 3: 1, 4: 2 }[personne];
      return k != null ? { mot: radical + ["is", "issons", "issez"][k] } : null;
    }
    return undefined;
  },
  /* présent et impératif du 1er groupe (l'impératif n'a que tu, nous, vous) */
  presentPremierGroupe(verbe, temps, personne) {
    const radicalBase = verbe.slice(0, -2);
    if (temps === "imperatif" && ![1, 3, 4].includes(personne)) return null;
    if (personne === 3) return { mot: this.rad1(verbe, "ons") + "ons" };
    if (personne === 4) return { mot: radicalBase + "ez" };
    const modele = this.muet(verbe, radicalBase, false),
      fin = temps === "imperatif" ? "e" : ["e", "es", "e", , , "ent"][personne];
    return avecVariante(modele.radical + fin, modele.alt && modele.alt + fin);
  },
  /* un verbe du 1er groupe (et ce qui reste) : radical modifié devant un e muet (j'appelle, il achète, je paie) */
  simplePremierGroupe(verbe, temps, personne) {
    const radicalBase = verbe.slice(0, -2);
    if (temps === "present" || temps === "imperatif") return this.presentPremierGroupe(verbe, temps, personne);
    if (temps === "imparfait") {
      const fin = this.E_IMP[personne];
      return { mot: this.rad1(verbe, fin) + fin };
    }
    if (temps === "futur" || temps === "cond") {
      const modele = this.muet(verbe, radicalBase, true),
        fin = temps === "futur" ? this.E_FUT[personne] : this.E_IMP[personne];
      return avecVariante(modele.radical + "er" + fin, modele.alt && modele.alt + "er" + fin);
    }
    if (temps === "ps") {
      const fin = ["ai", "as", "a", "âmes", "âtes", "èrent"][personne];
      return { mot: this.rad1(verbe, fin) + fin };
    }
    return null;
  },
  participe(verbe) {
    return CJ_IRR[verbe]?.[4] || (this.groupe(verbe) === 2 ? verbe.slice(0, -2) + "i" : verbe.slice(0, -2) + "é");
  },
  auxEtre(verbe) {
    return CJ_ETRE.has(verbe);
  },
  /* forme conjuguée (avec auxiliaire pour les temps composés) ; s = sujet {p, g:"m"|"f"|"?"} */
  forme(verbe, temps, sujet) {
    const personne = sujet.personne;
    if (temps === "pc" || temps === "pqp") {
      const e = this.auxEtre(verbe),
        aux = this.simple(e ? "être" : "avoir", temps === "pc" ? "present" : "imparfait", personne).mot;
      let participe = this.participe(verbe);
      if (e) {
        const pluriel = personne >= 3;
        participe += accordDuParticipe(sujet.genre, pluriel);
      }
      return { mot: aux + " " + participe };
    }
    return this.simple(verbe, temps, personne);
  },
  /* « je » + voyelle → « j' » */
  avec(sujet, forme) {
    return /^je$/i.test(sujet) && /^[aeéèêiîoôuûh]/i.test(forme)
      ? sujet.slice(0, 1) + "'" + forme
      : sujet + " " + forme;
  },
};
/* sujets possibles : personne, genre, texte */
const CJ_SUJETS = {
  pronoms: [
    [0, "?", "je"],
    [1, "?", "tu"],
    [2, "m", "il"],
    [2, "f", "elle"],
    [2, "m", "on"],
    [3, "?", "nous"],
    [4, "?", "vous"],
    [5, "m", "ils"],
    [5, "f", "elles"],
  ],
  noms: [
    [2, "f", "Zoé"],
    [2, "m", "Tom"],
    [2, "m", "le chat"],
    [2, "f", "la maîtresse"],
    [5, "m", "les enfants"],
    [5, "f", "Nina et Lou"],
  ],
};
/** Les réglages de départ d'un exercice de conjugaison. */
const CJG_DEF = () => ({
  verbes: ["être", "avoir", "aller", "chanter", "jouer", "manger"],
  temps: ["present"],
  personnes: [0, 1, 2, 3, 4, 5],
  exercices: { completer: 8, tableau: 2, transformer: 0, identifier: 0 },
  sujets: "mixte",
  marqueurs: true,
  police: "script",
  tirage: null,
});
/** Préparer › Conjugaison : les fiches de verbes à conjuguer. */
const GenConjug = {
  modele() {
    return A4.lire("conjug", CJG_DEF);
  },
  /** Modifie les réglages, puis redessine (et refait le tirage si besoin). */
  regler(action, form = true, tirer = true) {
    const modele = this.modele();
    action(modele);
    if (tirer || !modele.tirage) modele.tirage = this.tirer(modele);
    A4.ecrire("conjug", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /** Choisit le sujet de la phrase selon la personne. */
  sujet(modele, personne) {
    const sujets = [...CJ_SUJETS.pronoms, ...(modele.sujets !== "pronoms" ? CJ_SUJETS.noms : [])].filter(
        ligne => ligne[0] === personne
      ),
      x = sujets[A4.hasard(sujets.length)];
    return { personne: personne, genre: x[1], texte: x[2] };
  },
  cap(sujet) {
    return sujet.charAt(0).toUpperCase() + sujet.slice(1);
  },
  /* une phrase à transformer : à un autre temps si deux temps (hors impératif) sont choisis, sinon avec un autre sujet */
  phraseATransformer(modele, verbesChoisis, tempsChoisis, personnesChoisies, pick) {
    const tempsSansImperatif = tempsChoisis.filter(temps => temps !== "imperatif"),
      tempsA = tempsSansImperatif.length ? pick(tempsSansImperatif) : "present",
      tempsB = tempsSansImperatif.length > 1 ? pick(tempsSansImperatif.filter(temps => temps !== tempsA)) : null;
    const verbe = pick(verbesChoisis),
      personne = pick(personnesChoisies.length ? personnesChoisies : [2]),
      sujet = this.sujet(modele, personne);
    if (tempsB) return { verbe: verbe, tempsDepart: tempsA, tempsArrivee: tempsB, sujet: sujet };
    return {
      verbe: verbe,
      tempsDepart: tempsA,
      tempsArrivee: tempsA,
      sujet: sujet,
      secondSujet: this.sujet(modele, pick([0, 1, 2, 3, 4, 5].filter(autre => autre !== personne))),
    };
  },
  /* le sujet d'une question : tiré au sort, sauf à l'impératif (texteImperatif, sans genre) */
  sujetDeLaQuestion(modele, temps, personne, texteImperatif) {
    if (temps === "imperatif") return { personne: personne, genre: "?", texte: texteImperatif };
    return this.sujet(modele, personne);
  },
  /* tirage : la liste des questions, gardée pour que l'aperçu et l'impression soient identiques */
  tirer(modele) {
    const { verbesChoisis, tempsChoisis, personnesChoisies } = choixDuModele(modele);
    const pick = liste => liste[A4.hasard(liste.length)],
      out = { completer: [], tableau: [], transformer: [], identifier: [] };
    /** Choisit les personnes selon le temps (l'impératif n'a que trois personnes). */
    const persPour = temps => personnesPourLeTemps(temps, personnesChoisies);
    const verbesPour = temps => verbesPourLeTemps(temps, verbesChoisis);
    for (let i = 0; i < (modele.exercices.completer || 0); i++) {
      const temps = tempsChoisis[i % tempsChoisis.length],
        verbes = verbesPour(temps),
        verbe = verbes[A4.hasard(verbes.length)] || "chanter",
        personne = pick(persPour(temps));
      out.completer.push({
        verbe: verbe,
        temps: temps,
        sujet: this.sujetDeLaQuestion(modele, temps, personne, ["", "tu", "", "nous", "vous"][personne]),
      });
    }
    const paires = A4.melanger(verbesChoisis.flatMap(verbe => tempsChoisis.map(temps => [verbe, temps]))).filter(
      ([verbe, temps]) => !(temps === "imperatif" && ["pouvoir", "devoir"].includes(verbe))
    );
    for (let i = 0; i < (modele.exercices.tableau || 0); i++) {
      const [verbe, temps] = paires[i % Math.max(1, paires.length)] || ["être", "present"];
      out.tableau.push({ verbe: verbe, temps: temps });
    }
    for (let i = 0; i < (modele.exercices.transformer || 0); i++)
      out.transformer.push(this.phraseATransformer(modele, verbesChoisis, tempsChoisis, personnesChoisies, pick));
    for (let i = 0; i < (modele.exercices.identifier || 0); i++) {
      const temps = pick(tempsChoisis),
        verbe = pick(verbesPour(temps).length ? verbesPour(temps) : ["être"]),
        personne = pick(persPour(temps));
      out.identifier.push({
        verbe: verbe,
        temps: temps,
        sujet: this.sujetDeLaQuestion(modele, temps, personne, ""),
      });
    }
    return out;
  },
  /* phrase complète au temps t */
  phrase(modele, verbe, temps, sujet) {
    const forme = Conjug.forme(verbe, temps, sujet);
    if (!forme) return "";
    const complement = CJ_COMPL[verbe] ? " " + CJ_COMPL[verbe] : "",
      marqueur = modele.marqueurs && CJ_TEMPS[temps].marqueur;
    if (temps === "imperatif") return this.cap(forme.mot) + complement + " !";
    const corps = Conjug.avec(sujet.texte, forme.mot) + complement + ".";
    return marqueur ? `${marqueur} ${corps}` : this.cap(corps);
  },
  /* une réponse du corrigé : la forme, et sa variante entre parenthèses (« ou … ») ; un tiret s'il n'y en a pas */
  rep(forme) {
    if (!forme) return "—";
    return esc(forme.mot) + (forme.alt ? ` <span class="cgAlt">(ou ${esc(forme.alt)})</span>` : "");
  },
  tag(temps) {
    return `<span class="cgTag" style="--c:${CJ_TEMPS[temps].couleur}">${esc(CJ_TEMPS[temps].nom)}</span>`;
  },
  /* le tableau de conjugaison d'un verbe (q : verbe et temps ; cor : corrigé) */
  tableauVerbe(question, cor) {
    const personnes = question.temps === "imperatif" ? [1, 3, 4] : [0, 1, 2, 3, 4, 5];
    return `<div class="cgTab"><div class="cgTabH"><b>${esc(question.verbe)}</b>${this.tag(question.temps)}</div>${personnes
      .map(personne => {
        const sujet = {
            personne: personne,
            genre: [2, 5].includes(personne) ? "m" : "?",
            texte: question.temps === "imperatif" ? "" : ["je", "tu", "il", "nous", "vous", "ils"][personne],
          },
          forme = Conjug.forme(question.verbe, question.temps, sujet);
        const pro = pronomDuTableau(question.temps, personne, forme);
        const reponseHtml = cor
          ? `<b class="conjugaisonReponse">${this.rep(forme)}</b>`
          : `<span class="conjugaisonLigne"></span>`;
        return `<div class="conjugaisonTableauLigne"><span class="conjugaisonPronom">${pro}</span>${reponseHtml}</div>`;
      })
      .join("")}</div>`;
  },
  /** Blocs de l'exercice « identifier » : retrouver l'infinitif et le temps d'une forme conjuguée. */
  blocsIdentifier(tirage, cor, numero) {
    const blocs = [];
    blocs.push({ h: 10, html: `<h2><b>${numero}</b> Trouve l'infinitif et le temps du verbe.</h2>` });
    tirage.identifier.forEach(question => {
      const forme = Conjug.forme(question.verbe, question.temps, question.sujet);
      const vuTexte =
        question.temps === "imperatif"
          ? this.cap(forme?.mot || "")
          : Conjug.avec(question.sujet.texte, forme?.mot || "");
      const infinitifHtml = cor
        ? `<b class="conjugaisonReponse">${esc(question.verbe)}</b>`
        : `<span class="conjugaisonLigne" style="width:30mm"></span>`;
      const tempsHtml = cor
        ? `<b class="conjugaisonReponse">${CJ_TEMPS[question.temps].nom.toLowerCase()}</b>`
        : `<span class="conjugaisonLigne" style="width:38mm"></span>`;
      blocs.push({
        h: 10,
        html:
          `<div class="conjugaisonIdentification"><b class="conjugaisonVerbeAffiche">${esc(vuTexte)}</b>` +
          `<span>infinitif : ${infinitifHtml}</span><span>temps : ${tempsHtml}</span></div>`,
      });
    });
    return blocs;
  },
  /** Construit les blocs d'exercices de la page. */
  blocs(modele, cor) {
    // la feuille est une suite de blocs ; chacun a sa hauteur h (en mm) pour que la mise en page les répartisse sur les pages
    const blocs = [],
      tirage = modele.tirage || this.tirer(modele),
      ligne = cor
        ? (x, largeur) => `<b class="conjugaisonReponse">${x}</b>`
        : (x, largeur = 34) => `<span class="conjugaisonLigne" style="width:${largeur}mm"></span>`;
    // n numérote les consignes : seuls les types d'exercices demandés en reçoivent une
    let n = 0;
    // compléter : une ligne à remplir, ou la réponse sur le corrigé
    if (tirage.completer.length) {
      blocs.push({ h: 10, html: `<h2><b>${++n}</b> Complète avec le verbe conjugué.</h2>` });
      tirage.completer.forEach(question => {
        const forme = Conjug.forme(question.verbe, question.temps, question.sujet),
          complement = CJ_COMPL[question.verbe] || "",
          marqueur = modele.marqueurs && CJ_TEMPS[question.temps].marqueur;
        let h;
        // « je » devient « j' » devant une voyelle ou un h
        const voy = forme && /^[aeéèêiîoôuûh]/i.test(forme.mot),
          sujetTexte = question.sujet.texte === "je" && voy ? "j'" : question.sujet.texte,
          colle = x => (x.endsWith("'") ? x : x + " ");
        // trois présentations : impératif (sans sujet), pronom + verbe seul, ou phrase complète
        if (question.temps === "imperatif")
          h = `${ligne(this.rep(forme), 30)} <i>(${question.verbe}, ${esc(question.sujet.texte)})</i> ${esc(complement)} !`;
        else if (modele.sujets === "pronoms-seuls")
          h = `${esc(colle(sujetTexte))}${ligne(this.rep(forme), 34)} <i>(${question.verbe})</i>`;
        else {
          const suj = marqueur ? `${marqueur} ${sujetTexte}` : this.cap(sujetTexte);
          h = `${esc(colle(suj))}${ligne(this.rep(forme), 34)} <i>(${question.verbe})</i> ${esc(complement)}.`;
        }
        blocs.push({
          h: 10,
          html: `<div class="conjugaisonQuestion">${this.tag(question.temps)}<span>${h}</span></div>`,
        });
      });
    }
    // tableaux de conjugaison, deux côte à côte ; un double tableau d'impératif est plus court
    if (tirage.tableau.length) {
      blocs.push({ h: 10, html: `<h2><b>${++n}</b> Conjugue les verbes dans les tableaux.</h2>` });
      for (let i = 0; i < tirage.tableau.length; i += 2) {
        blocs.push({
          h:
            tirage.tableau[i].temps === "imperatif" &&
            (!tirage.tableau[i + 1] || tirage.tableau[i + 1].temps === "imperatif")
              ? 36
              : 62,
          html: `<div class="cgTabs">${this.tableauVerbe(tirage.tableau[i], cor)}${tirage.tableau[i + 1] ? this.tableauVerbe(tirage.tableau[i + 1], cor) : "<div></div>"}</div>`,
        });
      }
    }
    // transformer : récrire la phrase avec un autre sujet ou à un autre temps ; consigne « nouveau sujet » si aucun temps ne change
    if (tirage.transformer.length) {
      const unT = tirage.transformer.every(question => question.tempsDepart === question.tempsArrivee);
      blocs.push({
        h: 10,
        html: `<h2><b>${++n}</b> ${unT ? "Récris la phrase avec le nouveau sujet." : "Récris la phrase au temps demandé."}</h2>`,
      });
      tirage.transformer.forEach(question => {
        const avant = this.phrase(modele, question.verbe, question.tempsDepart, question.sujet),
          apres = question.secondSujet
            ? this.phrase(modele, question.verbe, question.tempsArrivee, question.secondSujet)
            : this.phrase(modele, question.verbe, question.tempsArrivee, question.sujet);
        const consigneHtml = question.secondSujet
          ? `Avec « ${esc(question.secondSujet.texte)} » :`
          : `${this.tag(question.tempsArrivee)}`;
        const reponseHtml = cor
          ? `<b class="conjugaisonReponse">${esc(apres)}</b>`
          : `<span class="conjugaisonLigne conjugaisonLigneLarge"></span>`;
        blocs.push({
          h: 19,
          html:
            `<div class="cgTr2"><div>${this.tag(question.tempsDepart)} ${esc(avant)}</div>` +
            `<div class="cgTr2B">→ ${consigneHtml} ${reponseHtml}</div></div>`,
        });
      });
    }
    // identifier : à partir d'une forme conjuguée, retrouver l'infinitif et le temps
    if (tirage.identifier.length) blocs.push(...this.blocsIdentifier(tirage, cor, ++n));
    return blocs;
  },
  /** Construit les pages (exercices, corrigé). */
  pages(modele, cor) {
    const blocs = this.blocs(modele, cor),
      pages = [];
    let cour = [],
      h = 24;
    for (const bloc of blocs) {
      if (h + bloc.h > 270 && cour.length) {
        pages.push(cour);
        cour = [];
        h = 6;
      }
      cour.push(bloc.html);
      h += bloc.h;
    }
    if (cour.length || !pages.length) pages.push(cour);
    const sous = modele.temps.map(temps => CJ_TEMPS[temps].nom.toLowerCase()).join(", ");
    return pages.map((page, indice) =>
      A4.page(
        `${indice ? "" : A4.tete("Conjugaison", sous, cor)}<div class="cgC${modele.police === "cursive" ? " cursive" : ""}">${page.join("")}</div>`
      )
    );
  },
  CSS:
    `.cgC{display:flex;flex-direction:column;gap:1.2mm;font-size:13.5pt}.cgC.cursive{font-family:Marelle,Glacis Lecture,sans-serif;font-size:16pt}
.cgC h2{font-size:13pt;font-family:Glacis Lecture,sans-serif;margin:3mm 0 1mm;display:flex;align-items:center;gap:2mm}` +
    `.cgC h2 b{display:inline-block;width:6.5mm;height:6.5mm;border-radius:50%;background:#1d2733;color:#fff;text-align:center;line-height:6.5mm;font-size:11pt}
.conjugaisonQuestion{display:flex;align-items:baseline;gap:2.5mm;min-height:8.5mm}.conjugaisonQuestion i,.cgTr2 i{color:#5a6470;font-style:normal;font-size:.85em}
.cgTag{font-family:Glacis Lecture,sans-serif;font-size:8.5pt;font-weight:700;color:var(--c);border:1.2px solid var(--c);border-radius:1.5mm;padding:0 1.4mm;white-space:nowrap;flex:0 0 auto}
.conjugaisonLigne{display:inline-block;width:34mm;border-bottom:1.3px dotted #1d2733;height:1em;vertical-align:baseline}
.conjugaisonReponse{color:#c23b3b}.cgAlt{font-weight:400;font-size:.85em}
.cgTabs{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:1mm 0 2mm}
.cgTab{border:1.3px solid #c3c9cf;border-radius:2.5mm;padding:2mm 3mm}.cgTabH{display:flex;align-items:center;gap:2.5mm;margin-bottom:1mm}.cgTabH b{font-size:14pt}
.conjugaisonTableauLigne{display:flex;align-items:baseline;gap:2mm;height:7.3mm}.conjugaisonPronom{width:24mm;color:#3a4552}.conjugaisonTableauLigne .conjugaisonLigne{flex:1}
.cgTr2{margin:1mm 0 2.5mm}.cgTr2B{margin-top:2mm;display:flex;align-items:baseline;gap:2mm}.conjugaisonLigneLarge{flex:1;width:auto}
.conjugaisonIdentification{display:flex;align-items:baseline;gap:6mm;min-height:8.5mm}.conjugaisonVerbeAffiche{min-width:42mm}`,
  /** Dessine l'écran dans la zone donnée. */
  rendre(zone) {
    this.zone = zone;
    const sortiesHtml =
      BarreSortie.de("cgTir", "Nouveau tirage") +
      BarreSortie.corrige({ voir: "cgVoirC", imprimer: "cgImpC" }, "Conjugaison") +
      BarreSortie.imprimer("cgImp", "Imprimer la fiche", "Conjugaison");
    zone.innerHTML =
      `<div class="editeurDisposition"><div class="card editeurFormulaire" id="cgForm"></div>` +
      `<div class="card editeurApercu"><div class="editeurApercuEntete"><b id="cgInfo"></b><span style="flex:1">` +
      `</span>
      ${sortiesHtml}</div>` +
      `<div class="meZone a4Zone" id="cgZone"></div></div></div>`;
    $("#cgTir", zone).onclick = () => this.regler(() => {}, false, true);
    $("#cgImp", zone).onclick = () => A4.imprimer("Conjugaison", this.pages(this.modele(), false), { css: this.CSS });
    $("#cgImpC", zone).onclick = () =>
      A4.imprimer("Conjugaison - corrigé", this.pages(this.modele(), true), { css: this.CSS });
    $("#cgVoirC", zone).onchange = () => this.apercu();
    if (!this.modele().tirage) this.regler(() => {}, false, true);
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const forme = $("#cgForm", this.zone);
    if (!forme) return;
    const modele = this.modele(),
      verbesChoisis = new Set(modele.verbes);
    forme.innerHTML = this.htmlFormulaire(modele, verbesChoisis);
    this.brancherVerbes(forme);
    this.brancherExercice(forme);
  },
  /* le formulaire : les verbes, les temps, les personnes, l'exercice */
  htmlFormulaire(modele, verbesChoisis) {
    // les quatre types d'exercices, avec leur nom dans le formulaire
    const exemples = {
      completer: "Compléter (verbe entre parenthèses)",
      tableau: "Tableaux à remplir",
      transformer: "Phrases à transformer",
      identifier: "Trouver l'infinitif et le temps",
    };
    // le formulaire en quatre étapes : verbes, temps, personnes et phrases, exercices
    return (
      `<h3>1. Les verbes <span class="small">(${modele.verbes.length})</span></h3>
      <div class="editeurLigne"><button class="btn mini" data-pre="cp">Sélection CP</button>` +
      `<button class="btn mini" data-pre="prog">Verbes du cycle 2</button>` +
      `<button class="btn mini" data-pre="rien">Tout décocher</button></div>
      <div class="conjugaisonGroupes">${CJ_GROUPES.map(([groupe, verbes]) => groupeDeVerbesHtml(groupe, verbes, verbesChoisis)).join("")}</div>
      <h3>2. Les temps</h3>
      <div class="conjugaisonPastilles">${Object.entries(CJ_TEMPS)
        .map(
          ([cle, temps]) =>
            `<label class="pastilleChoix${modele.temps.includes(cle) ? " on" : ""}" style="--c:${temps.couleur}">` +
            `<input type="checkbox" data-temps="${cle}"${modele.temps.includes(cle) ? " checked" : ""}>${esc(temps.nom)}</label>`
        )
        .join("")}</div>
      <h3>3. Les personnes et les phrases</h3>
      <div class="editeurLigne"><span>Personnes</span><div class="conjugaisonPastilles">${personnesHtml(modele)}</div></div>
      <div class="editeurLigne"><span>Sujets</span>${A4.seg("sujets", modele.sujets, [
        ["mixte", "Pronoms et noms"],
        ["pronoms", "Pronoms"],
        ["pronoms-seuls", "Pronom + verbe seul"],
      ])}</div>
      <div class="editeurLigne"><span></span><label class="caseACocher">` +
      `<input type="checkbox" id="conjugaisonMarqueurs"${modele.marqueurs ? " checked" : ""}> Indicateur de temps (Hier, Demain…)</label>` +
      `</div>
      <div class="editeurLigne"><span>Écriture</span>${A4.seg("police", modele.police, [
        ["script", "Script"],
        ["cursive", "Cursive"],
      ])}</div>
      <h3>4. Les exercices</h3>
      ${Object.entries(exemples)
        .map(
          ([cle, temps]) =>
            `<div class="editeurLigne"><span style="width:auto;flex:1">${temps}</span>` +
            `<div class="boutonsSegmentes">` +
            `<button class="btn" data-exercice="${cle}" data-variation="-1">${svg("moins")}</button>` +
            `<b class="modeleNombreLignes">${modele.exercices[cle] || 0}</b>` +
            `<button class="btn" data-exercice="${cle}" data-variation="1">${svg("ajouter")}</button></div></div>`
        )
        .join("")}`
    );
  },
  /* les verbes, les groupes, les temps, les personnes */
  brancherVerbes(forme) {
    forme.addEventListener("keydown", evenement => evenement.stopPropagation());
    const maj = action => this.regler(action);
    // un verbe coché ou décoché (sans doublon dans la liste)
    forme.querySelectorAll("[data-v]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            x.verbes = caseCochee.checked
              ? [...new Set([...x.verbes, caseCochee.dataset.v])]
              : x.verbes.filter(verbe => verbe !== caseCochee.dataset.v);
          }))
    );
    // un groupe de verbes coché ou décoché d'un coup
    forme.querySelectorAll("[data-groupe]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            const verbes = CJ_GROUPES.find(groupe => groupe[0] === caseCochee.dataset.groupe)[1];
            x.verbes = caseCochee.checked
              ? [...new Set([...x.verbes, ...verbes])]
              : x.verbes.filter(verbe => !verbes.includes(verbe));
          }))
    );
    // temps : la liste reste dans l'ordre habituel des temps (celui de CJ_TEMPS)
    forme.querySelectorAll("[data-temps]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            x.temps = caseCochee.checked
              ? Object.keys(CJ_TEMPS).filter(temps => x.temps.includes(temps) || temps === caseCochee.dataset.temps)
              : x.temps.filter(temps => temps !== caseCochee.dataset.temps);
          }))
    );
    // personnes (0 = je … 5 = ils / elles), toujours dans l'ordre
    forme.querySelectorAll("[data-personne]").forEach(
      caseCochee =>
        (caseCochee.onchange = () =>
          maj(x => {
            const personne = +caseCochee.dataset.personne;
            x.personnes = caseCochee.checked
              ? [...new Set([...x.personnes, personne])].sort((premiere, seconde) => premiere - seconde)
              : x.personnes.filter(per => per !== personne);
          }))
    );
  },
  /* les listes toutes prêtes, l'exercice et ses réglages */
  brancherExercice(forme) {
    const maj = action => this.regler(action);
    // listes de verbes toutes faites : sélection CP (au présent), verbes du cycle 2, ou aucun
    forme.querySelectorAll("[data-pre]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            if (bouton.dataset.pre === "cp") {
              x.verbes = ["être", "avoir", "aller", "chanter", "jouer", "aimer", "regarder", "danser", "manger"];
              x.temps = ["present"];
            } else if (bouton.dataset.pre === "prog")
              x.verbes = [
                "être",
                "avoir",
                ...CJ_GROUPES[1][1],
                ...CJ_GROUPES[7][1],
                "aller",
                "dire",
                "faire",
                "pouvoir",
                "prendre",
                "venir",
                "voir",
                "vouloir",
              ];
            else x.verbes = [];
          }))
    );
    // réglages à choix (sujets, écriture) : data-k nomme le réglage, data-v sa valeur
    forme.querySelectorAll("[data-k]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            x[bouton.dataset.k] = bouton.dataset.v;
          }))
    );
    $("#conjugaisonMarqueurs", forme).onchange = evenement =>
      maj(x => {
        x.marqueurs = evenement.target.checked;
      });
    // nombre de questions par type d'exercice : 0 à 20 (8 au plus pour les tableaux)
    forme.querySelectorAll("[data-exercice]").forEach(
      bouton =>
        (bouton.onclick = () =>
          maj(x => {
            const k = bouton.dataset.exercice;
            x.exercices[k] = Math.max(
              0,
              Math.min(k === "tableau" ? 8 : 20, (x.exercices[k] || 0) + +bouton.dataset.variation)
            );
          }))
    );
  },
  /** Dessine l'aperçu des exercices. */
  apercu() {
    const zone = $("#cgZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele, $("#cgVoirC", this.zone)?.checked);
    A4.apercu(zone, pages, { css: this.CSS });
    const nombreQuestions = Object.values(modele.exercices).reduce((somme, nombre) => somme + (nombre || 0), 0);
    if (!modele.verbes.length || !modele.temps.length)
      $("#cgInfo", this.zone).innerHTML = `<span class="meTrop">Choisissez au moins un verbe et un temps.</span>`;
    else
      $("#cgInfo", this.zone).innerHTML =
        `${modele.verbes.length} verbe${modele.verbes.length > 1 ? "s" : ""} · ${modele.temps.length} temps · ` +
        `${nombreQuestions} question${nombreQuestions > 1 ? "s" : ""} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
  },
};
Preparer.declarerOutil("conjugaison", {
  rang: 40,
  nom: "Conjugaison",
  icone: "conjug",
  aide: "Fiches de conjugaison et leur corrigé : verbes, temps, personnes et exercices au choix.",
  rendre: zone => GenConjug.rendre(zone),
});

export { CJ_TEMPS, Conjug, GenConjug };
