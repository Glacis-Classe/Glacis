/* PÉRIODES PARTICULIÈRES (décision D3 du 11 novembre 2026 : un seul emploi du temps pour l'année,
   des périodes particulières par-dessus). Store « edt », variantes : [{id, nom, du, au, jour, portee, creneaux}]
   · jour : "lundi"… ou "tous" (tous les jours de classe) ; portee : "creneaux" (ses activités remplacent celles de
     l'année qu'elles chevauchent, les autres restent) ou "journee" (la journée suit seulement la période) ;
     la journée d'une date les applique (edtType, journee/edt-modele.js) ; l'export Excel les écrit dans « Variantes » ;
   · Préparer › Emploi du temps : la barre « Toute l'année · Piscine · … · + Période particulière » ; une période
     choisie s'affiche dans la grille (EdtGrille) : ses activités se règlent comme celles de l'année (glisser, bord bas,
     panneau, « + ») ; celles de l'année restent en fond, pâles ; un clic sur l'une d'elles la reprend dans la période ;
   · une période terminée (au < aujourd'hui) ne s'applique plus aux journées de classe ; elle reste modifiable (tout ce qui est
     enregistré dans l'appli se modifie dans l'appli) : « Terminées (n) » la remontre dans la barre ;
   · étiquette dans le calendrier et en haut des jours de La semaine (tag) ;
   · les jours commencés ou passés qui ont un bilan gardent leur plan (EdtDonnees.avantChangement / figer).
   Couche : fonctions (preparer/) ; emploie la grille (fermer), Annuler, le calendrier et la journée (edt-modele.js,
     glisser-creneaux.js) ; Préparer (joursType, rendre) ; inscrit son étiquette auprès du calendrier
     (Cal.declarerEmploiDuTemps : tag ; le calendrier n'importe pas ce module).
   Données : lit l'emploi du temps (Store « edt », variantes) ; l'écrit par EdtDonnees.ecrireEdt (avantChangement, figer).
   Accroches : écoute « vue:quitter » (l'emploi du temps se rouvre sur « Toute l'année »). */
import { Crochets } from "../coeur/crochets.js";
import { $, esc } from "../coeur/page.js";
import { JOURS, maintenant, majuscule, minutesDepuisMinuit, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Code } from "../coeur/code-protection.js";
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { assurerIdsCreneaux, EdtDonnees } from "../journee/edt-modele.js";
import { Preparer } from "./preparer.js";
import { Annuler } from "./annuler.js";
import { EdtGrille } from "./edt-grille.js";

/* un mois abrégé : « sept. », « juil. » ; les mois de quatre lettres au plus restent entiers */
function moisAbrege(mois) {
  if (mois.length <= 4) return mois;
  return mois.slice(0, mois.startsWith("juil") ? 4 : 3) + ".";
}

/* une nouvelle période : quatre semaines à partir d'aujourd'hui, ce jour-là s'il y a classe */
function nouvellePeriode(aujourdhui, joursType, jourCourant) {
  return {
    nom: "",
    du: texteDeLaDate(aujourdhui),
    au: texteDeLaDate(ajouterJours(aujourdhui, 28)),
    jour: joursType.includes(jourCourant) ? jourCourant : joursType[0],
    portee: "creneaux",
  };
}

/* le bouton d'un jour dans la fenêtre d'une période */
function boutonDuJourDePeriodeHtml(j, jourChoisi) {
  return `<button class="btn${jourChoisi === j ? " on" : ""}" data-jour-periode="${j}">${j === "tous" ? "Tous les jours" : majuscule(j)}</button>`;
}

/* la période sélectionnée : une aide pour la remplir, Modifier et Retirer (rien pour « Toute l'année ») */
function outilsDeLaPeriodeHtml(variante) {
  if (!variante) return "";
  const aRemplir = variante.portee !== "journee" && !variante.creneaux.length;
  const aide = aRemplir
    ? `<span class="small egPersI">Cliquez sur une activité de l'année (pâle) pour la remplacer, ou dans un moment libre.</span>`
    : "";
  return `<span style="flex:1"></span>${aide}
        <span class="egPersB"><button class="btn mini" data-per-mod>${svg("crayonEdit")} Modifier</button><button class="btn mini" data-per-x>${svg("corbeille")} Retirer</button></span>`;
}

