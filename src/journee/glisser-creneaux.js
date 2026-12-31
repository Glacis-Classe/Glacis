/* GLISSER LES CRÉNEAUX (listes de créneaux : la journée de Préparer › Le jour, « Horaires et activités » ;
   l'emploi du temps et la semaine se règlent dans leur grille horaire, preparer/edt-grille.js)
   Les activités qui ont lieu en même temps sont sur la même ligne (une rangée).
   On attrape une activité (clic maintenu) et on la lâche :
   · sur une autre activité            → elles échangent leurs horaires ;
   · sur le bord droit d'une rangée     → elle a lieu en même temps (« à côté ») ;
   · sur un créneau libre               → elle prend ce créneau ;
   · entre deux rangées                 → elle s'y glisse, les autres avancent ou reculent d'un cran.
   Les horaires restent en place, ce sont les activités qui changent de créneau.
   Une récréation ou la pause méridienne (15 novembre 2026) se lâche entre deux rangées : elle y prend place avec sa
   durée, les rangées qu'elle saute avancent ou reculent d'autant (sans passer une autre pause) ; ses horaires changés
   ailleurs (panneau, grille), l'activité juste avant et celle juste après la suivent (Creneaux.bougerPause).
   En cours double ou triple, deux activités côte à côte reçoivent chacune un niveau ;
   dans une classe à un niveau, la seconde est marquée « en parallèle » (atelier, groupe).
   Couche : fonctions (journee/), le bas du dossier : les listes de créneaux sans le plan d'un jour (Creneaux : rangées,
     échanger, à côté, déplacer, pauses, identifiants) et le geste de glisser (GlisserC). Emploie les niveaux de la classe
     (eleves/) et le socle (heureVers).
   Données : aucune ; travaille sur la liste qu'on lui donne (lire, ecrire).
   Accroches : aucune.
   Pourquoi ainsi : enMemeTemps (le plan d'un jour) est dans edt-modele.js ; ce module ne connaît pas
     le plan d'un jour, que le modèle construit avec lui. La reprise des identifiants (Creneaux.ids) emploie
     identifiants-creneaux.js (décembre 2026). */
