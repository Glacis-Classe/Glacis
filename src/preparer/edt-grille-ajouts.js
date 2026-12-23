/* Grille horaire de Préparer, les ajouts : lâcher une activité sur une autre (échange ou en même temps), reprendre une
   activité de l'année en fond, ajouter une activité (« + » d'un jour, clic dans un créneau vide), choisir les colonnes
   de niveau.
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) est le premier argument ; emploie Annuler,
   Creneaux (journee/glisser-creneaux.js) et la configuration de la classe (journee/configuration-classe.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js) ; un
     changement de colonnes passe par ConfigClasse.proposer.
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-gestes.js pour tenir le plafond de taille de ce fichier. */
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { Annuler } from "./annuler.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** @typedef {import("./edt-grille-gestes.js").Geste} Geste */
/** @typedef {import("./edt-grille-gestes.js").Survol} Survol */

/** Activité lâchée sur une autre : échange (jour et horaire) ou en même temps (Creneaux.echanger, Creneaux.aCote).
 *  @param {GrilleEntiere} grille la grille entière @param {Geste} geste @returns {Promise<unknown>} */
async function lacherSurActivite(grille, geste) {
  const cible = /** @type {Survol} */ (geste.sur),
    colonneSource = grille.colonnes[geste.indexColonne],
    colonneCible = grille.colonnes[cible.indexColonne],
    creneau = geste.creneau,
    second = colonneCible.lire()[cible.i];
  if (!second || (cible.indexColonne === geste.indexColonne && cible.i === geste.i)) return Preparer.rendre();
  const champs = /** @type {(keyof Creneau)[]} */ (["debut", "fin", "parallele"]),
    garder = (/** @type {Creneau} */ x) =>
      Object.fromEntries(champs.filter(champ => x[champ] !== undefined).map(champ => [champ, x[champ]]));
  /** Ferme le menu quand on clique ailleurs. */
  const ailleurs = (/** @type {Creneau} */ creneau) => {
    const copie = /** @type {Partial<Creneau>} */ ({ ...creneau });
    delete copie.id;
    champs.forEach(champ => delete copie[champ]);
    return copie;
  };
  if (cible.indexColonne === geste.indexColonne) {
    const plan = structuredClone(colonneSource.lire());
    let message;
    if (cible.cote) {
      const rangee = Creneaux.rangees(plan).find(rangee => /** @type {number[]} */ (rangee.k).includes(cible.i));
      if (!rangee || rangee.pause) return Preparer.rendre();
      Creneaux.aCote(plan, geste.i, rangee);
      message = html`« ${creneau.titre} » en même temps que « ${second.titre} »`;
    } else {
      Creneaux.echanger(plan, geste.i, cible.i);
      message = html`« ${creneau.titre} » et « ${second.titre} » ont échangé leurs horaires`;
    }
    return colonneSource.ecrire(Creneaux.normaliser(plan), message);
  }
  const listeSource = structuredClone(colonneSource.lire()),
    listeCible = structuredClone(colonneCible.lire());
  let message;
  if (cible.cote) {
    const rangee = Creneaux.rangees(listeCible).find(rangee => /** @type {number[]} */ (rangee.k).includes(cible.i));
    if (!rangee || rangee.pause) return Preparer.rendre();
    const n = ailleurs(creneau);
    listeCible.push(/** @type {Creneau} */ (n)); // ses horaires lui viennent de Creneaux.aCote, juste après
    Creneaux.aCote(listeCible, listeCible.length - 1, rangee);
    listeSource.splice(geste.i, 1);
    message = html`« ${creneau.titre} » : ${colonneCible.nomJour}, en même temps que « ${second.titre} »`;
  } else {
    listeSource[geste.i] = /** @type {Creneau} */ ({ ...ailleurs(second), ...garder(creneau) });
    listeCible[cible.i] = /** @type {Creneau} */ ({ ...ailleurs(creneau), ...garder(second) });
    message = html`« ${creneau.titre} » (${colonneCible.nomJour}) et « ${second.titre} » ont échangé leur jour`;
  }
  await Annuler.lot(Annuler.texte(message), async () => {
    await colonneCible.ecrire(Creneaux.normaliser(listeCible), message);
    await colonneSource.ecrire(Creneaux.normaliser(listeSource), message);
  });
}
/** Une activité de l'année (en fond, sous une période particulière) reprise dans la période, à modifier (edt-periodes.js).
 *  @param {GrilleEntiere} grille la grille entière @param {number} numeroColonne @param {number} fin le rang de l'activité de fond */
