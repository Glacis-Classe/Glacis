/* ÉDITION DIRECTE DES CRÉNEAUX (Préparer : le jour, la semaine, l'emploi du temps)
   Pas de menu à part : on clique sur ce qu'on veut changer, sur la carte même.
   · l'heure          → début et fin ;
   · l'icône          → la matière ;
   · le niveau        → toute la classe ou un niveau (cours double, triple) ;
   · le titre         → le nom de l'activité ;
   · la description   → ce qui se fait en général (emploi du temps) ;
   · petits boutons   → ∥+ une activité en même temps, 📎 joindre, ✕ retirer ;
   · un créneau libre → + une activité à cette heure ; « + Ajouter » en bas d'une journée.
   Chaque carte porte data-ci (son rang dans la liste) ; les zones cliquables portent data-e.
   Couche : fonctions (preparer/). Emploie les listes de créneaux (journee/glisser-creneaux.js), le modèle (types,
     devinerType), le déroulé (couleur), la visualisation (RESS_IC) et les pièces jointes (ressources.js).
   Données : aucune qui lui soit propre ; écrit la liste qu'on lui confie (ecrire).
   Accroches : aucune ; « Le jour » (apres-classe.js) et le panneau de la grille (edt-grille-panneau.js) l'appellent.
   Pourquoi ainsi : seul Préparer l'emploie. Le clic est coupé en deux (cliquer,
     gestes). */
import { $, el, esc } from "../coeur/page.js";
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Creneaux, GlisserC } from "../journee/glisser-creneaux.js";
import { devinerType, typesActivites } from "../journee/edt-modele.js";
import { couleur } from "../journee/deroule.js";
import { RESS_IC } from "../journee/visualisation.js";
import { Ressources } from "./ressources.js";

/* où retrouver une zone redessinée : sa colonne (jour ou date), le bilan de Préparer, sinon la page */
function lieuDeLaZone(zone) {
  const colonneVisee = zone.closest("[data-j], [data-d]");
  if (colonneVisee)
    return colonneVisee.dataset.j ? `[data-j="${colonneVisee.dataset.j}"]` : `[data-d="${colonneVisee.dataset.d}"]`;
  return zone.closest("#apPrep") ? "#apPrep" : "body";
}

/** L'édition d'un clic d'une liste de créneaux (Préparer › Le jour, panneau de la grille) : horaires, matière,
 *  niveau, titre, description, retirer, ajouter, joindre. `EdC.brancher(zone, {lire, ecrire})` branche une zone. */
