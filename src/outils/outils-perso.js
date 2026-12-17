/* Outils personnels : une image (ou plusieurs faces) affichée dans une fenêtre, créée par l'enseignant.
   Couche : fonctions (outils/).
   Données : écrit la section « outilsPerso » des préférences et range les images dans le dossier « reglages/outils » de
     la classe ; lit « liens » (sites) pour la section des Réglages.
   Accroches : déclare la source « p: » du dock (Lanceur.declarerSource) ; sectionLiens est le bloc « Sites » des
     Réglages.
   Boucle admise avec outils.js : la boîte à outils montre ces outils, qui la redessinent (Outils.rendre)
     quand on en ajoute ou en modifie un. */
import { Dialogue } from "../coeur/dialogues.js";
import { iconeOutil } from "../coeur/icones-illustrees.js";
import { ICONES, svg } from "../coeur/icones.js";
import { Lanceur } from "../coeur/lanceur.js";
import {
  choisirIconeLien,
  iconeLien,
  modeLien,
  OUVERTURES_LIEN,
  rendreLiensBarre,
  Sites,
} from "../coeur/liens-barre.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { DossierRetenu, Store } from "../coeur/stockage.js";
import { Outils } from "./outils.js";

const ICONES_OUTILS = [
  "image",
  "piano",
  "livre",
  "abc",
  "lettre",
  "crayon",
  "ardoise",
  "nombres",
  "regle",
  "horloge",
  "calendrier",
  "globe",
  "carte",
  "loupe",
  "soleil",
  "fleur",
  "ampoule",
  "note",
  "palette",
  "ballon",
  "coeur",
  "etoile",
  "cible",
  "bulle",
  "grille",
  "de",
  "eleves",
  "fichier",
];
/** Les outils personnels : images (une ou plusieurs faces) créées par l'enseignant et affichées en fenêtre. */
const OutilsPerso = {
  /** Les adresses temporaires des images, par outil et par onglet (clé « outil-onglet »). */
  urls: {},
  /** L'état de chaque outil ouvert : onglet choisi, repères posés, onglets verrouillés visibles. */
  etat: {},
  /** Les images choisies dans le formulaire, pas encore enregistrées, par onglet. */
  attente: {},
  /** La liste des outils personnels enregistrés dans les préférences. */
  liste() {
    /* le « Piano de lecture » d'origine est retiré (décision du 19 novembre 2026) : il n'est plus créé d'office et
       l'ancien outil disparaît de la liste ; ses images restent dans le dossier (reglages/piano, reglages/outils) */
    if ((Prefs.lire().outilsPerso || []).some(outil => outil.id === "piano"))
      Prefs.ecrire({ outilsPerso: Prefs.lire().outilsPerso.filter(outil => outil.id !== "piano") });
    return Prefs.lire().outilsPerso || [];
  },
  enregistrer(liste) {
    Prefs.ecrire({ outilsPerso: liste });
  },
  get(id) {
    return this.liste().find(outil => outil.id === id);
  },
  nomFichier(id, onglet) {
    return `${id}-${onglet}`;
  },
  /** L'adresse de l'image d'un onglet : cherchée dans le dossier, sinon dans le navigateur (null s'il n'y en a
   *  pas). */
  async image(id, onglet) {
    const k = this.nomFichier(id, onglet);
    if (this.urls[k]) return this.urls[k];
    let blob = null;
    if (Store.dir) {
      try {
        const dossier = await Store.sousDossier(["reglages", "outils"], false);
        for await (const [nom, h] of dossier.entries())
          if (h.kind === "file" && nom.startsWith(k + ".")) {
            blob = await h.getFile();
            break;
          }
      } catch {
        // dossier absent : aucun fichier à retenir
      }
      if (blob) DossierRetenu.set("outil-" + k, blob);
    }
    if (!blob) blob = await DossierRetenu.get("outil-" + k);
    return blob ? (this.urls[k] = URL.createObjectURL(blob)) : null;
  },
  /** Libère l'adresse temporaire de l'image d'un onglet (sans effet s'il n'y en a pas). */
  oublierAdresse(k) {
    URL.revokeObjectURL(this.urls[k]);
    delete this.urls[k];
  },
  /** Enregistre l'image d'un onglet dans le navigateur et, s'il y a un dossier, dans ses réglages. */
  async ecrireImage(id, onglet, fichier) {
    const k = this.nomFichier(id, onglet);
    await DossierRetenu.set("outil-" + k, fichier);
    this.oublierAdresse(k);
    if (!Store.dir) return;
    try {
      const dossier = await Store.sousDossier(["reglages", "outils"], true);
      for await (const [nom] of dossier.entries()) if (nom.startsWith(k + ".")) await dossier.removeEntry(nom);
      const ext = (fichier.name?.match(/\.[a-z0-9]+$/i) || [".png"])[0].toLowerCase();
      const h = await dossier.getFileHandle(k + ext, { create: true });
      const w = await h.createWritable();
      await w.write(fichier);
      await w.close();
    } catch (e) {
      toast("Image gardée dans ce navigateur, mais pas copiée dans le dossier (" + esc(e.message) + ").", "warn");
    }
  },
  /** Efface l'image d'un onglet du navigateur et du dossier. */
  async effacerImage(id, onglet) {
    const k = this.nomFichier(id, onglet);
    DossierRetenu.set("outil-" + k, null);
    this.oublierAdresse(k);
    if (Store.dir) {
      try {
        const dossier = await Store.sousDossier(["reglages", "outils"], false);
        for await (const [nom] of dossier.entries()) if (nom.startsWith(k + ".")) await dossier.removeEntry(nom);
      } catch {
        // dossier absent : rien à supprimer
      }
    }
  },
  /* ---------- la fenêtre de l'outil ---------- */
  ouvrir(id) {
    const outil = this.get(id);
    if (!outil) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    Panneaux.basculer(
      "o-" + id,
      {
        titre: outil.nom,
        icone: outil.icone,
        largeur: 62,
        h: 34,
        x: (innerWidth - 6.2 * rem - 62 * rem) / 2,
        y: 6 * rem,
        agrandir: true,
      },
      (corps, panneau) => {
        panneau.classList.add("pianoP");
        panneau.addEventListener("taille", () => setTimeout(() => this.ajuster(corps), 50));
        new ResizeObserver(() => this.ajuster(corps)).observe(corps);
        this.rendre(id);
      }
    );
  },
  /* les onglets d'un outil à plusieurs images, puis le cadenas qui passe en mode « verrouiller » */
  ongletsHtml(outil, suivi) {
    const titreDuCadenas = suivi.verrous
      ? "Terminer : les onglets s'ouvrent de nouveau d'un clic"
      : "Verrouiller ou déverrouiller des onglets (un onglet verrouillé ne s'ouvre pas)";
    return html`${outil.faces.map(onglet => this.ongletHtml(onglet, suivi))}<button class="btn${suivi.verrous ? " on" : ""}" data-verrous aria-pressed="${!!suivi.verrous}"
      title="${titreDuCadenas}" aria-label="Verrouiller des onglets">${html.brut(svg("verrou", "iconeSvg"))}</button>`;
  },
  /* un onglet : choisi ou non, verrouillé ou non ; en mode « verrouiller », un clic change son verrou */
  ongletHtml(onglet, suivi) {
    const geste = onglet.verrou ? "déverrouiller" : "verrouiller",
      icone = onglet.verrou ? "verrou" : "deverrou";
    const bulleDeLOnglet = suivi.verrous
      ? `Clic : ${geste} cet onglet`
      : "Clic droit, ou le cadenas : verrouiller / déverrouiller un onglet";
    const cadenas = onglet.verrou || suivi.verrous ? html.brut(svg(icone, "iconeSvg iconeDansTexte")) : "";
    return html`<button class="btn${onglet.id === suivi.face && !suivi.verrous ? " on" : ""}${onglet.verrou ? " verrou" : ""}" data-onglet-identifiant="${onglet.id}"
      aria-pressed="${suivi.verrous ? !!onglet.verrou : onglet.id === suivi.face}" title="${bulleDeLOnglet}">${cadenas}${onglet.nom || "Sans nom"}</button>`;
  },
  /** Dessine la fenêtre d'un outil : onglets, image, repères ; branche le verrouillage des onglets (le cadenas
   *  fait passer les onglets en mode « verrouiller » ; le clic droit reste possible). */
  async rendre(id) {
    const corps = $(`#p-o-${id} .pbody`),
      outil = this.get(id);
    if (!corps || !outil) return;
    const suivi = (this.etat[id] ||= { face: outil.faces[0]?.id, reperes: [] });
    // si la face affichée est verrouillée ou a disparu, on passe à la première face ouverte
    const libres = outil.faces.filter(onglet => !onglet.verrou || outil.faces.length === 1);
    if (!libres.some(onglet => onglet.id === suivi.face)) suivi.face = (libres[0] || outil.faces[0])?.id;
    const face = outil.faces.find(onglet => onglet.id === suivi.face),
      url = face ? await this.image(id, face.id) : null;
    corps.innerHTML = html`<div class="outilPersoCorps">
      <div class="pnTabs" data-tour="perso.faces">
        ${outil.faces.length > 1 ? this.ongletsHtml(outil, suivi) : ""}
        <span class="small pnAide">Clic : montrer un endroit · double-clic : effacer</span>
        <button class="btn pnImp" data-outil-modifier data-tour="perso.modifier" title="Nom, icône, images">${html.brut(svg("rouage", "iconeSvg iconeDansTexte"))}Modifier l'outil</button>
      </div>
      <div class="pnZone" data-tour="perso.zone">${
        url
          ? html`<div class="pz"><img src="${url}" alt="${outil.nom}" draggable="false"></div>`
          : html`<div class="pnVide"><p>Pas encore d'image pour cet outil.</p><button class="btn actionPrincipale" data-outil-modifier>Choisir l'image…</button></div>`
      }</div></div>`;
    $("[data-verrous]", corps)?.addEventListener("click", () => {
      suivi.verrous = !suivi.verrous;
      this.rendre(id);
    });
    // un onglet : en mode verrou il se verrouille ou se déverrouille ; verrouillé, il se secoue au lieu de s'ouvrir ; sinon la face change et les repères s'effacent
    corps.querySelectorAll("[data-onglet-identifiant]").forEach(element => {
      element.onclick = () => {
        if (suivi.verrous) return this.basculerVerrou(id, element.dataset.ongletIdentifiant);
        if (outil.faces.find(onglet => onglet.id === element.dataset.ongletIdentifiant)?.verrou) {
          element.animate(
            [
              { transform: "translateX(0)" },
              { transform: "translateX(-4px)" },
              { transform: "translateX(4px)" },
              { transform: "translateX(0)" },
            ],
            { duration: 250 }
          );
          return;
        }
        suivi.face = element.dataset.ongletIdentifiant;
        suivi.reperes = [];
        this.rendre(id);
      };
      element.addEventListener("contextmenu", clic => {
        clic.preventDefault();
        this.basculerVerrou(id, element.dataset.ongletIdentifiant);
      });
    });
    corps.querySelectorAll("[data-outil-modifier]").forEach(element => (element.onclick = () => this.editer(id)));
    const image = /** @type {HTMLImageElement | null} */ ($(".pz img", corps));
    if (image) {
      image.onload = () => this.ajuster(corps);
      if (image.complete) this.ajuster(corps);
      const box = $(".pz", corps);
      box.addEventListener("click", clic => {
        const rect = box.getBoundingClientRect();
        if (suivi.reperes.length >= 2) suivi.reperes = [];
        suivi.reperes.push({ x: (clic.clientX - rect.left) / rect.width, y: (clic.clientY - rect.top) / rect.height });
        this.reperes(corps, suivi);
      });
      box.addEventListener("dblclick", clic => {
        clic.preventDefault();
        suivi.reperes = [];
        this.reperes(corps, suivi);
      });
      this.reperes(corps, suivi);
    }
  },
  /** Verrouille ou déverrouille un onglet (au moins un reste ouvert). */
  basculerVerrou(id, onglet) {
    const liste = structuredClone(this.liste()),
      outil = liste.find(outilPerso => outilPerso.id === id),
      ongletVise = outil?.faces.find(face => face.id === onglet);
    if (!ongletVise) return;
    if (!ongletVise.verrou && outil.faces.filter(face => !face.verrou).length <= 1)
      return toast("Au moins un onglet doit rester ouvert.", "warn");
    ongletVise.verrou = !ongletVise.verrou;
    if (!ongletVise.verrou) delete ongletVise.verrou;
    this.enregistrer(liste);
    this.rendre(id);
    /** @type {any} */ ($("#p-reglages .pbody"))?._rendre?.();
  },
  /** Ajuste la taille de l'image à la zone, sans la déformer. */
  ajuster(corps) {
    const zone = $(".pnZone", corps),
      image = /** @type {HTMLImageElement | null} */ ($(".pz img", corps)),
      box = $(".pz", corps);
    if (!zone || !image || !image.naturalWidth) return;
    const rapport = image.naturalWidth / image.naturalHeight,
      w = Math.min(zone.clientWidth, zone.clientHeight * rapport);
    box.style.width = w + "px";
    box.style.height = w / rapport + "px";
  },
  /** Dessine les repères posés sur l'image (deux au plus). */
  reperes(corps, suivi) {
    const box = $(".pz", corps);
    if (!box) return;
    box.querySelectorAll(".repereOutil").forEach(element => element.remove());
    suivi.reperes.forEach((repere, i) =>
      box.append(
        el("span", { class: "repereOutil r" + (i + 1), style: `left:${repere.x * 100}%;top:${repere.y * 100}%` })
      )
    );
  },
  /* ---------- création / modification ---------- */
  editer(id) {
    const exist = id ? this.get(id) : null;
    this.brouillon = exist
      ? structuredClone(exist)
      : { id: "t" + Date.now().toString(36), nom: "", icone: "image", faces: [{ id: "f1", nom: "" }] };
    this.nouveau = !exist;
    this.attente = {};
    Panneaux.fermer("outilEd");
    Panneaux.ouvrir(
      "outilEd",
      {
        titre: exist ? "Modifier l'outil" : "Nouvel outil",
        icone: "outils",
        largeur: 54,
        h: Math.min(52, 44 + Math.max(0, this.brouillon.faces.length - 1) * 4),
      },
      corps => {
        this.corpsEd = corps;
        this.rendreEd();
      }
    );
  },
  /** Dessine le formulaire de création ou de modification d'un outil. */
  async rendreEd() {
    const corps = this.corpsEd,
      outil = this.brouillon;
    if (!corps?.isConnected) return;
    if (outil.faces.length === 1) delete outil.faces[0].verrou;
    corps.innerHTML = this.formulaireHtml(outil, await this.vignettes(outil));
    this.brancherEd(corps, outil);
    if (!outil.nom) setTimeout(() => $("#editeurOutilNom", corps)?.focus(), 50);
  },
  /* l'adresse temporaire de l'image de chaque onglet (fichier choisi, ou image déjà enregistrée) */
  async vignettes(outil) {
    const vig = {};
    for (const onglet of outil.faces) {
      if (this.attente[onglet.id]) vig[onglet.id] = URL.createObjectURL(this.attente[onglet.id]);
      else vig[onglet.id] = this.nouveau ? null : await this.image(outil.id, onglet.id);
    }
    return vig;
  },
  /* le nom d'un onglet et sa case « Verrouillé » (seulement s'il y a plusieurs onglets) */
  nomEtVerrouHtml(onglet, i) {
    return html`<input type="text" data-onglet-nom="${i}" placeholder="Nom de l'onglet ${i + 1}" value="${onglet.nom}"><label class="small editeurOutilVerrou" title="Onglet verrouillé : il ne \
s'ouvre pas tant qu'il n'est pas déverrouillé (ou clic droit sur l'onglet)"><input type="checkbox"
  data-onglet-verrou="${i}" ${onglet.verrou ? html`checked` : ""}>${html.brut(svg("verrou", "iconeSvg iconeDansTexte"))}Verrouillé</label>`;
  },
  /** Le formulaire : nom, description, icône, une image par onglet, boutons. */
  formulaireHtml(outil, vig) {
    const plusieurs = outil.faces.length > 1;
    return html`<div class="editeurOutil">
      <div><h4>Nom affiché</h4><input type="text" id="editeurOutilNom" maxlength="40" placeholder="Ex. Affiche des sons, Frise du temps, Carte de France…" value="${outil.nom}"></div>
      <div><h4>Description <span class="small">(sous le nom, dans Outils)</span></h4><input type="text" id="oeDesc" maxlength="60" placeholder="Ex. Les sons de la période 2"
        value="${outil.desc || ""}"></div>
      <div><h4>Icône</h4><div class="editeurOutilIcones">${ICONES_OUTILS.filter(icone => ICONES[icone]).map(
        icone =>
          html`<button class="${outil.icone === icone ? "on" : ""}" data-ic="${icone}" title="${icone}">${html.brut(svg(icone))}</button>`
      )}</div></div>
      <div><h4>Image${plusieurs ? "s (une par onglet)" : ""}</h4>
        <div class="editeurOutil" style="gap:.45rem">${outil.faces.map(
          (onglet, i) => html`<div class="editeurOutilOnglet">
          <span class="vignetteImage" style="${vig[onglet.id] ? `background-image:url('${vig[onglet.id]}')` : ""}">${vig[onglet.id] ? "" : "aucune"}</span>
          ${plusieurs ? this.nomEtVerrouHtml(onglet, i) : html`<span style="flex:1"></span>`}
          <button class="btn" data-img="${i}">${vig[onglet.id] ? "Changer…" : "Choisir l'image…"}</button>
          ${plusieurs ? html`<button class="btn" data-del="${i}" title="Retirer cet onglet" aria-label="Retirer cet onglet">${html.brut(svg("corbeille", "iconeSvg"))}</button>` : ""}</div>`
        )}</div>
        <div class="editeurOutilBoutons" style="margin-top:.45rem"><button class="btn" id="oeFace">+ Ajouter une autre image (onglet)</button><span class="small">Plusieurs pages ou faces. Cadenas \
: onglet verrouillé.</span></div>
        <input type="file" id="editeurOutilImage" accept="image/*" class="hidden"></div>
      <div class="editeurOutilBoutons">${this.nouveau ? "" : html`<button class="btn" id="editeurOutilSupprimer" style="color:#a8323a">Supprimer l'outil</button>`}<span style="flex:1"></span>
        <button class="btn" id="editeurOutilAnnuler">Annuler</button><button class="btn actionPrincipale"
          id="editeurOutilValider">${this.nouveau ? "Créer l'outil" : "Enregistrer"}</button></div></div>`;
  },
  /* recopie les champs du formulaire dans le brouillon, avant tout redessin */
  lireFormulaire(corps, outil) {
    outil.nom = $("#editeurOutilNom", corps).value;
    outil.desc = $("#oeDesc", corps).value.trim();
    corps
      .querySelectorAll("[data-onglet-nom]")
      .forEach(element => (outil.faces[+element.dataset.ongletNom].nom = element.value));
    corps.querySelectorAll("[data-onglet-verrou]").forEach(element => {
      const onglet = outil.faces[+element.dataset.ongletVerrou];
      if (element.checked) onglet.verrou = true;
      else delete onglet.verrou;
    });
    if (outil.faces.length && outil.faces.every(onglet => onglet.verrou)) delete outil.faces[0].verrou;
  },
  /** Branche le formulaire : icône, choix des images, onglets en plus ou en moins, annuler, supprimer, valider. */
  brancherEd(corps, outil) {
    // avant chaque geste, les champs saisis sont recopiés dans le brouillon : la plupart des gestes redessinent le formulaire
    const lire = () => this.lireFormulaire(corps, outil);
    // choix de l'icône : seul le bouton choisi reste allumé
    corps.querySelectorAll("[data-ic]").forEach(
      element =>
        (element.onclick = () => {
          lire();
          outil.icone = element.dataset.ic;
          corps.querySelectorAll("[data-ic]").forEach(voisin => voisin.classList.toggle("on", voisin === element));
        })
    );
    // un seul champ fichier caché sert à tous les onglets ; « cible » dit pour lequel on choisit
    let cible = 0;
    corps.querySelectorAll("[data-img]").forEach(
      element =>
        (element.onclick = () => {
          lire();
          cible = +element.dataset.img;
          $("#editeurOutilImage", corps).click();
        })
    );
    // le fichier choisi attend la validation (this.attente) ; si l'outil n'a pas encore de nom, il prend celui du fichier
    $("#editeurOutilImage", corps).onchange = clic => {
      const fichierChoisi = clic.target.files[0];
      if (!fichierChoisi) return;
      this.attente[outil.faces[cible].id] = fichierChoisi;
      if (!outil.nom.trim())
        outil.nom = fichierChoisi.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .slice(0, 40);
      this.rendreEd();
    };
    // retirer un onglet : son image n'est effacée qu'à la validation
    corps.querySelectorAll("[data-del]").forEach(
      element =>
        (element.onclick = () => {
          lire();
          const onglet = outil.faces.splice(+element.dataset.del, 1)[0];
          delete this.attente[onglet.id];
          (this.retires ||= []).push(onglet.id);
          this.rendreEd();
        })
    );
    // ajouter un onglet « Image N » (identifiant libre « f » + numéro) ; le premier, s'il n'a pas de nom, devient « Image 1 »
    $("#oeFace", corps).onclick = () => {
      lire();
      let n = 1;
      while (outil.faces.some(onglet => onglet.id === "f" + n)) n++;
      outil.faces.push({ id: "f" + n, nom: "" });
      if (outil.faces.length === 2 && !outil.faces[0].nom) outil.faces[0].nom = "Image 1";
      outil.faces.at(-1).nom = "Image " + outil.faces.length;
      this.rendreEd();
    };
    $("#editeurOutilAnnuler", corps).onclick = () => Panneaux.fermer("outilEd");
    $("#editeurOutilSupprimer", corps)?.addEventListener("click", () => this.supprimer(outil.id));
    $("#editeurOutilValider", corps).onclick = () => this.validerEd(corps, outil);
  },
  /** Valide le formulaire : enregistre les images et l'outil, ferme le formulaire et ouvre l'outil. */
  async validerEd(corps, outil) {
    this.lireFormulaire(corps, outil);
    outil.nom = outil.nom.trim();
    if (!outil.nom) {
      toast("Donnez un nom à l'outil.", "warn");
      return $("#editeurOutilNom", corps).focus();
    }
    if (this.nouveau && !this.attente[outil.faces[0].id]) {
      toast("Choisissez une image.", "warn");
      return;
    }
    if (!outil.desc) delete outil.desc;
    for (const [idOnglet, fichier] of Object.entries(this.attente)) await this.ecrireImage(outil.id, idOnglet, fichier);
    for (const idOnglet of this.retires || [])
      if (!outil.faces.some(face => face.id === idOnglet)) await this.effacerImage(outil.id, idOnglet);
    this.retires = [];
    this.attente = {};
    const liste = this.liste();
    const i = liste.findIndex(outilPerso => outilPerso.id === outil.id);
    if (i >= 0) liste[i] = outil;
    else liste.push(outil);
    this.enregistrer(liste);
    Store.vider?.();
    Panneaux.fermer("outilEd");
    toast(this.nouveau ? `Outil « ${esc(outil.nom)} » ajouté dans Outils.` : "Outil enregistré.");
    if ($(`#p-o-${outil.id}`)) Panneaux.fermer("o-" + outil.id);
    this.ouvrir(outil.id);
    if ($("#p-outils")) Outils.rendre?.();
  },
  /** Supprime un outil et ses images, après confirmation. */
  async supprimer(id) {
    const outil = this.get(id);
    if (!outil) return;
    if (!(await Dialogue.confirmer(`Supprimer l'outil « ${esc(outil.nom)} » et ses images ?`, { ok: "Supprimer" })))
      return;
    for (const onglet of outil.faces) await this.effacerImage(id, onglet.id);
    this.enregistrer(this.liste().filter(outilPerso => outilPerso.id !== id));
    delete this.etat[id];
    Panneaux.fermer("outilEd");
    Panneaux.fermer("o-" + id);
    toast("Outil supprimé.");
    if ($("#p-outils")) Outils.rendre();
  },
};

