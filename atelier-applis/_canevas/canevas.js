/* =====================================================================
   CANEVAS COMMUN DES APPLIS DE GLACIS — script
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure (SPDX : GPL-3.0-or-later).
   Une appli ne dessine pas son en-tête dans Glacis : elle DÉCLARE son nom, ses modes, ses réglages et son aide ;
   Glacis les pose dans sa barre de menus (pont window.MaClasse, version 2) et lui renvoie les clics. Ouverte seule,
   l'appli montre ce même en-tête elle-même, dans <header class="canevasEntete">.
       await Canevas.monter({
         nom:"Échecs", icone:"<svg…>",                         // icône : seulement pour l'en-tête hors de Glacis
         modes:[{id:"jouer", nom:"Jouer", icone:"lectureMedia"}, …], mode:"jouer",   // icône : un nom d'icône de Glacis
         surMode:id => …,                                      // un mode choisi (dans Glacis ou dans l'en-tête)
         reglages:{libelle:"Règles du jeu", ouvrir:pos => …},  // facultatif ; pos.x : où ouvrir son panneau
         aide:{libelle:"Aide", ouvrir:pos => …},               // facultatif
       });
       Canevas.mode("placer");        // l'appli a changé de mode d'elle-même : Glacis met ses onglets à jour
       Canevas.glisser(element);      // place le choix blanc des sélecteurs segmentés (.canevasSelecteur)
       Canevas.panneau(morceau, pos)  // un panneau flottant (réglages, aide) : Échap ou un clic à côté le ferme
   Les petits outils que chaque appli prend ici plutôt que de les récrire (const { chercher, esc, html, poser } = Canevas) :
       chercher(selecteur, racine)           // le premier élément qui répond au sélecteur
       esc(texte)                     // un texte rendu sûr pour du HTML (& < > " ' remplacés)
       html`<b>${valeur}</b>`         // un morceau de page : CHAQUE valeur y est échappée, sauf un autre morceau html`…`,
                                      // une liste (posée élément par élément) et html.brut("…") (un HTML écrit dans le code) ;
                                      // null, undefined et false ne posent rien (String(valeur) pour écrire « false »)
       poser(element, morceau)        // remplace le contenu d'un élément par un morceau (seule écriture de HTML de l'atelier)
       poserAvant(element, morceau)   // pose un morceau juste avant un élément
       poserALaFin(element, morceau)  // pose un morceau à la fin d'un élément
       toast(texte, genre)            // un message en bas de l'écran (texte brut) ; genre « warn » : alerte
       Dialogue.ouvrir / saisir / confirmer   // les fenêtres de dialogue (rendent une promesse)
   Les noms de la déclaration (nom, icone, modes, mode, surMode, reglages, aide, credit, libelle, ouvrir) et ceux de la
   position (x, haut, largeur) sont lus par chaque appli : ils ne changent pas.
   ===================================================================== */
