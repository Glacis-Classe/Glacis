/* Outils : la liste OUTILS, la boîte à outils en tiroir et la fenêtre « Outils ».
   Couche : fonctions (outils/).
   Données : lit et écrit les sections « boiteOutils » (tiroir gardé ouvert) et « outilsMasques » (outils cachés) des
     préférences.
   Accroches : écoute « panneau:ouvert » et « panneau:fermeture » (le tiroir se replie) ; déclare la source « o: » du
     dock (Lanceur.declarerSource) ; tous les outils s'inscrivent dans OUTILS à leur chargement.
   Boucle admise avec outils-perso.js : la boîte à outils montre les outils de l'enseignant (OutilsPerso.liste,
     ouvrir, editer), qui la redessinent quand on en ajoute un ; les deux modules racontent la même grille. */
import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { iconeOutil, ICONES_ILLUSTREES } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Minuteur } from "./minuteur.js";
import { OutilsPerso } from "./outils-perso.js";

/** La liste des outils proposés (id, nom, icône, description, `ouvrir`) : le minuteur d'abord, puis chaque module d'outil y inscrit le sien.
 * @type {{id: string, rang: number, nom: string, icone: string, desc: string, ouvrir: Function}[]} */
const OUTILS = [
  {
    id: "minuteur",
    rang: 10,
    nom: "Minuteur",
    icone: "minuteur",
    desc: "Disque qui se vide, alerte, son",
    ouvrir: () => Minuteur.ouvrir(),
  },
];
/** Ajoute des outils à la liste, chacun à sa place (rang croissant : 10 le minuteur, 20 le chronomètre…).
 *  Pourquoi un rang : esbuild exécute les modules dans l'ordre de leurs import ; si chaque module s'ajoutait en se
 *  chargeant, l'ordre du menu dépendrait de cet ordre. Le rang le fixe.
 *  @param {...{id: string, rang: number, nom: string, icone: string, desc: string, ouvrir: Function}} outils */
function declarerOutils(...outils) {
  OUTILS.push(...outils);
  OUTILS.sort((premier, second) => premier.rang - second.rang);
}
/** LA BOÎTE À OUTILS :
   · elle s'ouvre par sa languette du bord gauche, sous l'ampoule de l'assistant ou par la touche O ; ce n'est plus
     une fonction du dock ni d'Explorer ;
   · UN TIROIR : la languette « Outils » est
     sa poignée ; un clic (ou la touche O) l'ouvre et le referme, on peut aussi la tirer vers la droite pour l'ouvrir et la
     repousser vers le bord pour le fermer ; il se replie quand on prend un outil, quand on touche ailleurs, ou par Échap ;
   · « Garder la boîte ouverte » (épingle, prefs.boiteOutils.gardee) : le tiroir reste sorti quand on y prend un outil
     ou qu'on touche ailleurs ;
   · le rouage choisit les outils affichés (les mêmes que dans Explorer : prefs.outilsMasques). */
