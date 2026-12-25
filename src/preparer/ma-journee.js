/* Préparer › Ma journée : Le jour, La semaine, l'emploi du temps et le cahier journal Word ; les fiches de préparation à
   côté (preparer/fiches-preparation.js).
   Couche : fonctions (preparer/). Écran de l'outil « journee » de Préparer : il s'inscrit auprès de Preparer
   (Preparer.declarerJournee) ; emploie la grille horaire (edt-grille.js), les périodes, les horaires officiels, le calque
   de chronobiologie, l'impression, la semaine, Annuler, « Le jour » (apres-classe.js : Apres) et la journée (journee/ :
   Apercu, cahier journal) ; inscrit Annuler auprès du modèle (EdtDonnees.declarerHistorique).
   Données : lit l'emploi du temps (Store « edt ») et les jours préparés (Store « cj ») ; écrit l'emploi du temps par
   EdtDonnees.ecrireEdt, un jour par CJ.enregistrerPlan, les cahiers journaux importés par EdtDonnees.enregistrerCj
   (champ imports) ; lit et écrit reglages/preferences.json, section « preparerBilanOuvert » (par Preparer.montrerBilan).
   Accroches : aucune.
   Pourquoi ainsi : ces fonctions ne sont pas dans preparer.js, qui emploierait alors toute la grille horaire alors
   que la grille l'emploierait aussi (boucle de huit modules) ; l'écran de Préparer ne connaît plus que ses outils, et
   « Ma journée » est l'un d'eux. */
