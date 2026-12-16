/* Cantine : appel du jour, inscriptions à l'avance, historique.
   Chaque jour : la liste des élèves qui mangent est dans suivi/AAAA-MM-JJ.json (champ « cantine »).
     reglages/cantine.json : listes habituelles par jour de la semaine + inscriptions à l'avance par date.
   Couche : fonctions (eleves/). Emploie coeur/ et calendrier/ (dont le prochain jour de classe : Cal.prochainJourDeClasse,
     inscrit par journee/edt-modele.js) ; employée par l'appel et la classe.
   Données : écrit cantine (reglages/cantine.json : habitudes, inscriptions) et la section « cantine » du fichier du
     jour (ecrireJour) ; l'historique du mois corrige les jours passés (code demandé s'il est défini).
   Accroches : déclare l'action « Cantine du jour » de l'assistant (Actions.declarer : valide la liste proposée une
     fois l'appel du matin validé) ; Cantine.retirerEleve et renommerEleve suivent les changements de la classe. */
import { DOSSIER_NOM, MC } from "../coeur/edition.js";
import { $, el, html } from "../coeur/page.js";
import { dateTexte, heureTexte, JOURS, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Actions } from "../coeur/actions.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { absents, ecrireJour, eleves, jour } from "./eleves-et-appel.js";

/* l'état de l'appel de la cantine d'un jour : validé (avec une coche), non validé, ou pas d'appel */
function etatDeLAppelHtml(appelCantine) {
  if (!appelCantine) return "pas d'appel";
  return appelCantine.valide ? `${svg("coche", "iconeSvg iconeDansTexte")}validé` : "non validé";
}
/* le message d'état de l'appel du jour : validé, pré-rempli (inscriptions ou liste habituelle), enregistré sans être validé, pas fait */
function statutDuJourHtml(etatDuJour, source, heure, endroit, nomDuJour) {
  if (etatDuJour?.valide)
    return html`<span class="cn-statut ok">✓ Appel validé à ${heure}, enregistré ${endroit}</span>`;
  const attention = avertissement => html`<span class="cn-statut cantineStatutAttention">${avertissement}</span>`;
  if (source === "inscription")
    return attention("Pré-rempli avec les inscriptions prévues pour aujourd'hui : vérifiez puis validez.");
  if (source === "habitude")
    return attention(`Pré-rempli avec la liste habituelle du ${nomDuJour} : vérifiez puis validez.`);
  if (etatDuJour) return attention(`Enregistré automatiquement à ${heure}. Pensez à valider.`);
  return html`<span class="cn-statut">Pas encore fait aujourd'hui.</span>`;
}
/* « · 2 absents » après le bilan du jour, ou rien quand personne n'est absent */
function absentsTexte(nombre) {
  if (!nombre) return "";
  return ` · ${nombre} absent${nombre > 1 ? "s" : ""}`;
}
/* l'alerte de l'écran des inscriptions quand le jour choisi n'est pas un jour de classe */
const SANS_CLASSE_CE_JOUR = html`<p class="cn-statut cantineStatutAttention" style="margin:0">Attention : pas de classe prévue ce jour-là dans le calendrier.</p>`;
/* écran des inscriptions : d'où vient la liste du jour choisi */
function origineDesInscriptions(source, nomDuJour) {
  if (source === "inscription") return "Inscriptions enregistrées pour ce jour.";
  if (source === "habitude") return `Liste habituelle du ${nomDuJour} (cliquez pour l'ajuster).`;
  return "Aucune liste prévue pour ce jour.";
}
/* les jours de classe du mois, le plus récent en haut : repas comptés (sans les absents), appel validé ou non */
const cnListeJours = (jours, jourChoisi) =>
  jours
    .slice()
    .reverse()
    .map(donneesJour => {
      const n = (donneesJour.can?.liste || []).filter(eleve => !donneesJour.abs.includes(eleve)).length,
        date = texteDeLaDate(donneesJour.date);
      const nomDuJour = `${majuscule(JOURS[donneesJour.date.getDay()])} ${donneesJour.date.getDate()}`;
      const contenuHtml = html`<span>${nomDuJour}</span><b>${donneesJour.can ? n : "—"}</b><i>${etatDeLAppelHtml(donneesJour.can)}</i>`;
      return html`<button class="jourHistoriqueCantine${jourChoisi === date ? " on" : ""}" data-jour-cantine="${date}">${contenuHtml}</button>`;
    });