const Canevas = (() => {
  /* les deux pictogrammes de l'en-tête hors de Glacis (mêmes dessins que l'écrou et le « ? » de Glacis) */
  const ICONES = {
    reglages:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/>' +
      '<path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.85 1.85M7.35 16.65L5.5 18.5M18.5 18.5l-1.85-1.85M7.35 7.35L5.5 5.5"/>' +
      '<circle cx="12" cy="12" r="6.6"/></svg>',
    aide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"/><circle cx="12" cy="12" r="10"/></svg>',
  };
  const dansCadre = window.parent !== window;
  /* dans un cadre, on attend la réponse de Glacis avant de montrer un en-tête (pas d'en-tête qui clignote) */
  if (dansCadre) document.documentElement.classList.add("canevas-dans-cadre");

  /** Le premier élément qui répond au sélecteur, dans la page ou dans une partie de la page. */
  const chercher = (selecteur, racine = document) => racine.querySelector(selecteur);

  /** Les cinq signes du HTML et leur écriture en code. */
  const ENTITES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  /** Un texte rendu sûr pour être écrit dans du HTML (les cinq signes réservés remplacés). */
  const esc = texte => String(texte ?? "").replace(/[&<>"']/g, signe => ENTITES[signe]);

  /** Un morceau de HTML déjà sûr. Une classe à part, et non une chaîne, pour que html le reconnaisse et ne l'échappe pas
   *  une seconde fois ; toString() le rend utilisable partout où une chaîne l'est. */
  class MorceauHtml {
    constructor(texte) {
      this.texte = texte;
    }
    toString() {
      return this.texte;
    }
  }

  /** Ce qu'une valeur devient dans un morceau : un morceau html`…` tel quel, une liste élément par élément, rien pour
   *  null, undefined et false, et un texte échappé pour tout le reste. */
  function valeurEnHtml(valeur) {
    if (valeur instanceof MorceauHtml) return valeur.texte;
    if (Array.isArray(valeur)) return valeur.map(valeurEnHtml).join("");
    if (valeur === null || valeur === undefined || valeur === false) return "";
    return esc(valeur);
  }

  /** Fabrique un morceau de page (html`<b>${titre}</b>`) en échappant SEUL chaque valeur insérée : un « < » tapé dans un
   *  titre s'affiche tel quel, il ne devient jamais une balise. Ne protège pas une adresse (href, src) ni un attribut
   *  sans guillemets : l'atelier n'en écrit pas ; ni <script> ni <style>. */
  const html = (morceaux, ...valeurs) =>
    new MorceauHtml(morceaux.reduce((texte, morceau, rang) => texte + valeurEnHtml(valeurs[rang - 1]) + morceau));
  /** Pose un HTML écrit dans le code (un pictogramme, un morceau de page fixe) sans l'échapper : jamais un texte venu de
   *  l'utilisateur. @param {string} texte @returns {MorceauHtml} */
  html.brut = texte => new MorceauHtml(String(texte));

  /** Remplace le contenu d'un élément par un morceau html`…` (un simple texte y est échappé). La SEULE écriture de HTML de
   *  l'atelier : tout passe par html`…`, donc par l'échappement. */
  const poser = (element, morceau) => {
    element.innerHTML = html`${morceau}`;
  };
  /** Les éléments d'un morceau html`…`, rangés dans un tampon le temps de les placer. */
  const elementsDe = morceau => {
    const tampon = document.createElement("div");
    poser(tampon, morceau);
    return [...tampon.childNodes];
  };
  /** Pose un morceau html`…` juste avant un élément. */
  const poserAvant = (element, morceau) => element.before(...elementsDe(morceau));
  /** Pose un morceau html`…` à la fin d'un élément, après ce qu'il contient déjà. */
  const poserALaFin = (element, morceau) => element.append(...elementsDe(morceau));

  /** Un message en bas de l'écran (texte brut, jamais du HTML) ; genre « warn » : alerte, plus longue à lire. */
  function toast(texte, genre) {
    chercher(".messageBref")?.remove();
    const bulle = document.createElement("div");
    bulle.className = "messageBref" + (genre === "warn" ? " alerte" : "");
    bulle.setAttribute("role", "status");
    bulle.textContent = texte;
    document.body.append(bulle);
    setTimeout(() => bulle.remove(), genre === "warn" ? 4500 : 2600);
  }

  /** Les fenêtres de dialogue : chacune rend une promesse (la réponse choisie, null si on ferme à côté ou avec Échap). */
  const Dialogue = {
    /** Ouvre une fenêtre contenant ce morceau html`…` ; « brancher » reçoit la boîte et la fonction qui la ferme. */
    ouvrir(contenu, brancher) {
      return new Promise(resoudre => {
        const boite = document.createElement("dialog");
        boite.className = "fenetreDialogue";
        poser(boite, html`<div class="corpsDialogue">${contenu}</div>`);
        document.body.append(boite);
        let fini = false;
        /** Ferme la boîte de dialogue et rend la réponse choisie. */
        const fermer = reponse => {
          if (fini) return;
          fini = true;
          boite.close();
          boite.remove();
          resoudre(reponse);
        };
        boite.addEventListener("cancel", evenement => {
          evenement.preventDefault();
          fermer(null);
        });
        boite.addEventListener("pointerdown", evenement => {
          if (evenement.target === boite) fermer(null);
        }); // clic à côté
        brancher(boite, fermer);
        boite.showModal();
      });
    },
    /** Demande un texte à l'enseignant (titre, aide, texte d'exemple) ; rend le texte saisi ou null s'il annule. */
    saisir({ titre, aide, placeholder, libelleValider }) {
      return this.ouvrir(
        html`<h3>${titre}</h3>${aide ? html`<p class="canevasNote">${aide}</p>` : ""}<input type="text" id="texteDialogue" maxlength="60" placeholder="${placeholder || ""}">
        <div class="basDialogue"><button type="button" class="canevasBouton" data-annuler>Annuler</button>\
<button type="button" class="canevasBouton validation" data-valider>${libelleValider || "Valider"}</button></div>`,
        (boite, fermer) => {
          const champ = chercher("#texteDialogue", boite);
          setTimeout(() => champ.focus(), 40);
          chercher("[data-annuler]", boite).onclick = () => fermer(null);
          chercher("[data-valider]", boite).onclick = () => fermer(champ.value);
          champ.addEventListener("keydown", evenement => {
            if (evenement.key === "Enter") {
              evenement.preventDefault();
              fermer(champ.value);
            }
          });
        }
      );
    },
    /** Demande une confirmation (oui ou non) ; rend true si l'enseignant confirme. « texte » : un texte, ou un morceau html`…`. */
    confirmer({ titre, texte, libelleValider }) {
      return this.ouvrir(
        html`<h3>${titre}</h3><p>${texte}</p><div class="basDialogue"><button type="button" class="canevasBouton" data-annuler>Annuler</button>\
<button type="button" class="canevasBouton suppression" data-valider>${libelleValider}</button></div>`,
        (boite, fermer) => {
          chercher("[data-annuler]", boite).onclick = () => fermer(false);
          chercher("[data-valider]", boite).onclick = () => fermer(true);
        }
      );
    },
  };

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
      return html`<button type="button" role="tab" data-canevas-mode="${mode.id}" aria-selected="${String(choisi)}"${choisi ? html` class="on"` : ""}>${mode.nom}</button>`;
    });
    return html`<span class="canevasSelecteur" role="tablist" aria-label="Modes">${onglets}</span>`;
  }

  /** Un bouton rond de l'en-tête (« reglages » ou « aide »), s'il est déclaré. */
  function boutonRondHtml(quoi) {
    const reglage = declaration[quoi];
    if (!reglage) return "";
    return html`<button type="button" class="canevasBoutonRond" data-canevas="${quoi}" title="${reglage.libelle}" aria-label="${reglage.libelle}">${html.brut(ICONES[quoi])}</button>`;
  }

  /** Où ouvrir un panneau sous un bouton : son bord gauche, le haut du panneau (6 px sous le bouton) et sa largeur. */
  function positionSous(bouton) {
    const cadre = bouton.getBoundingClientRect();
    return { x: Math.round(cadre.left), haut: Math.round(cadre.bottom + 6), largeur: Math.round(cadre.width) };
  }

  /** Dessine l'en-tête de l'appli ouverte seule (marque, modes, réglages, aide, crédit) et branche ses boutons. */
  function tete() {
    const entete = document.querySelector(".canevasEntete");
    if (!entete || estDansGlacis) return;
    const iconeHtml = declaration.icone || ""; // le dessin de l'appli, écrit dans sa page par construire.py
    poser(
      entete,
      html`<span class="canevasMarque">${html.brut(iconeHtml)}${declaration.nom}</span>${ongletsHtml()}\
<span class="canevasActionsEntete">${boutonRondHtml("reglages")}${boutonRondHtml("aide")}</span>\
<span class="canevasCredit">${declaration.credit || "Conçu par Franck VARAULT"}</span>`
    );
    entete
      .querySelectorAll("[data-canevas-mode]")
      .forEach(bouton => (bouton.onclick = () => choisir(bouton.dataset.canevasMode)));
    entete
      .querySelector('[data-canevas="reglages"]')
      ?.addEventListener("click", evenement => declaration.reglages.ouvrir(positionSous(evenement.currentTarget)));
    entete
      .querySelector('[data-canevas="aide"]')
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

  /** Place le choix blanc (.canevasChoixGlissant) sous le bouton allumé de chaque sélecteur segmenté (.canevasSelecteur) de « racine ».
   *  Le premier placement se fait sans glissement (classe « sans-glisse » le temps d'une image). */
  function glisser(racine = document) {
    racine.querySelectorAll(".canevasSelecteur").forEach(selecteur => {
      let choixBlanc = selecteur.querySelector(":scope > .canevasChoixGlissant");
      if (!choixBlanc) {
        choixBlanc = document.createElement("span");
        choixBlanc.className = "canevasChoixGlissant";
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
      if (panneauOuvert && !surLePanneau && !evenement.target.closest?.("[data-canevas]")) fermerPanneau();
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

    /** Monte l'en-tête : dans la barre de Glacis si le pont répond, sinon dans <header class="canevasEntete">.
     *  @param {object} reglagesAppli  la déclaration (voir l'en-tête de ce fichier) @returns {Promise<boolean>} */
    async monter(reglagesAppli) {
      declaration = { modes: [], mode: null, ...reglagesAppli };
      if (!declaration.modes.some(mode => mode.id === declaration.mode))
        declaration.mode = declaration.modes[0]?.id || null;
      estDansGlacis = await demanderAGlacis();
      document.documentElement.classList.toggle("canevas-dans-glacis", estDansGlacis);
      document.documentElement.classList.remove("canevas-dans-cadre");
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

    chercher,
    esc,
    html,
    poser,
    poserAvant,
    poserALaFin,
    toast,
    Dialogue,

    /** Ouvre un panneau flottant (réglages, aide) à la position donnée, sans sortir de l'écran ; rend {element, fermer}.
     *  @param {MorceauHtml} contenu  son contenu, un morceau html`…` @param {{x?: number, haut?: number}} position */
    panneau(contenu, position = {}) {
      fermerPanneau();
      const panneau = document.createElement("div");
      panneau.className = "canevasPanneau";
      panneau.setAttribute("role", "dialog");
      poser(panneau, contenu);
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
