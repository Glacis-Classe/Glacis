/* =====================================================================
   ONGLETS de Tableaux et de Rituels : ils vont dans la BARRE DE MENUS, en haut de l'écran
   (coeur/acces-rapides.js, 11 novembre 2026) ; les réglages de l'onglet restent dans l'écran, sur une ligne fine.
   On réorganise la barre déjà dessinée : les boutons gardent leurs actions.
   =====================================================================
   Couche : socle (coeur/). Emploie la barre de menus et les vues ; employé par les Tableaux, les Rituels, Préparer et Résultats.
   Données : aucune.
   Accroches : écoute « tableau:rendu » et « rituels:rendu ».
   Pourquoi ainsi : ongletsDeuxRangs habille chaque onglet (habillerOnglet) et pose le cadre repliable des Rituels
     (cadreReglagesRituels). */
import { AccesRapides } from "./acces-rapides.js";
import { Mouv } from "./animations.js";
import { Crochets } from "./crochets.js";
import { ICONES, svg } from "./icones.js";
import { $, el } from "./page.js";
import { reglagesDeVue } from "./vues.js";

/** symbole de chaque onglet (famille d'icônes du 4 novembre 2026 ; les identifiants ne changent pas) */
const ONG_IC = {
  geometrie: "geometrie",
  blanc: "ardoise",
  lignes: "lignages",
  maths: "grille",
  ops: "operations",
  lecture: "livre",
  date: "calendrier",
  calcul: "calculMental",
  fluence: "chrono",
  flash: "flashMaths",
  nombre: "explorerNombre",
  fleur: "fleur",
  mot: "motPhrase",
  pb: "puzzle",
  presents: "eleves",
};
/* nom court d'un onglet. Tableaux : toujours ;
   Rituels : seulement quand la barre manque de place (palier .barreResserree). Le nom entier reste dans l'infobulle. */
const ONG_COURT = {
  blanc: "Blanc",
  lignes: "Lignages",
  nombre: "Explorer",
  mot: "Mot et phrase",
  calcul: "Calcul",
  flash: "Flash",
  lecture: "Lecture",
};
/* Un onglet d'une rangée de Tableaux ou de Rituels : bouton de la barre de menus, pictogramme et nom (nom court à la place
   du long quand la barre manque de place ; les Tableaux n'ont que le nom court). Sorti de ongletsDeuxRangs. */
function habillerOnglet(bouton, idVue) {
  const k = bouton.dataset.tt || bouton.dataset.o;
  bouton.className = "ppOut" + (bouton.classList.contains("on") ? " on" : "");
  if (ICONES[ONG_IC[k]]) {
    const nom = bouton.textContent.trim(),
      tab = idVue === "vueDesTableaux",
      titreCourt = ONG_COURT[k],
      court = titreCourt && titreCourt !== nom ? titreCourt : "";
    // les Tableaux : le nom court seul ; ailleurs le nom long, et le court à sa place quand la barre manque de place
    let noms = `<span>${bouton.innerHTML}</span>`;
    if (court && tab) noms = `<span>${court}</span>`;
    else if (court)
      noms = `<span class="ongLong">${bouton.innerHTML}</span><span class="ongCourt" aria-hidden="true">${court}</span>`;
    bouton.innerHTML = svg(ONG_IC[k]) + noms;
    bouton.setAttribute("aria-label", nom);
    if (!bouton.title) bouton.title = nom;
    bouton.querySelector("svg")?.setAttribute("aria-hidden", "true");
  }
}
/* Rituels : la ligne d'options (#ritReglages) dans un cadre repliable, avec son bouton et son animation (le choix
   « replié » est gardé par les rituels : reglagesDeVue("rit")). Sorti de ongletsDeuxRangs. */
