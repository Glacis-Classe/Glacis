/* Raccourcis clavier : la table des touches (une lettre par action), la touche d'une action, la lancer, la changer,
   et l'aide des Réglages › Aide et raccourcis (une touche à cliquer puis la nouvelle lettre).
   Couche : haut (accompagnement/). Emploie les écrans qu'une touche ouvre (rituels, tableaux, boîte à outils, élèves,
     documents, calendrier, minuteur), le plein écran (coeur/son-et-ecran.js) et le dock (Lanceur.parAct) ; employé par
     demarrage/demarrage.js (la frappe, les touches sur le dock) et par reglages.js (l'aide).
   Données : lit et écrit la section « raccourcis » des préférences (Prefs.lire, Prefs.ecrire) : le seul module qui
     l'écrit ; seules les touches changées y sont ({id: "K"}, "" = aucune touche).
   Accroches : aucune (demarrage/demarrage.js marque les touches au démarrage et à chaque « rafraichir »).
   Pourquoi ainsi : sortie de demarrage/demarrage.js : les Réglages (accompagnement/) affichent l'aide des
     touches, et le haut ne doit pas former de boucle entre accompagnement/ et demarrage/. */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { Prefs } from "../coeur/preferences.js";
import { montrerJournee } from "../coeur/vues.js";
import { pleinEcran } from "../coeur/son-et-ecran.js";
import { Lanceur } from "../coeur/lanceur.js";
import { Minuteur } from "../outils/minuteur.js";
import { Outils } from "../outils/outils.js";
import { VueCal } from "../calendrier/calendrier.js";
import { Docs } from "../documents/documents.js";
import { Tableau } from "../tableaux/tableaux.js";
import { Tirage } from "../eleves/tirage.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { Projecteur } from "../outils/projecteur.js";

/* la ou les touches d'une action (« — » si elle n'en a pas) */
function touchesAffichees(lettre, lettreAutre) {
  if (!lettre) return "—";
  return lettre + (lettreAutre ? " ou " + lettreAutre : "");
}

/* le message après un changement de touche ; l'action qui la cède prend l'ancienne touche */
function messageDeTouche(k, action, cede, ancienne) {
  if (!cede) return `Touche ${k} : « ${esc(action.nom)} ».`;
  return `Touche ${k} : « ${esc(action.nom)} ». « ${esc(cede.nom)} » prend ${ancienne ? "la touche " + ancienne : "aucune touche"}.`;
}

/** Une seule table pour la touche, le nom au survol de la navigation et l'aide des Réglages.
   (audit d'ergonomie du 11 novembre 2026, lot A : Préparer, Résultats et Réglages n'avaient pas de touche, l'aide disait encore
   « journée », et seule l'infobulle des Documents rappelait la sienne). Une rubrique masquée (édition ou mode remplaçant) ne
   répond pas à sa touche : on passe par son bouton de navigation, seulement s'il est affiché.
   Touches modifiables : Réglages › Aide et raccourcis, un clic sur la touche puis la nouvelle lettre (A à Z) ; Suppr : aucune
   touche ; Échap : annuler. Une lettre déjà prise est échangée avec l'action qui l'avait. Les touches choisies sont dans
   prefs.raccourcis ({id: "K"}, "" = aucune touche ; seules les touches changées y sont), avec la classe (dossier). */
