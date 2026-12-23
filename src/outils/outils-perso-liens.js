/* Outils personnels, liens : une ligne de la liste des sites des Réglages (icône, nom, façon d'ouvrir, micro,
   presse-papiers, épingle, suppression) et les gestes de cette liste.
   Couche : fonctions (outils/). Emploie coeur/dialogues.js, coeur/liens-barre.js et coeur/page.js ; employé par
     outils/outils-perso.js.
   Données : ne lit ni n'écrit rien lui-même : la liste des sites est donnée (liens) et rendue enregistrée par la
     fonction « modifierLesSites » que lui passe sectionLiens.
   Accroches : aucune.
   Pourquoi ainsi : sorti de outils-perso.js pour le tenir sous 400 lignes ; sectionLiens, offerte aux Réglages, reste
     dans outils-perso.js. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { choisirIconeLien, iconeLien, modeLien, OUVERTURES_LIEN, Sites } from "../coeur/liens-barre.js";
import { el, elementExige, esc, html } from "../coeur/page.js";

/** Un site enregistré. @typedef {import("../coeur/liens-barre.js").LienDeSite} LienDeSite */
/** Enregistre la liste des sites que « modification » rend à partir de celle d'aujourd'hui, puis redessine.
 *  @typedef {(modification: (liste: LienDeSite[]) => LienDeSite[]) => void} ModifierLesSites */

/** le bouton « micro et caméra » d'un site : allumé quand la permission est donnée
 *  @param {LienDeSite} lien @param {number} rang */
function boutonMicro(lien, rang) {
  const permis = Sites.micro(lien);
  const titre = `${permis ? "Interdire" : "Autoriser"} le micro et la caméra pour ce site`;
  return html`<button class="btn mini epingle${permis ? " on" : ""}" data-micro="${rang}" title="${titre}" aria-pressed="${permis}">${svg("audio")}</button>`;
}
/** le bouton « presse-papiers » d'un site : allumé quand la lecture est permise
 *  @param {LienDeSite} lien @param {number} rang */
function boutonPapier(lien, rang) {
  const permis = Sites.papier(lien);
  const titre = `${permis ? "Interdire" : "Autoriser"} la lecture du presse-papiers par ce site (bouton « Coller » du site ; Ctrl+V colle toujours)`;
  return html`<button class="btn mini epingle${permis ? " on" : ""}" data-papier="${rang}" title="${titre}" aria-pressed="${permis}">${svg("dupliquer")}</button>`;
}
/** le bouton « épingle » d'un site : allumé quand le site est dans le menu « Sites » de la barre du haut
 *  @param {LienDeSite} lien @param {number} rang */
function boutonEpingle(lien, rang) {
  const titre = `${lien.barre ? "Retirer du" : "Ajouter au"} menu « Sites » de la barre du haut`;
  return html`<button class="btn mini epingle${lien.barre ? " on" : ""}" data-pin="${rang}" title="${titre}">${svg("epingle")}</button>`;
}
/** une ligne de la liste : icône, nom, façon d'ouvrir, micro, presse-papiers, épingle, suppression
 *  @param {LienDeSite} lien
 *  @param {number} i */
function ligneLien(lien, i) {
  const ouverture = OUVERTURES_LIEN[modeLien(lien)];
  return el(
    "div",
    { class: "appli" },
    html`${[
      html`<button class="boutonChoixIcone" data-ico="${i}" title="Changer l'icône">${iconeLien(lien)}</button>`,
      html`<span style="flex:1">${lien.nom}</span>`,
      html`<button class="btn mini" data-mode="${i}" title="S'ouvre : ${ouverture.aide} (cliquer pour changer)">${ouverture.court}</button>`,
      boutonMicro(lien, i),
      boutonPapier(lien, i),
      boutonEpingle(lien, i),
      html`<button class="btn mini" data-del="${i}" title="Supprimer">${svg("fermer")}</button>`,
    ]}`
  );
}
/** le formulaire d'ajout d'un site : nom et adresse (https:// ajouté au besoin), puis ajout à la liste
 *  @param {HTMLElement} zone
 *  @param {ModifierLesSites} modifierLesSites */
function brancherAjout(zone, modifierLesSites) {
  elementExige("#lienAjouter", zone).onclick = () => {
    let adresse = /** @type {string} */ (elementExige("#lienAdresse", zone).value).trim(),
      n = /** @type {string} */ (elementExige("#lienNom", zone).value).trim();
    if (!adresse) return;
    if (!/^https?:\/\//i.test(adresse)) adresse = "https://" + adresse;
    modifierLesSites(listeActuelle => [
      ...listeActuelle,
      {
        nom: n || adresse.replace(/^https?:\/\//, "").split("/")[0],
        url: adresse,
        barre: true,
        micro: false,
        ouverture: "navigateur",
      },
    ]);
  };
}
/** les gestes de la liste
 *  @param {HTMLElement} zone
 *  @param {LienDeSite[]} liens
 *  @param {ModifierLesSites} modifierLesSites */
function brancherLiens(zone, liens, modifierLesSites) {
  /** Applique « retouche » au seul site de ce rang. @param {number} rang @param {(site: LienDeSite) => LienDeSite} retouche */
  const retoucher = (rang, retouche) =>
    modifierLesSites(listeActuelle => listeActuelle.map((site, autre) => (autre === rang ? retouche(site) : site)));
  /* ici → fenêtre → navigateur → ici */
  zone.querySelectorAll("[data-mode]").forEach(
    bouton =>
      (bouton.onclick = () =>
        retoucher(+(/** @type {string} */ (bouton.dataset.mode)), site => {
          const { fenetre: _ancien, ...reste } = site,
            suivante = /** @type {Record<string, string>} */ ({
              ici: "fenetre",
              fenetre: "navigateur",
              navigateur: "ici",
            });
          return { ...reste, ouverture: suivante[modeLien(site)] };
        }))
  );
  zone.querySelectorAll("[data-ico]").forEach(
    bouton =>
      (bouton.onclick = async () => {
        const rang = +(/** @type {string} */ (bouton.dataset.ico));
        const iconeChoisie = await choisirIconeLien(liens[rang]);
        if (iconeChoisie) retoucher(rang, site => ({ ...site, ...iconeChoisie }));
      })
  );
  zone
    .querySelectorAll("[data-micro]")
    .forEach(
      bouton =>
        (bouton.onclick = () =>
          retoucher(+(/** @type {string} */ (bouton.dataset.micro)), site => ({ ...site, micro: !Sites.micro(site) })))
    );
  zone.querySelectorAll("[data-papier]").forEach(
    bouton =>
      (bouton.onclick = () =>
        retoucher(+(/** @type {string} */ (bouton.dataset.papier)), site => ({
          ...site,
          papier: !Sites.papier(site),
        })))
  );
  zone
    .querySelectorAll("[data-pin]")
    .forEach(
      bouton =>
        (bouton.onclick = () =>
          retoucher(+(/** @type {string} */ (bouton.dataset.pin)), site => ({ ...site, barre: !site.barre })))
    );
  zone.querySelectorAll("[data-del]").forEach(
    element =>
      (element.onclick = async () => {
        const rang = +(/** @type {string} */ (element.dataset.del));
        if (await Dialogue.confirmer(`Supprimer le site « ${esc(liens[rang].nom)} » ?`, { ok: "Supprimer" }))
          modifierLesSites(listeActuelle => listeActuelle.filter((_, indice) => indice !== rang));
      })
  );
  brancherAjout(zone, modifierLesSites);
}

export { ligneLien, brancherLiens };
