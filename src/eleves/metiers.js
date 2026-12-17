/* Métiers de la semaine : qui fait quoi, rotation, remplacements du jour.
   Couche : fonctions (eleves/). Emploie coeur/, calendrier/ (lundiDe) et le tirage (élèves absents) ;
     Metiers.declarerPartie reçoit l'historique (metiers-historique.js). Les widgets de l'Accueil se redessinent par
     l'accroche « metiers:change » (ce module n'importe pas journee/, qui l'importe).
   Données : déclare et écrit metiers (reglages/metiers.json : postes, exclus, semaines) par Metiers.enregistrer ;
     écrit la section « remplacements » du fichier du jour (ecrireJour).
   Accroches : déclare l'action « Métiers de la semaine » de l'assistant (Actions.declarer : attribue la rotation le
     premier jour de classe de la semaine) ; Metiers.renommerEleve et retirerEleve suivent la classe ; une partie
     s'ajoute par declarerPartie, elle ne remplace aucun membre. */
import { lundiDe } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM } from "../coeur/edition.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerDonnee, Dossier, Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { absents, ecrireJour, eleves, jour } from "./eleves-et-appel.js";
import {
  cleDeLIcone,
  iconeDuMetier,
  IMAGE_DU_PICTOGRAMME,
  imageDuMetier,
  imagesDesMetiers,
  METIERS_ILLUSTRES,
} from "./metiers-images.js";
import { Tirage } from "./tirage.js";

declarerDonnee("metiers", "reglages/metiers.json", {
  exclus: CONSTRUCTION.horsMetiers,
  semaines: {},
  postes: [
    { id: "distrib", nom: "Distributeurs", nombre: 2, icone: "distrib" },
    { id: "ramass", nom: "Ramasseurs", nombre: 2, icone: "panier" },
    { id: "rang", nom: "Chefs de rang", nombre: 2, icone: "rang" },
    { id: "effaceur", nom: "Effaceur du tableau", nombre: 1, icone: "gomme" },
    { id: "facteur", nom: "Facteurs", nombre: 2, icone: "lettre" },
    { id: "date", nom: "Date", nombre: 1, icone: "calendrier" },
  ],
});
/** Ce que disent le panneau et la carte de l'Accueil tant que le dossier de la classe n'est pas lu. @returns {string} */
const DOSSIER_ATTENDU = () =>
  `Les métiers et leur historique sont rangés dans le dossier « ${DOSSIER_NOM} », qui n'est pas encore relié : ceux de la semaine s'afficheront dès qu'il le sera.`;
/* l'icône d'un métier (image ou pictogramme), déjà écrite en HTML : se pose dans un gabarit par html.brut */
const iconeDuMetierHtml = icone => iconeDuMetier(icone);
/** Un choix de la palette d'icônes de l'éditeur : une image (son nom au survol) ou un pictogramme. @param {string} icone @param {string} choisie la clé du choix actuel */
const mtChoix = (icone, choisie) => {
  const estImage = icone.startsWith("metier-");
  const nom = estImage ? METIERS_ILLUSTRES[icone.slice("metier-".length)].nom : "";
  return html`<button class="mtEdC${icone === choisie ? " on" : ""}${estImage ? " mtImg" : ""}" data-pic="${icone}" title="${nom}">${html.brut(iconeDuMetierHtml(icone))}</button>`;
};
/* une ligne de l'éditeur : icône, nom, nombre d'élèves, monter, descendre, supprimer (et la palette d'icônes quand elle est ouverte) */
const mtLigne = (poste, i, lignes, ouvert, icones) => html`<div class="mtEdR" data-i="${i}">
          <button class="metierIcone mtEdI${imageDuMetier(poste.icone) ? " mtImg" : ""}" data-ic title="Changer l'icône">${html.brut(iconeDuMetierHtml(poste.icone))}</button>
          <input class="mtEdN" value="${poste.nom}" placeholder="Nom du métier" maxlength="30">
          <label class="small">élèves <input class="mtEdNb" type="number" min="1" max="6" value="${poste.nombre}"></label>
          ${boutonsMonterDescendreHtml(i, lignes.length)}
          <button class="btn mini" data-sup title="Supprimer ce métier">${html.brut(svg("corbeille"))}</button>
          ${ouvert === i ? html`<div class="mtEdP">${icones.map(icone => mtChoix(icone, cleDeLIcone(poste.icone)))}</div>` : ""}</div>`;