function reprendreDuFond(grille, numeroColonne, fin) {
  const colonne = grille.colonnes[numeroColonne],
    creneau = colonne?.fond?.[fin];
  if (!creneau || creneau.type === "pause") return;
  /* on garde l'horaire, la matière et le niveau ; la description et les documents de l'activité remplacée n'en sont pas */
  const plan = structuredClone(colonne.lire()),
    id = Creneaux.nouvelId(),
    copie = /** @type {Creneau} */ ({ ...structuredClone(creneau), id });
  /** @type {("contenu" | "variante" | "detail" | "ressources" | "compte")[]} */ ([
    "contenu",
    "variante",
    "detail",
    "ressources",
    "compte",
  ]).forEach(champ => delete copie[champ]);
  plan.push(copie);
  grille.selection = { cle: colonne.cle, id, nouveau: true };
  colonne.ecrire(Creneaux.normaliser(plan), html`« ${creneau.titre} » remplacé pendant la période`);
}
/** « + » d'un jour : une activité de 30 minutes à la fin du jour ; « + » d'une colonne de niveau (cours double) : à la
 *  fin de cette colonne.
 *  @param {GrilleEntiere} grille la grille entière @param {number} numeroColonne @param {string | null} [niveau] */
function ajouterEnFin(grille, numeroColonne, niveau = null) {
  const colonne = grille.colonnes[numeroColonne];
  if (!colonne) return;
  const plan = structuredClone(colonne.lire());
  const der = plan
      .filter(creneau => creneau?.fin && (!niveau || !creneau.niveau || creneau.niveau === niveau))
      .reduce((somme, creneau) => Math.max(somme, minutesDepuisMinuit(creneau.fin)), 0),
    debut = der || 8 * 60 + 30;
  const id = Creneaux.nouvelId();
  plan.push({
    id,
    debut: heureVers(debut),
    fin: heureVers(Math.min(debut + 30, 23 * 60 + 55)),
    titre: "Nouvelle activité",
    type: "rituel",
    icone: "etoile",
    ...(niveau ? { niveau } : {}),
  });
  grille.selection = { cle: colonne.cle, id, nouveau: true };
  colonne.ecrire(Creneaux.normaliser(plan), `Nouvelle activité${niveau ? " du " + niveau : ""} à ${heureTexte(debut)}`);
}
/** Le menu des colonnes de l'emploi du temps : une colonne par niveau de la classe ; en ajouter ou en retirer change les
 *  niveaux de la classe, par la configuration de la classe (journee/configuration-classe.js : Glacis propose les
 *  réglages utiles, à cocher). Rien n'est effacé : les activités d'un niveau retiré restent dans l'emploi du temps.
 *  @param {HTMLElement} bouton le bouton sous lequel s'ouvre le menu */
