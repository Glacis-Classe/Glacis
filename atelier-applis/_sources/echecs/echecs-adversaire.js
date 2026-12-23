/* =====================================================================
   ÉCHECS — le robot adversaire (moteur : robot.js), l'aide et le démarrage
   Suite de echecs.js : les fichiers des échecs forment UN seul script (construire.py les pose, dans cet ordre) ; les
   méthodes de ces fichiers complètent l'objet Echecs (Echecs.declarerPartie), donc « this » y est toujours Echecs.
   ===================================================================== */

Echecs.declarerPartie({
  /* ----- le robot adversaire (moteur : robot.js) ----- */
  reflexion: false,
  botId: 0,
  _travailleur: null,
  bot() {
    return { actif: false, niveau: 1, couleur: "b", ...(this.prefs().bot || {}) };
  },
  /** Modifie les réglages du robot (actif, niveau, couleur), les garde et relance sa réflexion. */
  reglerBot(modification) {
    this.regler(x => {
      x.bot = { ...this.bot() };
      modification(x.bot);
    });
  },
  /** Est-ce au robot de jouer maintenant ? */
  botTour() {
    const reglagesRobot = this.bot();
    return (
      reglagesRobot.actif &&
      this.reglesActives().tour &&
      !this.fin &&
      this.etat &&
      this.etat.trait === reglagesRobot.couleur &&
      this.prefs().mode === "jouer"
    );
  },
  /** Rend le Worker du robot (créé au premier appel), ou false si le navigateur ne sait pas en faire. */
  travailleur() {
    if (this._travailleur !== null) return this._travailleur;
    try {
      const reponse = "{id:e.data.id, coup:chercherCoup(Moteur, e.data.positionFen, e.data.regles, e.data.niveau)}";
      const src = `const Moteur = (${fabriqueMoteur.toString()})();\n${chercherCoup.toString()}\nonmessage = e => postMessage(${reponse});`;
      const adresse = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
      this._travailleur = new Worker(adresse);
      // l'adresse n'est plus utile une fois le programme du Worker chargé : sa première réponse le prouve
      this._travailleur.addEventListener("message", () => URL.revokeObjectURL(adresse), { once: true });
    } catch (e) {
      console.warn("robot : pas de Worker", e);
      this._travailleur = false;
    }
    return this._travailleur;
  },
  /** Fait jouer le robot quand c'est son tour : il cherche un coup en arrière-plan, puis le joue. */
  botJouer() {
    if (!this.botTour() || this.reflexion) return;
    this.reflexion = true;
    this.selection = null;
    this.rendreCote();
    const id = ++this.botId,
      debutDuTemps = Date.now(),
      positionFen = Moteur.notationFen(this.etat),
      regles = this.reglesActives(),
      niveau = this.bot().niveau;
    /** Quand le coup est trouvé : le joue (après une courte pause) si la partie n'a pas changé entre-temps. */
    const fini = coup => {
      if (id !== this.botId) return;
      setTimeout(
        () => {
          if (id !== this.botId) return;
          this.reflexion = false;
          const coupChoisi =
            coup &&
            Moteur.legaux(this.etat, this.reglesActives()).find(
              candidat =>
                candidat.depart === coup.depart &&
                candidat.arrivee === coup.arrivee &&
                (candidat.promo || null) === (coup.promo || null)
            );
          if (coupChoisi) this.executer(coupChoisi);
          else this.rendreCote();
        },
        Math.max(0, 650 - (Date.now() - debutDuTemps))
      );
    };
    const w = this.travailleur();
    if (w) {
      w.onmessage = e => {
        if (e.data.id === id) fini(e.data.coup);
      };
      w.onerror = e => {
        console.warn(e);
        this._travailleur = false;
        fini(chercherCoup(Moteur, positionFen, regles, niveau));
      };
      w.postMessage({ id, positionFen, regles, niveau });
    } else setTimeout(() => fini(chercherCoup(Moteur, positionFen, regles, niveau)), 30);
  },
  arreterBot() {
    this.botId++;
    this.reflexion = false;
  },
  /** Le HTML des réglages du robot (jouer contre lui, niveau, couleur). */
  htmlBot() {
    // sans « chacun son tour », le robot ne joue pas : on le dit ; sinon niveau, couleur et bouton
    const reglagesRobot = this.bot();
    if (!this.reglesActives().tour)
      return html`<p class="small robotInactif">${ico("robot")} Le robot joue seulement quand « chacun son tour » est activé (Règles du jeu).</p>`;
    const niveaux = NIVEAUX_BOT.map(
      ([numero, nom, description]) =>
        html`<option value="${numero}"${reglagesRobot.niveau === numero ? " selected" : ""}>${nom} : ${description}</option>`
    );
    const reglagesDuRobot = html`<div class="ligneReglage"><select id="choixNiveauRobot">${niveaux}</select></div>
        <div class="ligneReglage"><span>Il joue les</span><span class="selecteurSegmente"><button class="btn${reglagesRobot.couleur === "b" ? " on" : ""}" data-bc2="b">Noirs</button><button class="btn${reglagesRobot.couleur === "w" ? " on" : ""}" data-bc2="w">Blancs</button></span></div>
        ${this.reflexion ? html`<div class="robotReflechit">${ico("robot")} Le robot réfléchit<span class="pointsAttente"><i>.</i><i>.</i><i>.</i></span></div>` : ""}`;
    return html`<div class="blocRobot"><div class="ligneReglage"><span>Adversaire</span><span class="selecteurSegmente"><button class="btn${reglagesRobot.actif ? "" : " on"}" data-bot="0">${ico("deux")} Deux joueurs</button><button class="btn${reglagesRobot.actif ? " on" : ""}" data-bot="1">${ico("robot")} Le robot</button></span></div>
      ${reglagesRobot.actif ? reglagesDuRobot : ""}</div>`;
  },
  /** Branche les boutons du robot : actif ou non, niveau, couleur. */
  brancherBot(panneau) {
    panneau.querySelectorAll("[data-bot]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.reglerBot(reglage => (reglage.actif = bouton.dataset.bot === "1"));
          this.arreterBot();
          this.rendreCote();
          this.botJouer();
        })
    );
    chercher("#choixNiveauRobot", panneau)?.addEventListener("change", evenement => {
      this.reglerBot(reglage => (reglage.niveau = +evenement.target.value));
      this.arreterBot();
      this.rendreCote();
      this.botJouer();
    });
    panneau.querySelectorAll("[data-bc2]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.reglerBot(reglage => (reglage.couleur = bouton.dataset.bc2));
          if ((bouton.dataset.bc2 === "w") !== (this.prefs().sens === "b"))
            this.regler(preferences => (preferences.sens = bouton.dataset.bc2 === "w" ? "b" : "w")); // le joueur humain en bas
          this.arreterBot();
          this.rendre();
          this.botJouer();
        })
    );
  },
});

