/* =====================================================================
   LABO DES SIGNES — l'affichage, le déroulement, les commandes et le démarrage
   Suite de labo.js : les fichiers de le Labo des signes forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- affichage ---------- */
function majSeg(element, valeur, surChange) {
  if (!element) return;
  if (!element._init) {
    element._init = true;
    element.addEventListener("click", e => {
      const bouton = e.target.closest("button");
      if (bouton) surChange(bouton.dataset.valeur);
    });
  }
  element.querySelectorAll(":scope > button").forEach(bouton => {
    const actif = bouton.dataset.valeur === String(valeur);
    bouton.classList.toggle("on", actif);
    bouton.setAttribute("aria-pressed", actif);
  });
  Canevas.glisser(element.parentElement);
}
/** Met à jour les options affichées (signe, jusqu'à, vue, niveau) d'après l'état. */
function majOptions() {
  chercher("#groupeSigne").hidden = etat.act !== "predis";
  chercher("#btnFois").textContent = etat.niveau === "CE1" ? "×" : "fois";
  chercher("#btnFois").classList.toggle("gros", etat.niveau === "CE1");
  Canevas.mode(etat.act);
  majSeg(chercher("#selecteurSigne"), etat.signe, valeur => {
    if (valeur !== etat.signe) {
      etat.signe = valeur;
      nouvelleSerie();
    }
  });
  majSeg(chercher("#selecteurMaximum"), etat.max, valeur => {
    if (+valeur !== etat.max) {
      etat.max = +valeur;
      nouvelleSerie();
    }
  });
  majSeg(chercher("#selecteurVue"), etat.vue, valeur => {
    if (valeur !== etat.vue) {
      etat.vue = valeur;
      sauver();
      render();
    }
  });
  majSeg(chercher("#selecteurNiveau"), etat.niveau, valeur => {
    if (valeur !== etat.niveau) {
      etat.niveau = valeur;
      sauver();
      render();
    }
  });
  chercher("#casePieges").checked = etat.pieges;
}
/** Redessine les pastilles de la série. */
function majSerie() {
  const zone = chercher("#zoneSerie");
  zone.innerHTML = "";
  for (let i = 0; i < SERIE; i++) {
    const pastille = creerElement("i");
    pastille.dataset.resultat = etat.serie[i] || "";
    if (i === etat.indiceQuestion) pastille.classList.add("courante");
    zone.append(pastille);
  }
}
/** Redessine le bas de l'écran : boutons de réponse et message. */
function renderBas() {
  // la zone des réponses est vidée, un bouton par réponse possible y est posé, puis le message du bas
  const zone = chercher("#zoneDesChoix");
  zone.innerHTML = "";
  const definitions = choixDefs(),
    fin = etat.revele && !etat.enCours;
  zone.style.setProperty("--n", definitions.length);
  definitions.forEach((definition, i) => {
    const bouton = creerElement("button", "choix");
    poser(
      bouton,
      html`<span class="numeroChoix">${i + 1}</span>${html.brut(definition.pictoHtml)}<span class="libelleChoix">${definition.lib}</span><span class="geste">${definition.geste}</span><span class="badge">${html.brut(BADGE)}</span>`
    );
    bouton.dataset.valeur = definition.valeurChoix;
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
  const zoneMessage = chercher("#texteMessageRetour");
  if (fin) {
    const retour = texteRetour();
    const finie = etat.serie.filter(Boolean).length === SERIE && etat.indiceQuestion === SERIE - 1;
    poser(
      zoneMessage,
      html`<div class="premiereLigne">${retour.premiereLigne}</div><div class="secondeLigne"><b>à retenir</b>${retour.secondeLigne}</div>${
        finie
          ? html`<div class="fin-serie">Série finie : ${etat.serie.filter(resultat => resultat === "j").length} réussite(s) sur ${SERIE} !</div>`
          : ""
      }`
    );
  } else if (etat.enCours) poser(zoneMessage, html`<div class="premiereLigne attente">Regarde bien…</div>`);
  else
    poser(
      zoneMessage,
      html`<div class="premiereLigne">${etat.messageTemporaire || indice()}</div><div class="secondeLigne discret">Espace : voir · ${definitions.map((_, i) => i + 1).join(", ")} : choisir</div>`
    );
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
  chercher("#texteQuestion").textContent = textes.question;
  chercher("#texteSousQuestion").textContent = textes.sousQuestion;
  dimensionner();
  const scene = chercher("#zoneScene");
  scene.innerHTML = "";
  scene.className = `scenePrincipale vue-${etat.vue} act-${etat.act}`;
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
    secoue(chercher(`.choix[data-valeur="${CSS.escape(valeur)}"]`));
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
/** Montre la réponse : note le résultat, anime la balance ou l'opération, puis finit la question. */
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
chercher("#casePieges").addEventListener("change", e => {
  etat.pieges = e.target.checked;
  nouvelleSerie();
});
/* réglages et aide : panneaux du canevas, sous le bouton qui les ouvre (dans la barre de menus de Glacis, ou dans
   l'en-tête de la page ouverte seule) */
function ouvrirReglages(position) {
  Canevas.panneau(
    html`<h3>Réglages</h3>
    <div class="canevasRangee"><span class="canevasNomGroupe">Niveau</span><span class="canevasSelecteur" id="selecteurNiveau"><button type="button" data-valeur="CP">CP</button><button type="button" data-valeur="CE1">CE1</button></span></div>
    <p class="canevasNote">CP : on dit et on écrit « fois » (3 fois 2, c'est 2 + 2 + 2). CE1 : le signe × apparaît.</p>`,
    position
  );
  majOptions();
}
/** Ouvre le panneau d'aide. */
function ouvrirAide(position) {
  Canevas.panneau(
    html`<h3>Le Labo des signes</h3>
    <p><b>Prédis</b> : avant de voir, on devine ce que le signe va faire à la tour de départ (plus grande, plus petite, pareille).</p>
    <p><b>Signe mystère</b> : on voit le départ et l'arrivée ; on retrouve le signe caché (+ ou −).</p>
    <p><b>La balance</b> : le signe = veut dire « pareil des deux côtés » ; la balance le vérifie.</p>
    <p class="canevasNote">Touches : 1 à 4 pour choisir · Espace pour voir · Entrée pour la question suivante · R pour revoir l'animation.<br>En classe entière : on répond avec le geste écrit sous chaque choix.</p>`,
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
