/* =====================================================================
   LABO DES SIGNES : comprendre ce que font les signes +, −, « fois » et =
   (prédire, voir avec des tours de cubes, expliquer). Trois activités :
   Prédis, Signe mystère, La balance. Aucune voix de synthèse.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
(() => {
  "use strict";
  const chercher = (selecteur, racine = document) => racine.querySelector(selecteur);
  const REDUIT = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CLE = "glacis-labo-signes";
  const TH_MAX = (9 * Math.PI) / 180; // inclinaison maximale de la balance
  const TH_CUBE = (4 * Math.PI) / 180; // inclinaison par cube d'écart
  const SERIE = 8;

  /* ---------- état ---------- */
  const etat = { act: "predis", signe: "+", max: 10, vue: "cubes", pieges: false, niveau: "CP" };
  Object.assign(etat, {
    item: null,
    revele: false,
    enCours: false,
    choix: null,
    rateV: null,
    serie: [],
    indiceQuestion: 0,
    jeton: 0,
    D: null,
    geo: null,
    messageTemporaire: "",
    rejeu: false,
  });
  /* réglages : dans « Applis/labo-signes/donnees/reglages.json » quand l'appli tourne dans Glacis (le pont), sinon dans le
   navigateur, pour que la page marche aussi ouverte seule */
  const Donnees = {
    pont: false,
    async demarrer() {
      this.pont = !!(window.MaClasse && (await MaClasse.pret.catch(() => false)));
    },
    /** Lit les réglages enregistrés (dossier de la classe ou navigateur) ; un objet vide à défaut. */
    async lire() {
      if (this.pont) return (await MaClasse.lireJSON("reglages.json", {}).catch(() => ({}))) || {};
      try {
        return JSON.parse(localStorage.getItem(CLE) || "{}");
      } catch (e) {
        return {};
      }
    },
    /** Enregistre les réglages (dossier de la classe ou navigateur). */
    ecrire(valeur) {
      if (this.pont) return MaClasse.ecrireJSON("reglages.json", valeur).catch(e => console.warn("réglages", e));
      try {
        localStorage.setItem(CLE, JSON.stringify(valeur));
      } catch (e) {
        /* page ouverte dans un cadre protégé : rien à garder */
      }
    },
  };
  function sauver() {
    const { act, signe, max, vue, pieges, niveau } = etat;
    Donnees.ecrire({ act, signe, max, vue, pieges, niveau });
  }

  /* ---------- outils ---------- */
  const rnd = (minimum, maximum) => minimum + Math.floor(Math.random() * (maximum - minimum + 1));
  const pick = liste => liste[Math.floor(Math.random() * liste.length)];
  const som = liste => liste.reduce((cumul, terme) => cumul + terme, 0);
  const vivant = jeton => jeton === etat.jeton;
  const wait = millisecondes => new Promise(resoudreDelai => setTimeout(resoudreDelai, REDUIT ? 0 : millisecondes));
  /** Crée un élément HTML avec ses classes et son contenu. */
  function creerElement(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function cubes(tour, nombre, cls) {
    for (let i = 0; i < nombre; i++) tour.append(creerElement("div", "cube " + cls));
  }
  /** Comment s'écrit un signe : le moins long, et « fois » (au CP) ou « × » (au CE1). */
  const GLYPHE = signe => {
    if (signe === "-") return "−";
    if (signe === "x") return etat.niveau === "CE1" ? "×" : "fois";
    return signe;
  };
  const TEINTE = signe => ({ "+": "plus", "-": "moins", x: "fois", "=": "egal", "?": "myst" })[signe];

  /* ---------- questions ---------- */
  function genPredis() {
    const signe = etat.signe === "tout" ? pick(["+", "-", "x"]) : etat.signe,
      maximum = etat.max,
      piege = etat.pieges && Math.random() < 0.35;
    if (signe === "+") {
      if (piege) return { signe, operandeGauche: rnd(1, maximum), operandeDroit: 0 };
      const operandeGauche = rnd(1, maximum - 1);
      return { signe, operandeGauche, operandeDroit: rnd(1, maximum - operandeGauche) };
    }
    if (signe === "-") {
      if (piege) {
        const casPiege = pick(["zero", "tout", "imp", "imp"]);
        if (casPiege === "zero") return { signe, operandeGauche: rnd(1, maximum), operandeDroit: 0 };
        if (casPiege === "tout") {
          const operandeGauche = rnd(1, maximum);
          return { signe, operandeGauche, operandeDroit: operandeGauche };
        }
        const operandeGauche = rnd(1, maximum - 1);
        return { signe, operandeGauche, operandeDroit: rnd(operandeGauche + 1, Math.min(maximum, operandeGauche + 4)) };
      }
      const operandeGauche = rnd(2, maximum);
      return { signe, operandeGauche, operandeDroit: rnd(1, operandeGauche - 1) };
    }
    // Jamais de tour d'un seul cube : « 3 fois 1 » serait à la fois plus grand que la tour (1 → 3)
    // et pareil que 3 (× 1 ne change rien). Le seul « pareil » de fois est « 1 fois la tour ».
    if (piege) {
      if (etat.niveau === "CE1" && Math.random() < 0.4)
        return { signe, operandeGauche: 0, operandeDroit: rnd(2, Math.min(4, maximum)) };
      return { signe, operandeGauche: 1, operandeDroit: rnd(2, Math.min(5, maximum)) };
    }
    const lim = Math.max(maximum, 6); // en « jusqu'à 5 », on va jusqu'à 6 pour avoir 2 fois 3 et 3 fois 2
    const couples = [];
    for (let n = 2; n <= 5; n++)
      for (let tailleGroupe = 2; tailleGroupe <= 5; tailleGroupe++)
        if (n * tailleGroupe <= lim) couples.push([n, tailleGroupe]);
    const [n, tailleGroupe] = pick(couples);
    return { signe, operandeGauche: n, operandeDroit: tailleGroupe };
  }
  /** Une question du « Signe mystère » : un départ, un nombre et le signe caché (+ ou −). */
  function genMystere() {
    const maximum = etat.max;
    if (etat.pieges && Math.random() < 0.2) return { signe: "?0", operandeGauche: rnd(1, maximum), operandeDroit: 0 };
    const signe = pick(["+", "-"]);
    if (signe === "+") {
      const operandeGauche = rnd(1, maximum - 1);
      return { signe, operandeGauche, operandeDroit: rnd(1, maximum - operandeGauche) };
    }
    const operandeGauche = rnd(2, maximum);
    return { signe, operandeGauche, operandeDroit: rnd(1, operandeGauche - 1) };
  }
  /** Coupe un total en deux termes non nuls, différents de ceux de « sauf ». */
  function decomposer(total, sauf) {
    // t en deux termes non nuls, différente de « sauf »
    for (let k = 0; k < 20; k++) {
      const partie = rnd(1, total - 1);
      if (!sauf || (partie !== sauf[0] && partie !== sauf[1])) return [partie, total - partie];
    }
    const partie = rnd(1, total - 1);
    return [partie, total - partie];
  }
  /** Une question de la balance : deux côtés, égaux ou non (avec des pièges si demandé). */
  function genBalance() {
    const maximum = etat.max,
      vrai = Math.random() < 0.5;
    const types = vrai
      ? ["ab=n", "n=ab", "ab=cd"].concat(etat.pieges ? ["ab=ba", "n=ab"] : [])
      : ["ab≠n", "ab≠cd", "n≠ab"].concat(etat.pieges ? ["chaine", "chaine"] : []);
    const type = pick(types),
      total = rnd(Math.min(3, maximum), maximum);
    /** Une valeur proche de la donnée (à un ou deux près), toujours entre 1 et le maximum. */
    const voisin = valeur => {
      const candidat = valeur + pick([-1, 1, -2, 2]);
      if (candidat >= 1 && candidat <= maximum && candidat !== valeur) return candidat;
      return valeur < maximum ? valeur + 1 : valeur - 1;
    };
    switch (type) {
      case "ab=n":
        return { gauche: decomposer(total), droite: [total] };
      case "n=ab":
        return { gauche: [total], droite: decomposer(total), resultatAGauche: true };
      case "ab=cd": {
        const gauche = decomposer(Math.max(total, 3));
        return { gauche: gauche, droite: decomposer(Math.max(total, 3), gauche) };
      }
      case "ab=ba": {
        let gauche = decomposer(total);
        if (gauche[0] === gauche[1]) gauche = decomposer(total);
        return { gauche: gauche, droite: [gauche[1], gauche[0]] };
      }
      case "ab≠n":
        return { gauche: decomposer(total), droite: [voisin(total)] };
      case "n≠ab": {
        const valeurVoisine = Math.max(2, voisin(total));
        return { gauche: [total], droite: decomposer(valeurVoisine) };
      }
      case "ab≠cd": {
        const valeurVoisine = Math.max(2, voisin(total));
        return { gauche: decomposer(Math.max(total, 2)), droite: decomposer(valeurVoisine) };
      }
      case "chaine": {
        const sommeDepart = rnd(2, Math.max(2, maximum - 1)),
          ajout = rnd(1, Math.max(1, maximum - sommeDepart));
        return { gauche: decomposer(sommeDepart), droite: [sommeDepart, ajout], chaine: true };
      }
    }
  }
  /** Une question de l'activité en cours. */
  function genQuestion() {
    if (etat.act === "predis") return genPredis();
    return etat.act === "mystere" ? genMystere() : genBalance();
  }
  /** Tire une question nouvelle, différente de la précédente. */
  function nouvelItem() {
    let item,
      essais = 0;
    do {
      item = genQuestion();
      essais++;
    } while (essais < 12 && etat.item && JSON.stringify(item) === JSON.stringify(etat.item));
    return item;
  }
  function sEff() {
    const item = etat.item;
    if (etat.act !== "mystere") return item.signe;
    return item.signe === "?0" ? etat.choix || "+" : item.signe;
  }
  function resultat(item, signe = item.signe) {
    if (signe === "+") return item.operandeGauche + item.operandeDroit;
    if (signe === "-") return item.operandeGauche - item.operandeDroit;
    return signe === "x" ? item.operandeGauche * item.operandeDroit : item.operandeGauche;
  }
  /** La réponse attendue pour « Prédis » : plus grand, plus petit, pareil ou impossible. */
  function attendu(item) {
    if (item.signe === "-" && item.operandeDroit > item.operandeGauche) return "impossible";
    const valeurFinale = resultat(item),
      ref = item.signe === "x" ? item.operandeDroit : item.operandeGauche;
    if (valeurFinale > ref) return "grand";
    return valeurFinale < ref ? "petit" : "pareil";
  }
  /** Vrai si la réponse choisie est la bonne pour l'activité en cours. */
  function estBon(valeur) {
    const item = etat.item;
    if (etat.act === "predis") return valeur === attendu(item);
    if (etat.act === "mystere") return item.signe === "?0" ? true : valeur === item.signe;
    return valeur === (som(item.gauche) === som(item.droite) ? "oui" : "non");
  }

  /* ---------- pictogrammes des choix ---------- */
  function pictoTour(n, extra) {
    let svg =
      '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><line x1="3" y1="45.5" x2="61" y2="45.5" class="sol"/>';
    for (let i = 0; i < 2; i++) svg += `<rect x="8" y="${36 - 9 * i}" width="12" height="8" rx="2" class="fant"/>`;
    svg += '<line x1="4" y1="26.5" x2="48" y2="26.5" class="rep"/>';
    for (let i = 0; i < n; i++) svg += `<rect x="30" y="${36 - 9 * i}" width="12" height="8" rx="2" class="plein"/>`;
    return svg + extra + "</svg>";
  }
  const PICTO = {
    grand: pictoTour(4, '<path d="M54 31V11M48.5 16.5 54 11l5.5 5.5" class="fl"/>'),
    petit: pictoTour(1, '<path d="M54 13v20M48.5 27.5 54 33l5.5-5.5" class="fl"/>'),
    pareil: pictoTour(2, '<path d="M49 22h10M49 30h10" class="fl"/>'),
    impossible: pictoTour(0, '<path d="M29 23l14 14M43 23 29 37" class="fl rouge"/>'),
    oui: '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 28 25.5 44h13z" class="bp"/><rect x="5" y="25" width="54" height="4" rx="2" class="bb"/><rect x="8" y="14" width="11" height="10" rx="2" class="plein"/><rect x="45" y="14" width="11" height="10" rx="2" class="plein2"/></svg>',
    non: '<svg class="pc" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 28 25.5 44h13z" class="bp"/><g transform="rotate(14 32 27)"><rect x="5" y="25" width="54" height="4" rx="2" class="bb"/><rect x="8" y="15" width="11" height="9" rx="2" class="plein"/><rect x="45" y="15" width="11" height="9" rx="2" class="plein2"/><rect x="45" y="5" width="11" height="9" rx="2" class="plein2"/></g></svg>',
  };
  const BADGE =
    '<svg class="v" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  /** Les réponses proposées pour l'activité en cours (image, libellé, geste). */
  function choixDefs() {
    if (etat.act === "balance")
      return [
        { valeurChoix: "oui", picto: PICTO.oui, lib: "c'est pareil", geste: "pouce en haut" },
        { valeurChoix: "non", picto: PICTO.non, lib: "pas pareil", geste: "pouce en bas" },
      ];
    if (etat.act === "mystere")
      return [
        {
          valeurChoix: "+",
          picto: '<span class="sym mini s-plus"><i class="b h"></i><i class="b v"></i></span>',
          lib: "plus",
          geste: "les bras en croix",
        },
        {
          valeurChoix: "-",
          picto: '<span class="sym mini s-moins"><i class="b h"></i></span>',
          lib: "moins",
          geste: "un bras à plat",
        },
      ];
    const definitions = [
      { valeurChoix: "grand", picto: PICTO.grand, lib: "plus grand", geste: "pouce en haut" },
      { valeurChoix: "petit", picto: PICTO.petit, lib: "plus petit", geste: "pouce en bas" },
      { valeurChoix: "pareil", picto: PICTO.pareil, lib: "pareil", geste: "main à plat" },
    ];
    if (etat.pieges && (etat.signe === "-" || etat.signe === "tout"))
      definitions.push({
        valeurChoix: "impossible",
        picto: PICTO.impossible,
        lib: "impossible",
        geste: "bras croisés",
      });
    return definitions;
  }

  /* ---------- consigne et retour ---------- */
  function consigne() {
    const item = etat.item,
      vueNombres = etat.vue === "nombres";
    if (etat.act === "balance")
      return {
        question: "Peut-on écrire = ?",
        sousQuestion: "Le signe = veut dire : pareil des deux côtés. Est-ce pareil ?",
      };
    if (etat.act === "mystere")
      return {
        question: "Quel signe se cache ?",
        sousQuestion: vueNombres
          ? "Compare le nombre de départ et le nombre d'arrivée."
          : "Compare la tour de départ et la tour d'arrivée.",
      };
    const formuleQuestion = vueNombres
      ? "le résultat sera-t-il plus grand, plus petit ou pareil"
      : "la tour d'arrivée sera-t-elle plus grande, plus petite ou pareille";
    if (item.signe === "x")
      return {
        question: "Que va-t-il se passer ?",
        sousQuestion: `${item.operandeGauche} ${GLYPHE("x")} ${vueNombres ? "le nombre" : "la tour"} : ${formuleQuestion} ${vueNombres ? "que ce nombre" : "que la tour"} ?`,
      };
    return {
      question: "Que va-t-il se passer ?",
      sousQuestion: `Après le signe ${GLYPHE(item.signe)}, ${formuleQuestion} ${vueNombres ? "que le nombre de départ" : "que la tour de départ"} ?`,
    };
  }
  /** Les mots du retour qui changent selon la vue (cubes ou nombres). */
  function motsDeLaVue() {
    const vueNombres = etat.vue === "nombres";
    return {
      vueNombres,
      ecrireQuantite: n => (vueNombres ? `${n}` : `${n} cube${n > 1 ? "s" : ""}`),
      laTour: vueNombres ? "le nombre" : "la tour",
      LaTour: vueNombres ? "Le nombre" : "La tour",
    };
  }
  /** Le début du retour : « Oui ! », « Pas tout à fait. » ou rien, selon la réponse donnée. */
  function debutDuRetour() {
    if (etat.choix == null) return "";
    const juste = etat.act === "mystere" ? !etat.rateV : estBon(etat.choix);
    if (juste) return "Oui ! ";
    return etat.act === "mystere" ? "" : "Pas tout à fait. ";
  }
  /** Le retour de la balance : pareil des deux côtés ou non. */
  function retourBalance(item, debut) {
    const totalGauche = som(item.gauche),
      totalDroit = som(item.droite),
      ecritureGauche = item.gauche.join(" + "),
      ecritureDroite = item.droite.join(" + ");
    if (totalGauche === totalDroit)
      return {
        premiereLigne:
          debut + `Il y a ${totalGauche} de chaque côté : on peut écrire ${ecritureGauche} = ${ecritureDroite}.`,
        secondeLigne: item.resultatAGauche
          ? "Le résultat peut aussi s'écrire avant le signe =."
          : "Le signe = veut dire : la même quantité des deux côtés.",
      };
    return {
      premiereLigne: debut + `Il y a ${totalGauche} d'un côté et ${totalDroit} de l'autre : on ne peut pas écrire = !`,
      secondeLigne: item.chaine
        ? `On n'enchaîne pas les calculs avec = : on écrit ${ecritureGauche} = ${totalGauche}, puis ${ecritureDroite} = ${totalDroit}.`
        : "On écrit = seulement quand c'est pareil des deux côtés.",
    };
  }
  /** Le retour du signe mystère : le signe trouvé et ce qu'il a fait à la tour. */
  function retourMystere(item, debut, mots) {
    if (item.signe === "?0")
      return {
        premiereLigne: "Les deux marchent ! Ajouter 0 ou enlever 0 : rien ne change.",
        secondeLigne: "+ 0 et − 0 ne changent rien.",
      };
    const signe = sEff();
    return {
      premiereLigne:
        debut +
        `C'est le signe ${GLYPHE(signe)} : ${mots.laTour} a ${signe === "+" ? "grandi" : "rapetissé"} (${mots.ecrireQuantite(resultat(item, signe))} au lieu de ${item.operandeGauche}).`,
      secondeLigne:
        signe === "+"
          ? "Avec +, on ajoute : on obtient plus qu'au départ."
          : "Avec −, on enlève : on obtient moins qu'au départ.",
    };
  }
  /** Le retour de « + » : ce qui a grandi, ou « + 0 ». */
  function retourPlus(item, debut, mots) {
    if (item.operandeDroit === 0)
      return {
        premiereLigne:
          debut +
          `On n'a rien ajouté : ${mots.laTour} reste pareil${mots.vueNombres ? "" : "le"} (${mots.ecrireQuantite(item.operandeGauche)}).`,
        secondeLigne: "+ 0 ne change rien.",
      };
    return {
      premiereLigne:
        debut +
        `${mots.LaTour} a grandi : ${mots.ecrireQuantite(item.operandeGauche + item.operandeDroit)} au lieu de ${item.operandeGauche}.`,
      secondeLigne: "Avec +, on ajoute : on obtient plus qu'au départ.",
    };
  }
  /** Le retour de « − » : impossible, rien enlevé, tout enlevé, ou ce qui reste. */
  function retourMoins(item, debut, mots) {
    const { operandeGauche, operandeDroit } = item;
    if (operandeDroit > operandeGauche)
      return {
        premiereLigne:
          debut + `Impossible : on ne peut pas enlever ${operandeDroit}, il n'y en a que ${operandeGauche} !`,
        secondeLigne: "Avec −, on ne peut pas enlever plus que ce qu'on a.",
      };
    if (operandeDroit === 0)
      return {
        premiereLigne:
          debut +
          `On n'a rien enlevé : ${mots.laTour} reste pareil${mots.vueNombres ? "" : "le"} (${mots.ecrireQuantite(operandeGauche)}).`,
        secondeLigne: "− 0 ne change rien.",
      };
    if (operandeDroit === operandeGauche)
      return {
        premiereLigne: debut + "On a tout enlevé : il ne reste rien !",
        secondeLigne: `${operandeGauche} − ${operandeGauche} = 0.`,
      };
    return {
      premiereLigne:
        debut +
        `${mots.LaTour} a rapetissé : ${mots.ecrireQuantite(operandeGauche - operandeDroit)} au lieu de ${operandeGauche}.`,
      secondeLigne: "Avec −, on enlève : on obtient moins qu'au départ.",
    };
  }
  /** Le retour de « fois » : la même quantité recopiée plusieurs fois (« × » au CE1). */
  function retourFois(item, debut, mots) {
    const n = item.operandeGauche,
      tailleGroupe = item.operandeDroit,
      ajouts = Array(Math.max(n, 1)).fill(tailleGroupe).join(" + "),
      ce1 = etat.niveau === "CE1";
    if (n === 0)
      return {
        premiereLigne: debut + `0 fois ${mots.laTour} : il n'y a rien.`,
        secondeLigne: `0 × ${tailleGroupe} = 0.`,
      };
    if (n === 1)
      return {
        premiereLigne: debut + `1 fois ${mots.laTour}, c'est ${mots.laTour} : pareil !`,
        secondeLigne: ce1 ? `1 × ${tailleGroupe} = ${tailleGroupe}.` : `1 fois ${tailleGroupe}, c'est ${tailleGroupe}.`,
      };
    return ce1
      ? {
          premiereLigne: debut + `${n} × ${tailleGroupe} = ${n * tailleGroupe} : c'est ${ajouts}.`,
          secondeLigne: "Avec ×, on recopie la même quantité plusieurs fois.",
        }
      : {
          premiereLigne: debut + `${n} fois ${tailleGroupe}, c'est ${ajouts} = ${n * tailleGroupe}.`,
          secondeLigne: "« Fois » : on recopie la même quantité plusieurs fois.",
        };
  }
  /** Les deux lignes d'explication affichées après la réponse (« à retenir » compris). */
  function texteRetour() {
    const item = etat.item,
      debut = debutDuRetour(),
      mots = motsDeLaVue();
    if (etat.act === "balance") return retourBalance(item, debut);
    if (etat.act === "mystere") return retourMystere(item, debut, mots);
    const signe = sEff();
    if (signe === "+") return retourPlus(item, debut, mots);
    if (signe === "-") return retourMoins(item, debut, mots);
    return retourFois(item, debut, mots);
  }
  /** Le petit mot qui invite à répondre, selon l'activité. */
  function indice() {
    if (etat.act === "balance") return "Pareil, ou pas pareil ?";
    if (etat.act === "mystere") return "Plus, ou moins ?";
    return "Choisis, puis regarde !";
  }

  /* ---------- mouvements ---------- */
  function vole(element, depart, { dur = 560, delai = 0, saut = 44 } = {}) {
    if (REDUIT) return Promise.resolve();
    const rectActuel = element.getBoundingClientRect(),
      dx = depart.left - rectActuel.left,
      dy = depart.top - rectActuel.top,
      pic = Math.min(dy, 0) - saut;
    const x = element.animate(
      { translate: [`${dx}px 0`, "0 0"] },
      { duration: dur, delay: delai, easing: "cubic-bezier(.4,0,.25,1)", fill: "backwards" }
    );
    const y = element.animate(
      [
        { transform: `translateY(${dy}px)`, easing: "cubic-bezier(.2,.65,.4,1)" },
        { transform: `translateY(${pic}px)`, offset: 0.42, easing: "cubic-bezier(.55,0,.8,.3)" },
        { transform: "translateY(0)" },
      ],
      { duration: dur, delay: delai, fill: "backwards" }
    );
    return Promise.all([x.finished, y.finished]).catch(() => {});
  }
  /** Petit rebond d'un cube qui se pose. */
  function clac(element) {
    if (!REDUIT)
      element.animate(
        [{ transform: "scale(1.14,.8)" }, { transform: "scale(.97,1.05)", offset: 0.55 }, { transform: "none" }],
        { duration: 260, easing: "ease-out" }
      );
  }
  /** Fait gonfler un élément un instant pour attirer l'œil. */
  function pulse(element) {
    if (!REDUIT && element)
      element.animate(
        [{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: 0.35 }, { transform: "scale(1)" }],
        {
          duration: 560,
          easing: "cubic-bezier(.3,1.5,.5,1)",
        }
      );
  }
  /** Secoue un élément de gauche à droite. */
  function secoue(element) {
    if (!REDUIT && element)
      element.animate(
        [
          { translate: "0" },
          { translate: "-9px 0" },
          { translate: "8px 0" },
          { translate: "-5px 0" },
          { translate: "3px 0" },
          { translate: "0" },
        ],
        { duration: 460, composite: "add" }
      );
  }
  /** Fait apparaître un élément en grossissant. */
  function apparait(element) {
    if (!REDUIT)
      element.animate(
        [
          { transform: "scale(.3)", opacity: 0 },
          { transform: "scale(1.12)", opacity: 1, offset: 0.6 },
          { transform: "none" },
        ],
        { duration: 480, easing: "ease-out" }
      );
  }
  /** Fait disparaître un élément en rapetissant. */
  function efface(element) {
    if (REDUIT) return Promise.resolve();
    return element
      .animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.6)" },
        ],
        { duration: 260, easing: "ease-in", fill: "forwards" }
      )
      .finished.catch(() => {});
  }

  /* ---------- scène des opérations ---------- */
  function construireSym(signe) {
    const symbole = creerElement("div", "sym s-" + TEINTE(signe));
    if (signe === "+") symbole.append(creerElement("i", "b h"), creerElement("i", "b v"));
    else if (signe === "-") symbole.append(creerElement("i", "b h"));
    else if (signe === "x") {
      if (etat.niveau === "CE1") {
        symbole.classList.add("croix");
        symbole.append(creerElement("i", "b h"), creerElement("i", "b v"));
      } else symbole.append(creerElement("span", "mot", "fois"));
    } else symbole.append(creerElement("span", "mot q", "?"));
    return symbole;
  }
  /** Le tampon de la multiplication : un manche, une semelle qui porte le nombre de fois, et un compteur. */
  function construireTampon(n) {
    const tampon = creerElement("div", "tampon");
    tampon.append(
      creerElement("div", "manche"),
      creerElement("div", "cou"),
      creerElement("div", "semelle", String(n)),
      creerElement("div", "compteur", "")
    );
    return tampon;
  }

  /** Les emplacements de l'opération, chacun avec son puits : départ, signe, deuxième nombre, flèche, résultat. */
  function creerEmplacements(decor, operation, signeAffiche) {
    /** Un emplacement de la ligne, posé dans l'opération. */
    const slot = classe => {
      const emplacement = creerElement("div", "slot " + classe);
      operation.append(emplacement);
      return emplacement;
    };
    /** Un puits dans un emplacement : là où se posent les cubes ou le nombre. */
    const puits = emplacement => {
      const puits = creerElement("div", "puits");
      emplacement.append(puits);
      return puits;
    };
    decor.sA = slot("sA");
    decor.pA = puits(decor.sA);
    decor.sS = slot("sSym");
    decor.sym = construireSym(signeAffiche);
    decor.sS.append(decor.sym);
    decor.sB = slot("sB");
    decor.pB = puits(decor.sB);
    decor.sF = slot("sFl");
    decor.sF.innerHTML = '<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M4 12h37M33 4.5l8 7.5-8 7.5"/></svg>';
    decor.sR = slot("sR");
    decor.pR = puits(decor.sR);
  }
  /** Pose l'opérande de gauche : le tampon (pour « fois »), le nombre ou la tour de départ. */
  function poserOperandeGauche(decor, contexte) {
    const { item, signe, myst, vueNombres } = contexte;
    if (signe === "x" && !myst) {
      decor.tampon = construireTampon(item.operandeGauche);
      decor.pA.append(decor.tampon);
    } else if (vueNombres) {
      decor.pA.append((decor.nbA = creerElement("div", "nb c-a", String(item.operandeGauche))));
    } else {
      decor.aTour = creerElement("div", "tour");
      decor.pA.append(decor.aTour);
    }
  }
  /** Pose l'opérande de droite : le nombre ou la tour qu'on ajoute, enlève ou recopie. */
  function poserOperandeDroit(decor, contexte) {
    const { item, signe, cache, vueNombres } = contexte;
    if (vueNombres) {
      decor.pB.append(
        (decor.nbB = creerElement(
          "div",
          "nb " + (signe === "-" && !cache ? "moins" : "c-b"),
          String(item.operandeDroit)
        ))
      );
    } else {
      decor.bTour = creerElement("div", "tour");
      decor.pB.append(decor.bTour);
    }
  }
  /** Pose l'arrivée : le résultat (ou un point d'interrogation tant qu'il est inconnu). */
  function poserArrivee(decor, contexte) {
    const { item, signe, myst, fin, vueNombres } = contexte;
    if (vueNombres) {
      if (fin || myst) decor.pR.append((decor.nbR = resultatNb(item, signe)));
      else decor.pR.append((decor.inconnu = creerElement("div", "inconnu", "?")));
    } else {
      decor.rTour = creerElement("div", "tour");
      if (!fin && !myst) decor.pR.append((decor.inconnu = creerElement("div", "inconnu", "?")));
      decor.pR.append(decor.rTour);
    }
  }
  /** Pose les drapeaux « départ », « la tour » et « arrivée ». */
  function poserDrapeaux(decor, contexte) {
    const { signe, myst } = contexte;
    const pRef = signe === "x" && !myst ? decor.pB : decor.pA;
    pRef.prepend(creerElement("div", "drapeau", signe === "x" && !myst ? "la tour" : "départ"));
    if (myst) decor.pR.prepend(creerElement("div", "drapeau", "arrivée"));
  }
  /** Remplit les tours de cubes : au départ de la question, ou le résultat une fois la réponse donnée. */
  function remplirLesTours(decor, contexte) {
    const { item, signe, myst, fin, vueNombres } = contexte;
    if (vueNombres) return;
    if (myst && !fin) {
      cubes(decor.aTour, item.operandeGauche, "c-a");
      cubes(decor.bTour, item.operandeDroit, "c-b");
      cubes(decor.rTour, resultat(item, item.signe === "?0" ? "+" : item.signe), "c-a");
    } else if (!fin) {
      if (signe === "+") {
        cubes(decor.aTour, item.operandeGauche, "c-a");
        cubes(decor.bTour, item.operandeDroit, "c-b");
      } else if (signe === "-") {
        cubes(decor.aTour, item.operandeGauche, "c-a");
        cubes(decor.bTour, item.operandeDroit, "vide moins");
      } else cubes(decor.bTour, item.operandeDroit, "c-b");
    } else remplirFinal(decor, item, signe);
  }
  /** Pose l'écriture de l'opération sous les tours : « 3 + 2 = ? », une colonne par terme. */
  function poserEcritures(decor, operation, contexte) {
    const { item, signe, myst, fin, cache } = contexte;
    const poserEcriture = (contenu, colonne, cls = "") => {
      const texte = creerElement("div", "ecrit " + cls, contenu);
      texte.style.gridColumn = colonne;
      operation.append(texte);
      return texte;
    };
    poserEcriture(String(item.operandeGauche), 1);
    decor.eSym = poserEcriture(
      cache ? "?" : GLYPHE(signe),
      2,
      "t-" + TEINTE(cache ? "?" : signe) + (cache || GLYPHE(signe) !== "fois" ? " gros" : "")
    );
    poserEcriture(String(item.operandeDroit), 3);
    poserEcriture("=", 4, "t-egal");
    decor.eR = poserEcriture("", 5);
    majEcritR(decor, item, signe, fin || myst);
  }
  /** Le décor d'une opération : tours de cubes ou nombres, signe, flèche, résultat et écriture. */
  function construireOp() {
    const item = etat.item,
      myst = etat.act === "mystere",
      fin = etat.revele,
      vueNombres = etat.vue === "nombres";
    const signe = sEff(),
      cache = myst && !fin;
    const contexte = { item, signe, myst, fin, cache, vueNombres };
    const operation = creerElement("div", "op"),
      decor = { boiteOperation: operation, signe };
    creerEmplacements(decor, operation, cache ? "?" : signe);
    poserOperandeGauche(decor, contexte);
    poserOperandeDroit(decor, contexte);
    poserArrivee(decor, contexte);
    poserDrapeaux(decor, contexte);
    remplirLesTours(decor, contexte);
    poserEcritures(decor, operation, contexte);
    decor.repere = creerElement("div", "repere");
    operation.append(decor.repere);
    return decor;
  }
  /** Le résultat en nombre, ou « impossible » quand on enlève plus qu'on n'a. */
  function resultatNb(item, signe) {
    if (signe === "-" && item.operandeDroit > item.operandeGauche) {
      const mot = creerElement("div", "impossible", "impossible");
      return mot;
    }
    return creerElement("div", "nb res", String(resultat(item, signe)));
  }
  /** Écrit le résultat dans l'écriture (« ? » tant qu'il est inconnu). */
  function majEcritR(decor, item, signe, connu) {
    if (!connu) decor.eR.innerHTML = '<span class="inc">?</span>';
    else if (signe === "-" && item.operandeDroit > item.operandeGauche)
      decor.eR.innerHTML = '<span class="imp">impossible</span>';
    else decor.eR.textContent = String(resultat(item, signe));
  }
  /** Remplit les tours de la fin : ce qui reste, ce qui est ajouté ou ce qui est répété. */
  function remplirFinal(decor, item, signe) {
    if (signe === "+") {
      cubes(decor.aTour, item.operandeGauche, "vide");
      cubes(decor.bTour, item.operandeDroit, "vide");
      cubes(decor.rTour, item.operandeGauche, "c-a");
      cubes(decor.rTour, item.operandeDroit, "c-b");
    } else if (signe === "-") {
      cubes(decor.aTour, item.operandeGauche, "vide");
      if (item.operandeDroit <= item.operandeGauche) {
        cubes(decor.bTour, item.operandeDroit, "c-out");
        cubes(decor.rTour, item.operandeGauche - item.operandeDroit, "c-a");
      } else {
        cubes(decor.bTour, item.operandeGauche, "c-out");
        cubes(decor.bTour, item.operandeDroit - item.operandeGauche, "vide moins");
        decor.pR.prepend(creerElement("div", "impossible", "impossible"));
      }
    } else {
      cubes(decor.bTour, item.operandeDroit, "c-b");
      for (let repetition = 0; repetition < item.operandeGauche; repetition++)
        for (let i = 0; i < item.operandeDroit; i++)
          decor.rTour.append(
            creerElement(
              "div",
              `cube c-b${repetition % 2 ? " clair" : ""}${i === 0 && repetition > 0 ? " g-debut" : ""}`
            )
          );
      if (decor.tampon) decor.tampon.querySelector(".compteur").textContent = `${item.operandeGauche} fois`;
    }
  }
  /** Trace la ligne repère à la hauteur du dernier cube de la tour de départ, avec une animation si demandé. */
  function placerRepere(decor, anime) {
    if (etat.vue === "nombres" || !decor || !decor.repere) return Promise.resolve();
    const ref = decor.signe === "x" && etat.act !== "mystere" ? decor.bTour : decor.aTour;
    if (!ref || !ref.lastElementChild) return Promise.resolve();
    const boiteOp = decor.boiteOperation.getBoundingClientRect(),
      cube = ref.lastElementChild.getBoundingClientRect();
    const x1 = (decor.signe === "x" && etat.act !== "mystere" ? decor.sB : decor.sA).getBoundingClientRect().left + 6,
      x2 = decor.sR.getBoundingClientRect().right - 6;
    Object.assign(decor.repere.style, {
      display: "block",
      left: x1 - boiteOp.left + "px",
      top: cube.top - boiteOp.top - 1.5 + "px",
      width: x2 - x1 + "px",
    });
    if (!anime || REDUIT) return Promise.resolve();
    return decor.repere
      .animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: 520,
        easing: "cubic-bezier(.4,0,.2,1)",
      })
      .finished.catch(() => {});
  }
  /** Fait voler des cubes d'une tour à l'autre, un par un, puis les fait claquer. */
  function transferer(src, dst, cls, { stagger = 70, saut = 44, dur = 560 } = {}) {
    const pleins = [...src.children].filter(cube => !cube.classList.contains("vide"));
    return Promise.all(
      pleins.map((cube, i) => {
        const rectangle = cube.getBoundingClientRect();
        const n = creerElement("div", "cube " + cls);
        dst.append(n);
        cube.className = "cube vide";
        return vole(n, rectangle, { delai: i * stagger, saut, dur }).then(() => clac(n));
      })
    );
  }
  /** Signe mystère : le signe caché apparaît et l'ancien résultat s'efface. Faux si la question a changé entre-temps. */
  async function devoilerLeSigne(jeton, decor, signe) {
    const neuf = construireSym(signe);
    decor.sym.replaceWith(neuf);
    decor.sym = neuf;
    apparait(neuf);
    decor.eSym.textContent = GLYPHE(signe);
    decor.eSym.className = "ecrit gros t-" + TEINTE(signe);
    await wait(500);
    if (!vivant(jeton)) return false;
    if (etat.vue !== "nombres") {
      await Promise.all([...decor.rTour.children].map(cube => efface(cube)));
      decor.rTour.innerHTML = "";
      if (signe === "-") [...decor.bTour.children].forEach(cube => (cube.className = "cube vide moins"));
    } else {
      await efface(decor.nbR);
      decor.nbR.remove();
      if (signe === "-") decor.nbB.className = "nb moins";
    }
    await wait(300);
    return vivant(jeton);
  }
  /** Vue en nombres : le résultat apparaît (et on secoue le nombre enlevé s'il y en a trop). */
  async function resultatEnNombres(jeton, decor, item, signe) {
    await wait(250);
    if (!vivant(jeton)) return;
    const blocResultat = resultatNb(item, signe);
    decor.pR.append(blocResultat);
    apparait(blocResultat);
    majEcritR(decor, item, signe, true);
    apparait(decor.eR);
    if (signe === "-" && item.operandeDroit > item.operandeGauche) secoue(decor.nbB);
    await wait(500);
  }
  /** Le signe + : les cubes de la tour de départ puis ceux qu'on ajoute passent dans la tour d'arrivée. */
  async function animerPlus(jeton, decor) {
    await transferer(decor.aTour, decor.rTour, "c-a", { stagger: 55 });
    if (!vivant(jeton)) return false;
    await wait(180);
    await transferer(decor.bTour, decor.rTour, "c-b", { stagger: 120, saut: 64 });
    return true;
  }
  /** Le signe − : la tour de départ passe dans l'arrivée, puis les cubes du haut s'envolent vers la tour à enlever. */
  async function animerMoins(jeton, decor, item) {
    await transferer(decor.aTour, decor.rTour, "c-a", { stagger: 55 });
    if (!vivant(jeton)) return false;
    await wait(260);
    const enfants = [...decor.rTour.children],
      nombreARetirer = Math.min(item.operandeDroit, enfants.length),
      haut = enfants.slice(enfants.length - nombreARetirer).reverse();
    haut.forEach(cube => cube.classList.add("part"));
    await wait(700);
    if (!vivant(jeton)) return false;
    const cases = [...decor.bTour.children];
    await Promise.all(
      haut.map((cube, i) => {
        const rectangle = cube.getBoundingClientRect();
        cube.remove();
        const caseTour = cases[i];
        caseTour.className = "cube c-out";
        return vole(caseTour, rectangle, { delai: i * 120, saut: 56 }).then(() => clac(caseTour));
      })
    );
    if (!vivant(jeton)) return false;
    if (item.operandeDroit > item.operandeGauche) {
      cases.slice(item.operandeGauche).forEach(caseTour => caseTour.classList.add("manque"));
      secoue(decor.bTour);
      await wait(400);
      const mot = creerElement("div", "impossible", "impossible");
      decor.pR.prepend(mot);
      apparait(mot);
    }
    return true;
  }
  /** Le signe « fois » : le tampon recopie la tour modèle autant de fois que demandé. */
  async function animerFois(jeton, decor, item) {
    const modele = [...decor.bTour.children],
      compteur = decor.tampon.querySelector(".compteur");
    if (item.operandeGauche === 0) {
      compteur.textContent = "0 fois";
      secoue(decor.tampon);
      await wait(500);
    }
    for (let repetition = 0; repetition < item.operandeGauche; repetition++) {
      if (!REDUIT)
        decor.tampon.animate(
          [{ transform: "none" }, { transform: "translateY(9px) scaleY(.92)" }, { transform: "none" }],
          { duration: 300, easing: "ease-out" }
        );
      compteur.textContent = `${repetition + 1} fois`;
      await Promise.all(
        modele.map((cube, i) => {
          const rectangle = cube.getBoundingClientRect();
          const copie = creerElement(
            "div",
            `cube c-b${repetition % 2 ? " clair" : ""}${i === 0 && repetition > 0 ? " g-debut" : ""}`
          );
          decor.rTour.append(copie);
          return vole(copie, rectangle, { delai: i * 45, saut: 70, dur: 620 }).then(() => clac(copie));
        })
      );
      if (!vivant(jeton)) return false;
      await wait(220);
    }
    return true;
  }
  /** Joue l'animation de l'opération jusqu'au résultat ; elle s'arrête si une autre question la remplace. */
  async function animOp(jeton, decor) {
    const item = etat.item,
      signe = decor.signe,
      myst = etat.act === "mystere";
    if (myst && !(await devoilerLeSigne(jeton, decor, signe))) return;
    pulse(decor.sym);
    if (decor.inconnu) {
      await efface(decor.inconnu);
      decor.inconnu.remove();
      decor.inconnu = null;
    }
    if (!vivant(jeton)) return;
    if (etat.vue === "nombres") {
      await resultatEnNombres(jeton, decor, item, signe);
      return;
    }
    if (!myst) await placerRepere(decor, true);
    if (!vivant(jeton)) return;
    let jusquAuBout;
    if (signe === "+") jusquAuBout = await animerPlus(jeton, decor);
    else if (signe === "-") jusquAuBout = await animerMoins(jeton, decor, item);
    else jusquAuBout = await animerFois(jeton, decor, item);
    if (!jusquAuBout) return;
    majEcritR(decor, item, signe, true);
    apparait(decor.eR);
  }

  /* ---------- balance ---------- */
  function construirePlat(termes, cls) {
    const plateau = creerElement("div", "plat"),
      charge = creerElement("div", "charge");
    termes.forEach((terme, i) => {
      if (etat.vue === "nombres") charge.append(creerElement("div", "nb " + cls[i], String(terme)));
      else {
        const tour = creerElement("div", "tour");
        cubes(tour, terme, cls[i]);
        charge.append(tour);
      }
    });
    plateau.append(charge, creerElement("div", "assiette"), creerElement("div", "tige"));
    return plateau;
  }
  /** Le décor de la balance : sol, pied, socle, fléau, deux plateaux et écriture. */
  function construireBalance() {
    const item = etat.item,
      balance = creerElement("div", "bal"),
      decor = { bal: balance };
    decor.sol = creerElement("div", "sol");
    decor.pied = creerElement("div", "pied");
    decor.socle = creerElement("div", "socle");
    decor.fleau = creerElement("div", "fleau");
    decor.fleau.append(creerElement("i", "axe"));
    decor.platG = construirePlat(item.gauche, ["c-a", "c-b"]);
    decor.platD = construirePlat(item.droite, ["c-c", "c-d"]);
    const ecritureBalance = creerElement("div", "ecrit-bal");
    decor.eg = creerElement("span", "", item.gauche.join(" + "));
    decor.eq = creerElement("span", "eq", "=");
    decor.ed = creerElement("span", "", item.droite.join(" + "));
    ecritureBalance.append(decor.eg, decor.eq, decor.ed);
    balance.append(decor.sol, decor.pied, decor.socle, decor.fleau, decor.platG, decor.platD, ecritureBalance);
    return decor;
  }
  /** Les mesures de la balance d'après la place disponible et la plus haute tour. */
  function geoBalance(largeur, hauteur, nombreCubes) {
    const gap = 3,
      ecritH = Math.max(46, Math.min(72, hauteur * 0.14)),
      sol = hauteur - ecritH - 6;
    const demiFleau = Math.min(largeur * 0.23, 400),
      montee = demiFleau * Math.sin(TH_MAX);
    let tailleCube = (sol - 2 * montee - 30 - nombreCubes * gap) / (nombreCubes + 0.6);
    let pivotH = Math.max(1.2 * tailleCube, montee + 8);
    tailleCube = (sol - pivotH - montee - 26 - nombreCubes * gap) / (nombreCubes + 0.6);
    tailleCube = Math.floor(Math.max(10, Math.min(tailleCube, 58, demiFleau * 0.34)));
    pivotH = Math.max(1.2 * tailleCube, montee + 8);
    return {
      W: largeur,
      H: hauteur,
      tailleCube,
      L: demiFleau,
      sol,
      pivotY: sol - pivotH,
      pivotH,
      tige: Math.round(Math.max(10, 0.6 * tailleCube)),
      eqH: Math.max(8, Math.min(18, Math.round(0.34 * tailleCube))),
      eqW: Math.max(48, Math.min(110, 2.1 * tailleCube)),
      pivotX: largeur / 2,
    };
  }
  /** Pose une boîte (position, largeur, hauteur) sur un élément. */
  const boite = (element, cadre, h) =>
    Object.assign(element.style, {
      left: cadre.left + "px",
      top: cadre.top + "px",
      width: cadre.width + "px",
      height: h + "px",
    });
  function cible(item) {
    const ecart = som(item.droite) - som(item.gauche);
    return Math.max(-TH_MAX, Math.min(TH_MAX, ecart * TH_CUBE));
  }
  /** Place les deux plateaux aux bouts du fléau penché de l'angle donné. */
  function placerPlats(decor, angle, surFleau) {
    const geometrie = etat.geo,
      cos = Math.cos(angle),
      sin = Math.sin(angle);
    [
      [decor.platG, geometrie.pivotX - geometrie.L * cos, geometrie.pivotY - geometrie.L * sin],
      [decor.platD, geometrie.pivotX + geometrie.L * cos, geometrie.pivotY + geometrie.L * sin],
    ].forEach(([plateau, x, y]) => {
      const basPlat = surFleau ? y - geometrie.tige : geometrie.sol;
      plateau.style.transform = `translate(${x - plateau.offsetWidth / 2}px, ${basPlat - plateau.offsetHeight}px)`;
    });
  }
  /** Penche le fléau de l'angle donné et replace les plateaux. */
  function incliner(decor, angle) {
    decor.theta = angle;
    decor.fleau.style.transform = `rotate(${angle}rad)`;
    placerPlats(decor, angle, true);
  }
  /** Place tous les éléments de la balance, au repos ou montés quand la réponse est donnée. */
  function poserBalance(decor, fin) {
    const geometrie = etat.geo,
      { pivotX, pivotY, L: demiFleau, sol, eqH, eqW, tailleCube, pivotH } = geometrie;
    decor.sol.style.top = sol + "px";
    Object.assign(decor.pied.style, {
      left: pivotX - pivotH * 0.55 + "px",
      width: pivotH * 1.1 + "px",
      top: pivotY + "px",
      height: sol - eqH - pivotY + 2 + "px",
      transform: fin ? "none" : "scaleY(0)",
    });
    const socW = Math.max(3 * tailleCube, pivotH * 1.7);
    decor.socFin = { left: pivotX - socW / 2, top: sol - eqH, width: socW };
    decor.flFin = { left: pivotX - demiFleau - eqH, top: pivotY - eqH / 2, width: 2 * demiFleau + 2 * eqH };
    const haut = Math.max(decor.platG.offsetHeight, decor.platD.offsetHeight) - 10,
      yEq = sol - 10 - haut / 2,
      ecart = eqH * 1.75;
    decor.flDeb = { left: pivotX - eqW / 2, top: yEq - ecart / 2 - eqH / 2, width: eqW };
    decor.socDeb = { left: pivotX - eqW / 2, top: yEq + ecart / 2 - eqH / 2, width: eqW };
    boite(decor.fleau, fin ? decor.flFin : decor.flDeb, eqH);
    boite(decor.socle, fin ? decor.socFin : decor.socDeb, eqH);
    decor.bal.classList.toggle("montee", fin);
    if (fin) incliner(decor, cible(etat.item));
    else {
      decor.fleau.style.transform = "none";
      placerPlats(decor, 0, false);
    }
    decor.eg.style.left = pivotX - demiFleau + "px";
    decor.eq.style.left = pivotX + "px";
    decor.ed.style.left = pivotX + demiFleau + "px";
    if (fin) marquerEgal(decor);
  }
  /** Marque le signe = comme juste ou non selon que les deux côtés sont égaux. */
  function marquerEgal(decor) {
    const estEgal = som(etat.item.gauche) === som(etat.item.droite);
    decor.eq.classList.toggle("ok", estEgal);
    decor.eq.classList.toggle("non", !estEgal);
  }
  /** Fait glisser un élément d'une boîte à une autre (position et largeur). */
  function morph(element, depart, arrivee, h, dur) {
    if (REDUIT) {
      boite(element, arrivee, h);
      return Promise.resolve();
    }
    const animation = element.animate(
      [
        { left: depart.left + "px", top: depart.top + "px", width: depart.width + "px" },
        { left: arrivee.left + "px", top: arrivee.top + "px", width: arrivee.width + "px" },
      ],
      { duration: dur, easing: "cubic-bezier(.55,0,.2,1)", fill: "forwards" }
    );
    return animation.finished
      .catch(() => {})
      .then(() => {
        boite(element, arrivee, h);
        animation.cancel();
      });
  }
  /** Penche le fléau jusqu'à l'angle visé en rebondissant comme un ressort. */
  function ressort(jeton, decor, cibleTh, elan) {
    return new Promise(resoudre => {
      let angle = decor.theta || 0,
        vitesse = elan,
        prec = performance.now();
      const raideur = 55,
        amort = 6.5;
      /** Un pas de la simulation du ressort, à chaque image. */
      function pas(instant) {
        if (!vivant(jeton)) return resoudre();
        const ecartTemps = Math.min(0.032, (instant - prec) / 1000);
        prec = instant;
        vitesse += (-raideur * (angle - cibleTh) - amort * vitesse) * ecartTemps;
        angle += vitesse * ecartTemps;
        incliner(decor, angle);
        if (Math.abs(angle - cibleTh) < 0.0006 && Math.abs(vitesse) < 0.003) {
          incliner(decor, cibleTh);
          return resoudre();
        }
        requestAnimationFrame(pas);
      }
      requestAnimationFrame(pas);
    });
  }
  /** Joue l'animation de la balance : le signe = devient fléau, les plateaux montent, le fléau se penche. */
  async function animBalance(jeton, decor) {
    const geometrie = etat.geo;
    pulse(decor.eq);
    await wait(450);
    if (!vivant(jeton)) return;
    // le « = » devient la balance : la barre du haut devient le fléau, celle du bas le socle,
    // et les plateaux montent en même temps sur le fléau
    const anciennesPositions = [decor.platG, decor.platD].map(plateau => plateau.style.transform);
    placerPlats(decor, 0, true);
    decor.theta = 0;
    const montee = REDUIT
      ? []
      : [decor.platG, decor.platD].map((plateau, i) =>
          plateau
            .animate([{ transform: anciennesPositions[i] }, { transform: plateau.style.transform }], {
              duration: 760,
              delay: 120,
              easing: "cubic-bezier(.45,0,.2,1.15)",
              fill: "backwards",
            })
            .finished.catch(() => {})
        );
    await Promise.all([
      morph(decor.fleau, decor.flDeb, decor.flFin, geometrie.eqH, 720),
      morph(decor.socle, decor.socDeb, decor.socFin, geometrie.eqH, 720),
      ...montee,
    ]);
    if (!vivant(jeton)) return;
    decor.bal.classList.add("montee");
    decor.pied.style.transform = "none";
    if (!REDUIT)
      decor.pied.animate([{ transform: "scaleY(0)" }, { transform: "none" }], {
        duration: 380,
        easing: "cubic-bezier(.3,1.4,.5,1)",
      });
    await wait(450);
    const inclinaison = cible(etat.item);
    if (REDUIT) incliner(decor, inclinaison);
    else await ressort(jeton, decor, inclinaison, inclinaison === 0 ? 0.9 : 0);
    if (!vivant(jeton)) return;
    marquerEgal(decor);
    if (!decor.eq.classList.contains("ok")) secoue(decor.eq);
    else pulse(decor.eq);
  }

  /* ---------- dimensions ---------- */
  // La taille des cubes suit la plus haute tour de la question (au moins 6 cubes de haut),
  // pour garder des cubes bien visibles de loin.
  function hauteurMax() {
    const item = etat.item;
    if (!item) return etat.max;
    let h;
    if (etat.act === "balance") h = Math.max(...item.gauche, ...item.droite);
    else if (item.signe === "x") h = item.operandeGauche * item.operandeDroit;
    else if (item.signe === "-") h = Math.max(item.operandeGauche, item.operandeDroit);
    else if (item.signe === "?0") h = item.operandeGauche;
    else h = Math.max(item.operandeGauche, item.operandeDroit, resultat(item));
    return Math.max(Math.min(etat.max, 6), h);
  }
  /** Règle la taille des cubes pour que la plus haute tour tienne dans la scène. */
  function dimensionner() {
    const scene = chercher("#scene"),
      largeur = scene.clientWidth - 36,
      hauteur = scene.clientHeight - 16,
      nombreCubes = hauteurMax();
    if (etat.act === "balance") {
      etat.geo = geoBalance(scene.clientWidth, scene.clientHeight, nombreCubes);
      scene.style.setProperty("--cube", etat.geo.tailleCube + "px");
      scene.style.setProperty("--tige", etat.geo.tige + "px");
      scene.style.setProperty("--ecrit", Math.round(Math.min(44, Math.max(26, scene.clientHeight * 0.075))) + "px");
      return;
    }
    scene.style.removeProperty("--ecrit");
    const groupes = etat.item && etat.item.signe === "x" ? Math.max(0, etat.item.operandeGauche - 1) * 8 : 0;
    let tailleCube = 36;
    for (let k = 0; k < 2; k++) {
      const ecritH = Math.min(46, Math.max(22, 0.9 * tailleCube)) * 1.25 + 14;
      tailleCube = (hauteur - ecritH - 50 - groupes - nombreCubes * 3) / (nombreCubes + 0.5);
    }
    tailleCube = Math.floor(Math.max(12, Math.min(tailleCube, (largeur / 5.4) * 0.62, 72)));
    scene.style.setProperty("--cube", tailleCube + "px");
  }

  /* ---------- affichage ---------- */
  function majSeg(element, valeur, surChange) {
    if (!element) return;
    if (!element._init) {
      element._init = true;
      element.addEventListener("click", e => {
        const bouton = e.target.closest("button");
        if (bouton) surChange(bouton.dataset.v);
      });
    }
    element.querySelectorAll(":scope > button").forEach(bouton => {
      const actif = bouton.dataset.v === String(valeur);
      bouton.classList.toggle("on", actif);
      bouton.setAttribute("aria-pressed", actif);
    });
    Canevas.glisser(element.parentElement);
  }
  /** Met à jour les options affichées (signe, jusqu'à, vue, niveau) d'après l'état. */
  function majOptions() {
    chercher("#grpSigne").hidden = etat.act !== "predis";
    chercher("#btnFois").textContent = etat.niveau === "CE1" ? "×" : "fois";
    chercher("#btnFois").classList.toggle("gros", etat.niveau === "CE1");
    Canevas.mode(etat.act);
    majSeg(chercher("#segSigne"), etat.signe, valeur => {
      if (valeur !== etat.signe) {
        etat.signe = valeur;
        nouvelleSerie();
      }
    });
    majSeg(chercher("#segMax"), etat.max, valeur => {
      if (+valeur !== etat.max) {
        etat.max = +valeur;
        nouvelleSerie();
      }
    });
    majSeg(chercher("#segVue"), etat.vue, valeur => {
      if (valeur !== etat.vue) {
        etat.vue = valeur;
        sauver();
        render();
      }
    });
    majSeg(chercher("#segNiveau"), etat.niveau, valeur => {
      if (valeur !== etat.niveau) {
        etat.niveau = valeur;
        sauver();
        render();
      }
    });
    chercher("#pPieges").checked = etat.pieges;
  }
  /** Redessine les pastilles de la série. */
  function majSerie() {
    const zone = chercher("#serie");
    zone.innerHTML = "";
    for (let i = 0; i < SERIE; i++) {
      const pastille = creerElement("i", etat.serie[i] || "");
      if (i === etat.indiceQuestion) pastille.classList.add("cur");
      zone.append(pastille);
    }
  }
  /** Redessine le bas de l'écran : boutons de réponse et message. */
  function renderBas() {
    const zone = chercher("#choix");
    zone.innerHTML = "";
    const defs = choixDefs(),
      fin = etat.revele && !etat.enCours;
    zone.style.setProperty("--n", defs.length);
    defs.forEach((definition, i) => {
      const bouton = creerElement(
        "button",
        "choix",
        `<span class="k">${i + 1}</span>${definition.picto}<span class="lib">${definition.lib}</span><span class="geste">${definition.geste}</span><span class="badge">${BADGE}</span>`
      );
      bouton.dataset.v = definition.valeurChoix;
      bouton.title = `${definition.lib} (touche ${i + 1})`;
      if (etat.choix === definition.valeurChoix) bouton.classList.add("choisi");
      if (etat.rateV === definition.valeurChoix) bouton.classList.add("faux");
      if (fin) {
        if (estBon(definition.valeurChoix)) bouton.classList.add("juste");
        else if (etat.choix === definition.valeurChoix) bouton.classList.add("faux");
      }
      bouton.disabled = etat.revele || etat.rateV === definition.valeurChoix;
      bouton.addEventListener("click", () => choisir(definition.valeurChoix));
      zone.append(bouton);
    });
    const zoneMessage = chercher("#msg");
    if (fin) {
      const retour = texteRetour();
      const finie = etat.serie.filter(Boolean).length === SERIE && etat.indiceQuestion === SERIE - 1;
      zoneMessage.innerHTML =
        `<div class="l1">${retour.premiereLigne}</div><div class="l2"><b>à retenir</b>${retour.secondeLigne}</div>` +
        (finie
          ? `<div class="fin-serie">Série finie : ${etat.serie.filter(resultat => resultat === "j").length} réussite(s) sur ${SERIE} !</div>`
          : "");
    } else if (etat.enCours) zoneMessage.innerHTML = '<div class="l1 attente">Regarde bien…</div>';
    else
      zoneMessage.innerHTML = `<div class="l1">${etat.messageTemporaire || indice()}</div><div class="l2 discret">Espace : voir · ${defs.map((_, i) => i + 1).join(", ")} : choisir</div>`;
    chercher("#btnVoir").hidden = etat.revele;
    chercher("#btnSuivant").hidden = !fin;
    chercher("#btnRejouer").hidden = !fin;
  }
  /** Redessine toute l'activité : consigne, scène, boutons et série. */
  function render() {
    etat.jeton++;
    etat.enCours = false;
    majOptions();
    const textes = consigne();
    chercher("#q").textContent = textes.question;
    chercher("#sq").textContent = textes.sousQuestion;
    dimensionner();
    const scene = chercher("#scene");
    scene.innerHTML = "";
    scene.className = `scene vue-${etat.vue} act-${etat.act}`;
    if (etat.act === "balance") {
      etat.D = construireBalance();
      scene.append(etat.D.bal);
      poserBalance(etat.D, etat.revele);
    } else {
      etat.D = construireOp();
      scene.append(etat.D.boiteOperation);
      if (etat.revele || etat.act === "mystere") placerRepere(etat.D, false);
    }
    renderBas();
    majSerie();
  }

  /* ---------- déroulement ---------- */
  function nouvelleQuestion() {
    etat.item = nouvelItem();
    etat.revele = false;
    etat.choix = null;
    etat.rateV = null;
    etat.messageTemporaire = "";
    etat.rejeu = false;
    render();
  }
  /** Commence une nouvelle série de questions. */
  function nouvelleSerie() {
    sauver();
    etat.serie = [];
    etat.indiceQuestion = 0;
    etat.item = null;
    nouvelleQuestion();
  }
  /** Prend la réponse de l'élève ; au Signe mystère, une mauvaise réponse est refusée avec un indice. */
  function choisir(valeur) {
    if (etat.revele || etat.enCours) return;
    if (etat.act === "mystere" && !estBon(valeur)) {
      etat.rateV = valeur;
      etat.messageTemporaire = "Pas celui-là. La tour d'arrivée est-elle plus haute ou plus basse que la ligne ?";
      renderBas();
      secoue(chercher(`.choix[data-v="${CSS.escape(valeur)}"]`));
      return;
    }
    etat.choix = valeur;
    reveler();
  }
  /** Montre la réponse : note le résultat, joue l'animation, puis rend la main. */
  /** La note de la réponse : « v » (vue sans choix), « j » (juste) ou « f » (fausse). */
  function noteDeLaReponse() {
    if (etat.choix == null) return "v";
    const juste = etat.act === "mystere" ? !etat.rateV : estBon(etat.choix);
    return juste ? "j" : "f";
  }
  async function reveler() {
    if (etat.revele || etat.enCours) return;
    const jeton = ++etat.jeton;
    etat.revele = true;
    etat.enCours = true;
    etat.messageTemporaire = "";
    if (!etat.rejeu) {
      etat.serie[etat.indiceQuestion] = noteDeLaReponse();
      majSerie();
    }
    renderBas();
    if (REDUIT) {
      render();
      finir();
      return;
    }
    try {
      if (etat.act === "balance") await animBalance(jeton, etat.D);
      else await animOp(jeton, etat.D);
    } catch (e) {
      console.error(e);
    }
    if (!vivant(jeton)) return;
    finir();
  }
  /** Fin de l'animation : on peut passer à la suite. */
  function finir() {
    etat.enCours = false;
    etat.rejeu = false;
    renderBas();
  }
  /** Passe à la question suivante (et recommence une série à la fin). */
  function suivant() {
    if (!etat.revele || etat.enCours) return;
    if (etat.indiceQuestion >= SERIE - 1) {
      etat.serie = [];
      etat.indiceQuestion = 0;
    } else etat.indiceQuestion++;
    nouvelleQuestion();
  }
  /** Rejoue l'animation de la question courante. */
  function rejouer() {
    if (!etat.revele || etat.enCours) return;
    etat.revele = false;
    etat.rejeu = true;
    render();
    setTimeout(reveler, 250);
  }

  /* ---------- commandes ---------- */
  chercher("#btnVoir").addEventListener("click", () => reveler());
  chercher("#btnSuivant").addEventListener("click", suivant);
  chercher("#btnRejouer").addEventListener("click", rejouer);
  chercher("#pPieges").addEventListener("change", e => {
    etat.pieges = e.target.checked;
    nouvelleSerie();
  });
  /* réglages et aide : panneaux du canevas, sous le bouton qui les ouvre (dans la barre de menus de Glacis, ou dans
   l'en-tête de la page ouverte seule) */
  function ouvrirReglages(position) {
    Canevas.panneau(
      `<h3>Réglages</h3>
    <div class="cvLig"><span class="cvNom">Niveau</span><span class="cvSeg" id="segNiveau"><button type="button" data-v="CP">CP</button><button type="button" data-v="CE1">CE1</button></span></div>
    <p class="cvNote">CP : on dit et on écrit « fois » (3 fois 2, c'est 2 + 2 + 2). CE1 : le signe × apparaît.</p>`,
      position
    );
    majOptions();
  }
  /** Ouvre le panneau d'aide. */
  function ouvrirAide(position) {
    Canevas.panneau(
      `<h3>Le Labo des signes</h3>
    <p><b>Prédis</b> : avant de voir, on devine ce que le signe va faire à la tour de départ (plus grande, plus petite, pareille).</p>
    <p><b>Signe mystère</b> : on voit le départ et l'arrivée ; on retrouve le signe caché (+ ou −).</p>
    <p><b>La balance</b> : le signe = veut dire « pareil des deux côtés » ; la balance le vérifie.</p>
    <p class="cvNote">Touches : 1 à 4 pour choisir · Espace pour voir · Entrée pour la question suivante · R pour revoir l'animation.<br>En classe entière : on répond avec le geste écrit sous chaque choix.</p>`,
      position
    );
  }
  document.addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input,textarea")) return;
    if (e.key === " ") {
      e.preventDefault();
      if (!etat.revele) reveler();
      return;
    }
    if (e.key === "Enter" || e.key === "ArrowRight") {
      if (etat.revele && !etat.enCours) {
        e.preventDefault();
        suivant();
      }
      return;
    }
    if (e.key === "r" || e.key === "R") {
      rejouer();
      return;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1) {
      const definition = choixDefs()[n - 1];
      if (definition) choisir(definition.valeurChoix);
    }
  });
  let minuteur = null;
  addEventListener("resize", () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      const enCours = etat.enCours;
      render();
      if (enCours) finir();
    }, 160);
  });

  /* ---------- démarrage ---------- */
  (async () => {
    await Donnees.demarrer();
    const reglagesLus = await Donnees.lire();
    for (const cle of ["act", "signe", "vue", "niveau"])
      if (typeof reglagesLus[cle] === "string") etat[cle] = reglagesLus[cle];
    if (reglagesLus.max === 5 || reglagesLus.max === 10) etat.max = reglagesLus.max;
    if (typeof reglagesLus.pieges === "boolean") etat.pieges = reglagesLus.pieges;
    if (!["predis", "mystere", "balance"].includes(etat.act)) etat.act = "predis";
    await Canevas.monter({
      nom: "Labo des signes",
      icone: document.getElementById("iconeLabo")?.innerHTML || "",
      modes: [
        { id: "predis", nom: "Prédis", icone: "ampoule" },
        { id: "mystere", nom: "Signe mystère", icone: "loupe" },
        { id: "balance", nom: "La balance", icone: "balance" },
      ],
      mode: etat.act,
      /** Change d'activité et lance une nouvelle série. */
      surMode: id => {
        if (id !== etat.act) {
          etat.act = id;
          nouvelleSerie();
        }
      },
      reglages: { libelle: "Réglages (niveau CP ou CE1)", ouvrir: ouvrirReglages },
      aide: { libelle: "Aide", ouvrir: ouvrirAide },
    });
    nouvelleSerie();
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(() => {
        majOptions();
        if (!etat.enCours) render();
      });
  })();
  window.__signes = etat; // pour les essais (tests/essai.py)
})();
