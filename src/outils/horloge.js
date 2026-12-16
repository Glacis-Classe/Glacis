/* Horloge : présentations CP, CE1, CE2, CM (durées) ; lire et placer l'heure.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « horloge » des préférences (présentation, demi-heures, réponse montrée).
   Accroches : affichée par outils-permanents.js (entrée « horloge » de OUTILS) ; heure écrite en lettres par
     coeur/nombres-en-lettres.js (phrase de l'heure : Horloge.ecrit).
   Pourquoi ainsi (demandes et décisions d'origine) :
   Programme de cycle 2 (B.O. du 31 octobre 2024) : CP heures entières (aiguilles jusqu'à 12) ; CE1 demi-heures et
   quarts d'heure, 24 heures ; CE2 heures et minutes, durées. Lecture à confirmer. */
import { $, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { son } from "../coeur/son-et-ecran.js";
import { Panneaux } from "../coeur/panneaux.js";

/** Les présentations de l'horloge par niveau (CP, CE1, CE2, CM) : pas des aiguilles, minutes, 24 heures, durées. */
const PRES_HORLOGE = {
  cp: { nom: "CP · heures entières", pas: 60, minutes: false, h24: false },
  ce1: { nom: "CE1 · demi-heures et quarts d'heure, 24 heures", pas: 15, minutes: false, h24: true, journee: true },
  ce2: { nom: "CE2 · à la minute, avec durées", pas: 1, minutes: true, h24: true, journee: true, duree: true },
  cm: { nom: "CM · heures et durées", pas: 1, minutes: true, h24: true, journee: true, duree: true },
};
/* la case « demi-heures » (présentation du CP) */
const caseDesDemiHeures = cochee =>
  html`<label class="caseACocher"><input type="checkbox" id="horlogeDemiHeure"${cochee ? html` checked` : ""}> demi-heures</label>`;
/* un bouton de la capsule, en icône ; « actif » (s'il est donné) dit s'il est enfoncé */
const boutonDHorloge = (id, nom, icone, actif) => {
  const pression = actif === undefined ? "" : html` aria-pressed="${!!actif}"`;
  return html`<button type="button" class="btnIc${actif ? " on" : ""}" id="${id}" title="${nom}" aria-label="${nom}"${pression}>${html.brut(svg(icone))}</button>`;
};
/** L'horloge à aiguilles : lire l'heure, la placer. `Horloge.ecrit(h, m)` donne la phrase de l'heure. `Horloge.ouvrir()` ouvre sa fenêtre. */
const Horloge = {
  /** L'heure affichée (0 à 23). */
  h: 9,
  /** Les minutes affichées. */
  minute: 0,
  /** Minuterie de « l'horloge suit l'heure réelle » (sinon null). */
  marche: null,
  /** L'heure à placer en mode « À placer » : { h, m } (sinon null). */
  cible: null,
  /** Résultat de la vérification : « ok » ou « faux » (sinon null). */
  verdict: null,
  /** Heure de départ gardée pour mesurer une durée, en minutes depuis minuit (sinon null). */
  depart: null,
  /** Aiguille déplacée à la souris : « h » (heures) ou « m » (minutes), sinon null. */
  glisse: null,
  /** Fenêtre de l'outil quand elle est ouverte (sinon null). */
  fenetre: null,
  /** Tiroir des réglages de cette fenêtre (sinon null). */
  tiroir: null,
  /* « demi » : demi-heures en plus des heures entières (CP). L'ancienne case « quarts d'heure » (clé « quarts ») se lit comme « demi ». */
  prefs() {
    const enregistres = Prefs.lire().horloge || {},
      x = { pres: "cp", demi: false, reponse: true, ...enregistres };
    if (enregistres.demi === undefined && enregistres.quarts) x.demi = true;
    delete x.quarts;
    return x;
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ horloge: x });
  },
  pres() {
    return PRES_HORLOGE[this.prefs().pres] || PRES_HORLOGE.cp;
  },
  /* le pas des minutes : 60 (heures pleines) ou 30 (demi-heures) au CP, celui de la présentation sinon */
  pas() {
    const preferences = this.prefs();
    if (preferences.pres !== "cp") return this.pres().pas;
    return preferences.demi ? 30 : 60;
  },
  /** Ouvre (ou ferme) la fenêtre de l'horloge. */
  ouvrir() {
    Panneaux.basculer(
      "horloge",
      { titre: "Horloge", icone: "horloge", largeur: 44, h: 40, agrandir: true },
      (corps, panneau) => {
        this.corps = corps;
        corps.classList.add("horlogeCorps");
        this.monterEnTete(panneau);
        new ResizeObserver(() => this.disposer()).observe(corps);
        this.construire();
      }
    );
  },
  /* l'en-tête dans le gabarit : tiroir ⚙ (présentation, demi-heures) et « ? » ; les actions sont dans la capsule */
  monterEnTete(panneau) {
    this.fenetre = panneau;
    const gabarit = Panneaux.gabarit(panneau, {
      reglages: { nom: "Réglages de l'horloge", construire: zone => this.dessinerTiroir(zone) },
      aide: () => this.bulles(),
    });
    this.tiroir = gabarit.tiroir;
    gabarit.tiroir.element.dataset.tour = "horloge.reglages";
    panneau.addEventListener("fermeture", () => {
      this.arreterMarche();
      this.fenetre = this.tiroir = null;
    });
  },
  /* le niveau (présentation) et les demi-heures du CP : réglés une fois pour la classe */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="grpNom">Présentation</div><select id="hzPres" aria-label="Présentation">${Object.entries(
      PRES_HORLOGE
    ).map(
      ([cle, presentation]) =>
        html`<option value="${cle}"${preferences.pres === cle ? html` selected` : ""}>${presentation.nom}</option>`
    )}</select>
      ${preferences.pres === "cp" ? caseDesDemiHeures(preferences.demi) : ""}`;
    this.brancherReglages(zone);
  },
  /** Les bulles d'aide : ce que fait chaque commande de la fenêtre. */
  bulles() {
    const avecMinutes = this.pas() < 60;
    return [
      { sur: "#horlogeDessinSvg", texte: "Glissez les aiguilles pour régler l'heure." },
      { sur: "#horlogeReponse", texte: "Montrer ou cacher l'heure écrite." },
      { sur: '[data-horloge-heure="1"]', texte: "Une heure de plus ou de moins." },
      ...(avecMinutes ? [{ sur: '[data-outil-mode="1"]', texte: "Avancer ou reculer la grande aiguille." }] : []),
      { sur: "#hzPlac", texte: "Une heure écrite est donnée : placer les aiguilles, puis vérifier." },
      { sur: "#hzAlea", texte: "Une heure au hasard, pour la lire." },
      { sur: "#hzNow", texte: "L'heure qu'il est." },
      { sur: "#hzMar", texte: "L'horloge suit l'heure réelle." },
      ...(this.pres().duree
        ? [
            {
              sur: "#hzDep",
              texte: "Garder l'heure affichée comme départ, puis avancer les aiguilles : la durée s'affiche.",
            },
          ]
        : []),
      { sur: ".boutonReglagesPanneau", texte: "Réglages : présentation (CP, CE1, CE2, CM) et demi-heures." },
    ];
  },
  /** Dessine toute la fenêtre : cadran, heure écrite, commandes. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    corps.innerHTML = this.contenuHtml(this.prefs(), this.pres());
    Panneaux.capsule(this.fenetre, this.capsuleHtml(this.pres()));
    this.brancherAiguilles(corps);
    this.brancherActions(this.fenetre);
    this.brancherSvg();
    this.dessiner();
    this.disposer();
  },
  /** Le contenu de la fenêtre : cadran, texte de l'heure et boutons d'heures et de minutes. */
  contenuHtml(preferences, presentation) {
    // un réglage pas à pas : « − », le nom, « + »
    const pas = (nom, attribut, lab) =>
      html`<span class="pasApas" title="${lab}"><button type="button" class="btnIc" ${attribut}="-1" title="${lab} de moins" aria-label="${lab} de \
moins">${html.brut(svg("moins"))}</button><b>${nom}</b><button type="button" class="btnIc" ${attribut}="1" title="${lab} de plus" aria-label="${lab} de \
plus">${html.brut(svg("ajouter"))}</button></span>`;
    return html`<div class="horlogeEnsemble">
      <div class="hzMain"><div class="hzCad"><svg class="hzSvg" viewBox="-112 -112 224 224" id="horlogeDessinSvg"></svg></div><div class="hzTxt" id="horlogeTexte"></div></div>
      <div class="hzBtns">
        <button type="button" class="valeur${preferences.reponse ? " on" : ""}" id="horlogeReponse" aria-pressed="${String(preferences.reponse)}" title="Montrer ou cacher l'heure \
écrite">${html.brut(svg(preferences.reponse ? "oeil" : "cache", "iconeSvg iconeDansTexte"))}Heure écrite</button>
        ${pas("heures", html`data-horloge-heure`, "Une heure")}${this.pas() < 60 ? pas("minutes", html`data-outil-mode`, `${this.pas()} min`) : ""}
      </div></div>`;
  },
  /* l'action principale : donner une heure à placer, la vérifier, puis en donner une autre */
  actionPrincipale() {
    if (!this.cible) return [html.brut(svg("cible", "iconeSvg iconeDansTexte")), "À placer"];
    if (this.verdict) return [html.brut(svg("de", "iconeSvg iconeDansTexte")), "Une autre"];
    return [html.brut(svg("coche", "iconeSvg iconeDansTexte")), "Vérifier"];
  },
  /* en bas : l'action principale (placer les aiguilles, vérifier, une autre) et les actions de l'horloge en icônes */
  capsuleHtml(presentation) {
    const bouton = boutonDHorloge,
      prim = this.actionPrincipale(),
      marche = bouton(
        "hzMar",
        this.marche ? "Arrêter la marche" : "L'horloge suit l'heure réelle",
        this.marche ? "stop" : "lectureMedia",
        !!this.marche
      ),
      aUnDepart = this.depart != null,
      depart = bouton(
        "hzDep",
        aUnDepart ? "Effacer la durée" : "Départ ici : garder l'heure affichée, puis avancer les aiguilles",
        aUnDepart ? "gomme" : "drapeau",
        aUnDepart
      );
    return html`<button class="btn actionPrincipale" id="hzPlac" title="Une heure écrite est donnée : placer les aiguilles, puis vérifier">${prim[0]}${prim[1]}</button>
      ${bouton("hzAlea", "Une heure au hasard, pour la lire", "de")}${bouton("hzNow", "L'heure qu'il est", "horloge")}${marche}
      ${presentation.duree ? depart : ""}`;
  },
  /* présentation, demi-heures (dans le tiroir) et heure écrite ou cachée (sur l'objet) */
  brancherReglages(zone) {
    $("#hzPres", zone).onchange = evenement => {
      this.regler(x => (x.pres = evenement.target.value));
      this.depart = null;
      this.cible = null;
      this.caler();
      this.construire();
      this.tiroir?.rendre();
    };
    $("#horlogeDemiHeure", zone)?.addEventListener("change", evenement => {
      this.regler(x => (x.demi = evenement.target.checked));
      this.caler();
      this.construire();
    });
  },
  /* −1 h, +1 h, minutes, et l'heure écrite ou cachée */
  brancherAiguilles(corps) {
    $("#horlogeReponse", corps).onclick = () => {
      this.regler(x => (x.reponse = !x.reponse));
      this.construire();
    };
    corps.querySelectorAll("[data-outil-mode]").forEach(
      element =>
        (element.onclick = () => {
          this.arreterMarche();
          this.ajouterMinutes(+element.dataset.outilMode * this.pas());
        })
    );
    corps.querySelectorAll("[data-horloge-heure]").forEach(
      element =>
        (element.onclick = () => {
          this.arreterMarche();
          this.ajouterMinutes(+element.dataset.horlogeHeure * 60);
        })
    );
  },
  /* au hasard, à placer, maintenant, en marche, durée (la capsule de la fenêtre) */
  brancherActions(fenetre) {
    $("#hzAlea", fenetre).onclick = () => {
      this.arreterMarche();
      this.cible = null;
      this.verdict = null;
      this.hasard();
      this.regler(x => (x.reponse = false));
      this.construire();
    };
    $("#hzPlac", fenetre).onclick = () => (this.cible && !this.verdict ? this.verifier() : this.aPlacer());
    $("#hzNow", fenetre).onclick = () => {
      this.cible = null;
      const date = maintenant();
      this.poser(date.getHours(), date.getMinutes(), true);
    };
    $("#hzMar", fenetre).onclick = () => {
      if (this.marche) this.arreterMarche();
      else {
        this.cible = null;
        this.marche = setInterval(() => {
          const date = maintenant();
          this.poser(date.getHours(), date.getMinutes(), true);
        }, 1000);
        const date = maintenant();
        this.poser(date.getHours(), date.getMinutes(), true);
      }
      this.construire();
    };
    $("#hzDep", fenetre)?.addEventListener("click", () => {
      this.depart = this.depart != null ? null : this.h * 60 + this.minute;
      this.construire();
    });
  },
  /** Passe la fenêtre en disposition large (cadran à côté du texte) ou haute, selon sa forme. */
  disposer() {
    const corps = this.corps,
      principal = $(".hzMain", corps);
    if (!principal) return;
    const cadre = principal.getBoundingClientRect();
    principal.classList.toggle("lig", cadre.width > cadre.height * 1.25);
  },
  /** Arrête la marche en temps réel et remet le bouton à son état de départ. */
  arreterMarche() {
    if (this.marche) {
      clearInterval(this.marche);
      this.marche = null;
      const x = this.fenetre && $("#hzMar", this.fenetre);
      if (x) {
        x.classList.remove("on");
        x.setAttribute("aria-pressed", "false");
        x.innerHTML = html.brut(svg("lectureMedia"));
      }
    }
  },
  /** Arrondit les minutes au pas de la présentation choisie (et passe à l'heure suivante si on atteint 60). */
  caler() {
    const pas = this.pas();
    this.minute = Math.round(this.minute / pas) * pas;
    if (this.minute >= 60) {
      this.minute = 0;
      this.h = (this.h + 1) % 24;
    }
  },
  /** Affiche l'heure h:minute (« exact » : sans l'arrondir au pas). */
  poser(h, minute, exact) {
    this.h = ((h % 24) + 24) % 24;
    this.minute = minute;
    if (!exact) this.caler();
    this.dessiner();
  },
  /** Avance ou recule l'heure du nombre de minutes donné. */
  ajouterMinutes(n) {
    let total = this.h * 60 + this.minute + n;
    total = ((total % 1440) + 1440) % 1440;
    this.verdict = null;
    this.poser(Math.floor(total / 60), total % 60);
  },
  /** Tire une heure au hasard, différente de l'heure affichée. */
  hasard() {
    const pas = this.pas(),
      preferences = this.prefs();
    let h, minute;
    do {
      h = preferences.pres === "cp" ? 1 + Math.floor(Math.random() * 12) : Math.floor(Math.random() * 24);
      minute = Math.floor(Math.random() * (60 / pas)) * pas;
    } while (h === this.h && minute === this.minute);
    this.poser(h, minute, true);
  },
  /** Choisit une heure à placer et remet les aiguilles à midi ou minuit. */
  aPlacer() {
    this.arreterMarche();
    this.verdict = null;
    const heureAvant = this.h,
      minuteAvant = this.minute;
    this.hasard();
    this.cible = { h: this.h, minute: this.minute };
    this.poser(this.cible.h >= 12 ? 12 : 0, 0, true);
    if (this.h === this.cible.h && this.minute === this.cible.minute) this.poser(heureAvant, minuteAvant, true);
    this.construire();
  },
  /** Vérifie la position des aiguilles par rapport à l'heure à placer. */
  verifier() {
    const cible = this.cible;
    if (!cible) return;
    this.verdict = this.h % 12 === cible.h % 12 && this.minute === cible.minute ? "ok" : "faux";
    if (this.verdict === "ok")
      son?.([
        [880, 0, 0.12, 0.25],
        [1320, 0.13, 0.18, 0.25],
      ]);
    this.dessiner();
    const x = this.fenetre && $("#hzPlac", this.fenetre);
    if (x) x.innerHTML = html`${html.brut(svg("de", "iconeSvg iconeDansTexte"))}Une autre`;
  },
  /* ----- écriture de l'heure ----- */
  ecrit(h, minute) {
    const preferences = this.prefs(),
      presentation = this.pres(),
      h12 = h % 12 || 12,
      minutesTexte = String(minute).padStart(2, "0");
    const lettres = heureEnLettres(h, minute);
    const dit = minute > 30 && minute % 5 === 0 ? (h + 1) % 24 : h; // l'heure dite : « midi moins le quart » dit midi
    const moment = momentDeLaJournee(h);
    const momentDit = dit % 12 === 0 ? "" : moment;
    if (preferences.pres === "cp")
      return { num: `${h12} h${minute ? " " + minutesTexte : ""}`, mots: `Il est ${lettres}.`, autre: "" };
    return {
      num: `${h} h ${minutesTexte}`,
      mots: `Il est ${lettres}${presentation.journee ? momentDit : ""}.`,
      autre: `ou ${h12} h ${minutesTexte}${moment} · ${h24EnLettres(h, minute)}`,
    };
  },
  /** Écrit la durée écoulée depuis l'heure de départ (CE2 et CM). */
  dureeHtml() {
    if (this.depart == null) return "";
    const ecoule = (((this.h * 60 + this.minute - this.depart) % 1440) + 1440) % 1440,
      heuresEcoulees = Math.floor(ecoule / 60),
      minutesEcoulees = ecoule % 60;
    const fmt = total => `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}`;
    return html`<div class="hzDur"><span>Départ : <b>${fmt(this.depart)}</b></span><span>Arrivée : <b>${fmt(this.h * 60 + this.minute)}</b></span><span class="horlogeDuree">Durée : \
