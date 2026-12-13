/* Maquette du syllabaire (3 décembre 2026) : le classeur à volets, le tirage au hasard et la fluence.
   Ce qu'il montre : des volets (consonne, voyelle, consonne finale) qui tournent chacun comme les pages d'un classeur à
     syllabes ; un dé qui tire une syllabe lisible ; un défilé réglable pour la fluence ; le tiroir des graphèmes.
   Données : aucune gardée ; l'état vit dans l'objet « etat » (dans Glacis : les réglages du tableau Lecture,
     prefs.tableau.lecture, par Tableau.regler).
   Pourquoi ainsi : une seule fonction dessine les volets (dessinerClasseur) ; tourner un volet, tirer au hasard ou
     faire défiler ne changent que les positions, puis animent la page qui change.
   Où il ira : un module `tableaux/lecture-syllabaire.js`, partie du tableau Lecture (comme la fluence). */

/** Les pictogrammes propres à cette maquette (ceux de Glacis : livre, chrono, abc, lectureMedia, pauseMedia). */
Object.assign(PICTOGRAMMES, {
  livre:
    '<path d="M2.5 5.5c3-1.6 6.3-1.6 9.5.8v13.5c-3.2-2.3-6.5-2.3-9.5-.8z"/><path d="M21.5 5.5c-3-1.6-6.3-1.6-9.5.8v13.5c3.2-2.3 6.5-2.3 9.5-.8z"/>',
  chrono: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.6M10 2.5h4M12 2.5V6M18.2 7.3l1.6-1.6"/>',
  abc: '<path d="M3 17l3-10 3 10M4 14h4M11 7h3a2.5 2.5 0 0 1 0 5h-3zM11 12h3.5a2.5 2.5 0 0 1 0 5H11zM21.5 8.5A3.5 3.5 0 1 0 21.5 16"/>',
  jouer: '<path d="M7 3l14 9-14 9z"/>',
  pause: '<path d="M7 4v16M17 4v16"/>',
});

/** Les volets de chaque forme de syllabe, de gauche à droite ; « CVCV » est un mot inventé de deux syllabes. */
const FORMES = {
  CV: ["attaque", "voyelle"],
  VC: ["voyelle", "finale"],
  CVC: ["attaque", "voyelle", "finale"],
  CCV: ["groupe", "voyelle"],
  CVCV: ["attaque", "voyelle", "attaque", "voyelle"],
};

/** Les noms des volets, écrits au-dessus de chacun (pour l'adulte). */
const NOMS_DES_VOLETS = {
  attaque: "consonne",
  groupe: "deux consonnes",
  voyelle: "voyelle",
  finale: "consonne finale",
};

/** Les règles qu'on coche comme des graphèmes (elles permettent des rencontres jusque-là refusées). */
const REGLES = [
  { cle: "groupes", nom: "groupes (fr, pl…)" },
  { cle: "e-ferme", nom: "e + consonne (el, er)" },
  { cle: "c-doux", nom: "c, g doux (ci, ge)" },
];

/** Tout ce que la maquette retient : forme, mode, affichage, graphèmes cochés et page ouverte de chaque volet. */
const etat = {
  forme: "CV",
  mode: "classeur",
  police: "script",
  couleurs: true,
  pont: true,
  coches: new Set(COCHES_DE_LA_CLASSE),
  positions: [0, 0, 0, 0],
  tempo: 2,
  minuterie: null,
  compteur: 0,
  occupe: false,
};

/** Le premier élément de la page qui répond au sélecteur (comme $ dans Glacis). @param {string} selecteur */
const trouver = selecteur => document.querySelector(selecteur);

/** Les graphèmes d'une sorte de volet, réduits à ceux qui sont cochés.
 *  @param {string} sorte « attaque », « groupe », « voyelle » ou « finale » @returns {string[]} */
function graphemesDuVolet(sorte) {
  if (sorte === "attaque") return ATTAQUES.filter(graphe => etat.coches.has(graphe));
  if (sorte === "voyelle") return VOYELLES.filter(graphe => etat.coches.has(graphe));
  if (sorte === "finale") return FINALES.filter(graphe => etat.coches.has(graphe));
  if (!etat.coches.has("groupes")) return [];
  return GROUPES.filter(groupe => etat.coches.has(groupe[0]) && etat.coches.has(groupe[1]));
}

