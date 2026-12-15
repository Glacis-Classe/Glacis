/* =====================================================================
   CANEVAS COMMUN DES APPLIS DE GLACIS — script
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Une appli ne dessine pas son en-tête dans Glacis : elle DÉCLARE son nom, ses modes, ses réglages et son aide ;
   Glacis les pose dans sa barre de menus (pont window.MaClasse, version 2) et lui renvoie les clics. Ouverte seule,
   l'appli montre ce même en-tête elle-même, dans <header class="cvTete">.
       await Canevas.monter({
         nom:"Échecs", icone:"<svg…>",                         // icône : seulement pour l'en-tête hors de Glacis
         modes:[{id:"jouer", nom:"Jouer", icone:"lectureMedia"}, …], mode:"jouer",   // icône : un nom d'icône de Glacis
         surMode:id => …,                                      // un mode choisi (dans Glacis ou dans l'en-tête)
         reglages:{libelle:"Règles du jeu", ouvrir:pos => …},  // facultatif ; pos.x : où ouvrir son panneau
         aide:{libelle:"Aide", ouvrir:pos => …},               // facultatif
       });
       Canevas.mode("placer");        // l'appli a changé de mode d'elle-même : Glacis met ses onglets à jour
       Canevas.glisser(element);      // place le choix blanc des sélecteurs segmentés (.cvSeg)
       Canevas.panneau(html, pos)     // un panneau flottant (réglages, aide) : Échap ou un clic à côté le ferme
   Les noms de la déclaration (nom, icone, modes, mode, surMode, reglages, aide, credit, libelle, ouvrir) et ceux de la
   position (x, haut, largeur) sont lus par chaque appli : ils ne changent pas.
   ===================================================================== */
