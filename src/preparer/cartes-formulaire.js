/* PRÉPARER › CARTES : LE FORMULAIRE DE RÉGLAGES
   Le formulaire en quatre étapes : le fond de carte, ce qu'on voit (les couches et leurs noms), l'exercice (légendée,
   muette ou à étiquettes), la feuille (format, couleur, titre, prénom) ; et les écouteurs qui enregistrent chaque réglage.
   Couche : fonctions (preparer/) ; emploie la fiche A4 (documents/fiche-a4.js) et le socle ; reçoit la carte (Cartes) en
     argument : il n'importe pas cartes.js (qui l'emploie).
   Données : écrit les réglages par Cartes.regler (préférences, section « prep », clé « cartes »).
   Accroches : aucune.
   Pourquoi ainsi : sorti de cartes.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md § 2) ; les
     fonctions reçoivent la carte au lieu de « this » pour rester des fonctions libres, typées sans objet-partie. */
import { $, elementExige, html } from "../coeur/page.js";
import { A4 } from "../documents/fiche-a4.js";
import { CA_CONT_BOITE } from "./cartes-geographie.js";

/** @typedef {import("./cartes.js").ReglagesDeCarte} ReglagesDeCarte */
/** @typedef {import("./cartes.js").CouchesChoisies} CouchesChoisies */
/** @typedef {import("./cartes.js").MembresDeCartes} MembresDeCartes */
/** @typedef {import("./cartes.js").DonneesGeo} DonneesGeo */

/** Les fonds de carte proposés : identifiant → titre. @type {Object<string, string>} */
const CA_FONDS = {
  "france-regions": "France : les régions",
  "france-dep": "France : les départements",
  europe: "L'Europe",
  monde: "Le monde : les continents",
  continent: "Un continent",
};

/** Une case de couche, avec (si cleNom) sa case « nommer ».
 *  @param {CouchesChoisies} couches @param {string} cle @param {string} nom @param {string} [cleNom] @returns {string} */
function caseDeCoucheHtml(couches, cle, nom, cleNom) {
  let nommer = "";
  if (cleNom) {
    const etat = html`${couches[cleNom] ? html` checked` : ""}${couches[cle] ? "" : html` disabled`}`;
    nommer = html`<label class="caseACocher small"><input type="checkbox" data-couche="${cleNom}"${etat}> nommer</label>`;
  }
  return html`<div class="carteCouche"><label class="caseACocher"><input type="checkbox" data-couche="${cle}"${couches[cle] ? html` checked` : ""}> ${nom}</label>${nommer}</div>`;
}

/** Le nom de la couche des zones selon le fond de carte. @param {string} fond @param {boolean} france @returns {string} */
function nomDesZones(fond, france) {
  if (fond === "monde") return "Continents en couleur";
  if (!france) return "Pays en couleur";
  return fond === "france-dep" ? "Départements en couleur" : "Régions en couleur";
}

/** La couche des villes (France) : la case, le niveau des villes et la case « nommer ». @param {CouchesChoisies} couches
 *  @returns {string} */
function coucheDesVillesHtml(couches) {
  const inactif = couches.villes ? "" : html` disabled`;
  return html`<div class="carteCouche"><label class="caseACocher"><input type="checkbox" data-couche="villes"${couches.villes ? html` checked` : ""}> Villes</label><select id="carteNiveauVilles" \
aria-label="Niveau des villes"${inactif}><option value="1"${couches.villesNiv == 1 ? html` selected` : ""}>Chefs-lieux de région</option>\
<option value="2"${couches.villesNiv == 2 ? html` selected` : ""}>Grandes villes</option></select><label class="caseACocher small"><input type="checkbox" \
data-couche="nomsVilles"${couches.nomsVilles ? html` checked` : ""}${inactif}> nommer</label></div>`;
}

/** La case « Zones numérotées » (cartes muettes et à étiquettes). @param {ReglagesDeCarte} modele @returns {string} */
function caseDesNumerosHtml(modele) {
  return html`<div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="carteNumeros"${modele.numeros ? html` checked` : ""}> Zones numérotées</label></div>`;
}

/** La valeur d'un bouton de réglage : « true » et « false » deviennent des booléens.
 *  @param {string|undefined} valeur @returns {string|boolean|undefined} */
function valeurDuReglage(valeur) {
  if (valeur === "true") return true;
  if (valeur === "false") return false;
  return valeur;
}

/** le formulaire : le fond de carte, les couches, la page
 *  @param {ReglagesDeCarte} modele @param {CouchesChoisies} k @param {boolean} france @param {DonneesGeo} base
 *  @returns {string} */
