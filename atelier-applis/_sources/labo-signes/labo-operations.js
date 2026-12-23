/* =====================================================================
   LABO DES SIGNES — la scène des opérations (tours de cubes, signe, flèche, écriture)
   Suite de labo.js : les fichiers de le Labo des signes forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- scène des opérations ---------- */
function construireSym(signe) {
  const symbole = creerElement("div", "symbole symbole-" + TEINTE(signe));
  if (signe === "+")
    symbole.append(creerElement("i", "barreSigne barreHorizontale"), creerElement("i", "barreSigne barreVerticale"));
  else if (signe === "-") symbole.append(creerElement("i", "barreSigne barreHorizontale"));
  else if (signe === "x") {
    if (etat.niveau === "CE1") {
      symbole.classList.add("croix");
      symbole.append(creerElement("i", "barreSigne barreHorizontale"), creerElement("i", "barreSigne barreVerticale"));
    } else symbole.append(creerElement("span", "motDuSymbole", "fois"));
  } else symbole.append(creerElement("span", "motDuSymbole question", "?"));
  return symbole;
}
/** Le tampon de la multiplication : un manche, une semelle qui porte le nombre de fois, et un compteur. */
function construireTampon(n) {
  const tampon = creerElement("div", "tamponFois");
  tampon.append(
    creerElement("div", "mancheTampon"),
    creerElement("div", "gorgeTampon"),
    creerElement("div", "semelle", String(n)),
    creerElement("div", "compteur", "")
  );
  return tampon;
}

