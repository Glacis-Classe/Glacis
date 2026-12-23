/* =====================================================================
   LA DIZAINE CACHÉE — poser une question, la corriger, passer à la suivante
   Suite de dizaine.js : les fichiers de la dizaine cachée forment UN seul script (construire.py les pose, dans cet
   ordre, dans une même fonction : un nom écrit dans l'un est connu des autres).
   ===================================================================== */

/* ---------- une question ---------- */
function nouvelleSerie() {
  etat.liste = Array(etat.serie).fill("");
  etat.indiceQuestion = 0;
  etat.graine = Math.floor(Math.random() * 1e6);
  afficher();
}
/** Pose une question à l'écran : consigne, options, scène et message ; une question forcée sert aux essais. */
function afficher(force) {
  // la consigne, la remise à zéro de la question, puis la scène du mode choisi
  const [consigne, sousConsigne] = CONSIGNES[etat.mode];
  chercher("#texteQuestion").textContent = consigne;
  chercher("#texteSousQuestion").textContent = sousConsigne;
  etat.revele = false;
  etat.choix = null;
  majOptions();
  dessinerChoix();
  boutons();
  const hote = chercher("#zoneScene");
  hote.innerHTML = "";
  hote.classList.toggle("modeManipuler", etat.mode === "manipuler");
  hote.classList.toggle("sachets", etat.materiel === "sachets");
  hote.classList.remove("sceneEteinte");
  clearTimeout(etat.minFlash);
  etat.scenes = [];
  if (etat.mode === "manipuler") {
    Manip.monter(hote);
    return;
  }
  etat.question = force || question(etat.mode, etat.graine + etat.indiceQuestion * 101);
  if (etat.mode === "pareil") {
    poser(
      hote,
      html`<div class="deuxMoities"><div class="moitieDeScene" id="moitieGauche"><span class="totalAffiche" id="totalGauche"></span></div><div class="moitieDeScene" id="moitieDroite"><span class="totalAffiche" id="totalDroit"></span></div></div>`
    );
    etat.scenes = [
      new Scene(chercher("#moitieGauche")).poser(
        etat.question.gauche.nombreBarres,
        etat.question.gauche.nombreVrac,
        etat.graine + etat.indiceQuestion * 7
      ),
      new Scene(chercher("#moitieDroite")).poser(
        etat.question.droite.nombreBarres,
        etat.question.droite.nombreVrac,
        etat.graine + etat.indiceQuestion * 13
      ),
    ];
  } else {
    const reserve = etat.mode === "combien" ? 0.25 : 0;
    etat.scenes = [
      new Scene(hote).poser(
        etat.question.nombreBarres,
        etat.question.nombreVrac,
        etat.graine + etat.indiceQuestion * 7,
        reserve
      ),
    ];
    if (etat.mode === "combien") {
      poserALaFin(
        hote,
        html`<div class="ardoiseEcriture" id="zoneArdoise"><span class="libelleNombre">Je vois</span>\
<span class="dizainesUnites"><span class="trouVide">…</span> d <span class="trouVide">…</span> u</span>
        <span class="cache"></span><span class="libelleNombre">J'écris</span><span class="dizainesUnites">\
<span class="trouVide">…</span> d <span class="trouVide">…</span> u</span><span class="nombreAffiche trouVide">?</span></div>`
      );
    }
  }
  if (etat.flash)
    etat.minFlash = setTimeout(() => {
      if (!etat.revele) hote.classList.add("sceneEteinte");
    }, 2000);
  message(
    etat.mode === "combien" ? "Écris ta réponse sur l'ardoise, puis regarde !" : "Choisis, puis regarde !",
    html`<span class="discret">Espace : voir · 1, 2 : choisir · Entrée : suivant</span>`
  );
  majSerie();
}
/** Garde la réponse choisie par l'élève et la surligne. */
function choisir(valeur) {
  if (etat.revele || etat.mode === "combien") return;
  etat.choix = valeur;
  document
    .querySelectorAll(".choix")
    .forEach(bouton => bouton.classList.toggle("choisi", bouton.dataset.valeur === valeur));
}
/** Les dizaines cachées en toutes lettres : « 2 dizaines cachées », « une dizaine cachée ». */
function dizainesCachees(nombreGroupes, article = "une") {
  return nombreGroupes > 1 ? nombreGroupes + " dizaines cachées" : article + " dizaine cachée";
}
/** La note d'une réponse : « v » (vue sans choix), « j » (juste) ou « f » (fausse). */
function noteDeLaReponse(choix, juste) {
  if (!choix) return "v";
  return choix === juste ? "j" : "f";
}
/** Minute la révélation : lassos, rangement des dizaines, puis fin ; une collection éteinte (Flash) attend un peu plus. */
function animerRevelation() {
  const eteint = chercher("#zoneScene").classList.contains("sceneEteinte");
  chercher("#zoneScene").classList.remove("sceneEteinte");
  setTimeout(() => etat.scenes.forEach(scene => scene.lassos(scene.groupes)), eteint ? 500 : 0);
  setTimeout(
    () => {
      etat.scenes.forEach(scene => {
        scene.effacerLassos();
        scene.ranger(etat.mode === "cachee");
      });
    },
    eteint ? 1600 : 1100
  );
  setTimeout(
    () => {
      etat.enCours = false;
    },
    eteint ? 3100 : 2600
  );
}
/** Bloque les boutons de réponse, marque le juste et le faux choisi, et note la réponse dans la série. */
function corrigerLesChoix(enonce) {
  const juste = enonce.juste;
  document.querySelectorAll(".choix").forEach(bouton => {
    bouton.disabled = true;
    if (bouton.dataset.valeur === juste) bouton.classList.add("juste");
    else if (bouton.dataset.valeur === etat.choix) bouton.classList.add("faux");
  });
  etat.liste[etat.indiceQuestion] = noteDeLaReponse(etat.choix, juste);
}
/** Le message du mode « Cachée ? » : oui (avec le compte) ou non (combien il en manque). */
function messageDuModeCachee(enonce) {
  const nombreGroupes = Math.floor(enonce.nombreVrac / 10),
    unites = enonce.nombreVrac % 10,
    total = enonce.nombreBarres * 10 + enonce.nombreVrac;
  if (nombreGroupes)
    message(
      `Oui : dans les ${enonce.nombreVrac} cubes en vrac, il y a ${dizainesCachees(nombreGroupes)}.`,
      html`<b>Je vois</b> ${enonce.nombreBarres ? pluriel(enonce.nombreBarres, "barre") + " et " : ""}${enonce.nombreVrac} cubes en vrac · <b>J'écris</b> ${(total / 10) | 0} d ${unites} u, c'est ${total}`
    );
  else
    message(
      `Non : ${enonce.nombreVrac} unités isolées. Il en manque ${10 - enonce.nombreVrac} pour faire une dizaine.`,
      enonce.nombreBarres ? html`<b>J'écris</b> ${enonce.nombreBarres} d ${enonce.nombreVrac} u, c'est ${total}` : ""
    );
}
/** Le message du mode « Combien ? » ; l'écriture « Je vois / J'écris » apparaît sur la feuille un peu après. */
function messageDuModeCombien(enonce) {
  const nombreGroupes = Math.floor(enonce.nombreVrac / 10),
    total = enonce.nombreBarres * 10 + enonce.nombreVrac,
    dizaines = (total / 10) | 0,
    unites = total % 10;
  const dizainesDuMessage = nombreGroupes ? dizainesCachees(nombreGroupes, "1") : "pas de dizaine cachée";
  setTimeout(() => {
    const zoneEcriture = chercher("#zoneArdoise");
    if (!zoneEcriture) return;
    zoneEcriture.classList.add("vu");
    poser(
      zoneEcriture,
      html`<span class="libelleNombre">Je vois</span><span class="dizainesUnites apparait">\
<span class="partDizaines">${enonce.nombreBarres} d</span> <span class="partUnites">${enonce.nombreVrac} u</span></span>
        <span class="cache apparait">${dizainesDuMessage}</span>
        <span class="libelleNombre">J'écris</span><span class="dizainesUnites apparait" style="animation-delay:.9s">\
<span class="partDizaines">${dizaines} d</span> <span class="partUnites">${unites} u</span></span>
        <span class="nombreAffiche apparait" style="animation-delay:1.4s">${total}</span>`
    );
  }, 900);
  message(
    `${pluriel(dizaines, "dizaine")} et ${pluriel(unites, "unité")} : ${total}.`,
    nombreGroupes
      ? `Dans les ${enonce.nombreVrac} unités, il y avait ${dizainesCachees(nombreGroupes)}.`
      : "Moins de dix cubes en vrac : pas de dizaine cachée."
  );
}
/** Le message du mode « Pareil ? » ; les deux totaux s'affichent sous les deux scènes au bout de deux secondes. */
function messageDuModePareil(enonce) {
  const totalGauche = enonce.gauche.nombreBarres * 10 + enonce.gauche.nombreVrac,
    totalDroite = enonce.droite.nombreBarres * 10 + enonce.droite.nombreVrac;
  setTimeout(() => {
    chercher("#totalGauche").textContent = totalGauche;
    chercher("#totalDroit").textContent = totalDroite;
    chercher("#totalGauche").classList.add("on");
    chercher("#totalDroit").classList.add("on");
  }, 2000);
  message(
    totalGauche === totalDroite
      ? `Pareil : ${totalGauche} et ${totalDroite}. Une dizaine est rangée d'un côté, cachée de l'autre.`
      : `Pas pareil : ${totalGauche} et ${totalDroite}.`,
    totalGauche === totalDroite ? "" : "Une fois les dizaines cachées rangées, on voit la différence."
  );
}
/** Révèle la réponse : lassos, rangement des dizaines, correction et message. */
function reveler() {
  if (etat.revele || etat.mode === "manipuler") return;
  etat.revele = true;
  etat.enCours = true;
  boutons();
  clearTimeout(etat.minFlash);
  const enonce = etat.question;
  animerRevelation();
  if (etat.mode !== "combien") corrigerLesChoix(enonce);
  else etat.liste[etat.indiceQuestion] = "v";
  majSerie();
  if (etat.mode === "cachee") messageDuModeCachee(enonce);
  else if (etat.mode === "combien") messageDuModeCombien(enonce);
  else messageDuModePareil(enonce);
}
/** Rejoue la révélation de la question courante, sans changer la réponse déjà notée. */
function rejouer() {
  if (!etat.revele || etat.enCours) return;
  const choixFait = etat.choix,
    ancienResultat = etat.liste[etat.indiceQuestion];
  afficher();
  if (choixFait) choisir(choixFait);
  reveler();
  etat.liste[etat.indiceQuestion] = ancienResultat;
  majSerie();
}
/** Passe à la question suivante, ou termine la série et en commence une nouvelle. */
function suivant() {
  if (!etat.revele || etat.enCours) return;
  if (etat.indiceQuestion < etat.serie - 1) {
    etat.indiceQuestion++;
    afficher();
    return;
  }
  const nombreJustes = etat.liste.filter(resultat => resultat === "j").length;
  const accord = nombreJustes > 1 ? "s" : "";
  const nombreDeQuestions = etat.liste.filter(resultat => resultat !== "v").length || etat.serie;
  message(
    `Série finie !`,
    etat.mode === "combien"
      ? "Une nouvelle série commence."
      : `${nombreJustes} bonne${accord} réponse${accord} sur ${nombreDeQuestions}. Une nouvelle série commence.`
  );
  setTimeout(nouvelleSerie, 1600);
}