function cadreReglagesRituels(bar) {
  bar.id = "ritReglages";
  const cadre = el("div", { class: "ritRegCadre" });
  bar.before(cadre);
  const corps = el("div", { class: "ritRegCorps" });
  cadre.append(corps);
  corps.append(bar);
  const bouton = el(
    "button",
    { class: "ritReplier", type: "button", "aria-controls": "ritReglages" },
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 14 5-5 5 5"/></svg>'
  );
  let animation = null;
  /** Replie ou déplie les onglets (avec ou sans animation). */
  const appliquer = (animer = false) => {
    const replies = reglagesDeVue("rit").replies();
    const depart = corps.hidden ? 0 : corps.getBoundingClientRect().height;
    const opacite = corps.hidden ? 0 : +getComputedStyle(corps).opacity;
    animation?.cancel();
    animation = null;
    corps.hidden = false;
    corps.style.cssText = "";
    bar.inert = replies;
    cadre.classList.toggle("replie", replies);
    bouton.setAttribute("aria-expanded", String(!replies));
    const titre = (replies ? "Afficher" : "Replier") + " les réglages · " + reglagesDeVue("rit").niveau();
    bouton.title = titre;
    bouton.setAttribute("aria-label", titre);
    if (!animer || Mouv.reduit()) {
      corps.hidden = replies;
      return;
    }
    const cible = replies ? 0 : bar.getBoundingClientRect().height;
    corps.style.overflow = "hidden";
    const mouvement = corps.animate(
      [
        { height: depart + "px", opacity: opacite },
        { height: cible + "px", opacity: replies ? 0 : 1 },
      ],
      { duration: 420, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }
    );
    animation = mouvement;
    mouvement.finished
      .then(() => {
        if (animation !== mouvement) return;
        corps.hidden = replies;
        mouvement.cancel();
        animation = null;
        corps.style.cssText = "";
      })
      .catch(() => {});
  };
  bouton.onclick = () => {
    reglagesDeVue("rit").basculer();
    appliquer(true);
  };
  bouton.addEventListener("keydown", e => e.stopPropagation());
  cadre.append(bouton);
  appliquer();
}
/** Range les onglets d'un écran (Tableaux, Rituels) dans la barre de menus et leurs options dans une ligne fine dessous.
 *  @param {HTMLElement} nomVue la vue (#vueDesTableaux, #vueRituels) */
function ongletsDeuxRangs(nomVue) {
  const bar = nomVue?.querySelector(":scope > .tbBar");
  if (!bar || bar.classList.contains("tbBar2")) return;
  const tabs = $(".tbTabs", bar);
  if (!tabs) return;
  const rang = el("div", {
      class: "ppBar tbRang",
      "data-tour": nomVue.id === "vueRituels" ? "rituels.onglets" : "tableau.onglets",
    }),
    nav = el("nav", { class: "ppOuts tbTabs" });
  [...tabs.querySelectorAll("button[data-tt],button[data-o]")].forEach(bouton => {
    habillerOnglet(bouton, nomVue.id);
    nav.append(bouton);
  });
  rang.append(nav);
  /* l'engrenage (onglets affichés) : une simple icône (Tableaux : au bout de la ligne d'options ; Rituels : après le menu « Séances ») */
  const roue = tabs.querySelector(".tbGear");
  if (roue) {
    roue.className = "ppGear";
    roue.title = "Choisir les onglets affichés";
    roue.innerHTML = svg("rouage");
    rang.append(roue);
  }
  /* le « ? » des Tableaux (bulles d'aide, tableaux/aide.js) : à côté de l'écrou */
  const h = tabs.querySelector(".tbAide");
  if (h) {
    h.className = "ppGear";
    h.innerHTML = svg("aide");
    rang.append(h);
  }
  /* ce qui restait avec les onglets (niveau, paliers…) passe dans la ligne d'options de l'écran */
  bar.prepend(...[...tabs.children]);
  tabs.remove();
  bar.classList.add("tbBar2");
  AccesRapides.poser(rang, nomVue.id);
  if (nomVue.id === "vueRituels") cadreReglagesRituels(bar);
  if (!bar.children.length) bar.classList.add("vide");
}
/** Préparer et Résultats (lot C de l'audit, 12 novembre 2026) : leurs onglets vont eux aussi dans la barre de menus.
   nav : la rangée d'onglets déjà branchée (les boutons gardent leurs actions) ; suite : ce qui la suit dans la barre
   (rouage, bouton de menu) ; courts : noms courts utilisés quand la barre manque de place (palier .barreResserree). */
function ongletsDansLaBarre(idVue, nav, { suite = [], courts = {}, cle = "pt" } = {}) {
  const rang = el("div", { class: "ppBar tbRang" });
  nav.classList.add("tbTabs");
  nav.querySelectorAll(".ppOut").forEach(bouton => {
    const libelle = bouton.querySelector("span"),
      nom = libelle?.textContent.trim() || "",
      court = courts[bouton.dataset[cle]];
    bouton.setAttribute("aria-label", nom);
    if (!bouton.title) bouton.title = nom;
    bouton.querySelector("svg")?.setAttribute("aria-hidden", "true");
    if (libelle && court && court !== nom) {
      libelle.className = "ongLong";
      libelle.after(el("span", { class: "ongCourt", "aria-hidden": "true" }, court));
    }
  });
  rang.append(nav);
  if (suite.length) {
    const barre = el("div", { class: "rsBarre" });
    barre.append(...suite);
    rang.append(barre);
  }
  AccesRapides.poser(rang, idVue);
  return rang;
}
/* les onglets mesurent la place une fois le tableau posé (barre des pages enregistrées comprise) : après les autres abonnés */
Crochets.sur("tableau:rendu", () => ongletsDeuxRangs($("#vueDesTableaux")), { ordre: 1 });
Crochets.sur("rituels:rendu", () => ongletsDeuxRangs($("#vueRituels")));

export { ONG_IC, ongletsDeuxRangs, ongletsDansLaBarre };