const EditionDesCreneaux = {
  /* petite bulle d'édition, posée sous l'élément cliqué */
  pop(ancre, html, brancher) {
    document.querySelector(".edPop")?.remove();
    const fenetre = el("div", { class: "edPop" }, html);
    document.body.append(fenetre);
    const rect = ancre.getBoundingClientRect(),
      w = fenetre.offsetWidth,
      h = fenetre.offsetHeight;
    fenetre.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.left)) + "px";
    fenetre.style.top = (rect.bottom + h + 8 > innerHeight ? Math.max(8, rect.top - h - 6) : rect.bottom + 6) + "px";
    const fermer = () => {
      fenetre.remove();
      document.removeEventListener("pointerdown", dehors, true);
    };
    const dehors = evenement => {
      if (!fenetre.contains(evenement.target)) fermer();
    };
    setTimeout(() => document.addEventListener("pointerdown", dehors, true), 0);
    fenetre.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Escape") fermer();
    });
    brancher(fenetre, fermer);
    setTimeout(() => fenetre.querySelector("input,textarea")?.focus(), 20);
    return fenetre;
  },
  /* le HTML commun des petites zones cliquables */
  badge(creneau) {
    if (coursDouble())
      return (
        `<span class="pastilleNiveau edNv${creneau.niveau && creneau.niveau !== niveauxClasse()[0] ? " n2" : ""}` +
        `${creneau.niveau ? "" : " tous"}" data-e="nv" title="Niveau ` +
        `: cliquer pour changer">${creneau.niveau || "Tous"}</span>`
      );
    if (!creneau.parallele) return "";
    return `<span class="pastilleNiveau pastilleParallele" title="En même temps que l'activité de la classe (atelier, groupe)">∥</span>`;
  },
  /* les boutons d'une activité : en même temps (sauf une pause), joindre (si demandé), retirer */
  outils(creneau, { joindre } = {}) {
    return (
      `<span class="edBtns">${creneau.type === "pause" ? "" : `<button class="creneauEditionBouton" data-e="par" title="Ajouter une activité en même temps (∥)">∥+</button>`}` +
      `${joindre ? `<button class="creneauEditionBouton" data-e="jo" title="Joindre des consignes, un document ou un site">${svg("lien")}</button>` : ""}` +
      `<button class="creneauEditionBouton creneauEditionRetirer" data-e="x" title="Retirer ` +
      `ce créneau">${svg("fermer")}</button></span>`
    );
  },
  /* branche les clics d'une zone ; lire() rend la liste, ecrire(nv, msg) l'enregistre */
  brancher(zone, { lire, ecrire, fin = null, ouvrir = null }) {
    zone.addEventListener("click", evenement => this.cliquer(evenement, zone, { lire, ecrire, fin, ouvrir }));
  },
  /* un clic dans la zone : ajouter (créneau libre, à la fin) ou un geste sur l'activité de la carte cliquée */
  cliquer(evenement, zone, contexte) {
    const { lire, ecrire, fin, ouvrir } = contexte;
    if (Date.now() - (GlisserC.fin || 0) < 350) return; // on vient de glisser
    const cible = evenement.target.closest("[data-e], [data-lib], [data-add]");
    if (!cible || !zone.contains(cible)) return;
    /* où retrouver la carte après l'enregistrement (la zone est redessinée) */
    this.lieu = lieuDeLaZone(zone);
    if (cible.dataset.lib != null && !cible.dataset.e)
      return this.ajouterLibre(lire, ecrire, +cible.dataset.lib, cible, ouvrir);
    if (cible.dataset.add != null) return this.ajouterFin(lire, ecrire, cible, fin, ouvrir);
    const colonne = cible.closest("[data-ci]");
    if (!colonne) return;
    const i = +colonne.dataset.ci,
      creneau = lire()[i];
    if (!creneau) return;
    evenement.stopPropagation();
    /** Applique un changement au créneau, enregistre et redessine. */
    const maj = (action, message) => {
      const liste = structuredClone(lire());
      action(liste[i], liste);
      ecrire(Creneaux.normaliser(liste), message || "");
    };
    this.gestes(cible, creneau, i, contexte, maj)[cible.dataset.e]?.();
  },
  /* les gestes sur une activité, par bouton (data-e) : horaires, matière, niveau, titre, description, retirer, ajouter en
     même temps, joindre ; maj(fn, msg) modifie une copie de la liste et l'enregistre */
  gestes(ancre, creneau, i, { lire, ecrire }, maj) {
    return {
      /** Change les heures du créneau. */
      h: () =>
        this.heure(ancre, creneau, (debut, fin) =>
          maj(x => {
            x.debut = debut;
            x.fin = fin;
          })
        ),
      /** Change la matière du créneau. */
      ty: () =>
        this.matiere(ancre, creneau, matiere =>
          maj(x => {
            x.type = matiere;
            x.icone = typesActivites()[matiere]?.icone || "etoile";
            x.modifType = true;
          })
        ),
      /** Change le niveau du créneau. */
      nv: () =>
        this.niveau(ancre, creneau, niveau =>
          maj(x => {
            if (niveau) {
              x.niveau = niveau;
              delete x.parallele;
            } else delete x.niveau;
          })
        ),
      /** Change le titre du créneau. */
      ti: () =>
        this.titre(ancre, creneau, titre =>
          maj(x => {
            x.titre = titre;
            if (!x.modifType) {
              const type = devinerType(titre);
              x.type = type.type;
              x.icone = type.icone;
            }
          })
        ),
      /** Change le texte « ce qui se fait en général ». */
      de: () =>
        this.texte(
          ancre,
          "Ce qui se fait en général",
          creneau.detail,
          "Méthode, rituel, déroulement… (s'affiche sur l'Accueil)",
          texte =>
            maj(x => {
              if (texte) x.detail = texte;
              else delete x.detail;
            })
        ),
      /** Retire le créneau. */
      x: () => {
        const liste = structuredClone(lire()),
          titre = liste[i].titre;
        liste.splice(i, 1);
        ecrire(Creneaux.normaliser(liste), `« ${esc(titre)} » retiré.`);
      },
      /** Ajoute une activité en parallèle. */
      par: () => {
        const liste = structuredClone(lire()),
          n = { debut: creneau.debut, fin: creneau.fin, titre: "Nouvelle activité", type: "rituel", icone: "etoile" };
        liste.push(n);
        const k = liste.length - 1,
          rangee = Creneaux.rangees(liste).find(rangee => rangee.k.includes(i));
        const nouvelle = Creneaux.aCote(liste, k, rangee);
        ecrire(nouvelle, "");
        this.ouvrirTitre(lire);
      },
      jo: () => this.joindre(ancre, type => Ressources.ajouterA(lire, ecrire, i, type)),
    };
  },
  /* après un ajout, on ouvre tout de suite le titre de la nouvelle activité */
  ouvrirTitre(lire, n = 0) {
    const lieu = this.lieu;
    setTimeout(() => {
      const k = lire()
          .map(creneau => creneau.titre)
          .lastIndexOf("Nouvelle activité"),
        cible = k >= 0 && document.querySelector(`${lieu} [data-ci="${k}"] [data-e="ti"]`);
      if (!cible) return n < 20 && ((this.lieu = lieu), this.ouvrirTitre(lire, n + 1));
      cible.scrollIntoView({ block: "nearest" });
      cible.click();
    }, 70);
  },
  /** Ajoute un créneau libre dans la rangée. */
  ajouterLibre(lire, ecrire, numeroRangee, ancre, ouvrir) {
    const liste = structuredClone(lire()),
      rangee = Creneaux.rangees(liste)[numeroRangee];
    if (!rangee?.libre) return;
    liste.push({ debut: rangee.debut, fin: rangee.fin, titre: "Nouvelle activité", type: "rituel", icone: "etoile" });
    ecrire(Creneaux.normaliser(liste), "");
    this.apresAjout(lire, ouvrir);
  },
  /** Ajoute un créneau à la fin de la journée. */
  ajouterFin(lire, ecrire, ancre, fin, ouvrir) {
    const liste = structuredClone(lire()),
      der = liste
        .filter(creneau => creneau.fin)
        .reduce((plusTard, creneau) => Math.max(plusTard, minutesDepuisMinuit(creneau.fin)), 0),
      debut = der ? heureVers(der) : "08:30";
    liste.push({
      debut,
      fin: heureVers(Math.min(minutesDepuisMinuit(debut) + 30, 23 * 60 + 59)),
      titre: "Nouvelle activité",
      type: "rituel",
      icone: "etoile",
    });
    ecrire(Creneaux.normaliser(liste), "");
    this.apresAjout(lire, ouvrir);
  },
  /* la nouvelle activité s'ouvre aussitôt : dans le panneau commun (« Le jour »), sinon par son titre */
  apresAjout(lire, ouvrir) {
    if (!ouvrir) return this.ouvrirTitre(lire);
    const k = lire()
      .map(creneau => creneau.titre)
      .lastIndexOf("Nouvelle activité");
    if (k >= 0) ouvrir(k);
  },
  /** Propose de changer les heures. */
  heure(ancre, creneau, valider) {
    this.pop(
      ancre,
      `<div class="creneauEditionHoraires">` +
        `<label>Début <input type="time" id="creneauEditionDebut" value="${creneau.debut}"></label>` +
        `<label>Fin <input type="time" id="creneauEditionFin" value="${creneau.fin}"></label>` +
        `<button class="btn actionPrincipale" id="creneauEditionValider">OK</button></div>`,
      (dialogue, fermer) => {
        /** Lit les heures saisies. */
        const valeur = () => {
          const debut = $("#creneauEditionDebut", dialogue).value,
            fin = $("#creneauEditionFin", dialogue).value;
          if (!debut || !fin) return;
          if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
            return toast("L'heure de fin doit être après l'heure de début.", "warn");
          fermer();
          if (debut !== creneau.debut || fin !== creneau.fin) valider(debut, fin);
        };
        $("#creneauEditionValider", dialogue).onclick = valeur;
        dialogue.addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") valeur();
        });
      }
    );
  },
  /** Propose de changer la matière. */
  matiere(ancre, creneau, valider) {
    this.pop(
      ancre,
      `<div class="creneauEditionTypes">${Object.entries(typesActivites())
        .map(
          ([cle, libelle]) =>
            `<button class="edTyB${creneau.type === cle ? " on" : ""}" data-type-activite="${cle}">` +
            `<span class="pictoActivite" style="background:${couleur(cle)}">${svg(libelle.icone)}</span>${esc(libelle.nom)}</button>`
        )
        .join("")}</div>`,
      (dialogue, fermer) =>
        dialogue.querySelectorAll("[data-type-activite]").forEach(
          bouton =>
            (bouton.onclick = () => {
              fermer();
              if (bouton.dataset.typeActivite !== creneau.type) valider(bouton.dataset.typeActivite);
            })
        )
    );
  },
  /** Propose de changer le niveau. */
  niveau(ancre, creneau, valider) {
    const niveaux = [...new Set([...niveauxClasse(), ...(creneau.niveau ? [creneau.niveau] : [])])];
    this.pop(
      ancre,
      `<div class="edNiv"><button class="btn${creneau.niveau ? "" : " on"}" data-v="">Toute la ` +
        `classe</button>${niveaux.map(niveau => `<button class="btn${creneau.niveau === niveau ? " on" : ""}" data-v="${niveau}">${niveau}</button>`).join("")}</div>`,
      (dialogue, fermer) =>
        dialogue.querySelectorAll("[data-v]").forEach(
          bouton =>
            (bouton.onclick = () => {
              fermer();
              if (bouton.dataset.v !== (creneau.niveau || "")) valider(bouton.dataset.v);
            })
        )
    );
  },
  /** Propose de changer le titre. */
  titre(ancre, creneau, valider) {
    this.pop(
      ancre,
      `<div class="creneauTitre"><input type="text" id="creneauEditionNom" value="${esc(creneau.titre === "Nouvelle activité" ? "" : creneau.titre)}" placeholder="Nom de l'activité">` +
        `<button class="btn actionPrincipale" id="creneauEditionValider">OK</button></div>`,
      (dialogue, fermer) => {
        /** Lit le titre saisi. */
        const valeur = () => {
          const texte = $("#creneauEditionNom", dialogue).value.trim();
          fermer();
          if (texte && texte !== creneau.titre) valider(texte);
        };
        $("#creneauEditionValider", dialogue).onclick = valeur;
        $("#creneauEditionNom", dialogue).addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") valeur();
        });
      }
    );
  },
  /** Propose de saisir un texte. */
  texte(ancre, titre, valeur, aide, valider) {
    this.pop(
      ancre,
      `<div class="creneauEditionZoneTexte"><b>${esc(titre)}</b>` +
        `<textarea id="creneauEditionTexte" rows="3" placeholder="${esc(aide)}">${esc(valeur || "")}</textarea>` +
        `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn actionPrincipale" id="creneauEditionValider">OK</button></div></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = fermer;
        $("#creneauEditionValider", dialogue).onclick = () => {
          const texte = $("#creneauEditionTexte", dialogue).value.trim();
          fermer();
          if (texte !== (valeur || "")) valider(texte);
        };
      }
    );
  },
  /** Propose de joindre des documents. */
  joindre(ancre, valider) {
    this.pop(
      ancre,
      `<div class="edNiv"><button class="btn" data-j="consignes">${RESS_IC.consignes} Consignes</button>` +
        `<button class="btn" data-j="doc">${RESS_IC.doc} Document</button>` +
        `<button class="btn" data-j="site">${RESS_IC.site} Site</button>` +
        `<button class="btn" data-j="seance" title="Une séance enregistrée d'un tableau ou des rituels">${svg("tableau")} Séance</button>` +
        `<button class="btn" data-j="fiche" title="Une fiche de préparation, lue par « En ce moment » et « Consignes »">${svg("fichePrep")} Fiche</button></div>`,
      (dialogue, fermer) =>
        dialogue.querySelectorAll("[data-j]").forEach(
          bouton =>
            (bouton.onclick = () => {
              fermer();
              valider(bouton.dataset.j);
            })
        )
    );
  },
};

export { EditionDesCreneaux };
