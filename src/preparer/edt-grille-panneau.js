/* Grille horaire de Préparer, le panneau d'édition unique d'une activité : titre, matière (et nouvelle matière),
   horaires, niveau, description, lieu et intervenant, semaine B, séance du jour et matériel (pour un jour), documents
   joints, domaine de « Questionner le monde », rituel rattaché, en même temps, scinder, fusionner, retirer.
   Couche : fonctions (preparer/). Membres ajoutés à EdtGrille (EdtGrille.declarerPartie) ; « Le jour »
     (apres-classe.js) ouvre le même panneau.
   Données : une activité s'écrit par l'ecrire(nv, msg) de sa colonne ; une nouvelle matière par EdtDonnees.ecrireEdt
     (Store « edt », types) ; lit et écrit reglages/preferences.json, section « edtDecaler » (par Prefs).
   Accroches : aucune.
   Pourquoi ainsi : le panneau n'est pas reconstruit pendant qu'on écrit dans l'un de ses champs de texte (21 novembre
     2026) ; les heures s'enregistrent en quittant les deux champs (20 novembre 2026), voir saisieHeures. */
import { Dialogue } from "../coeur/dialogues.js";
import { ICONES, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, heureVers, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { couleur } from "../journee/deroule.js";
import { EDT_COULEURS } from "../journee/edt-excel.js";
import { devinerType, EdtDonnees, typesActivites } from "../journee/edt-modele.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { iconeDeRessourceHtml, Visu } from "../journee/visualisation.js";
import { Annuler } from "./annuler.js";
import { EditionDesCreneaux } from "./edition-creneaux.js";
import { EdtGrille } from "./edt-grille.js";
import { EdtHoraires } from "./edt-horaires.js";
import { EdtSemaine } from "./edt-semaine.js";
import { Ressources } from "./ressources.js";

/* la place, dans le plan du jour, de l'activité choisie (par son identifiant, sinon par son rang) ; -1 si elle n'y est plus */
function rangDuCreneau(plan, selection) {
  let i = selection.id ? plan.findIndex(creneau => creneau?.id === selection.id) : -1;
  if (i < 0 && !selection.id && plan[selection.i]) i = selection.i;
  return i;
}

/* l'activité qui suit juste celle-ci, au même niveau (pas une pause, ni une activité en parallèle) : « Fusionner » */
function activiteSuivante(plan, creneau) {
  return plan.find(
    autreCreneau =>
      autreCreneau !== creneau &&
      autreCreneau?.debut &&
      minutesDepuisMinuit(autreCreneau.debut) === minutesDepuisMinuit(creneau.fin) &&
      (autreCreneau.niveau || "") === (creneau.niveau || "") &&
      !autreCreneau.parallele &&
      autreCreneau.type !== "pause"
  );
}

/* en cours double : pour quel niveau est l'activité (ou toute la classe) */
function choixDuNiveauHtml(creneau, niveaux) {
  const bouton = valeur =>
    html`<button class="btn${(creneau.niveau || "") === valeur ? " on" : ""}" data-niveau="${valeur}">\
${valeur ? esc(valeur) : "Toute la classe"}</button>`;
  return html`<div class="grilleChamp">Niveau<span class="boutonsSegmentes egNiv">${["", ...niveaux].map(bouton)}</span></div>`;
}

/* le lieu et l'intervenant d'une activité */
function lieuEtIntervenantHtml(creneau) {
  return html`<div class="grilleChamp egLieu"><label>Lieu<input id="grilleLieu" value="${creneau.lieu || ""}" \
placeholder="Gymnase, piscine, salle…" maxlength="40"></label>\
<label>Intervenant<input id="grilleIntervenant" value="${creneau.intervenant || ""}" \
placeholder="AESH, intervenant…" maxlength="40"></label></div>`;
}

/* les documents joints à l'activité (voir, retirer) et le bouton « Joindre » */
function documentsJointsHtml(creneau) {
  const documentHtml = (ressource, indice) =>
    html`<span class="egDoc"><button class="grilleDocumentOuvrir" data-ressource-ouvrir="${indice}" title="Voir">\
${html.brut(iconeDeRessourceHtml(ressource))} ${Visu.libelle(ressource)}</button>\
<button class="grilleDocumentRetirer" data-ressource-retirer="${indice}" title="Retirer ce document" aria-label="Retirer">×</button></span>`;
  return html`<div class="grilleChamp">Documents joints<div class="egDocs">${(creneau.ressources || []).map(documentHtml)}\
<button class="btn mini" data-joindre>${html.brut(svg("ajouter"))} Joindre</button></div></div>`;
}

/* le bouton « En même temps » : une autre activité au même moment */
function boutonEnMemeTempsHtml() {
  return html`<button class="btn" data-autre-activite-b title="Une autre activité au même moment (atelier, groupe ; un autre niveau en cours double)">∥ En même temps</button>`;
}

/* l'activité de la semaine B : son titre et sa matière */
function champsDeLaSemaineBHtml(creneau, types) {
  return html`<div class="grilleSemaineBChamps"><input id="grilleSemaineBTitre" value="${creneau.enSemaineB.titre || ""}" placeholder="Activité de la semaine B" aria-label="Activité de la semaine B">\
<select id="grilleSemaineBMatiere" aria-label="Matière de la semaine B">${Object.entries(types)
    .filter(([cle]) => cle !== "pause")
    .map(
      ([cle, libelle]) =>
        html`<option value="${cle}"${creneau.enSemaineB.type === cle ? html` selected` : ""}>${libelle.nom}</option>`
    )}</select></div>`;
}

/* l'aide d'un bouton de domaine (Questionner le monde) */
function titreDuDomaine(valeur) {
  if (valeur === "") return "Deviné d'après le titre de l'activité (sinon la moitié dans chaque domaine)";
  if (valeur === "moitie") return "La moitié du temps en sciences, la moitié en histoire, géographie, EMC";
  return "Tout le temps de l'activité dans ce domaine";
}

/* la fin du message d'annulation : où compte maintenant l'activité */
function compteDuDomaine(valeur) {
  if (valeur === "sci") return "en sciences";
  if (valeur === "hge") return "en histoire, géographie, EMC";
  if (valeur === "moitie") return "pour moitié dans chaque domaine";
  return "selon son titre";
}

EdtGrille.declarerPartie({
  /* Début et Fin tapés au clavier : le navigateur annonce « change » dès que l'heure est complète (08:04 après le 4) et l'enregistrement
     redessinait le panneau, ce qui coupait la saisie. L'heure s'enregistre donc en quittant les deux champs, ou par Entrée ;
     choisie à la souris ou dans la roue de l'iPad (champ qui n'a plus la main), tout de suite. */
  saisieHeures(boite, action) {
    if (!boite) return;
    let attente = false;
    /* Chrome lâche un instant la main en passant des heures aux minutes (au moment même de « change ») : on regarde
       où elle est juste après */
    const ensuite = () =>
      setTimeout(() => {
        if (!attente || !boite.isConnected) return;
        if (!boite.contains(document.activeElement)) {
          attente = false;
          action();
        }
      }, 0);
    boite.addEventListener("change", evenement => {
      if (evenement.target.type !== "time") return;
      attente = true;
      ensuite();
    });
    boite.addEventListener("focusout", ensuite);
    boite.addEventListener("keydown", evenement => {
      if (evenement.key === "Enter" && evenement.target.type === "time") {
        evenement.preventDefault();
        attente = false;
        action();
      }
    });
  },
  /** Ouvre ou ferme le panneau de l'activité choisie. */
  panneau() {
    const selection = this.selection,
      numeroColonne = this.cols.findIndex(colonne => colonne.cle === selection?.cle),
      colonne = this.cols[numeroColonne];
    /* « Le jour » (apres-classe.js) prend le même panneau (quoi « jour ») : dans Préparer, et sur l'Accueil après la classe */
    if (!colonne || (vue !== "prep" && !(this.quoi === "jour" && vue === "journee"))) return this.fermer();
    const plan = colonne.lire();
    const i = rangDuCreneau(plan, selection);
    if (i < 0) return this.fermer();
    const creneau = plan[i],
      types = typesActivites(),
      niveaux = niveauxClasse(),
      duree = minutesDepuisMinuit(creneau.fin) - minutesDepuisMinuit(creneau.debut),
      deb = minutesDepuisMinuit(creneau.debut);
    const suivante = activiteSuivante(plan, creneau);
    let panneau = $("#panneauEdit");
    if (!panneau) {
      panneau = el("div", { class: "egPan", id: "panneauEdit", role: "dialog", "aria-label": "Modifier l'activité" });
      document.body.append(panneau);
    }
    /* On ne redessine pas le panneau sous les doigts (21 novembre 2026). Préparer se dessine parfois deux fois pour un
       seul geste : le dessin différé (Preparer.plusTard), puis celui de la fin de l'enregistrement quand l'écriture dans
       le dossier tarde. Le second dessin reconstruisait le panneau : le titre d'une nouvelle activité perdait le curseur
       et les lettres tapées ensuite partaient en raccourcis clavier. Si l'on écrit déjà dans un champ de texte du
       panneau, pour la même activité, il reste tel quel (seule la carte choisie est remarquée dans la grille redessinée) ;
       il sera reconstruit au dessin suivant, une fois sorti du champ. */
    const marquer = () => {
      document
        .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
        .forEach(element => element.classList.remove("elementChoisi"));
      const carteGrille = `.grilleCarte[data-col="${numeroColonne}"][data-carte-rang="${i}"]`;
      $(this.quoi === "jour" ? `#apPrep .ligneJour[data-ci="${i}"]` : carteGrille)?.classList.add("elementChoisi");
    };
    const actif = /** @type {HTMLInputElement} */ (document.activeElement),
      cle = String(creneau.id ?? i);
    if (
      panneau.dataset.act === cle &&
      panneau.contains(actif) &&
      (actif.tagName === "TEXTAREA" || (actif.tagName === "INPUT" && actif.type === "text"))
    ) {
      marquer();
      return;
    }
    panneau.dataset.act = cle;
    const contexte = {
      panneau,
      creneau,
      i,
      col: colonne,
      selection: selection,
      T: types,
      nivs: niveaux,
      deb,
      duree,
      suivante,
    };
    panneau.innerHTML = this.htmlPanneau(contexte);
    marquer();
    /** Applique un changement au créneau, enregistre et redessine. */
    contexte.maj = (action, message) => {
      const copie = structuredClone(colonne.lire()),
        k = copie.findIndex(autreCreneau => autreCreneau?.id && autreCreneau.id === creneau.id);
      const j = k >= 0 ? k : i;
      if (!copie[j]) return;
      action(copie[j], copie);
      return colonne.ecrire(Creneaux.normaliser(copie), message);
    };
    this.brancherPanneau(contexte);
  },
  /* le contenu du panneau d'une activité */
  htmlPanneau({ creneau, col: colonne, selection: selection, T: types, nivs: niveaux, deb, duree, suivante }) {
    const pause = creneau.type === "pause";
    const titre = creneau.titre === "Nouvelle activité" && selection.nouveau ? "" : creneau.titre;
    const niveauxHtml = niveaux.length > 1 && !pause ? choixDuNiveauHtml(creneau, niveaux) : "";
    const fusion = suivante ? `Réunir avec « ${suivante.titre} »` : "Pas d'activité juste après";
    return html`<div class="egPanH"><span class="grilleIcone" style="--c:${couleur(creneau.type)}">${html.brut(svg(creneau.icone || "etoile"))}</span>\
<b>${colonne.nomJour} · ${heureTexte(deb)} – ${heureTexte(minutesDepuisMinuit(creneau.fin))}</b>\
<button class="grillePanneauFermer" data-fermer-panneau title="Fermer (Échap)" aria-label="Fermer">${html.brut(svg("fermer"))}</button></div>
      <label class="grilleChamp">Titre<input id="grilleTitre" value="${titre}" placeholder="Nom de l'activité"></label>
      ${html.brut(this.matieresHtml(creneau, types))}
      <div class="grilleChamp">Horaires<div class="egHeures"><input type="time" id="grilleDebut" value="${creneau.debut}" step="300" aria-label="Début"> – \
<input type="time" id="grilleFin" value="${creneau.fin}" step="300" aria-label="Fin"><span class="small">${EdtSemaine.duree(duree)}</span></div>
        ${html.brut(this.aideDesHorairesHtml(creneau))}</div>
      ${html.brut(niveauxHtml)}
      <label class="grilleChamp">Description<textarea id="grilleDescription" rows="2" placeholder="Ce qui se fait en général (s'affiche sur l'Accueil)">${creneau.detail || ""}</textarea></label>
      ${pause ? "" : html.brut(lieuEtIntervenantHtml(creneau))}
      ${html.brut(this.semaineBHtml(creneau, types))}
      ${html.brut(this.seanceDuJourHtml(creneau))}
      ${pause ? "" : html.brut(documentsJointsHtml(creneau))}
      ${html.brut(this.domaineHtml(creneau, types))}
      ${html.brut(this.compteHtml(creneau, types))}
      <div class="egPanB">${pause ? "" : html.brut(boutonEnMemeTempsHtml())}<button class="btn" \
data-scinder${duree >= 2 * this.PAS ? "" : html` disabled`} title="Couper en deux activités">Scinder</button>\
<button class="btn" data-fusionner${suivante ? "" : html` disabled`} title="${fusion}">Fusionner avec la suivante</button><span style="flex:1"></span>\
<button class="btn egSuppr" data-retirer-creneau>${html.brut(svg("corbeille"))} Retirer</button></div>`;
  },
  /* la séance du jour et le matériel : seulement pour un jour préparé (pas dans l'emploi du temps), sauf une pause */
  seanceDuJourHtml(creneau) {
    if (this.quoi === "type" || creneau.type === "pause") return "";
    return html`<label class="grilleChamp">Séance du jour<textarea id="grilleSeanceDuJour" rows="3"\
 placeholder="Ce que je fais ce jour-là (s'affiche sur l'Accueil)">${creneau.contenu || ""}</textarea></label>
        <label class="grilleChamp">Matériel<input id="grilleMateriel" value="${creneau.materiel || ""}" placeholder="Matériel à préparer"></label>`;
  },
  /* sous les horaires : pour une pause, ce qui suit ; sinon la case « Décaler la suite » */
  aideDesHorairesHtml(creneau) {
    if (creneau.type === "pause")
      return html`<span class="small">L'activité juste avant et celle juste après suivent.</span>`;
    return html`<label class="egPast"><input type="checkbox" id="grilleDecaler"${this.decaler() ? html` checked` : ""}> \
Décaler la suite si la durée change</label>`;
  },
  /* les matières (et « Nouvelle matière »), sauf pour une pause */
  matieresHtml(creneau, types) {
    return creneau.type === "pause"
      ? ""
      : html`<div class="grilleChamp">Matière<div class="egMat">${Object.entries(types).map(
          ([cle, libelle]) =>
            html`<button class="grilleMatiere${cle === creneau.type ? " on" : ""}" data-matiere="${cle}" \
style="--c:${couleur(cle)}">${html.brut(svg(libelle.icone))}<span>${libelle.nom}</span></button>`
        )}<button class="grilleMatiere grilleMatiereAjout" data-mt-nv title="Créer une matière (nom, couleur, icône)">${html.brut(svg("ajouter"))}<span>Nouvelle matière</span></button></div></div>`;
  },
  /* semaines A et B : une autre activité en semaine B (emploi du temps, alternance active) */
  semaineBHtml(creneau, types) {
    if (!(creneau.type !== "pause" && this.quoi === "type" && Store.get("edt").alternance?.actif)) return "";
    return html`<div class="grilleChamp egABl">Semaines A et B<label class="egPast">\
<input type="checkbox" id="grilleSemaineBActive"${creneau.enSemaineB ? html` checked` : ""}> Une autre activité en semaine B</label>
        ${creneau.enSemaineB ? champsDeLaSemaineBHtml(creneau, types) : ""}</div>`;
  },
  /* « Questionner le monde » dans une grille qui le partage : le domaine où l'activité compte */
  domaineHtml(creneau, types) {
    return this.quoi === "type" && EdtHoraires.estQlm(creneau) && EdtHoraires.partage()
      ? (() => {
          const choisi = creneau.domaine || "",
            matiere = EdtSemaine.matiereDe(creneau),
            devine = EdtHoraires.partQlm(
              { ...creneau, domaine: "" },
              creneau.type === "rituel" ? types[matiere]?.icone : creneau.icone,
              types[matiere]?.nom
            );
          const nom = { sci: "Sciences", hge: "Histoire-géo, EMC", moitie: "Moitié-moitié" };
          return html`<div class="grilleChamp">Compte en (horaires officiels)<span class="boutonsSegmentes egDom">${[
            ["", `Selon le titre : ${nom[devine]}`],
            ["sci", nom.sci],
            ["hge", nom.hge],
            ["moitie", nom.moitie],
          ].map(
            ([valeur, libelle]) =>
              html`<button class="btn${choisi === valeur ? " on" : ""}" data-dom="${valeur}" title="${titreDuDomaine(valeur)}">${libelle}</button>`
          )}</span></div>`;
        })()
      : "";
  },
  /* un rituel de l'emploi du temps : la matière à laquelle il est rattaché (volume horaire) */
  compteHtml(creneau, types) {
    return creneau.type === "rituel" && this.quoi === "type"
      ? html`<label class="grilleChamp">Rituel rattaché à (volume horaire)<select id="grilleRituelRattache"><option value="">Aucune matière</option>${Object.entries(
          types
        )
          .filter(([cle]) => cle !== "rituel" && cle !== "pause")
          .map(
            ([cle, libelle]) =>
              html`<option value="${cle}"${creneau.compte === cle ? html` selected` : ""}>${libelle.nom}</option>`
          )}</select></label>`
      : "";
  },
  /* les gestes du panneau, dans l'ordre où ils sont branchés */
  brancherPanneau(contexte) {
    $("[data-fermer-panneau]", contexte.panneau).onclick = () => this.fermer();
    this.brancherTitre(contexte);
    this.brancherMatieres(contexte);
    this.brancherHeures(contexte);
    this.brancherNiveauDocuments(contexte);
    this.brancherTextes(contexte);
    this.brancherSemaineB(contexte);
    this.brancherDomaine(contexte);
    this.brancherBoutons(contexte);
  },
  /* le titre ; une activité tout juste créée reçoit le curseur */
  brancherTitre(contexte) {
    const { panneau, creneau, selection: selection, maj } = contexte;
    /* une activité tout juste créée : le curseur va au titre (vide). « nouveau » ne s'éteint qu'une fois le curseur
       vraiment donné : si le panneau est reconstruit avant (deux dessins rapprochés), le suivant le redonne. */
    const champTitre = $("#grilleTitre", panneau);
    if (selection.nouveau)
      setTimeout(() => {
        const champTitre = $("#grilleTitre");
        if (!champTitre || this.selection !== selection || !selection.nouveau) return;
        selection.nouveau = false;
        champTitre.focus();
        champTitre.select();
      }, 30);
    /** Enregistre le titre saisi. */
    const titre = () => {
      const texte = champTitre.value.trim();
      if (texte && texte !== creneau.titre)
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
  },
  /* la matière, et « Nouvelle matière » */
  brancherMatieres(contexte) {
    const { panneau, creneau, T: types, maj } = contexte;
    panneau.querySelectorAll("[data-matiere]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const k = bouton.dataset.matiere;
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
      const k = await this.nouvelleMatiere();
      if (k)
        Annuler.lot(`Nouvelle matière « ${typesActivites()[k]?.nom} »`, () =>
          maj(x => {
            x.type = k;
            x.icone = typesActivites()[k]?.icone || "etoile";
            x.modifType = true;
          })
        );
    });
  },
  /* les horaires (une pause reste entre ses voisines) et « Décaler la suite » */
  brancherHeures(contexte) {
    const { panneau, creneau, i, col: colonne, maj } = contexte;
    /** Enregistre les heures saisies. */
    const heures = () => {
      const debut = $("#grilleDebut", panneau).value,
        fin = $("#grilleFin", panneau).value;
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
          return this.panneau();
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
          if (this.decaler() && debut === debutTexte && minutesDepuisMinuit(fin) !== finMinutes)
            this.decalerSuite(copie, x, finMinutes, minutesDepuisMinuit(fin) - finMinutes);
        },
        html`« ${creneau.titre} » : ${heureTexte(minutesDepuisMinuit(debut))} – ${heureTexte(minutesDepuisMinuit(fin))}`
      );
    };
    this.saisieHeures($(".egHeures", panneau), heures);
    if ($("#grilleDecaler", panneau))
      $("#grilleDecaler", panneau).onchange = evenement => {
        Prefs.ecrire({ edtDecaler: evenement.target.checked });
      };
  },
  /* le niveau (cours double), la description et les documents joints */
  brancherNiveauDocuments(contexte) {
    const { panneau, creneau, i, col: colonne, maj } = contexte;
    // niveau de l'activité : un niveau précis (elle n'est alors plus « en parallèle »), ou toute la classe
    panneau.querySelectorAll("[data-niveau]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const valeur = bouton.dataset.niveau;
          if (valeur !== (creneau.niveau || ""))
            maj(
              x => {
                if (valeur) {
                  x.niveau = valeur;
                  delete x.parallele;
                } else delete x.niveau;
              },
              html`« ${creneau.titre} » : ${valeur || "toute la classe"}`
            );
        })
    );
    // description : enregistrée au changement, effacée si le champ est vide
    $("#grilleDescription", panneau).addEventListener("change", evenement => {
      const texte = evenement.target.value.trim();
      if (texte !== (creneau.detail || ""))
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
        bouton => (bouton.onclick = () => Visu.ouvrir(creneau.ressources[+bouton.dataset.ressourceOuvrir], creneau))
      );
    panneau
      .querySelectorAll("[data-ressource-retirer]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            Ressources.retirerA(() => colonne.lire(), colonne.ecrire, i, +bouton.dataset.ressourceRetirer))
      );
    // « Joindre » : choisir le type de document à ajouter à l'activité
    $("[data-joindre]", panneau)?.addEventListener("click", evenement =>
      EditionDesCreneaux.joindre(evenement.currentTarget, type =>
        Ressources.ajouterA(() => colonne.lire(), colonne.ecrire, i, type)
      )
    );
  },
  /* lieu, intervenant, séance du jour et matériel */
  brancherTextes(contexte) {
    const { panneau, creneau, maj } = contexte;
    /** Branche un champ de texte du panneau. */
    const texte = (id, k, nom) =>
      $(id, panneau)?.addEventListener("change", evenement => {
        const texte = evenement.target.value.trim();
        if (texte !== (creneau[k] || ""))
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
  },
  /* semaines A et B */
  brancherSemaineB(contexte) {
    const { panneau, creneau, T: types, maj } = contexte;
    // semaine B : cocher = une autre activité (partant du titre, du type et de l'icône actuels) ; décocher = la même chaque semaine
    $("#grilleSemaineBActive", panneau)?.addEventListener("change", evenement =>
      maj(
        x => {
          if (evenement.target.checked) x.enSemaineB = { titre: x.titre, type: x.type, icone: x.icone };
          else delete x.enSemaineB;
        },
        evenement.target.checked
          ? html`« ${creneau.titre} » : une autre activité en semaine B`
          : html`« ${creneau.titre} » : la même activité chaque semaine`
      )
    );
    // titre de la semaine B : le type et l'icône sont devinés d'après le titre, tant qu'on ne les a pas choisis soi-même (modifType)
    $("#grilleSemaineBTitre", panneau)?.addEventListener("change", evenement => {
      const texte = evenement.target.value.trim();
      if (!texte || texte === creneau.enSemaineB?.titre) return;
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
      const k = evenement.target.value;
      maj(
        x => {
          x.enSemaineB = { ...(x.enSemaineB || {}), type: k, icone: types[k]?.icone || "etoile", modifType: true };
        },
        html`Semaine B : ${types[k]?.nom || k}`
      );
    });
  },
  /* le domaine de « Questionner le monde » et le rituel rattaché */
  brancherDomaine(contexte) {
    const { panneau, creneau, T: types, maj } = contexte;
    panneau.querySelectorAll("[data-dom]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const valeur = bouton.dataset.dom;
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
      const k = evenement.target.value;
      maj(
        x => {
          if (k) x.compte = k;
          else delete x.compte;
        },
        k ? html`« ${creneau.titre} » compte en ${types[k].nom}` : html`« ${creneau.titre} » n'est plus rattaché`
      );
    });
  },
  /* en même temps, scinder, fusionner avec la suivante, retirer */
  brancherBoutons(contexte) {
    const { panneau, creneau, i, col: colonne, maj, deb, duree, suivante } = contexte;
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
      const ressource = Creneaux.rangees(copie).find(rangee => rangee.k.includes(k >= 0 ? k : i));
      if (ressource) Creneaux.aCote(copie, copie.length - 1, ressource);
      this.selection = { cle: colonne.cle, id, nouveau: true };
      colonne.ecrire(Creneaux.normaliser(copie), html`Nouvelle activité en même temps que « ${creneau.titre} »`);
    });
    // scinder : l'activité est coupée en deux au milieu de sa durée (arrondi au pas de la grille)
    $("[data-scinder]", panneau).onclick = () =>
      maj(
        (x, copie) => {
          const milieu = this.pas(deb + duree / 2),
            y = structuredClone(x);
          delete y.id;
          x.fin = y.debut = heureVers(milieu);
          copie.push(y);
        },
        html`« ${creneau.titre} » scindé`
      );
    // réunir avec la suivante : la suivante disparaît et l'activité finit à l'heure où elle finissait
    $("[data-fusionner]", panneau).onclick = () =>
      maj(
        (x, copie) => {
          const k = copie.findIndex(creneau => creneau?.id && creneau.id === suivante?.id);
          if (k < 0) return;
          x.fin = copie[k].fin;
          copie.splice(k, 1);
        },
        html`« ${creneau.titre} » et « ${suivante?.titre || ""} » réunis`
      );
    // retirer l'activité, puis fermer le panneau
    $("[data-retirer-creneau]", panneau).onclick = () => {
      const copie = structuredClone(colonne.lire()),
        k = copie.findIndex(autreCreneau => autreCreneau?.id && autreCreneau.id === creneau.id);
      copie.splice(k >= 0 ? k : i, 1);
      this.fermer();
      colonne.ecrire(Creneaux.normaliser(copie), html`« ${creneau.titre} » retiré`);
    };
  },
  /* une matière créée dans Glacis : nom, couleur, icône (Store « edt », types) ; rend son code */
  ICONES: [
    "livre",
    "crayon",
    "ardoise",
    "abc",
    "calculMental",
    "figures",
    "globe",
    "loupe",
    "ampoule",
    "note",
    "palette",
    "ballon",
    "vague",
    "coeur",
    "bulle",
    "etoile",
    "soleil",
    "horloge",
    "ecole",
    "groupe",
    "main",
    "cible",
    "image",
    "ordinateur",
    "bus",
  ],
  /** Propose de créer une nouvelle matière (nom, couleur, icône). */
  async nouvelleMatiere() {
    const couleurs = Object.entries(EDT_COULEURS),
      icones = this.ICONES.filter(cle => ICONES[cle]);
    const ressource = await Dialogue.ouvrir(
      html`<h3>Nouvelle matière</h3><label class="grilleChamp">Nom<input id="grilleMatiereNom" placeholder="Ex. : Piscine, Chorale, Informatique" maxlength="40"></label>
      <div class="grilleChamp">Couleur<div class="egNmC">\
${couleurs.map(
  ([nom, teinte], indice) =>
    html`<button class="egNmCo${indice === 6 ? " on" : ""}" data-teinte-matiere="${teinte}" title="${nom}"\
 aria-label="${nom}" style="--c:${teinte}"></button>`
)}</div></div>
      <div class="grilleChamp">Icône<div class="egNmI">\
${icones.map((icone, indice) => html`<button class="egNmIc${indice === 0 ? " on" : ""}" data-icone-matiere="${icone}" aria-label="${icone}">${html.brut(svg(icone))}</button>`)}</div></div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><span style="flex:1"></span><button class="btn actionPrincipale" data-ok>Créer</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("egNmDlg");
        let teinte = couleurs[6][1],
          icone = icones[0];
        dialogue.querySelectorAll("[data-teinte-matiere]").forEach(
          bouton =>
            (bouton.onclick = () => {
              teinte = bouton.dataset.teinteMatiere;
              dialogue
                .querySelectorAll("[data-teinte-matiere]")
                .forEach(element => element.classList.toggle("on", element === bouton));
              dialogue.style.setProperty("--egnm", teinte);
            })
        );
        dialogue.querySelectorAll("[data-icone-matiere]").forEach(
          bouton =>
            (bouton.onclick = () => {
              icone = bouton.dataset.iconeMatiere;
              dialogue
                .querySelectorAll("[data-icone-matiere]")
                .forEach(element => element.classList.toggle("on", element === bouton));
            })
        );
        dialogue.style.setProperty("--egnm", teinte);
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        /** Valide la nouvelle matière. */
        const valider = () => {
          const nom = $("#grilleMatiereNom", dialogue).value.trim();
          if (!nom) return toast("Écrivez le nom de la matière.", "warn");
          fermer({ nom, couleur: teinte, icone: icone });
        };
        $("[data-ok]", dialogue).onclick = valider;
        $("#grilleMatiereNom", dialogue).addEventListener("keydown", evenement => {
          if (evenement.key === "Enter") valider();
        });
        setTimeout(() => $("#grilleMatiereNom", dialogue).focus(), 30);
      }
    );
    if (!ressource) return null;
    const types = typesActivites(),
      deja = Object.entries(types).find(([, type]) => texteDeRecherche(type.nom) === texteDeRecherche(ressource.nom));
    if (deja) return deja[0];
    let code = "x-" + (texteDeRecherche(ressource.nom).replace(/ /g, "-") || "matiere");
    while (types[code]) code += "-2";
    const e = structuredClone(Store.get("edt"));
    e.types = {
      ...(e.types || {}),
      [code]: { nom: ressource.nom, icone: ressource.icone, couleur: ressource.couleur },
    };
    EdtDonnees.ecrireEdt(e);
    return code;
  },
});
