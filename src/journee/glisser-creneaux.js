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
     le plan d'un jour, que le modèle construit avec lui. */
import { esc, html } from "../coeur/page.js";
import { heureTexte, heureVers, minutesDepuisMinuit, plage, texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";

/* un vrai créneau (un objet), pas un trou de la liste */
const estUnCreneau = creneau => creneau && typeof creneau === "object";
/* même activité : même titre (sans accents ni majuscules) et même niveau */
const memeActivite = (ancien, creneau) =>
  texteDeRecherche(ancien.titre) === texteDeRecherche(creneau.titre) &&
  (ancien.niveau || "") === (creneau.niveau || "");
/* règles de reprise d'un identifiant, de la plus sûre à la moins sûre (toujours même niveau) : titre et horaires,
   titre et début, titre seul, horaires et type */
const REGLES_DE_REPRISE = [
  (ancien, creneau) => memeActivite(ancien, creneau) && ancien.debut === creneau.debut && ancien.fin === creneau.fin,
  (ancien, creneau) => memeActivite(ancien, creneau) && ancien.debut === creneau.debut,
  memeActivite,
  (ancien, creneau) =>
    ancien.debut === creneau.debut &&
    ancien.fin === creneau.fin &&
    ancien.type === creneau.type &&
    (ancien.niveau || "") === (creneau.niveau || ""),
];

/* le message d'une activité posée à côté d'une autre : son niveau, ou « en parallèle » */
function messageDeMemeLigne(creneau, liste, rangee, i, copie) {
  return (
    `« ${esc(creneau.titre)} » a lieu en même temps que ` +
    `« ${esc(liste[rangee.k.find(rangCreneau => rangCreneau !== i)]?.titre || "")} ` +
    `»${copie[i].niveau ? ` (${copie[i].niveau})` : " (en parallèle)"}.`
  );
}

/* un identifiant en double est retiré : seul le premier créneau le garde ; rend les identifiants gardés */
function retirerLesDoublons(liste) {
  const pris = new Set();
  for (const creneau of liste) {
    if (!estUnCreneau(creneau)) continue;
    if (creneau.id && !pris.has(creneau.id)) pris.add(creneau.id);
    else delete creneau.id;
  }
  return pris;
}

/* chaque règle, dans l'ordre, rend à un créneau sans identifiant celui de l'ancien qui lui ressemble */
function reprendreLesIdentifiants(liste, libres, pris) {
  for (const regle of REGLES_DE_REPRISE)
    for (const creneau of liste) {
      if (!estUnCreneau(creneau) || creneau.id) continue;
      const k = libres.findIndex(ancien => regle(ancien, creneau));
      if (k < 0) continue;
      creneau.id = libres[k].id;
      pris.add(creneau.id);
      libres.splice(k, 1);
    }
}

/** Les listes de créneaux : rangées (activités au même moment), échanger, à côté, vers un créneau libre, déplacer, pauses, identifiants (ids, nouvelId), html d'une liste. */
const Creneaux = {
  m(h) {
    const minutes = minutesDepuisMinuit(h);
    return Number.isFinite(minutes) ? minutes : 24 * 60;
  },
  /* rangées dans l'ordre des heures ; un trou de 5 minutes ou plus devient un « créneau libre » */
  rangees(liste) {
    const ordre = liste
        .map((creneau, i) => i)
        .sort(
          (premier, second) =>
            this.m(liste[premier].debut) - this.m(liste[second].debut) ||
            (liste[premier].parallele ? 1 : 0) - (liste[second].parallele ? 1 : 0) ||
            premier - second
        ),
      rangees = [];
    for (const i of ordre) {
      const creneau = liste[i],
        rangee = rangees.at(-1),
        debut = this.m(creneau.debut),
        fin = Math.max(debut, this.m(creneau.fin));
      if (rangee && !rangee.pause && creneau.type !== "pause" && debut < rangee.f) {
        rangee.k.push(i);
        rangee.f = Math.max(rangee.f, fin);
        continue;
      }
      if (rangee && debut - rangee.f >= 5 && debut < 24 * 60)
        rangees.push({ libre: true, k: [], d: rangee.f, f: debut });
      rangees.push({ k: [i], d: debut, f: fin, pause: creneau.type === "pause" });
    }
    return rangees.map(rangee => ({ ...rangee, debut: heureVers(rangee.d), fin: heureVers(rangee.f) }));
  },
  /* après chaque changement : dans une rangée, une seule activité « toute la classe » ; les autres sont en parallèle */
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
  /** Échange la place de deux créneaux. */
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
  /* à côté : même horaire que la rangée ; en cours double, un niveau chacun */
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
        mien = cand.includes(creneau.niveau) ? creneau.niveau : cand.find(niveau => niveau !== niveaux[0]) || cand[0];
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
  /** Passe un créneau en ligne libre (sans rangée). */
  versLibre(liste, i, rangee) {
    const creneau = liste[i];
    creneau.debut = rangee.debut;
    creneau.fin = rangee.fin;
    delete creneau.parallele;
    return this.normaliser(liste);
  },
  /* entre deux rangées : les rangées (hors pauses) tournent d'un cran sur les créneaux, qui restent en place */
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
        const ecart = slot.d - rangee.d;
        rangee.k.forEach(rangCreneau => {
          copie[rangCreneau].debut = heureVers(this.m(liste[rangCreneau].debut) + ecart);
          copie[rangCreneau].fin = heureVers(this.m(liste[rangCreneau].fin) + ecart);
        });
      }
    });
    return this.normaliser(copie);
  },
  /* ↑ ↓ : un cran plus tôt ou plus tard */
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
  bornesPause(liste, i) {
    const pause = liste[i],
      debutPause = this.m(pause.debut),
      finPause = this.m(pause.fin);
    let basse = 6 * 60,
      haute = 21 * 60;
    liste.forEach((voisin, rangCreneau) => {
      if (rangCreneau === i || !voisin?.debut || !voisin.fin) return;
      const debut = this.m(voisin.debut),
        fin = this.m(voisin.fin);
      if (fin === debutPause && debut < debutPause) basse = Math.max(basse, debut + 5);
      else if (debut === finPause && fin > finPause) haute = Math.min(haute, fin - 5);
      else if (fin <= debutPause) basse = Math.max(basse, fin);
      else if (debut >= finPause) haute = Math.min(haute, debut);
    });
    return { lo: basse, hi: haute };
  },
  /** Déplace une pause entre deux heures. */
  bougerPause(liste, i, nouveauDebut, nouvelleFin) {
    const pause = liste[i],
      debutPause = this.m(pause.debut),
      finPause = this.m(pause.fin),
      { lo: basse, hi: haute } = this.bornesPause(liste, i);
    if (nouvelleFin - nouveauDebut < 5 || nouveauDebut < basse || nouvelleFin > haute) return null;
    liste.forEach((voisin, rangCreneau) => {
      if (rangCreneau === i || !voisin?.debut || !voisin.fin) return;
      const debut = this.m(voisin.debut),
        fin = this.m(voisin.fin);
      if (fin === debutPause && debut < debutPause) voisin.fin = heureVers(nouveauDebut);
      else if (debut === finPause && fin > finPause) voisin.debut = heureVers(nouvelleFin);
    });
    pause.debut = heureVers(nouveauDebut);
    pause.fin = heureVers(nouvelleFin);
    return this.normaliser(liste);
  },
  /* dans une liste (Le jour) : la pause lâchée entre deux rangées ; null si elle ne bouge pas ou sauterait une autre pause */
  deplacerPause(liste, i, rangVise) {
    const rangees = this.rangees(liste),
      from = rangees.findIndex(rangee => rangee.k.includes(i));
    if (from < 0 || rangVise === from || rangVise === from + 1) return null;
    const dur = this.m(liste[i].fin) - this.m(liste[i].debut),
      entre = rangVise < from ? rangees.slice(rangVise, from) : rangees.slice(from + 1, rangVise);
    if (entre.some(rangee => rangee.pause)) return null;
    const copie = liste.map(creneau => ({ ...creneau })),
      dec = (k, ecart) => {
        copie[k].debut = heureVers(this.m(liste[k].debut) + ecart);
        copie[k].fin = heureVers(this.m(liste[k].fin) + ecart);
      };
    if (rangVise < from) {
      const debutRangee = rangees[rangVise].d;
      entre.forEach(rangee => rangee.k.forEach(rangCreneau => dec(rangCreneau, dur)));
      copie[i].debut = heureVers(debutRangee);
      copie[i].fin = heureVers(debutRangee + dur);
    } else {
      const finRangee = rangees[rangVise - 1].f;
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
  /** Garde les identifiants des créneaux déjà connus. */
  ids(liste, ref = []) {
    if (!Array.isArray(liste)) return liste;
    const pris = retirerLesDoublons(liste);
    // identifiants de la liste d'avant que plus aucun créneau ne porte
    const libres = (Array.isArray(ref) ? ref : []).filter(
      ancien => estUnCreneau(ancien) && ancien.id && !pris.has(ancien.id)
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
  /* chevauchements interdits : deux activités du même fil (même niveau, ni l'une ni l'autre en parallèle) */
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
  poignee: html`<span class="cgPoi" data-poi title="Clic maintenu pour déplacer : sur une autre activité (échange), \
entre deux lignes, sur un créneau libre, ou sur le bord droit d'une ligne (en même temps)">⠿</span>`,
  /* le HTML des rangées ; carte(i, s) rend une activité (un morceau html) et porte data-ci="i" */
  html(liste, carte, { libres = true } = {}) {
    const rangees = this.rangees(liste);
    const morceaux = rangees.map((rangee, numeroRangee) => {
      const avant = html`<div class="cgIns" data-ins="${numeroRangee}"></div>`;
      if (rangee.libre)
        return libres
          ? html`${avant}<div class="cgLib" data-lib="${numeroRangee}"><span>${heureTexte(rangee.d)}</span> Créneau libre jusqu'à ${heureTexte(rangee.f)}</div>`
          : avant;
      const cartes = rangee.k.map(i => carte(i, liste[i])).filter(Boolean);
      if (!cartes.length) return avant;
      const cote =
        !rangee.pause &&
        html`<div class="cgCote" data-cote="${numeroRangee}" title="Lâcher ici : en même temps">∥</div>`;
      return [
        avant,
        html`<div class="rangeeCartesCreneaux${cartes.length > 1 ? " multi" : ""}${rangee.pause ? " pz" : ""}" \
data-numero-rangee-creneaux="${numeroRangee}" style="--n:${cartes.length}">${cartes}${cote}</div>`,
      ];
    });
    return html`${morceaux}<div class="cgIns" data-ins="${rangees.length}"></div>`;
  },
};

/** le geste : clic maintenu sur une poignée [data-poi] (ou la carte entière si poignee = false) */
const GlisserC = {
  /** Branche les gestes de déplacement sur les cartes. */
  brancher(zone, { lire, ecrire, poignee = true }) {
    zone.querySelectorAll("[data-ci]").forEach(cartePose => {
      if (poignee && !cartePose.querySelector("[data-poi]")) return;
      cartePose.addEventListener("pointerdown", evenement => {
        if (
          evenement.button !== 0 ||
          (poignee
            ? !evenement.target.closest("[data-poi]")
            : evenement.target.closest("input,textarea,select,button,a"))
        )
          return;
        evenement.preventDefault();
        const departX = evenement.clientX,
          departY = evenement.clientY;
        let fant = null,
          cible = null;
        /** Suit la souris pendant le glisser. */
        const bouger = e => {
          if (!fant) {
            if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
            const rect = cartePose.getBoundingClientRect();
            fant = cartePose.cloneNode(true);
            fant.classList.add("cgFant");
            Object.assign(fant.style, { width: rect.width + "px", left: rect.left + "px", top: rect.top + "px" });
            fant._dx = departX - rect.left;
            fant._dy = departY - rect.top;
            document.body.append(fant);
            cartePose.classList.add("cgSrc");
            zone.classList.add("glissementEnCours");
            document.body.classList.add("cgGlisse");
          }
          e.preventDefault();
          fant.style.left = e.clientX - fant._dx + "px";
          fant.style.top = e.clientY - fant._dy + "px";
          const zoneCible = this.cibleZone(zone, cartePose, e.clientX, e.clientY);
          if (cible?.element !== zoneCible?.element || cible?.type !== zoneCible?.type) {
            cible?.element.classList.remove("cgSur", "cgSurCote");
            zoneCible?.element.classList.add(zoneCible.type === "cote" ? "cgSurCote" : "cgSur");
          }
          cible = zoneCible;
        };
        /** Termine le glisser. */
        const fin = () => {
          removeEventListener("pointermove", bouger);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
          if (!fant) return;
          this.fin = Date.now();
          fant.remove();
          cartePose.classList.remove("cgSrc");
          zone.classList.remove("glissementEnCours");
          document.body.classList.remove("cgGlisse");
          cible?.element.classList.remove("cgSur", "cgSurCote");
          if (cible) this.lacher(+cartePose.dataset.ci, cible, lire, ecrire);
        };
        addEventListener("pointermove", bouger, { passive: false });
        addEventListener("pointerup", fin);
        addEventListener("pointercancel", fin);
      });
    });
  },
  /* la case visée dans la zone */
  cibleZone(zone, cartePose, x, y) {
    const e = document.elementFromPoint(x, y);
    if (!e || !zone.contains(e)) return null;
    if (cartePose.closest(".pz")) {
      const ins = e.closest("[data-ins]");
      return ins ? { type: "ins", element: ins, numero: +ins.dataset.ins } : null;
    } // une pause : entre deux rangées seulement
    const ins = e.closest("[data-ins]"),
      lib = e.closest("[data-lib]"),
      cote = e.closest("[data-cote]"),
      carte = e.closest("[data-ci]");
    if (ins) return { type: "ins", element: ins, numero: +ins.dataset.ins };
    if (lib) return { type: "lib", element: lib, numero: +lib.dataset.lib };
    if (cote)
      return { type: "cote", element: cote.closest("[data-numero-rangee-creneaux]"), numero: +cote.dataset.cote };
    if (carte && carte !== cartePose && !carte.closest(".pz"))
      return { type: "ech", element: carte, numero: +carte.dataset.ci };
    return null;
  },
  /* une pause se pose seulement entre deux rangées ; elle ne passe pas par-dessus une autre pause */
  lacherPause(i, zoneCible, liste, rangees, ecrire) {
    const creneau = liste[i];
    if (zoneCible.type !== "ins") return;
    const copie = Creneaux.deplacerPause(liste, i, zoneCible.numero);
    const from = rangees.findIndex(rangee => rangee.k.includes(i));
    if (!copie) {
      if (zoneCible.numero !== from && zoneCible.numero !== from + 1)
        toast(
          `« ${esc(creneau.titre)} » ne passe pas par-dessus une autre pause : déplacez-la d'abord jusqu'à elle.`,
          "warn"
        );
      return;
    }
    return ecrire(copie, `« ${esc(creneau.titre)} » : ${plage(copie[i])}.`);
  },
  /** Pose le créneau à l'endroit visé. */
  lacher(i, zoneCible, lire, ecrire) {
    // on travaille sur une copie : la liste d'origine ne change que par ecrire
    const liste = structuredClone(lire()),
      rangees = Creneaux.rangees(liste),
      creneau = liste[i];
    let copie = null,
      message = "";
    if (creneau.type === "pause") return this.lacherPause(i, zoneCible, liste, rangees, ecrire);
    // une activité : échange d'horaires (ech), même ligne qu'une autre (cote), créneau libre (lib) ou entre deux rangées (ins)
    if (zoneCible.type === "ech") {
      if (zoneCible.numero === i) return;
      copie = Creneaux.echanger(liste, i, zoneCible.numero);
      message = `« ${esc(creneau.titre)} » et « ${esc(liste[zoneCible.numero].titre)} » ont échangé leurs horaires.`;
    } else if (zoneCible.type === "cote") {
      const rangee = rangees[zoneCible.numero];
      if (!rangee || (rangee.k.includes(i) && rangee.k.length === 1)) return;
      copie = Creneaux.aCote(liste, i, rangee);
      message = messageDeMemeLigne(creneau, liste, rangee, i, copie);
    } else if (zoneCible.type === "lib") {
      copie = Creneaux.versLibre(liste, i, rangees[zoneCible.numero]);
      message = `« ${esc(creneau.titre)} » : ${plage(copie[i])}.`;
    } else if (zoneCible.type === "ins") {
      copie = Creneaux.deplacer(liste, i, zoneCible.numero);
      if (!copie) {
        if (rangees.find(rangee => rangee.k.includes(i))?.k.length > 1)
          toast(
            "Cette activité partage sa ligne : lâchez-la sur une autre activité (échange) ou sur un créneau libre.",
            "warn"
          );
        return;
      }
      message = `« ${esc(creneau.titre)} » : ${plage(copie[i])}.`;
    }
    // écrire seulement si le déplacement a abouti
    if (copie) ecrire(copie, message);
  },
};

export { Creneaux, GlisserC };