/* « ? » : le rappel des règles de la partie, et les gestes utiles (panneau du canevas, sous le bouton) */
function ouvrirAide(position) {
  Canevas.panneau(
    html`<h3>Les règles de cette partie</h3>
    <p>${Echecs.resumeRegles()}.</p>
    <p class="canevasNote">On change les règles avec l'écrou. Pour jouer : cliquer une pièce puis sa case d'arrivée, ou la glisser.<br>Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>`,
    position
  );
}

/* ---------- démarrage ---------- */
(async () => {
  await Donnees.demarrer();
  Echecs.preferencesChargees = Echecs.normaliser(await Donnees.lire());
  document.body.dataset.enregistrement = Donnees.pont ? "classe" : "navigateur";
  await Canevas.monter({
    nom: "Échecs",
    icone: document.getElementById("iconeEchecs")?.innerHTML || "",
    modes: [
      { id: "jouer", nom: "Jouer", icone: "lectureMedia" },
      { id: "placer", nom: "Composer", icone: "crayonEdit" },
    ],
    mode: Echecs.prefs().mode,
    surMode: id => Echecs.choisirMode(id),
    reglages: { libelle: "Règles du jeu", ouvrir: () => Echecs.dialogueRegles() },
    aide: { libelle: "Aide", ouvrir: position => ouvrirAide(position) },
  });
  const credit = document.querySelector(".canevasCredit");
  if (credit)
    credit.title = Donnees.pont
      ? "Parties et situations enregistrées dans le dossier de la classe."
      : "Ouverte hors de Glacis : parties et situations enregistrées dans ce navigateur.";
  Echecs.monter();
})();