/* toute la journée : la période part de la journée de l'année (sans identifiants ni contenus), à modifier */
function journeeDeDepart(e, reponse) {
  if (reponse.portee !== "journee") return [];
  return structuredClone(e.jours?.[reponse.jour === "tous" ? Preparer.joursType()[0] : reponse.jour] || []).map(
    creneau => {
      delete creneau.id;
      delete creneau.contenu;
      return creneau;
    }
  );
}

/** Les périodes particulières de l'emploi du temps (piscine, sortie…) : barre, grille d'une période, fenêtre. */
const EdtPeriodes = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  periodeAffichee: null, // identifiant de la période affichée dans Préparer › Emploi du temps (null : toute l'année)
  finies: false, // les périodes terminées sont montrées dans la barre
  court(k) {
    const date = dateDuTexte(k);
    return `${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}`;
  },
  /** Écrit la date abrégée (jour et mois). */
  abr(k) {
    const date = dateDuTexte(k),
      mois = MOIS[date.getMonth()];
    return `${date.getDate() === 1 ? "1er" : date.getDate()} ${moisAbrege(mois)}`;
  },
  jourTexte(variante) {
    return variante.jour === "tous" ? "tous les jours" : variante.jour;
  },
  /** Le résumé d'une période : jour et dates. @param {object} v @returns {string} */
  resume(variante) {
    if (variante.au === variante.du)
      return (
        `${variante.jour === "tous" ? "le" : variante.jour} ${this.court(variante.du)}` +
        `${variante.du.slice(0, 4) !== texteDeLaDate(maintenant()).slice(0, 4) ? " " + variante.du.slice(0, 4) : ""}`
      );
    const autreAnnee =
      variante.au.slice(0, 4) !== variante.du.slice(0, 4) ||
      variante.au.slice(0, 4) !== texteDeLaDate(maintenant()).slice(0, 4);
    return (
      `${this.jourTexte(variante)}, du ${this.court(variante.du)} ` +
      `au ${this.court(variante.au)}${autreAnnee ? " " + variante.au.slice(0, 4) : ""}`
    );
  },
  /* toutes les périodes, dans l'ordre des dates ; en cours ou à venir (enCours) ; terminées */
  toutes() {
    return (Store.get("edt").variantes || [])
      .filter(variante => variante?.du && variante.au)
      .sort(
        (premier, second) =>
          premier.du.localeCompare(second.du) || String(premier.nom).localeCompare(String(second.nom))
      );
  },
  finie(variante) {
    return variante.au < texteDeLaDate(maintenant());
  },
  /* les jours déjà passés d'une période (ou de plusieurs) : leur plan est gardé s'ils ont un bilan (EdtDonnees.figer) */
  passes(...variantes) {
    const aujourdhui = texteDeLaDate(maintenant()),
      liste = [];
    for (const variante of variantes)
      if (variante?.du)
        for (
          let date = dateDuTexte(variante.du);
          texteDeLaDate(date) <= variante.au && texteDeLaDate(date) <= aujourdhui;
          date = ajouterJours(date, 1)
        )
          if (variante.jour === "tous" || JOURS[date.getDay()] === variante.jour) liste.push(date);
    return liste;
  },
  /** Les périodes particulières de l'emploi du temps. @returns {object[]} */
  liste() {
    return this.toutes().filter(variante => !this.finie(variante));
  },
  /** La période choisie dans la barre, ou null (« Toute l'année »). @returns {?object} */
  courante() {
    const variante = this.periodeAffichee && this.toutes().find(toute => toute.id === this.periodeAffichee);
    if (!variante) this.periodeAffichee = null;
    return variante || null;
  },
  /** étiquette (calendrier, La semaine) */
  tag(variante) {
    return (
      `<span class="calendrierEtiquette tgPer" title="Période particulière « ${esc(variante.nom)} » ` +
      `: ${esc(this.resume(variante))}${variante.portee === "journee" ? " (toute la journée)" : ""}">${svg("calendrier")}${esc(variante.nom)}</span>`
    );
  },

  /* barre, 1 : le bouton d'une période (nom, jour, dates, terminée) */
  boutonDePeriodeHtml(x, variante) {
    return (
      `<button class="btn${variante === x ? " on" : ""}${this.finie(x) ? " fini" : ""}" data-per="${esc(x.id)}" ` +
      `title="${esc(majuscule(this.resume(x)))}${x.portee === "journee" ? " · toute la journée" : ""}` +
      `${this.finie(x) ? " · terminée (ne s'applique plus aux journées de classe)" : ""}">${esc(x.nom)} ` +
      `<small>${esc(x.jour === "tous" ? "tous les jours" : x.jour.slice(0, 3) + ".")} ${esc(this.abr(x.du))}` +
      `${x.au !== x.du ? " au " + esc(this.abr(x.au)) : ""}${this.finie(x) ? " · terminée" : ""}</small></button>`
    );
  },
  /* barre, 2 : « Terminées (N) », qui montre ou masque les périodes finies (rien s'il n'y en a pas) */
  boutonDesTermineesHtml(nombreFinies) {
    if (!nombreFinies) return "";
    return (
      `<button class="btn mini${this.finies ? " on" : ""}" data-per-finies aria-pressed="${this.finies}" ` +
      `title="${this.finies ? "Masquer" : "Montrer"} les périodes terminées : elles ne s'appliquent plus aux journées de classe, ` +
      `mais restent modifiables">Terminées (${nombreFinies})</button>`
    );
  },
  /** ---------- la barre de l'emploi du temps ---------- */
  barre() {
    const variante = this.courante(),
      nombreFinies = this.toutes().filter(toute => this.finie(toute)).length;
    const liste = this.toutes().filter(toute => !this.finie(toute) || this.finies || toute === variante);
    const bouton = x => this.boutonDePeriodeHtml(x, variante);
    return (
      `<div class="egPers" data-tour="type.periodes"><span class="small egPersT">Périodes particulières</span>
      <span class="boutonsSegmentes egPersSeg"><button class="btn${variante ? "" : " on"}" data-per="">Toute l'année</button>${liste.map(bouton).join("")}</span>
      ${this.boutonDesTermineesHtml(nombreFinies)}
      <button class="btn mini" data-per-nv title="Un cycle piscine, une sortie, une semaine particulière… : ` +
      `ses activités remplacent celles de l'année, du… au…">${svg("ajouter")} Période particulière</button>
      ${outilsDeLaPeriodeHtml(variante)}</div>`
    );
  },
  /** Branche la barre des périodes dans z. @param {HTMLElement} z */
  brancher(zone) {
    zone.querySelectorAll("[data-per]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.periodeAffichee = bouton.dataset.per || null;
          EdtGrille.fermer();
          Preparer.rendre();
        })
    );
    $("[data-per-nv]", zone)?.addEventListener("click", () => this.editer(null));
    $("[data-per-finies]", zone)?.addEventListener("click", () => {
      this.finies = !this.finies;
      Preparer.rendre();
    });
    $("[data-per-mod]", zone)?.addEventListener("click", () => this.editer(this.courante()));
    $("[data-per-x]", zone)?.addEventListener("click", () => this.retirer(this.courante()));
  },

  /** ---------- la grille d'une période : une colonne (son jour, ou « tous les jours ») ---------- */
  colonnes(variante) {
    const e = Store.get("edt"),
      joursType = Preparer.joursType(),
      id = variante.id;
    const memes = (premier, bouton) =>
      premier.debut === bouton.debut && premier.fin === bouton.fin && premier.titre === bouton.titre;
    const base =
      variante.jour === "tous"
        ? (e.jours?.[joursType[0]] || []).filter(creneau =>
            joursType.every(j => (e.jours?.[j] || []).some(autreCreneau => memes(autreCreneau, creneau)))
          )
        : e.jours?.[variante.jour] || [];
    const chev = (x, y) =>
      minutesDepuisMinuit(y.debut) < minutesDepuisMinuit(x.fin) &&
      minutesDepuisMinuit(x.debut) < minutesDepuisMinuit(y.fin) &&
      (!y.niveau || y.niveau === x.niveau);
    const fond =
      variante.portee === "journee"
        ? []
        : base.filter(creneau => !variante.creneaux.some(autreCreneau => chev(creneau, autreCreneau)));
    // la colonne : son titre, ses activités, le fond (l'emploi du temps ordinaire) et ses deux gestes lire et écrire
    const titre = variante.jour === "tous" ? "Tous les jours" : majuscule(variante.jour);
    return [
      {
        cle: "per-" + id,
        titre,
        sousTitre: variante.nom,
        nomJour: `${titre} (${variante.nom})`,
        attr: `data-periode="${esc(id)}"`,
        un: true,
        plan: variante.creneaux.map(creneau => ({ ...creneau, variante: variante.nom })),
        fond,
        outils: `<span class="egOut"><button class="btn mini" data-ajout="0" title="Ajouter une activité après la dernière" aria-label="Ajouter une activité">${svg("ajouter")}</button></span>`,
        lire: () => (Store.get("edt").variantes || []).find(variante => variante.id === id)?.creneaux || [],
        ecrire: Annuler.envelopper(
          (nouveauPlan, message) => this.enregistrer(id, nouveauPlan, message),
          `de « ${variante.nom} »`
        ),
      },
    ];
  },
  /** Enregistre le plan d'une période et garde une trace de l'ancien. */
  async enregistrer(id, nouveauPlan, message) {
    if (!(await Code.exiger("Emploi du temps"))) return Preparer.rendre();
    const e = structuredClone(Store.get("edt")),
      variante = (e.variantes || []).find(x => x.id === id);
    if (!variante) return Preparer.rendre();
    const avant = EdtDonnees.avantChangement(this.passes(variante));
    const liste = nouveauPlan
      .filter(creneau => creneau.debut && creneau.fin)
      .map(creneau => {
        const x = { ...creneau, titre: String(creneau.titre || "").trim() || "Activité" };
        delete x.variante;
        if (!x.detail) delete x.detail;
        return x;
      })
      .sort((premier, bouton) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(bouton.debut));
    Creneaux.ids(liste, variante.creneaux);
    variante.creneaux = liste;
    EdtDonnees.ecrireEdt(e);
    const chev = Creneaux.conflit(liste),
      figeage = await EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
    if (chev)
      toast(`Attention : « ${esc(chev.titre)} » commence avant la fin d'une autre activité de la période.`, "warn");
    else if (message) toast(message);
    if (figeage.ajd)
      toast(
        "La journée d'aujourd'hui, déjà commencée, garde son déroulé : le changement vaut à partir de la prochaine fois."
      );
    Preparer.rendre();
  },

  /* ---------- créer, modifier, retirer une période ---------- */
  async editer(variante) {
    const joursType = Preparer.joursType(),
      aujourdhui = maintenant(),
      jourCourant = JOURS[aujourdhui.getDay()],
      estNouvelle = !variante;
    const x = variante ? { ...variante } : nouvellePeriode(aujourdhui, joursType, jourCourant);
    const reponse = await Dialogue.ouvrir(this.htmlEditeur(variante, x, joursType, estNouvelle), (dialogue, fermer) =>
      this.brancherEditeur(dialogue, fermer, x, joursType)
    );
    if (!reponse) return;
    if (reponse.retirer) return this.retirer(variante);
    if (!(await Code.exiger("Emploi du temps"))) return;
    const message = estNouvelle
      ? `Période particulière « ${esc(reponse.nom)} » créée`
      : `Période particulière « ${esc(reponse.nom)} » modifiée`;
    const figeage = await Annuler.lot(
      Annuler.texte(message),
      async () => this.ecrirePeriode(variante, reponse, estNouvelle),
      message
    );
    if (figeage?.ajd)
      toast(
        "La journée d'aujourd'hui, déjà commencée, garde son déroulé : la période vaut à partir de la prochaine fois."
      );
    EdtGrille.fermer();
    Preparer.rendre();
  },
  /* la fenêtre d'une période particulière : nom, dates, jour, ce qui change */
  htmlEditeur(variante, x, joursType, estNouvelle) {
    return (
      `<h3>${estNouvelle ? "Nouvelle période particulière" : `Période particulière « ${esc(variante.nom)} »`}</h3>
      <p class="small">Pendant ces dates, ce jour-là, les activités de la période remplacent celles de ` +
      `l'emploi du temps de l'année. Après sa date de fin, elle ne s'applique plus aux journées de classe et reste ` +
      `modifiable (« Terminées » dans la barre).</p>
      <label class="grilleChamp">Nom<input id="edtPeriodeNom" value="${esc(x.nom)}" placeholder="Ex. : Piscine, Sortie au musée, Semaine du goût" maxlength="40"></label>
      <div class="grilleChamp">Dates<div class="egHeures">du <input type="date" id="edtPeriodeDebut" value="${x.du}"> au <input type="date" id="edtPeriodeFin" value="${x.au}"></div></div>
      <div class="grilleChamp">Jour<span class="boutonsSegmentes" id="edtPeriodeJour">${[...joursType, "tous"].map(j => boutonDuJourDePeriodeHtml(j, x.jour)).join("")}</span></div>
      <div class="grilleChamp">Ce qui change<span class="boutonsSegmentes" id="edtPeriodePortee">` +
      `<button class="btn${x.portee !== "journee" ? " on" : ""}" data-portee-periode="creneaux" title="Les activités ` +
      `de la période remplacent celles qu'elles chevauchent ; les autres restent">Quelques activités</button>` +
      `<button class="btn${x.portee === "journee" ? " on" : ""}" data-portee-periode="journee" title="La journée ` +
      `suit seulement la période (sortie, journée banalisée)">Toute la journée</button></span></div>
      <div class="boutonsDialogue">${estNouvelle ? "" : `<button class="btn egSuppr" data-sup>${svg("corbeille")} Retirer</button>`}<span style="flex:1">` +
      `</span><button class="btn" data-annuler>Annuler</button>` +
      `<button class="btn actionPrincipale" data-ok>${estNouvelle ? "Créer" : "Enregistrer"}</button></div>`
    );
  },
  /* les gestes de la fenêtre ; x reçoit le jour et la portée choisis, fermer(x) les valide */
  brancherEditeur(dialogue, fermer, x, joursType) {
    dialogue.classList.add("epDlg");
    /** Branche les boutons d'un groupe de choix. */
    const seg = (id, attribut, champ) =>
      dialogue.querySelectorAll(`#${id} [data-${attribut}]`).forEach(
        bouton =>
          (bouton.onclick = () => {
            dialogue
              .querySelectorAll(`#${id} [data-${attribut}]`)
              .forEach(element => element.classList.toggle("on", element === bouton));
            x[champ] = bouton.getAttribute(`data-${attribut}`);
          })
      );
    seg("edtPeriodeJour", "jour-periode", "jour");
    seg("edtPeriodePortee", "portee-periode", "portee");
    /* une seule date : le jour suit la date */
    const dates = () => {
      const debutPeriode = $("#edtPeriodeDebut", dialogue).value,
        finPeriode = $("#edtPeriodeFin", dialogue).value,
        j = debutPeriode && JOURS[dateDuTexte(debutPeriode).getDay()];
      if (debutPeriode && finPeriode === debutPeriode && joursType.includes(j))
        dialogue.querySelector(`#edtPeriodeJour [data-jour-periode="${j}"]`)?.click();
    };
    $("#edtPeriodeDebut", dialogue).addEventListener("change", evenement => {
      const k = evenement.target.value;
      if (k && $("#edtPeriodeFin", dialogue).value < k) $("#edtPeriodeFin", dialogue).value = k;
      dates();
    });
    $("#edtPeriodeFin", dialogue).addEventListener("change", dates);
    $("[data-annuler]", dialogue).onclick = () => fermer(null);
    $("[data-sup]", dialogue)?.addEventListener("click", () => fermer({ retirer: true }));
    /** Valide la période saisie. */
    const valider = () => {
      x.nom = $("#edtPeriodeNom", dialogue).value.trim();
      x.du = $("#edtPeriodeDebut", dialogue).value;
      x.au = $("#edtPeriodeFin", dialogue).value;
      if (!x.nom) return toast("Écrivez le nom de la période.", "warn");
      if (!x.du || !x.au) return toast("Indiquez les dates de début et de fin.", "warn");
      if (x.au < x.du) return toast("La date de fin est avant la date de début.", "warn");
      let n = 0;
      for (
        let jourCourant = dateDuTexte(x.du);
        texteDeLaDate(jourCourant) <= x.au && n < 1;
        jourCourant = ajouterJours(jourCourant, 1)
      )
        if (Calendrier.estEcole(jourCourant) && (x.jour === "tous" || JOURS[jourCourant.getDay()] === x.jour)) n++;
      if (!n)
        return toast(
          x.jour === "tous" ? "Aucun jour de classe entre ces dates." : `Aucun ${x.jour} de classe entre ces dates.`,
          "warn"
        );
      fermer(x);
    };
    $("[data-ok]", dialogue).onclick = valider;
    $("#edtPeriodeNom", dialogue).addEventListener("keydown", evenement => {
      if (evenement.key === "Enter") valider();
    });
    setTimeout(() => $("#edtPeriodeNom", dialogue).focus(), 30);
  },
  /* écrit la période créée (r, nv) ou modifiée (v) dans l'emploi du temps ; rend ce que rend EdtDonnees.figer */
  ecrirePeriode(variante, reponse, estNouvelle) {
    assurerIdsCreneaux();
    const avant = EdtDonnees.avantChangement(this.passes(variante, reponse)),
      e = structuredClone(Store.get("edt"));
    e.variantes = [...(e.variantes || [])];
    if (estNouvelle) {
      /* toute la journée : on part de la journée de l'année, à modifier */
      const base = journeeDeDepart(e, reponse);
      const periode = {
        id: Creneaux.nouvelId(),
        nom: reponse.nom,
        du: reponse.du,
        au: reponse.au,
        jour: reponse.jour,
        portee: reponse.portee,
        creneaux: Creneaux.ids(base),
      };
      e.variantes.push(periode);
      this.periodeAffichee = periode.id;
    } else {
      const k = e.variantes.findIndex(autreVariante => autreVariante.id === variante.id);
      if (k < 0) return;
      e.variantes[k] = {
        ...e.variantes[k],
        nom: reponse.nom,
        du: reponse.du,
        au: reponse.au,
        jour: reponse.jour,
        portee: reponse.portee,
      };
      this.periodeAffichee = variante.id;
    }
    EdtDonnees.ecrireEdt(e);
    return EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
  },
  /** Retire une période (après confirmation). */
  async retirer(variante) {
    if (!variante || !(await Code.exiger("Emploi du temps"))) return;
    const message = `Période particulière « ${esc(variante.nom)} » retirée`;
    const figeage = await Annuler.lot(
      Annuler.texte(message),
      async () => {
        const avant = EdtDonnees.avantChangement(this.passes(variante)),
          e = structuredClone(Store.get("edt"));
        e.variantes = (e.variantes || []).filter(autre => autre.id !== variante.id);
        EdtDonnees.ecrireEdt(e);
        return EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
      },
      message
    );
    if (figeage?.ajd)
      toast(
        "La journée d'aujourd'hui, déjà commencée, garde son déroulé : le retrait vaut à partir de la prochaine fois."
      );
    this.periodeAffichee = null;
    EdtGrille.fermer();
    Preparer.rendre();
  },
};

/* quitter Préparer : l'emploi du temps se rouvrira sur « Toute l'année » (abonné juste après celui de la grille, qui
   ferme le panneau ; la grille ne remet pas elle-même la période à zéro) */
Crochets.sur("vue:quitter", (ancienneVue, variante) => {
  if (ancienneVue === "prep" && variante !== "prep") EdtPeriodes.retablir({ periodeAffichee: null });
  return true;
});

/* le calendrier de l'année montre l'étiquette des périodes particulières (il n'importe pas ce module) */
Calendrier.declarerEmploiDuTemps({ tag: variante => EdtPeriodes.tag(variante) });

export { EdtPeriodes };