/* le mode d'emploi de l'éditeur des métiers */
const AIDE_DE_L_EDITEUR =
  "Le nom, le nombre d'élèves et l'icône de chaque métier. Un nouveau métier est attribué tout de suite, cette semaine, aux élèves qui n'en ont pas encore.";
/* la petite flèche devant le prénom du remplaçant d'un élève absent */
const flecheDuRemplacant = () => html.brut(svg("flecheCoude", "iconeSvg iconeDansTexte"));
/* les deux boutons du bas de l'éditeur des métiers */
const ANNULER_ENREGISTRER = html`<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button>`;
/* les flèches « monter » et « descendre » d'une ligne de l'éditeur des métiers (grisées aux deux bouts) */
function boutonsMonterDescendreHtml(i, nombre) {
  const monter = html`<button class="btn mini" data-m="-1" title="Monter"${i ? "" : html` disabled`}>${html.brut(svg("haut"))}</button>`,
    descendre = html`<button class="btn mini" data-m="1" title="Descendre"${i < nombre - 1 ? "" : html` disabled`}>${html.brut(svg("bas"))}</button>`;
  return html`${monter}${descendre}`;
}
/** Les métiers de la classe : postes, rotation de la semaine, remplacements du jour. `Metiers.enregistrer` écrit reglages/metiers.json ; l'historique s'y ajoute (metiers-historique.js). */
const Metiers = {
  chg: null, // prénom pour lequel le panneau « Remplacer » est ouvert
  /** Une partie de Metiers écrite dans un autre module (eleves/metiers-historique.js) y ajoute ses membres ; elle ne peut pas en remplacer un
   *  (règle « chacun chez soi » : jamais Object.assign(Metiers, …)). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Metiers.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  semaine() {
    return texteDeLaDate(lundiDe(maintenant()));
  },
  data() {
    return Store.get("metiers");
  },
  /** Enregistre les métiers (reglages/metiers.json) : seul point d'écriture de ce fichier ; l'historique
   *  (eleves/metiers-historique.js) et la liste des élèves y passent. @param {object} donnees */
  enregistrer(donnees) {
    Store.set("metiers", donnees);
  },
  /** Un élève sans métier, ou de nouveau avec (eleves/classe.js). @param {string} n @param {boolean} oui vrai : sans métier */
  exclure(n, oui) {
    const donnees = structuredClone(this.data()),
      exclus = new Set(donnees.exclus || []);
    oui ? exclus.add(n) : exclus.delete(n);
    donnees.exclus = [...exclus];
    this.enregistrer(donnees);
  },
  /** Un élève quitte la classe : il sort des métiers de la semaine et de la liste des élèves sans métier. @param {string} n */
  retirerEleve(n) {
    const donnees = structuredClone(this.data()),
      semaineNoms = donnees.semaines[this.semaine()];
    if (semaineNoms)
      for (const poste of Object.keys(semaineNoms))
        semaineNoms[poste] = semaineNoms[poste].filter(eleve => eleve !== n);
    donnees.exclus = (donnees.exclus || []).filter(eleve => eleve !== n);
    this.enregistrer(donnees);
  },
  /** Un élève renommé : son nom change dans les métiers de toutes les semaines et dans les remplacements du jour.
   *  @param {(l: string[]) => string[]} remplacer remplace le nom dans une liste @param {string} ancien @param {string} nouveau */
  renommerEleve(remplacer, ancien, nouveau) {
    const donnees = structuredClone(this.data());
    donnees.exclus = remplacer(donnees.exclus || []);
    for (const semaineNoms of Object.values(donnees.semaines || {}))
      for (const poste of Object.keys(semaineNoms)) semaineNoms[poste] = remplacer(semaineNoms[poste]);
    this.enregistrer(donnees);
    const rem = jour().remplacements;
    if (rem) {
      const remplacements = {};
      for (const [absent, remplacant] of Object.entries(rem))
        remplacements[absent === ancien ? nouveau : absent] = remplacant === ancien ? nouveau : remplacant;
      ecrireJour({ remplacements });
    }
  },
  /** Attribue les métiers de la semaine en cours : les élèves tournent, en évitant de répéter la semaine
   *  précédente. */
  attribuer() {
    const donnees = structuredClone(this.data()),
      lundi = this.semaine();
    const passees = Object.keys(donnees.semaines)
        .filter(cle => cle < lundi)
        .sort(),
      derniere = donnees.semaines[passees[passees.length - 1]] || {};
    const compte = {},
      total = {};
    for (const k of passees)
      for (const [poste, noms] of Object.entries(donnees.semaines[k]))
        for (const n of noms) {
          compte[poste + n] = (compte[poste + n] || 0) + 1;
          total[n] = (total[n] || 0) + 1;
        }
    const eligibles = eleves().filter(eleve => !donnees.exclus.includes(eleve));
    const poids = (poste, n) =>
      (compte[poste.id + n] || 0) * 10 + (total[n] || 0) + ((derniere[poste.id] || []).includes(n) ? 100 : 0);
    /* Un tirage remplit les postes un par un ; quand il y a presque autant de places que d'élèves, le dernier poste
       peut revenir à celui qui l'avait la semaine d'avant. On fait donc plusieurs tirages (ordre des postes mêlé)
       et on garde celui qui répète le moins la semaine précédente. */
    const tirer = postes => {
      const pris = new Set(),
        tirage = {};
      for (const poste of postes) {
        tirage[poste.id] = [];
        for (let k = 0; k < poste.nombre; k++) {
          const cands = eligibles.filter(eleve => !pris.has(eleve));
          if (!cands.length) break;
          const cles = new Map(cands.map(eleve => [eleve, poids(poste, eleve) + Math.random()]));
          cands.sort((premier, second) => cles.get(premier) - cles.get(second));
          tirage[poste.id].push(cands[0]);
          pris.add(cands[0]);
        }
      }
      return tirage;
    };
    /** Combien de places sont données à un élève qui avait déjà le même poste la semaine précédente. */
    const repetes = tirage =>
      Object.entries(tirage).reduce(
        (somme, [id, noms]) => somme + noms.filter(eleve => (derniere[id] || []).includes(eleve)).length,
        0
      );
    let resultat = tirer(donnees.postes),
      score = repetes(resultat);
    for (let essai = 0; essai < 30 && score > 0; essai++) {
      const ordre = [...donnees.postes].sort(() => Math.random() - 0.5),
        tirage = tirer(ordre),
        nouveauScore = repetes(tirage);
      if (nouveauScore < score) {
        resultat = Object.fromEntries(donnees.postes.map(poste => [poste.id, tirage[poste.id]]));
        score = nouveauScore;
      }
    }
    donnees.semaines[lundi] = resultat;
    Store.set("metiers", donnees);
  },
  /** Un élève au hasard pour en remplacer un autre (ni absent, ni déjà en poste, ni sans métier, ni dans « exclure
   *  »), sinon null. */
  remplacant(exclure) {
    const donnees = this.data(),
      semaineNoms = donnees.semaines[this.semaine()] || {},
      occupes = new Set(Object.values(semaineNoms).flat()),
      abs = absents();
    const candidats = eleves().filter(
      eleve =>
        !donnees.exclus.includes(eleve) && !abs.includes(eleve) && !occupes.has(eleve) && !exclure.includes(eleve)
    );
    return candidats[Math.floor(Math.random() * candidats.length)] || null;
  },
  /** Dessine les métiers de la semaine : un bloc par poste, avec les élèves en place et les remplacements du jour. */
  rendre(conteneur) {
    this.conteneur = conteneur = conteneur || this.conteneur;
    if (!conteneur?.isConnected) return;
    if (!this.data().semaines[this.semaine()]) {
      /* dossier de la classe pas encore lu : un tirage fait maintenant partirait dans le dossier à son retour et
         remplacerait l'historique des métiers (Dossier.enAttente) ; il se fera quand le dossier sera relié */
      if (Dossier.enAttente()) {
        conteneur.innerHTML = html`<div class="metiersEcran"><p>${DOSSIER_ATTENDU()}</p></div>`;
        return;
      }
      /* Glacis ouvert sur un autre poste : pas de tirage tout seul (deux tirages différents avant la synchronisation
         du dossier, chantier du 14 novembre 2026) ; un clic le fait ici */
      const autre = Dossier.autrePoste();
      if (autre) {
        const explication = `Glacis est aussi ouvert sur « ${autre.poste} » : les métiers de cette semaine ne sont pas tirés tout seuls ici, pour ne pas en tirer deux fois.`;
        conteneur.innerHTML = html`<div class="metiersEcran"><p>${explication}</p><button class="btn primary" id="metiersAttribuerIci">Attribuer les métiers ici</button></div>`;
        $("#metiersAttribuerIci", conteneur).onclick = () => {
          this.attribuer();
          this.rendre();
          Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
        };
        return;
      }
      this.attribuer();
    }
    const donnees = this.data(),
      semaineNoms = donnees.semaines[this.semaine()],
      abs = absents(),
      remplacements = jour().remplacements || {};
    conteneur.innerHTML = html`<div class="metiersEcran"><div class="grBar"><b>Semaine du ${dateTexte(lundiDe(maintenant()))}</b></div>
      <div class="metiersGrille" data-tour="metiers.grille">${donnees.postes.map(poste =>
        this.carteDuMetierHtml(poste, semaineNoms[poste.id] || [], abs, remplacements)
      )}</div>
</div>`;
    /* l'action principale (nouveau tirage) et les autres commandes : la capsule en bas de la fenêtre (charte § 14, article 5) */
    Panneaux.capsule(
      conteneur.closest(".panel"),
      html`<button class="btn actionPrincipale" id="metiersRefaireTirage"
       title="Nouveau tirage des métiers : refait la semaine">${html.brut(svg("de"))}Nouveau tirage</button><span class="filet"></span>
       <button type="button" class="btnIc" id="metiersModifier"
       title="Les métiers de la classe : créer, renommer, supprimer" aria-label="Les métiers de la classe">${html.brut(svg("crayonEdit"))}</button>
       <button type="button" class="btnIc" id="mtHist" title="Historique des métiers" aria-label="Historique des métiers">${html.brut(svg("historique"))}</button>
       <button type="button" class="btnIc" id="mtSans" title="Élèves sans métier" aria-label="Élèves sans métier">${html.brut(svg("personne"))}</button>`
    );
    $("#metiersRefaireTirage").onclick = async () => {
      if (await Dialogue.confirmer("Refaire le tirage des métiers de cette semaine ?", { ok: "Refaire" })) {
        this.attribuer();
        this.rendre();
        Crochets.annoncer("metiers:change"); // les widgets de l'Accueil suivent le nouveau tirage
      }
    };
    $("#mtSans").onclick = () => this.sansMetier();
    $("#mtHist").onclick = () => this.historique();
    $("#metiersModifier").onclick = () => this.editer();
    conteneur.querySelectorAll("[data-r]").forEach(
      corps =>
        (corps.onclick = () => {
          const n = corps.dataset.r,
            choisi = this.remplacant(Object.values(remplacements));
          if (!choisi) return toast("Personne de disponible pour remplacer.", "warn");
          ecrireJour({ remplacements: { ...structuredClone(jour().remplacements || {}), [n]: choisi } });
          this.rendre();
        })
    );
    conteneur
      .querySelectorAll("[data-c]")
      .forEach(bouton => (bouton.onclick = () => this.changer(bouton.dataset.c, bouton.dataset.n)));
  },
  /** Ouvre le panneau « Remplacer » : la liste des élèves qui peuvent prendre la place de « nom » au poste « poste
   *  ». */
  changer(poste, nom) {
    /* le panneau est ouvert pour un autre prénom : on le rouvre pour celui-ci (basculer le fermait, sans effet : 26 novembre 2026) ;
       un second clic sur le même prénom le ferme toujours */
    const autreNom = document.getElementById("p-mtChg") && this.chg !== nom;
    if (autreNom) Panneaux.fermer("mtChg");
    this.chg = nom;
    Panneaux.basculer("mtChg", { titre: `Remplacer ${nom}`, icone: "groupe", largeur: 40, h: 26 }, corps => {
      const donnees = this.data();
      corps.innerHTML = html`<div class="tags">${eleves()
        .filter(eleve => !donnees.exclus.includes(eleve) && eleve !== nom)
        .map(eleve => html`<button class="tag" data-n="${eleve}">${eleve}</button>`)}</div>`;
      corps.querySelectorAll("[data-n]").forEach(
        element =>
          (element.onclick = () => {
            const copie = structuredClone(this.data()),
              semaineNoms = copie.semaines[this.semaine()],
              autre = element.dataset.n;
            for (const noms of Object.values(semaineNoms)) {
              const i = noms.indexOf(autre);
              if (i >= 0) noms[i] = nom;
            } // échange si l'autre avait déjà un métier
            const nomsPoste = semaineNoms[poste];
            nomsPoste[nomsPoste.indexOf(nom)] = autre;
            Store.set("metiers", copie);
            Panneaux.fermer("mtChg");
            this.rendre();
            Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
          })
      );
    });
  },
  /* ---------- créer, renommer, supprimer ses métiers ---------- */
  ICONES: [
    "distrib",
    "panier",
    "rang",
    "gomme",
    "lettre",
    "calendrier",
    "crayon",
    "livre",
    "horloge",
    "coeur",
    "etoile",
    "soleil",
    "fleur",
    "feuille",
    "goutte",
    "note",
    "ballon",
    "globe",
    "loupe",
    "palette",
    "ampoule",
    "repas",
    "maison",
    "ardoise",
    "eleves",
    "bulle",
    "de",
    "nombres",
  ],
  /* une carte de la grille : icône, nom du métier, élèves (un absent montre son remplaçant ou le bouton « Remplacer ») */
  carteDuMetierHtml(poste, noms, abs, remplacements) {
    const prenom = eleve => html`<span class="tag" data-c="${poste.id}" data-n="${eleve}">${eleve}</span>`;
    // un élève absent : son nom barré, puis son remplaçant du jour ou le bouton « Remplacer »
    const absent = eleve => {
      const remplacant = remplacements[eleve]
        ? html`<span class="tag rempl" data-c="${poste.id}" data-n="${eleve}" title="Remplace ${eleve} aujourd'hui">${flecheDuRemplacant()}${remplacements[eleve]}</span>`
        : html`<button class="btn mini" data-r="${eleve}">Remplacer</button>`;
      return html`<span class="tag absent" data-c="${poste.id}" data-n="${eleve}">${eleve}</span>${remplacant}`;
    };
    const icone = html`<div class="metierIcone${imageDuMetier(poste.icone) ? " mtImg" : ""}">${html.brut(iconeDuMetierHtml(poste.icone))}</div>`;
    return html`<div class="metierCarte">${icone}<div class="metierNom">${poste.nom}</div>
        <div class="metierEleves">${noms.map(eleve => (abs.includes(eleve) ? absent(eleve) : prenom(eleve)))}</div></div>`;
  },
  /** Ouvre l'éditeur des métiers (noms, nombres d'élèves, icônes, ordre) et enregistre ce qui est validé. */
  async editer() {
    const lignes = structuredClone(this.data().postes),
      icones = [...imagesDesMetiers(), ...this.ICONES.filter(icone => ICONES[icone] && !IMAGE_DU_PICTOGRAMME[icone])];
    const reponse = await Dialogue.ouvrir(
      html`<h3>Les métiers de la classe</h3><p class="small">${AIDE_DE_L_EDITEUR}</p>
      <div class="mtEdL" id="metiersEditionListe"></div>
      <div class="boutonsDialogue"><button class="btn" id="metiersNouveau">+ Nouveau métier</button><span style="flex:1"></span>${ANNULER_ENREGISTRER}</div>`,
      (dialogue, fermer) => this.brancherEditeur(dialogue, fermer, lignes, icones)
    );
    if (!reponse) return;
    const donnees = structuredClone(this.data());
    donnees.postes = reponse;
    Store.set("metiers", donnees);
    this.completer();
    this.rendre();
    toast(`${reponse.length} métier${reponse.length > 1 ? "s" : ""} enregistré${reponse.length > 1 ? "s" : ""}.`);
  },
  /* gestes de la fenêtre d'édition des métiers : nom, nombre d'élèves, icône, ordre, suppression, ajout, validation */
  brancherEditeur(dialogue, fermer, lignes, icones) {
    let ouvert = -1;
    dialogue.classList.add("mtEdD");
    dialogue.addEventListener("keydown", evenement => {
      if (evenement.key !== "Escape") evenement.stopPropagation();
    });
    /** Relit dans les champs de l'éditeur les noms et les nombres d'élèves tapés. */
    const lire = () =>
      dialogue.querySelectorAll(".mtEdR").forEach((ligneEl, i) => {
        lignes[i].nom = $(".mtEdN", ligneEl).value;
        lignes[i].nombre = Math.max(1, Math.min(6, +$(".mtEdNb", ligneEl).value || 1));
      });
    /** Redessine les lignes de l'éditeur (une par métier) et rebranche leurs boutons. */
    const dessiner = () => {
      $("#metiersEditionListe", dialogue).innerHTML = lignes.length
        ? html`${lignes.map((poste, i) => mtLigne(poste, i, lignes, ouvert, icones))}`
        : html`<p class="small">Aucun métier : ajoutez-en un.</p>`;
      dialogue.querySelectorAll(".mtEdR").forEach(ligneEl => {
        const i = +ligneEl.dataset.i;
        $("[data-ic]", ligneEl).onclick = () => {
          lire();
          ouvert = ouvert === i ? -1 : i;
          dessiner();
        };
        ligneEl.querySelectorAll("[data-pic]").forEach(
          corps =>
            (corps.onclick = () => {
              lire();
              lignes[i].icone = corps.dataset.pic;
              ouvert = -1;
              dessiner();
            })
        );
        ligneEl.querySelectorAll("[data-m]").forEach(
          corps =>
            (corps.onclick = () => {
              lire();
              const k = i + +corps.dataset.m;
              [lignes[i], lignes[k]] = [lignes[k], lignes[i]];
              ouvert = -1;
              dessiner();
            })
        );
        $("[data-sup]", ligneEl).onclick = () => {
          lire();
          lignes.splice(i, 1);
          ouvert = -1;
          dessiner();
        };
      });
    };
    dessiner();
    $("#metiersNouveau", dialogue).onclick = () => {
      lire();
      lignes.push({ id: "m" + Math.random().toString(36).slice(2, 8), nom: "", nombre: 1, icone: "etoile" });
      ouvert = -1;
      dessiner();
      const n = dialogue.querySelectorAll(".mtEdN");
      n[n.length - 1]?.focus();
    };
    $("[data-annuler]", dialogue).onclick = () => fermer(null);
    $("[data-ok]", dialogue).onclick = () => {
      lire();
      if (lignes.some(poste => !poste.nom.trim()))
        return toast("Donnez un nom à chaque métier (ou supprimez-le).", "warn");
      fermer(lignes.map(poste => ({ ...poste, nom: poste.nom.trim() })));
    };
  },
  /* la semaine en cours suit les métiers : métier supprimé = élèves libérés ; métier nouveau ou agrandi = élèves sans métier */
  completer() {
    const donnees = structuredClone(this.data()),
      semaineNoms = donnees.semaines[this.semaine()];
    if (!semaineNoms) return;
    for (const k of Object.keys(semaineNoms)) if (!donnees.postes.some(poste => poste.id === k)) delete semaineNoms[k];
    for (const poste of donnees.postes) {
      semaineNoms[poste.id] = (semaineNoms[poste.id] || []).slice(0, poste.nombre);
    }
    const pris = new Set(Object.values(semaineNoms).flat()),
      libres = eleves()
        .filter(eleve => !donnees.exclus.includes(eleve) && !pris.has(eleve))
        .sort(() => Math.random() - 0.5);
    for (const poste of donnees.postes)
      while (semaineNoms[poste.id].length < poste.nombre && libres.length) semaineNoms[poste.id].push(libres.shift());
    Store.set("metiers", donnees);
  },
  /** Ouvre le panneau « Élèves sans métier » : un clic sur un prénom le met dans la liste ou l'en retire. */
  sansMetier() {
    Panneaux.basculer("mtSans", { titre: "Élèves sans métier", icone: "groupe", largeur: 40, h: 28 }, corps => {
      /** Dessine la liste des élèves, ceux qui n'ont jamais de métier étant marqués. */
      const rendre = () => {
        const donnees = this.data();
        corps.innerHTML = html`<p class="small" style="margin-top:0">Ces élèves ne reçoivent jamais de métier.</p><div class="tags">${eleves().map(
          eleve =>
            html`<button class="tag${donnees.exclus.includes(eleve) ? " vu" : ""}" data-n="${eleve}">${eleve}</button>`
        )}</div>`;
        corps.querySelectorAll("[data-n]").forEach(
          element =>
            (element.onclick = () => {
              const copie = structuredClone(this.data());
              const exclusSet = new Set(copie.exclus);
              exclusSet.has(element.dataset.n) ? exclusSet.delete(element.dataset.n) : exclusSet.add(element.dataset.n);
              copie.exclus = [...exclusSet];
              Store.set("metiers", copie);
              rendre();
            })
        );
      };
      rendre();
    });
  },
};

