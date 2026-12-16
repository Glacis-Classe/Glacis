/* =====================================================================
   BANDEAUX D'OPTIONS HARMONISÉS (Tableaux et Rituels), sur le modèle de la Numération :
   · les libellés deviennent de petites étiquettes discrètes (« Niveau », « Taille »…) ;
   · un choix de niveau (CP, CE1…) devient un sélecteur segmenté au lieu d'une liste déroulante ;
   · le palier (Étayé · Attendu · Expert) reçoit son étiquette.
   On retouche la barre déjà dessinée : chaque module garde son code et ses actions
   (le vrai menu reste en place, caché, et reçoit les choix).
   =====================================================================
   Pas d'observateur de mutations : les barres sont reprises après chaque geste et chaque
   nouveau dessin (coeur/apres-geste.js) ; l'habillage est idempotent. Un bandeau redessiné par une minuterie, sans geste
   ni accroche, ne serait pas repris : aucun ne l'est.
   Couche : socle (coeur/). Emploie temps.js et apres-geste.js ; personne ne l’emploie : il habille les bandeaux d’options des Tableaux et
     des Rituels à leur dessin.
   Données : aucune.
   Accroches : aucune. */
import { $, el, esc } from "./page.js";
import { ApresGeste } from "./apres-geste.js";

const Barres = {
  NIV: /^(TPS|PS|MS|GS|CP|CE1|CE2|CM1|CM2)\b/,
  /** Harmonise l'apparence d'une barre d'outils. @param {Element | null} bar */
  harmoniser(bar) {
    if (!bar) return;
    /* « Libellé <contrôle> » : le libellé devient une étiquette */
    bar.querySelectorAll("label").forEach(etiquette => {
      if (etiquette.dataset.h || etiquette.querySelector("input[type=checkbox],input[type=radio]")) return;
      const controle = etiquette.querySelector("select,input,textarea");
      if (!controle) return;
      const noeudTexte = [...etiquette.childNodes].find(noeud => noeud.nodeType === 3 && noeud.textContent?.trim());
      if (noeudTexte && noeudTexte.compareDocumentPosition(controle) & Node.DOCUMENT_POSITION_FOLLOWING) {
        const libelle = el("span", { class: "libelleReglage" });
        libelle.textContent = String(noeudTexte.textContent).trim();
        noeudTexte.replaceWith(libelle);
      }
      etiquette.dataset.h = "1";
      etiquette.classList.add("etiquetteGroupee");
    });
    /* liste déroulante de niveaux → sélecteur segmenté */
    bar.querySelectorAll("select").forEach(selecteur => {
      if (selecteur.dataset.h) return;
      selecteur.dataset.h = "1";
      const choixListe = [...selecteur.options];
      if (
        choixListe.length < 2 ||
        choixListe.length > 6 ||
        !choixListe.every(option => this.NIV.test(option.textContent.trim()))
      )
        return;
      const court = (/** @type {HTMLOptionElement} */ x) => x.textContent.trim().split(" : ")[0];
      const seg = el(
        "span",
        { class: "boutonsSegmentes segmentsNiveau" },
        choixListe
          .map(
            option =>
              `<button type="button" class="btn${option.selected ? " on" : ""}" data-v="${esc(option.value)}" title="${esc(option.textContent.trim())}">${esc(court(option))}</button>`
          )
          .join("")
      );
      seg.addEventListener("click", evenement => {
        const bouton = /** @type {Element} */ (evenement.target).closest("button");
        if (!bouton || bouton.classList.contains("on")) return;
        evenement.preventDefault();
        selecteur.value = /** @type {string} */ (bouton.dataset.v); // chaque bouton porte data-v
        seg
          .querySelectorAll(".btn")
          .forEach(boutonDuGroupe => boutonDuGroupe.classList.toggle("on", boutonDuGroupe === bouton));
        selecteur.dispatchEvent(new Event("input", { bubbles: true }));
        selecteur.dispatchEvent(new Event("change", { bubbles: true }));
      });
      selecteur.classList.add("hCache");
      selecteur.after(seg);
    });
    /* palier des rituels : son étiquette, comme « Niveau » */
    bar.querySelectorAll(".ritPal").forEach(palette => {
      if (!palette.previousElementSibling?.classList.contains("etiquettePalier"))
        palette.before(el("span", { class: "libelleReglage etiquettePalier" }, "Palier"));
    });
  },
  /** Lance l'harmonisation des barres. */
  demarrer() {
    const vues = /** @type {HTMLElement[]} */ (
      ["#vueDesTableaux", "#vueRituels"].map(selecteur => $(selecteur)).filter(Boolean)
    );
    const tout = () =>
      vues.forEach(ecran => this.harmoniser(ecran.querySelector(".tbBar2") || ecran.querySelector(".tbBar")));
    ApresGeste.sur(tout);
    tout();
  },
};
Barres.demarrer();