/** Les graphèmes affichés en ce moment, volet par volet. @returns {string[]} */
function graphemesAffiches() {
  return FORMES[etat.forme].map((sorte, rang) => {
    const liste = graphemesDuVolet(sorte);
    return liste.length ? liste[etat.positions[rang] % liste.length] : "";
  });
}

/** Coupe ce qui est affiché en syllabes ({attaque, voyelle, finale}), pour les règles de lecture et les ponts.
 *  @param {string[]} morceaux @returns {{attaque?: string, voyelle: string, finale?: string}[]} */
function enSyllabes(morceaux) {
  const syllabes = [];
  FORMES[etat.forme].forEach((sorte, rang) => {
    const courante = syllabes.at(-1);
    const nouvelle =
      sorte === "attaque" || sorte === "groupe" || (sorte === "voyelle" && (!courante || courante.voyelle));
    if (nouvelle) syllabes.push({});
    const syllabe = syllabes.at(-1);
    if (sorte === "voyelle") syllabe.voyelle = morceaux[rang];
    else if (sorte === "finale") syllabe.finale = morceaux[rang];
    else syllabe.attaque = morceaux[rang];
  });
  return syllabes;
}

/** La raison pour laquelle ce qui est affiché ne se lit pas comme on l'a appris (chaîne vide sinon).
 *  @param {string[]} morceaux @returns {string} */
function raisonDuClasseur(morceaux) {
  for (const syllabe of enSyllabes(morceaux)) {
    const raison = raisonDIllisibilite(syllabe, etat.coches);
    if (raison) return raison;
  }
  return syllabeAEviter(morceaux) ? "syllabe de la liste à éviter" : "";
}

/** Le dessin d'un volet : son nom, la page (le graphème) et les onglets pour aller directement à un graphème.
 *  @param {string} sorte @param {number} rang sa place dans la syllabe @param {string} graphe le graphème affiché */
function voletHtml(sorte, rang, graphe) {
  const nature = sorte === "voyelle" ? "voyelle" : "consonne";
  const liste = graphemesDuVolet(sorte);
  const onglets = liste
    .map(
      autre =>
        `<button type="button" class="onglet${autre === graphe ? " actif" : ""}" data-rang="${rang}" data-graphe="${autre}">${autre}</button>`
    )
    .join("");
  const page = graphe
    ? `<span class="graphe ${nature}">${graphe}</span>`
    : `<span class="vide">aucun graphème coché</span>`;
  return `<div class="volet" data-rang="${rang}">
      <small class="nomVolet">${NOMS_DES_VOLETS[sorte]}</small>
      <button type="button" class="page" data-rang="${rang}" aria-label="${NOMS_DES_VOLETS[sorte]} : ${graphe}">
        <span class="anneaux"></span>${page}
      </button>
      <div class="onglets">${onglets}</div>
    </div>`;
}

/** Dessine tout le classeur à partir de l'état : volets groupés par syllabe (le pont passe sous chaque groupe),
 *  classes d'affichage, avertissement. */
function dessinerClasseur() {
  const morceaux = graphemesAffiches();
  const sortes = FORMES[etat.forme];
  let html = "";
  let rang = 0;
  for (const syllabe of enSyllabes(morceaux)) {
    const nombre = ["attaque", "voyelle", "finale"].filter(partie => partie in syllabe).length;
    const volets = sortes
      .slice(rang, rang + nombre)
      .map((sorte, decalage) => voletHtml(sorte, rang + decalage, morceaux[rang + decalage]));
    html += `<div class="groupeSyllabe">${volets.join("")}</div>`;
    rang += nombre;
  }
  const classeur = trouver("#classeur");
  classeur.innerHTML = html;
  classeur.className = `classeur police-${etat.police}${etat.couleurs ? " couleurs" : ""}${etat.pont ? " pont" : ""}${sortes.length > 3 ? " serre" : ""}`;
  montrerAvertissement(morceaux);
}

/** Écrit sous le classeur pourquoi la syllabe ne se lit pas comme on l'a appris (en mode Classeur seulement : le
 *  hasard et la fluence ne tirent que des syllabes lisibles). @param {string[]} morceaux */