/** Les emplacements de l'opération, chacun avec son puits : départ, signe, deuxième nombre, flèche, résultat. */
function creerEmplacements(decor, operation, signeAffiche) {
  /** Un emplacement de la ligne, posé dans l'opération. */
  const slot = classe => {
    const emplacement = creerElement("div", "emplacement " + classe);
    operation.append(emplacement);
    return emplacement;
  };
  /** Un puits dans un emplacement : là où se posent les cubes ou le nombre. */
  const puits = emplacement => {
    const puits = creerElement("div", "colonneDepot");
    emplacement.append(puits);
    return puits;
  };
  decor.sA = slot("sA");
  decor.pA = puits(decor.sA);
  decor.sS = slot("emplacementSigne");
  decor.sym = construireSym(signeAffiche);
  decor.sS.append(decor.sym);
  decor.sB = slot("sB");
  decor.pB = puits(decor.sB);
  decor.sF = slot("emplacementFleche");
  poser(decor.sF, html`<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M4 12h37M33 4.5l8 7.5-8 7.5"/></svg>`);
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
    decor.pA.append((decor.nbA = creerElement("div", "nombreEnBoite couleurUn", String(item.operandeGauche))));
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
        "nombreEnBoite " + (signe === "-" && !cache ? "soustraction" : "couleurDeux"),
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
    cubes(decor.aTour, item.operandeGauche, "couleurUn");
    cubes(decor.bTour, item.operandeDroit, "couleurDeux");
    cubes(decor.rTour, resultat(item, item.signe === "?0" ? "+" : item.signe), "couleurUn");
  } else if (!fin) {
    if (signe === "+") {
      cubes(decor.aTour, item.operandeGauche, "couleurUn");
      cubes(decor.bTour, item.operandeDroit, "couleurDeux");
    } else if (signe === "-") {
      cubes(decor.aTour, item.operandeGauche, "couleurUn");
      cubes(decor.bTour, item.operandeDroit, "vide soustraction");
    } else cubes(decor.bTour, item.operandeDroit, "couleurDeux");
  } else remplirFinal(decor, item, signe);
}
/** Pose l'écriture de l'opération sous les tours : « 3 + 2 = ? », une colonne par terme. */
function poserEcritures(decor, operation, contexte) {
  const { item, signe, myst, fin, cache } = contexte;
  // un terme de l'écriture, posé dans sa colonne de la grille
  const poserEcriture = (contenu, colonne, cls = "") => {
    const texte = creerElement("div", "ecriture " + cls, contenu);
    texte.style.gridColumn = colonne;
    operation.append(texte);
    return texte;
  };
  poserEcriture(String(item.operandeGauche), 1);
  decor.eSym = poserEcriture(
    cache ? "?" : GLYPHE(signe),
    2,
    "teinte-" + TEINTE(cache ? "?" : signe) + (cache || GLYPHE(signe) !== "fois" ? " gros" : "")
  );
  poserEcriture(String(item.operandeDroit), 3);
  poserEcriture("=", 4, "teinte-egal");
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
  const operation = creerElement("div", "operation"),
    decor = { boiteOperation: operation, signe };
  creerEmplacements(decor, operation, cache ? "?" : signe);
  poserOperandeGauche(decor, contexte);
  poserOperandeDroit(decor, contexte);
  poserArrivee(decor, contexte);
  poserDrapeaux(decor, contexte);
  remplirLesTours(decor, contexte);
  poserEcritures(decor, operation, contexte);
  decor.repere = creerElement("div", "ligneRepere");
  operation.append(decor.repere);
  return decor;
}
/** Le résultat en nombre, ou « impossible » quand on enlève plus qu'on n'a. */
function resultatNb(item, signe) {
  if (signe === "-" && item.operandeDroit > item.operandeGauche) {
    const mot = creerElement("div", "impossible", "impossible");
    return mot;
  }
  return creerElement("div", "nombreEnBoite res", String(resultat(item, signe)));
}
/** Écrit le résultat dans l'écriture (« ? » tant qu'il est inconnu). */
function majEcritR(decor, item, signe, connu) {
  if (!connu) poser(decor.eR, html`<span class="inconnue">?</span>`);
  else if (signe === "-" && item.operandeDroit > item.operandeGauche)
    poser(decor.eR, html`<span class="impossible">impossible</span>`);
  else decor.eR.textContent = String(resultat(item, signe));
}
/** Remplit les tours de la fin : ce qui reste, ce qui est ajouté ou ce qui est répété. */
function remplirFinal(decor, item, signe) {
  if (signe === "+") {
    cubes(decor.aTour, item.operandeGauche, "vide");
    cubes(decor.bTour, item.operandeDroit, "vide");
    cubes(decor.rTour, item.operandeGauche, "couleurUn");
    cubes(decor.rTour, item.operandeDroit, "couleurDeux");
  } else if (signe === "-") {
    cubes(decor.aTour, item.operandeGauche, "vide");
    if (item.operandeDroit <= item.operandeGauche) {
      cubes(decor.bTour, item.operandeDroit, "couleurResultat");
      cubes(decor.rTour, item.operandeGauche - item.operandeDroit, "couleurUn");
    } else {
      cubes(decor.bTour, item.operandeGauche, "couleurResultat");
      cubes(decor.bTour, item.operandeDroit - item.operandeGauche, "vide soustraction");
      decor.pR.prepend(creerElement("div", "impossible", "impossible"));
    }
  } else {
    cubes(decor.bTour, item.operandeDroit, "couleurDeux");
    for (let repetition = 0; repetition < item.operandeGauche; repetition++)
      for (let i = 0; i < item.operandeDroit; i++)
        decor.rTour.append(
          creerElement(
            "div",
            `cube couleurDeux${repetition % 2 ? " clair" : ""}${i === 0 && repetition > 0 ? " g-debut" : ""}`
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
  decor.eSym.className = "ecriture gros teinte-" + TEINTE(signe);
  await wait(500);
  if (!vivant(jeton)) return false;
  if (etat.vue !== "nombres") {
    await Promise.all([...decor.rTour.children].map(cube => efface(cube)));
    decor.rTour.innerHTML = "";
    if (signe === "-") [...decor.bTour.children].forEach(cube => (cube.className = "cube vide soustraction"));
  } else {
    await efface(decor.nbR);
    decor.nbR.remove();
    if (signe === "-") decor.nbB.className = "nombreEnBoite soustraction";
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
  await transferer(decor.aTour, decor.rTour, "couleurUn", { stagger: 55 });
  if (!vivant(jeton)) return false;
  await wait(180);
  await transferer(decor.bTour, decor.rTour, "couleurDeux", { stagger: 120, saut: 64 });
  return true;
}
/** Le signe − : la tour de départ passe dans l'arrivée, puis les cubes du haut s'envolent vers la tour à enlever. */
async function animerMoins(jeton, decor, item) {
  await transferer(decor.aTour, decor.rTour, "couleurUn", { stagger: 55 });
  if (!vivant(jeton)) return false;
  await wait(260);
  const enfants = [...decor.rTour.children],
    nombreARetirer = Math.min(item.operandeDroit, enfants.length),
    haut = enfants.slice(enfants.length - nombreARetirer).reverse();
  haut.forEach(cube => cube.classList.add("cubePartant"));
  await wait(700);
  if (!vivant(jeton)) return false;
  const cases = [...decor.bTour.children];
  await Promise.all(
    haut.map((cube, i) => {
      const rectangle = cube.getBoundingClientRect();
      cube.remove();
      const caseTour = cases[i];
      caseTour.className = "cube couleurResultat";
      return vole(caseTour, rectangle, { delai: i * 120, saut: 56 }).then(() => clac(caseTour));
    })
  );
  if (!vivant(jeton)) return false;
  if (item.operandeDroit > item.operandeGauche) {
    cases.slice(item.operandeGauche).forEach(caseTour => caseTour.classList.add("cubeManquant"));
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
          `cube couleurDeux${repetition % 2 ? " clair" : ""}${i === 0 && repetition > 0 ? " g-debut" : ""}`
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
