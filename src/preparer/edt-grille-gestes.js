/* Grille horaire de Préparer, les gestes : glisser une activité (vers un autre jour aussi), tirer son bord bas, la lâcher
   sur une autre (échange, ou en même temps sur son tiers droit), glisser une récréation commune à tous les jours, ajouter
   une activité (« + » d'un jour, clic dans un créneau vide), choisir les colonnes de niveau.
   Couche : fonctions (preparer/). Membres ajoutés à EdtGrille (EdtGrille.declarerPartie) ; emploie Annuler, Creneaux
   (journee/glisser-creneaux.js) et la configuration de la classe (journee/configuration-classe.js).
   Données : n'écrit rien elle-même : chaque colonne fournit lire() et ecrire(nv, msg) (preparer/ma-journee.js) ; un
     changement de colonnes passe par ConfigClasse.proposer.
   Accroches : aucune.
   Pourquoi ainsi : un geste est un petit objet (g) qui garde son état du premier appui au lâcher ; chaque geste est un
     geste d'Annuler (Annuler.lot quand il écrit deux colonnes). */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ConfigClasse } from "../journee/configuration-classe.js";
import { couleur } from "../journee/deroule.js";
import { Creneaux } from "../journee/glisser-creneaux.js";
import { Annuler } from "./annuler.js";
import { EdtGrille } from "./edt-grille.js";
import { EdtSemaine } from "./edt-semaine.js";
import { Preparer } from "./preparer.js";

/* le geste n'a rien changé : mêmes horaires, même colonne, même niveau */
function rienNaChange(geste) {
  if (geste.nd !== geste.debut || geste.nf !== geste.fin || geste.cible !== geste.indexColonne) return false;
  return !geste.voie || geste.voie === geste.creneau.niveau;
}
/** Les éléments de la page sous un point de l'écran (ce sont tous des éléments HTML ou SVG de Glacis). */
const elementsSousLePoint = (x, y) => /** @type {HTMLElement[]} */ (document.elementsFromPoint(x, y));

