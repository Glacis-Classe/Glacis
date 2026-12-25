/* Grille horaire de Préparer, le panneau d'une activité : le branchement de ses champs et de ses boutons (titre, matière,
   horaires, niveau et documents, textes, semaines A et B, domaine, en même temps, scinder, fusionner, retirer).
   Couche : fonctions (preparer/). Fonctions libres : la grille (EdtGrille) et le contexte du panneau
   (edt-grille-panneau.js) sont les arguments ; emploie Annuler, Creneaux (journee/glisser-creneaux.js) et Ressources.
   Données : écrit par la colonne de l'activité (ecrire(nv, msg), preparer/ma-journee.js) ; une matière créée passe par
     edt-grille-matiere.js ; lit et écrit reglages/preferences.json, section « edtDecaler » (par Prefs).
   Accroches : aucune.
   Pourquoi ainsi : sorti de edt-grille-panneau.js pour tenir le plafond de taille de ce fichier. */
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { devinerType, typesActivites } from "../journee/edt-modele.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { momentsDUnePartie, momentsReunis } from "../journee/reglages-de-la-presence.js";
import { Visu } from "../journee/visualisation.js";
import { Annuler } from "./annuler.js";
import { EditionDesCreneaux } from "./edition-creneaux.js";
import { nouvelleMatiere } from "./edt-grille-matiere.js";
import { Ressources } from "./ressources.js";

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