function montrerAvertissement(morceaux) {
  const raison = etat.mode === "classeur" ? raisonDuClasseur(morceaux) : "";
  const avertissement = trouver("#avertissement");
  avertissement.hidden = !raison;
  avertissement.textContent = raison ? `Attention : ${raison} (pas encore étudié).` : "";
}

/** Fait tourner la page d'un volet : la page bascule vers le haut ou vers le bas, le graphème change à mi-course.
 *  @param {number} rang le volet @param {number} nouvellePosition @param {number} sens 1 pour avancer, -1 pour revenir
 *  @param {number} [duree] en millisecondes */
async function tournerPage(rang, nouvellePosition, sens, duree = 220) {
  const page = document.querySelector(`.page[data-rang="${rang}"] .graphe, .page[data-rang="${rang}"] .vide`);
  if (page && !mouvementsReduits())
    await page.animate([{ transform: "rotateX(0)" }, { transform: `rotateX(${-90 * sens}deg)`, opacity: 0.3 }], {
      duration: duree / 2,
      easing: "ease-in",
    }).finished;
  etat.positions[rang] = nouvellePosition;
  dessinerClasseur();
  const nouvelle = document.querySelector(`.page[data-rang="${rang}"] .graphe`);
  if (nouvelle && !mouvementsReduits())
    await nouvelle.animate([{ transform: `rotateX(${90 * sens}deg)`, opacity: 0.3 }, { transform: "rotateX(0)" }], {
      duration: duree / 2,
      easing: "cubic-bezier(.2,.8,.3,1.2)",
    }).finished;
}

/** Avance ou recule d'une page sur un volet (le classeur boucle : après le dernier graphème revient le premier).
 *  @param {number} rang @param {number} sens 1 ou -1 */
function tournerVolet(rang, sens) {
  const nombre = graphemesDuVolet(FORMES[etat.forme][rang]).length;
  if (!nombre) return;
  tournerPage(rang, (etat.positions[rang] + sens + nombre) % nombre, sens);
}

/** Toutes les syllabes (ou mots inventés) lisibles avec les graphèmes cochés, sous forme de positions.
 *  @returns {number[][]} */
function combinaisonsLisibles() {
  const listes = FORMES[etat.forme].map(graphemesDuVolet);
  if (listes.some(liste => !liste.length)) return [];
  let combinaisons = [[]];
  for (const liste of listes)
    combinaisons = combinaisons.flatMap(debut => liste.map((_, position) => [...debut, position]));
  return combinaisons.filter(positions => {
    const morceaux = positions.map((position, rang) => listes[rang][position]);
    return !raisonDuClasseur(morceaux);
  });
}

/** Tire une syllabe lisible, différente de celle affichée, puis fait tourner les volets jusqu'à elle.
 *  @param {boolean} [rapide] pour la fluence : une seule bascule par volet, sans défilé */
async function tirerSyllabe(rapide = false) {
  if (etat.occupe) return;
  const possibles = combinaisonsLisibles().filter(
    positions => positions.join() !== etat.positions.slice(0, positions.length).join()
  );
  if (!possibles.length) return;
  const choisie = possibles[Math.floor(Math.random() * possibles.length)];
  etat.occupe = true;
  await Promise.all(choisie.map((position, rang) => defilerJusqua(rang, position, rapide ? 0 : 4 + rang * 2)));
  etat.occupe = false;
}

/** Fait défiler quelques pages au hasard sur un volet (l'effet de la machine à sous), puis s'arrête sur la bonne.
 *  @param {number} rang @param {number} position la page d'arrivée @param {number} tours le nombre de pages qui passent */
async function defilerJusqua(rang, position, tours) {
  const nombre = graphemesDuVolet(FORMES[etat.forme][rang]).length;
  if (mouvementsReduits()) tours = 0;
  for (let tour = 0; tour < tours; tour += 1) await tournerPage(rang, Math.floor(Math.random() * nombre), 1, 90);
  await tournerPage(rang, position, 1, 260);
}

