/* Minuteur : compte à rebours à disque, alerte, son.
   Couche : fonctions (outils/). Le bouton « jusqu'à la fin de l'activité » lit l'activité en cours par le socle
     (activiteEnCours, coeur/application.js : geste déclaré par journee/rendu.js ; ce module n'importe pas la journée,
     qui l'importe).
   Données : lit et écrit la section « minuteur » des préférences (cadran, réglages affichés, valeurs de
     PREFS_DEFAUT.minuteur).
   Accroches : écoute « edt:change » (libellés automatiques) ; déclare la pastille du dock tant qu'il marche
     (Lanceur.declarerPastille). */
import { Crochets } from "../coeur/crochets.js";
import { activiteEnCours, demarre } from "../coeur/application.js";
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { PREFS_DEFAUT } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { son, SON_ALERTE, SON_FIN } from "../coeur/son-et-ecran.js";
import { Lanceur } from "../coeur/lanceur.js";
import { Panneaux } from "../coeur/panneaux.js";

const MIN_MINUTEUR = 30000; // durée minimale : 30 s
const MAX_MINUTEUR = 120 * 60000; // durée maximale : 2 h
const COULEURS_MIN = ["#d9601f", "#d23b3b", "#2f6fd6", "#2a8f51", "#7048c2", "#c7486c"];
/* durées toutes faites (ms, nom) ; « data-m » (minutes) reste l'attribut des boutons, comme dans le widget de l'Accueil */
const MIN_DUREES = [
  [30000, "30 s"],
  ...[1, 2, 3, 5, 10, 15, 20, 30, 45].map(minutes => [minutes * 60000, `${minutes} min`]),
  [3600000, "1 h"],
];
/* « 4:05 », « 1:02:30 » */
const minChiffres = millisecondes => {
  const totalSecondes = Math.ceil(millisecondes / 1000),
    h = Math.floor(totalSecondes / 3600),
    minutes = Math.floor((totalSecondes % 3600) / 60),
    x = String(totalSecondes % 60).padStart(2, "0");
  return h ? `${h}:${String(minutes).padStart(2, "0")}:${x}` : `${minutes}:${x}`;
};
/* « 30 s », « 1 min 30 s », « 1 h 15 min » */
const minDuree = millisecondes => {
  const totalSecondes = Math.round(millisecondes / 1000),
    h = Math.floor(totalSecondes / 3600),
    minutes = Math.floor((totalSecondes % 3600) / 60),
    x = totalSecondes % 60;
  return [h && `${h} h`, minutes && `${minutes} min`, x && `${x} s`].filter(Boolean).join(" ") || "0 s";
};
/* durée tapée : « 7 » (minutes), « 7:30 », « 7 min 30 », « 90 s », « 1 h 15 » ; null si incompréhensible */
function minLire(texte) {
  texte = String(texte || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/secondes?|sec\b/g, "s")
    .replace(/minutes?|mn/g, "min")
    .replace(/heures?/g, "h");
  let correspondance;
  if ((correspondance = texte.match(/^(\d+) ?h(?: ?(\d{1,2}) ?(?:min)?)?$/)))
    return (+correspondance[1] * 60 + +(correspondance[2] || 0)) * 60000;
  if ((correspondance = texte.match(/^(\d+) ?s$/))) return +correspondance[1] * 1000;
  if ((correspondance = texte.match(/^(\d+)(?: ?min)?$/))) return +correspondance[1] * 60000;
  if ((correspondance = texte.match(/^(\d+) ?(?::|\.|,|'|min) ?(\d{1,2}) ?(?:s|")?$/)))
    return (+correspondance[1] * 60 + +correspondance[2]) * 1000;
  return null;
}
/* un bouton de durée toute prête : en secondes sous la minute, sinon en minutes */
const boutonDeDuree = ([millisecondes, libelle]) =>
  millisecondes < 60000
    ? `<button type="button" class="btn" data-minuteur-millisecondes="${millisecondes}">${esc(libelle)}</button>`
    : `<button type="button" class="btn" data-m="${millisecondes / 60000}">${esc(libelle)}</button>`;
/* l'écrou qui ouvre les réglages (la fenêtre flottante a le sien) */
const ecrouDesReglages = () =>
  `<button type="button" class="btnIc" id="mnPlus" title="Réglages du minuteur" aria-label="Réglages du minuteur" ` +
  `aria-pressed="false">${svg("rouage")}</button>`;
/* le pas des graduations du disque : toutes les minutes jusqu'à 15 min, toutes les 5 jusqu'à l'heure, sinon toutes les 10 */
function pasDuDisque(dureeMinutes) {
  if (dureeMinutes <= 15) return 1;
  return dureeMinutes <= 60 ? 5 : 10;
}
/** Le minuteur : compte à rebours à disque, avec alerte et son. `Minuteur.ouvrir()` ouvre sa fenêtre ; `Minuteur.fin` n'est pas nul tant qu'il marche. */
const Minuteur = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Durée choisie (en millisecondes). */
  total: 5 * 60000,
  /** Temps qui reste (en millisecondes). */
  reste: 5 * 60000,
  /** Instant de la fin du décompte quand il marche (sinon null). */
  fin: null,
  /** Numéro de la minuterie qui rafraîchit l'affichage (sinon null). */
  intervalle: null,
  /** Vrai quand l'alerte de la dernière minute a déjà sonné. */
  alerteFaite: false,
  /** Vrai quand les libellés ont été tapés à la main (ils ne suivent plus l'emploi du temps). */
  manuel: false,
  /** Libellé de l'activité en cours. */
  act: "",
  /** Libellé de l'activité suivante (« Ensuite : … »). */
  ens: "",
  /** Vrai pendant la saisie de la durée au clavier. */
  saisie: false,
  /** Tiroir des réglages (sinon null). */
  tiroir: null,
  /* cadran : « plein » (le disque entier représente la durée choisie) ou « 60 » (cadran de 60 minutes, minutes dans le sens des aiguilles) ;
     les réglages (durées, ajustement fin, affichage) sont dans le tiroir de l'écrou, fermé à chaque ouverture */
  prefs() {
    return { cadran: "plein", ...PREFS_DEFAUT.minuteur, ...(Prefs.lire().minuteur || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  pref(modification) {
    const reglages = this.prefs();
    modification(reglages);
    Prefs.ecrire({ minuteur: reglages });
  },
  /** La fenêtre flottante détachée (sinon null). */
  pip: null,
  racine() {
    return this.pip ? this.pip.document : document;
  },
  q(selecteur) {
    return this.racine().querySelector(selecteur);
  },
  visible() {
    return !!this.pip || !!document.getElementById("p-minuteur");
  },
  /** Ouvre (ou ferme) la fenêtre du minuteur ; une place retenue à l'ancienne taille prend la nouvelle. */
  ouvrir() {
    if (this.pip) {
      try {
        this.pip.focus();
      } catch {}
      return;
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    /* fenêtre agrandie le 14 novembre 2026 (24 × 40 → 30 × 44 rem) : une place retenue à l'ancienne taille d'origine prend la nouvelle */
    const memoire = Panneaux.memoire(),
      ancienne = memoire.minuteur;
    if (
      !document.getElementById("p-minuteur") &&
      ancienne &&
      Math.abs(ancienne.w / rem - 24) < 0.6 &&
      Math.abs(ancienne.h / rem - 40) < 0.6
    ) {
      memoire.minuteur = {
        w: 30 * rem,
        h: 44 * rem,
        x: Math.max(0, Math.min(ancienne.x - 6 * rem, innerWidth - 30 * rem - 10)),
        y: Math.max(0, Math.min(ancienne.y, innerHeight - 44 * rem - 10)),
      };
      try {
        localStorage.setItem(Panneaux.CLE, JSON.stringify(memoire));
      } catch (e) {
        JournalErreurs.rattrapee(e, "Minuteur : taille de la fenêtre");
      }
    }
    Panneaux.basculer(
      "minuteur",
      {
        titre: "Minuteur",
        icone: "minuteur",
        largeur: 30,
        h: 44,
        x: innerWidth - (6.2 + 31.5) * rem,
        y: 5.6 * rem,
        agrandir: true,
      },
      (corps, panneau) => {
        if ("documentPictureInPicture" in window) {
          Panneaux.action(panneau, {
            icone: "detacher",
            nom: "Détacher : garder le minuteur au-dessus de toutes les fenêtres (autres logiciels, sites…)",
            clic: () => this.detacher(),
          });
        }
        this.construire(corps, panneau);
      }
    );
  },
  /** Détache le minuteur dans une fenêtre flottante, au-dessus des autres logiciels. */
  async detacher() {
    try {
      const fenetreFlottante = await window.documentPictureInPicture.requestWindow({ width: 400, height: 640 });
      document
        .querySelectorAll("style")
        .forEach(feuilleStyle => fenetreFlottante.document.head.append(feuilleStyle.cloneNode(true)));
      fenetreFlottante.document.documentElement.setAttribute(
        "style",
        document.documentElement.getAttribute("style") || ""
      );
      fenetreFlottante.document.documentElement.style.fontSize = "14px";
      fenetreFlottante.document.title = "Minuteur";
      fenetreFlottante.document.body.className = "minuteurFlottant";
      this.pip = fenetreFlottante;
      Panneaux.fermer("minuteur");
      const corps = fenetreFlottante.document.createElement("div");
      corps.className = "pbody";
      fenetreFlottante.document.body.append(corps);
      this.construire(corps, null);
      fenetreFlottante.addEventListener("pagehide", () => {
        this.pip = null;
        this.saisie = false;
        if (demarre) this.ouvrir();
      });
    } catch (e) {
      toast("Impossible de détacher le minuteur dans ce navigateur (" + esc(e.message) + ").", "warn");
    }
  },
  /* la fenêtre (p) : le disque au centre, la capsule en bas (−1 min · Démarrer · +1 min · Recommencer), les durées, l'ajustement fin et
     l'affichage dans le tiroir ⚙ ; la fenêtre flottante (p nul : un autre document) reprend les mêmes pièces avec son propre écrou */
  construire(corps, panneau = null) {
    this.saisie = false;
    this.cleTk = "";
    corps.innerHTML =
      `<div class="minuteurEnsemble">
      <input class="lab" id="minuteurActivite" placeholder="Activité">
      <div class="minuteurZone"><div class="minuteurDisque" id="mnDisc"><svg class="minuteurGraduations" id="minuteurCadran" viewBox="-100 -100 200 200" aria-hidden="true"></svg>
        <div class="minuteurDuree"><span class="minuteurDureeNombre" id="minuteurDureeZone" title="Cliquer pour taper une durée">` +
      `</span><span class="dgSur" id="minuteurDepassement"></span></div></div></div>
      <input class="lab minuteurEnsuite" id="minuteurEnsuiteChamp" placeholder="Ensuite…">
    </div>`;
    const commande =
      `<button type="button" class="btn" data-minuteur-minutes="-1" title="Retirer une minute">− 1 min</button>` +
      `<button type="button" class="btn actionPrincipale" id="minuteurDepart"></button>` +
      (`<button type="button" class="btn" data-minuteur-minutes="1" title="Ajouter une minute">+ 1 min</button>
      <span class="filet"></span><button type="button" class="btnIc" id="minuteurRecommencer" ` +
        `title="Recommencer" aria-label="Recommencer">${svg("annuler")}</button>${panneau ? "" : ecrouDesReglages()}`);
    const doc = corps.ownerDocument;
    let racineDoc;
    if (panneau) {
      racineDoc = panneau;
      Panneaux.capsule(panneau, commande);
      this.tiroir = Panneaux.tiroir(panneau, {
        nom: "Réglages du minuteur",
        /** Remplit le tiroir des réglages à son ouverture. */
        construire: zone => {
          zone.innerHTML = this.reglagesHtml();
          this.brancherReglages(zone);
          this.rendre();
        },
      });
      Panneaux.aide(panneau, () => this.bulles());
    } else {
      racineDoc = doc.body;
      this.tiroir = null;
      const cap = doc.createElement("div");
      cap.className = "capsule";
      cap.innerHTML = commande;
      doc.body.append(cap);
      const tiroirFlottant = doc.createElement("aside");
      tiroirFlottant.className = "tiroirReg";
      tiroirFlottant.setAttribute("aria-label", "Réglages du minuteur");
      tiroirFlottant.innerHTML = this.reglagesHtml();
      doc.body.append(tiroirFlottant);
      this.brancherReglages(tiroirFlottant);
      $("#mnPlus", racineDoc).onclick = () => {
        tiroirFlottant.classList.toggle("ouvert");
        this.rendre();
      };
    }
    racineDoc
      .querySelectorAll("[data-minuteur-minutes]")
      .forEach(element => (element.onclick = () => this.ajouter(+element.dataset.minuteurMinutes * 60000)));
    $("#minuteurDepart", racineDoc).onclick = () => this.marcheArret();
    $("#minuteurRecommencer", racineDoc).onclick = () => this.regler(this.total);
    $("#minuteurDureeZone", corps).onclick = () => this.saisir();
    const champActivite = $("#minuteurActivite", corps),
      champEnsuite = $("#minuteurEnsuiteChamp", corps);
    [champActivite, champEnsuite].forEach(i =>
      i.addEventListener("input", () => {
        this.manuel = true;
        this.act = champActivite.value;
        this.ens = champEnsuite.value;
      })
    );
    this.libellesAuto();
    champActivite.value = this.act;
    champEnsuite.value = this.ens;
    this.brancherCadran($("#mnDisc", corps));
    this.rendre();
  },
  /* les réglages, en trois groupes nommés : durées toutes prêtes, ajustement fin, affichage et son */
  reglagesHtml() {
    const preferences = this.prefs();
    return (
      `<div data-tour="minuteur.durees"><div class="grpNom">Durées</div>` +
      `<div class="mnPre">${MIN_DUREES.map(boutonDeDuree).join("")}` +
      `<button type="button" class="btn" id="minuteurFinActivite" ` +
      `title="Le temps qui reste à l'activité en cours de l'emploi du temps">${svg("drapeau", "iconeSvg iconeDansTexte")}Fin de l'activité</button></div></div>
      <div data-tour="minuteur.ajuster"><div class="grpNom">Ajuster</div><div class="minuteurAjuster">` +
      `<button type="button" class="btn" data-minuteur-secondes="-300">− 5 min</button>` +
      `<button type="button" class="btn" data-minuteur-secondes="-10">− 10 s</button>` +
      `<button type="button" class="btn" id="mnTaper" title="Taper la durée : 7, 7:30, 90 s, 1 h 15…">${svg("crayon", "iconeSvg iconeDansTexte")}Taper</button>` +
      `<button type="button" class="btn" data-minuteur-secondes="10">+ 10 s</button>` +
      `<button type="button" class="btn" data-minuteur-secondes="300">+ 5 min</button></div></div>
      <div data-tour="minuteur.alerte"><div class="grpNom">Affichage</div><div class="minuteurOptions">` +
      `<span class="boutonsSegmentes" data-tour="minuteur.cadran">` +
      `<button type="button" class="btn${preferences.cadran !== "60" ? " on" : ""}" data-cad="plein" title="Le ` +
      `disque entier représente la durée choisie">Disque</button>` +
      `<button type="button" class="btn${preferences.cadran === "60" ? " on" : ""}" data-cad="60" title="Cadran de ` +
      `60 minutes : la part colorée montre les minutes qui restent ; on peut la tirer ` +
      `pour régler">Cadran 60 min</button></span>
        <span class="mnCoul">${COULEURS_MIN.map(
          teinte =>
            `<button type="button" class="echantillonCouleur" ` +
            `data-couleur-choix="${teinte}" style="background:${teinte}" title="Couleur" ` +
            `aria-label="Couleur"></button>`
        ).join("")}</span>
        <label class="caseACocher"><input type="checkbox" id="minuteurSon"${preferences.son ? " checked" : ""}> Son à la fin</label></div></div>`
    );
  },
  /** Branche les réglages : durées toutes prêtes, ajustements, couleur, cadran, saisie, fin d'activité, son. */
  brancherReglages(zone) {
    zone
      .querySelectorAll("[data-m]")
      .forEach(element => (element.onclick = () => this.regler(+element.dataset.m * 60000)));
    zone
      .querySelectorAll("[data-minuteur-millisecondes]")
      .forEach(element => (element.onclick = () => this.regler(+element.dataset.minuteurMillisecondes)));
    zone
      .querySelectorAll("[data-minuteur-secondes]")
      .forEach(element => (element.onclick = () => this.ajouter(+element.dataset.minuteurSecondes * 1000)));
    zone.querySelectorAll("[data-couleur-choix]").forEach(
      element =>
        (element.onclick = () => {
          this.pref(reglages => (reglages.couleur = element.dataset.couleurChoix));
          this.rendre();
        })
    );
    zone.querySelectorAll("[data-cad]").forEach(
      element =>
        (element.onclick = () => {
          this.pref(reglages => (reglages.cadran = element.dataset.cad));
          zone.querySelectorAll("[data-cad]").forEach(voisin => voisin.classList.toggle("on", voisin === element));
          this.rendre();
        })
    );
    $("#mnTaper", zone).onclick = () => {
      zone.classList.remove("ouvert"); // le tiroir recouvre les chiffres : on le referme pour les taper
      this.saisir();
    };
    $("#minuteurFinActivite", zone).onclick = () => {
      const activite = activiteEnCours();
      if (!activite) return toast("Aucune activité en cours dans l'emploi du temps.");
      this.regler(Math.max(60000, Math.round(activite.reste * 60000)));
    };
    $("#minuteurSon", zone).onchange = evenement => this.pref(reglages => (reglages.son = evenement.target.checked));
  },
  /* une bulle par commande (le « ? ») */
  bulles() {
    return [
      { sur: ".minuteurZone", texte: "Le temps qui reste. Un clic sur les chiffres permet de taper une durée." },
      { sur: '[data-minuteur-minutes="-1"]', texte: "Retire une minute." },
      { sur: "#minuteurDepart", texte: "Démarre le décompte, le met en pause ou le reprend." },
      { sur: '[data-minuteur-minutes="1"]', texte: "Ajoute une minute." },
      { sur: "#minuteurRecommencer", texte: "Recommence : revient à la durée choisie." },
      {
        sur: ".boutonReglagesPanneau",
        texte: "Durées toutes prêtes, ajustement fin, disque ou cadran de 60 minutes, couleur et son.",
      },
    ];
  },
  /* en mode cadran, à l'arrêt : tirer la part colorée règle la durée (depuis midi, dans le sens des aiguilles d'une montre) */
  brancherCadran(disque) {
    /** Règle la durée d'après la position de la souris sur le cadran (la part colorée suit). */
    const regle = evenement => {
      const cadre = disque.getBoundingClientRect(),
        x = evenement.clientX - cadre.left - cadre.width / 2,
        y = evenement.clientY - cadre.top - cadre.height / 2;
      let fraction = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1; // 0 à midi, croît vers 3 h, 6 h, 9 h
      if (fraction > 0.985) fraction = 1; // tout près de midi, du côté de 11 h : le tour complet
      const min = fraction * 60,
        millisecondes = min < 5 ? Math.round(min * 2) * 30000 : Math.round(min) * 60000;
      if (millisecondes !== this.total || this.reste !== this.total) this.regler(millisecondes);
    };
    disque.addEventListener("pointerdown", evenement => {
      if (
        this.prefs().cadran !== "60" ||
        this.fin ||
        this.saisie ||
        evenement.button > 0 ||
        evenement.target.closest(".minuteurDuree")
      )
        return;
      evenement.preventDefault();
      disque.setPointerCapture?.(evenement.pointerId);
      disque.classList.add("minuteurGlisse");
      regle(evenement);
      const bouge = e => regle(e),
        /** Fin du geste : retire les écouteurs. */
        fin = () => {
          disque.classList.remove("minuteurGlisse");
          disque.removeEventListener("pointermove", bouge);
          disque.removeEventListener("pointerup", fin);
          disque.removeEventListener("pointercancel", fin);
        };
      disque.addEventListener("pointermove", bouge);
      disque.addEventListener("pointerup", fin);
      disque.addEventListener("pointercancel", fin);
    });
  },
  /* taper la durée à la place des chiffres (Entrée valide, Échap annule) ; un décompte en cours est mis en pause */
  saisir() {
    const chiffres = this.q("#minuteurDureeZone");
    if (!chiffres || this.saisie) return;
    if (this.fin) {
      this.reste = Math.max(0, this.fin - Date.now());
      this.arreter();
    }
    this.saisie = true;
    const i = this.racine().createElement("input");
    Object.assign(i, {
      className: "minuteurChampDuree champBrut",
      value: minChiffres(this.total),
      title: "Minutes, ou minutes:secondes (7, 7:30, 90 s, 1 h 15)",
    });
    i.setAttribute("aria-label", "Durée du minuteur");
    i.setAttribute("inputmode", "text");
    i.setAttribute("autocomplete", "off");
    chiffres.textContent = "";
    chiffres.append(i);
    i.focus();
    i.select();
    this.rendre();
    /** Valide ou annule la durée tapée (« valide » : faux pour annuler). */
    const finir = valide => {
      if (!this.saisie) return;
      this.saisie = false;
      const texte = i.value,
        millisecondes = valide ? minLire(texte) : null;
      i.remove();
      if (millisecondes) this.regler(millisecondes);
      else {
        if (valide && texte.trim() && texte.trim() !== minChiffres(this.total))
          toast("Durée non comprise : écrivez par exemple 7, 7:30, 90 s ou 1 h 15.", "warn");
        this.rendre();
      }
    };
    i.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        finir(true);
      } else if (evenement.key === "Escape") {
        evenement.preventDefault();
        finir(false);
      }
    });
    i.addEventListener("blur", () => finir(true));
  },
  /* déplier les réglages (tutoriels, visite guidée) */
  fermerReglages() {
    if (this.tiroir) this.tiroir.fermer();
    else this.q(".tiroirReg")?.classList.remove("ouvert");
  },
  /** Ouvre le tiroir des réglages (tutoriels, visite guidée). */
  deplier() {
    if (this.tiroir) this.tiroir.ouvrir();
    else this.q(".tiroirReg")?.classList.add("ouvert");
    this.rendre();
  },
  /* « jusqu'à la fin de l'activité » (bouton de « En ce moment », Accueil) : réglé sur le temps qui reste, lancé aussitôt ;
     fenetre = false (widget Minuteur de l'Accueil) : sans ouvrir la fenêtre du minuteur */
  jusquaFin(fenetre = true) {
    const activite = activiteEnCours();
    if (!activite) return toast("Aucune activité en cours dans l'emploi du temps.", "warn");
    if (fenetre) this.ouvrir();
    this.manuel = false;
    this.libellesAuto();
    this.regler(Math.max(60000, Math.round(activite.reste * 60000)));
    this.marcheArret();
  },
  /** Remplit les libellés de l'activité en cours et de la suivante d'après l'emploi du temps. */
  libellesAuto() {
    if (this.manuel || this.fin) return;
    const activite = activiteEnCours();
    this.act = activite ? activite.s.titre : "";
    this.ens = activite?.n ? "Ensuite : " + activite.n.titre : "";
  },
  /** Règle la durée (en millisecondes, entre 30 s et 2 h) et remet le temps qui reste à cette durée. */
  regler(millisecondes) {
    this.arreter();
    this.total = this.reste = Math.max(MIN_MINUTEUR, Math.min(millisecondes, MAX_MINUTEUR));
    this.alerteFaite = this.reste <= 60000;
    this.q("#mnDisc")?.classList.remove("fini", "alerte");
    this.rendre();
  },
  /* ajuster de ms (négatif : retirer). À l'arrêt, la durée ne descend pas sous 30 s ; en marche, il reste au moins 30 s (ou ce qui restait) */
  ajouter(millisecondes) {
    if (this.fin) {
      const restant = this.fin - Date.now();
      this.fin =
        Date.now() + Math.min(MAX_MINUTEUR, Math.max(Math.min(restant, MIN_MINUTEUR), restant + millisecondes));
      this.total = Math.max(this.total + millisecondes, this.fin - Date.now());
    } else {
      this.total = this.reste = Math.max(MIN_MINUTEUR, Math.min(MAX_MINUTEUR, this.reste + millisecondes));
    }
    this.alerteFaite = (this.fin ? this.fin - Date.now() : this.reste) <= 60000;
    this.rendre();
  },
  /** Démarre le décompte, ou le met en pause. */
  marcheArret() {
    if (this.fin) {
      this.reste = this.fin - Date.now();
      this.arreter();
    } else {
      if (this.reste <= 0) this.reste = this.total;
      this.fin = Date.now() + this.reste;
      this.fermerReglages(); // en marche, seul le disque reste : les réglages se rouvrent d'un clic sur ⚙
      this.q("#mnDisc")?.classList.remove("fini");
      this.intervalle = setInterval(() => this.tic(), 200);
      son([[1, 0, 0.01, 0]]);
    }
    this.rendre();
  },
  /** Arrête le décompte (sans toucher au temps qui reste). */
  arreter() {
    clearInterval(this.intervalle);
    this.intervalle = null;
    this.fin = null;
  },
  /** Un tic du décompte (toutes les 0,2 s) : met à jour le temps, sonne l'alerte puis la fin. */
  tic() {
    this.reste = Math.max(0, this.fin - Date.now());
    if (!this.alerteFaite && this.reste <= 60000 && this.total > 90000) {
      this.alerteFaite = true;
      if (this.prefs().son) son(SON_ALERTE);
    }
    if (this.reste <= 0) {
      this.arreter();
      this.reste = 0;
      if (!this.q("#mnDisc")) this.ouvrir();
      else if (!this.pip) Panneaux.devant($("#p-minuteur"));
      const disque = this.q("#mnDisc");
      disque?.classList.remove("alerte");
      disque?.classList.add("fini");
      if (this.prefs().son) son(SON_FIN);
    }
    this.rendre();
  },
  /* graduations : cadran 60 min (chiffres de 5 en 5, dans le sens des aiguilles) ; disque plein : un trait par minute, 5 ou 10 minutes selon la durée */
  graduations(cadran, total) {
    const point = (fraction, rayon) => {
      const angle = fraction * 2 * Math.PI;
      return [(Math.sin(angle) * rayon).toFixed(1), (-Math.cos(angle) * rayon).toFixed(1)];
    };
    /** Dessine un trait de graduation, de « rayonDebut » à « rayonFin », à la fraction « fraction » du tour. */
    const trait = (fraction, rayonDebut, rayonFin, classe) => {
      const [debutX, debutY] = point(fraction, rayonDebut),
        [finX, finY] = point(fraction, rayonFin);
      return `<line x1="${debutX}" y1="${debutY}" x2="${finX}" y2="${finY}" class="${classe}"/>`;
    };
    let out = "";
    if (cadran) {
      for (let minute = 0; minute < 60; minute++)
        out += trait(minute / 60, minute % 5 ? 92 : 88, 97, minute % 5 ? "graduationPetite" : "graduationGrande");
      for (let minute = 0; minute < 60; minute += 5) {
        const [x, y] = point(minute / 60, 80);
        out += `<text x="${x}" y="${y}" class="minuteurGraduationNombre">${minute}</text>`;
      }
      return out;
    }
    const dureeMinutes = total / 60000,
      pas = pasDuDisque(dureeMinutes);
    for (let k = 0; k * pas < dureeMinutes; k++)
      out += trait((k * pas) / dureeMinutes, 89, 97, k ? "graduationPetite" : "graduationGrande");
    return out;
  },
  /* la part colorée : sur le cadran, les minutes qui restent dans l'heure ; sur le disque, ce qui reste de la durée */
  partQuiReste(cadran) {
    if (cadran) return Math.min(this.reste, 3600000) / 3600000;
    return this.total ? this.reste / this.total : 0;
  },
  /* le disque (ou le cadran), ses graduations, les chiffres et « sur … » */
  rendreLeDisque(disque, preferences, cadran, marche) {
    disque.style.setProperty("--tcol", preferences.couleur);
    disque.style.setProperty("--p", this.partQuiReste(cadran).toFixed(4));
    const cle = `${cadran}|${this.total}`;
    if (cle !== this.cleTk) {
      this.cleTk = cle;
      this.q("#minuteurCadran").innerHTML = this.graduations(cadran, this.total);
      disque.classList.toggle("cadran", cadran);
    }
    if (!this.saisie) this.q("#minuteurDureeZone").textContent = minChiffres(this.reste);
    const sur = this.saisie ? "Entrée pour valider" : `sur ${minDuree(this.total)}`;
    const texteSur = this.q("#minuteurDepassement");
    if (texteSur.textContent !== sur) texteSur.textContent = sur;
    disque.classList.toggle("alerte", marche && this.reste <= 60000 && this.reste > 0);
    disque.classList.toggle("reglable", cadran && !marche);
    disque.classList.toggle("minuteurLong", this.saisie || this.reste >= 3600000);
  },
  /* le bouton principal : « Pause » en marche, « Reprendre » une durée entamée, sinon « Démarrer » */
  rendreLeBouton(marche) {
    const bouton = this.q("#minuteurDepart");
    let etat = this.reste > 0 && this.reste < this.total ? "Reprendre" : "Démarrer";
    if (marche) etat = "Pause";
    if (bouton.dataset.etat !== etat) {
      bouton.dataset.etat = etat;
      bouton.innerHTML = `${svg(marche ? "pauseMedia" : "lectureMedia")}<span>${etat}</span>`;
    }
  },
  /** Redessine le disque ou le cadran, les chiffres, le bouton et les réglages d'après l'état. */
  rendre() {
    /* la pastille du dock (coeur/lanceur.js) n'est mise à jour qu'au changement d'état (en marche / arrêté), pas 5 fois par seconde */
    if (this.etatDock !== !!this.fin) {
      this.etatDock = !!this.fin;
      Lanceur.pastille();
    }
    const disque = this.q("#mnDisc");
    if (!disque) return;
    const preferences = this.prefs(),
      cadran = preferences.cadran === "60",
      marche = !!this.fin;
    this.rendreLeDisque(disque, preferences, cadran, marche);
    this.rendreLeBouton(marche);
    this.q(".minuteurEnsemble").classList.toggle("marche", marche);
    const boutonReglages = this.q("#mnPlus"); // la fenêtre flottante a son propre écrou
    if (boutonReglages) {
      const ouvert = !!this.q(".tiroirReg.ouvert");
      boutonReglages.classList.toggle("on", ouvert);
      boutonReglages.setAttribute("aria-pressed", String(ouvert));
    }
    this.racine()
      .querySelectorAll(".tiroirReg [data-couleur-choix]")
      .forEach(element => element.classList.toggle("on", element.dataset.couleurChoix === preferences.couleur));
  },
};

/* l'emploi du temps ou le plan du jour a changé : les libellés de l'activité en cours suivent */
Crochets.sur("edt:change", () => Minuteur.libellesAuto());

Lanceur.declarerPastille("minuteur", () => !!Minuteur.fin); // minuteur en marche : une pastille dans le dock

export { Minuteur };