const Canevas = (() => {
  /* les deux pictogrammes de l'en-tête hors de Glacis (mêmes dessins que l'écrou et le « ? » de Glacis) */
  const ICONES = {
    reglages:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.85 1.85M7.35 16.65L5.5 18.5M18.5 18.5l-1.85-1.85M7.35 7.35L5.5 5.5"/><circle cx="12" cy="12" r="6.6"/></svg>',
    aide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"/><circle cx="12" cy="12" r="10"/></svg>',
  };
  const dansCadre = window.parent !== window;
  /* dans un cadre, on attend la réponse de Glacis avant de montrer un en-tête (pas d'en-tête qui clignote) */
  if (dansCadre) document.documentElement.classList.add("cv-cadre");

  /** Un texte rendu sûr pour être écrit dans du HTML (les cinq signes réservés remplacés). */
  const echapper = texte =>
    String(texte ?? "").replace(
      /[&<>"']/g,
      signe => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[signe]
    );

  /** La déclaration de l'appli (ce que Canevas.monter a reçu, complété), null avant le montage. */
  let declaration = null;
  /** Vrai quand l'appli tourne dans Glacis et que le pont a répondu : l'en-tête est alors dans la barre de Glacis. */
  let estDansGlacis = false;
  /** Le panneau flottant ouvert (réglages ou aide), sinon null. */
  let panneauOuvert = null;

  /** Dit à Glacis les modes, le mode choisi, et s'il y a des réglages et une aide (rien hors de Glacis). */
  function declarer() {
    if (!estDansGlacis) return;
    MaClasse.barre({
      modes: declaration.modes.map(mode => ({ id: mode.id, nom: mode.nom, icone: mode.icone || null })),
      mode: declaration.mode,
      reglages: declaration.reglages ? declaration.reglages.libelle : null,
      aide: declaration.aide ? declaration.aide.libelle : null,
    }).catch(() => {});
  }

  /** Les onglets des modes de l'en-tête (rien s'il n'y a qu'un mode). */
  function ongletsHtml() {
    if (declaration.modes.length <= 1) return "";
    const onglets = declaration.modes.map(mode => {
      const choisi = mode.id === declaration.mode;
      return `<button type="button" role="tab" data-cv-mode="${echapper(mode.id)}" aria-selected="${choisi}"${choisi ? ' class="on"' : ""}>${echapper(mode.nom)}</button>`;
    });
    return `<span class="cvSeg" role="tablist" aria-label="Modes">${onglets.join("")}</span>`;
  }

  /** Un bouton rond de l'en-tête (« reglages » ou « aide »), s'il est déclaré. */
  function boutonRondHtml(quoi) {
    const reglage = declaration[quoi];
    if (!reglage) return "";
    const libelle = echapper(reglage.libelle);
    return `<button type="button" class="cvRond" data-cv="${quoi}" title="${libelle}" aria-label="${libelle}">${ICONES[quoi]}</button>`;
  }

  /** Où ouvrir un panneau sous un bouton : son bord gauche, le haut du panneau (6 px sous le bouton) et sa largeur. */
  function positionSous(bouton) {
    const cadre = bouton.getBoundingClientRect();
    return { x: Math.round(cadre.left), haut: Math.round(cadre.bottom + 6), largeur: Math.round(cadre.width) };
  }

  /** Dessine l'en-tête de l'appli ouverte seule (marque, modes, réglages, aide, crédit) et branche ses boutons. */
  function tete() {
    const entete = document.querySelector(".cvTete");
    if (!entete || estDansGlacis) return;
    entete.innerHTML =
      `<span class="cvMarque">${declaration.icone || ""}${echapper(declaration.nom)}</span>` +
      ongletsHtml() +
      `<span class="cvActs">${boutonRondHtml("reglages")}${boutonRondHtml("aide")}</span>` +
      `<span class="cvCredit">${echapper(declaration.credit || "Conçu par Franck VARAULT")}</span>`;
    entete
      .querySelectorAll("[data-cv-mode]")
      .forEach(bouton => (bouton.onclick = () => choisir(bouton.dataset.cvMode)));
    entete
      .querySelector('[data-cv="reglages"]')
      ?.addEventListener("click", evenement => declaration.reglages.ouvrir(positionSous(evenement.currentTarget)));
    entete
      .querySelector('[data-cv="aide"]')
      ?.addEventListener("click", evenement => declaration.aide.ouvrir(positionSous(evenement.currentTarget)));
    glisser(entete);
  }

  /** Choisit un mode (clic dans l'en-tête ou dans Glacis) : en-tête et barre à jour, puis l'appli est prévenue. */
  function choisir(identifiant) {
    if (!changerDeMode(identifiant)) return;
    if (typeof declaration.surMode === "function") declaration.surMode(identifiant);
  }

  /** Change le mode retenu s'il existe et diffère du mode actuel ; redessine l'en-tête, prévient Glacis. Rend vrai
   *  si le mode a changé. */
  function changerDeMode(identifiant) {
    const existe = declaration && declaration.modes.some(mode => mode.id === identifiant);
    if (!existe || identifiant === declaration.mode) return false;
    declaration.mode = identifiant;
    tete();
    declarer();
    return true;
  }

  /** Place le choix blanc (.cvGlisse) sous le bouton allumé de chaque sélecteur segmenté (.cvSeg) de « racine ».
   *  Le premier placement se fait sans glissement (classe « sans-glisse » le temps d'une image). */
  function glisser(racine = document) {
    racine.querySelectorAll(".cvSeg").forEach(selecteur => {
      let choixBlanc = selecteur.querySelector(":scope > .cvGlisse");
      if (!choixBlanc) {
        choixBlanc = document.createElement("span");
        choixBlanc.className = "cvGlisse";
        selecteur.prepend(choixBlanc);
        selecteur.classList.add("sans-glisse");
        requestAnimationFrame(() => selecteur.classList.remove("sans-glisse"));
      }
      const allume = selecteur.querySelector(":scope > button.on");
      choixBlanc.hidden = !allume;
      if (allume) {
        choixBlanc.style.left = allume.offsetLeft + "px";
        choixBlanc.style.width = allume.offsetWidth + "px";
      }
    });
  }

  /** Ferme le panneau flottant ouvert ; rend vrai s'il y en avait un. */
  function fermerPanneau() {
    if (!panneauOuvert) return false;
    panneauOuvert.remove();
    panneauOuvert = null;
    return true;
  }

  /* Échap ferme le panneau (sans aller plus loin) ; un clic à côté aussi, sauf sur un bouton du canevas */
  addEventListener(
    "keydown",
    evenement => {
      if (evenement.key === "Escape" && fermerPanneau()) evenement.stopPropagation();
    },
    true
  );
  addEventListener(
    "pointerdown",
    evenement => {
      const surLePanneau = panneauOuvert && panneauOuvert.contains(evenement.target);
      if (panneauOuvert && !surLePanneau && !evenement.target.closest?.("[data-cv]")) fermerPanneau();
    },
    true
  );
  addEventListener("resize", () => glisser());

  /** Dans Glacis : écoute les modes, réglages et aide choisis dans la barre de Glacis, puis déclare l'appli. */
  function brancherGlacis() {
    MaClasse.sur("mode", demande => choisir(demande.id));
    MaClasse.sur("reglages", demande => ouvrirDepuisGlacis(declaration.reglages, demande));
    MaClasse.sur("aide", demande => ouvrirDepuisGlacis(declaration.aide, demande));
    declarer();
  }

  /** Un clic sur l'écrou ou le « ? » de Glacis : ouvre le panneau, ou ferme celui qui est ouvert (même bouton). */
  function ouvrirDepuisGlacis(reglage, demande) {
    if (reglage && !fermerPanneau()) reglage.ouvrir({ x: demande.x || 8, haut: 8, largeur: demande.largeur || 0 });
  }

  /** Vrai si l'appli tourne dans un cadre de Glacis dont le pont a répondu (sinon elle est ouverte seule). */
  async function demanderAGlacis() {
    if (!dansCadre || !window.MaClasse || typeof MaClasse.barre !== "function") return false;
    try {
      await MaClasse.pret;
      return !!MaClasse.appli;
    } catch (erreur) {
      return false;
    }
  }

  return {
    /** Vrai quand l'en-tête est dans la barre de Glacis. */
    get dansGlacis() {
      return estDansGlacis;
    },

    /** Monte l'en-tête : dans la barre de Glacis si le pont répond, sinon dans <header class="cvTete">.
     *  @param {object} reglagesAppli  la déclaration (voir l'en-tête de ce fichier) @returns {Promise<boolean>} */
    async monter(reglagesAppli) {
      declaration = { modes: [], mode: null, ...reglagesAppli };
      if (!declaration.modes.some(mode => mode.id === declaration.mode))
        declaration.mode = declaration.modes[0]?.id || null;
      estDansGlacis = await demanderAGlacis();
      document.documentElement.classList.toggle("cv-glacis", estDansGlacis);
      document.documentElement.classList.remove("cv-cadre");
      if (estDansGlacis) brancherGlacis();
      else tete();
      glisser();
      return estDansGlacis;
    },

    /** L'appli a changé de mode d'elle-même : l'en-tête et les onglets de Glacis suivent (sans rappeler surMode). */
    mode(identifiant) {
      changerDeMode(identifiant);
    },

    glisser,

    /** Ouvre un panneau flottant (réglages, aide) à la position donnée, sans sortir de l'écran ; rend {element, fermer}.
     *  @param {string} html  son contenu @param {{x?: number, haut?: number}} position */
    panneau(html, position = {}) {
      fermerPanneau();
      const panneau = document.createElement("div");
      panneau.className = "cvPanneau";
      panneau.setAttribute("role", "dialog");
      panneau.innerHTML = html;
      document.body.append(panneau);
      panneauOuvert = panneau;
      const gauche = Math.max(8, Math.min(position.x ?? 8, innerWidth - panneau.offsetWidth - 8));
      panneau.style.left = gauche + "px";
      panneau.style.top = (position.haut ?? 8) + "px";
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        panneau.animate(
          [
            { transform: "scale(.85)", opacity: 0 },
            { transform: "scale(1.02)", opacity: 1, offset: 0.6 },
            { transform: "none" },
          ],
          { duration: 320, easing: "ease-out" }
        );
      glisser(panneau);
      return { element: panneau, fermer: fermerPanneau };
    },

    fermerPanneau,
  };
})();