/** Lance ou arrête le défilé de la fluence : une syllabe tirée toutes les « tempo » secondes, et le compteur. */
function basculerFluence() {
  const bouton = trouver("#boutonFluence");
  if (etat.minuterie) {
    clearInterval(etat.minuterie);
    etat.minuterie = null;
    bouton.innerHTML = `${pictogramme("jouer")}Reprendre`;
    return;
  }
  // une syllabe de plus : tirée, comptée et écrite dans la capsule
  const suivante = () => {
    tirerSyllabe(true);
    etat.compteur += 1;
    const unite = etat.forme === "CVCV" ? "mot" : "syllabe";
    trouver("#compteur").textContent = `${etat.compteur} ${unite}${etat.compteur > 1 ? "s" : ""}`;
  };
  suivante();
  etat.minuterie = setInterval(suivante, etat.tempo * 1000);
  bouton.innerHTML = `${pictogramme("pause")}Pause`;
}

/** Arrête la fluence et remet le compteur à zéro (changement de mode ou de forme). */
function arreterFluence() {
  clearInterval(etat.minuterie);
  etat.minuterie = null;
  etat.compteur = 0;
  trouver("#compteur").textContent = "0 syllabe";
  trouver("#boutonFluence").innerHTML = `${pictogramme("jouer")}Lancer`;
}

/** Change de mode : la capsule de l'action principale suit (rien pour le classeur, le dé, ou le défilé).
 *  @param {string} mode « classeur », « hasard » ou « fluence » */
function choisirMode(mode) {
  etat.mode = mode;
  arreterFluence();
  trouver("#capsuleHasard").hidden = mode !== "hasard";
  trouver("#capsuleFluence").hidden = mode !== "fluence";
  trouver("#aideGeste").hidden = mode !== "classeur";
  if (mode !== "classeur" && raisonDuClasseur(graphemesAffiches())) tirerSyllabe();
  dessinerClasseur();
}

/** Les puces du tiroir : une par graphème (ou règle), allumée quand elle est cochée.
 *  @param {string} titre @param {string[]} cles @param {(cle: string) => string} [nom] */
function listeDePuces(titre, cles, nom = cle => cle) {
  const puces = cles
    .map(
      cle =>
        `<button type="button" class="puce" data-cle="${cle}" aria-pressed="${etat.coches.has(cle)}">${nom(cle)}</button>`
    )
    .join("");
  return `<h4>${titre}</h4><div class="puces">${puces}</div>`;
}

/** Dessine le contenu du tiroir des graphèmes (consonnes, voyelles, finales, règles). */
function dessinerTiroir() {
  const nomDeRegle = cle => REGLES.find(regle => regle.cle === cle).nom;
  const consonnes = [...new Set([...ATTAQUES, ...FINALES])];
  trouver("#listesGraphemes").innerHTML =
    listeDePuces("Consonnes", consonnes) +
    listeDePuces("Voyelles", VOYELLES) +
    listeDePuces(
      "Règles",
      REGLES.map(regle => regle.cle),
      nomDeRegle
    ) +
    `<p class="discret">Jamais tirées : ${SYLLABES_A_EVITER.join(", ")}.</p>`;
}

/** Coche tout ce qui vient avant l'étape choisie de la progression (et décoche le reste). @param {number} rangEtape */
function cocherJusqua(rangEtape) {
  etat.coches = new Set(PROGRESSION_EDUSCOL.slice(0, rangEtape + 1).flatMap(etape => etape.graphemes));
  apresChangementDesCoches();
}

/** Après un changement de graphèmes : les volets restent dans leur liste, tiroir et classeur redessinés. */
function apresChangementDesCoches() {
  etat.positions = etat.positions.map(() => 0);
  dessinerTiroir();
  if (etat.mode !== "classeur") tirerSyllabe(true);
  dessinerClasseur();
}

/** Branche les gestes du classeur : haut ou bas d'une page, molette, onglets, flèches du clavier et barre d'espace. */
function brancherClasseur() {
  const classeur = trouver("#classeur");
  classeur.addEventListener("click", evenement => {
    const onglet = evenement.target.closest(".onglet");
    const page = evenement.target.closest(".page");
    if (onglet) {
      const rang = +onglet.dataset.rang;
      const position = graphemesDuVolet(FORMES[etat.forme][rang]).indexOf(onglet.dataset.graphe);
      tournerPage(rang, position, position >= etat.positions[rang] ? 1 : -1);
    } else if (page) {
      const cadre = page.getBoundingClientRect();
      tournerVolet(+page.dataset.rang, evenement.clientY < cadre.top + cadre.height / 2 ? -1 : 1);
    }
  });
  classeur.addEventListener("wheel", evenement => {
    const page = evenement.target.closest(".page");
    if (!page) return;
    evenement.preventDefault(); // la molette tourne les pages au lieu de faire défiler l'écran
    tournerVolet(+page.dataset.rang, evenement.deltaY > 0 ? 1 : -1);
  });
  classeur.addEventListener("keydown", evenement => {
    const page = evenement.target.closest(".page");
    if (!page || !["ArrowUp", "ArrowDown"].includes(evenement.key)) return;
    evenement.preventDefault();
    tournerVolet(+page.dataset.rang, evenement.key === "ArrowDown" ? 1 : -1);
  });
}

