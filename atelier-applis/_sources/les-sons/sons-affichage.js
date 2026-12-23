/* =====================================================================
   LES SONS — l'accueil, la séance affichée, la ligne d'options et la navigation
   Suite de sons.js : les fichiers de Les sons forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* =====================================================================
     AFFICHAGE
     ===================================================================== */
// une activité de la séance : consigne, contenu, ligne d'options et points de progression
function afficherActivite() {
  etat.vue = "activite";
  colorier(son());
  const e = son(),
    nomActivite = activite(),
    rendu = RENDUS[nomActivite](e);
  chercher("#texteQuestion").textContent = rendu.consigne;
  chercher("#texteSousQuestion").textContent = rendu.precision;
  const scene = chercher("#zoneScene");
  scene.className = "scenePrincipale";
  scene.dataset.activite = nomActivite; // les feuilles le lisent : [data-activite="tri"]
  poser(scene, rendu.contenu);
  scene
    .querySelectorAll(".elementInteractif")
    .forEach(reponse => reponse.addEventListener("click", () => reponse.classList.toggle("vu")));
  etat.curseur = 0;
  majPasAPas();
  majPastille();
  majOptions();
  majSerie();
  majBoutons();
}

// le son que l'accueil propose : la séance en cours du son affiché, sinon le premier son pas encore fait
function sonPropose() {
  if (etat.seances.encours[etat.id]) return son();
  return prochainSon() || son();
}

// la couleur du son affiché (pastille, graphème en couleur, cases) ; l'accueil reprend le bleu de Glacis
function colorier(etapeAffichee) {
  const racine = document.documentElement.style;
  if (etapeAffichee) racine.setProperty("--son", etapeAffichee.couleur);
  else racine.removeProperty("--son");
}

/** Le grand titre d'une tuile de l'accueil : le son et sa graphie, ou « Révision » et les graphies revues. */
function titreDeLaTuile(etape) {
  if (etape.type === "rev") return html`<b class="typeRevision">Révision</b><small>${etape.graphs.join(" ")}</small>`;
  return html`<b>${etape.titre}</b><small>${etape.son === "muet" ? "muet" : etape.son}</small>`;
}
// ACCUEIL : les tuiles de tous les sons d'une période, avec l'état de leur séance (faite, en cours, à faire),
// et l'action principale « Reprendre » ou « Commencer »
function afficherSons() {
  etat.vue = "sons";
  colorier(null);
  chercher("#texteQuestion").textContent = "Choisir un son";
  chercher("#texteSousQuestion").textContent =
    "Les séances finies ont leur date ; une séance en cours reprend là où elle s'était arrêtée.";
  // Une tuile par son de la période, avec son badge d'état (fait, en cours, à faire)
  const prochain = prochainSon();
  /** Le badge d'une tuile : date si fait, « En cours · 2 sur 5 », « À faire » pour le prochain, rien sinon. */
  const badgeDeLaTuile = (candidate, fait, encours, prochainPropose) => {
    if (fait) return html`<span class="badgeEtat fait">✓ ${dateCourte(fait)}</span>`;
    if (encours)
      return html`<span class="badgeEtat encours">En cours · ${encours.rang + 1} sur ${encours.total}</span>`;
    return candidate === prochainPropose ? html`<span class="badgeEtat badgeProchain">À faire</span>` : "";
  };
  const tuiles = ETAPES.filter(candidate => candidate.per === etat.periode).map(candidate => {
    const fait = etat.seances.faites[candidate.id],
      encours = etat.seances.encours[candidate.id];
    const badge = badgeDeLaTuile(candidate, fait, encours, prochain);
    const titre = titreDeLaTuile(candidate);
    const recommencer = encours
      ? html`<span class="recommencer" data-recommencer="${candidate.id}" title="Reprendre la séance depuis le début">Recommencer</span>`
      : "";
    const vignette = candidate.repere ? image(candidate.repere.image) : "";
    return html`<button type="button" class="tuilePhoneme${candidate.type === "rev" ? " revision" : ""}${candidate.id === etat.id ? " affiche" : ""}${fait ? " faite" : ""}" data-son="${candidate.id}" style="--son:${candidate.couleur}">${vignette}${titre}${badge}${recommencer}</button>`;
  });
  // L'action principale propose de reprendre la séance en cours ou de commencer le son suivant
  const periodes = Object.keys(DONNEES.periodes).map(periode => [Number(periode), `Période ${periode}`]);
  chercher("#zoneScene").className = "scenePrincipale sonsAffiches";
  const propose = sonPropose(),
    encoursPropose = etat.seances.encours[propose.id];
  const nomPropose = propose.type === "rev" ? `la révision ${propose.graphs.join(" ")}` : `« ${propose.titre} »`;
  const action = encoursPropose
    ? `Reprendre ${nomPropose} · ${encoursPropose.rang + 1} sur ${encoursPropose.total}`
    : `Commencer ${nomPropose}`;
  poser(
    chercher("#zoneScene"),
    html`<div class="hautAccueil">${segment("selecteurPeriode", etat.periode, periodes)}
      <button type="button" class="canevasBouton principal reprendre" data-son="${propose.id}"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>${action}</button></div>
      <div class="grilleTuiles">${tuiles}</div>`
  );
  // Les commandes de la page se mettent à jour pour la vue « Choisir un son »
  brancherSons();
  majPastille();
  majOptions();
  majSerie();
  majBoutons();
}