const Raccourcis = {
  LISTE: [
    { id: "journee", lettre: "J", nom: "Accueil", act: "journee", ouvrir: () => montrerJournee() },
    { id: "rituels", lettre: "R", nom: "Rituels", act: "rituels", ouvrir: () => Rituels.ouvrir() },
    { id: "tableau", lettre: "B", nom: "Tableaux", act: "tableau", ouvrir: () => Tableau.ouvrir() },
    { id: "outils", lettre: "O", autre: "A", nom: "Boîte à outils", act: "outils", ouvrir: () => Outils.ouvrir() },
    { id: "tirage", lettre: "T", nom: "Élèves", act: "tirage", ouvrir: () => Tirage.ouvrir() },
    { id: "preparer", lettre: "E", nom: "Préparer", act: "preparer" },
    { id: "resultats", lettre: "S", nom: "Résultats", act: "resultats" },
    { id: "reglages", lettre: "G", nom: "Réglages", act: "reglages" },
    { id: "documents", lettre: "D", nom: "Documents", act: "documents", ouvrir: () => Docs.ouvrirPanneau() },
    { id: "calendrier", lettre: "C", nom: "Calendrier", ouvrir: () => VueCal.ouvrir() },
    { id: "minuteur", lettre: "M", nom: "Minuteur", ouvrir: () => Minuteur.ouvrir() },
    { id: "ecran", lettre: "F", nom: "Plein écran", act: "ecran", ouvrir: () => pleinEcran() },
    { id: "projecteur", lettre: "P", nom: "Projecteur", act: "projecteur", ouvrir: () => Projecteur.basculer() },
  ],
  /* touches choisies dans les Réglages : seulement des lettres, ou "" (aucune touche) */
  perso() {
    const choisies = Prefs.lire()?.raccourcis;
    return choisies && typeof choisies === "object"
      ? Object.fromEntries(
          Object.entries(choisies).filter(
            ([cle, lettre]) => this.LISTE.some(action => action.id === cle) && (lettre === "" || /^[A-Z]$/.test(lettre))
          )
        )
      : {};
  },
  touche(action) {
    const choisies = this.perso();
    return action.id in choisies ? choisies[action.id] : action.lettre;
  },
  /* l'autre touche (A pour la boîte à outils) ne vaut que tant que sa touche d'origine est gardée et qu'aucune action ne la prend */
  autre(action) {
    return !action.autre ||
      this.touche(action) !== action.lettre ||
      this.LISTE.some(raccourci => raccourci !== action && this.touche(raccourci) === action.autre)
      ? ""
      : action.autre;
  },
  /** Trouve l'action liée à une touche (sa touche, ou son autre touche) ; null si aucune. */
  pour(k) {
    const lettre = String(k).toUpperCase();
    if (!/^[A-Z]$/.test(lettre)) return null;
    return (
      this.LISTE.find(action => this.touche(action) === lettre) ||
      this.LISTE.find(action => this.autre(action) === lettre) ||
      null
    );
  },
  /** Lance une action : sa fonction, ou le clic sur son bouton du dock, ou l'ouverture de son outil. */
  lancer(action) {
    if (action.ouvrir) return action.ouvrir();
    const bouton = document.querySelector(`#side .boutonLateral[data-act="${action.act}"]`);
    if (bouton?.getClientRects().length) bouton.click();
    else Lanceur.parAct(action.act)?.ouvrir(); // fonction retirée du dock (coeur/lanceur.js)
  },
  /* changer la touche d'une action (lettre : "A" à "Z", ou "" pour aucune) ; la lettre prise ailleurs est échangée :
     l'autre action reçoit l'ancienne touche de celle-ci. Renvoie l'action qui a cédé sa lettre (ou null). */
  regler(id, lettre) {
    const action = this.LISTE.find(raccourci => raccourci.id === id);
    if (!action || !(lettre === "" || /^[A-Z]$/.test(lettre))) return null;
    const table = this.perso(),
      avant = this.touche(action);
    const cede = lettre
      ? this.LISTE.find(raccourci => raccourci !== action && this.touche(raccourci) === lettre) || null
      : null;
    if (cede) table[cede.id] = avant;
    table[id] = lettre;
    for (const raccourci of this.LISTE) if (table[raccourci.id] === raccourci.lettre) delete table[raccourci.id];
    Prefs.ecrire({ raccourcis: Object.keys(table).length ? table : undefined });
    this.marquer();
    return cede;
  },
  retablir() {
    Prefs.ecrire({ raccourcis: undefined });
    this.marquer();
  },
  /* la touche dans le nom au survol (data-touche, coeur/navigation.css), l'infobulle et pour les lecteurs d'écran */
  marquer() {
    for (const action of this.LISTE) {
      if (!action.act) continue;
      const lettre = this.touche(action);
      document.querySelectorAll(`[data-act="${action.act}"]`).forEach(bouton => {
        if (lettre) {
          bouton.dataset.touche = lettre;
          bouton.setAttribute("aria-keyshortcuts", lettre);
        } else {
          delete bouton.dataset.touche;
          bouton.removeAttribute("aria-keyshortcuts");
        }
        if (bouton.title)
          bouton.title = bouton.title.replace(/\s*\(touche [^)]*\)$/, "") + (lettre ? ` (touche ${lettre})` : "");
      });
    }
  },
  /* l'aide des Réglages › Aide et raccourcis : les touches modifiables (un clic pour changer), puis les touches fixes */
  aide() {
    const fixes = [
      ["Espace", "Démarrer ou arrêter le minuteur (ou le chronomètre ouvert)"],
      ["← →", "Mois précédent ou suivant (calendrier ouvert)"],
      ["Ctrl K", "Chercher un écran, un outil ou un tutoriel (assistant)"],
      ["Échap", "Fermer la fenêtre du dessus"],
      [
        "F · + − · flèches",
        "Projecteur allumé : fixer ou libérer le faisceau, sa taille, le déplacer (Échap l'éteint)",
      ],
      ["Ctrl Z · Ctrl Y", "Annuler · rétablir (Tableaux, Préparer)"],
    ];
    const modif = this.LISTE.map(action => {
      const lettre = this.touche(action),
        lettreAutre = this.autre(action),
        perso = action.id in this.perso();
      return (
        `<button type="button" class="rgTouche${perso ? " perso" : ""}" data-rac="${action.id}" title="Changer ` +
        `la touche de « ${esc(action.nom)} »" aria-label="${esc(action.nom)} ` +
        `: ${lettre ? "touche " + lettre : "aucune touche"}${lettreAutre ? " ou " + lettreAutre : ""}. Changer la ` +
        `touche">` +
        `<kbd${lettre ? "" : ' class="vide"'}>${touchesAffichees(lettre, lettreAutre)}</kbd>` +
        `</button><span>${esc(action.nom)}</span>`
      );
    });
    return (
      `<p class="small" style="margin-top:0">Un clic sur une touche, puis la nouvelle lettre (de A à Z). ` +
      `Suppr : aucune touche ; Échap : annuler. Une lettre déjà prise est échangée avec l'autre action.</p>
      <div class="rgTouches" data-tour="reglages.raccourcis">${modif.join("")}<p class="rgTFixes">Touches ` +
      `fixes</p>${fixes.map(([touches, fixe]) => `<kbd>${esc(touches)}</kbd><span>${esc(fixe)}</span>`).join("")}</div>
      <div class="ligne"><button class="btn" id="rgRacX"${Object.keys(this.perso()).length ? "" : " disabled"}>Revenir aux touches d'origine</button></div>`
    );
  },
  /* brancher l'aide (Réglages) ; rendre : redessiner les Réglages */
  brancher(conteneur, rendre) {
    conteneur.querySelectorAll("[data-rac]").forEach(element => (element.onclick = () => this.capter(element, rendre)));
    $("#rgRacX", conteneur)?.addEventListener("click", () => {
      this.retablir();
      toast("Touches d'origine remises.");
      rendre();
    });
  },
  /* attendre la nouvelle touche : la frappe ne part ni dans les autres raccourcis ni dans la fenêtre (Échap ne la ferme pas) */
  capter(bouton, rendre) {
    this._capte?.(true);
    const id = bouton.dataset.rac,
      action = this.LISTE.find(raccourci => raccourci.id === id);
    if (!action) return;
    const avant = { html: bouton.innerHTML, title: bouton.title };
    bouton.classList.add("ecoute");
    bouton.setAttribute("aria-pressed", "true");
    $("kbd", bouton).textContent = "…";
    bouton.title = "Appuyez sur une lettre (Échap : annuler, Suppr : aucune touche)";
    /* annulé : la touche reprend son allure, sans redessiner les Réglages (un clic sur une autre touche agit tout de suite) */
    const fin = annule => {
      removeEventListener("keydown", ecoute, true);
      removeEventListener("pointerdown", ailleurs, true);
      this._capte = null;
      if (!annule) return rendre();
      bouton.classList.remove("ecoute");
      bouton.removeAttribute("aria-pressed");
      bouton.innerHTML = avant.html;
      bouton.title = avant.title;
    };
    /** Reçoit la frappe attendue : une lettre devient la nouvelle touche, Suppr l'enlève, Échap annule. */
    const ecoute = evenement => {
      if (["Shift", "Control", "Alt", "Meta", "CapsLock", "AltGraph", "Tab"].includes(evenement.key)) return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      if (evenement.key === "Escape") return fin(true);
      if (["Delete", "Backspace"].includes(evenement.key)) {
        this.regler(id, "");
        toast(`« ${esc(action.nom)} » n'a plus de touche.`);
        return fin();
      }
      const k = evenement.key.length === 1 ? evenement.key.toUpperCase() : "";
      if (evenement.ctrlKey || evenement.metaKey || evenement.altKey || !/^[A-Z]$/.test(k))
        return toast("Choisissez une lettre, de A à Z.", "warn");
      const ancienne = this.touche(action),
        cede = this.regler(id, k);
      toast(messageDeTouche(k, action, cede, ancienne));
      fin();
    };
    const ailleurs = evenement => {
      if (!bouton.contains(evenement.target)) fin(true);
    };
    addEventListener("keydown", ecoute, true);
    addEventListener("pointerdown", ailleurs, true);
    this._capte = fin;
  },
};

export { Raccourcis };