const BoiteOutils = {
  gardee() {
    return !!Prefs.lire().boiteOutils?.gardee;
  },
  basculerGarde() {
    Prefs.ecrire({ boiteOutils: { ...(Prefs.lire().boiteOutils || {}), gardee: !this.gardee() } });
    Outils.rendre();
  },
  /* un outil vient d'être pris dans la boîte */
  pris() {
    if (!this.gardee()) Panneaux.fermer("outils");
  },
  rafraichir() {
    if ($("#p-outils")) Outils.rendre();
  },
  tiroir() {
    return $("#p-outils.tiroir");
  },
  /* la poignée suit le bord du tiroir : sortie avec lui, rentrée avec lui */
  suivre() {
    const tiroirEl = this.tiroir(),
      page = document.body;
    page.classList.toggle("boTiroir", !!tiroirEl);
    if (tiroirEl) page.style.setProperty("--boTir", tiroirEl.offsetWidth + "px");
  },
  /* tirer la poignée : le tiroir suit le doigt ; tiré d'un tiers de sa largeur, il finit de sortir (ou de rentrer) */
  tirer(evenement, poignee) {
    const departX = evenement.clientX,
      ouvert = !!this.tiroir();
    let tiroirEl = null,
      w = 0,
      x = 0,
      glisse = false;
    /** Pendant que la poignée est tirée : le tiroir suit la souris, dès que le geste dépasse 8 pixels. */
    const suivreSouris = mouvement => {
      const dx = mouvement.clientX - departX;
      if (!glisse && Math.abs(dx) < 8) return;
      if (!glisse) {
        glisse = true;
        if (!ouvert) Outils.ouvrir();
        tiroirEl = this.tiroir();
        if (!tiroirEl) return fin();
        w = tiroirEl.offsetWidth;
        tiroirEl.getAnimations().forEach(animation => animation.cancel());
        document.body.classList.add("boTire");
      }
      x = Math.max(0, Math.min(w, (ouvert ? w : 0) + dx));
      tiroirEl.style.transform = `translateX(${x - w}px)`;
      poignee.style.translate = x + "px 0";
    };
    /** Fin du geste : le tiroir finit de sortir ou de rentrer selon la distance tirée. */
    const fin = () => {
      removeEventListener("pointermove", suivreSouris);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      if (!glisse) return;
      poignee.dataset.tire = "1";
      setTimeout(() => delete poignee.dataset.tire, 0);
      document.body.classList.remove("boTire");
      poignee.style.translate = "";
      if (!tiroirEl?.isConnected) return;
      if (ouvert ? x > (w * 2) / 3 : x > w / 3) {
        const transformation = tiroirEl.style.transform;
        tiroirEl.style.transform = "";
        if (!Mouv.reduit())
          tiroirEl.animate([{ transform: transformation }, { transform: "none" }], {
            duration: 220,
            easing: "cubic-bezier(.22,1,.36,1)",
          });
        this.suivre();
      } else Panneaux.fermer("outils");
    };
    addEventListener("pointermove", suivreSouris);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },
  /* la languette « Outils » du bord gauche, sous l'ampoule de l'assistant, sur tous les écrans, Tableaux et Rituels compris
     (20 novembre 2026) : le
     logo de la boîte et le mot « Outils » écrit de bas en haut, comme la languette « Menu » du bord droit */
  init() {
    if ($("#boPoignee")) return;
    const languette = el(
      "button",
      {
        id: "boPoignee",
        type: "button",
        "data-act": "outils",
        "aria-label": "Boîte à outils",
        title: "Boîte à outils (touche O)",
      },
      `<svg class="boLogo" viewBox="0 0 64 64" aria-hidden="true">${ICONES_ILLUSTREES.boiteOutils.dessin}</svg><span>Outils</span>`
    );
    languette.onclick = () => {
      if (!languette.dataset.tire) Outils.ouvrir();
    };
    languette.addEventListener("pointerdown", evenement => {
      if (evenement.button === 0) this.tirer(evenement, languette);
    });
    ($("#asPoignee") || document.body.lastElementChild).after(languette);
    Crochets.sur("panneau:ouvert", (panneau, id) => {
      if (id === "outils") this.suivre();
    });
    Crochets.sur("panneau:fermeture", id => {
      if (id === "outils") queueMicrotask(() => this.suivre());
    });
    addEventListener("resize", () => this.suivre());
    /* toucher ailleurs replie le tiroir (sauf s'il est gardé ouvert) */
    document.addEventListener(
      "pointerdown",
      evenement => {
        if (
          !this.tiroir() ||
          this.gardee() ||
          evenement.target.closest?.("#p-outils, #boPoignee, .dlgFond, #tourBulle")
        )
          return;
        Panneaux.fermer("outils");
      },
      true
    );
  },
};
/* l'icône d'un outil (tuile illustrée, ou dessin de secours), en HTML déjà fabriqué par le cœur */
const iconeDOutilHtml = (id, iconeSecours) => iconeOutil(id, iconeSecours);
/* la carte d'un outil de la liste */
const carteDOutilHtml = outil =>
  html`<button class="carteOutil" data-o="${outil.id}" title="${outil.desc}">${html.brut(iconeDOutilHtml(outil.id, outil.icone))}<b>${outil.nom}</b><span class="small">${outil.desc}</span></button>`;