/* le récapitulatif du mois : repas de chaque élève (affiché tant qu'aucun jour n'est choisi) */
const cnRepasDuMois = compte =>
  html`<h4>Repas du mois par élève</h4><div class="cnCpt">${eleves().map(
    eleve => html`<span class="tag">${eleve} <b>${compte[eleve] || 0}</b></span>`
  )}</div>`;
/** La cantine : appel du jour, listes habituelles, inscriptions à l'avance, historique du mois. `Cantine.rendre`
 *  redessine l'écran ; `retirerEleve` et `renommerEleve` suivent les changements de la classe. */
const Cantine = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  onglet: "appel",
  dateI: null,
  moisH: null,
  selH: null,
  cle(date) {
    return "jour:" + texteDeLaDate(date);
  },
  habitudes() {
    return Store.get("cantine").habitudes || {};
  },
  inscriptions() {
    return Store.get("cantine").inscriptions || {};
  },
  nomJour(date = maintenant()) {
    return JOURS[date.getDay()];
  },
  /** La cantine du jour enregistrée par l'appel (liste, validation, heure), ou null si l'appel n'a pas été fait. */
  etat(date = maintenant()) {
    const k = this.cle(date);
    return k in Store.mem || localStorage.getItem(MC + ":" + k)
      ? Store.get(k, { date: texteDeLaDate(date), absents: [] }).cantine || null
      : null;
  },
  /** La liste des élèves à la cantine ce jour-là : celle de l'appel, sinon les inscriptions, sinon la liste
   *  habituelle, sinon null. */
  liste(date = maintenant()) {
    const etatDuJour = this.etat(date);
    if (etatDuJour) return [...(etatDuJour.liste || [])];
    const ins = this.inscriptions()[texteDeLaDate(date)];
    if (ins) return [...ins];
    const h = this.habitudes()[this.nomJour(date)];
    return h ? [...h] : null;
  },
  /** D'où vient la liste du jour : « appel », « inscription », « habitude », ou null. */
  source(date = maintenant()) {
    if (this.etat(date)) return "appel";
    if (this.inscriptions()[texteDeLaDate(date)]) return "inscription";
    if (this.habitudes()[this.nomJour(date)]) return "habitude";
    return null;
  },
  /** Enregistre la liste de la cantine d'un jour (validée ou non) et met à jour la pastille si c'est aujourd'hui. */
  ecrire(liste, valide, date = maintenant()) {
    ecrireJour(
      {
        cantine: {
          liste: [...new Set(liste)].filter(eleve => eleves().includes(eleve)),
          valide: !!valide,
          maj: maintenant().toISOString(),
        },
      },
      date
    );
    if (texteDeLaDate(date) === texteDeLaDate(maintenant())) this.rendreChip();
  },
  /** Un élève quitte la classe : il sort des habitudes de cantine. @param {string} n */
  retirerEleve(n) {
    const donnees = structuredClone(Store.get("cantine"));
    for (const k of Object.keys(donnees.habitudes || {}))
      donnees.habitudes[k] = donnees.habitudes[k].filter(habitude => habitude !== n);
    Store.set("cantine", donnees);
  },
  /** Un élève renommé : son nom change dans les habitudes, les inscriptions et la cantine du jour.
   *  @param {(l: string[]) => string[]} remplacer remplace le nom dans une liste */
  renommerEleve(remplacer) {
    const donnees = structuredClone(Store.get("cantine"));
    for (const k of Object.keys(donnees.habitudes || {})) donnees.habitudes[k] = remplacer(donnees.habitudes[k]);
    for (const k of Object.keys(donnees.inscriptions || {}))
      donnees.inscriptions[k] = remplacer(donnees.inscriptions[k]);
    Store.set("cantine", donnees);
    const cantineDuJour = jour().cantine;
    if (cantineDuJour)
      ecrireJour({ cantine: { ...structuredClone(cantineDuJour), liste: remplacer(cantineDuJour.liste) } });
  },
  /** Enregistre les inscriptions à l'avance d'un jour (liste null : efface ces inscriptions). */
  inscrire(date, liste) {
    const donnees = structuredClone(Store.get("cantine"));
    donnees.inscriptions = { ...(donnees.inscriptions || {}) };
    if (liste) donnees.inscriptions[texteDeLaDate(date)] = [...new Set(liste)];
    else delete donnees.inscriptions[texteDeLaDate(date)];
    Store.set("cantine", donnees);
  },
  /** Le nombre d'élèves présents qui mangent à la cantine aujourd'hui, ou null si rien n'est prévu. */
  nombre() {
    const liste = this.liste();
    if (!liste) return null;
    const abs = absents();
    return liste.filter(eleve => !abs.includes(eleve) && eleves().includes(eleve)).length;
  },
  /** Met à jour la pastille « Cantine » de la barre : nombre de repas, ou « à faire » tant que l'appel n'est pas
   *  validé. */
  rendreChip() {
    const puce = $("#chipCantine");
    if (!puce) return;
    const ecole = Calendrier.estEcole(maintenant());
    puce.classList.remove("hidden");
    puce.classList.toggle("off", !ecole);
    if (!ecole) {
      puce.classList.remove("todo");
      puce.innerHTML = html`${html.brut(svg("repas"))}<span class="bmTxt">Cantine</span>`;
      puce.title = "Appel de la cantine (pas d'école aujourd'hui)";
      puce.setAttribute("aria-label", "Cantine");
      return;
    }
    const n = this.nombre(),
      etatDuJour = this.etat();
    puce.classList.toggle("todo", !etatDuJour?.valide);
    const nombreHtml =
      n == null
        ? html`<b>?</b><span class="bmTxt"> Cantine</span>`
        : html`<b>${n}</b><span class="bmTxt"> à la cantine</span>`;
    puce.innerHTML = html`${html.brut(svg("repas"))}${nombreHtml}${etatDuJour?.valide ? "" : html`<span class="pt"></span>`}`;
    let etatDeLAppel = "pas encore fait";
    if (n != null) etatDeLAppel = `${n} à la cantine${etatDuJour?.valide ? "" : " · pas encore validé"}`;
    puce.title = `Appel de la cantine : ${etatDeLAppel}`;
    puce.setAttribute("aria-label", puce.title);
  },
  /** Ouvre le panneau Cantine (sur l'onglet demandé) ou le ramène devant. */
  ouvrir(onglet) {
    if (onglet) this.onglet = onglet;
    else if (!Calendrier.estEcole(maintenant()) && this.onglet === "appel") this.onglet = "inscrire";
    const panneau = $("#p-cantine");
    if (panneau) {
      Panneaux.devant(panneau);
      return this.rendre();
    }
    const fenetre = Panneaux.ouvrir("cantine", { titre: "Cantine", icone: "repas", largeur: 64, h: 44 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
    /* le « ? » remplace les phrases grises sous les listes (charte § 14, article 7) */
    Panneaux.aide(fenetre, () => this.bulles());
  },
  /* une bulle par commande de l'onglet affiché ; une commande absente n'a pas de bulle */
  bulles() {
    const nomDuJour = this.nomJour();
    return [
      { sur: '[data-o="appel"]', texte: "L'appel de la cantine du jour : qui mange ce midi." },
      {
        sur: '[data-o="inscrire"]',
        texte: "Préparer à l'avance la liste d'un jour à venir. Le jour venu, l'appel est pré-rempli avec elle.",
      },
      {
        sur: '[data-o="historique"]',
        texte: "Les repas du mois, jour par jour ; on peut corriger un jour passé (code demandé s'il est défini).",
      },
      {
        sur: "#cnTags",
        texte:
          "Un clic sur un prénom : mange / ne mange pas. Chaque clic est enregistré aussitôt, même si l'ordinateur s'éteint.",
      },
      { sur: "#cnTous", texte: "Tout le monde mange à la cantine." },
      { sur: "#cnAucun", texte: "Personne ne mange à la cantine." },
      { sur: "#cantineListeHabituelle", texte: `Reprend la liste habituelle du ${nomDuJour}.` },
      { sur: "#cantineListeMemoriser", texte: `Garde cette liste pour pré-remplir chaque ${nomDuJour}.` },
      { sur: "#cantineValider", texte: "Valide l'appel de la cantine et l'enregistre." },
      { sur: "#cnTagsI", texte: "Un clic sur un prénom : inscrit / non inscrit pour le jour choisi." },
      { sur: "#cnDate", texte: "Choisir le jour à préparer ; les flèches changent de jour." },
      { sur: "#cantineInscriptionsEffacer", texte: "Efface les inscriptions de ce jour." },
      { sur: ".cantineHistoriqueListeJours", texte: "Un clic sur un jour : voir qui a mangé et corriger si besoin." },
      { sur: "#chTags", texte: "Un clic sur un prénom corrige ce jour-là." },
      { sur: "#cantineTelechargerMois", texte: "Télécharge le mois dans un tableau à ouvrir dans un tableur." },
    ];
  },
  /** Dessine les onglets de la cantine et l'onglet affiché. */
  rendre() {
    const conteneur = this.corps;
    if (!conteneur || !conteneur.isConnected) return;
    conteneur.innerHTML = html`<div class="cantineEcran"><div class="elTabs">${[
      ["appel", "Appel du jour"],
      ["inscrire", "Inscrire à l'avance"],
      ["historique", "Historique"],
    ].map(
      ([cle, libelle]) =>
        html`<button class="btn${this.onglet === cle ? " on" : ""}" data-o="${cle}">${libelle}</button>`
    )}</div><div class="cantineContenu" id="cantineZone"></div></div>`;
    conteneur.querySelectorAll("[data-o]").forEach(
      element =>
        (element.onclick = () => {
          this.onglet = element.dataset.o;
          this.rendre();
        })
    );
    const zone = $("#cantineZone", conteneur);
    ({
      appel: () => this.rendreAppel(zone),
      inscrire: () => this.rendreInscrire(zone),
      historique: () => this.rendreHisto(zone),
    })[this.onglet]();
  },
  /* liste de prénoms à cocher */
  puces(cont, liste, abs, clic) {
    eleves().forEach(nom => {
      const bouton = el(
        "button",
        { class: `tag${liste.includes(nom) ? " mange" : ""}${abs.includes(nom) ? " absent" : ""}` },
        html`${nom}`
      );
      bouton.onclick = () => clic(nom);
      cont.append(bouton);
    });
  },
  /* ----- appel du jour ----- */
  rendreAppel(zone) {
    const date = maintenant();
    // pas de classe aujourd'hui : il n'y a rien à appeler
    if (!Calendrier.estEcole(date)) {
      zone.innerHTML = html`<p class="cnVide">Pas de classe aujourd'hui. Utilisez « Inscrire à l'avance » ou « Historique ».</p>`;
      return;
    }
    // d'où vient la liste du jour (source) : l'appel déjà enregistré, sinon les inscriptions à l'avance, sinon la liste habituelle de ce jour de la semaine
    const nomDuJour = this.nomJour(),
      etatDuJour = this.etat(),
      hab = this.habitudes()[nomDuJour],
      src = this.source();
    const liste = this.liste() || [],
      abs = absents();
    const heure = etatDuJour?.maj
      ? heureTexte(new Date(etatDuJour.maj).getHours() * 60 + new Date(etatDuJour.maj).getMinutes())
      : "";
    const endroit = Store.dir ? "dans le dossier « " + DOSSIER_NOM + " »" : "dans ce navigateur";
    // le message d'état dit d'où vient la liste et s'il reste à la valider
    const statut = statutDuJourHtml(etatDuJour, src, heure, endroit, nomDuJour);
    // mangent : sur la liste et présents ; ne mangent pas : présents mais pas sur la liste ; les absents sont comptés à part
    const mangent = liste.filter(eleve => !abs.includes(eleve)),
      pas = eleves().filter(eleve => !liste.includes(eleve) && !abs.includes(eleve));
    // la fenêtre : date et état, prénoms à cliquer, bilan, boutons d'action
    zone.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="cn-head"><b>${majuscule(dateTexte(date))}</b>${statut}</div>
      <div class="tags" id="cnTags"></div>
      <div class="cn-res"><b class="n">${mangent.length}</b> mangent à la cantine · ${pas.length} ne mangent pas${absentsTexte(abs.length)}
        ${pas.length && pas.length <= 12 ? html`<br><span class="small">Ne mangent pas : ${pas.join(", ")}</span>` : ""}</div>
      <div class="cn-act">
        <button class="btn" id="cnTous">Tout le monde</button><button class="btn" id="cnAucun">Personne</button>
        ${hab ? html`<button class="btn" id="cantineListeHabituelle">Liste habituelle du ${nomDuJour}</button>` : ""}
        <button class="btn" id="cantineListeMemoriser" title="Servira à pré-remplir chaque ${nomDuJour}">Mémoriser comme liste du ${nomDuJour}</button>
        <button class="btn actionPrincipale" id="cantineValider">${html.brut(svg("coche"))} Valider et enregistrer</button></div></div>`;
    // un clic sur un prénom l'ajoute ou le retire de la liste, enregistrée sans être validée
    this.puces($("#cnTags", zone), liste, abs, nom => {
      const listeActuelle = this.liste() || [];
      this.ecrire(
        listeActuelle.includes(nom) ? listeActuelle.filter(autreEleve => autreEleve !== nom) : [...listeActuelle, nom],
        false
      );
      this.rendre();
    });
    $("#cnTous", zone).onclick = () => {
      this.ecrire(eleves(), false);
      this.rendre();
    };
    $("#cnAucun", zone).onclick = () => {
      this.ecrire([], false);
      this.rendre();
    };
    $("#cantineListeHabituelle", zone)?.addEventListener("click", () => {
      this.ecrire(hab, false);
      this.rendre();
    });
    // Mémoriser : la liste d'aujourd'hui devient la liste habituelle de ce jour de la semaine
    $("#cantineListeMemoriser", zone).onclick = () => {
      const donnees = structuredClone(Store.get("cantine"));
      donnees.habitudes = { ...(donnees.habitudes || {}), [nomDuJour]: [...(this.liste() || [])] };
      Store.set("cantine", donnees);
      toast(`Liste habituelle du ${nomDuJour} mémorisée.`);
      this.rendre();
    };
    // Valider : la liste est écrite comme validée, puis enregistrée tout de suite sans attendre la minuterie de l'enregistrement
    $("#cantineValider", zone).onclick = async () => {
      this.ecrire(this.liste() || [], true);
      clearTimeout(Store.minuterie);
      await Store.vider();
      toast(`Appel de la cantine enregistré ${endroit}.`);
      this.rendre();
    };
  },
  /* ----- inscriptions à l'avance ----- */
  /** Les flèches de la fenêtre d'inscription : elles cherchent le prochain jour de classe (30 jours au plus) et ne
   *  reculent jamais jusqu'à aujourd'hui. */
  brancherFleches(zone, date, auj, aller) {
    zone.querySelectorAll("[data-j]").forEach(
      element =>
        (element.onclick = () => {
          let y = new Date(date);
          for (let k = 0; k < 30; k++) {
            y = ajouterJours(y, +element.dataset.j);
            if (texteDeLaDate(y) <= texteDeLaDate(auj)) return;
            if (Calendrier.estEcole(y)) break;
          }
          aller(y);
        })
    );
  },
  /* écran des inscriptions : les jours déjà préparés, à cliquer (nombre d'inscrits de chacun) ; rien s'il n'y en a pas */
  joursPreparesHtml(prevues, date) {
    if (!prevues.length) return "";
    const jourPrepare = prevue => {
      const dateCourte = majuscule(dateTexte(dateDuTexte(prevue)).split(" ").slice(0, 3).join(" "));
      return html`<button class="tag${prevue === texteDeLaDate(date) ? " elementChoisi" : ""}" data-d="${prevue}">${dateCourte} · ${this.inscriptions()[prevue].length}</button>`;
    };
    return html`<div class="cnPrev"><span class="small">Jours déjà préparés :</span> ${prevues.map(jourPrepare)}</div>`;
  },
  /** Dessine la fenêtre des inscriptions à l'avance : un jour à venir, ses inscrits, les boutons et les jours déjà
   *  préparés. */
  rendreInscrire(zone) {
    const auj = maintenant();
    // la date choisie est toujours un jour à venir : par défaut, le prochain jour de classe
    if (!this.dateI || texteDeLaDate(this.dateI) <= texteDeLaDate(auj))
      this.dateI = Calendrier.prochainJourDeClasse(auj) || ajouterJours(auj, 1);
    const date = this.dateI,
      nomDuJour = this.nomJour(date),
      src = this.source(date),
      liste = this.liste(date) || [],
      hab = this.habitudes()[nomDuJour];
    const prevues = Object.keys(this.inscriptions())
      .filter(cle => cle > texteDeLaDate(auj))
      .sort();
    // la fenêtre : choix de la date, prénoms à cliquer, boutons d'action, jours déjà préparés
    zone.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="enTeteNavigation"><button class="btn" data-j="-1">‹</button><b>${majuscule(dateTexte(date))}</b><button class="btn" data-j="1">›</button>
        <input type="date" id="cnDate" value="${texteDeLaDate(date)}" min="${texteDeLaDate(ajouterJours(auj, 1))}">
        <span class="small">${origineDesInscriptions(src, nomDuJour)}</span></div>
      ${Calendrier.estEcole(date) ? "" : SANS_CLASSE_CE_JOUR}
      <div class="tags" id="cnTagsI"></div>
      <div class="cn-res"><b class="n">${liste.length}</b> inscrit${liste.length > 1 ? "s" : ""} à la cantine</div>
      <div class="cn-act"><button class="btn" id="ciTous">Tout le monde</button><button class="btn" id="ciAucun">Personne</button>
        ${hab ? html`<button class="btn" id="cantineInscriptionsHabituelle">Liste habituelle du ${nomDuJour}</button>` : ""}
        ${src === "inscription" ? html`<button class="btn" id="cantineInscriptionsEffacer">Effacer ces inscriptions</button>` : ""}
        <button class="btn" id="cantineInscriptionsMemoriser">Mémoriser comme liste du ${nomDuJour}</button></div>
      ${this.joursPreparesHtml(prevues, date)}</div>`;
    const aller = x => {
      this.dateI = x;
      this.rendre();
    };
    this.brancherFleches(zone, date, auj, aller);
    $("#cnDate", zone).onchange = evenement => {
      if (evenement.target.value) aller(dateDuTexte(evenement.target.value));
    };
    zone
      .querySelectorAll("[data-d]")
      .forEach(element => (element.onclick = () => aller(dateDuTexte(element.dataset.d))));
    // un clic sur un prénom l'ajoute ou le retire de l'inscription de ce jour
    this.puces($("#cnTagsI", zone), liste, [], nom => {
      const listeDuJour = this.liste(date) || [];
      this.inscrire(
        date,
        listeDuJour.includes(nom) ? listeDuJour.filter(autreEleve => autreEleve !== nom) : [...listeDuJour, nom]
      );
      this.rendre();
    });
    $("#ciTous", zone).onclick = () => {
      this.inscrire(date, eleves());
      this.rendre();
    };
    $("#ciAucun", zone).onclick = () => {
      this.inscrire(date, []);
      this.rendre();
    };
    // « Liste habituelle » et « Effacer » retirent l'inscription : le jour retombe sur la liste habituelle
    $("#cantineInscriptionsHabituelle", zone)?.addEventListener("click", () => {
      this.inscrire(date, null);
      this.rendre();
    });
    $("#cantineInscriptionsEffacer", zone)?.addEventListener("click", () => {
      this.inscrire(date, null);
      this.rendre();
    });
    $("#cantineInscriptionsMemoriser", zone).onclick = () => {
      const donnees = structuredClone(Store.get("cantine"));
      donnees.habitudes = { ...(donnees.habitudes || {}), [nomDuJour]: [...liste] };
      Store.set("cantine", donnees);
      toast(`Liste habituelle du ${nomDuJour} mémorisée.`);
      this.rendre();
    };
  },
  /* ----- historique ----- */
  async rendreHisto(zone) {
    const auj = maintenant();
    // le mois affiché est le mois en cours au départ ; les flèches le changent
    if (!this.moisH) this.moisH = new Date(auj.getFullYear(), auj.getMonth(), 1);
    const y = this.moisH.getFullYear(),
      mois = this.moisH.getMonth();
    // « Chargement… » s'affiche d'abord : la lecture des fichiers des jours prend un instant
    const navigation = html`<button class="btn" data-m="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-m="1">›</button>`;
    zone.innerHTML = html`<div class="enTeteNavigation">${navigation}<span class="small">Chargement…</span></div>`;
    this.lierMois(zone, y, mois);
    // un fichier à lire par jour de classe du mois, jusqu'à aujourd'hui compris
    const jours = [];
    for (
      let date = new Date(y, mois, 1);
      date.getMonth() === mois && texteDeLaDate(date) <= texteDeLaDate(auj);
      date = ajouterJours(date, 1)
    ) {
      if (!Calendrier.estEcole(date)) continue;
      const j = await Store.lireCle(this.cle(date));
      jours.push({ date: date, can: j?.cantine || null, abs: j?.absents || [] });
    }
    // la zone a quitté la page pendant la lecture (fenêtre fermée ou redessinée) : on n'écrit plus dedans
    if (!zone.isConnected) return;
    // nombre de repas par élève ; un jour d'absence ne compte pas
    const compte = {};
    jours.forEach(donneesJour =>
      (donneesJour.can?.liste || []).forEach(eleve => {
        if (!donneesJour.abs.includes(eleve)) compte[eleve] = (compte[eleve] || 0) + 1;
      })
    );
    // le jour cliqué montre son détail, sinon on voit le total des repas du mois
    const selection = jours.find(donneesJour => this.selH && texteDeLaDate(donneesJour.date) === this.selH);
    zone.innerHTML = html`<div class="cantineHistorique">
      <div class="enTeteNavigation"><button class="btn" data-m="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-m="1">›</button>
        <span class="small">${jours.length} jour${jours.length > 1 ? "s" : ""} de classe · ${Object.values(compte).reduce((somme, nombre) => somme + nombre, 0)} repas</span>
        <button class="btn" id="cantineTelechargerMois" title="Tableau à ouvrir dans un tableur">Télécharger le mois (.csv)</button></div>
      <div class="cantineHistoriqueGrille">
        <div class="cantineHistoriqueListeJours">${jours.length ? cnListeJours(jours, this.selH) : html`<p class="small">Aucun jour de classe passé ce mois-ci.</p>`}</div>
        <div class="cantineHistoriqueDetail">${selection ? this.detailHtml(selection) : cnRepasDuMois(compte)}</div></div></div>`;
    this.lierMois(zone, y, mois);
    // un clic sur un jour le sélectionne, un second clic le désélectionne
    zone.querySelectorAll("[data-jour-cantine]").forEach(
      element =>
        (element.onclick = () => {
          this.selH = this.selH === element.dataset.jourCantine ? null : element.dataset.jourCantine;
          this.rendre();
        })
    );
    $("#cantineTelechargerMois", zone).onclick = () => this.exporterCsvHisto(jours, compte, y, mois);
    if (selection) this.corrigerJour(zone, selection);
  },
  /* flèches du mois : ‹ mois précédent, mois suivant › */
  lierMois(zone, y, mois) {
    zone.querySelectorAll("[data-m]").forEach(
      element =>
        (element.onclick = () => {
          this.moisH = new Date(y, mois + +element.dataset.m, 1);
          this.selH = null;
          this.rendre();
        })
    );
  },
  /* télécharge le mois en .csv : un élève par ligne, un repas (1) par jour de classe, le total */
  exporterCsvHisto(jours, compte, y, mois) {
    const lignes = [["Élève", ...jours.map(donneesJour => texteDeLaDate(donneesJour.date)), "Total"].join(";")];
    eleves().forEach(eleve =>
      lignes.push(
        [
          eleve,
          ...jours.map(donneesJour =>
            (donneesJour.can?.liste || []).includes(eleve) && !donneesJour.abs.includes(eleve) ? "1" : ""
          ),
          compte[eleve] || 0,
        ].join(";")
      )
    );
    const lien = el("a", {
      href: URL.createObjectURL(new Blob(["﻿" + lignes.join("\n")], { type: "text/csv" })),
      download: `cantine-${y}-${String(mois + 1).padStart(2, "0")}.csv`,
    });
    lien.click();
  },
  /* correction d'un jour de l'historique : un clic sur un prénom ajoute ou retire le repas (code demandé) */
  corrigerJour(zone, selection) {
    zone.querySelectorAll("#chTags [data-n]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await Code.exiger("Corriger l'historique de la cantine"))) return;
          const liste = selection.can?.liste || [];
          const n = bouton.dataset.n;
          this.ecrire(
            liste.includes(n) ? liste.filter(autreEleve => autreEleve !== n) : [...liste, n],
            selection.can?.valide ?? true,
            selection.date
          );
          this.rendre();
        })
    );
  },
  /** Le détail d'un jour de l'historique : prénoms (qui a mangé) et totaux. */
  detailHtml(x) {
    const liste = x.can?.liste || [],
      mangent = liste.filter(eleve => !x.abs.includes(eleve)),
      pas = eleves().filter(eleve => !liste.includes(eleve) && !x.abs.includes(eleve));
    return html`<h4>${majuscule(dateTexte(x.date))}</h4>
      <div class="tags" id="chTags">${eleves().map(
        eleve =>
          html`<button class="tag${liste.includes(eleve) ? " mange" : ""}${x.abs.includes(eleve) ? " absent" : ""}" data-n="${eleve}">${eleve}</button>`
      )}</div>
      <p><b>${mangent.length}</b> ont mangé · ${pas.length} n'ont pas mangé${absentsTexte(x.abs.length)}</p>`;
  },
};

