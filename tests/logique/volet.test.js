// couvre: coeur/volet.js, coeur/vues.js
/* Le volet à côté de l'écran de travail : ce qui se voit selon ce qu'on a demandé, l'écran affiché et la largeur de la page ;
   passer par un écran qui ne l'accueille pas le retire, revenir le remet. */
import fs from "node:fs";
import { fabriquerElement } from "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { afficherVue, declarerVue, vue, vuesAvecVolet } from "../../src/coeur/vues.js";
import { tailleMontree, Volet } from "../../src/coeur/volet.js";

/* les écrans et le volet du squelette de la page, en éléments inertes : changer d'écran les montre et les cache */
const squelette = fs.readFileSync(new URL("../../src/index.html", import.meta.url), "utf8"),
  elements = new Map();
/** Rend un élément du squelette d'après « #identifiant », ou null. */
document.querySelector = selecteur => {
  const id = /^#([\w-]+)$/.exec(selecteur)?.[1];
  if (!id || !squelette.includes(` id="${id}"`)) return null;
  if (!elements.has(id)) elements.set(id, Object.assign(fabriquerElement("div"), { replaceChildren() {} }));
  return elements.get(id);
};
/** Une page large ou étroite, en rem (1 rem = 16 px ici). @param {number} rem */
function pageDe(rem) {
  globalThis.innerWidth = rem * 16;
  globalThis.getComputedStyle = () => ({ fontSize: "16px" });
}
let largeursAnnoncees = 0;
const annonces = [];
globalThis.dispatchEvent = () => ((largeursAnnoncees += 1), true);
Crochets.sur("volet:ouvert", contenu => annonces.push("ouvert " + contenu));
Crochets.sur("volet:ferme", () => annonces.push("ferme"));
pageDe(96);
declarerVue("rit", { accueilleLeVolet: 2 });
declarerVue("tab", { accueilleLeVolet: 1 });
declarerVue("prep", {});
let cote = "droite";
Volet.declarer("consignes", {
  nom: "Consignes",
  cote: () => cote,
  dessiner: () => undefined,
  dessinerLaLanguette: () => undefined,
});

bloc("ce qui se voit : la taille demandée, sauf ailleurs ou sur une page trop étroite", () => {
  egal(tailleMontree({ taille: "ouvert", accueilli: true, largeur: 96 }), "ouvert", "sur un écran de travail");
  egal(tailleMontree({ taille: "languette", accueilli: true, largeur: 96 }), "languette", "en languette");
  egal(tailleMontree({ taille: "ouvert", accueilli: false, largeur: 96 }), "ferme", "sur l'Accueil");
  egal(tailleMontree({ taille: "ouvert", accueilli: true, largeur: 72 }), "ferme", "vidéoprojecteur 4:3, 1024 × 768");
  egal(tailleMontree({ taille: "languette", accueilli: true, largeur: 72 }), "ferme", "pas de languette non plus");
});

bloc("ouvert depuis l'Accueil : on arrive sur l'écran préféré, puis sur le dernier où l'on était", () => {
  egal(vuesAvecVolet().join(" "), "tab rit", "l'écran préféré d'abord");
  vrai(Volet.ouvrir("consignes"), "le volet s'ouvre");
  egal(vue, "tab", "sur les Tableaux");
  vrai(document.body.classList.contains("voletADroite"), "à droite");
  Volet.fermer();
  afficherVue("rit");
  afficherVue("journee");
  cote = "gauche";
  Volet.ouvrir("consignes");
  egal(vue, "rit", "de retour sur les Rituels");
  vrai(document.body.classList.contains("voletAGauche"), "à gauche");
  vrai(!document.body.classList.contains("voletADroite"), "et plus à droite");
});

bloc("changer d'écran le retire, revenir le remet ; les annonces suivent ce qui se voit", () => {
  annonces.length = 0;
  afficherVue("prep");
  egal(Volet.montree, "ferme", "Préparer ne l'accueille pas");
  egal(Volet.taille, "ouvert", "mais il reste demandé");
  vrai(!document.body.classList.contains("voletAGauche"), "la marge est rendue");
  afficherVue("tab");
  egal(Volet.montree, "ouvert", "il revient sur les Tableaux");
  egal(annonces.join(", "), "ferme, ouvert consignes", "une annonce par changement");
});

bloc("languette et fermeture : l'écran n'est prévenu que si sa largeur change", () => {
  largeursAnnoncees = 0;
  Volet.masquer();
  egal(Volet.montree, "languette", "masquer : en languette");
  egal(largeursAnnoncees, 1, "l'écran reprend toute la page");
  Volet.fermer();
  Volet.proposer("consignes");
  egal(Volet.montree, "languette", "proposé : en languette, sans s'ouvrir");
  egal(largeursAnnoncees, 1, "la languette ne prend pas de place");
  Volet.ouvrir("consignes");
  Volet.proposer("consignes");
  egal(Volet.montree, "ouvert", "une proposition ne touche pas un volet ouvert");
  cote = "droite";
  Volet.suivre();
  egal(largeursAnnoncees, 3, "de l'autre côté, l'écran a glissé");
});

bloc("une languette qui s'est proposée le reste tant qu'on n'y touche pas, et après une visite guidée", () => {
  Volet.fermer();
  Volet.proposer("consignes");
  vrai(Volet.proposee, "proposée d'elle-même");
  const avant = { contenu: Volet.contenu, taille: Volet.taille, proposee: Volet.proposee };
  Volet.ouvrir("consignes");
  vrai(!Volet.proposee, "ouverte à la main");
  Volet.masquer();
  vrai(!Volet.proposee, "masquée à la main : elle reste");
  Volet.retablir(avant);
  egal([Volet.taille, Volet.proposee], ["languette", true], "la visite finie, comme avant");
  Volet.fermer();
  vrai(!Volet.proposee, "fermée");
});

bloc("page trop étroite, ou écran qu'on ne veut pas quitter : le volet ne s'ouvre pas", () => {
  Volet.fermer();
  pageDe(72);
  vrai(!Volet.ouvrir("consignes"), "refusé en 4:3");
  egal(Volet.taille, "ferme", "rien n'est demandé");
  pageDe(96);
  afficherVue("prep");
  let retenu = true;
  Crochets.sur("vue:quitter", () => !retenu);
  vrai(!Volet.ouvrir("consignes"), "refusé : semaine type non enregistrée");
  egal(vue + " " + Volet.taille, "prep ferme", "rien n'a bougé");
  retenu = false;
});
