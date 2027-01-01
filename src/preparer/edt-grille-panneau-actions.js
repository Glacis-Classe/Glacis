/* Grille horaire de Préparer, le panneau d'une activité : le branchement de ses champs et de ses boutons (titre, matière,
   horaires, niveau et documents, textes, semaines A et B, domaine, en même temps, scinder, fusionner, retirer).
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) et le contexte du panneau
   (edt-grille-panneau.js) sont les arguments, dont « maj », qui retrouve l'activité avant de la changer ; emploie Annuler,
   Creneaux (journee/glisser-creneaux.js) et Ressources.
   Données : écrit par la colonne de l'activité (ecrire(nv, msg), preparer/ma-journee.js) ; une matière créée passe par
     edt-grille-matiere.js ; lit et écrit reglages/preferences.json, section « edtDecaler » (par Prefs).
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-panneau.js pour tenir le plafond de taille de ce fichier. */
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { heureTexte, heureVers, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { rangPourUnGeste } from "../journee/activite-affichee.js";
import { devinerType, typesActivites } from "../journee/edt-modele.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { changerLaMatiere, pictogrammeChoisi } from "../journee/pictogramme-du-creneau.js";
import { momentsDUnePartie, momentsReunis } from "../journee/reglages-de-la-presence.js";
import { Visu } from "../journee/visualisation.js";
import { Annuler } from "./annuler.js";
import { EditionDesCreneaux } from "./edition-creneaux.js";
import { activiteConnue, peutEcrire, telleQueConnue } from "./edt-grille-ecriture.js";
import { nouvelleMatiere } from "./edt-grille-matiere.js";
import { brancherLesHeures } from "./edt-grille-panneau-heures.js";
import { detacher, Ressources } from "./ressources.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").GrilleEntiere} GrilleEntiere */
/** @typedef {import("./edt-grille.js").Ressource} Ressource */
/** @typedef {import("./edt-grille-panneau.js").ContextePanneau} ContextePanneau */

/** la fin du message d'annulation : où compte maintenant l'activité
 *  @param {string} valeur @returns {string} */
function compteDuDomaine(valeur) {
  if (valeur === "sci") return "en sciences";
  if (valeur === "hge") return "en histoire, géographie, EMC";
  if (valeur === "moitie") return "pour moitié dans chaque domaine";
  return "selon son titre";
}

/** Un nouveau titre, et la matière qu'il dit tant qu'on ne l'a pas choisie soi-même (modifType).
 *  @param {{modifType?: boolean}} activite @param {string} titre */
const avecCeTitre = (activite, titre) => (activite.modifType ? { titre } : { titre, type: devinerType(titre) });

/** Le titre ; une activité tout juste créée reçoit le curseur.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherTitre(grille, contexte) {
  const { panneau, selection: selection, actuel, maj } = contexte;
  /* une activité tout juste créée : le curseur va une fois au titre, qui reste vide tant qu'elle n'a pas de nom à elle. Si le
     panneau est reconstruit avant (deux dessins rapprochés), le suivant donne le curseur. */
  const champTitre = /** @type {HTMLInputElement} */ ($("#grilleTitre", panneau));
  if (selection.nouveau && !selection.curseurDonne)
    setTimeout(() => {
      const champTitre = /** @type {HTMLInputElement | null} */ ($("#grilleTitre"));
      if (!champTitre || grille.selection !== selection || selection.curseurDonne) return;
      selection.curseurDonne = true;
      champTitre.focus();
      champTitre.select();
    }, 30);
  /** Enregistre le titre saisi. */
  const titre = () => {
    const texte = champTitre.value.trim();
    if (texte && texte !== actuel()?.titre)
      maj(x => changerLaMatiere(x, avecCeTitre(x, texte)), html`« ${texte} » renommé`, { champ: "Titre", texte });
  };
  // Entrée enregistre aussi (évènement « change ») sans quitter le champ : la suite de la frappe partirait en raccourcis
  champTitre.addEventListener("change", titre);
}
/** La matière, et « Nouvelle matière ».
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherMatieres(grille, contexte) {
  const { panneau, creneau, T: types, maj } = contexte;
  panneau.querySelectorAll("[data-matiere]").forEach(
    bouton =>
      (bouton.onclick = () => {
        const k = /** @type {string} */ (bouton.dataset.matiere);
        if (k !== creneau.type)
          maj(
            x => changerLaMatiere(x, { type: k, modifType: true }),
            html`« ${creneau.titre} » : ${types[k]?.nom || k}`
          );
      })
  );
  $("[data-mt-nv]", panneau)?.addEventListener("click", async () => {
    const k = await nouvelleMatiere();
    if (k)
      Annuler.lot(`Nouvelle matière « ${typesActivites()[k]?.nom} »`, () =>
        maj(x => changerLaMatiere(x, { type: k, modifType: true }))
      );
  });
}
/** Les heures d'une activité (« 10:15 »). @typedef {{debut: string, fin: string}} Horaire */
/** Le début et la fin, comme on les nomme à l'écran. @type {["debut" | "fin", string][]} */
const BORNES = [
  ["debut", "le début"],
  ["fin", "la fin"],
];
/** Vrai si une seule heure est tapée ici alors que les deux ont changé depuis : un autre poste a déplacé l'activité. L'heure
 *  tapée, prise avec la nouvelle, ferait un horaire que personne n'a voulu (10 h 20 à 15 h 15).
 *  @param {Horaire} maintenant @param {Horaire} connues celles que le panneau montrait @param {Partial<Horaire>} changees */