EdtGrille.declarerPartie({
  /** Appui sur une carte ou sur le fond : prépare le déplacement ou le redimensionnement. */
  appui(evenement, corps) {
    if (evenement.button !== 0 || evenement.target.closest(".egPan")) return;
    const bande = evenement.target.closest(".grilleBande");
    if (bande) return this.appuiBande(evenement, bande, corps);
    const colonne = evenement.target.closest(".grilleJour");
    if (!colonne || colonne.classList.contains("off")) return;
    const carte = evenement.target.closest(".grilleCarte"),
      numeroColonne = +colonne.dataset.col,
      haut = corps.getBoundingClientRect().top;
    if (carte?.classList.contains("fond")) {
      const departX = evenement.clientX,
        departY = evenement.clientY;
      addEventListener(
        "pointerup",
        e => {
          if (Math.abs(e.clientX - departX) < 6 && Math.abs(e.clientY - departY) < 6)
            this.reprendre(numeroColonne, +carte.dataset.blocIndice);
        },
        { once: true }
      );
      return;
    }
    if (!carte) {
      const departX = evenement.clientX,
        departY = evenement.clientY;
      addEventListener(
        "pointerup",
        e => {
          if (Math.abs(e.clientX - departX) < 6 && Math.abs(e.clientY - departY) < 6)
            this.ajouter(
              numeroColonne,
              departY - haut,
              (departX - colonne.getBoundingClientRect().left) / colonne.offsetWidth
            );
        },
        { once: true }
      );
      return;
    }
    const i = +carte.dataset.carteRang,
      creneau = this.cols[carte.dataset.col]?.lire()[i];
    if (!creneau) return;
    const geste = {
      mode: evenement.target.closest(".egPoi") ? "etirer" : "deplacer",
      carte,
      indexColonne: +carte.dataset.col,
      i,
      creneau,
      departX: evenement.clientX,
      departY: evenement.clientY,
      haut,
      debut: minutesDepuisMinuit(creneau.debut),
      fin: minutesDepuisMinuit(creneau.fin),
      bouge: false,
      bornesPause: creneau.type === "pause" ? Creneaux.bornesPause(this.cols[carte.dataset.col].lire(), i) : null,
    }; // une pause reste dans son jour, entre ses bornes
    geste.cible = geste.indexColonne;
    geste.nd = geste.debut;
    geste.nf = geste.fin;
    const deplacer = e => this.bouger(geste, e),
      /** Termine le geste. */
      fin = e => {
        removeEventListener("pointermove", deplacer);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        this.lacher(geste, e);
      };
    addEventListener("pointermove", deplacer);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
    evenement.preventDefault();
  },
  /** Suit la souris et met à jour la position du créneau. */
  bouger(geste, e) {
    if (!geste.bouge && Math.abs(e.clientY - geste.departY) < 5 && Math.abs(e.clientX - geste.departX) < 5) return;
    if (!geste.bouge) {
      geste.bouge = true;
      geste.carte.classList.add("geste");
      document.body.classList.add("egGeste");
    }
    this.calculerPosition(geste, e);
    this.marquerCible(geste, e);
  },
  /* bouger, 0 : la nouvelle position de l'activité (début nd, fin nf) d'après la souris */
  calculerPosition(geste, e) {
    const ecart = this.L.minutes(e.clientY - geste.haut) - this.L.minutes(geste.departY - geste.haut);
    if (geste.mode === "etirer")
      geste.nf = Math.min(
        geste.bornesPause ? geste.bornesPause.hi : 23 * 60 + 55,
        Math.max(geste.debut + this.PAS, this.pas(geste.fin + ecart))
      );
    else if (geste.bornesPause) {
      const dur = geste.fin - geste.debut;
      geste.nd = Math.max(geste.bornesPause.lo, Math.min(geste.bornesPause.hi - dur, this.pas(geste.debut + ecart)));
      geste.nf = geste.nd + dur;
    } else this.deplacerDansLaGrille(geste, ecart, e);
    /* la carte prend la place et l'horaire de la nouvelle position */
    const positionDebut = this.L.y(geste.nd);
    geste.carte.style.top = positionDebut + 1 + "px";
    geste.carte.style.height = Math.max(14, this.L.y(geste.nf) - positionDebut - 3) + "px";
    const entete = $(".grilleCarteHoraire", geste.carte);
    if (entete) entete.textContent = `${heureTexte(geste.nd)} – ${heureTexte(geste.nf)}`;
  },
  /* bouger, 0 ter : sur une autre activité : échange, ou en même temps sur son tiers droit */
  marquerCible(geste, e) {
    const copie = this.activiteSurvolee(geste, e);
    if (geste.sur?.element !== copie?.element || geste.sur?.cote !== copie?.cote) {
      geste.sur?.element.classList.remove("cible", "cibleCote");
      copie?.element.classList.add(copie.cote ? "cibleCote" : "cible");
    }
    geste.sur = copie;
    geste.carte.classList.toggle("conflit", !copie && !geste.bornesPause && this.conflitCandidat(geste));
  },
  /* bouger, 1 : une activité déplacée suit la souris d'une colonne (jour) à l'autre */
  deplacerDansLaGrille(geste, ecart, e) {
    geste.nd = Math.max(6 * 60, Math.min(21 * 60, this.pas(geste.debut + ecart)));
    geste.nf = geste.nd + geste.fin - geste.debut;
    const colonne = elementsSousLePoint(e.clientX, e.clientY).find(
      element => element.classList?.contains("grilleJour") && !element.classList.contains("off")
    );
    if (colonne && +colonne.dataset.col !== geste.cible) {
      geste.cible = +colonne.dataset.col;
      colonne.append(geste.carte);
      Object.assign(geste.carte.style, { left: "2px", width: "calc(100% - 4px)" });
    }
    this.changerDeVoie(geste, colonne || geste.carte.closest(".grilleJour"), e);
  },
  /* bouger, 2 : cours double : une activité d'un niveau glissée dans une autre colonne change de niveau */
  changerDeVoie(geste, jourEl, e) {
    const niveaux = niveauxClasse();
    if (!(niveaux.length > 1 && geste.creneau.niveau && jourEl)) return;
    const rect = jourEl.getBoundingClientRect(),
      k = Math.min(
        niveaux.length - 1,
        Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * niveaux.length))
      );
    if (geste.voie !== niveaux[k]) {
      geste.voie = niveaux[k];
      geste.carte.style.left = `calc(${(k * 100) / niveaux.length}% + var(--egG0, 2px))`;
      geste.carte.style.width = `calc(${100 / niveaux.length}% - var(--egGw, 4px))`;
    }
  },
  /* bouger, 3 : sur une autre activité : échange, ou en même temps sur son tiers droit (null ailleurs) */
  activiteSurvolee(geste, e) {
    const sur =
      geste.mode === "deplacer" &&
      !geste.bornesPause &&
      elementsSousLePoint(e.clientX, e.clientY).find(
        element =>
          element.classList?.contains("grilleCarte") &&
          element !== geste.carte &&
          !element.classList.contains("pz") &&
          !element.classList.contains("fond")
      );
    if (!sur) return null;
    return {
      element: sur,
      indexColonne: +sur.dataset.col,
      i: +sur.dataset.carteRang,
      cote: e.clientX > sur.getBoundingClientRect().left + (sur.offsetWidth * 2) / 3,
    };
  },
  /* les listes après le geste : {colonne: liste} ; m : l'activité déplacée */
  candidat(geste) {
    const src = structuredClone(this.cols[geste.indexColonne].lire()),
      creneau = src[geste.i];
    if (geste.voie && creneau.niveau) creneau.niveau = geste.voie;
    if (geste.mode === "etirer") {
      creneau.fin = heureVers(geste.nf);
      if (this.decaler() && geste.nf !== geste.fin) this.decalerSuite(src, creneau, geste.fin, geste.nf - geste.fin);
      return { L: { [geste.indexColonne]: src }, modele: creneau };
    }
    if (geste.cible === geste.indexColonne) {
      creneau.debut = heureVers(geste.nd);
      creneau.fin = heureVers(geste.nf);
      return { L: { [geste.indexColonne]: src }, modele: creneau };
    }
    const dst = structuredClone(this.cols[geste.cible].lire());
    src.splice(geste.i, 1);
    const modele = { ...creneau, debut: heureVers(geste.nd), fin: heureVers(geste.nf) };
    delete modele.id;
    delete modele.parallele;
    dst.push(modele);
    return { L: { [geste.indexColonne]: src, [geste.cible]: dst }, modele };
  },
  /** Cherche les créneaux qui gênent le créneau déplacé. */
  conflitCandidat(geste) {
    const { L: lignes, modele } = this.candidat(geste),
      plan = lignes[geste.cible];
    return geste.mode === "etirer" ? plan.some(creneau => this.chevauche(plan, creneau)) : this.chevauche(plan, modele);
  },
  /* « Décaler la suite » : les activités du même fil qui suivent sans interruption (jusqu'à une pause) glissent de delta */
  decalerSuite(plan, creneau, ancienneFin, delta) {
    const fil = x => x !== creneau && x?.debut && x.fin && (x.niveau || "") === (creneau.niveau || "");
    const suite = plan
        .filter(creneau => fil(creneau) && !creneau.parallele && minutesDepuisMinuit(creneau.debut) >= ancienneFin)
        .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)),
      avant = new Set();
    let courant = ancienneFin;
    for (const x of suite) {
      if (minutesDepuisMinuit(x.debut) !== courant || x.type === "pause") break;
      courant = minutesDepuisMinuit(x.fin);
      avant.add(x.debut);
      x.debut = heureVers(minutesDepuisMinuit(x.debut) + delta);
      x.fin = heureVers(minutesDepuisMinuit(x.fin) + delta);
    }
    for (const x of plan)
      if (fil(x) && x.parallele && avant.has(x.debut)) {
        x.debut = heureVers(minutesDepuisMinuit(x.debut) + delta);
        x.fin = heureVers(minutesDepuisMinuit(x.fin) + delta);
      }
  },
  /* lacher, 1 : une pause ne change que d'horaire (refusé : elle reprend sa place) */
  lacherPause(geste) {
    const plan = structuredClone(this.cols[geste.indexColonne].lire());
    if (!Creneaux.bougerPause(plan, geste.i, geste.nd, geste.nf)) return Preparer.rendre();
    return this.cols[geste.indexColonne].ecrire(
      plan,
      html`« ${geste.creneau.titre} » : ${heureTexte(geste.nd)} – ${heureTexte(geste.nf)}`
    );
  },
  /* lacher, 2 : le message annoncé : nouvelle fin, ou nouvel horaire (avec le jour et la colonne du niveau s'ils changent) */
  messageDuGeste(geste, titre) {
    if (geste.mode === "etirer") return html`« ${titre} » finit à ${heureTexte(geste.nf)}`;
    return html`« ${titre} » déplacé à ${heureTexte(geste.nd)}${geste.cible !== geste.indexColonne ? html` (${this.cols[geste.cible].nomJour})` : ""}\
${geste.voie && geste.voie !== geste.creneau.niveau ? html` : colonne du ${geste.voie}` : ""}`;
  },
  /** Pose le créneau à sa nouvelle place. */
  async lacher(geste) {
    // fin du geste : on retire les surlignages de la cible
    document.body.classList.remove("egGeste");
    this.finGeste = Date.now();
    geste.sur?.element.classList.remove("cible", "cibleCote");
    // pas de mouvement : c'était un simple clic, on ouvre le panneau de l'activité
    if (!geste.bouge) {
      geste.carte.classList.remove("geste");
      return this.ouvrir(geste.indexColonne, geste.i);
    }
    // lâché sur une autre activité : traité à part
    if (geste.sur) return this.surActivite(geste);
    // rien n'a changé (mêmes horaires, même colonne, même niveau) : on redessine simplement
    if (rienNaChange(geste)) return Preparer.rendre();
    // une pause ne change que d'horaire
    if (geste.bornesPause) return this.lacherPause(geste);
    // plans résultant du geste, calculés avant d'écrire ; un déplacement sur un moment déjà occupé est refusé
    const { L: lignes, modele } = this.candidat(geste),
      titre = geste.creneau.titre;
    if (geste.mode === "deplacer" && this.chevauche(lignes[geste.cible], modele)) {
      toast(html`Ce moment est déjà occupé : « ${titre} » reprend sa place.`, "warn");
      return Preparer.rendre();
    }
    // message annoncé à l'écran, qui sert aussi de libellé pour annuler
    const message = this.messageDuGeste(geste, titre);
    // même colonne : une seule écriture ; sinon deux colonnes changent, annulées ensemble en un seul geste
    if (geste.cible === geste.indexColonne)
      return this.cols[geste.indexColonne].ecrire(Creneaux.normaliser(lignes[geste.indexColonne]), message);
    await Annuler.lot(Annuler.texte(message), async () => {
      await this.cols[geste.indexColonne].ecrire(Creneaux.normaliser(lignes[geste.indexColonne]), message);
      await this.cols[geste.cible].ecrire(Creneaux.normaliser(lignes[geste.cible]), message);
    });
  },
  /* ---------- récréations et pause méridienne communes à tous les jours (bandes) ---------- */
  colsBande(bande) {
    return this.cols
      .map((colonne, numeroColonne) => {
        if (colonne.off) return null;
        const plan = structuredClone(colonne.lire()),
          k = plan.findIndex(
            creneau =>
              creneau?.type === "pause" && creneau.debut === bande.creneau.debut && creneau.fin === bande.creneau.fin
          );
        return k < 0 ? null : { indexColonne: numeroColonne, creneaux: plan, k };
      })
      .filter(Boolean);
  },
  /** Appui sur une bande (pause du midi) : prépare son déplacement. */
  appuiBande(evenement, element, corps) {
    const bande = this.L.bandes[+element.dataset.bande];
    if (!bande) return;
    const dur = bande.fin - bande.debut,
      departY = evenement.clientY,
      haut = corps.getBoundingClientRect().top;
    let limiteBasse = 6 * 60,
      limiteHaute = 21 * 60,
      nouveauDebut = bande.debut,
      bouge = false;
    for (const colonne of this.colsBande(bande)) {
      const bornes = Creneaux.bornesPause(colonne.creneaux, colonne.k);
      limiteBasse = Math.max(limiteBasse, bornes.lo);
      limiteHaute = Math.min(limiteHaute, bornes.hi);
    }
    /** Suit la souris pendant le déplacement de la bande. */
    const deplacer = e => {
      if (!bouge && Math.abs(e.clientY - departY) < 5) return;
      if (!bouge) {
        bouge = true;
        element.classList.add("geste");
        document.body.classList.add("egGeste", "egGesteB");
      }
      nouveauDebut = Math.max(
        limiteBasse,
        Math.min(
          limiteHaute - dur,
          this.pas(bande.debut + this.L.minutes(e.clientY - haut) - this.L.minutes(departY - haut))
        )
      );
      const positionDebut = this.L.y(nouveauDebut);
      element.style.top = positionDebut + 1 + "px";
      element.style.height = Math.max(14, this.L.y(nouveauDebut + dur) - positionDebut - 3) + "px";
      const h = $("span", element);
      if (h) h.textContent = `${heureTexte(nouveauDebut)} – ${heureTexte(nouveauDebut + dur)}`;
    };
    /** Termine le déplacement de la bande. */
    const fin = () => {
      removeEventListener("pointermove", deplacer);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      document.body.classList.remove("egGeste", "egGesteB");
      this.finGeste = Date.now();
      if (!bouge) return this.panneauBande(bande);
      if (nouveauDebut === bande.debut) return Preparer.rendre();
      this.bougerBande(bande, nouveauDebut, nouveauDebut + dur);
    };
    addEventListener("pointermove", deplacer);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
    evenement.preventDefault();
  },
  /* la pause de chaque jour à ses nouveaux horaires (minutes), et/ou renommée */
  async bougerBande(second, nouveauDebut, nouvelleFin, titre) {
    const colonnes = this.colsBande(second),
      ouvert = !!this.selection?.bande;
    for (const colonne of colonnes) {
      if (
        (nouveauDebut !== second.debut || nouvelleFin !== second.fin) &&
        !Creneaux.bougerPause(colonne.creneaux, colonne.k, nouveauDebut, nouvelleFin)
      ) {
        toast(
          html`« ${second.creneau.titre} » ne peut pas aller de ${heureTexte(nouveauDebut)} \
à ${heureTexte(nouvelleFin)} : elle recouvrirait une activité \
(${this.cols[colonne.indexColonne].nomJour}).`,
          "warn"
        );
        return Preparer.rendre();
      }
      if (titre) colonne.creneaux[colonne.k].titre = titre;
    }
    if (ouvert) this.selection = { bande: true, debut: heureVers(nouveauDebut), fin: heureVers(nouvelleFin) };
    const message = titre
      ? html`« ${second.creneau.titre} » devient « ${titre} », tous les jours`
      : html`« ${second.creneau.titre} » : ${heureTexte(nouveauDebut)} – ${heureTexte(nouvelleFin)}, tous les jours`;
    await Annuler.lot(Annuler.texte(message), async () => {
      for (const colonne of colonnes) await this.cols[colonne.indexColonne].ecrire(colonne.creneaux, message);
    });
  },
  /** Ouvre le panneau d'une bande. */
  panneauBande(second) {
    if (!second) return;
    document
      .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
      .forEach(element => element.classList.remove("elementChoisi"));
    this.selection = { bande: true, debut: second.creneau.debut, fin: second.creneau.fin };
    const jours = this.colsBande(second).map(colonne => this.cols[colonne.indexColonne].nomJour);
    let panneau = $("#panneauEdit");
    if (!panneau) {
      panneau = el("div", { class: "egPan", id: "panneauEdit", role: "dialog", "aria-label": "Modifier la pause" });
      document.body.append(panneau);
    }
    panneau.innerHTML = html`<div class="egPanH"><span class="grilleIcone" style="--c:${couleur("pause")}">${html.brut(svg(second.creneau.icone || "soleil"))}</span>\
<b>Tous les jours · ${heureTexte(second.debut)} – ${heureTexte(second.fin)}</b><button class="grillePanneauFermer" data-fermer-panneau title="Fermer (Échap)" \
aria-label="Fermer">${html.brut(svg("fermer"))}</button></div>
      <label class="grilleChamp">Titre<input id="grilleTitre" value="${second.creneau.titre}" placeholder="Récréation, pause méridienne…"></label>
      <div class="grilleChamp">Horaires<div class="egHeures"><input type="time" id="grilleDebut" value="${second.creneau.debut}" step="300" aria-label="Début"> – <input type="time" \
id="grilleFin" value="${second.creneau.fin}" step="300" aria-label="Fin"><span class="small">${EdtSemaine.duree(second.fin - second.debut)}</span></div>
        <span class="small">${jours.join(", ")} : l'activité juste avant et celle juste après suivent. La bande se glisse aussi.</span></div>
      <div class="egPanB"><span style="flex:1"></span><button class="btn egSuppr" data-retirer-creneau>${html.brut(svg("corbeille"))} Retirer de tous les jours</button></div>`;
    $("[data-fermer-panneau]", panneau).onclick = () => this.fermer();
    const champTitre = $("#grilleTitre", panneau);
    champTitre.addEventListener("change", () => {
      const texte = champTitre.value.trim();
      if (texte && texte !== second.creneau.titre) this.bougerBande(second, second.debut, second.fin, texte);
    });
    champTitre.addEventListener("keydown", evenement => {
      if (evenement.key !== "Enter") return;
      evenement.preventDefault();
      champTitre.blur();
    });
    /** Enregistre les heures saisies. */
    const heures = () => {
      const debut = $("#grilleDebut", panneau).value,
        fin = $("#grilleFin", panneau).value;
      if (!debut || !fin || (debut === second.creneau.debut && fin === second.creneau.fin)) return;
      if (minutesDepuisMinuit(fin) <= minutesDepuisMinuit(debut))
        return toast("L'heure de fin doit être après l'heure de début.", "warn");
      this.bougerBande(second, minutesDepuisMinuit(debut), minutesDepuisMinuit(fin));
    };
    this.saisieHeures($(".egHeures", panneau), heures);
    $("[data-retirer-creneau]", panneau).onclick = async () => {
      const message = html`« ${second.creneau.titre} » retirée de tous les jours`;
      this.fermer();
      await Annuler.lot(Annuler.texte(message), async () => {
        for (const colonne of this.colsBande(second)) {
          colonne.creneaux.splice(colonne.k, 1);
          await this.cols[colonne.indexColonne].ecrire(Creneaux.normaliser(colonne.creneaux), message);
        }
      });
    };
  },
  /* lâchée sur une autre activité : échange (jour et horaire) ou en même temps (Creneaux.echanger, Creneaux.aCote) */
  async surActivite(geste) {
    const cible = geste.sur,
      colonneSource = this.cols[geste.indexColonne],
      colonneCible = this.cols[cible.indexColonne],
      creneau = geste.creneau,
      second = colonneCible.lire()[cible.i];
    if (!second || (cible.indexColonne === geste.indexColonne && cible.i === geste.i)) return Preparer.rendre();
    const champs = ["debut", "fin", "parallele"],
      garder = x => Object.fromEntries(champs.filter(champ => x[champ] !== undefined).map(champ => [champ, x[champ]]));
    /** Ferme le menu quand on clique ailleurs. */
    const ailleurs = x => {
      const y = { ...x };
      delete y.id;
      champs.forEach(champ => delete y[champ]);
      return y;
    };
    if (cible.indexColonne === geste.indexColonne) {
      const plan = structuredClone(colonneSource.lire());
      let message;
      if (cible.cote) {
        const rangee = Creneaux.rangees(plan).find(rangee => rangee.k.includes(cible.i));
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
      const rangee = Creneaux.rangees(listeCible).find(rangee => rangee.k.includes(cible.i));
      if (!rangee || rangee.pause) return Preparer.rendre();
      const n = ailleurs(creneau);
      listeCible.push(n);
      Creneaux.aCote(listeCible, listeCible.length - 1, rangee);
      listeSource.splice(geste.i, 1);
      message = html`« ${creneau.titre} » : ${colonneCible.nomJour}, en même temps que « ${second.titre} »`;
    } else {
      listeSource[geste.i] = { ...ailleurs(second), ...garder(creneau) };
      listeCible[cible.i] = { ...ailleurs(creneau), ...garder(second) };
      message = html`« ${creneau.titre} » (${colonneCible.nomJour}) et « ${second.titre} » ont échangé leur jour`;
    }
    await Annuler.lot(Annuler.texte(message), async () => {
      await colonneCible.ecrire(Creneaux.normaliser(listeCible), message);
      await colonneSource.ecrire(Creneaux.normaliser(listeSource), message);
    });
  },
  /* une activité de l'année (en fond, sous une période particulière) reprise dans la période, à modifier (edt-periodes.js) */
  reprendre(numeroColonne, fin) {
    const colonne = this.cols[numeroColonne],
      creneau = colonne?.fond?.[fin];
    if (!creneau || creneau.type === "pause") return;
    /* on garde l'horaire, la matière et le niveau ; la description et les documents de l'activité remplacée n'en sont pas */
    const plan = structuredClone(colonne.lire()),
      id = Creneaux.nouvelId(),
      x = { ...structuredClone(creneau), id };
    ["contenu", "variante", "detail", "ressources", "compte"].forEach(champ => delete x[champ]);
    plan.push(x);
    this.selection = { cle: colonne.cle, id, nouveau: true };
    colonne.ecrire(Creneaux.normaliser(plan), html`« ${creneau.titre} » remplacé pendant la période`);
  },
  /* « + » en haut d'un jour : une activité de 30 minutes après la dernière */
  /* « + » d'un jour : à la fin du jour ; « + » d'une colonne de niveau (cours double) : à la fin de cette colonne */
  ajouterFin(numeroColonne, niveau = null) {
    const colonne = this.cols[numeroColonne];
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
    this.selection = { cle: colonne.cle, id, nouveau: true };
    colonne.ecrire(
      Creneaux.normaliser(plan),
      `Nouvelle activité${niveau ? " du " + niveau : ""} à ${heureTexte(debut)}`
    );
  },
  /* COLONNES DE L'EMPLOI DU TEMPS : une colonne par niveau de la classe ; en ajouter ou en retirer change
     les niveaux de la classe, par la configuration de la classe (journee/configuration-classe.js : Glacis propose les
     réglages utiles, à cocher). Rien n'est effacé : les activités d'un niveau retiré restent dans l'emploi du temps. */
  colonnes(bouton) {
    document.querySelector(".egColsMenu")?.remove();
    const niveauxActuels = niveauxClasse(),
      fenetreMenu = el(
        "div",
        { class: "navMenu egColsMenu", role: "menu" },
        html`<div class="egColsT">Colonnes : ${niveauxActuels.join(" · ")}</div>` +
          (niveauxActuels.length < 3
            ? html`${NIVEAUX.filter(niveau => !niveauxActuels.includes(niveau)).map(
                niveau =>
                  html`<button type="button" role="menuitem" data-add="${niveau}">${html.brut(svg("ajouter"))}Ajouter la colonne ${niveau}</button>`
              )}`
            : html`<div class="small egColsT">Trois colonnes au plus (cours triple).</div>`) +
          (niveauxActuels.length > 1
            ? html`${niveauxActuels.map(
                niveau =>
                  html`<button type="button" role="menuitem" data-ret="${niveau}">${html.brut(svg("fermer"))}Retirer la colonne ${niveau}</button>`
              )}`
            : "")
      );
    document.body.append(fenetreMenu);
    const rect = bouton.getBoundingClientRect();
    fenetreMenu.style.left = Math.max(4, Math.min(rect.left, innerWidth - fenetreMenu.offsetWidth - 4)) + "px";
    fenetreMenu.style.top = Math.min(rect.bottom + 6, innerHeight - fenetreMenu.offsetHeight - 4) + "px";
    /** Ferme le menu. */
    const fermer = evenement => {
      if (!evenement || !fenetreMenu.contains(evenement.target)) {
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
  },
  /* un clic dans un créneau vide : une activité à cette heure (30 minutes, ou jusqu'à la suivante) */
  ajouter(numeroColonne, positionY, niveauFixe) {
    const colonne = this.cols[numeroColonne],
      niveaux = niveauxClasse(),
      minutes = this.pas(this.L.minutes(positionY)),
      plan = structuredClone(colonne.lire());
    const occupe = x =>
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
    if (fin - debut < this.PAS) return;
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
    this.selection = { cle: colonne.cle, id, nouveau: true };
    colonne.ecrire(Creneaux.normaliser(plan), `Nouvelle activité à ${heureTexte(debut)}`);
  },
});