import { toast } from "../coeur/messages.js";
import { html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { aGardeSaPlace, direQueCelaAChange, rangDeLActiviteAffichee, rangPourUnGeste } from "./activite-affichee.js";
import { estUnCreneau, reprendreLesIdentifiants, retirerLesDoublons } from "./identifiants-creneaux.js";
import { colonnesDeLaRangee, minutesDUneHeure, rangeesDeCreneaux } from "./rangees-de-creneaux.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** @typedef {import("./rangees-de-creneaux.js").RangeeDeCreneaux} RangeeDeCreneaux */
/** La case visée pendant le glisser : entre deux rangées (ins), créneau libre (lib), bord d'une rangée (cote), autre
 *  activité (ech) ; son élément et son numéro (rangée ou rang de l'activité).
 *  @typedef {{type: string, element: Element, numero: number}} CaseVisee */
/** La liste que le geste fait changer : la lire, puis écrire la nouvelle (avec le message à montrer).
 *  @typedef {{lire(): CreneauDuPlan[], ecrire(liste: CreneauDuPlan[], message: string): unknown, poignee?: boolean}}
 *  ListeGlissee */

/** le message d'une activité posée à côté d'une autre : son niveau, ou « en parallèle »
 *  @param {CreneauDuPlan} creneau @param {CreneauDuPlan[]} liste @param {RangeeDeCreneaux} rangee @param {number} i
 *  @param {CreneauDuPlan[]} copie @returns {string} */
function messageDeMemeLigne(creneau, liste, rangee, i, copie) {
  const voisin = liste[/** @type {number} */ (rangee.k.find(rangCreneau => rangCreneau !== i))],
    precision = copie[i].niveau || "en parallèle";
  return html`« ${creneau.titre} » a lieu en même temps que « ${voisin?.titre || ""} » (${precision}).`;
}

/** Les deux listes ont-elles les mêmes activités, aux mêmes places ? Leurs lignes et leurs créneaux libres sont alors les
 *  mêmes. @param {CreneauDuPlan[]} actuelle @param {CreneauDuPlan[]} affichees @returns {boolean} */
const memesPlaces = (actuelle, affichees) =>
  actuelle.length === affichees.length &&
  affichees.every((affichee, rang) => {
    const rangActuel = rangDeLActiviteAffichee(actuelle, affichee);
    return rangActuel === rang && aGardeSaPlace(actuelle[rang], affichee);
  });

/** Les listes de créneaux : rangées (activités au même moment), échanger, à côté, vers un créneau libre, déplacer, pauses, identifiants (ids, nouvelId), html d'une liste. */
const Creneaux = {
  /** les minutes depuis minuit d'une heure « HH:MM » (24 h si l'heure manque) */
  minutes: minutesDUneHeure,
  /** rangées dans l'ordre des heures (rangees-de-creneaux.js) */
  rangees: rangeesDeCreneaux,
  /** après chaque changement : dans une rangée, une seule activité « toute la classe » ; les autres sont en parallèle
   *  @param {CreneauDuPlan[]} liste @returns {CreneauDuPlan[]} */
  normaliser(liste) {
    for (const rangee of this.rangees(liste)) {
      if (rangee.libre) continue;
      const tous = rangee.k.filter(i => !liste[i].niveau),
        principal = tous.find(i => !liste[i].parallele) ?? tous[0];
      tous.forEach(i => {
        if (i === principal) delete liste[i].parallele;
        else liste[i].parallele = true;
      });
    }
    return liste;
  },
  /** Échange la place de deux créneaux. @param {CreneauDuPlan[]} liste @param {number} i @param {number} j */
  echanger(liste, i, j) {
    const creneauI = liste[i],
      creneauJ = liste[j];
    [creneauI.debut, creneauJ.debut] = [creneauJ.debut, creneauI.debut];
    [creneauI.fin, creneauJ.fin] = [creneauJ.fin, creneauI.fin];
    if (creneauI.parallele !== creneauJ.parallele) {
      const parallele = creneauI.parallele;
      if (creneauJ.parallele) creneauI.parallele = true;
      else delete creneauI.parallele;
      if (parallele) creneauJ.parallele = true;
      else delete creneauJ.parallele;
    }
    return this.normaliser(liste);
  },
  /** à côté : même horaire que la rangée ; en cours double, un niveau chacun
   *  @param {CreneauDuPlan[]} liste @param {number} i @param {RangeeDeCreneaux} rangee */
  aCote(liste, i, rangee) {
    const reference = liste[rangee.k[0]],
      creneau = liste[i];
    creneau.debut = reference.debut;
    creneau.fin = reference.fin;
    const autres = rangee.k.filter(rangCreneau => rangCreneau !== i),
      niveaux = niveauxClasse();
    if (coursDouble()) {
      /* un niveau libre sur cette ligne ; le premier niveau suit la classe entière, il ne peut donc pas côtoyer une activité « tous » */
      const pris = new Set(autres.map(rangCreneau => liste[rangCreneau].niveau).filter(Boolean)),
        tous = autres.some(rangCreneau => !liste[rangCreneau].niveau);
      const cand = niveaux.filter(niveau => !pris.has(niveau) && (niveau !== niveaux[0] || !tous)),
        mien = cand.includes(/** @type {string} */ (creneau.niveau))
          ? creneau.niveau
          : cand.find(niveau => niveau !== niveaux[0]) || cand[0];
      if (mien) {
        creneau.niveau = mien;
        delete creneau.parallele;
      } else {
        delete creneau.niveau;
        creneau.parallele = true;
      }
    } else {
      delete creneau.niveau;
      creneau.parallele = true;
    }
    return this.normaliser(liste);
  },
  /** Passe un créneau en ligne libre (sans rangée). @param {CreneauDuPlan[]} liste @param {number} i @param {RangeeDeCreneaux} rangee */
  versLibre(liste, i, rangee) {
    const creneau = liste[i];
    creneau.debut = rangee.debut;
    creneau.fin = rangee.fin;
    delete creneau.parallele;
    return this.normaliser(liste);
  },
  /** entre deux rangées : les rangées (hors pauses) tournent d'un cran sur les créneaux, qui restent en place
   *  @param {CreneauDuPlan[]} liste @param {number} i @param {number} rangVise @returns {?CreneauDuPlan[]} */
  deplacer(liste, i, rangVise) {
    const rangees = this.rangees(liste),
      rangeesLibres = rangees
        .map((rangee, numeroRangee) => numeroRangee)
        .filter(numeroRangee => !rangees[numeroRangee].libre && !rangees[numeroRangee].pause),
      from = rangeesLibres.find(numeroRangee => rangees[numeroRangee].k.includes(i));
    if (from == null || rangees[from].k.length > 1) return null;
    const position = rangeesLibres.indexOf(from);
    let rangCible = rangeesLibres.filter(numeroRangee => numeroRangee < rangVise).length;
    if (rangCible > position) rangCible--;
    if (position === rangCible) return null;
    const ordre = rangeesLibres.slice();
    ordre.splice(rangCible, 0, ordre.splice(position, 1)[0]);
    const copie = liste.map(creneau => ({ ...creneau }));
    ordre.forEach((numeroRangee, j) => {
      const slot = rangees[rangeesLibres[j]],
        rangee = rangees[numeroRangee];
      if (numeroRangee === rangeesLibres[j]) return;
      if (rangee.k.length === 1) {
        copie[rangee.k[0]].debut = slot.debut;
        copie[rangee.k[0]].fin = slot.fin;
      } else {
        const ecart = slot.debutEnMinutes - rangee.debutEnMinutes;
        rangee.k.forEach(rangCreneau => {
          copie[rangCreneau].debut = heureVers(this.minutes(liste[rangCreneau].debut) + ecart);
          copie[rangCreneau].fin = heureVers(this.minutes(liste[rangCreneau].fin) + ecart);
        });
      }
    });
    return this.normaliser(copie);
  },
  /** ↑ ↓ : un cran plus tôt ou plus tard @param {CreneauDuPlan[]} liste @param {number} i @param {number} sens -1 ou +1
   *  @returns {?CreneauDuPlan[]} */
  cran(liste, i, sens) {
    const rangees = this.rangees(liste),
      rangeesLibres = rangees
        .map((rangee, numeroRangee) => numeroRangee)
        .filter(numeroRangee => !rangees[numeroRangee].libre && !rangees[numeroRangee].pause),
      position = rangeesLibres.findIndex(numeroRangee => rangees[numeroRangee].k.includes(i)),
      rangCible = position + sens;
    if (position < 0 || rangCible < 0 || rangCible >= rangeesLibres.length) return null;
    return this.deplacer(liste, i, sens < 0 ? rangeesLibres[rangCible] : rangeesLibres[rangCible] + 1);
  },
  /* RÉCRÉATIONS ET PAUSE MÉRIDIENNE : bornesPause(l, i) dit jusqu'où la pause l[i] peut aller ; les activités qui la
     touchent (finissent quand elle commence, commencent quand elle finit) la suivent en gardant 5 minutes au moins, les
     autres ne sont jamais recouvertes. bougerPause(l, i, debut, fin) la place (minutes) ou rend null. */
  /** @param {CreneauDuPlan[]} liste @param {number} i @returns {{basse: number, haute: number}} */
  bornesPause(liste, i) {
    const pause = liste[i],
      debutPause = this.minutes(pause.debut),
      finPause = this.minutes(pause.fin);
    let basse = 6 * 60,
      haute = 21 * 60;
    liste.forEach((voisin, rangCreneau) => {
      if (rangCreneau === i || !voisin?.debut || !voisin.fin) return;
      const debut = this.minutes(voisin.debut),
        fin = this.minutes(voisin.fin);
      if (fin === debutPause && debut < debutPause) basse = Math.max(basse, debut + 5);
      else if (debut === finPause && fin > finPause) haute = Math.min(haute, fin - 5);
      else if (fin <= debutPause) basse = Math.max(basse, fin);
      else if (debut >= finPause) haute = Math.min(haute, debut);
    });
    return { basse, haute };
  },
  /** Déplace une pause entre deux heures. @param {CreneauDuPlan[]} liste @param {number} i @param {number} nouveauDebut
   *  @param {number} nouvelleFin (minutes) @returns {?CreneauDuPlan[]} */
  bougerPause(liste, i, nouveauDebut, nouvelleFin) {
    const pause = liste[i],
      debutPause = this.minutes(pause.debut),
      finPause = this.minutes(pause.fin),
      { basse, haute } = this.bornesPause(liste, i);
    if (nouvelleFin - nouveauDebut < 5 || nouveauDebut < basse || nouvelleFin > haute) return null;
    liste.forEach((voisin, rangCreneau) => {
      if (rangCreneau === i || !voisin?.debut || !voisin.fin) return;
      const debut = this.minutes(voisin.debut),
        fin = this.minutes(voisin.fin);
      if (fin === debutPause && debut < debutPause) voisin.fin = heureVers(nouveauDebut);
      else if (debut === finPause && fin > finPause) voisin.debut = heureVers(nouvelleFin);
    });
    pause.debut = heureVers(nouveauDebut);
    pause.fin = heureVers(nouvelleFin);
    return this.normaliser(liste);
  },
  /** dans une liste (Le jour) : la pause lâchée entre deux rangées ; null si elle ne bouge pas ou sauterait une autre pause
   *  @param {CreneauDuPlan[]} liste @param {number} i @param {number} rangVise @returns {?CreneauDuPlan[]} */
  deplacerPause(liste, i, rangVise) {
    const rangees = this.rangees(liste),
      from = rangees.findIndex(rangee => rangee.k.includes(i));
    if (from < 0 || rangVise === from || rangVise === from + 1) return null;
    const dur = this.minutes(liste[i].fin) - this.minutes(liste[i].debut),
      entre = rangVise < from ? rangees.slice(rangVise, from) : rangees.slice(from + 1, rangVise);
    if (entre.some(rangee => rangee.pause)) return null;
    const copie = liste.map(creneau => ({ ...creneau })),
      dec = (/** @type {number} */ k, /** @type {number} */ ecart) => {
        copie[k].debut = heureVers(this.minutes(liste[k].debut) + ecart);
        copie[k].fin = heureVers(this.minutes(liste[k].fin) + ecart);
      };
    if (rangVise < from) {
      const debutRangee = rangees[rangVise].debutEnMinutes;
      entre.forEach(rangee => rangee.k.forEach(rangCreneau => dec(rangCreneau, dur)));
      copie[i].debut = heureVers(debutRangee);
      copie[i].fin = heureVers(debutRangee + dur);
    } else {
      const finRangee = rangees[rangVise - 1].finEnMinutes;
      entre.forEach(rangee => rangee.k.forEach(rangCreneau => dec(rangCreneau, -dur)));
      copie[i].debut = heureVers(finRangee - dur);
      copie[i].fin = heureVers(finRangee);
    }
    return this.normaliser(copie);
  },
  /* IDENTIFIANTS : chaque créneau d'une journée (semaine type, variante, jour préparé) porte un identifiant (id)
     qui le suit quand il change d'horaire ou de nom ; le bilan du jour (coches, notes) s'y rattache.
     ids(l, ref) complète la liste l (modifiée et rendue) : un identifiant en double est retiré ; un créneau sans
     identifiant reprend celui du même créneau dans ref, la liste d'avant (même activité aux mêmes horaires, puis
     même activité au même début, puis même activité, puis même horaire et même matière), sinon en reçoit un nouveau. */
  nouvelId() {
    return "c" + Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  },
  /** Garde les identifiants des créneaux déjà connus.
   *  @template {Array<?import("./identifiants-creneaux.js").CreneauDeListe>} Liste @param {Liste} liste
   *  @param {Array<?import("./identifiants-creneaux.js").CreneauDeListe>} [ref] @returns {Liste} */
  ids(liste, ref = []) {
    if (!Array.isArray(liste)) return liste;
    const pris = retirerLesDoublons(liste);
    // identifiants de la liste d'avant que plus aucun créneau ne porte
    const libres = /** @type {import("./identifiants-creneaux.js").CreneauDeListe[]} */ (
      (Array.isArray(ref) ? ref : []).filter(ancien => estUnCreneau(ancien) && ancien.id && !pris.has(ancien.id))
    );
    reprendreLesIdentifiants(liste, libres, pris);
    // les créneaux restants reçoivent un identifiant neuf, jamais déjà pris
    for (const creneau of liste) {
      if (!estUnCreneau(creneau) || creneau.id) continue;
      let id;
      do id = this.nouvelId();
      while (pris.has(id));
      creneau.id = id;
      pris.add(id);
    }
    return liste;
  },
  /** chevauchements interdits : deux activités du même fil (même niveau, ni l'une ni l'autre en parallèle)
   *  @param {CreneauDuPlan[]} liste @returns {?CreneauDuPlan} */
  conflit(liste) {
    for (let i = 0; i < liste.length; i++)
      for (let j = i + 1; j < liste.length; j++) {
        const creneauA = liste[i],
          creneauB = liste[j];
        if (
          minutesDepuisMinuit(creneauA.debut) < minutesDepuisMinuit(creneauB.fin) &&
          minutesDepuisMinuit(creneauB.debut) < minutesDepuisMinuit(creneauA.fin) &&
          !creneauA.parallele &&
          !creneauB.parallele &&
          (creneauA.niveau || "") === (creneauB.niveau || "")
        )
          return minutesDepuisMinuit(creneauA.debut) <= minutesDepuisMinuit(creneauB.debut) ? creneauB : creneauA;
      }
    return null;
  },
  poignee: html`<span class="poigneeCreneau" data-poi title="Clic maintenu pour déplacer : sur une autre activité (échange), \
entre deux lignes, sur un créneau libre, ou sur le bord droit d'une ligne (en même temps)">⠿</span>`,
  /** le HTML des rangées ; carte(i, s) rend une activité (un morceau html) et porte data-rang-creneau="i"
   *  @param {CreneauDuPlan[]} liste
   *  @param {(rang: number, creneau: CreneauDuPlan) => MorceauHtml | string | false | null | undefined} carte
   *  @param {{libres?: boolean}} [options] @returns {string} */
  html(liste, carte, { libres = true } = {}) {
    const rangees = this.rangees(liste);
    const morceaux = rangees.map((rangee, numeroRangee) => {
      const avant = html`<div class="insertionCreneau" data-ins="${numeroRangee}"></div>`;
      if (rangee.libre)
        return libres
          ? html`${avant}<div class="creneauLibre" data-lib="${numeroRangee}"><span>${heureTexte(rangee.debutEnMinutes)}</span> Créneau libre jusqu'à ${heureTexte(rangee.finEnMinutes)}</div>`
          : avant;
      const colonnes = colonnesDeLaRangee(rangee.k, liste).flatMap(rangs => {
        const cartes = rangs.map(i => carte(i, liste[i])).filter(Boolean);
        return cartes.length > 1 ? [html`<div class="colonneDeCreneaux">${cartes}</div>`] : cartes;
      });
      if (!colonnes.length) return avant;
      const cote =
        !rangee.pause &&
        html`<div class="coteEnMemeTemps" data-cote="${numeroRangee}" title="Lâcher ici : en même temps">∥</div>`;
      return [
        avant,
        html`<div class="rangeeCartesCreneaux${colonnes.length > 1 ? " multi" : ""}${rangee.pause ? " creneauPause" : ""}" \
data-numero-rangee-creneaux="${numeroRangee}" style="--n:${colonnes.length}">${colonnes}${cote}</div>`,
      ];
    });
    return html`${morceaux}<div class="insertionCreneau" data-ins="${rangees.length}"></div>`;
  },
};

/** le geste : clic maintenu sur une poignée [data-poi] (ou la carte entière si poignee = false) */
const GlisserC = {
  /** Branche les gestes de déplacement sur les cartes, juste après leur dessin : la liste lue ici est celle que l'on voit.
   *  @param {Element} zone @param {ListeGlissee} liste */
  brancher(zone, { lire, ecrire, poignee = true }) {
    const affichees = [...lire()];
    zone.querySelectorAll("[data-rang-creneau]").forEach((/** @type {HTMLElement} */ cartePose) => {
      if (poignee && !cartePose.querySelector("[data-poi]")) return;
      cartePose.addEventListener("pointerdown", evenement => {
        if (
          evenement.button !== 0 ||
          (poignee
            ? !(/** @type {Element} */ (evenement.target).closest("[data-poi]"))
            : /** @type {Element} */ (evenement.target).closest("input,textarea,select,button,a"))
        )
          return;
        evenement.preventDefault();
        const departX = evenement.clientX,
          departY = evenement.clientY;
        /** @type {?(HTMLElement & {_dx: number, _dy: number})} la copie de la carte qui suit la souris */
        let fant = null,
          /** @type {?CaseVisee} */
          cible = null;
        /** Suit la souris pendant le glisser. @param {PointerEvent} e */
        const bouger = e => {
          if (!fant) {
            if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
            const rect = cartePose.getBoundingClientRect();
            fant = /** @type {HTMLElement & {_dx: number, _dy: number}} */ (cartePose.cloneNode(true));
            fant.classList.add("fantomeCreneau");
            Object.assign(fant.style, { width: rect.width + "px", left: rect.left + "px", top: rect.top + "px" });
            fant._dx = departX - rect.left;
            fant._dy = departY - rect.top;
            document.body.append(fant);
            cartePose.classList.add("creneauSource");
            zone.classList.add("glissementEnCours");
            document.body.classList.add("corpsEnGlissement");
          }
          e.preventDefault();
          fant.style.left = e.clientX - fant._dx + "px";
          fant.style.top = e.clientY - fant._dy + "px";
          const zoneCible = this.cibleZone(zone, cartePose, e.clientX, e.clientY);
          if (cible?.element !== zoneCible?.element || cible?.type !== zoneCible?.type) {
            cible?.element.classList.remove("survolCreneau", "survolCote");
            zoneCible?.element.classList.add(zoneCible.type === "cote" ? "survolCote" : "survolCreneau");
          }
          cible = zoneCible;
        };
        /** Termine le glisser. */
        const fin = () => {
          removeEventListener("pointermove", bouger);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
          if (!fant) return;
          /** @type {{fin?: number}} */ (this).fin = Date.now(); // un clic juste après le glisser ne compte pas
          fant.remove();
          cartePose.classList.remove("creneauSource");
          zone.classList.remove("glissementEnCours");
          document.body.classList.remove("corpsEnGlissement");
          cible?.element.classList.remove("survolCreneau", "survolCote");
          if (cible)
            this.lacher(+(/** @type {string} */ (cartePose.dataset.rangCreneau)), cible, affichees, { lire, ecrire });
        };
        addEventListener("pointermove", bouger, { passive: false });
        addEventListener("pointerup", fin);
        addEventListener("pointercancel", fin);
      });
    });
  },
  /** la case visée dans la zone @param {Element} zone @param {HTMLElement} cartePose @param {number} x @param {number} y
   *  @returns {?CaseVisee} */
  cibleZone(zone, cartePose, x, y) {
    const e = document.elementFromPoint(x, y);
    if (!e || !zone.contains(e)) return null;
    if (cartePose.closest(".creneauPause")) {
      const ins = e.closest("[data-ins]");
      return ins ? { type: "ins", element: ins, numero: +(/** @type {string} */ (ins.dataset.ins)) } : null;
    } // une pause : entre deux rangées seulement
    const ins = e.closest("[data-ins]"),
      lib = e.closest("[data-lib]"),
      cote = e.closest("[data-cote]"),
      carte = e.closest("[data-rang-creneau]");
    if (ins) return { type: "ins", element: ins, numero: +(/** @type {string} */ (ins.dataset.ins)) };
    if (lib) return { type: "lib", element: lib, numero: +(/** @type {string} */ (lib.dataset.lib)) };
    if (cote)
      return {
        type: "cote",
        element: /** @type {Element} */ (cote.closest("[data-numero-rangee-creneaux]")),
        numero: +(/** @type {string} */ (cote.dataset.cote)),
      };
    if (carte && carte !== cartePose && !carte.closest(".creneauPause"))
      return { type: "ech", element: carte, numero: +(/** @type {string} */ (carte.dataset.rangCreneau)) };
    return null;
  },
  /** une pause se pose seulement entre deux rangées ; elle ne passe pas par-dessus une autre pause
   *  @param {number} i @param {CaseVisee} zoneCible @param {CreneauDuPlan[]} liste @param {RangeeDeCreneaux[]} rangees
   *  @param {ListeGlissee["ecrire"]} ecrire */
  lacherPause(i, zoneCible, liste, rangees, ecrire) {
    const creneau = liste[i];
    if (zoneCible.type !== "ins") return;
    const copie = Creneaux.deplacerPause(liste, i, zoneCible.numero);
    const from = rangees.findIndex(rangee => rangee.k.includes(i));
    if (!copie) {
      if (zoneCible.numero !== from && zoneCible.numero !== from + 1)
        toast(
          `« ${creneau.titre} » ne passe pas par-dessus une autre pause : déplacez-la d'abord jusqu'à elle.`,
          "warn"
        );
      return;
    }
    return ecrire(copie, html`« ${creneau.titre} » : ${plage(copie[i])}.`);
  },
  /** Pose le créneau à l'endroit visé, s'il y est toujours : un autre poste a pu changer la liste depuis son dessin.
   *  @param {number} rang celui de la carte tenue, dans la liste affichée @param {CaseVisee} caseVisee
   *  @param {CreneauDuPlan[]} affichees la liste que l'on voit @param {ListeGlissee} liste */
  lacher(rang, caseVisee, affichees, { lire, ecrire }) {
    const actuelle = lire(),
      echange = caseVisee.type === "ech",
      i = rangPourUnGeste(actuelle, affichees[rang]),
      numero = i >= 0 && echange ? rangPourUnGeste(actuelle, affichees[caseVisee.numero]) : caseVisee.numero;
    if (i < 0 || numero < 0) return;
    /* entre deux lignes, sur un créneau libre ou à côté d'une ligne : la case visée se compte dans la journée entière */
    if (!echange && !memesPlaces(actuelle, affichees)) return direQueCelaAChange("Cette journée");
    this.poser(i, { ...caseVisee, numero }, structuredClone(actuelle), ecrire);
  },
  /** Le changement que demande la case visée, puis son écriture. @param {number} i @param {CaseVisee} zoneCible
   *  @param {CreneauDuPlan[]} liste une copie : la liste d'origine ne change que par ecrire
   *  @param {ListeGlissee["ecrire"]} ecrire */
  poser(i, zoneCible, liste, ecrire) {
    const rangees = Creneaux.rangees(liste),
      creneau = liste[i];
    /** @type {?CreneauDuPlan[]} */
    let copie = null,
      message = "";
    if (creneau.type === "pause") return this.lacherPause(i, zoneCible, liste, rangees, ecrire);
    // une activité : échange d'horaires (ech), même ligne qu'une autre (cote), créneau libre (lib) ou entre deux rangées (ins)
    if (zoneCible.type === "ech") {
      if (zoneCible.numero === i) return;
      copie = Creneaux.echanger(liste, i, zoneCible.numero);
      message = html`« ${creneau.titre} » et « ${liste[zoneCible.numero].titre} » ont échangé leurs horaires.`;
    } else if (zoneCible.type === "cote") {
      const rangee = rangees[zoneCible.numero];
      if (!rangee || (rangee.k.includes(i) && rangee.k.length === 1)) return;
      copie = Creneaux.aCote(liste, i, rangee);
      message = messageDeMemeLigne(creneau, liste, rangee, i, copie);
    } else if (zoneCible.type === "lib") {
      copie = Creneaux.versLibre(liste, i, rangees[zoneCible.numero]);
      message = html`« ${creneau.titre} » : ${plage(copie[i])}.`;
    } else if (zoneCible.type === "ins") {
      copie = Creneaux.deplacer(liste, i, zoneCible.numero);
      if (!copie) {
        if (/** @type {number} */ (rangees.find(rangee => rangee.k.includes(i))?.k.length) > 1)
          toast(
            "Cette activité partage sa ligne : lâchez-la sur une autre activité (échange) ou sur un créneau libre.",
            "warn"
          );
        return;
      }
      message = html`« ${creneau.titre} » : ${plage(copie[i])}.`;
    }
    // écrire seulement si le déplacement a abouti
    if (copie) ecrire(copie, message);
  },
};

export { Creneaux, GlisserC };