function menuDesColonnes(bouton) {
  document.querySelector(".grilleMenuColonnes")?.remove();
  const niveauxActuels = niveauxClasse(),
    fenetreMenu = el(
      "div",
      { class: "navMenu grilleMenuColonnes", role: "menu" },
      html`<div class="grilleTitreMenuColonnes">Colonnes : ${niveauxActuels.join(" · ")}</div>${
        niveauxActuels.length < 3
          ? html`${NIVEAUX.filter(niveau => !niveauxActuels.includes(niveau)).map(
              niveau =>
                html`<button type="button" role="menuitem" data-add="${niveau}">${svg("ajouter")}Ajouter la colonne ${niveau}</button>`
            )}`
          : html`<div class="small grilleTitreMenuColonnes">Trois colonnes au plus (cours triple).</div>`
      }${
        niveauxActuels.length > 1
          ? html`${niveauxActuels.map(
              niveau =>
                html`<button type="button" role="menuitem" data-ret="${niveau}">${svg("fermer")}Retirer la colonne ${niveau}</button>`
            )}`
          : ""
      }`
    );
  document.body.append(fenetreMenu);
  const rect = bouton.getBoundingClientRect();
  fenetreMenu.style.left = Math.max(4, Math.min(rect.left, innerWidth - fenetreMenu.offsetWidth - 4)) + "px";
  fenetreMenu.style.top = Math.min(rect.bottom + 6, innerHeight - fenetreMenu.offsetHeight - 4) + "px";
  /** Ferme le menu (au clic ailleurs, ou sans évènement quand un choix est fait). @param {Event} [evenement] */
  const fermer = evenement => {
    if (!evenement || !fenetreMenu.contains(/** @type {Node} */ (evenement.target))) {
      fenetreMenu.remove();
      removeEventListener("pointerdown", fermer, true);
    }
  };
  setTimeout(() => addEventListener("pointerdown", fermer, true), 0);
  fenetreMenu.querySelectorAll("[data-add],[data-ret]").forEach(
    second =>
      (second.onclick = async () => {
        fermer();
        const niveaux = second.dataset.add
          ? NIVEAUX.filter(niveau => niveau === second.dataset.add || niveauxActuels.includes(niveau))
          : niveauxActuels.filter(niveau => niveau !== second.dataset.ret);
        if (await ConfigClasse.proposer(niveaux)) Preparer.rendre();
      })
  );
  fenetreMenu.querySelector("button")?.focus({ preventScroll: true });
}
/** Un clic dans un créneau vide : une activité à cette heure (30 minutes, ou jusqu'à la suivante).
 *  @param {GrilleEntiere} grille la grille entière @param {number} numeroColonne @param {number} positionY @param {number} niveauFixe */
function ajouterAuClic(grille, numeroColonne, positionY, niveauFixe) {
  const colonne = grille.colonnes[numeroColonne],
    niveaux = niveauxClasse(),
    minutes = grille.pas(grille.L.minutes(positionY)),
    plan = structuredClone(colonne.lire());
  const occupe = (/** @type {Creneau} */ x) =>
    x?.debut && x.fin && minutesDepuisMinuit(x.debut) <= minutes && minutes < minutesDepuisMinuit(x.fin);
  if (plan.some(creneau => occupe(creneau) && !creneau.niveau)) return;
  /* cours double : un clic dans une colonne crée une activité de ce niveau (« Toute la classe » se choisit dans le panneau) */
  const niveau =
    niveaux.length > 1
      ? niveaux[Math.min(niveaux.length - 1, Math.max(0, Math.floor(niveauFixe * niveaux.length)))]
      : null;
  if (niveau && plan.some(creneau => occupe(creneau) && creneau.niveau === niveau)) return;
  /* un trou d'une heure au plus est rempli en entier ; sinon 30 minutes à partir de l'heure cliquée */
  const fil = plan.filter(
    creneau => creneau?.debut && creneau.fin && (!niveau || !creneau.niveau || creneau.niveau === niveau)
  );
  const avant = fil
      .filter(creneau => minutesDepuisMinuit(creneau.fin) <= minutes)
      .reduce((meilleur, creneau) => Math.max(meilleur, minutesDepuisMinuit(creneau.fin)), -1),
    apres = fil
      .filter(creneau => minutesDepuisMinuit(creneau.debut) > minutes)
      .reduce((meilleur, creneau) => Math.min(meilleur, minutesDepuisMinuit(creneau.debut)), 24 * 60);
  let debut = minutes,
    fin = Math.min(minutes + 30, apres);
  if (avant >= 0 && apres < 24 * 60 && apres - avant <= 60) {
    debut = avant;
    fin = apres;
  }
  if (fin - debut < grille.PAS) return;
  const id = Creneaux.nouvelId();
  plan.push({
    id,
    debut: heureVers(debut),
    fin: heureVers(fin),
    titre: "Nouvelle activité",
    type: "rituel",
    icone: "etoile",
    ...(niveau ? { niveau } : {}),
  });
  grille.selection = { cle: colonne.cle, id, nouveau: true };
  colonne.ecrire(Creneaux.normaliser(plan), `Nouvelle activité à ${heureTexte(debut)}`);
}

export { lacherSurActivite, reprendreDuFond, ajouterEnFin, menuDesColonnes, ajouterAuClic };