import { ajouterJours, Calendrier, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, JOURS, maintenant, majuscule, minutesDepuisMinuit, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { ArchivesCJ } from "../journee/archives-cahier-journal.js";
import { CahierJournalWord } from "../journee/cahier-journal-word.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Apercu, etatJournee } from "../journee/deroule.js";
import { EdtXlsx } from "../journee/edt-excel.js";
import { assurerIdsCreneaux, creneaux, EdtDonnees, planComplet, semaineAB } from "../journee/edt-modele.js";
import { EdtReglages } from "../journee/edt-reglages.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { Annuler } from "./annuler.js";
import { Apres } from "./apres-classe.js";
import { EdtChrono } from "./edt-chrono.js";
import { EdtGrille } from "./edt-grille.js";
import { EdtHoraires } from "./edt-horaires.js";
import { EdtImpression } from "./edt-impression.js";
import { EdtPeriodes } from "./edt-periodes.js";
import { EdtSemaine } from "./edt-semaine.js";
import { FichesPrep } from "./fiches-preparation.js";
import {
  barreDuBilanHtml,
  bilanDuJourPrecedent,
  bilanReserve,
  classeCommencee,
  jourSansClasseHtml,
  sourceJour,
  sousLeJourHtml,
} from "./ma-journee-jour.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("./edt-grille.js").Creneau} Creneau */
/** @typedef {import("./edt-grille.js").ColonneDeGrille} ColonneDeGrille */
/** @typedef {import("./edt-periodes.js").Periode} Periode */
/** @typedef {import("../journee/deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./ma-journee-jour.js").SourceDuJour} SourceDuJour */

const PreparerJournee = {
  /** ----- la ligne sous les outils : les trois niveaux, les fiches, Annuler et le cahier journal Word ----- @param {boolean} avecFiches @returns {string} */
  sous(avecFiches) {
    /** @type {Object<string, string>} */
    const libelles = { jour: "Le jour", semaine: "La semaine", type: "Emploi du temps" },
      onglet = Preparer.onglet;
    const annulerHtml = Annuler.bouton();
    // un remplaçant n'importe rien : les cahiers journaux Word sont ceux de l'enseignant
    const importer = ModeRemplacant.actif()
      ? ""
      : html`<button class="btn" id="journeeImportBouton" title="Lire un cahier journal Word (.docx) écrit ailleurs">${svg("importer")}<span>Importer un .docx</span></button>\
<input type="file" id="journeeImportFichier" accept=".docx" class="hidden">`;
    const outils = avecFiches
      ? html`<span class="preparerActions" id="journeeFichesPreparation"></span>`
      : html`${annulerHtml}<button class="btn" id="preparerWord" \
title="Créer le cahier journal Word de la semaine, déjà rempli (emploi du temps + ce qui est préparé)">${svg("word")}<span>Cahier journal Word</span></button>
        ${importer}`;
    const onglets = Object.entries(libelles).map(
      ([cle, valeur]) =>
        html`<button class="${onglet === cle ? "on" : ""}" data-onglet-journee="${cle}">${valeur}</button>`
    );
    return html`<div class="segmentsDeBoutons" id="preparerOnglets">${onglets}</div>
        <button class="btn preparerOngletFiches${avecFiches ? " on" : ""}" id="preparerFiches" data-onglet-journee="fiches" aria-pressed="${String(avecFiches)}" \
title="Mes fiches de préparation : les écrire, les lier à une activité, les imprimer ou les enregistrer en PDF">${svg("fichePrep")}<span>Fiches de préparation</span></button>
        <span class="preparerRessort"></span>
        ${outils}`;
  },
  /** ----- l'outil dessiné dans sa zone z (v : l'écran de Préparer ; F : les fiches de préparation) -----
   *  @param {ElementDePage} zone @param {ElementDePage} ecran @param {boolean} avecFiches @returns {void} */
  rendre(zone, ecran, avecFiches) {
    ecran.querySelectorAll("[data-onglet-journee]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await Preparer.quitterType())) return;
          Preparer.retablir({ onglet: bouton.dataset.ongletJournee });
          Preparer.rendre();
        })
    );
    if (avecFiches) {
      EdtGrille.fermer();
      return FichesPrep.rendre(zone, /** @type {ElementDePage} */ ($("#journeeFichesPreparation", ecran)));
    }
    elementExige("#ppAnnuler", ecran).onclick = () => Annuler.annuler();
    elementExige("#ppRetablir", ecran).onclick = () => Annuler.retablir();
    elementExige("#preparerWord", ecran).onclick = () =>
      CahierJournalWord.exporter(Preparer.onglet === "semaine" ? Preparer.lundi : Preparer.date);
    const champImport = $("#journeeImportFichier", ecran);
    if (champImport) {
      elementExige("#journeeImportBouton", ecran).onclick = () => {
        if (!EnLigne.reservee("cahier-journal")) champImport.click();
      };
      champImport.onchange = (/** @type {Event} */ evenement) => this.importer(evenement);
    }
    /* le panneau d'une activité du jour (journee.js, cle « jour:… ») reste ouvert quand Le jour est redessiné */
    if (Preparer.onglet === "jour") {
      if (!EdtGrille.selection?.cle?.startsWith("jour:")) EdtGrille.fermer();
      this.rendreJour(zone);
    } else if (Preparer.onglet === "semaine") this.rendreSemaine(zone);
    else this.rendreType(zone);
  },
  /** « Importer un .docx » : le cahier journal est lu, puis copié dans le dossier de la classe @param {Event} evenement */
  async importer(evenement) {
    const fichier = /** @type {FileList} */ (/** @type {HTMLInputElement} */ (evenement.target).files)[0];
    if (!fichier) return;
    if ((await CahierJournal.importerFichier(fichier, fichier.name)) && Store.dir) {
      try {
        const h = await (
          await Store.sousDossier(["cahier-journal"], true)
        ).getFileHandle(fichier.name, { create: true });
        const w = await h.createWritable();
        await w.write(fichier);
        await w.close();
        const fichierDisque = await h.getFile(),
          copie = structuredClone(Store.get("cj"));
        copie.imports = { ...(copie.imports || {}), [fichier.name]: fichierDisque.lastModified };
        EdtDonnees.enregistrerCj(copie);
      } catch (e) {
        JournalErreurs.rattrapee(e, "cahier journal : copie de " + fichier.name + " dans le dossier");
      }
    }
    Preparer.rendre();
  },
  /* ----- Ma journée : préparation (+ bilan si le jour est passé) ----- */
  /** le jour dont on montre le bilan : celui du jour affiché s'il a commencé, sinon celui du dernier jour de classe quand
   *  on prépare le suivant @param {Date} jourDate @param {Date} auj @returns {Date|null} */
  jourDuBilan(jourDate, auj) {
    const etat = /** @type {EtatDeLaJournee} */ (etatJournee());
    const passe = texteDeLaDate(jourDate) < texteDeLaDate(auj) || (memeJour(jourDate, auj) && classeCommencee(etat));
    if (passe && creneaux(jourDate)?.length) return jourDate;
    return bilanDuJourPrecedent(jourDate, auj, etat);
  },
  /** Dessine l'écran du jour (activités, bilan de la veille, préparation). @param {ElementDePage} zone */
  async rendreJour(zone) {
    const jourDate = Preparer.date,
      auj = maintenant(),
      dateBilan = this.jourDuBilan(jourDate, auj);
    const donneesBilan = dateBilan && !bilanReserve(dateBilan, auj) ? await Apres.donneesJour(dateBilan) : null;
    if (!zone.isConnected) return;
    const jourDuBilan = /** @type {Date} */ (dateBilan);
    const ouvert = !!donneesBilan && !!Prefs.lire().preparerBilanOuvert;
    const barre = dateBilan ? barreDuBilanHtml(dateBilan, auj, ouvert) : "";
    const classeBilan = ouvert ? "" : " hidden";
    const bilan = donneesBilan
      ? html`<div class="card journeeBilan${classeBilan}" id="apresClasseBilan">${Apres.htmlBilan(jourDuBilan, donneesBilan)}</div>`
      : "";
    const preparation = creneaux(jourDate)?.length ? Apres.htmlPrep(jourDate) : jourSansClasseHtml(jourDate);
    zone.innerHTML = html`<div class="preparerJour">${barre}
      <div class="journeeBlocs${ouvert ? " bilanOuvert" : " journeeSeule"}">${bilan}<div class="card journeePreparation" id="apresClassePreparation">${preparation}</div></div></div>`;
    if (donneesBilan) {
      elementExige("#preparerBilanEtat", zone).textContent = elementExige(
        "#apresClasseBilan .journeeEntete .small",
        zone
      ).textContent;
      elementExige("#preparerBilanBascule", zone).onclick = () => this.basculerBilan(zone);
      Apres.brancherBilan(jourDuBilan, donneesBilan, zone);
    }
    if (creneaux(jourDate)?.length) Apres.brancherPrep(jourDate, zone);
    else
      zone.querySelectorAll("[data-jour-preparation]").forEach(
        element =>
          (element.onclick = () => {
            let jour = new Date(jourDate);
            for (let k = 0; k < 60; k++) {
              jour = ajouterJours(jour, +(/** @type {string} */ (element.dataset.jourPreparation)));
              if (creneaux(jour)?.length) break;
            }
            Preparer.retablir({ date: jour, lundi: lundiDe(jour) });
            Preparer.rendre();
          })
      );
  },
  /** « Afficher le bilan » / « Masquer le bilan » @param {ElementDePage} zone */
  basculerBilan(zone) {
    const ouvert = !Prefs.lire().preparerBilanOuvert;
    Preparer.montrerBilan(ouvert);
    elementExige(".journeeBlocs", zone).classList.toggle("journeeSeule", !ouvert);
    elementExige(".journeeBlocs", zone).classList.toggle("bilanOuvert", ouvert);
    elementExige("#apresClasseBilan", zone).classList.toggle("hidden", !ouvert);
    const bouton = /** @type {ElementDePage} */ ($("#preparerBilanBascule", zone));
    bouton.setAttribute("aria-expanded", String(ouvert));
    bouton.textContent = `${ouvert ? "Masquer" : "Afficher"} le bilan`;
  },
  /** ----- Ma semaine : les jours côte à côte, en grille horaire (edt-grille.js) ; on y écrit le plan de chaque jour -----
   *  @param {Date} lundi @returns {string} */
  enteteSemaine(lundi) {
    const fin = ajouterJours(lundi, 4);
    const premier = lundi.getDate() === 1 ? "1er" : lundi.getDate(),
      dernier = fin.getDate() === 1 ? "1er" : fin.getDate();
    const lettreAB = semaineAB(lundi)
      ? html`<span class="journeeSemainesAlternees" title="Semaines A et B (Réglages › Emploi du temps)">Semaine ${semaineAB(lundi)}</span>`
      : "";
    const cetteSemaine =
      texteDeLaDate(lundi) !== texteDeLaDate(lundiDe(maintenant()))
        ? html`<button class="btn mini" data-pas-semaine="0">Cette semaine</button>`
        : "";
    const chronoHtml = EdtChrono.bouton();
    return html`<div class="preparerSemaineEntete"><h2><button class="btn nav" data-pas-semaine="-7" \
title="Semaine précédente">‹</button> Semaine du ${premier}${lundi.getMonth() !== fin.getMonth() ? " " + MOIS[lundi.getMonth()] : ""} au ${dernier} ${MOIS[fin.getMonth()]} ${fin.getFullYear()} \
<button class="btn nav" data-pas-semaine="7" title="Semaine suivante">›</button>${lettreAB}</h2>
        ${cetteSemaine}<span style="flex:1"></span>${chronoHtml}
        <span class="small preparerLegende"><span class="preparerSource sourceEmploiTemps">${svg("calendrier")}</span> emploi du temps · <span class="preparerSource \
sourcePreparee">${svg("cahierJ")}</span> préparé dans Glacis · <span class="preparerSource sourceWord">${svg("word")}</span> lu dans un cahier journal Word</span></div>`;
  },
  /** la colonne d'un jour de la semaine, pour la grille horaire @param {Date} jourDate @param {number} numeroColonne @returns {ColonneDeGrille} */
  colonneJour(jourDate, numeroColonne) {
    const planJour = creneaux(jourDate),
      src = planJour ? sourceJour(jourDate) : null,
      tags = Calendrier.tags(jourDate),
      k = texteDeLaDate(jourDate),
      nom = `${majuscule(JOURS[jourDate.getDay()])} ${jourDate.getDate() === 1 ? "1er" : jourDate.getDate()}`;
    return {
      cle: k,
      titre: nom,
      nomJour: nom,
      attr: html`data-date-jour="${k}"`,
      auj: memeJour(jourDate, maintenant()),
      off: !planJour,
      vide: html`Pas de classe${Calendrier.defaut(jourDate)?.libelle ? html` : ${Calendrier.defaut(jourDate).libelle}` : ""}.`,
      plan: planJour ? /** @type {Creneau[]} */ (planComplet(jourDate)) : [],
      outils: planJour
        ? html`<span class="grilleOutilsDuJour"><button class="btn mini" data-jour-preparation="${k}" \
title="Préparer ce jour (Le jour)" aria-label="Préparer ce jour">${svg("crayonEdit")}</button>\
<button class="btn mini" data-jour-apercu="${k}" title="Voir cette journée comme en classe" aria-label="Voir en classe">${svg("oeil")}</button>\
<button class="btn mini" data-jour-copie="${k}" title="Copier cette journée vers d'autres jours" aria-label="Copier cette journée">${svg("dupliquer")}</button>\
<button class="btn mini" data-ajout="${numeroColonne}" title="Ajouter une activité après la dernière" aria-label="Ajouter une activité">${svg("ajouter")}</button></span>`
        : "",
      sous: planJour ? sousLeJourHtml(jourDate, /** @type {SourceDuJour} */ (src), tags) : "",
      lire: () => /** @type {Creneau[]} */ (planComplet(jourDate) || []),
      ecrire: Annuler.envelopper(
        (nouveauPlan, message) => {
          CahierJournal.enregistrerPlan(jourDate, nouveauPlan, true);
          Preparer.rendre();
        },
        `du ${dateTexte(jourDate)}`
      ),
    };
  },
  /** Dessine l'écran de la semaine. @param {ElementDePage} zone */
  rendreSemaine(zone) {
    const lundi = Preparer.lundi,
      joursType = Object.keys(Store.get("edt").jours || {});
    const jours = [0, 1, 2, 3, 4, 5]
      .map(decalage => ajouterJours(lundi, decalage))
      .filter(
        jourDate =>
          creneaux(jourDate)?.length || (joursType.includes(JOURS[jourDate.getDay()]) && jourDate.getDay() > 0)
      );
    zone.innerHTML = html`${this.enteteSemaine(lundi)}`;
    zone
      .querySelectorAll("[data-pas-semaine]")
      .forEach(
        bouton => (bouton.onclick = () => this.changerSemaine(+(/** @type {string} */ (bouton.dataset.pasSemaine))))
      );
    EdtGrille.dessiner(
      zone,
      "semaine",
      jours.map((jourDate, numeroColonne) => this.colonneJour(jourDate, numeroColonne)),
      { detail: (/** @type {Creneau} */ source) => source.contenu || source.detail }
    );
    const legendeHtml = EdtChrono.legende();
    if (EdtChrono.actif())
      zone.insertAdjacentHTML("beforeend", html`<div class="journeeZoneChronobiologie">${legendeHtml}</div>`);
    EdtChrono.brancher(zone, () => Preparer.rendre());
    zone.querySelectorAll(".grilleSemaine [data-jour-preparation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          Preparer.retablir({
            date: dateDuTexte(/** @type {string} */ (bouton.dataset.jourPreparation)),
            onglet: "jour",
          });
          Preparer.rendre();
        })
    );
    zone
      .querySelectorAll(".grilleSemaine [data-jour-apercu]")
      .forEach(
        bouton => (bouton.onclick = () => Apercu.ouvrir(dateDuTexte(/** @type {string} */ (bouton.dataset.jourApercu))))
      );
    zone
      .querySelectorAll(".grilleSemaine [data-jour-copie]")
      .forEach(
        bouton =>
          (bouton.onclick = () => EdtSemaine.copierJour(dateDuTexte(/** @type {string} */ (bouton.dataset.jourCopie))))
      );
    ArchivesCJ.boutonSemaine(zone, Preparer.lundi);
  },
  /** ‹ › et « Cette semaine » (ecart : -7, 7, ou 0 pour la semaine en cours) @param {number} ecart */
  changerSemaine(ecart) {
    const lundi = ecart ? ajouterJours(Preparer.lundi, ecart) : lundiDe(maintenant());
    /* « Le jour » suit la semaine affichée : son premier jour de classe */
    const date =
      texteDeLaDate(lundiDe(Preparer.date)) !== texteDeLaDate(lundi)
        ? [0, 1, 2, 3, 4, 5].map(decalage => ajouterJours(lundi, decalage)).find(date => creneaux(date)?.length) ||
          new Date(lundi)
        : Preparer.date;
    Preparer.retablir({ lundi, date });
    Preparer.rendre();
  },
  /** ----- Emploi du temps (le cadre qui se répète), en grille horaire (edt-grille.js) -----
   *  @param {import("../journee/edt-excel.js").EmploiDuTemps} e l'emploi du temps @returns {string} */
  enteteType(e) {
    const barreHtml = EdtPeriodes.barre();
    const exporte = e.exporte ? html`<span class="small">Exporté ${EdtXlsx.quand(e.exporte)}</span>` : "";
    return html`<div class="preparerSemaineEntete grilleSemaineEntete"><h2 \
      title="Le cadre qui se répète chaque semaine : le changer ici change les jours pas encore préparés (les jours préparés gardent leur \
préparation). Une description ou un document joint ici revient chaque semaine.">Emploi du temps</h2>
        <span class="small grilleAideDeLaJournee" title="Clic : modifier · glisser : déplacer · lâcher \
sur une activité : échanger (sur son tiers droit : en même temps) · bord bas : durée · + : ajouter à la \
fin du jour">Glisser : déplacer · sur une activité : échanger</span>
        <span style="flex:1"></span><span class="journeeExcel" id="journeeExcelExport">${exporte}<button class="btn" id="impressionEmploiDuTemps" \
title="Imprimer ou enregistrer en PDF (A4 paysage) : affichage de classe ou version détaillée">${svg("imprimante")}<span>Imprimer</span></button>${EdtReglages.boutons()}</span></div>
      ${barreHtml}`;
  },
  /** la colonne d'un jour de l'emploi du temps (j : « lundi »…), pour la grille horaire
   *  @param {import("../journee/edt-excel.js").EmploiDuTemps} e @param {string} j @param {number} numeroColonne
   *  @param {string} jourAujourdhui @returns {ColonneDeGrille} */
  colonneType(e, j, numeroColonne, jourAujourdhui) {
    return {
      cle: j,
      titre: majuscule(j),
      nomJour: majuscule(j),
      attr: html`data-jour-semaine="${j}"`,
      auj: j === jourAujourdhui && Calendrier.estEcole(maintenant()),
      plan: e.jours?.[j] || [],
      outils: html`<span class="grilleOutilsDuJour"><button class="btn mini semaineCopier" data-copie-type="${j}" title="Copier le ${j} vers d'autres jours" \
aria-label="Copier le ${j}">${svg("dupliquer")}</button>\
<button class="btn mini" data-ajout="${numeroColonne}" title="Ajouter une activité après la dernière" aria-label="Ajouter une activité">${svg("ajouter")}</button></span>`,
      lire: () => Store.get("edt").jours?.[j] || [],
      ecrire: Annuler.envelopper(
        (nouveauPlan, message) => this.enregistrerType(j, nouveauPlan, message),
        `du ${j} (emploi du temps)`
      ),
    };
  },
  /** Dessine l'écran de l'emploi du temps type. @param {ElementDePage} zone */
  rendreType(zone) {
    if ((Store.get("edt").variantes || []).some((/** @type {Periode} */ periode) => periode && !periode.id))
      assurerIdsCreneaux(); // une période lue dans Excel reçoit son identifiant
    const e = Store.get("edt"),
      joursType = Preparer.joursType(),
      per = EdtPeriodes.courante(),
      jourAujourdhui = JOURS[maintenant().getDay()];
    zone.innerHTML = html`${this.enteteType(e)}`;
    EdtReglages.brancher(/** @type {HTMLElement} */ ($("#journeeExcelExport", zone)), () => Preparer.rendre());
    EdtPeriodes.brancher(zone);
    elementExige("#impressionEmploiDuTemps", zone).onclick = () => EdtImpression.ouvrir();
    /* une période particulière choisie : sa grille, l'année en fond (edt-periodes.js) */
    if (per) return EdtGrille.dessiner(zone, "type", EdtPeriodes.colonnes(per));
    /* sous la grille : le volume horaire, et à la demande l'écart aux horaires officiels (edt-horaires.js) */
    const bande = el("div", { class: "journeeZoneChronobiologie" });
    const bandeHtml = EdtHoraires.bande();
    bande.innerHTML = html`${bandeHtml}`;
    zone.append(bande);
    const colonnes = joursType.map((j, numeroColonne) => this.colonneType(e, j, numeroColonne, jourAujourdhui));
    /* la grille prend la place qui reste au-dessus de la bande : mesurée une fois la grille posée (sa largeur fixe celle de la bande) */
    let reserve = bande.offsetHeight + 10;
    bande.remove();
    EdtGrille.dessiner(zone, "type", colonnes, { reserve });
    zone.append(bande);
    if (Math.abs(bande.offsetHeight + 10 - reserve) > 3) {
      reserve = bande.offsetHeight + 10;
      bande.remove();
      $("#egType", zone)?.remove();
      EdtGrille.dessiner(zone, "type", colonnes, { reserve });
      zone.append(bande);
    }
    EdtHoraires.brancher(bande, () => Preparer.rendre());
    zone
      .querySelectorAll(".grilleSemaine [data-copie-type]")
      .forEach(
        bouton => (bouton.onclick = () => EdtSemaine.copierType(/** @type {string} */ (bouton.dataset.copieType)))
      );
  },
  /** Enregistre un jour de l'emploi du temps (code demandé), trié par heure de début, puis redessine Préparer.
   *  @param {string} j le jour (« lundi »…) @param {Creneau[]} nouveauPlan ses activités @param {string} [message] message affiché */
  async enregistrerType(j, nouveauPlan, message) {
    if (!(await Code.exiger("Emploi du temps"))) return Preparer.rendre();
    const avant = EdtDonnees.avantChangement();
    const lundi = nouveauPlan
      .filter(source => source.debut && source.fin)
      .map(source => {
        const copie = { ...source, titre: String(source.titre || "").trim() || "Activité" };
        if (!copie.detail) delete copie.detail;
        return copie;
      })
      .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
    assurerIdsCreneaux();
    Creneaux.ids(lundi, Store.get("edt").jours?.[j]);
    const e = structuredClone(Store.get("edt"));
    e.jours = { ...(e.jours || {}), [j]: lundi };
    EdtDonnees.ecrireEdt(e);
    const chev = Creneaux.conflit(lundi),
      figeage = await EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
    if (chev)
      toast(
        html`Attention : « ${chev.titre} » commence avant la fin d'une autre activité${chev.niveau ? " du " + chev.niveau : ""}.`,
        "warn"
      );
    else if (message) toast(message);
    if (figeage.ajd)
      toast(
        "La journée d'aujourd'hui, déjà commencée, garde son déroulé : le changement vaut à partir de la prochaine fois (Le jour › revenir à l'emploi du temps pour l'appliquer dès maintenant)."
      );
    Preparer.rendre();
  },
};

Preparer.declarerJournee({
  fermer: () => EdtGrille.fermer(),
  sous: (/** @type {boolean} */ avecFiches) => PreparerJournee.sous(avecFiches),
  ecran: (/** @type {ElementDePage} */ zone, /** @type {ElementDePage} */ ecran, /** @type {boolean} */ avecFiches) =>
    PreparerJournee.rendre(zone, ecran, avecFiches),
});
/* l'emploi du temps et les jours préparés notent leur état d'avant pour « Annuler » : le modèle (journee/edt-modele.js)
   le reçoit ici, Annuler ne pouvant pas s'y inscrire lui-même (Annuler n'importe pas le modèle, ni le modèle Annuler : couches) */
EdtDonnees.declarerHistorique(Annuler);