/* ---------- action de l'assistant (registre coeur/actions.js) : les métiers de la nouvelle semaine ---------- */
Actions.declarer({
  id: "metiers",
  rang: 60,
  nom: "Métiers de la semaine",
  icone: "groupe",
  priorite: 50,
  niveaux: ["proposer", "auto"],
  description:
    "Le premier jour de classe de la semaine : attribue les métiers selon la rotation habituelle (élèves sans métier respectés), sans attendre l’ouverture de l’onglet Métiers.",
  /** La proposition de la journée : attribuer les métiers en début de semaine, si la rotation n'est pas encore
   *  faite. */
  quand(situation) {
    if (!situation.dossier || Dossier.enAttente() || !situation.classe.ecole) return null;
    const donnees = Metiers.data(),
      sem = Metiers.semaine();
    if (donnees.semaines[sem] || !donnees.postes.length || !eleves().some(eleve => !donnees.exclus.includes(eleve)))
      return null;
    return {
      cle: "metiers:" + sem,
      titre: "Attribuer les métiers de la semaine",
      bouton: "Attribuer les métiers",
      raison:
        "Nouvelle semaine : la rotation n’est pas encore faite. Elle tient compte des semaines passées et des élèves sans métier ; l’onglet Métiers permet ensuite de changer un prénom.",
      gestes: [{ nom: "Ouvrir les métiers", faire: () => Tirage.ouvrir("metiers") }],
    };
  },
  /** Fait la proposition : attribue les métiers et prévient l'Accueil. */
  async faire() {
    const sem = Metiers.semaine();
    if (Metiers.data().semaines[sem] || Dossier.enAttente()) return null;
    Metiers.attribuer();
    Metiers.rendre();
    Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
    return { texte: "Métiers de la semaine attribués", donnees: { semaine: sem } };
  },
  /** Annule la proposition : efface les métiers attribués cette semaine-là. */
  async annuler(x) {
    const donnees = structuredClone(Metiers.data());
    delete donnees.semaines[x.semaine];
    Store.set("metiers", donnees);
    Crochets.annoncer("metiers:change"); // les widgets de l'Accueil se redessinent (journee/widgets.js)
  },
});

export { DOSSIER_ATTENDU, Metiers };
