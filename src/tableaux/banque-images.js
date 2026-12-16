/* Illustrations OpenMoji CC BY-SA 4.0, embarquées à la construction (vendor/banque-cp).
   Catalogue français : mots, thèmes et actions. Aucun téléchargement au moment de l'utilisation.
   Couche : fonctions (tableaux/), données de la banque : coeur/construction.js.
   Données : rien de lu ni d'écrit dans le dossier : les images sont dans la page. Le catalogue (nom, thème, code) arrive
     par coeur/construction.js ; les dessins SVG sont rangés compressés dans la page (paquet « paquet-banque-cp ») et
     posés dans chaque illustration (src) par BanqueImages.preparer, lancé dès la page lue.
   Accroches : aucune. */
import { $, esc, html, paquetDeLaPage } from "../coeur/page.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Tableau } from "./tableaux.js";

/** Les illustrations de la banque (OpenMoji), intégrées à la construction : { nom, categorie, code, src }, src posé
 *  par BanqueImages.preparer. */
const BANQUE_CP = CONSTRUCTION.banqueCP; // catalogue reçu à la construction (coeur/construction.js)
/** Un dessin SVG en adresse d'image intégrée (« data:image/svg+xml;base64,… »), la seule forme qu'acceptent les fichiers
 *  du tableau blanc relus plus tard (imageIntegree). @param {string} dessin le texte SVG @returns {string} */
const imageSvgIntegree = dessin => {
  let binaire = "";
  for (const octet of new TextEncoder().encode(dessin)) binaire += String.fromCharCode(octet);
  return "data:image/svg+xml;base64," + btoa(binaire);
};
/** La banque d'images du tableau blanc : recherche par mot, thème ou action, et choix d'une image à poser. */
const BanqueImages = {
  /** @type {?Promise<void>} la préparation des images, lancée une fois */
  _preparation: null,
  /** vrai quand chaque illustration a son image */
  pretes: false,
  /** Pose l'image (src) de chaque illustration, une seule fois, depuis le paquet de la page. Lancé au chargement de ce
   *  module : les images sont prêtes bien avant qu'on ouvre la banque ou un tutoriel. @returns {Promise<void>} */
  preparer() {
    return (this._preparation ||= paquetDeLaPage("paquet-banque-cp").then(texte => {
      const dessins = JSON.parse(texte);
      for (const image of BANQUE_CP) image.src = imageSvgIntegree(dessins[image.code]);
      this.pretes = true;
    }));
  },
  /** Met un texte en minuscules sans accents pour la recherche. */
  normaliser(texte) {
    return texte
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  },
  /** Ouvre la banque d'images : recherche par mot, filtre par thème, clic pour poser l'image. Les images sont prêtes
   *  dès le démarrage : la fenêtre s'ouvre alors tout de suite (une visite guidée la cherche aussitôt après). */
  ouvrir() {
    if (!this.pretes) return this.preparer().then(() => this.ouvrir());
    return Dialogue.ouvrir(
      `<h3>Banque d’images</h3><div class="banqueFiltres">` +
        `<input id="banqueRecherche" type="search" placeholder="Chat, voir, maison…" aria-label="Rechercher une image">` +
        `<select id="banqueCategorie" aria-label="Catégorie">` +
        `<option value="">Tous les thèmes</option>${[...new Set(BANQUE_CP.map(image => image.categorie))].map(categorie => `<option>${esc(categorie)}</option>`).join("")}</select>` +
        `</div><div class="banqueGrille" id="banqueGrille"></div><p class="small" id="banqueCompte" role="status"></p>` +
        `<p class="small">Illustrations OpenMoji · CC BY-SA 4.0. Les actions peuvent être évoquées par un symbole.</p>` +
        `<div class="boutonsDialogue"><label class="caseACocher">` +
        `<input id="banqueEtiquette" type="checkbox">Ajouter aussi le mot</label>` +
        `<button class="btn" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("banqueDialogue");
        /** Remplit la grille avec les images qui correspondent à la recherche et au thème. */
        const remplir = () => {
          const recherche = this.normaliser($("#banqueRecherche", dialogue).value.trim()),
            categorie = $("#banqueCategorie", dialogue).value;
          const items = BANQUE_CP.filter(
            image =>
              (!categorie || image.categorie === categorie) &&
              (!recherche || this.normaliser(image.nom).includes(recherche))
          );
          $("#banqueCompte", dialogue).textContent =
            items.length + " images · " + BANQUE_CP.length + " mots dans la banque";
          const grille = $("#banqueGrille", dialogue);
          const cartes = items.map(
            item =>
              html`<button type="button" class="banqueCarte" data-mot="${item.nom}"><img src="${item.src}" alt="" loading="lazy"><span>${item.nom}</span></button>`
          );
          grille.innerHTML = cartes.length
            ? html`${cartes}`
            : html`<p class="banqueVide">Aucune image : essayez un autre mot ou un autre thème.</p>`;
          grille.querySelectorAll("[data-mot]").forEach(
            bouton =>
              (bouton.onclick = () => {
                const x = items.find(item => item.nom === bouton.dataset.mot);
                this.ajouter(x, $("#banqueEtiquette", dialogue).checked);
                fermer(true);
              })
          );
        };
        $("#banqueRecherche", dialogue).oninput = remplir;
        $("#banqueCategorie", dialogue).onchange = remplir;
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        remplir();
        $("#banqueRecherche", dialogue).focus();
      }
    );
  },
  /** Pose l'image choisie sur le tableau blanc (avec son nom écrit dessous si demandé). */
  ajouter(x, mot = false) {
    Tableau.regBlanc(objets => {
      const k = objets.filter(objet => objet.kind === "image").length % 6;
      objets.push({
        id: crypto.randomUUID(),
        kind: "image",
        src: x.src,
        nom: x.nom,
        w: 9,
        x: 0.15 + k * 0.05,
        y: 0.15 + k * 0.04,
      });
      if (mot)
        objets.push({
          id: crypto.randomUUID(),
          kind: "etiquette",
          texte: x.nom,
          police: "script",
          taille: 2.6,
          x: 0.15 + k * 0.05,
          y: 0.5 + k * 0.04,
        });
    });
  },
};
// les dessins sont lus dès que la page est lue jusqu'au bout (ils sont rangés après le programme)
BanqueImages.preparer().catch(erreur => JournalErreurs.rattrapee(erreur, "banque d'images : lecture des dessins"));

export { BANQUE_CP, BanqueImages };
