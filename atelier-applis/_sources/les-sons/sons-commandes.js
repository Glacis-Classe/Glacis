/* =====================================================================
   LES SONS — les réglages, l'aide, le clavier et le démarrage
   Suite de sons.js : les fichiers de Les sons forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- réglages et aide (panneaux du canevas) ---------- */
// réglages : surligner le son étudié, marquer d'un coup les sons déjà faits en classe, effacer le suivi
function ouvrirReglages(position) {
  // la liste des sons proposés, puis le panneau, puis ses trois réglages branchés un à un
  const options = ETAPES.map(
    candidate =>
      html`<option value="${candidate.id}"${candidate.id === etat.id ? " selected" : ""}>P${candidate.per} · ${candidate.type === "rev" ? "Révision " + candidate.graphs.join(" ") : candidate.titre}</option>`
  );
  const panneau = Canevas.panneau(
    html`<h3>Réglages</h3>
      <div class="canevasRangee"><span class="canevasNomGroupe">Son étudié en couleur</span><label class="canevasPastille"><input type="checkbox" id="reglageSurligner"${etat.surligner ? " checked" : ""}>Surligner</label></div>
      <div class="canevasRangee"><span class="canevasNomGroupe">Déjà faits en classe jusqu'à</span><select class="canevasListe" id="reglageLimiteSeances">${options}</select></div>
      <div class="canevasRangee"><span></span><button type="button" class="canevasBouton" id="reglageMarquer">Marquer comme faits</button></div>
      <div class="canevasRangee"><span class="canevasNomGroupe">Suivi des séances</span><button type="button" class="canevasBouton" id="reglageEffacer">Tout effacer</button></div>
      <p class="canevasNote">${Donnees.pont ? "Les séances sont gardées dans le dossier de la classe (Applis › Les sons)." : "Les séances sont gardées dans ce navigateur."}</p>`,
    position
  ).element;
  panneau.querySelector("#reglageSurligner").onchange = evenement => {
    etat.surligner = evenement.target.checked;
    sauverReglages();
    rafraichir();
  };
  panneau.querySelector("#reglageMarquer").onclick = () =>
    marquerJusqua(panneau.querySelector("#reglageLimiteSeances").value);
  panneau.querySelector("#reglageEffacer").onclick = () => {
    if (!confirm("Effacer le suivi de toutes les séances (faites et en cours) ?")) return;
    etat.seances = { faites: {}, encours: {} };
    sauverSeances();
    rafraichir();
  };
}
// marque faites toutes les séances jusqu'au son choisi (sons étudiés avant d'avoir l'appli)
function marquerJusqua(id) {
  const limite = ETAPES.indexOf(etape(id));
  ETAPES.slice(0, limite + 1).forEach(candidate => {
    etat.seances.faites[candidate.id] = etat.seances.faites[candidate.id] || aujourdhui();
    delete etat.seances.encours[candidate.id];
  });
  sauverSeances();
  Canevas.fermerPanneau();
  afficherSons();
}
const rafraichir = () => (etat.vue === "sons" ? afficherSons() : afficherActivite());
// aide : les modes, l'accueil, les réponses et les touches
function ouvrirAide(position) {
  Canevas.panneau(
    html`<h3>Les sons</h3>
      <p>Une séance par son, dans l'ordre de la progression de la classe. Tout ce que les élèves lisent ne contient que des
      sons déjà étudiés.</p>
      <p><b>Accueil</b> : on choisit le son du jour (onglets des périodes), ou on reprend la séance en cours. La maison, en haut
      à gauche, ramène toujours à l'accueil.</p>
      <p><b>Découvrir</b> : le son en script, en capitale et en cursive, une phrase à répéter, la règle s'il y en a une.</p>
      <p><b>Écouter</b> : j'entends ou pas (pouce), où est le son (on frappe les syllabes), quel son (sons proches), pareil ou pas pareil.</p>
      <p><b>Lire</b> : je fusionne, puis les syllabes et les mots (« Pas à pas » : une à la fois). <b>Écrire</b> : le mot de l'image, sur l'ardoise.</p>
      <p>« Voir » montre toutes les réponses ; un clic sur une image ou une case ne montre que la sienne. Sur l'accueil :
      ✓ et la date pour une séance finie, « En cours » pour une séance arrêtée en route.</p>
      <p class="canevasNote">Touches : Espace (voir, ou avancer en pas à pas) · Entrée ou → (suivant) · ← (précédent) · Page suivante / précédente (son voisin) · Échap ou S (accueil).</p>`,
    position
  );
}

/* ---------- clavier et boutons ---------- */
chercher("#btnVoir").addEventListener("click", voir);
chercher("#btnSuivant").addEventListener("click", suivant);
/** La touche Espace : avancer en pas à pas, sinon montrer les réponses, sinon passer à la suite. */
function toucheEspace(evenement) {
  evenement.preventDefault();
  const jetons = chercher("#zoneScene").querySelectorAll(".jeton");
  if (etat.pasAPas && jetons.length) {
    etat.curseur = (etat.curseur + 1) % jetons.length;
    majPasAPas();
    return;
  }
  const cachees = chercher("#zoneScene").querySelectorAll(".elementInteractif:not(.vu)");
  if (etat.vue === "activite" && ACTIVITES[activite()].reponse && cachees.length) voir();
  else suivant();
}
/** Les autres touches : Entrée et → (suite), ← (retour), Page suivante et précédente (son voisin), Échap ou S (liste des sons). */
function toucheDeNavigation(evenement) {
  const touche = evenement.key;
  if (touche === "Enter" || touche === "ArrowRight") {
    evenement.preventDefault();
    suivant();
  } else if (touche === "ArrowLeft") precedent();
  else if (touche === "PageDown") sonVoisin(1);
  else if (touche === "PageUp") sonVoisin(-1);
  else if (touche === "Escape" || touche === "s" || touche === "S") afficherSons();
}
document.addEventListener("keydown", evenement => {
  if (evenement.target.closest && evenement.target.closest('input:not([type="checkbox"]),textarea,select')) return;
  if (evenement.key === " ") toucheEspace(evenement);
  else toucheDeNavigation(evenement);
});

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  const reglages = await Donnees.lire("reglages.json", CLE_REGLAGES, {});
  const seances = await Donnees.lire("seances.json", CLE_SEANCES, {});
  etat.seances = { faites: seances.faites || {}, encours: seances.encours || {} };
  if (typeof reglages.surligner === "boolean") etat.surligner = reglages.surligner;
  etat.id = etape(reglages.id || (prochainSon() || ETAPES[0]).id).id;
  etat.periode = son().per;
  const encours = etat.seances.encours[etat.id];
  etat.rang = encours ? Math.min(encours.rang, deroule(son()).length - 1) : 0;
  await Canevas.monter({
    nom: "Les sons",
    icone: document.getElementById("iconeSons")?.innerHTML || "",
    modes: MODES,
    mode: ACTIVITES[activite()].mode,
    surMode,
    reglages: { libelle: "Réglages", ouvrir: ouvrirReglages },
    aide: { libelle: "Aide", ouvrir: ouvrirAide },
  });
  etat.periode = sonPropose().per;
  afficherSons();
})();
window.__sons = etat; // pour les essais (tests/essai.py) : état de l'appli