/** Le titre ; une activité tout juste créée reçoit le curseur.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherTitre(grille, contexte) {
  const { panneau, selection: selection, actuel, maj } = contexte;
  /* une activité tout juste créée : le curseur va au titre (vide). « nouveau » ne s'éteint qu'une fois le curseur
   vraiment donné : si le panneau est reconstruit avant (deux dessins rapprochés), le suivant le redonne. */
  const champTitre = /** @type {HTMLInputElement} */ ($("#grilleTitre", panneau));
  if (selection.nouveau)
    setTimeout(() => {
      const champTitre = /** @type {HTMLInputElement | null} */ ($("#grilleTitre"));
      if (!champTitre || grille.selection !== selection || !selection.nouveau) return;
      selection.nouveau = false;
      champTitre.focus();
      champTitre.select();
    }, 30);
  /** Enregistre le titre saisi. */
  const titre = () => {
    const texte = champTitre.value.trim();
    if (texte && texte !== actuel().titre)
      maj(
        x => {
          x.titre = texte;
          if (!x.modifType) {
            const typeDevine = devinerType(texte);
            x.type = typeDevine.type;
            x.icone = typeDevine.icone;
          }
        },
        html`« ${texte} » renommé`
      );
  };
  champTitre.addEventListener("change", titre);
  champTitre.addEventListener("keydown", evenement => {
    if (evenement.key === "Enter") {
      evenement.preventDefault();
      champTitre.blur();
    }
  });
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
            x => {
              x.type = k;
              x.icone = types[k]?.icone || "etoile";
              x.modifType = true;
            },
            html`« ${creneau.titre} » : ${types[k]?.nom || k}`
          );
      })
  );
  $("[data-mt-nv]", panneau)?.addEventListener("click", async () => {
    const k = await nouvelleMatiere();
    if (k)
      Annuler.lot(`Nouvelle matière « ${typesActivites()[k]?.nom} »`, () =>
        maj(x => {
          x.type = k;
          x.icone = typesActivites()[k]?.icone || "etoile";
          x.modifType = true;
        })
      );
  });
}
/** Les horaires (une pause reste entre ses voisines) et « Décaler la suite ».
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherHeures(grille, contexte) {
  const { panneau, creneau, i, colonne: colonne, maj } = contexte;
  /** Enregistre les heures saisies. */
  const heures = () => {
    const debut = /** @type {HTMLInputElement} */ ($("#grilleDebut", panneau)).value,
      fin = /** @type {HTMLInputElement} */ ($("#grilleFin", panneau)).value;
    if (!debut || !fin || (debut === creneau.debut && fin === creneau.fin)) return;
    if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
      return toast("L'heure de fin doit être après l'heure de début.", "warn");
    if (creneau.type === "pause") {
      const copie = structuredClone(colonne.lire()),
        k = copie.findIndex(autreCreneau => autreCreneau?.id && autreCreneau.id === creneau.id);
      if (!Creneaux.bougerPause(copie, k >= 0 ? k : i, minutesDepuisMinuit(debut), minutesDepuisMinuit(fin))) {
        toast(
          html`« ${creneau.titre} » ne peut pas aller de ${heureTexte(minutesDepuisMinuit(debut))} à ${heureTexte(minutesDepuisMinuit(fin))} : elle recouvrirait une activité.`,
          "warn"
        );
        return grille.panneau();
      }
      return colonne.ecrire(
        copie,
        html`« ${creneau.titre} » : ${heureTexte(minutesDepuisMinuit(debut))} – ${heureTexte(minutesDepuisMinuit(fin))}`
      );
    }
    maj(
      (x, copie) => {
        const finMinutes = minutesDepuisMinuit(x.fin),
          debutTexte = x.debut;
        x.debut = debut;
        x.fin = fin;
        if (grille.decaler() && debut === debutTexte && minutesDepuisMinuit(fin) !== finMinutes)
          grille.decalerSuite(copie, x, finMinutes, minutesDepuisMinuit(fin) - finMinutes);
      },
      html`« ${creneau.titre} » : ${heureTexte(minutesDepuisMinuit(debut))} – ${heureTexte(minutesDepuisMinuit(fin))}`
    );
  };
  grille.saisieHeures($(".grilleChampHeures", panneau), heures);
  if ($("#grilleDecaler", panneau))
    elementExige("#grilleDecaler", panneau).onchange = evenement => {
      Prefs.ecrire({ edtDecaler: /** @type {HTMLInputElement} */ (evenement.target).checked });
    };
}
/** Le niveau (cours double), la description et les documents joints.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherNiveauDocuments(grille, contexte) {
  const { panneau, creneau, i, colonne: colonne, actuel, maj } = contexte;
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
    if (texte !== (actuel().detail || ""))
      maj(
        x => {
          if (texte) x.detail = texte;
          else delete x.detail;
        },
        html`Description de « ${creneau.titre} »`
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
  panneau
    .querySelectorAll("[data-ressource-retirer]")
    .forEach(
      bouton =>
        (bouton.onclick = () =>
          Ressources.retirerA(
            () => colonne.lire(),
            colonne.ecrire,
            i,
            +(/** @type {string} */ (bouton.dataset.ressourceRetirer))
          ))
    );
  // « Joindre » : choisir le type de document à ajouter à l'activité
  $("[data-joindre]", panneau)?.addEventListener("click", evenement =>
    EditionDesCreneaux.joindre(/** @type {HTMLElement} */ (evenement.currentTarget), (/** @type {string} */ type) =>
      Ressources.ajouterA(() => colonne.lire(), colonne.ecrire, i, type)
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
      if (texte !== (actuel()[k] || ""))
        maj(
          x => {
            if (texte) x[k] = texte;
            else delete x[k];
          },
          html`${nom} de « ${creneau.titre} »${k === "contenu" ? "" : html` : ${texte || "aucun"}`}`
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
  // semaine B : cocher = une autre activité (partant du titre, du type et de l'icône actuels) ; décocher = la même chaque semaine
  $("#grilleSemaineBActive", panneau)?.addEventListener("change", evenement =>
    maj(
      x => {
        if (/** @type {HTMLInputElement} */ (evenement.target).checked)
          x.enSemaineB = { titre: x.titre, type: x.type, icone: x.icone };
        else delete x.enSemaineB;
      },
      /** @type {HTMLInputElement} */ (evenement.target).checked
        ? html`« ${creneau.titre} » : une autre activité en semaine B`
        : html`« ${creneau.titre} » : la même activité chaque semaine`
    )
  );
  // titre de la semaine B : le type et l'icône sont devinés d'après le titre, tant qu'on ne les a pas choisis soi-même (modifType)
  $("#grilleSemaineBTitre", panneau)?.addEventListener("change", evenement => {
    const texte = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
    if (!texte || texte === actuel().enSemaineB?.titre) return;
    maj(
      x => {
        x.enSemaineB = { ...(x.enSemaineB || {}), titre: texte };
        if (!x.enSemaineB.modifType) {
          const typeDevine = devinerType(texte);
          x.enSemaineB.type = typeDevine.type;
          x.enSemaineB.icone = typeDevine.icone;
        }
      },
      html`Semaine B : « ${texte} »`
    );
  });
  // Entrée quitte le champ, ce qui enregistre le titre
  $("#grilleSemaineBTitre", panneau)?.addEventListener("keydown", evenement => {
    if (evenement.key === "Enter") {
      evenement.preventDefault();
      /** @type {HTMLElement} */ (evenement.target).blur();
    }
  });
  // type choisi à la main : modifType empêche de le deviner de nouveau ensuite
  $("#grilleSemaineBMatiere", panneau)?.addEventListener("change", evenement => {
    const k = /** @type {HTMLSelectElement} */ (evenement.target).value;
    maj(
      x => {
        x.enSemaineB = { ...(x.enSemaineB || {}), type: k, icone: types[k]?.icone || "etoile", modifType: true };
      },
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
/** « En même temps », scinder, fusionner avec la suivante, retirer.
 *  @param {GrilleEntiere} grille la grille entière @param {ContextePanneau} contexte */
function brancherBoutons(grille, contexte) {
  const { panneau, creneau, i, colonne: colonne, maj, deb, duree, suivante } = contexte;
  // « En même temps » : une nouvelle activité posée à côté de celle-ci, sur la même plage
  $("[data-autre-activite-b]", panneau)?.addEventListener("click", () => {
    const copie = structuredClone(colonne.lire()),
      k = copie.findIndex(autreCreneau => autreCreneau?.id && autreCreneau.id === creneau.id),
      id = Creneaux.nouvelId();
    copie.push({
      id,
      debut: creneau.debut,
      fin: creneau.fin,
      titre: "Nouvelle activité",
      type: "rituel",
      icone: "etoile",
    });
    const ressource = Creneaux.rangees(copie).find(rangee =>
      /** @type {number[]} */ (rangee.k).includes(k >= 0 ? k : i)
    );
    if (ressource) Creneaux.aCote(copie, copie.length - 1, ressource);
    grille.selection = { cle: colonne.cle, id, nouveau: true };
    colonne.ecrire(Creneaux.normaliser(copie), html`Nouvelle activité en même temps que « ${creneau.titre} »`);
  });
  // scinder : l'activité est coupée en deux au milieu de sa durée (arrondi au pas de la grille)
  elementExige("[data-scinder]", panneau).onclick = () =>
    maj(
      (x, copie) => {
        const milieu = grille.pas(deb + duree / 2),
          y = structuredClone(x);
        delete y.id;
        x.enseignant = momentsDUnePartie(creneau, 0, milieu - deb);
        y.enseignant = momentsDUnePartie(creneau, milieu - deb, duree);
        x.fin = y.debut = heureVers(milieu);
        copie.push(y);
      },
      html`« ${creneau.titre} » scindé`
    );
  // réunir avec la suivante : la suivante disparaît et l'activité finit à l'heure où elle finissait
  elementExige("[data-fusionner]", panneau).onclick = () =>
    maj(
      (x, copie) => {
        const k = copie.findIndex(creneau => creneau?.id && creneau.id === suivante?.id);
        if (k < 0) return;
        x.enseignant = momentsReunis(x, copie[k]);
        x.fin = copie[k].fin;
        copie.splice(k, 1);
      },
      html`« ${creneau.titre} » et « ${suivante?.titre || ""} » réunis`
    );
  // retirer l'activité, puis fermer le panneau
  elementExige("[data-retirer-creneau]", panneau).onclick = () => {
    const copie = structuredClone(colonne.lire()),
      k = copie.findIndex(autreCreneau => autreCreneau?.id && autreCreneau.id === creneau.id);
    copie.splice(k >= 0 ? k : i, 1);
    grille.fermer();
    colonne.ecrire(Creneaux.normaliser(copie), html`« ${creneau.titre} » retiré`);
  };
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