/** Remplit la section « Sites » des Réglages : liste des liens, ajout, suppression, façon d'ouvrir chaque site.
 *  @param {HTMLElement} contenu le contenu des Réglages qui porte la zone `#rgLiens` */
function sectionLiens(contenu) {
  const zone = $("#rgLiens", contenu);
  if (!zone) return;
  /** Dessine la liste des sites et le formulaire d'ajout. */
  const rendre = () => {
    const liens = Prefs.lire().liens || [];
    zone.innerHTML = html`<div class="applis lnListe">${liens.length ? "" : html`<div class="small">Aucun site enregistré.</div>`}</div>
      <div class="ligne"><input type="text" id="lienNom" placeholder="Nom (ex. Mon ENT)" style="min-width:11rem"><input type="text" id="lienAdresse" placeholder="Adresse : https://…"
        style="flex:1;min-width:14rem"><button class="btn" id="lienAjouter">Ajouter</button></div>
      <p class="small">Un clic sur le premier bouton change la façon d'ouvrir le site : ↗ navigateur : le navigateur de l'ordinateur (Chrome, Edge…), pas Glacis (c'est le choix des nouveaux \
sites) · ▣ ici : dans Glacis (les 2 derniers ouverts restent en arrière-plan) · ⧉ fenêtre : dans sa propre fenêtre (si un site refuse de s'afficher dans Glacis). 🎤 : autoriser le micro et la \
caméra · 📋 : autoriser le site à lire le presse-papiers (son bouton « Coller » ; Ctrl+V colle toujours) · 📌 : dans le menu « Sites » de la barre du haut · clic sur l'icône : la changer (icône, \
couleur ou lettres). Un site se garde aussi dans le dock : clic droit sur lui dans Explorer ou dans le menu « Sites ».</p>`;
    const grille = $(".applis", zone);
    liens.forEach((lien, i) => grille.append(ligneLien(lien, i)));
    /** Enregistre la liste modifiée par « modification », puis redessine tout. */
    const maj_ = modification => {
      Sites.enregistrer(modification(Prefs.lire().liens || []));
      rendre();
      rendreLiensBarre();
      Lanceur.rendre();
    };
    brancherLiens(zone, liens, maj_);
  };
  rendre();
}
/* une ligne de la liste : icône, nom, façon d'ouvrir, micro, presse-papiers, épingle, suppression */
function ligneLien(lien, i) {
  return el(
    "div",
    { class: "appli" },
    `<button class="boutonChoixIcone" data-ico="${i}" title="Changer l'icône">${iconeLien(lien)}</button>` +
      `<span style="flex:1">${esc(lien.nom)}</span><button class="btn mini" data-mode="${i}" title="S'ouvre ` +
      `: ${esc(OUVERTURES_LIEN[modeLien(lien)].aide)} (cliquer pour ` +
      `changer)">${OUVERTURES_LIEN[modeLien(lien)].court}</button>` +
      `<button class="btn mini epingle${Sites.micro(lien) ? " on" : ""}" data-micro="${i}" title="${Sites.micro(lien) ? "Interdire" : "Autoriser"} ` +
      `le micro et la caméra pour ce site" aria-pressed="${Sites.micro(lien)}">${svg("audio")}</button>` +
      `<button class="btn mini epingle${Sites.papier(lien) ? " on" : ""}" data-papier="${i}" title="${Sites.papier(lien) ? "Interdire" : "Autoriser"} ` +
      `la lecture du presse-papiers par ce site (bouton « Coller » du site ; Ctrl+V colle ` +
      `toujours)" aria-pressed="${Sites.papier(lien)}">${svg("dupliquer")}</button>` +
      `<button class="btn mini epingle${lien.barre ? " on" : ""}" data-pin="${i}" title="${lien.barre ? "Retirer du" : "Ajouter au"} ` +
      `menu « Sites » de la barre du haut">${svg("epingle")}</button>` +
      `<button class="btn mini" data-del="${i}" title="Supprimer">${svg("fermer")}</button>`
  );
}
/* les gestes de la liste ; maj_ enregistre une nouvelle liste puis redessine */
function brancherLiens(zone, liens, maj_) {
  /* ici → fenêtre → navigateur → ici */
  zone.querySelectorAll("[data-mode]").forEach(
    bouton =>
      (bouton.onclick = () =>
        maj_(listeActuelle =>
          listeActuelle.map((site, rang) => {
            if (rang !== +bouton.dataset.mode) return site;
            const { fenetre: _ancien, ...reste } = site,
              suite = { ici: "fenetre", fenetre: "navigateur", navigateur: "ici" }[modeLien(site)];
            return { ...reste, ouverture: suite };
          })
        ))
  );
  zone.querySelectorAll("[data-ico]").forEach(
    x =>
      (x.onclick = async () => {
        const iconeChoisie = await choisirIconeLien(liens[+x.dataset.ico]);
        if (iconeChoisie)
          maj_(listeActuelle => listeActuelle.map((y, k) => (k === +x.dataset.ico ? { ...y, ...iconeChoisie } : y)));
      })
  );
  zone
    .querySelectorAll("[data-micro]")
    .forEach(
      x =>
        (x.onclick = () =>
          maj_(listeActuelle =>
            listeActuelle.map((site, k) => (k === +x.dataset.micro ? { ...site, micro: !Sites.micro(site) } : site))
          ))
    );
  zone
    .querySelectorAll("[data-papier]")
    .forEach(
      x =>
        (x.onclick = () =>
          maj_(listeActuelle =>
            listeActuelle.map((site, k) => (k === +x.dataset.papier ? { ...site, papier: !Sites.papier(site) } : site))
          ))
    );
  zone
    .querySelectorAll("[data-pin]")
    .forEach(
      x =>
        (x.onclick = () =>
          maj_(listeActuelle => listeActuelle.map((y, k) => (k === +x.dataset.pin ? { ...y, barre: !y.barre } : y))))
    );
  zone.querySelectorAll("[data-del]").forEach(
    element =>
      (element.onclick = async () => {
        if (
          await Dialogue.confirmer(`Supprimer le site « ${esc(liens[+element.dataset.del].nom)} » ?`, {
            ok: "Supprimer",
          })
        )
          maj_(listeActuelle => listeActuelle.filter((_, indice) => indice !== +element.dataset.del));
      })
  );
  $("#lienAjouter", zone).onclick = () => {
    let adresse = $("#lienAdresse", zone).value.trim(),
      n = $("#lienNom", zone).value.trim();
    if (!adresse) return;
    if (!/^https?:\/\//i.test(adresse)) adresse = "https://" + adresse;
    maj_(listeActuelle => [
      ...listeActuelle,
      {
        nom: n || adresse.replace(/^https?:\/\//, "").split("/")[0],
        url: adresse,
        barre: true,
        micro: false,
        ouverture: "navigateur",
      },
    ]);
  };
}

/* les outils de l'enseignant dans le dock (coeur/lanceur.js) : clés « p:… » ; leur fenêtre est « o-… » */
Lanceur.declarerSource("p:", {
  /** L'élément d'un outil personnel dans le dock. */
  element(id, cle) {
    const outil = OutilsPerso.liste().find(outilPerso => outilPerso.id === id);
    return outil
      ? {
          cle,
          act: "o-" + id,
          nom: outil.nom,
          tuile: iconeOutil(cle, outil.icone),
          ouvrir: () => OutilsPerso.ouvrir(id),
        }
      : null;
  },
  clePanneau: id => (id.startsWith("o-") ? "p:" + id.slice(2) : null),
});

export { OutilsPerso, sectionLiens };