/** Branche la ligne d'options : vue, forme, mode, police et pastilles d'affichage. */
function brancherOptions() {
  brancherSegment(trouver("#choixVue"), vue => {
    trouver("#vueTexte").hidden = vue !== "texte";
    trouver("#vueSyllabaire").hidden = vue === "texte";
  });
  brancherSegment(trouver("#choixForme"), forme => {
    etat.forme = forme;
    etat.positions = [0, 0, 0, 0];
    arreterFluence();
    if (etat.mode !== "classeur") tirerSyllabe(true);
    dessinerClasseur();
  });
  brancherSegment(trouver("#choixMode"), choisirMode);
  trouver("#choixPolice").addEventListener("change", evenement => {
    etat.police = evenement.target.value;
    dessinerClasseur();
  });
  brancherSegment(trouver("#choixTempo"), tempo => {
    etat.tempo = +tempo;
    if (!etat.minuterie) return;
    basculerFluence(); // arrête, puis reprend au nouveau rythme
    basculerFluence();
  });
  for (const [selecteur, cle] of [
    ["#pastilleCouleurs", "couleurs"],
    ["#pastillePont", "pont"],
  ])
    trouver(selecteur).addEventListener("click", evenement => {
      etat[cle] = !etat[cle];
      evenement.currentTarget.setAttribute("aria-pressed", String(etat[cle]));
      dessinerClasseur();
    });
}

/** Branche le tiroir des graphèmes : ouverture, fermeture, puces et « Cocher jusqu'à ». */
function brancherTiroir() {
  const tiroir = trouver("#tiroir");
  const ouvrir = ouvert => {
    tiroir.hidden = !ouvert;
    trouver("#boutonGraphemes").setAttribute("aria-expanded", String(ouvert));
  };
  trouver("#boutonGraphemes").addEventListener("click", () => ouvrir(tiroir.hidden));
  trouver("#fermerTiroir").addEventListener("click", () => ouvrir(false));
  trouver("#choixJusqua").innerHTML =
    `<option value="">choisir une étape…</option>` +
    PROGRESSION_EDUSCOL.map((etape, rang) => `<option value="${rang}">${etape.titre}</option>`).join("");
  trouver("#choixJusqua").addEventListener("change", evenement => {
    if (evenement.target.value !== "") cocherJusqua(+evenement.target.value);
  });
  trouver("#listesGraphemes").addEventListener("click", evenement => {
    const puce = evenement.target.closest(".puce");
    if (!puce) return;
    const cle = puce.dataset.cle;
    if (etat.coches.has(cle)) etat.coches.delete(cle);
    else etat.coches.add(cle);
    apresChangementDesCoches();
  });
  document.addEventListener("keydown", evenement => {
    if (evenement.key === "Escape") ouvrir(false);
  });
}

/** Branche les capsules : le dé, le défilé de la fluence, et la barre d'espace qui fait l'action principale. */
function brancherCapsules() {
  trouver("#boutonTirer").addEventListener("click", () => tirerSyllabe());
  trouver("#boutonFluence").addEventListener("click", basculerFluence);
  document.addEventListener("keydown", evenement => {
    if (evenement.key !== " " || evenement.target.closest("select, .page")) return;
    if (etat.mode === "classeur") return;
    evenement.preventDefault(); // la barre d'espace ne fait pas défiler la page
    if (etat.mode === "hasard") tirerSyllabe();
    else basculerFluence();
  });
}

poserPictogrammes();
brancherOptions();
brancherClasseur();
brancherTiroir();
brancherCapsules();
dessinerTiroir();
dessinerClasseur();