const deplaceeAilleurs = (maintenant, connues, changees) =>
  Object.keys(changees).length === 1 && BORNES.every(([borne]) => maintenant[borne] !== connues[borne]);
/** Écrit les heures changées dans le panneau, avec l'autre heure telle qu'elle est maintenant : un autre poste a pu la changer
 *  pendant la saisie. Rien ne s'écrit si elles ne vont plus ensemble, ou si l'activité a été déplacée. @param {GrilleEntiere} grille @param {Creneau} activite
 *  @param {Creneau[]} copie sa liste @param {Partial<Horaire>} changees celles tapées ici @param {Horaire} connues celles que
 *  le panneau montrait @returns {boolean} faux : rien n'a changé, et l'écran a dit pourquoi */
function ecrireLesHeures(grille, activite, copie, changees, connues) {
  const avant = { debut: activite.debut, fin: activite.fin },
    voulues = { ...avant, ...changees },
    [debut, fin] = [voulues.debut, voulues.fin].map(minutesDepuisMinuit),
    entre = (/** @type {Horaire} */ horaire) =>
      [horaire.debut, horaire.fin].map(heure => heureTexte(minutesDepuisMinuit(heure))).join(" à ");
  if (fin <= debut || deplaceeAilleurs(avant, connues, changees)) {
    toast(
      html`« ${activite.titre} » va maintenant de ${entre(avant)}, sans doute à cause d'un autre poste : l'heure que vous avez \
tapée ne va plus avec, elle n'est pas enregistrée.`,
      "warn"
    );
    return false;
  }
  if (activite.type === "pause") {
    if (!Creneaux.bougerPause(copie, copie.indexOf(activite), debut, fin)) {
      toast(
        html`« ${activite.titre} » ne peut pas aller de ${entre(voulues)} : elle recouvrirait une activité.`,
        "warn"
      );
      return false;
    }
  } else {
    const ancienneFin = minutesDepuisMinuit(avant.fin);
    Object.assign(activite, voulues);
    if (grille.decaler() && !changees.debut && fin !== ancienneFin)
      grille.decalerSuite(copie, activite, ancienneFin, fin - ancienneFin);
  }
  for (const [borne, nom] of BORNES)
    if (changees[borne] && ![connues[borne], changees[borne]].includes(avant[borne]))
      toast(
        html`« ${activite.titre} » : un autre poste avait mis ${nom} à ${heureTexte(minutesDepuisMinuit(avant[borne]))}. Votre heure la remplace.`,
        "warn"
      );
  return true;
}
/** Les horaires (une pause reste entre ses voisines) et « Décaler la suite ».
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherHeures(grille, contexte) {
  const { panneau, maj } = contexte;
  brancherLesHeures(panneau, {
    connues: () => activiteConnue(contexte),
    /* n'écrit que l'heure changée ici : l'autre a pu changer sur un autre poste */
    enregistrer: tapees => {
      const connue = activiteConnue(contexte),
        changees = Object.fromEntries(
          BORNES.filter(([borne]) => tapees[borne] !== connue[borne]).map(([borne]) => [borne, tapees[borne]])
        );
      if (!Object.keys(changees).length) return;
      maj(
        (activite, copie) => ecrireLesHeures(grille, activite, copie, changees, connue),
        activite => html`« ${activite.titre} » : ${plage(activite)}`
      );
    },
  });
  if ($("#grilleDecaler", panneau))
    elementExige("#grilleDecaler", panneau).onchange = evenement => {
      Prefs.ecrire({ edtDecaler: /** @type {HTMLInputElement} */ (evenement.target).checked });
    };
}
/** Le niveau (cours double), la description et les documents joints.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherNiveauDocuments(grille, contexte) {
  const { panneau, creneau, colonne, actuel, maj } = contexte;
  // niveau de l'activité : un niveau précis (elle n'est alors plus « en parallèle »), ou toute la classe
  panneau.querySelectorAll("[data-niveau]").forEach(
    bouton =>
      (bouton.onclick = () => {
        const valeur = /** @type {string} */ (bouton.dataset.niveau);
        if (valeur !== (creneau.niveau || ""))
          maj(
            x => {
              if (valeur) {
                // ses moments avec l'enseignant la suivent dans son nouveau niveau
                const moments = x.enseignant?.[x.niveau || valeur];
                if (moments) x.enseignant = { [valeur]: moments };
                x.niveau = valeur;
                delete x.parallele;
              } else delete x.niveau;
            },
            html`« ${creneau.titre} » : ${valeur || "toute la classe"}`
          );
      })
  );
  // description : enregistrée au changement, effacée si le champ est vide
  elementExige("#grilleDescription", panneau).addEventListener("change", evenement => {
    const texte = /** @type {HTMLTextAreaElement} */ (evenement.target).value.trim();
    if (texte !== (actuel()?.detail || ""))
      maj(
        x => {
          if (texte) x.detail = texte;
          else delete x.detail;
        },
        html`Description de « ${creneau.titre} »`,
        { champ: "Description", texte }
      );
  });
  // documents joints : ouvrir un document, ou le retirer de l'activité
  panneau
    .querySelectorAll("[data-ressource-ouvrir]")
    .forEach(
      bouton =>
        (bouton.onclick = () =>
          Visu.ouvrir(
            /** @type {Ressource[]} */ (creneau.ressources)[+(/** @type {string} */ (bouton.dataset.ressourceOuvrir))],
            creneau
          ))
    );
  panneau.querySelectorAll("[data-ressource-retirer]").forEach(
    bouton =>
      (bouton.onclick = () => {
        const jointe = creneau.ressources?.[+(/** @type {string} */ (bouton.dataset.ressourceRetirer))];
        return jointe && maj(activite => detacher(activite, jointe));
      })
  );
  // « Joindre » : choisir le type de document à ajouter à l'activité
  $("[data-joindre]", panneau)?.addEventListener("click", evenement =>
    EditionDesCreneaux.joindre(
      /** @type {HTMLElement} */ (evenement.currentTarget),
      async (/** @type {string} */ type) => {
        // le code avant le choix : le document choisi s'écrit aussitôt dans l'activité telle qu'elle est alors
        if (await peutEcrire([colonne]))
          return Ressources.ajouterA(() => colonne.lire(), colonne.ecrire, creneau, type);
      }
    )
  );
}
/** Lieu, intervenant, séance du jour et matériel.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherTextes(grille, contexte) {
  const { panneau, creneau, actuel, maj } = contexte;
  /** Branche un champ de texte du panneau. */
  const texte = (
    /** @type {string} */ id,
    /** @type {"lieu" | "intervenant" | "contenu" | "materiel"} */ k,
    /** @type {string} */ nom
  ) =>
    $(id, panneau)?.addEventListener("change", evenement => {
      const texte = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
      if (texte !== (actuel()?.[k] || ""))
        maj(
          x => {
            if (texte) x[k] = texte;
            else delete x[k];
          },
          html`${nom} de « ${creneau.titre} »${k === "contenu" ? "" : html` : ${texte || "aucun"}`}`,
          { champ: nom, texte }
        );
    });
  texte("#grilleLieu", "lieu", "Lieu");
  texte("#grilleIntervenant", "intervenant", "Intervenant");
  texte("#grilleSeanceDuJour", "contenu", "Séance du jour");
  texte("#grilleMateriel", "materiel", "Matériel");
}
/** Les semaines A et B.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherSemaineB(grille, contexte) {
  const { panneau, creneau, T: types, actuel, maj } = contexte;
  // semaine B : cocher = une autre activité (partant du titre, du type et du pictogramme choisi) ; décocher = la même chaque semaine
  $("#grilleSemaineBActive", panneau)?.addEventListener("change", evenement =>
    maj(
      x => {
        if (/** @type {HTMLInputElement} */ (evenement.target).checked)
          x.enSemaineB = { titre: x.titre, type: x.type, icone: pictogrammeChoisi(x) || undefined };
        else delete x.enSemaineB;
      },
      /** @type {HTMLInputElement} */ (evenement.target).checked
        ? html`« ${creneau.titre} » : une autre activité en semaine B`
        : html`« ${creneau.titre} » : la même activité chaque semaine`
    )
  );
  // titre de la semaine B : le type est deviné d'après le titre, tant qu'on ne l'a pas choisi soi-même (modifType)
  $("#grilleSemaineBTitre", panneau)?.addEventListener("change", evenement => {
    const texte = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
    if (!texte || texte === actuel()?.enSemaineB?.titre) return;
    maj(
      x => changerLaMatiere((x.enSemaineB ||= {}), avecCeTitre(x.enSemaineB, texte)),
      html`Semaine B : « ${texte} »`,
      { champ: "Activité de la semaine B", texte }
    );
  });
  // type choisi à la main : modifType empêche de le deviner de nouveau ensuite
  $("#grilleSemaineBMatiere", panneau)?.addEventListener("change", evenement => {
    const k = /** @type {HTMLSelectElement} */ (evenement.target).value;
    maj(
      x => changerLaMatiere((x.enSemaineB ||= {}), { type: k, modifType: true }),
      html`Semaine B : ${types[k]?.nom || k}`
    );
  });
}
/** Le domaine de « Questionner le monde » et le rituel rattaché.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherDomaine(grille, contexte) {
  const { panneau, creneau, T: types, maj } = contexte;
  panneau.querySelectorAll("[data-dom]").forEach(
    bouton =>
      (bouton.onclick = () => {
        const valeur = /** @type {string} */ (bouton.dataset.dom);
        if (valeur !== (creneau.domaine || ""))
          maj(
            x => {
              if (valeur) x.domaine = valeur;
              else delete x.domaine;
            },
            html`« ${creneau.titre} » compte ${compteDuDomaine(valeur)}`
          );
      })
  );
  $("#grilleRituelRattache", panneau)?.addEventListener("change", evenement => {
    const k = /** @type {HTMLSelectElement} */ (evenement.target).value;
    maj(
      x => {
        if (k) x.compte = k;
        else delete x.compte;
      },
      k ? html`« ${creneau.titre} » compte en ${types[k].nom}` : html`« ${creneau.titre} » n'est plus rattaché`
    );
  });
}
/** Un double-clic est un seul geste : le premier clic redessine le panneau, et le second tomberait sur le même bouton, neuf.
 *  @param {MouseEvent} evenement */