function formulaireDeCarteHtml(modele, k, france, base) {
  const couche = /** @param {string} cle @param {string} nom @param {string} [cleNom] @param {boolean} [dispo] */ (
    cle,
    nom,
    cleNom,
    dispo = true
  ) => dispo && caseDeCoucheHtml(k, cle, nom, cleNom);
  // le formulaire en quatre étapes : fond de carte, ce qu'on voit, l'exercice, la feuille
  const fonds = Object.entries(CA_FONDS).map(
    ([valeur, texte]) =>
      html`<button class="btn${modele.fond === valeur ? " on" : ""}" data-cle-reglage="fond" data-valeur-reglage="${valeur}">${texte}</button>`
  );
  const continents = Object.entries(base.continents)
    .filter(([continent]) => CA_CONT_BOITE[continent])
    .map(
      ([continent, valeur]) =>
        html`<option value="${continent}"${modele.continent === continent ? html` selected` : ""}>${valeur}</option>`
    );
  const nomsDepHtml = A4.seg("nomsDep", modele.nomsDep, [
    ["codes", "Numéros (57…)"],
    ["noms", "Noms"],
  ]);
  const modeHtml = A4.seg("mode", modele.mode, [
    ["legendee", "Légendée"],
    ["muette", "Muette"],
    ["etiquettes", "À étiquettes"],
  ]);
  const feuilleHtml =
    A4.seg("taille", modele.taille, [
      ["A4", "A4"],
      ["A3", "A3"],
    ]) +
    A4.seg("orient", modele.orient, [
      ["portrait", "Portrait"],
      ["paysage", "Paysage"],
    ]);
  const couleurHtml = A4.seg("couleur", modele.couleur, [
    [true, "Couleur"],
    [false, "Noir et blanc (trames)"],
  ]);
  const reperes = (modele.reperes || []).length;
  return html`<h3>1. Le fond de carte</h3>
    <div class="cartesFonds">${fonds}</div>
    ${modele.fond === "continent" && html`<div class="editeurLigne"><span>Continent</span><select aria-label="Continent" id="carteChoixContinent">${continents}</select></div>`}
    ${modele.fond === "france-dep" && html`<div class="editeurLigne"><span>Départements</span>${html.brut(nomsDepHtml)}</div>`}
    <h3>2. Ce qu'on voit</h3>
    ${couche("zones", nomDesZones(modele.fond, france), "nomsZones")}
    ${couche("relief", "Relief (massifs)", "nomsRelief", france)}${couche("fleuves", "Fleuves", "nomsFleuves", france)}
    ${france && coucheDesVillesHtml(k)}
    ${couche("capitales", "Capitales", "nomsCapitales", !france && modele.fond !== "monde")}${couche("mers", "Mers et océans", "nomsMers")}${couche("drom", "Outre-mer en cartouches", "", france)}
    <div class="editeurLigne"><span>Repères</span><span class="small">${reperes} / \
12</span>${reperes > 0 && html`<button class="btn mini" id="carteEffacerReperes">Effacer les repères</button>`}</div>
    <h3>3. L'exercice</h3>
    <div class="editeurLigne"><span>Carte</span>${html.brut(modeHtml)}</div>
    ${modele.mode !== "legendee" && caseDesNumerosHtml(modele)}
    <h3>4. La feuille</h3>
    <div class="editeurLigne"><span>Format</span>${html.brut(feuilleHtml)}</div>
    <div class="editeurLigne"><span>Couleur</span>${html.brut(couleurHtml)}</div>
    <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="carteTitre"${modele.titre ? html` checked` : ""}> Titre</label><label class="caseACocher">\
<input type="checkbox" id="cartePrenom"${modele.prenom ? html` checked` : ""}> Prénom et date</label></div>
    <p class="small">Sources : Natural Earth (domaine public) ; fleuves et massifs : tracés simplifiés.</p>`;
}

/** les réglages de la carte
 *  @param {MembresDeCartes} cartes la carte @param {ElementDePage} formulaire */
function brancherFormulaire(cartes, formulaire) {
  formulaire.onkeydown = evenement => evenement.stopPropagation();
  // boutons de réglage : data-cle-reglage nomme le réglage, data-valeur-reglage sa valeur (« true » et « false » deviennent des booléens)
  formulaire.querySelectorAll("[data-cle-reglage]").forEach(
    second =>
      (second.onclick = () =>
        cartes.regler(x => {
          const valeur = second.dataset.valeurReglage;
          /** @type {Record<string, unknown>} */ (x)[/** @type {string} */ (second.dataset.cleReglage)] =
            valeurDuReglage(valeur);
          // changer de fond efface les repères ; monde et Europe passent en paysage
          if (second.dataset.cleReglage === "fond") {
            x.reperes = [];
            x.orient = valeur === "monde" || valeur === "europe" ? "paysage" : x.orient;
          }
        }))
  );
  // cases des couches (relief, fleuves, villes…) et de leurs noms : cochée = affichée
  /** @type {NodeListOf<HTMLInputElement>} */ (formulaire.querySelectorAll("[data-couche]")).forEach(
    bouton =>
      (bouton.onchange = () =>
        cartes.regler(x => {
          x.couches[/** @type {string} */ (bouton.dataset.couche)] = bouton.checked;
        }))
  );
  // changer de continent efface aussi les repères
  $("#carteChoixContinent", formulaire)?.addEventListener("change", evenement =>
    cartes.regler(x => {
      x.continent = /** @type {HTMLSelectElement} */ (evenement.target).value;
      x.reperes = [];
    })
  );
  $("#carteNiveauVilles", formulaire)?.addEventListener("change", evenement =>
    cartes.regler(x => {
      x.couches.villesNiv = +(/** @type {HTMLSelectElement} */ (evenement.target).value);
    })
  );
  $("#carteNumeros", formulaire)?.addEventListener("change", evenement =>
    cartes.regler(x => {
      x.numeros = /** @type {HTMLInputElement} */ (evenement.target).checked;
    })
  );
  elementExige("#carteTitre", formulaire).onchange = evenement =>
    cartes.regler(x => {
      x.titre = /** @type {HTMLInputElement} */ (evenement.target).checked;
    });
  elementExige("#cartePrenom", formulaire).onchange = evenement =>
    cartes.regler(x => {
      x.prenom = /** @type {HTMLInputElement} */ (evenement.target).checked;
    });
  $("#carteEffacerReperes", formulaire)?.addEventListener("click", () =>
    cartes.regler(x => {
      x.reperes = [];
    })
  );
}

export { CA_FONDS, formulaireDeCarteHtml, brancherFormulaire };
