/* PRÉPARER › EMPLOI DU TEMPS ET LA SEMAINE EN GRILLE HORAIRE (décision D2 révisée du 11 novembre 2026 :
   la grille seule, la vue en liste est retirée)
   · LIRE (4 a) : un axe des heures commun à tous les jours ; chaque horaire de la semaine est une borne, une tranche a
     la hauteur de sa durée, étirée pour qu'une activité courte reste lisible ; récréations et pause méridienne communes à
     tous les jours en bandes (la pause méridienne resserrée) ; jour courant en couleur, trait « maintenant » ;
     cours double ou triple : une voie par niveau ; activités en même temps (∥) côte à côte ; chevauchement en rouge.
   · ÉCRIRE (4 b) : glisser une activité (pas de 5 minutes ; vers un autre jour aussi) ; lâchée sur une autre activité :
     elles échangent leur place (leur jour et leur horaire), ou, sur son tiers droit, elle a lieu en même temps (∥, ou un
     niveau chacun en cours double) ; tirer son bord bas (durée),
     « Décaler la suite » (prefs.edtDecaler : les activités qui suivent sans interruption, jusqu'à une pause, glissent
     d'autant), chevauchement en rouge pendant le geste ; un clic ouvre le panneau d'édition unique (titre, matière,
     nouvelle matière, horaires, niveau, description, documents joints, rituel rattaché, en même temps, scinder, fusionner,
     retirer) ; « + » en haut d'un jour ajoute une activité après la dernière ; un clic dans un créneau vide crée une activité (le trou entier s'il dure une heure au plus).
     Récréations et pause méridienne (15 novembre 2026) : la bande commune à tous les jours se glisse (tous les jours à la
     fois) et un clic la règle (titre, horaires, retirer) ; une pause propre à un jour se glisse dans son jour ; l'activité
     juste avant et celle juste après suivent, aucune autre n'est recouverte (Creneaux.bougerPause, glisser-creneaux.js).
   Chaque colonne fournit lire() et ecrire(nv, msg) (ma-journee.js : PreparerJournee.enregistrerType pour l'emploi du temps,
   CJ.enregistrerPlan pour un jour) ; chaque geste est un geste d'Annuler (preparer/annuler.js).
   · LE PANNEAU EST COMMUN (11 novembre 2026, harmonisation) : « Le jour » (preparer/apres-classe.js, quoi « jour ») l'ouvre aussi,
     dans Préparer et sur l'Accueil après la classe ; pour un jour (La semaine, Le jour), il porte en plus la « Séance du
     jour » (contenu) et le « Matériel » ; le rituel rattaché (volume horaire) n'est que dans l'emploi du temps.
   Couche : fonctions (preparer/) ; les gestes et le panneau sont des parties de l'objet (edt-grille-gestes.js,
     edt-grille-panneau.js : EdtGrille.declarerPartie) ; emploie les élèves (niveauxClasse) et la journée
     (journee/deroule.js : couleur ; rendu.js : lieuTexte ; edt-modele.js) ; Ma journée, l'impression, les périodes et
     « Le jour » (apres-classe.js) l'emploient.
   Données : lit l'emploi du temps (Store « edt » : alternance) ; n'écrit rien elle-même (les colonnes écrivent).
   Accroches : écoute « vue:quitter » (ferme le panneau). */
