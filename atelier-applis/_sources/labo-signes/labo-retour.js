/* =====================================================================
   LABO DES SIGNES — les pictogrammes des choix, la consigne, le retour, les mouvements
   Suite de labo.js : les fichiers de le Labo des signes forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- pictogrammes des choix ---------- */
function pictoTour(n, extra) {
  let svg =
    '<svg class="pictoRetour" viewBox="0 0 64 48" aria-hidden="true"><line x1="3" y1="45.5" x2="61" y2="45.5" class="traitTerrain"/>';
  for (let i = 0; i < 2; i++) svg += `<rect x="8" y="${36 - 9 * i}" width="12" height="8" rx="2" class="cubeFantome"/>`;
  svg += '<line x1="4" y1="26.5" x2="48" y2="26.5" class="traitRepere"/>';
  for (let i = 0; i < n; i++) svg += `<rect x="30" y="${36 - 9 * i}" width="12" height="8" rx="2" class="plein"/>`;
  return svg + extra + "</svg>";
}
const PICTO = {
  grand: pictoTour(4, '<path d="M54 31V11M48.5 16.5 54 11l5.5 5.5" class="flechePicto"/>'),
  petit: pictoTour(1, '<path d="M54 13v20M48.5 27.5 54 33l5.5-5.5" class="flechePicto"/>'),
  pareil: pictoTour(2, '<path d="M49 22h10M49 30h10" class="flechePicto"/>'),
  impossible: pictoTour(0, '<path d="M29 23l14 14M43 23 29 37" class="flechePicto rouge"/>'),
  oui:
    '<svg class="pictoRetour" viewBox="0 0 64 48" aria-hidden="true">' +
    '<path d="M32 28 25.5 44h13z" class="piedPicto"/>' +
    '<rect x="5" y="25" width="54" height="4" rx="2" class="barrePicto"/>' +
    '<rect x="8" y="14" width="11" height="10" rx="2" class="plein"/>' +
    '<rect x="45" y="14" width="11" height="10" rx="2" class="pleinSecond"/></svg>',
  non:
    '<svg class="pictoRetour" viewBox="0 0 64 48" aria-hidden="true">' +
    '<path d="M32 28 25.5 44h13z" class="piedPicto"/><g transform="rotate(14 32 27)">' +
    '<rect x="5" y="25" width="54" height="4" rx="2" class="barrePicto"/>' +
    '<rect x="8" y="15" width="11" height="9" rx="2" class="plein"/>' +
    '<rect x="45" y="15" width="11" height="9" rx="2" class="pleinSecond"/>' +
    '<rect x="45" y="5" width="11" height="9" rx="2" class="pleinSecond"/></g></svg>',
};
const BADGE =
  '<svg class="cocheJuste" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><svg class="croixErreur" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>';
/** Les réponses proposées pour l'activité en cours (image, libellé, geste). */
function choixDefs() {
  if (etat.act === "balance")
    return [
      { valeurChoix: "oui", pictoHtml: PICTO.oui, lib: "c'est pareil", geste: "pouce en haut" },
      { valeurChoix: "non", pictoHtml: PICTO.non, lib: "pas pareil", geste: "pouce en bas" },
    ];
  if (etat.act === "mystere")
    return [
      {
        valeurChoix: "+",
        pictoHtml:
          '<span class="symbole mini symbole-plus"><i class="barreSigne barreHorizontale"></i><i class="barreSigne barreVerticale"></i></span>',
        lib: "plus",
        geste: "les bras en croix",
      },
      {
        valeurChoix: "-",
        pictoHtml: '<span class="symbole mini symbole-moins"><i class="barreSigne barreHorizontale"></i></span>',
        lib: "moins",
        geste: "un bras à plat",
      },
    ];
  const definitions = [
    { valeurChoix: "grand", pictoHtml: PICTO.grand, lib: "plus grand", geste: "pouce en haut" },
    { valeurChoix: "petit", pictoHtml: PICTO.petit, lib: "plus petit", geste: "pouce en bas" },
    { valeurChoix: "pareil", pictoHtml: PICTO.pareil, lib: "pareil", geste: "main à plat" },
  ];
  if (etat.pieges && (etat.signe === "-" || etat.signe === "tout"))
    definitions.push({
      valeurChoix: "impossible",
      pictoHtml: PICTO.impossible,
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
/** « 1 cube », « 3 cubes ». */
const cubesEcrits = nombre => `${nombre} cube${nombre > 1 ? "s" : ""}`;
/** Les mots du retour qui changent selon la vue (cubes ou nombres). */
function motsDeLaVue() {
  const vueNombres = etat.vue === "nombres";
  return {
    vueNombres,
    ecrireQuantite: n => (vueNombres ? `${n}` : cubesEcrits(n)),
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
    element.animate([{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: 0.35 }, { transform: "scale(1)" }], {
      duration: 560,
      easing: "cubic-bezier(.3,1.5,.5,1)",
    });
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