/* la carte d'un outil fait à partir d'images, avec son crayon pour le modifier */
const carteDOutilPersoHtml = outil => {
  const description = outil.desc || (outil.faces.length > 1 ? outil.faces.length + " images" : "Image");
  return html`<div class="carteOutilEnveloppe"><button class="carteOutil" data-outil-perso="${outil.id}">${html.brut(iconeDOutilHtml("p:" + outil.id, outil.icone))}<b>${outil.nom}</b><span
    class="small">${description}</span></button><button class="boutonModifierOutil" data-outil-edition="${outil.id}" title="Modifier : nom, icône, images" aria-label="Modifier : nom, icône, \
images">${html.brut(svg("crayonEdit", "iconeSvg"))}</button></div>`;
};
/* le rappel des outils masqués, avec le lien pour les choisir */
const outilsMasquesHtml = nombre =>
  html`<p class="small outMq">${nombre} outil${nombre > 1 ? "s masqués" : " masqué"} · <button class="boutonLien" id="outVoir">choisir les outils</button></p>`;
/** La fenêtre « Outils » : la liste des outils proposés et le choix des outils affichés. */
const Outils = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Ouvre (ou ferme) le tiroir de la boîte à outils. */
  ouvrir() {
    const n = OUTILS.length + OutilsPerso.liste().length + 1;
    this.reglage = false;
    Panneaux.basculer(
      "outils",
      {
        titre: "Boîte à outils",
        icone: "boiteOutils",
        largeur: 24,
        h: Math.min(50, 7 + Math.ceil(n / 5) * 10),
        tiroir: true,
      },
      (corps, panneau) => {
        this.corps = corps;
        Panneaux.action(panneau, {
          icone: "rouage",
          nom: "Choisir les outils affichés",
          "aria-pressed": "false",
          class: "outGear",
          "data-tour": "outils.reglages",
          clic: () => {
            this.reglage = !this.reglage;
            this.rendre();
          },
        });
        Panneaux.action(panneau, {
          icone: "epingle",
          nom: "Garder le tiroir ouvert quand on y prend un outil ou qu'on touche ailleurs",
          "aria-pressed": "false",
          class: "outGarde",
          clic: () => BoiteOutils.basculerGarde(),
        });
        this.rendre();
      }
    );
  },
  /** Dessine la boîte : la grille des outils, ou la liste à cocher pour choisir les outils affichés. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const masques = this.masques(),
      perso = OutilsPerso.liste();
    // les deux boutons de l'en-tête (réglage des outils, tiroir gardé ouvert) montrent l'état actuel
    const boutonReglages = corps.closest(".panel")?.querySelector(".outGear");
    boutonReglages?.classList.toggle("on", this.reglage);
    boutonReglages?.setAttribute("aria-pressed", String(this.reglage));
    const boutonGarde = corps.closest(".panel")?.querySelector(".outGarde");
    boutonGarde?.classList.toggle("on", BoiteOutils.gardee());
    boutonGarde?.setAttribute("aria-pressed", String(BoiteOutils.gardee()));
    // mode réglage : une case à cocher par outil, les permanents puis ceux de l'enseignant ; décocher masque l'outil sans le supprimer
    if (this.reglage) {
      const ligne = (cle, icone, nom, desc) =>
        html`<label class="ligneOutil"><input type="checkbox" data-outil-masque="${cle}"${masques.includes(cle) ? "" : html` checked`}>${html.brut(iconeDOutilHtml(cle, icone))}<span
          class="outRT"><b>${nom}</b><span class="small">${desc}</span></span></label>`;
      corps.innerHTML = html`<div class="outReg"><p class="small">Cochez les outils à montrer dans la boîte à outils et dans Explorer. Un outil décoché reste disponible : il suffit de le recocher \
ici.</p>
        <h4>Outils permanents</h4><div class="outRL">${OUTILS.map(outil => ligne(outil.id, outil.icone, outil.nom, outil.desc))}</div>
        ${perso.length ? html`<h4>Vos outils (images)</h4><div class="outRL">${perso.map(outil => ligne("p:" + outil.id, outil.icone, outil.nom, outil.desc || "Image"))}</div>` : ""}
        <div class="boutonsDialogue"><button class="btn actionPrincipale" id="outRegOk">Terminé</button></div></div>`;
      corps
        .querySelectorAll("[data-outil-masque]")
        .forEach(
          caseOutil =>
            (caseOutil.onchange = () => Outils.masquerOutil(caseOutil.dataset.outilMasque, !caseOutil.checked))
        );
      $("#outRegOk", corps).onclick = () => {
        this.reglage = false;
        this.rendre();
      };
      return;
    }
    // mode normal : la grille des outils non masqués, puis « Nouvel outil »
    const vis = OUTILS.filter(outil => !masques.includes(outil.id)),
      outilsPerso = perso.filter(outil => !masques.includes("p:" + outil.id));
    corps.innerHTML = html`<div class="grilleOutils">${vis.map(carteDOutilHtml)}
      ${outilsPerso.map(carteDOutilPersoHtml)}
      <button class="carteOutil carteNouvelle" id="outNouv"><span class="dessinOutil">${html.brut(svg("ajouter", "iconeSvg"))}</span><b>Nouvel outil</b><span class="small">À partir d'une \
image</span></button></div>
      ${masques.length ? outilsMasquesHtml(masques.length) : ""}`;
    // prendre un outil referme le tiroir, sauf s'il est gardé ouvert (BoiteOutils.pris)
    corps.querySelectorAll("[data-o]").forEach(
      element =>
        (element.onclick = () => {
          BoiteOutils.pris();
          OUTILS.find(outil => outil.id === element.dataset.o).ouvrir();
        })
    );
    corps.querySelectorAll("[data-outil-perso]").forEach(
      element =>
        (element.onclick = () => {
          BoiteOutils.pris();
          OutilsPerso.ouvrir(element.dataset.outilPerso);
        })
    );
    // modifier un outil de l'enseignant : la boîte se ferme pour laisser place au formulaire
    corps.querySelectorAll("[data-outil-edition]").forEach(
      element =>
        (element.onclick = () => {
          Panneaux.fermer("outils");
          OutilsPerso.editer(element.dataset.outilEdition);
        })
    );
    $("#outNouv", corps).onclick = () => {
      Panneaux.fermer("outils");
      OutilsPerso.editer(null);
    };
    $("#outVoir", corps)?.addEventListener("click", () => {
      this.reglage = true;
      this.rendre();
    });
  },
  /* ----- les outils montrés ou masqués (réglage de la boîte) ----- */
  reglage: false,
  masques() {
    return Prefs.lire().outilsMasques || [];
  },
  /** Masque ou remontre un outil (boîte à outils et Explorer) : seul point d'écriture de la section « outilsMasques ».
   *  @param {string} id l'outil (« minuteur », « p:… » pour un outil-image) @param {boolean} oui vrai : masquer */
  masquerOutil(id, oui) {
    const ensemble = new Set(this.masques());
    oui ? ensemble.add(id) : ensemble.delete(id);
    Prefs.ecrire({ outilsMasques: [...ensemble] });
  },
};

/* les outils dans le dock (coeur/lanceur.js) : clés « o:… » */
Lanceur.declarerSource("o:", {
  /** L'élément d'un outil dans le dock. */
  element(id, cle) {
    const outil = OUTILS.find(entree => entree.id === id);
    return outil
      ? { cle, act: id, nom: outil.nom, tuile: iconeOutil(outil.id, outil.icone), ouvrir: () => outil.ouvrir() }
      : null;
  },
  clePanneau: id => (OUTILS.some(outil => outil.id === id) ? "o:" + id : null),
});

export { OUTILS, declarerOutils, BoiteOutils, Outils };