const estUnPremierClic = evenement => evenement.detail < 2;
/** « En même temps », scinder, fusionner avec la suivante, retirer.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherBoutons(grille, contexte) {
  const { panneau, creneau, colonne, maj, suivante } = contexte;
  // « En même temps » : une nouvelle activité posée à côté de celle-ci, sur la même plage
  $("[data-autre-activite-b]", panneau)?.addEventListener(
    "click",
    evenement =>
      estUnPremierClic(evenement) &&
      maj(
        (activite, copie) => {
          const id = Creneaux.nouvelId(),
            { debut, fin } = activite;
          copie.push({ id, debut, fin, titre: "Nouvelle activité", type: "rituel", icone: "etoile" });
          const rangDeLaPremiere = copie.indexOf(activite),
            rangee = Creneaux.rangees(copie).find(ligne =>
              /** @type {number[]} */ (ligne.k).includes(rangDeLaPremiere)
            );
          if (rangee) Creneaux.aCote(copie, copie.length - 1, rangee);
          grille.selection = { cle: colonne.cle, id, nouveau: true };
        },
        html`Nouvelle activité en même temps que « ${creneau.titre} »`
      )
  );
  // scinder : l'activité est coupée en deux au milieu de sa durée (arrondi au pas de la grille)
  elementExige("[data-scinder]", panneau).onclick = evenement =>
    estUnPremierClic(evenement) &&
    maj(
      (x, copie) => {
        const debut = minutesDepuisMinuit(x.debut),
          duree = minutesDepuisMinuit(x.fin) - debut,
          milieu = grille.pas(debut + duree / 2),
          entiere = structuredClone(x),
          y = structuredClone(x);
        delete y.id;
        x.enseignant = momentsDUnePartie(entiere, 0, milieu - debut);
        y.enseignant = momentsDUnePartie(entiere, milieu - debut, duree);
        x.fin = y.debut = heureVers(milieu);
        copie.push(y);
      },
      html`« ${creneau.titre} » scindé`,
      { memePlace: true }
    );
  // réunir avec la suivante : la suivante disparaît et l'activité finit à l'heure où elle finissait
  elementExige("[data-fusionner]", panneau).onclick = evenement =>
    estUnPremierClic(evenement) &&
    maj(
      (x, copie) => {
        const k = suivante ? rangPourUnGeste(copie, telleQueConnue(contexte, suivante)) : -1;
        if (k < 0) return false;
        x.enseignant = momentsReunis(x, copie[k]);
        x.fin = copie[k].fin;
        copie.splice(k, 1);
      },
      html`« ${creneau.titre} » et « ${suivante?.titre || ""} » réunis`,
      { memePlace: true }
    );
  // retirer l'activité, puis fermer le panneau
  elementExige("[data-retirer-creneau]", panneau).onclick = () =>
    maj(
      (activite, copie) => {
        copie.splice(copie.indexOf(activite), 1);
        grille.fermer();
      },
      html`« ${creneau.titre} » retiré`
    );
}

export {
  brancherTitre,
  brancherMatieres,
  brancherHeures,
  brancherNiveauDocuments,
  brancherTextes,
  brancherSemaineB,
  brancherDomaine,
  brancherBoutons,
};