<b>${heuresEcoulees ? heuresEcoulees + " h " : ""}${heuresEcoulees && !minutesEcoulees ? "" : minutesEcoulees + " min"}</b></span></div>`;
  },
  /** Dessine le cadran : graduations, nombres, aiguilles (fantômes du départ et de la bonne réponse), secteur de
   *  durée, texte. */
  dessiner() {
    const dessin = $("#horlogeDessinSvg", this.corps),
      texte = $("#horlogeTexte", this.corps);
    if (!dessin) return;
    const preferences = this.prefs(),
      presentation = this.pres(),
      rayon = 100;
    let traceHtml = `<circle r="${rayon + 6}" class="hzBord"/><circle r="${rayon}" class="hzFace"/>`;
    /* durée (CM) : secteur parcouru par la grande aiguille */
    if (presentation.duree && this.depart != null) traceHtml += this.secteurDeDuree(rayon);
    traceHtml += this.graduations(presentation, rayon) + this.nombresDuCadran(presentation, rayon);
    /* aiguilles fantômes : départ (durée) ou bonne réponse */
    const aiguilles = (h, minute, cls) => aiguillesHtml(h, minute, cls, rayon);
    if (presentation.duree && this.depart != null)
      traceHtml += aiguilles(Math.floor(this.depart / 60), this.depart % 60, "fant");
    if (this.verdict === "faux") traceHtml += aiguilles(this.cible.h, this.cible.minute, "juste");
    traceHtml += aiguilles(this.h, this.minute, "") + `<circle r="5.5" class="hzCtr"/>`;
    dessin.innerHTML = html.brut(traceHtml);
    if (texte) this.ecrireLeTexte(texte, preferences);
  },
  /* le secteur parcouru par la grande aiguille depuis le départ (plein au-delà d'une heure) */
  secteurDeDuree(rayon) {
    const point = pointDuCadran,
      ecoule = (((this.h * 60 + this.minute - this.depart) % 1440) + 1440) % 1440;
    let trace = "";
    if (ecoule >= 60) trace += `<circle r="${rayon - 2}" class="hzSect plein"/>`;
    const angleDepart = (this.depart % 60) * 6,
      angleFin = angleDepart + (ecoule % 60) * 6;
    if (ecoule % 60) {
      const [departX, departY] = point(angleDepart, rayon - 2),
        [arriveeX, arriveeY] = point(angleFin, rayon - 2);
      trace += `<path class="hzSect" d="M0 0L${departX} ${departY}A${rayon - 2} ${rayon - 2} 0 ${angleFin - angleDepart > 180 ? 1 : 0} 1 ${arriveeX} ${arriveeY}Z"/>`;
    }
    return trace;
  },
  /* les graduations : toutes les 5 minutes, et chaque minute si la présentation les montre */
  graduations(presentation, rayon) {
    const point = pointDuCadran;
    let trace = "";
    for (let k = 0; k < 60; k++) {
      const h = k % 5 === 0;
      if (!presentation.minutes && !h) continue;
      const [interieurX, interieurY] = point(k * 6, rayon - (h ? 9 : 5)),
        [exterieurX, exterieurY] = point(k * 6, rayon - 1);
      trace += `<line x1="${interieurX}" y1="${interieurY}" x2="${exterieurX}" y2="${exterieurY}" class="${h ? "graduationCinqMinutes" : "graduationMinute"}"/>`;
    }
    return trace;
  },
  /* les nombres : les minutes au bord (si la présentation les montre), les heures, puis les heures de l'après-midi */
  nombresDuCadran(presentation, rayon) {
    const point = pointDuCadran;
    let trace = "";
    if (presentation.minutes)
      for (let k = 0; k < 12; k++) {
        const [x, y] = point(k * 30, rayon - 17);
        trace += `<text x="${x}" y="${y}" class="hzMin">${String(k * 5).padStart(2, "0")}</text>`;
      }
    const rayonHeures = presentation.minutes ? rayon - 38 : rayon - 22;
    for (let k = 1; k <= 12; k++) {
      const [x, y] = point(k * 30, rayonHeures);
      trace += `<text x="${x}" y="${y}" class="chiffreHorloge${presentation.minutes ? "" : " gros"}">${k}</text>`;
    }
    if (presentation.h24)
      for (let k = 1; k <= 12; k++) {
        const [x, y] = point(k * 30, rayonHeures - 22);
        trace += `<text x="${x}" y="${y}" class="horlogeHeure24">${k + 12}</text>`;
      }
    return trace;
  },
  /* le texte sous l'horloge : l'heure à placer (et le verdict), ou l'heure lue, ou la question si elle est cachée */
  ecrireLeTexte(texte, preferences) {
    if (this.cible) {
      const e = this.ecrit(this.cible.h, this.cible.minute);
      texte.innerHTML = html`<div class="hzCons">Place les aiguilles :</div><div class="hzNum">${e.num}</div><div class="hzMots">${e.mots.replace(/^Il est /, "").replace(/\.$/, "")}</div>
        ${VERDICTS.get(this.verdict) || ""}`;
      return;
    }
    const e = this.ecrit(this.h, this.minute),
      autre = e.autre ? html`<div class="hzAutre">${e.autre}</div>` : "";
    texte.innerHTML = preferences.reponse
      ? html`<div class="hzNum">${e.num}</div><div class="hzMots">${e.mots}</div>${autre}${this.dureeHtml()}`
      : html`<div class="hzNum cache">? h ??</div><div class="hzMots small">Quelle heure est-il ? « Heure cachée » pour vérifier.</div>${this.dureeHtml()}`;
  },
  /* l'aiguille qu'on attrape : la petite près du centre (seule en heures entières), la grande près du bord */
  aiguilleVisee(distance, ecartHeures, ecartMinutes) {
    if (this.pas() === 60 || (distance < 62 && ecartHeures < ecartMinutes + 25)) return "h";
    return ecartMinutes < 40 || distance >= 62 ? "m" : "h";
  },
  /* ----- déplacer les aiguilles à la souris ----- */
  brancherSvg() {
    const dessin = $("#horlogeDessinSvg", this.corps);
    if (!dessin) return;
    /** Angle (en degrés depuis le haut) et distance au centre d'un point de la souris sur le cadran. */
    const angle = evenement => {
      const cadre = dessin.getBoundingClientRect(),
        x = evenement.clientX - (cadre.left + cadre.width / 2),
        y = evenement.clientY - (cadre.top + cadre.height / 2);
      return {
        angle: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
        distance: (Math.hypot(x, y) / (cadre.width / 2)) * 112,
      };
    };
    dessin.addEventListener("pointerdown", evenement => {
      const { angle: angleSouris, distance: distance } = angle(evenement);
      this.arreterMarche();
      if (this.verdict) this.verdict = null;
      const angleMinutes = this.minute * 6,
        angleHeures = (this.h % 12) * 30 + this.minute * 0.5,
        ecart = x => Math.min(Math.abs(angleSouris - x), 360 - Math.abs(angleSouris - x));
      this.glisse = this.aiguilleVisee(distance, ecart(angleHeures), ecart(angleMinutes));
      dessin.setPointerCapture(evenement.pointerId);
      this.tourner(angleSouris);
    });
    dessin.addEventListener("pointermove", evenement => {
      if (this.glisse) this.tourner(angle(evenement).angle);
    });
    const fin = () => {
      this.glisse = null;
    };
    dessin.addEventListener("pointerup", fin);
    dessin.addEventListener("pointercancel", fin);
  },
  /** Déplace l'aiguille saisie jusqu'à l'angle donné. */
  tourner(angle) {
    if (this.glisse === "m") {
      const pas = this.pas();
      let minute = (Math.round(angle / 6 / pas) * pas) % 60;
      const saut = minute - this.minute;
      let h = this.h;
      if (saut < -30) h = (h + 1) % 24;
      else if (saut > 30) h = (h + 23) % 24;
      if (minute !== this.minute || h !== this.h) {
        this.h = h;
        this.minute = minute;
        this.dessiner();
      }
    } else {
      const h12 = ((Math.round((angle - this.minute * 0.5) / 30) % 12) + 12) % 12;
      const heureChoisie = [h12, h12 + 12].sort(
        (premier, second) =>
          Math.min(Math.abs(premier - this.h), 24 - Math.abs(premier - this.h)) -
          Math.min(Math.abs(second - this.h), 24 - Math.abs(second - this.h))
      )[0];
      if (heureChoisie !== this.h) {
        this.h = heureChoisie;
        this.dessiner();
      }
    }
  },
};
/* les minutes dites après l'heure : rien, « et quart », « et demi(e) » (demi après midi et minuit), ou le nombre */
function minutesApres(minutesDites, midi) {
  if (minutesDites === 0) return "";
  if (minutesDites === 15) return " et quart";
  if (minutesDites === 30) return midi ? " et demi" : " et demie";
  return " " + enLettres(minutesDites, true);
}
/* le moment de la journée : rien à midi et à minuit */
function momentDeLaJournee(h) {
  if (h === 0 || h === 12) return "";
  if (h < 12) return " du matin";
  return h < 18 ? " de l'après-midi" : " du soir";
}
/* le verdict sous l'heure à placer */
const VERDICTS = new Map([
  ["ok", html`<div class="horlogeVerdict ok">✓ Bravo !</div>`],
  ["faux", html`<div class="horlogeVerdict faux">Pas tout à fait : la bonne position est en pointillés.</div>`],
]);
/* les deux aiguilles d'une heure (« cls » : fantôme du départ, bonne réponse, ou les vraies) */
function aiguillesHtml(h, minute, cls, rayon) {
  const angleMinutes = minute * 6,
    angleHeures = (h % 12) * 30 + minute * 0.5,
    [heureX, heureY] = pointDuCadran(angleHeures, rayon * 0.52),
    [minuteX, minuteY] = pointDuCadran(angleMinutes, rayon * 0.84);
  return (
    `<line x1="0" y1="0" x2="${heureX}" y2="${heureY}" class="aiguilleHeures ${cls}"/>` +
    `<line x1="0" y1="0" x2="${minuteX}" y2="${minuteY}" class="aiguilleMinutes ${cls}"/>`
  );
}
/* un point du cadran : son angle en degrés depuis le haut et sa distance au centre */
const pointDuCadran = (angle, distance) =>
  [Math.sin((angle * Math.PI) / 180) * distance, -Math.cos((angle * Math.PI) / 180) * distance].map(coordonnee =>
    coordonnee.toFixed(2)
  );
/** Dit l'heure en lettres (« midi moins le quart », « trois heures et demie »). */
function heureEnLettres(h, minute) {
  let heureDite = h,
    minutesDites = minute,
    moins = false;
  if (minute > 30 && minute % 5 === 0) {
    heureDite = (h + 1) % 24;
    minutesDites = 60 - minute;
    moins = true;
  }
  const midi = heureDite === 0 || heureDite === 12,
    x = heureDite % 12 || 12;
  let base = enLettres(x, true) + (x > 1 ? " heures" : " heure");
  if (heureDite === 12) base = "midi";
  if (heureDite === 0) base = "minuit";
  if (!moins) return base + minutesApres(minutesDites, midi);
  return base + (minutesDites === 15 ? " moins le quart" : " moins " + enLettres(minutesDites, true));
}
function h24EnLettres(h, minute) {
  return `${h === 0 ? "zéro" : enLettres(h, true)} heure${h > 1 ? "s" : ""}${minute ? " " + enLettres(minute, true) : ""}`;
}

export { PRES_HORLOGE, Horloge };