// clics de la vue « Choisir un son » : période, son (on reprend la séance en cours), « Recommencer »
function brancherSons() {
  const scene = chercher("#zoneScene");
  scene.querySelectorAll("#selecteurPeriode button").forEach(
    bouton =>
      (bouton.onclick = () => {
        etat.periode = Number(bouton.dataset.valeur);
        afficherSons();
      })
  );
  scene.querySelectorAll("[data-son]").forEach(
    tuile =>
      (tuile.onclick = evenement => {
        const recommencer = evenement.target.closest("[data-recommencer]");
        if (recommencer) delete etat.seances.encours[tuile.dataset.son];
        choisirSon(tuile.dataset.son);
      })
  );
  Canevas.glisser(scene);
}

// un sélecteur segmenté du canevas (piste grise, choix blanc qui glisse)
const segment = (id, valeur, choix) =>
  html`<span class="canevasSelecteur" id="${id}">${choix.map(
    ([cle, texte]) =>
      html`<button type="button" data-valeur="${cle}" aria-pressed="${String(String(cle) === String(valeur))}"${String(cle) === String(valeur) ? html` class="on"` : ""}>${texte}</button>`
  )}</span>`;

// le nom d'un son dans les commandes (les séances de révision n'ont pas de son à elles)
const titreDuSon = etape => (etape.type === "rev" ? "Révision" : etape.titre);

// la pastille à gauche de la consigne : la maison sur l'accueil, le son pendant une séance (un clic revient à l'accueil)
function majPastille() {
  const e = son(),
    pastille = chercher("#pastille"),
    accueil = etat.vue === "sons";
  poser(
    pastille,
    accueil
      ? html`<button type="button" class="accueil" title="Accueil" aria-label="Accueil" tabindex="-1">${html.brut(MAISON)}</button>`
      : html`<button type="button" title="Revenir à l'accueil (Échap)">${titreDuSon(e)}</button>`
  );
  pastille.classList.toggle("revision", !accueil && e.type === "rev");
  pastille.querySelector("button").onclick = afficherSons;
}

// ligne d'options : son précédent / suivant, activités du mode, « Pas à pas » pour les lectures
function majOptions() {
  const options = chercher("#optionsDuMode"),
    e = son(),
    liste = deroule(e),
    modeAffiche = etat.vue === "activite" ? ACTIVITES[activite()].mode : null;
  const rangSon = ETAPES.indexOf(e);
  // la flèche ronde qui mène au son précédent (sens < 0) ou suivant
  const fleche = (sens, titre, actif) =>
    html`<button type="button" class="canevasBoutonRond" data-son-voisin="${sens}" title="${titre}" ${actif ? "" : "disabled"}><svg viewBox="0 0 24 24"><path d="${sens < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg></button>`;
  const boutonAccueil = html`<button type="button" class="canevasBoutonRond accueil${etat.vue === "sons" ? " on" : ""}" id="btnAccueil" title="Accueil : choisir un son (Échap)" aria-label="Accueil" aria-pressed="${String(etat.vue === "sons")}">${html.brut(MAISON)}</button>`;
  // Sur l'accueil, la ligne ne garde que le bouton « Accueil »
  if (etat.vue === "sons") {
    poser(
      options,
      html`<span class="canevasGroupe">${boutonAccueil}<span class="canevasNomGroupe">Accueil</span></span>`
    );
    return;
  }
  // Dans une séance : le son précédent et suivant, puis les activités du mode affiché
  const morceaux = [
    boutonAccueil,
    html`<span class="canevasGroupe"><span class="canevasNomGroupe">Son</span>${fleche(-1, "Son précédent (Page précédente)", rangSon > 0)}<b class="nomPhoneme">${titreDuSon(e)}</b>${fleche(1, "Son suivant (Page suivante)", rangSon < ETAPES.length - 1)}</span>`,
  ];
  if (modeAffiche) {
    const duMode = liste.map((nom, rang) => [rang, nom]).filter(([, nom]) => ACTIVITES[nom].mode === modeAffiche);
    morceaux.push(
      html`<span class="canevasGroupe"><span class="canevasNomGroupe">Activité</span>${segment(
        "selecteurActivite",
        etat.rang,
        duMode.map(([rang, nom]) => [rang, ACTIVITES[nom].nom])
      )}</span>`
    );
    if (ACTIVITES[activite()].pasAPas)
      morceaux.push(
        html`<label class="canevasPastille" title="Une syllabe ou un mot à la fois (Espace pour avancer)"><input type="checkbox" id="pasAPas"${etat.pasAPas ? " checked" : ""}>Pas à pas</label>`
      );
  }
  // Les clics se branchent une fois la ligne écrite
  poser(options, morceaux);
  options
    .querySelectorAll("[data-son-voisin]")
    .forEach(bouton => (bouton.onclick = () => sonVoisin(Number(bouton.dataset.sonVoisin))));
  options
    .querySelectorAll("#selecteurActivite button")
    .forEach(bouton => (bouton.onclick = () => allerA(Number(bouton.dataset.valeur))));
  const pas = options.querySelector("#pasAPas");
  if (pas)
    pas.onchange = () => {
      etat.pasAPas = pas.checked;
      etat.curseur = 0;
      majPasAPas();
    };
  options.querySelector("#btnAccueil").onclick = afficherSons;
  Canevas.glisser(options);
}

