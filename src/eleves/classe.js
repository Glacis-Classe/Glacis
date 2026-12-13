/* Élèves de la classe : ajouter, renommer, ordonner, retirer (un changement de prénom est reporté dans les métiers,
   groupes, cantine, tirage).
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, dialogues, application, norm), calendrier/ et tous les
     modules d'eleves/, pour y reporter un renommage.
   Données : écrit eleves (reglages/eleves.json : liste, hors tirage, niveaux, niveau de chacun, dates d'entrée et de
     sortie, élèves partis) par Classe.enregistrer et Classe.modifier ; les fichiers du jour gardent les anciens
     prénoms (historique).
   Accroches : un renommage appelle renommerEleve de Metiers, Cantine, Tirage, Groupes et Appel ; un retrait appelle
     retirerEleve de Metiers et de Cantine ; toutRafraichir redessine l'appli ; émet « classe:niveaux » quand les niveaux
     de la classe changent (le fichier Excel de l'emploi du temps les suit : journee/edt-excel-export.js).
   Pourquoi ainsi : ce module est en haut du dossier : il emploie tous les autres et personne ne l'emploie ; il
     n'emploie pas journee/ (norm vient du socle, EdtNiveaux passe par l'accroche « classe:niveaux »). */
import { Crochets } from "../coeur/crochets.js";
import { toutRafraichir } from "../coeur/application.js";
import { $, esc } from "../coeur/page.js";
import { dateTexte, maintenant, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import {
  anciens,
  eleves,
  horsTirage,
  inscription,
  niveauDe,
  NIVEAUX,
  niveauxClasse,
  rentree,
} from "./eleves-et-appel.js";
import { Cantine } from "./cantine.js";
import { Appel } from "./appel.js";
import { Metiers } from "./metiers.js";
import { Groupes } from "./panneau-eleves.js";
import { Tirage } from "./tirage.js";

/* une ligne par élève : prénom, niveau (cours double), entrée, tirage, métiers, monter, descendre, retirer */
const clLignes = (noms, elevesHorsTirage, sansMetier, niveaux, dbl) =>
  noms
    .map(
      (
        eleve,
        i
      ) => `<tr><td class="small">${i + 1}</td><td><input type="text" data-nom="${i}" value="${esc(eleve)}" maxlength="30"></td>
        ${dbl ? `<td><select data-niveau-eleve="${esc(eleve)}">${niveaux.map(niveau => `<option ${niveauDe(eleve) === niveau ? "selected" : ""}>${niveau}</option>`).join("")}</select></td>` : ""}
        <td><input type="date" data-date-entree="${esc(eleve)}" value="${inscription(eleve).entree}"></td>
        <td><label class="boutonBascule"><input type="checkbox" data-tirage-exclu="${i}" ${elevesHorsTirage.includes(eleve) ? "" : "checked"}></label></td>
        <td><label class="boutonBascule"><input type="checkbox" data-metier-exclu="${i}" ${sansMetier.includes(eleve) ? "" : "checked"}></label></td>
        <td class="classeActionsLigne"><button class="btn mini" data-monter-eleve="${i}" ${i ? "" : "disabled"} title="Monter">${svg("haut")}</button><button class="btn mini" data-descendre-eleve="${i}" ${i < noms.length - 1 ? "" : "disabled"} title="Descendre">${svg("bas")}</button><button class="btn mini" data-del="${i}" title="Retirer de la classe">${svg("fermer")}</button></td></tr>`
    )
    .join("");
/* le tableau des anciens élèves (entrée, sortie, réintégrer, oublier) ; rien s'il n'y en a pas */
const clAnciens = anc =>
  anc.length
    ? `<h4 style="margin:1rem 0 .3rem">Anciens élèves <span class="small">(gardés pour l'historique et les statistiques)</span></h4>
        <table class="classeTableau"><thead><tr><th>Prénom</th><th>Entrée</th><th title="Dernier jour dans la classe">Sortie</th><th></th></tr></thead><tbody>
        ${anc
          .map(
            eleve => `<tr><td>${esc(eleve)}</td><td><input type="date" data-date-entree="${esc(eleve)}" value="${inscription(eleve).entree}"></td><td><input type="date" data-date-sortie="${esc(eleve)}" value="${inscription(eleve).sortie || ""}"></td>
          <td class="classeActionsLigne"><button class="btn mini" data-rei="${esc(eleve)}">Réintégrer</button><button class="btn mini" data-oub="${esc(eleve)}" title="Effacer de la liste des anciens élèves">${svg("fermer")}</button></td></tr>`
          )
          .join("")}</tbody></table>`
    : "";
/** Les élèves de la classe : ajouter, renommer, ordonner, retirer, niveaux, élèves partis. `Classe.enregistrer` et `Classe.modifier` écrivent reglages/eleves.json. */
const Classe = {
  /** Ouvre le panneau « Élèves de la classe ». */
  ouvrir() {
    Panneaux.basculer("classe", { titre: "Élèves de la classe", icone: "eleves", largeur: 62, h: 46 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
  },
  /** Dessine le tableau des élèves, la liste des anciens élèves et branche leurs boutons. */
  rendre() {
    const conteneur = this.corps;
    if (!conteneur?.isConnected) return;
    const noms = eleves(),
      elevesHorsTirage = horsTirage(),
      sansMetier = Metiers.data().exclus || [],
      anc = anciens().filter(eleve => !noms.includes(eleve));
    const niveaux = niveauxClasse(),
      dbl = niveaux.length > 1;
    conteneur.innerHTML = `<div class="classeEcran">
      <div class="ligne clNiv"><b>Niveaux de la classe :</b>${NIVEAUX.map(niveau => `<button class="btn mini${niveaux.includes(niveau) ? " on" : ""}" data-niv="${niveau}">${niveau}</button>`).join("")}<span class="small">${dbl ? "Cours double : chaque élève a son niveau." : "Cliquez sur un second niveau pour un cours double."}</span></div>
      <p class="small" style="margin-top:0">Dans l'ordre du cahier d'appel. Un prénom modifié est mis à jour partout. La date d'entrée sert à l'appel et aux statistiques du registre (un élève n'est compté qu'à partir de cette date).</p>
      <table class="classeTableau"><thead><tr><th></th><th>Prénom</th>${dbl ? "<th>Niveau</th>" : ""}<th title="Premier jour dans la classe">Entrée</th><th title="Peut être désigné par le tirage au sort">Tirage</th><th title="Reçoit un métier dans la rotation">Métiers</th><th></th></tr></thead><tbody>
      ${clLignes(noms, elevesHorsTirage, sansMetier, niveaux, dbl)}
      </tbody></table>
      <div class="ligne"><input type="text" id="clNouv" placeholder="Prénom du nouvel élève" maxlength="30"><label class="small">entré·e le <input type="date" id="clNouvD" value="${texteDeLaDate(maintenant())}"></label><button class="btn actionPrincipale" id="classeAjouter">Ajouter</button>
        <span style="flex:1"></span><span class="small">${noms.length} élève${noms.length > 1 ? "s" : ""}</span></div>
      <div class="ligne"><button class="btn" id="clAlpha">Trier par ordre alphabétique</button><button class="btn" id="clColler">Remplacer toute la liste (nouvelle année)…</button></div>
      ${clAnciens(anc)}</div>`;
    this.brancherLignes(conteneur, noms);
    this.brancherAnciens(conteneur);
    this.brancherAjout(conteneur);
  },
  /* date d'entrée ou de sortie d'un élève ; une sortie effacée retire la date */
  dater(n, champ, valeur) {
    return this.modifier(e => {
      e.dates ||= {};
      e.dates[n] = { ...inscription(n), ...(e.dates[n] || {}) };
      if (valeur) e.dates[n][champ] = valeur;
      else if (champ === "sortie") delete e.dates[n].sortie;
    });
  },
  /* gestes du tableau des élèves : prénom, entrée, niveau, tirage, métiers, monter / descendre, retirer */
  brancherLignes(conteneur, noms) {
    conteneur.querySelectorAll("[data-nom]").forEach(element => {
      element.onchange = () => this.renommer(noms[+element.dataset.nom], element.value);
      element.onkeydown = evenement => {
        if (evenement.key === "Enter") element.blur();
      };
    });
    conteneur.querySelectorAll("[data-date-entree]").forEach(
      element =>
        (element.onchange = () => {
          if (element.value) this.dater(element.dataset.dateEntree, "entree", element.value);
        })
    );
    conteneur.querySelectorAll("[data-niveau-eleve]").forEach(
      element =>
        (element.onchange = () =>
          this.modifier(e => {
            e.niveau = { ...(e.niveau || {}), [element.dataset.niveauEleve]: element.value };
          }))
    );
    conteneur.querySelectorAll("[data-niv]").forEach(
      element =>
        (element.onclick = () =>
          this.modifier(e => {
            const niveauxChoisis = [...niveauxClasse()],
              niveau = element.dataset.niv,
              i = niveauxChoisis.indexOf(niveau);
            if (i >= 0) {
              if (niveauxChoisis.length === 1) return;
              niveauxChoisis.splice(i, 1);
            } else niveauxChoisis.push(niveau);
            e.niveaux = NIVEAUX.filter(niveau => niveauxChoisis.includes(niveau));
          }) || Crochets.annoncer("classe:niveaux")) // le fichier Excel de l'emploi du temps suit les niveaux
    );
    conteneur
      .querySelectorAll("[data-date-sortie]")
      .forEach(element => (element.onchange = () => this.dater(element.dataset.dateSortie, "sortie", element.value)));
    conteneur.querySelectorAll("[data-tirage-exclu]").forEach(
      element =>
        (element.onchange = () =>
          this.modifier(e => {
            const n = noms[+element.dataset.tirageExclu],
              hors = new Set(e.horsTirage || []);
            element.checked ? hors.delete(n) : hors.add(n);
            e.horsTirage = [...hors];
          }))
    );
    conteneur.querySelectorAll("[data-metier-exclu]").forEach(
      element =>
        (element.onchange = () => {
          Metiers.exclure(noms[+element.dataset.metierExclu], !element.checked);
          this.apres();
        })
    );
    conteneur.querySelectorAll("[data-monter-eleve]").forEach(
      element =>
        (element.onclick = () =>
          this.modifier(e => {
            const i = +element.dataset.monterEleve;
            [e.liste[i - 1], e.liste[i]] = [e.liste[i], e.liste[i - 1]];
          }))
    );
    conteneur.querySelectorAll("[data-descendre-eleve]").forEach(
      element =>
        (element.onclick = () =>
          this.modifier(e => {
            const i = +element.dataset.descendreEleve;
            [e.liste[i + 1], e.liste[i]] = [e.liste[i], e.liste[i + 1]];
          }))
    );
    conteneur
      .querySelectorAll("[data-del]")
      .forEach(element => (element.onclick = () => this.retirer(noms[+element.dataset.del])));
  },
  /* gestes des anciens élèves : date de sortie, réintégrer, oublier */
  brancherAnciens(conteneur) {
    conteneur.querySelectorAll("[data-rei]").forEach(
      element =>
        (element.onclick = () => {
          const n = element.dataset.rei;
          this.modifier(e => {
            e.liste.push(n);
            e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
            e.dates ||= {};
            e.dates[n] = { ...(e.dates[n] || {}), entree: e.dates[n]?.entree || rentree() };
            delete e.dates[n].sortie;
          });
          toast(`${esc(n)} est de retour dans la classe.`);
        })
    );
    conteneur.querySelectorAll("[data-oub]").forEach(
      element =>
        (element.onclick = async () => {
          const n = element.dataset.oub;
          if (
            !(await Dialogue.confirmer(
              `Effacer ${esc(n)} de la liste des anciens élèves ? Ses absences ne seront plus comptées dans les statistiques.`,
              { ok: "Effacer" }
            ))
          )
            return;
          this.modifier(e => {
            e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
            if (e.dates) delete e.dates[n];
          });
        })
    );
  },
  /* ajout d'un élève (bouton ou Entrée), tri alphabétique, remplacement de toute la liste */
  brancherAjout(conteneur) {
    /** Ajoute l'élève tapé (prénom et date d'entrée) à la classe, sauf s'il y est déjà. */
    const ajouter = () => {
      const n = $("#clNouv", conteneur).value.trim().replace(/\s+/g, " "),
        dateEntree = $("#clNouvD", conteneur).value || texteDeLaDate(maintenant());
      if (!n) return;
      if (eleves().some(eleve => texteDeRecherche(eleve) === texteDeRecherche(n)))
        return toast(`« ${esc(n)} » est déjà dans la liste.`, "warn");
      this.modifier(e => {
        e.liste.push(n);
        e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
        e.dates ||= {};
        e.dates[n] = { entree: dateEntree };
      });
      toast(`${esc(n)} ajouté·e à la classe (entrée le ${dateTexte(dateDuTexte(dateEntree))}).`);
      setTimeout(() => $("#clNouv", this.corps)?.focus(), 50);
    };
    $("#classeAjouter", conteneur).onclick = ajouter;
    $("#clNouv", conteneur).onkeydown = evenement => {
      if (evenement.key === "Enter") ajouter();
    };
    $("#clAlpha", conteneur).onclick = async () => {
      if (await Dialogue.confirmer("Ranger les élèves par ordre alphabétique ?", { ok: "Trier" }))
        this.modifier(e => e.liste.sort((premier, second) => premier.localeCompare(second, "fr")));
    };
    $("#clColler", conteneur).onclick = () => this.remplacerTout();
  },
  /** Enregistre la liste des élèves (reglages/eleves.json) sans rien redessiner : seul point d'écriture de ce fichier ;
   *  la configuration de la classe et l'édition Remplaçant y passent. @param {object} e */
  enregistrer(e) {
    Store.set("eleves", e);
  },
  /** Applique une modification à la liste des élèves, l'enregistre et redessine. */
  modifier(modification) {
    const e = structuredClone(Store.get("eleves"));
    modification(e);
    this.enregistrer(e);
    this.apres();
  },
  /** Rafraîchit tout ce qui dépend de la liste des élèves, puis ce panneau. */
  apres() {
    toutRafraichir();
    this.rendre();
    if ($("#p-mtHist")) Metiers.rendreHist();
  },
  /** Retire un élève de la classe : il devient « ancien élève », avec sa date de sortie, et son historique est
   *  conservé. */
  async retirer(n) {
    const sortieSaisie = await Dialogue.saisir({
      titre: `Retirer ${esc(n)} de la classe`,
      ok: "Retirer",
      valeur:
        texteDeLaDate(ajouterJours(maintenant(), -1)) < inscription(n).entree
          ? texteDeLaDate(maintenant())
          : texteDeLaDate(maintenant()),
      aide: "Dernier jour dans la classe (AAAA-MM-JJ). Son historique (appel, métiers, cantine, rapports) est conservé ; il apparaît dans « Anciens élèves ».",
    });
    if (sortieSaisie === null) return;
    const sortie = /^\d{4}-\d{2}-\d{2}$/.test(sortieSaisie.trim()) ? sortieSaisie.trim() : texteDeLaDate(maintenant());
    this.modifier(e => {
      e.liste = e.liste.filter(eleve => eleve !== n);
      e.horsTirage = (e.horsTirage || []).filter(eleve => eleve !== n);
      e.anciens = [...new Set([...(e.anciens || []), n])];
      e.dates ||= {};
      e.dates[n] = { ...inscription(n), ...(e.dates[n] || {}), sortie };
    });
    Metiers.retirerEleve(n);
    Cantine.retirerEleve(n);
    this.apres();
    toast(`${esc(n)} a été retiré·e de la classe.`);
  },
  /** Renomme un élève partout : liste, métiers, cantine, tirage, groupes et appel. */
  renommer(ancien, nouveau) {
    nouveau = String(nouveau || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!nouveau || nouveau === ancien) return this.rendre();
    if (eleves().some(eleve => eleve !== ancien && texteDeRecherche(eleve) === texteDeRecherche(nouveau))) {
      toast(`« ${esc(nouveau)} » est déjà dans la liste.`, "warn");
      return this.rendre();
    }
    const remplacer = liste =>
      Array.isArray(liste) ? liste.map(valeur => (valeur === ancien ? nouveau : valeur)) : liste;
    this.modifier(e => {
      e.liste = remplacer(e.liste);
      e.horsTirage = remplacer(e.horsTirage || []);
      e.anciens = remplacer(e.anciens || []);
      if (e.dates?.[ancien]) {
        e.dates[nouveau] = e.dates[ancien];
        delete e.dates[ancien];
      }
    });
    /* chaque fichier par son propriétaire (un seul module écrit chaque donnée) */
    Metiers.renommerEleve(remplacer, ancien, nouveau);
    Cantine.renommerEleve(remplacer);
    Tirage.renommerEleve(remplacer);
    Groupes.renommerEleve(remplacer);
    Appel.renommerEleve(remplacer);
    this.apres();
    toast(`« ${esc(ancien)} » s'appelle maintenant « ${esc(nouveau)} » partout.`);
  },
  /** Remplace toute la liste des élèves par celle qu'on colle : les absents de la nouvelle liste deviennent anciens
   *  élèves. */
  async remplacerTout() {
    const texte = await Dialogue.saisir({
      titre: "Liste des élèves",
      multi: true,
      ok: "Remplacer la liste",
      valeur: eleves().join("\n"),
      aide: "Un prénom par ligne, dans l'ordre du cahier d'appel (copier-coller depuis un tableur possible). Les élèves absents de la nouvelle liste sont retirés ; leur historique est conservé.",
    });
    if (texte === null) return;
    const vus = new Set(),
      nouvelleListe = texte
        .split(/\r?\n|;|\t/)
        .map(nom => nom.trim().replace(/\s+/g, " "))
        .filter(nom => nom && !vus.has(texteDeRecherche(nom)) && vus.add(texteDeRecherche(nom)));
    if (!nouvelleListe.length) return toast("La liste est vide : rien n'a été changé.", "warn");
    const auj = texteDeLaDate(maintenant());
    this.modifier(e => {
      const avant = e.liste;
      e.dates ||= {};
      for (const n of avant.filter(eleve => !nouvelleListe.includes(eleve))) {
        e.anciens = [...new Set([...(e.anciens || []), n])];
        e.dates[n] = { ...inscription(n), ...(e.dates[n] || {}), sortie: auj };
      }
      for (const n of nouvelleListe.filter(eleve => !avant.includes(eleve))) {
        e.anciens = (e.anciens || []).filter(eleve => eleve !== n);
        e.dates[n] = { entree: auj };
      }
      e.liste = nouvelleListe;
      e.horsTirage = (e.horsTirage || []).filter(eleve => nouvelleListe.includes(eleve));
    });
    toast(`Nouvelle liste : ${nouvelleListe.length} élèves. Les dates d'entrée se modifient dans le tableau.`);
  },
};

Crochets.sur("classe:ouvrir", () => Classe.ouvrir());

export { Classe };