import { Crochets } from "../coeur/crochets.js";
import { EDITION } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { heureTexte, maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { couleur } from "../journee/deroule.js";
import { assurerIdsCreneaux } from "../journee/edt-modele.js";
import { lieuTexte } from "../journee/rendu.js";
import { EdtChrono } from "./edt-chrono.js";
import { EdtSemaine } from "./edt-semaine.js";
import { Preparer } from "./preparer.js";

/* Les morceaux de page de la grille : chacun rend un petit gabarit HTML, pour que les fonctions de l'objet se lisent
   sans faire défiler une longue ligne. */

/* une carte basse a moins de place : « xs » (une ligne), « s » (deux lignes) */
function tailleDeCarte(h) {
  if (h < 52) return " xs";
  if (h < 62) return " s";
  return "";
}

/* les marques d'une carte : pause, chevauchement, séance écrite, en même temps, période particulière */
function marquesDeCarte(item, bloc) {
  return [
    item.type === "pause" ? " pz" : "",
    bloc.conflit ? " conflit" : "",
    item.contenu ? " ok" : "",
    item.parallele ? " pll" : "",
    item.variante ? " var" : "",
  ].join("");
}

/* la place d'une carte dans son jour (hauteur, part de la largeur) et sa couleur */
function styleCarte(bloc, top, h) {
  const gauche = (bloc.x0 * 100).toFixed(3),
    largeur = ((bloc.x1 - bloc.x0) * 100).toFixed(3);
  const place = `left:calc(${gauche}% + var(--egG0, 2px));width:calc(${largeur}% - var(--egGw, 4px))`;
  return `top:${top}px;height:${h}px;${place};--c:${couleur(bloc.creneau.type)}`;
}

/* la bulle d'une carte : titre, horaire, période particulière, chevauchement */
function bulleDeCarte(item, bloc, plage) {
  const periode = item.variante ? ` · période particulière « ${item.variante} »` : "",
    conflit = bloc.conflit ? " · chevauche une autre activité" : "";
  return `${item.titre} · ${plage}${periode}${conflit}`;
}

/* le titre d'une activité pour un niveau : le premier niveau a le titre de l'activité, les autres le leur s'il existe */
function titreDuNiveau(item, niveau, niveaux) {
  if (niveau === niveaux[0]) return item.titre;
  return item.variantesParNiveau?.[niveau]?.titre || item.titre;
}

/* le trombone d'une carte qui a des documents joints, avec leur nombre en bulle */
function pastilleDocuments(documents) {
  if (!documents?.length) return "";
  const pluriel = documents.length > 1 ? "s" : "";
  return html`<span class="grilleCarteRessources" title="${documents.length} document${pluriel} joint${pluriel}">📎</span>`;
}

/* une récréation ou la pause méridienne : une bande sur toute la largeur de la grille */
function htmlBande(bande, indice, y) {
  const positionDebut = y(bande.debut),
    hauteur = y(bande.fin) - positionDebut - 3;
  const horaire = `${heureTexte(bande.debut)} – ${heureTexte(bande.fin)}`;
  const ouverture = html`<div class="grilleBande${bande.midi ? " midi" : ""}" data-bande="${indice}" tabindex="0" title="Glisser pour déplacer (tous les jours) · clic : modifier"`;
  const contenuHtml = html`${html.brut(svg(bande.creneau.icone || "soleil"))}<b>${bande.creneau.titre}</b><span>${horaire}</span>`;
  return html`${ouverture} style="top:${positionDebut + 1}px;height:${hauteur}px">${contenuHtml}</div>`;
}

/* le trait « maintenant » : l'heure sur l'axe et un trait sur le jour d'aujourd'hui */
function traitMaintenant(position, minutes, rangDuJour, nombreDeJours) {
  if (position == null) return "";
  return html`<div class="egMaint" style="top:${position}px"><span class="egMaintH">${heureTexte(minutes)}</span><i style="left:calc(${rangDuJour} * (100% + .5rem) / ${nombreDeJours})"></i></div>`;
}

/* le bouton du coin de la grille : ajouter ou retirer une colonne de niveau (cours double, cours triple) */
function boutonColonnes() {
  const bulle =
    "Colonnes de l'emploi du temps : une par niveau de la classe (cours double, cours triple) ; en ajouter ou en retirer";
  return html`<button type="button" class="btn mini egCols" data-cols title="${bulle}">${html.brut(svg("ajouter"))}<span>Colonne</span></button>`;
}

/* le titre d'un jour en tête de la grille : son nom, ses outils et, pour un cours double, un bouton « + » par niveau */
function enteteDuJour(colonne, numeroColonne, niveaux) {
  const classes = `grilleJourEntete${colonne.auj ? " auj" : ""}${colonne.off ? " off" : ""}`;
  const boutons = niveaux.map(niveau => boutonVoie(colonne, numeroColonne, niveau));
  const voies = niveaux.length > 1 && !colonne.off ? html`<span class="egVoies">${boutons}</span>` : "";
  const sousTitreHtml = colonne.sousTitre ? html` <small class="egPerN">${colonne.sousTitre}</small>` : "";
  const titreHtml = html`<div class="grilleJourTitre"><b>${colonne.titre}${sousTitreHtml}</b>${colonne.outils || ""}</div>`;
  return html`<div class="${classes}" ${colonne.attr || ""} data-col="${numeroColonne}">${titreHtml}${colonne.sous || ""}${voies}</div>`;
}

/* le bouton « + » d'un niveau en tête d'un jour : ajoute une activité de ce niveau à la fin du jour */
function boutonVoie(colonne, numeroColonne, niveau) {
  const bulle = `Colonne du ${niveau} : ajouter une activité du ${niveau} à la fin du ${colonne.nomJour || colonne.titre}`;
  return html`<button type="button" class="egVoie" data-voie="${numeroColonne}" data-voie-niveau="${niveau}" title="${bulle}">${niveau}${html.brut(svg("ajouter"))}</button>`;
}

/** La grille horaire de Préparer (emploi du temps, semaine) : axe du temps, cartes, gestes et panneau d'édition commun. */
const EdtGrille = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de la grille écrite dans un autre module (edt-grille-gestes.js, edt-grille-panneau.js) y ajoute ses
   *  membres ; elle ne peut pas en remplacer un (la grille n'est pas écrite en un seul fichier).
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`EdtGrille.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  PAS: 5,
  selection: null,
  cols: [],
  L: null,
  finGeste: 0,
  decaler() {
    return Prefs.lire().edtDecaler !== false;
  },
  pas(minutes) {
    return Math.round(minutes / this.PAS) * this.PAS;
  },
  /** Les pauses présentes à la même heure dans tous les jours affichés : des bandes qui traversent la grille (« midi » : 1 h ou plus). */
  bandesCommunes(plans, cle) {
    if (plans.length < 2) return [];
    return plans[0]
      .filter(
        item => item.type === "pause" && plans.every(plan => plan.some(x => x.type === "pause" && cle(x) === cle(item)))
      )
      .map(item => ({
        creneau: item,
        debut: minutesDepuisMinuit(item.debut),
        fin: minutesDepuisMinuit(item.fin),
        midi: minutesDepuisMinuit(item.fin) - minutesDepuisMinuit(item.debut) >= 60,
      }));
  },
  /** ---------- l'axe du temps ----------
     plans : les listes des jours affichés. Rend {t, y(m), minutes(y), total, bandes, debut, fin}. */
  mise(plans, hauteurTotale) {
    const cle = item => item.debut + "-" + item.fin,
      instants = new Set();
    for (const plan of plans)
      for (const item of plan) {
        instants.add(minutesDepuisMinuit(item.debut));
        instants.add(minutesDepuisMinuit(item.fin));
      }
    const triees = [...instants].sort((premier, second) => premier - second);
    if (triees.length < 2) (triees.push((triees[0] ?? 510) + 60), triees.sort((premier, second) => premier - second));
    const bandes = this.bandesCommunes(plans, cle);
    /** @type {{debut: number, fin: number, dur: number, midi?: *}[]} */
    const seg = [];
    for (let i = 0; i < triees.length - 1; i++)
      seg.push({ debut: triees[i], fin: triees[i + 1], dur: triees[i + 1] - triees[i] });
    seg.forEach(x => (x.midi = bandes.find(bande => bande.midi && x.debut >= bande.debut && x.fin <= bande.fin)));
    const petit = hauteurTotale < 640,
      HMIN = petit ? 24 : 30,
      hauteurBande = petit ? 20 : 26,
      hauteurMidi = petit ? 34 : 44;
    const etirer = [
      ...plans.flatMap(plan =>
        plan
          .filter(item => !(item.type === "pause" && bandes.some(bande => cle(bande.creneau) === cle(item))))
          .map(item => ({ debut: minutesDepuisMinuit(item.debut), fin: minutesDepuisMinuit(item.fin), min: HMIN }))
      ),
      ...bandes.filter(bande => !bande.midi).map(bande => ({ debut: bande.debut, fin: bande.fin, min: hauteurBande })),
    ].sort((x, y) => x.fin - x.debut - (y.fin - y.debut));
    /** Calcule la hauteur de chaque segment pour un facteur d'échelle donné. */
    const hauteurs = k => {
      const h = seg.map(x => (x.midi ? hauteurMidi / seg.filter(y => y.midi === x.midi).length : x.dur * k));
      for (const ligneEtiree of etirer) {
        const indices = [];
        seg.forEach((x, i) => {
          if (x.debut >= ligneEtiree.debut && x.fin <= ligneEtiree.fin && !x.midi) indices.push(i);
        });
        const total = indices.reduce((total, i) => total + h[i], 0);
        if (indices.length && total < ligneEtiree.min) {
          const duree = indices.reduce((total, i) => total + seg[i].dur, 0) || 1;
          for (const i of indices) h[i] += ((ligneEtiree.min - total) * seg[i].dur) / duree;
        }
      }
      return h;
    };
    let bas = 0.2,
      haut = 8;
    for (let n = 0; n < 28; n++) {
      const milieu = (bas + haut) / 2;
      hauteurs(milieu).reduce((total, hauteur) => total + hauteur, 0) > hauteurTotale
        ? (haut = milieu)
        : (bas = milieu);
    }
    const h = hauteurs(bas),
      positions = new Map([[triees[0], 0]]);
    seg.forEach((x, i) => positions.set(x.fin, positions.get(x.debut) + h[i]));
    const total = positions.get(triees.at(-1)),
      echelle = bas;
    /** Convertit une heure (en minutes) en position verticale. */
    const y = minutes => {
      if (positions.has(minutes)) return positions.get(minutes);
      if (minutes < triees[0]) return (minutes - triees[0]) * echelle;
      if (minutes > triees.at(-1)) return total + (minutes - triees.at(-1)) * echelle;
      const x = seg.find(segment => minutes > segment.debut && minutes < segment.fin);
      return positions.get(x.debut) + ((positions.get(x.fin) - positions.get(x.debut)) * (minutes - x.debut)) / x.dur;
    };
    /** Convertit une position verticale en heure (en minutes). */
    const minutes = position => {
      if (position <= 0) return triees[0] + position / echelle;
      if (position >= total) return triees.at(-1) + (position - total) / echelle;
      const x = seg.find(segment => position >= positions.get(segment.debut) && position <= positions.get(segment.fin));
      const hauteurSegment = positions.get(x.fin) - positions.get(x.debut) || 1;
      return x.debut + (x.dur * (position - positions.get(x.debut))) / hauteurSegment;
    };
    return { instants: triees, y, minutes, total, bandes, debut: triees[0], fin: triees.at(-1) };
  },
  /** Les rangs des niveaux qui ont déjà une activité à eux pendant cette activité commune. */
  niveauxOccupes(plan, niveaux, item) {
    // vrai pour une activité d'un niveau qui a lieu en même temps que l'activité commune
    const pendant = creneau =>
      creneau !== item &&
      creneau?.niveau &&
      niveaux.includes(creneau.niveau) &&
      minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(item.fin) &&
      minutesDepuisMinuit(creneau.fin) > minutesDepuisMinuit(item.debut);
    return new Set(plan.filter(pendant).map(creneau => niveaux.indexOf(creneau.niveau)));
  },
  /** ---------- la place de chaque activité dans sa colonne ----------
     cours double : une voie par niveau ; une activité de toute la classe couvre les voies des niveaux qui n'ont rien d'autre
     à ce moment ; des activités qui se chevauchent dans la même voie (∥, ou un chevauchement à corriger) se partagent la largeur.
     @param {object[]} plan @param {string[]} niveaux @param {function(object): boolean} [sauf] activités à écarter */
  places(plan, niveaux, sauf = () => false) {
    const n = niveaux.length,
      out = [];
    plan.forEach((item, i) => {
      if (!item?.debut || !item.fin || (item.niveau && !niveaux.includes(item.niveau)) || sauf(item)) return;
      let groupe = 0,
        w = n;
      if (n > 1) {
        if (item.niveau) {
          groupe = niveaux.indexOf(item.niveau);
          w = 1;
        } else {
          const pris = this.niveauxOccupes(plan, niveaux, item);
          const libres = niveaux.map((niveau, indice) => indice).filter(niveau => !pris.has(niveau));
          groupe = libres[0] ?? 0;
          w = libres.length ? libres.at(-1) - groupe + 1 : 1;
        }
      }
      out.push({
        creneau: item,
        i,
        groupe,
        w,
        debut: minutesDepuisMinuit(item.debut),
        fin: minutesDepuisMinuit(item.fin),
        k: 0,
        colonnes: 1,
      });
    });
    const groupes = new Map();
    for (const bloc of out) {
      const cle = bloc.groupe + "/" + bloc.w;
      if (!groupes.has(cle)) groupes.set(cle, []);
      groupes.get(cle).push(bloc);
    }
    for (const groupe of groupes.values()) {
      groupe.sort(
        (premier, second) =>
          premier.debut - second.debut || (premier.creneau.parallele ? 1 : 0) - (second.creneau.parallele ? 1 : 0)
      );
      let amas = [],
        fin = -1;
      /** Ferme le groupe de cartes en cours. */
      const clore = () => {
        const fins = [];
        for (const bloc of amas) {
          let k = fins.findIndex(fin => fin <= bloc.debut);
          if (k < 0) {
            k = fins.length;
            fins.push(0);
          }
          fins[k] = bloc.fin;
          bloc.k = k;
        }
        amas.forEach(bloc => (bloc.colonnes = fins.length));
        amas = [];
      };
      for (const bloc of groupe) {
        if (amas.length && bloc.debut >= fin) clore();
        amas.push(bloc);
        fin = Math.max(fin, bloc.fin);
      }
      if (amas.length) clore();
    }
    for (const bloc of out) {
      bloc.x0 = (bloc.groupe + (bloc.w * bloc.k) / bloc.colonnes) / n;
      bloc.x1 = (bloc.groupe + (bloc.w * (bloc.k + 1)) / bloc.colonnes) / n;
      bloc.conflit = this.chevauche(plan, bloc.creneau);
    }
    return out;
  },
  /** Dessine la carte d'une activité : son en-tête, puis deux lignes (titre et pastilles, puis lieu et semaine). */
  carte(bloc, top, h, numeroColonne, detail) {
    const item = bloc.creneau,
      taille = tailleDeCarte(h),
      niveaux = niveauxClasse(),
      plage = `${heureTexte(bloc.debut)} – ${heureTexte(bloc.fin)}`;
    const deux =
      item.variantesParNiveau && bloc.w > 1 && niveaux.slice(1).some(niveau => item.variantesParNiveau[niveau]);
    const corps = this.titreDeCarte(item, bloc, niveaux, deux),
      texteDetail = detail(item);
    const ouverture = html`<div class="grilleCarte${taille}${marquesDeCarte(item, bloc)}" data-col="${numeroColonne}" data-carte-rang="${bloc.i}" tabindex="0"
      style="${styleCarte(bloc, top, h)}" title="${bulleDeCarte(item, bloc, plage)}">`;
    const icone = html`<span class="grilleIcone">${html.brut(svg(item.icone || "etoile"))}</span>`,
      horaire = html`<span class="grilleCarteHoraire">${plage}</span>`,
      poignee = html`<span class="egPoi" title="Tirer pour changer la durée"></span>`;
    // le détail n'a pas de place sous les titres d'un cours double
    return html`${ouverture}
      ${icone}${corps}${horaire}${this.pastillesDuHaut(item, taille, deux ? "" : texteDetail)}
      ${this.pastillesDuBas(item, taille)}${poignee}</div>`;
  },
  /* le titre d'une carte : un titre par niveau pour un cours double, sinon le titre (et celui de la semaine B) */
  titreDeCarte(item, bloc, niveaux, deux) {
    if (deux) {
      const titres = niveaux
        .slice(bloc.groupe, bloc.groupe + bloc.w)
        .map(niveau => html`<span><small>${niveau}</small>${titreDuNiveau(item, niveau, niveaux)}</span>`);
      return html`<span class="egPar">${titres}</span>`;
    }
    const semaineB = this.montreSemaineB(item)
      ? html` <i class="grilleCarteTitreSemaineB">/ ${item.enSemaineB.titre}</i>`
      : "";
    return html`<span class="grilleCarteTitre">${item.titre}${semaineB}</span>`;
  },
  /* la fin de la première ligne d'une carte : la puce du rituel (volume horaire), le détail, les documents joints */
  pastillesDuHaut(item, taille, texteDetail) {
    const puce = this.quoi === "type" && item.type === "rituel" && taille !== " xs" ? EdtSemaine.puce(item) : "";
    const ligneDetail = texteDetail ? html`<span class="grilleCarteDetail">${texteDetail}</span>` : "";
    return html`${puce}${ligneDetail}${pastilleDocuments(item.ressources)}`;
  },
  /* la seconde ligne d'une carte : la période particulière, le lieu et la pastille de la semaine A ou B */
  pastillesDuBas(item, taille) {
    const montrePeriode = item.variante && taille !== " xs" && this.quoi === "semaine";
    const periode = montrePeriode ? html`<span class="egVar">${item.variante}</span>` : "";
    const montreLieu = (item.lieu || item.intervenant) && taille === "";
    const lieu = montreLieu ? html`<span class="grilleCarteLieu">${lieuTexte(item)}</span>` : "";
    return html`${periode}${lieu}${this.pastilleSemaine(item)}`;
  },
  /* la pastille de l'alternance : « A/B » si l'activité change la semaine B, « B » si elle n'a lieu qu'en semaine B */
  pastilleSemaine(item) {
    if (this.montreSemaineB(item)) {
      const bulle = `Semaine A : ${item.titre} · semaine B : ${item.enSemaineB.titre}`;
      return html`<span class="grilleSemaineAB" title="${bulle}">A/B</span>`;
    }
    if (item.lettreSemaine === "B") return html`<span class="grilleSemaineAB b" title="Semaine B">B</span>`;
    return "";
  },
  /** Vrai si la carte montre aussi l'activité de la semaine B (emploi du temps, alternance des semaines activée). */
  montreSemaineB(item) {
    return Boolean(item.enSemaineB && this.quoi === "type" && Store.get("edt").alternance?.actif);
  },
  /* une activité de l'année, en fond pâle sous une période particulière : un clic la reprend dans la période */
  carteFond(bloc, top, h, numeroColonne) {
    const item = bloc.creneau,
      plage = `${heureTexte(bloc.debut)} – ${heureTexte(bloc.fin)}`,
      estPause = item.type === "pause";
    const classes = `grilleCarte fond${h < 52 ? " xs" : ""}${estPause ? " pz" : ""}`,
      action = estPause ? "" : " : cliquer pour la remplacer pendant la période",
      bulle = `${item.titre} · ${plage} · emploi du temps de l'année${action}`;
    const contenuHtml = html`<span class="grilleIcone">${html.brut(svg(item.icone || "etoile"))}</span><span class="grilleCarteTitre">${item.titre}</span>`;
    return html`<div class="${classes}" data-col="${numeroColonne}" data-bloc-indice="${bloc.i}" style="${styleCarte(bloc, top, h)}"
      title="${bulle}">${contenuHtml}<span class="grilleCarteHoraire">${plage}</span></div>`;
  },
  /* ---------- dessiner ----------
     quoi : "type" ou "semaine" ; cols : [{cle, titre, attr, auj, off, plan, lire, ecrire, outils, sous, vide}] ;
     reserve : hauteur (px) gardée sous la grille (la bande du volume horaire, edt-horaires.js) */
  /** Dessine la grille horaire dans la zone (et rouvre le panneau de l'activité choisie).
   *  @param {HTMLElement} zone la zone @param {string} quoi « type » (emploi du temps) ou « semaine »
   *  @param {object[]} colonnesDeLaGrille les colonnes (jours) @param {{detail?: function, reserve?: number}} [options] */
  dessiner(zone, quoi, colonnesDeLaGrille, { detail = item => item.detail, reserve = 0 } = {}) {
    Object.assign(this, { quoi, cols: colonnesDeLaGrille, detail });
    const niveaux = niveauxClasse(),
      auj = maintenant();
    const chrono = EdtChrono.actif(); // la jauge de vigilance le long de chaque jour (preparer/edt-chrono.js)
    const conteneurGrille = this.creerConteneur(quoi, colonnesDeLaGrille, chrono);
    conteneurGrille.innerHTML = html.brut(this.teteHtml(quoi, colonnesDeLaGrille, niveaux));
    zone.append(conteneurGrille);
    const corps = $(".egCorps", conteneurGrille);
    const hauteurTotale = this.hauteurDispo(conteneurGrille, corps, reserve);
    const { plans, fonds } = this.activitesVisibles(colonnesDeLaGrille, niveaux);
    const vus = plans
        .map((plan, indice) => [...plan, ...fonds[indice]])
        .filter((plan, indice) => !colonnesDeLaGrille[indice].off && plan.length),
      mise = (this.L = this.mise(vus.length ? vus : [[{ debut: "08:30", fin: "16:30" }]], hauteurTotale)),
      y = mise.y;
    const iAuj = colonnesDeLaGrille.findIndex(colonne => colonne.auj && !colonne.off),
      minutesActuelles = auj.getHours() * 60 + auj.getMinutes(),
      positionMaintenant =
        iAuj >= 0 && minutesActuelles > mise.debut && minutesActuelles < mise.fin ? y(minutesActuelles) : null;
    const { lab, lignes } = this.htmlAxe(mise, positionMaintenant);
    const colonnesHtml = this.htmlColonnes(colonnesDeLaGrille, plans, fonds, niveaux, chrono, detail);
    const bandesHtml = mise.bandes.map((bande, indice) => htmlBande(bande, indice, y)).join("");
    const maintHtml = traitMaintenant(positionMaintenant, minutesActuelles, iAuj, colonnesDeLaGrille.length);
    corps.style.height = mise.total + "px";
    corps.innerHTML = html`<div class="egAxe">${lab}</div><div class="egZone"><div class="egLignes">${lignes}</div><div class="egJours">${html.brut(colonnesHtml)}</div>\
<div class="egBandes">${html.brut(bandesHtml)}</div>${html.brut(maintHtml)}</div>`;
    /* une carte d'une ligne garde son titre entier : l'horaire (lisible sur l'axe) s'efface s'il manque de place */
    corps.querySelectorAll(".grilleCarte.xs:not(.fond)").forEach(carte => {
      const titre = $(".grilleCarteTitre, .egPar", carte),
        h = $(".grilleCarteHoraire", carte);
      if (h && (titre.scrollWidth > titre.clientWidth + 1 || h.scrollWidth > h.clientWidth + 1))
        carte.classList.add("sansH");
    });
    this.brancherGrille(conteneurGrille, corps, mise);
    this.rouvrirLePanneau(mise);
  },
  /* le cadre de la grille : sa classe (une seule colonne, vigilance) et sa largeur en colonnes */
  creerConteneur(quoi, colonnes, chrono) {
    const unique = colonnes.length === 1 && colonnes[0].un ? " edtUnique" : "";
    const conteneur = el("div", {
      class: "card grilleSemaine" + unique + (chrono ? " chrono" : ""),
      id: quoi === "type" ? "egType" : "egSem",
    });
    conteneur.style.setProperty("--n", colonnes.length);
    return conteneur;
  },
  /* les activités et les activités de fond de chaque colonne : celles qui ont des horaires et un niveau de la classe */
  activitesVisibles(colonnes, niveaux) {
    const estValide = item => item?.debut && item.fin && (!item.niveau || niveaux.includes(item.niveau));
    const parColonne = cle => colonnes.map(colonne => (colonne.off ? [] : (colonne[cle] || []).filter(estValide)));
    return { plans: parColonne("plan"), fonds: parColonne("fond") };
  },
  /* après le dessin : le panneau de l'activité choisie (ou de la bande choisie) se rouvre, sinon il se ferme */
  rouvrirLePanneau(mise) {
    /* pendant les écritures d'un geste sur une bande (un jour après l'autre), la bande peut manquer : le panneau revient ensuite */
    const choix = this.selection;
    const bande =
      choix?.bande &&
      mise.bandes.find(candidate => candidate.creneau.debut === choix.debut && candidate.creneau.fin === choix.fin);
    if (bande) this.panneauBande(bande);
    else if (choix && !choix.bande) this.panneau();
    else $("#panneauEdit")?.remove();
  },
  /* l'en-tête de la grille : le coin (colonnes de niveau) et le titre de chaque jour, avec ses outils et ses voies */
  teteHtml(quoi, colonnes, niveaux) {
    const coin = EDITION === "remplacant" ? "" : boutonColonnes();
    const titres = colonnes.map((colonne, numeroColonne) => enteteDuJour(colonne, numeroColonne, niveaux));
    return html`<div class="egTete"><span class="egCoin">${coin}</span>${titres}</div><div class="egCorps" data-tour="${quoi}.activites"></div>`;
  },
  /* la hauteur (px) que la grille peut prendre : jusqu'au bas de la zone qui défile, moins la réserve */
  hauteurDispo(conteneurGrille, corps, reserve) {
    let parentDefilant = conteneurGrille.parentElement;
    while (
      parentDefilant &&
      parentDefilant !== document.body &&
      !/(auto|scroll)/.test(getComputedStyle(parentDefilant).overflowY)
    )
      parentDefilant = parentDefilant.parentElement;
    const top = corps.getBoundingClientRect().top,
      bas = Math.min(
        innerHeight - 60,
        parentDefilant && parentDefilant !== document.body ? parentDefilant.getBoundingClientRect().bottom : innerHeight
      );
    return top > 0 ? Math.max(440, bas - top - 30 - reserve) : 600;
  },
  /* les heures écrites sur l'axe (sans se marcher dessus, ni sur le trait « maintenant ») et les lignes de chaque heure */
  htmlAxe(mise, positionMaintenant) {
    const y = mise.y,
      lab = [];
    let der = -99;
    for (const instant of mise.instants) {
      const position = y(instant);
      if (
        position - der < 19 ||
        (positionMaintenant != null && Math.abs(position - positionMaintenant) < 13) ||
        mise.bandes.some(bande => bande.midi && instant > bande.debut && instant < bande.fin)
      )
        continue;
      lab.push(html`<span style="top:${position}px">${heureTexte(instant)}</span>`);
      der = position;
    }
    const lignes = [];
    for (let h = Math.ceil(mise.debut / 60) * 60; h < mise.fin; h += 60)
      if (!mise.bandes.some(bande => bande.midi && h > bande.debut && h < bande.fin))
        lignes.push(html`<i style="top:${y(h)}px"></i>`);
    return { lab, lignes };
  },
  /* les colonnes des jours : séparations des niveaux, activités de l'année en fond, cartes des activités */
  htmlColonnes(colonnes, plans, fonds, niveaux, chrono, detail) {
    const mise = this.L,
      y = mise.y,
      n = niveaux.length;
    const enBande = item =>
      item.type === "pause" &&
      mise.bandes.some(bande => bande.creneau.debut === item.debut && bande.creneau.fin === item.fin);
    return html`${colonnes.map((colonne, numeroColonne) => {
      if (colonne.off)
        return html`<div class="grilleJour off" data-col="${numeroColonne}" ${colonne.attr || ""}><p class="small">${colonne.vide || "Pas de classe."}</p></div>`;
      const sep =
        n > 1
          ? html`${niveaux
              .slice(1)
              .map((valeur, indice) => html`<i class="egSep" style="left:${((indice + 1) * 100) / n}%"></i>`)}`
          : "";
      // d'abord les activités de l'année (en fond), puis celles du plan, chacune avec sa hauteur selon l'axe du temps
      const fond = this.places(fonds[numeroColonne], niveaux, enBande).map(bloc => {
        const positionDebut = y(bloc.debut);
        return this.carteFond(bloc, positionDebut + 1, Math.max(14, y(bloc.fin) - positionDebut - 3), numeroColonne);
      });
      const cartes = this.places(plans[numeroColonne], niveaux, enBande).map(bloc => {
        const positionDebut = y(bloc.debut);
        return this.carte(
          bloc,
          positionDebut + 1,
          Math.max(14, y(bloc.fin) - positionDebut - 3),
          numeroColonne,
          detail
        );
      });
      return html`<div class="grilleJour${colonne.auj ? " auj" : ""}" data-col="${numeroColonne}" \
${colonne.attr || ""}>${chrono ? EdtChrono.jauge(mise, colonne.cle) : ""}${sep}${fond}${cartes}</div>`;
    })}`;
  },
  /* les gestes de la grille dessinée (edt-grille-gestes.js) : « + », voies, colonnes, appui, Entrée */
  brancherGrille(conteneurGrille, corps, mise) {
    conteneurGrille
      .querySelectorAll("[data-ajout]")
      .forEach(bande => (bande.onclick = () => this.ajouterFin(+bande.dataset.ajout)));
    conteneurGrille
      .querySelectorAll("[data-voie]")
      .forEach(bande => (bande.onclick = () => this.ajouterFin(+bande.dataset.voie, bande.dataset.voieNiveau)));
    $("[data-cols]", conteneurGrille)?.addEventListener("click", evenement => this.colonnes(evenement.currentTarget));
    corps.addEventListener("pointerdown", evenement => this.appui(evenement, corps));
    corps.addEventListener("keydown", evenement => {
      if (evenement.key !== "Enter" && evenement.key !== " ") return;
      const colonne = evenement.target.closest?.(".grilleCarte"),
        bord = evenement.target.closest?.(".grilleBande");
      if (colonne) {
        evenement.preventDefault();
        this.ouvrir(+colonne.dataset.col, +colonne.dataset.carteRang);
      } else if (bord) {
        evenement.preventDefault();
        this.panneauBande(mise.bandes[+bord.dataset.bande]);
      }
    });
  },
  /* s chevauche-t-elle une autre activité de son fil (même niveau, ni l'une ni l'autre en même temps ∥) ou une pause ? */
  chevauche(autre, item) {
    return autre.some(
      creneau =>
        creneau !== item &&
        creneau?.debut &&
        creneau.fin &&
        minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(item.fin) &&
        minutesDepuisMinuit(item.debut) < minutesDepuisMinuit(creneau.fin) &&
        (creneau.type === "pause" || item.type === "pause"
          ? creneau.type !== item.type
          : (creneau.niveau || "") === (item.niveau || "") && !creneau.parallele && !item.parallele)
    );
  },
  /* ---------- le panneau d'édition unique ---------- */
  ouvrir(numeroColonne, i) {
    const item = this.cols[numeroColonne]?.lire()[i];
    if (!item) return;
    if (!item.id) {
      assurerIdsCreneaux();
    }
    const id = this.cols[numeroColonne].lire()[i]?.id;
    this.selection = { cle: this.cols[numeroColonne].cle, id, i };
    this.panneau();
  },
  /** Ferme le panneau d'édition et ôte la sélection. */
  fermer() {
    this.selection = null;
    $("#panneauEdit")?.remove();
    document
      .querySelectorAll(".grilleCarte.elementChoisi, .ligneJour.elementChoisi")
      .forEach(element => element.classList.remove("elementChoisi"));
  },
};
/* Échap ferme le panneau ; quitter Préparer le ferme (et l'emploi du temps se rouvrira sur « Toute l'année ») ;
   la grille se recalcule quand la fenêtre change de taille */
document.addEventListener("keydown", evenement => {
  if (evenement.key === "Escape" && $("#panneauEdit") && !document.querySelector(".dlgFond, .edPop")) {
    EdtGrille.fermer();
  }
});
Crochets.sur("vue:quitter", (ancienneVue, nomVue) => {
  if (ancienneVue === "prep" && nomVue !== "prep") {
    EdtGrille.fermer();
  } else if (ancienneVue === "journee" && EdtGrille.quoi === "jour") EdtGrille.fermer();
  return true;
});
{
  let minuteur = null;
  addEventListener("resize", () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      if (vue === "prep" && document.querySelector(".grilleSemaine")) Preparer.rendre();
    }, 200);
  });
}

export { EdtGrille };