// points de progression : une pastille par activité de la séance (faite, affichée, à venir) ; un clic y va
function majSerie() {
  const serie = chercher("#zoneSerie");
  if (etat.vue !== "activite") {
    serie.innerHTML = "";
    return;
  }
  poser(
    serie,
    deroule(son()).map(
      (nom, rang) =>
        html`<i class="${rang < etat.rang ? "activiteFaite" : ""}${rang === etat.rang ? " courante" : ""}" data-rang="${rang}" title="${ACTIVITES[nom].nom}"></i>`
    )
  );
  serie.querySelectorAll("i").forEach(point => (point.onclick = () => allerA(Number(point.dataset.rang))));
}

// « Voir » n'existe que là où il y a une réponse ; « Suivant » propose le son suivant à la fin de la séance
function majBoutons() {
  const enActivite = etat.vue === "activite";
  chercher("#btnVoir").hidden = !enActivite || !ACTIVITES[activite()].reponse;
  chercher("#btnSuivant").hidden = !enActivite;
  const derniere = enActivite && etat.rang === deroule(son()).length - 1;
  chercher("#texteSuivant").textContent = derniere ? "Son suivant" : "Suivant";
}

// pas à pas : seule la syllabe (ou le mot) du curseur est nette, les autres s'effacent
function majPasAPas() {
  const jetons = [...chercher("#zoneScene").querySelectorAll(".jeton")];
  chercher("#zoneScene").classList.toggle("unParUn", etat.pasAPas && jetons.length > 0);
  jetons.forEach((jeton, rang) => jeton.classList.toggle("courant", etat.pasAPas && rang === etat.curseur));
}

/* =====================================================================
     NAVIGATION
     ===================================================================== */
// va à une activité de la séance du son affiché, et note la progression
function allerA(rang) {
  const liste = deroule(son());
  etat.rang = Math.max(0, Math.min(liste.length - 1, rang));
  Canevas.mode(ACTIVITES[liste[etat.rang]].mode);
  noterProgression();
  afficherActivite();
}
// activité suivante ; après la dernière, le son suivant
function suivant() {
  if (etat.vue !== "activite") return;
  if (etat.rang < deroule(son()).length - 1) allerA(etat.rang + 1);
  else sonVoisin(1);
}
const precedent = () => etat.vue === "activite" && etat.rang > 0 && allerA(etat.rang - 1);
// ouvre la séance d'un son : reprend à l'activité où elle s'était arrêtée, sinon au début
function choisirSon(id) {
  etat.id = etape(id).id;
  etat.periode = son().per;
  const encours = etat.seances.encours[etat.id];
  etat.rang = encours ? Math.min(encours.rang, deroule(son()).length - 1) : 0;
  sauverReglages();
  Canevas.mode(ACTIVITES[activite()].mode);
  afficherActivite();
}
function sonVoisin(sens) {
  const rang = ETAPES.indexOf(son()) + sens;
  if (rang >= 0 && rang < ETAPES.length) choisirSon(ETAPES[rang].id);
}
// un mode choisi dans la barre : première activité de ce mode (ou un mot si le son n'en a pas)
function surMode(mode) {
  const liste = deroule(son()),
    rang = liste.findIndex(nom => ACTIVITES[nom].mode === mode);
  if (rang >= 0) return allerA(rang);
  etat.vue = "activite";
  chercher("#texteQuestion").textContent = MODES.find(candidat => candidat.id === mode).nom;
  chercher("#texteSousQuestion").textContent = "";
  chercher("#zoneScene").className = "scenePrincipale vide";
  poser(
    chercher("#zoneScene"),
    html`<p class="messageVide">Pas d'activité « ${MODES.find(candidat => candidat.id === mode).nom} » pour ce son.<br>Passez à la suite avec « Suivant ».</p>`
  );
  chercher("#zoneSerie").innerHTML = "";
  chercher("#btnVoir").hidden = true;
}
// « Voir » : montre toutes les réponses de l'activité affichée
function voir() {
  if (etat.vue === "activite" && ACTIVITES[activite()].reponse)
    chercher("#zoneScene")
      .querySelectorAll(".elementInteractif")
      .forEach(reponse => reponse.classList.add("vu"));
}