/* d'où vient la liste proposée par l'assistant, dit en mots */
const ORIGINES_DE_LA_LISTE = {
  appel: "déjà commencée aujourd’hui",
  inscription: "inscriptions prévues pour aujourd’hui",
  habitude: "liste habituelle de ce jour",
};

/* ---------- action de l'assistant (registre coeur/actions.js) : la cantine, une fois l'appel du matin validé ---------- */
Actions.declarer({
  id: "cantine",
  rang: 20,
  nom: "Cantine du jour",
  icone: "repas",
  priorite: 85,
  rappel: true,
  description:
    "Le matin, une fois l’appel validé, si la cantine ne l’est pas : valide la liste proposée (habituelle ou inscriptions, absents retirés) d’un clic, ou ouvre la cantine pour la vérifier.",
  /** La proposition de l'assistant : valider la cantine une fois l'appel du matin validé. */
  quand(situation) {
    const e = situation.etat;
    if (!e || e.demi !== "matin" || !["classe", "pause"].includes(situation.moment) || !e.appel.matin.valide)
      return null;
    const liste = Cantine.liste();
    if (!liste || Cantine.etat()?.valide) return null;
    const n = Cantine.nombre();
    return {
      cle: "cantine:" + situation.date,
      titre: "La cantine reste à valider",
      bouton: `Valider ${n} repas`,
      raison:
        `L’appel du matin est validé. La liste proposée (${ORIGINES_DE_LA_LISTE[Cantine.source()]}) compte ${n} repas, absents retirés. ` +
        "« Vérifier la liste » ouvre la cantine sans rien valider.",
      gestes: [{ nom: "Vérifier la liste", faire: () => Cantine.ouvrir("appel") }],
    };
  },
  /** Valide la liste proposée de la cantine. */
  async faire(action) {
    const liste = Cantine.liste();
    if (!liste || Cantine.etat()?.valide) return null;
    Cantine.ecrire(liste, true);
    if ($("#p-cantine")) Cantine.rendre();
    return { texte: `Cantine validée : ${Cantine.nombre()} repas`, donnees: { date: action.date } };
  },
  /* la validation est retirée ; la liste reste, à vérifier */
  async annuler(x) {
    const date = dateDuTexte(x.date),
      liste = Cantine.liste(date);
    if (liste) Cantine.ecrire(liste, false, date);
    if ($("#p-cantine")) Cantine.rendre();
  },
});

export { Cantine };
