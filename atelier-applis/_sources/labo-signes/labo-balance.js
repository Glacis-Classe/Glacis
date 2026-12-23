/* =====================================================================
   LABO DES SIGNES — la balance et les dimensions
   Suite de labo.js : les fichiers de le Labo des signes forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- balance ---------- */
function construirePlat(termes, cls) {
  const plateau = creerElement("div", "plateauBalance"),
    charge = creerElement("div", "chargePlateau");
  termes.forEach((terme, i) => {
    if (etat.vue === "nombres") charge.append(creerElement("div", "nombreEnBoite " + cls[i], String(terme)));
    else {
      const tour = creerElement("div", "tour");
      cubes(tour, terme, cls[i]);
      charge.append(tour);
    }
  });
  plateau.append(charge, creerElement("div", "assiette"), creerElement("div", "tigePlateau"));
  return plateau;
}
/** Le décor de la balance : sol, pied, socle, fléau, deux plateaux et écriture. */
function construireBalance() {
  const item = etat.item,
    balance = creerElement("div", "balanceDecor"),
    decor = { bal: balance };
  decor.sol = creerElement("div", "traitTerrain");
  decor.pied = creerElement("div", "piedDeBalance");
  decor.socle = creerElement("div", "socleBalance");
  decor.fleau = creerElement("div", "fleauBalance");
  decor.fleau.append(creerElement("i", "pivotFleau"));
  decor.platG = construirePlat(item.gauche, ["couleurUn", "couleurDeux"]);
  decor.platD = construirePlat(item.droite, ["couleurTrois", "couleurQuatre"]);
  const ecritureBalance = creerElement("div", "ecriture-balance");
  decor.eg = creerElement("span", "", item.gauche.join(" + "));
  decor.eq = creerElement("span", "signeEgal", "=");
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
  ].forEach(([plateau, centreX, centreY]) => {
    const basPlat = surFleau ? centreY - geometrie.tige : geometrie.sol;
    plateau.style.transform = `translate(${centreX - plateau.offsetWidth / 2}px, ${basPlat - plateau.offsetHeight}px)`;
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
  decor.bal.classList.toggle("balanceMontee", fin);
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
  decor.eq.classList.toggle("different", !estEgal);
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
      precedent = performance.now();
    const raideur = 55,
      amort = 6.5;
    /** Un pas de la simulation du ressort, à chaque image. */
    function pas(instant) {
      if (!vivant(jeton)) return resoudre();
      const ecartTemps = Math.min(0.032, (instant - precedent) / 1000);
      precedent = instant;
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
  decor.bal.classList.add("balanceMontee");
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
  const scene = chercher("#zoneScene"),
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
