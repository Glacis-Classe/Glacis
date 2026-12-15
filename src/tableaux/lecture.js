/* Tableau « Lecture » : un document Word, LibreOffice, PDF ou texte,
   syllabes en couleur, ponts sous les syllabes, lettres muettes grisées.
   Double-clic sur un mot : corriger son découpage (gardé pour toujours).
   « Suivre » : un surligneur avance mot à mot avec les flèches.
   Couche : fonctions (tableaux/) ; découpe en syllabes par lecture/syllabes.js ; normalise les noms par le socle (norm,
     coeur/temps.js ).
   Données : lit les documents du dossier de la classe (Documents, par Store) ; lit et écrit ses réglages (prefs.tableau.lecture,
     par Tableau.regler) et les découpages corrigés (section « syllabes » des préférences).
   Accroches : s'inscrit auprès des documents (Docs.declarerTableaux : « Lire en couleur ») et auprès de Tableau
     comme type « lecture » (declarerOnglet, declarerType).
   Pourquoi ainsi : l'extraction du texte des documents est dans lecture-extraire.js ; le choix
     du document (choisir, 84 lignes) est coupé en gabarit, gestes et recherche.
   Boucle admise avec fluence.js : la fluence est une partie de ce tableau (ses boutons, son chronomètre sur le texte
     affiché) ; chacun emploie l'autre, ce qui est écrit dans les deux en-têtes (règles du code, § 2). */
import { DOSSIER_NOM } from "../coeur/edition.js";
import { $, el, esc } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Syllabes } from "../lecture/syllabes.js";
import { Docs } from "../documents/documents.js";
import { Tableau } from "./tableaux.js";
import { extraireParagraphes } from "./lecture-extraire.js";
import { Syllabaire } from "./lecture-syllabaire.js";
import { Fluence } from "./fluence.js";

const LEC_DEFAUT = {
  mode: "ecrites",
  couleurs: 2,
  ponts: true,
  muettes: true,
  eFinal: true,
  police: "script",
  taille: 3,
  interligne: 2.2,
  source: null,
  texte: "",
  vue: "page",
};
/** Extensions des documents que le tableau Lecture sait lire. */
const EXT_LECT = /\.(docx|odt|pdf|txt|md)$/i;
Tableau.declarerOnglet("lecture", "Lecture", { ...LEC_DEFAUT });

/** L'icône d'un type de document (PDF, Word, LibreOffice ou texte). */
function iconeDuFormatHtml(nom) {
  if (/\.pdf$/i.test(nom)) return `<i class="lectureFormat pdf">PDF</i>`;
  if (/\.docx$/i.test(nom)) return `<i class="lectureFormat badgeWord">W</i>`;
  if (/\.odt$/i.test(nom)) return `<i class="lectureFormat badgeOdt">ODT</i>`;
  return `<i class="lectureFormat">TXT</i>`;
}

/** Le bouton d'un document dans la fenêtre de choix (avec son dossier quand il est parmi les récents). */
function fichierDuChoixHtml(element) {
  const motsCherches = texteDeRecherche([...element.chemin, element.nom].join(" "));
  const dossierHtml =
    element.rec && element.chemin.length ? `<span class="small">${esc(element.chemin.join(" › "))}</span>` : "";
  return (
    `<button class="lectureFichier${element.rec ? " lectureRecente" : ""}" data-i="${element.i}"` +
    ` data-lecture-recherche="${esc(motsCherches)}">` +
    `${iconeDuFormatHtml(element.nom)}${esc(element.nom.replace(/\.[^.]+$/, ""))}${dossierHtml}</button>`
  );
}

/** Une ligne de la liste des mots corrigés, avec son bouton pour revenir au découpage automatique. */
function ligneDeCorrectionHtml([mot, valeur]) {
  return (
    `<div><b>${esc(mot)}</b><span>${esc(valeur)}</span>` +
    `<button class="btn mini" data-del="${esc(mot)}" title="Revenir au découpage automatique">${svg("fermer")}</button></div>`
  );
}

/** Le tableau Lecture : document ou texte en syllabes de couleur, ponts, lettres muettes, suivi mot à mot, pages, corrections. */
const Lecture = {
  /** Un document hors du dossier de la classe à lire au tableau : il remplace le précédent. @param {File} f */
  ouvrirFichierLibre(fichier) {
    this.fichierLibre = fichier;
    this.cache = { cle: null, paras: null };
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  cache: { cle: null, paras: null },
  fichierLibre: null,
  suivi: false,
  curseur: -1,
  jeton: 0,
  p() {
    return Tableau.prefs().lecture;
  },
  regler(modifier) {
    Tableau.regler(etat => modifier(etat.lecture));
  },
  corrections() {
    return Prefs.lire().syllabes || {};
  },
  /** Clé qui identifie un document source (pour retrouver sa position de lecture). */
  cle(src) {
    if (!src) return null;
    if (src.type === "doc") return "doc:" + [...(src.chemin || []), src.nom].join("/");
    if (src.type === "fichier") return "f:" + src.nom;
    return "texte";
  },
  /* ----- lecture des fichiers ----- */
  async extraire(fichier) {
    return this.tasser(await extraireParagraphes(fichier));
  },
  /* pas plus d'une ligne vide d'affilée */
  tasser(lignes) {
    const out = [];
    for (const paragraphe of lignes) {
      if (paragraphe.page) {
        while (out.length && !out.at(-1).texte && !out.at(-1).page) out.pop();
        if (!out.length) continue;
        if (out.at(-1).page) out.pop();
        out.push(paragraphe);
        continue;
      }
      if (!paragraphe.texte && (!out.length || !out.at(-1).texte)) continue;
      out.push(paragraphe);
    }
    while (out.length && !out.at(-1).texte) out.pop();
    return out;
  },
  /** Ouvre le fichier du document source. */
  async fichierSource(src) {
    if (src.type === "fichier") return this.fichierLibre?.name === src.nom ? this.fichierLibre : null;
    const dossier = await Store.sousDossier(["documents", ...(src.chemin || [])], false);
    return await (await dossier.getFileHandle(src.nom)).getFile();
  },
  /** Lit les paragraphes du texte choisi. */
  async paragraphes() {
    const reglages = this.p(),
      src = reglages.source;
    if (!src) return null;
    if (src.type === "texte")
      return this.tasser((reglages.texte || "").split(/\r?\n/).map(ligne => ({ texte: ligne.trim() })));
    const cle = this.cle(src);
    if (this.cache.cle === cle) return this.cache.paras;
    const fichier = await this.fichierSource(src);
    if (!fichier) throw new Error("fichier introuvable : rouvrez-le avec « Document… »");
    const paras = await this.extraire(fichier);
    this.cache = { cle, paras };
    return paras;
  },
  /* ----- rendu ----- */
  sylHtml(syllabes, k, couleurs) {
    /** Le HTML d'une lettre : muette, e final ou ordinaire. */
    const lettre = x => {
      if (x.k === "M") return `<span class="lettreMuette">${esc(x.t)}</span>`;
      if (x.k === "E") return `<span class="lettreEFinal">${esc(x.t)}</span>`;
      return esc(x.t);
    };
    const sonores = syllabes.map(syllabe => syllabe.k !== "M"),
      premier = sonores.indexOf(true),
      dernier = sonores.lastIndexOf(true),
      cls = `syllabeLecture c${couleurs ? k % couleurs : 0}`;
    if (premier < 0) return `<span class="${cls}">${syllabes.map(lettre).join("")}</span>`;
    return `<span class="${cls}">${syllabes.slice(0, premier).map(lettre).join("")}<span class="lectureSyllabe">${syllabes
      .slice(premier, dernier + 1)
      .map(lettre)
      .join("")}</span>${syllabes
      .slice(dernier + 1)
      .map(lettre)
      .join("")}</span>`;
  },
  motHtml(mot, syl, i) {
    const couleurs = this.p().couleurs;
    return `<span class="lectureMot" data-w="${i}" data-m="${esc(mot)}">${syl.map((syllabe, indice) => this.sylHtml(syllabe, indice, couleurs)).join("")}</span>`;
  },
  /** Le HTML du texte lu, mot par mot et syllabe par syllabe. */
  html(paras) {
    const reglages = this.p(),
      oral = reglages.mode === "orales",
      cor = this.corrections();
    let numeroMot = 0,
      sec = 0,
      numeroTexte = 0,
      numeroParagraphe = 0;
    return (
      `<section class="lectureSection" data-s="0" data-lecture-page="1">` +
      paras
        .map(par => {
          if (par.page) {
            sec++;
            return `</section><section class="lectureSection" data-s="${sec}" data-lecture-page="${par.page}"><div class="lecturePageEtiquette">page ${par.page}</div>`;
          }
          const toks = Syllabes.texte(par.texte, { oral, corrections: cor });
          const inner = toks
            .map(morceau =>
              morceau.sep != null
                ? esc(morceau.sep).replace(/\n/g, "<br>")
                : this.motHtml(morceau.mot, morceau.syl, numeroMot++)
            )
            .join("");
          const classesHtml = (par.titre ? " paragrapheTitre" : "") + (par.centre ? " paragrapheCentre" : "");
          const numeroHtml = ` data-lecture-paragraphe="${numeroParagraphe++}"`;
          const titreHtml = par.titre ? ` data-lecture-titre="${numeroTexte++}"` : "";
          return `<p class="lectureParagraphe${classesHtml}"${numeroHtml}${titreHtml}>${inner || "&nbsp;"}</p>`;
        })
        .join("") +
      `</section>`
    );
  },
  classes(reglages = this.p()) {
    return `zoneTexteLecture pol-${reglages.police}${reglages.ponts ? " ponts" : ""}${reglages.muettes ? " muettes" : ""}${reglages.eFinal ? " efin" : ""}${reglages.couleurs ? "" : " noir"}`;
  },
  /* le fond complet : la page, puis le chronomètre de fluence et la navigation par pages */
  async rendreFond(fond) {
    if (this.enSyllabaire()) return Syllabaire.rendreFond(fond);
    await this.dessinerFond(fond);
    Fluence.brancherPage(fond);
    this.brancherPages(fond);
  },
  /** Dessine le texte lu et rétablit la position de lecture. */
  async dessinerFond(fond) {
    // jeton : chaque dessin prend un numéro ; si un autre dessin commence pendant l'attente du document, celui-ci s'arrête
    const reglages = this.p(),
      j = ++this.jeton;
    fond.classList.add("lcFond");
    const page = el("div", { class: "lcPage " + this.classes(reglages) });
    page.style.setProperty("--lt", reglages.taille + "rem");
    page.style.setProperty("--li", reglages.interligne);
    fond.append(page);
    // pas de document : un écran d'accueil propose de choisir un fichier ou de taper un texte
    if (!reglages.source) {
      page.classList.add("vide");
      page.innerHTML =
        `<div class="lcVide"><b>Lecture en couleur</b><p>Ouvrez un document Word, LibreOffice, ` +
        `PDF ou texte rangé dans « documents », ou tapez un texte : les syllabes s'affichent en couleur, ` +
        `avec les ponts et les lettres muettes.</p>
        <div class="lectureVueBoutons">` +
        `<button class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button>` +
        `<button class="btn" id="lectureTexteLibre">${svg("crayonEdit", "iconeSvg iconeDansTexte")}Taper ou coller un texte</button>` +
        `</div></div>`;
      $("#lectureOuvrir", page).onclick = () => this.choisir();
      $("#lectureTexteLibre", page).onclick = () => this.saisir();
      return;
    }
    // message d'attente pendant la lecture du document
    page.innerHTML = `<p class="small lcAtt">Lecture du document…</p>`;
    // lecture du document : en cas d'échec, un message d'erreur avec le bouton « Choisir un document »
    let paras;
    try {
      paras = await this.paragraphes();
    } catch (e) {
      if (j !== this.jeton) return;
      page.innerHTML =
        `<div class="lcVide"><b>Impossible d'afficher ce document</b><p>${esc(e.message)}</p>` +
        `<div class="lectureVueBoutons">` +
        `<button class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button>` +
        `</div></div>`;
      $("#lectureOuvrir", page).onclick = () => this.choisir();
      return;
    }
    // pendant la lecture, un autre dessin a pu commencer ou la page être retirée : on s'arrête
    if (j !== this.jeton || !page.isConnected) return;
    page.innerHTML = this.html(paras || []);
    // suivi actif : un clic sur un mot y place le curseur ; un double clic ouvre la correction du mot (rien pendant le dessin sur le tableau)
    page.addEventListener("click", evenement => {
      const w = evenement.target.closest(".lectureMot");
      if (!w || Tableau.dessin) return;
      if (this.suivi) {
        this.aller(+w.dataset.w);
      }
    });
    page.addEventListener("dblclick", evenement => {
      const w = evenement.target.closest(".lectureMot");
      if (!w || Tableau.dessin) return;
      getSelection()?.removeAllRanges();
      this.corriger(w.dataset.m);
    });
    // suivi actif : il reprend au mot du curseur
    if (this.suivi) this.aller(Math.max(0, this.curseur), false);
  },
  /** Redessine le texte en gardant la position de lecture. */
  rafraichir() {
    const fond = $("#tbFond");
    if (!fond || Tableau.prefs().type !== "lecture") return;
    const defile = fond.scrollTop;
    fond.innerHTML = "";
    this.rendreFond(fond).then(() => {
      fond.scrollTop = defile;
    });
  },
  /** Met à jour les options d'affichage de la page (couleurs, majuscules…). */
  majClasses() {
    const page = $("#tbFond .lcPage");
    if (!page) return;
    const reglages = this.p();
    page.className = "lcPage " + this.classes(reglages);
    page.style.setProperty("--lt", reglages.taille + "rem");
    page.style.setProperty("--li", reglages.interligne);
  },
  /** Vrai si le tableau montre le syllabaire au lieu du texte. @returns {boolean} */
  enSyllabaire() {
    return this.p().affichage === "syllabaire";
  },
  /** Le choix « Texte · Syllabaire », en tête de la ligne d'options. @param {HTMLElement} conteneur */
  optionAffichage(conteneur) {
    const affichage = this.enSyllabaire() ? "syllabaire" : "texte";
    conteneur.innerHTML = `<span class="boutonsSegmentes lcAffichage">${[
      ["texte", "Texte", "Un document ou un texte tapé, syllabes en couleur"],
      [
        "syllabaire",
        "Syllabaire",
        "Un classeur à syllabes : volets qui tournent, hasard, défilé, comptage en une minute",
      ],
    ]
      .map(
        ([cle, nom, titre]) =>
          `<button class="btn${affichage === cle ? " on" : ""}" data-lecture-affichage="${cle}" title="${esc(titre)}">${esc(nom)}</button>`
      )
      .join("")}</span>`;
    conteneur.querySelectorAll("[data-lecture-affichage]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (Fluence.actif) Fluence.basculer();
          this.regler(x => (x.affichage = bouton.dataset.lectureAffichage));
          Tableau.rendre();
        })
    );
  },
  /* ----- options (barre du haut) ----- */
  options(conteneur) {
    const reglages = this.p();
    this.optionAffichage(conteneur);
    if (this.enSyllabaire()) return Syllabaire.options(conteneur);
    conteneur.insertAdjacentHTML(
      "beforeend",
      `<span class="boutonsSegmentes">` +
        `<button class="btn${reglages.mode === "ecrites" ? " on" : ""}" data-lecture-mode="ecrites"` +
        ` title="Syllabes écrites : ta-ble, to-ma-te (le e final forme une syllabe)">Syllabes écrites</button>` +
        `<button class="btn${reglages.mode === "orales" ? " on" : ""}" data-lecture-mode="orales" title="Syllabes orales : table, to-mate (comme on les dit)">orales</button>` +
        `</span>
      <label>Couleurs <select id="lectureCouleurs">` +
        `<option value="2"${reglages.couleurs === 2 ? " selected" : ""}>rouge, bleu</option>` +
        `<option value="3"${reglages.couleurs === 3 ? " selected" : ""}>rouge, bleu, vert</option>` +
        `<option value="0"${!reglages.couleurs ? " selected" : ""}>sans couleur</option></select></label>
      <label class="caseACocher"><input type="checkbox" id="lecturePonts"${reglages.ponts ? " checked" : ""}> ponts</label>
      <label class="caseACocher" title="Lettres qu'on ne prononce pas : grises"><input type="checkbox" id="lectureMuettes"${reglages.muettes ? " checked" : ""}> lettres muettes</label>
      <label class="caseACocher" title="Le e final de « table », « tomate » : gris aussi"><input type="checkbox" id="lectureEFinal"${reglages.eFinal ? " checked" : ""}> e final gris</label>
      <label>Police <select id="lecturePolice">${[
        ["script", "script"],
        ["cursive", "cursive"],
        ["capitales", "CAPITALES"],
      ]
        .map(
          ([cle, libelle]) =>
            `<option value="${cle}"${reglages.police === cle ? " selected" : ""}>${esc(libelle)}</option>`
        )
        .join("")}</select></label>
      <label>Taille <input type="range" id="lectureTaille" min="1.4" max="7" step="0.1" value="${reglages.taille}"></label>
      <label>Interligne <input type="range" id="lectureInterligne" min="1.5" max="3.4" step="0.1" value="${reglages.interligne}"></label>`
    );
    conteneur.querySelectorAll("[data-lecture-mode]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.mode = bouton.dataset.lectureMode));
          this.options(conteneur);
          Tableau.outils();
          this.rafraichir();
        })
    );
    $("#lectureCouleurs", conteneur).onchange = evenement => {
      this.regler(x => (x.couleurs = +evenement.target.value));
      this.rafraichir();
    };
    /** Branche une case à cocher d'option. */
    const caseOption = (id, cle) =>
      ($(id, conteneur).onchange = evenement => {
        this.regler(x => (x[cle] = evenement.target.checked));
        this.majClasses();
      });
    caseOption("#lecturePonts", "ponts");
    caseOption("#lectureMuettes", "muettes");
    caseOption("#lectureEFinal", "eFinal");
    $("#lecturePolice", conteneur).onchange = evenement => {
      this.regler(x => (x.police = evenement.target.value));
      this.majClasses();
    };
    $("#lectureTaille", conteneur).oninput = evenement =>
      $("#tbFond .lcPage")?.style.setProperty("--lt", evenement.target.value + "rem");
    $("#lectureTaille", conteneur).onchange = evenement => this.regler(x => (x.taille = +evenement.target.value));
    $("#lectureInterligne", conteneur).oninput = evenement =>
      $("#tbFond .lcPage")?.style.setProperty("--li", evenement.target.value);
    $("#lectureInterligne", conteneur).onchange = evenement =>
      this.regler(x => (x.interligne = +evenement.target.value));
  },
  /** Les actions proposées dans le dock de lecture. */
  actions() {
    if (this.enSyllabaire()) return Syllabaire.actions();
    const reglages = this.p(),
      fabrique = (id, contenuHtml, title, modifier, actif) => ({ id, contenuHtml, title, faire: modifier, on: actif });
    const libelleDuSuivi = this.suivi ? "■ Arrêter le suivi" : "👉 Suivre mot à mot";
    return Fluence.actionsLecture([
      fabrique(
        "acLOuv",
        svg("dossier", "iconeSvg iconeDansTexte") + "Document…",
        "Ouvrir un document Word, LibreOffice, PDF ou texte (dossier « documents »)",
        () => this.choisir()
      ),
      fabrique("acLTxt", svg("crayonEdit", "iconeSvg iconeDansTexte") + "Texte…", "Taper ou coller un texte", () =>
        this.saisir()
      ),
      ...(reglages.source
        ? [
            fabrique(
              "acLSui",
              libelleDuSuivi,
              "Un surligneur avance mot à mot : → ou espace, ← pour revenir (ou clic sur un mot)",
              () => this.basculerSuivi(),
              this.suivi
            ),
          ]
        : []),
      fabrique(
        "acLCor",
        svg("crayonEdit", "iconeSvg iconeDansTexte") + "Corrections",
        "Mots dont vous avez corrigé le découpage (double-clic sur un mot pour le corriger)",
        () => this.listeCorrections()
      ),
    ]);
  },
  /* ----- choix du document ----- */
  async lister() {
    const out = [];
    /** Parcourt un dossier et liste les documents qu'il contient. */
    const parcourir = async (dossier, chemin, prof) => {
      for await (const [nom, h] of dossier.entries()) {
        if (nom.startsWith(".")) continue;
        if (h.kind === "directory" && prof < 4) await parcourir(h, [...chemin, nom], prof + 1);
        else if (h.kind === "file" && EXT_LECT.test(nom)) out.push({ chemin, nom });
      }
    };
    try {
      await parcourir(await Store.sousDossier(["documents"], true), [], 0);
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "lecture : liste des documents");
    }
    return out.sort((premier, second) =>
      [...premier.chemin, premier.nom]
        .join("/")
        .localeCompare([...second.chemin, second.nom].join("/"), "fr", { numeric: true })
    );
  },
  /** Ouvre la fenêtre pour choisir le texte à lire. */
  async choisir() {
    const liste = Store.dir ? await this.lister() : [];
    const reponse = await Dialogue.ouvrir(this.htmlChoix(liste), (dialogue, fermer) =>
      this.brancherChoix(dialogue, fermer, liste)
    );
    if (!reponse) return;
    if (reponse.doc) this.ouvrirDoc(reponse.doc.chemin, reponse.doc.nom);
    else if (reponse.fichier) {
      this.fichierLibre = reponse.fichier;
      this.cache = { cle: null, paras: null };
      this.ouvrirSource({ type: "fichier", nom: reponse.fichier.name });
    }
  },
  /* la fenêtre de choix : documents du dossier « documents », rangés par sous-dossier, récents en tête, recherche */
  htmlChoix(liste) {
    const groupes = {},
      cleD = x => [...x.chemin, x.nom].join("/");
    const rec = (this.p().recents || [])
      .map(recent => liste.findIndex(document => cleD(document) === cleD(recent)))
      .filter(i => i >= 0)
      .slice(0, 5);
    if (rec.length && liste.length > 6) groupes["⏱ Récemment ouverts"] = rec.map(i => ({ ...liste[i], i, rec: true }));
    liste.forEach((document, i) =>
      (groupes[document.chemin.join(" › ") || "documents"] ||= []).push({ ...document, i })
    );
    const groupesHtml = Object.entries(groupes)
      .map(
        ([groupe, elements]) =>
          `<div class="lectureGroupe${elements[0]?.rec ? " lectureRecente" : ""}">${esc(groupe)}</div>` +
          elements.map(fichierDuChoixHtml).join("")
      )
      .join("");
    // trois cas : pas de dossier, dossier sans document, liste des documents (avec recherche au-delà de 6)
    let listeHtml;
    if (!Store.dir)
      listeHtml = `<p class="small">Le dossier « ${DOSSIER_NOM} » n'est pas connecté : ouvrez un fichier depuis l'ordinateur (il ne sera pas mémorisé).</p>`;
    else if (!liste.length)
      listeHtml =
        `<p class="small">Aucun document Word, LibreOffice, ` +
        `PDF ou texte dans le dossier « documents » de « Glacis ». Déposez-y vos fichiers (sous-dossiers acceptés), ` +
        `ou ouvrez-en un depuis l'ordinateur.</p>`;
    else {
      const rechercheHtml =
        liste.length > 6
          ? `<input type="search" id="lectureChercher" class="lectureRecherche" placeholder="🔍 Chercher un document (nom ou dossier)…" autocomplete="off">`
          : "";
      listeHtml = `${rechercheHtml}<div class="lcListe">${groupesHtml}<p class="small lcRien hidden">Aucun document ne correspond.</p></div>`;
    }
    return `<h3>Lecture en couleur : choisir un document</h3>
      ${listeHtml}
      <input type="file" id="lectureChoisirFichier" class="hidden" accept=".docx,.odt,.pdf,.txt,.md">
      <div class="boutonsDialogue"><button class="btn" id="lectureDepuisOrdinateur">Depuis l'ordinateur…</button><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button></div>`;
  },
  /** Branche la fenêtre de choix du document. */
  brancherChoix(dialogue, fermer, liste) {
    dialogue.classList.add("dlgLarge");
    dialogue
      .querySelectorAll("[data-i]")
      .forEach(bouton => (bouton.onclick = () => fermer({ doc: liste[+bouton.dataset.i] })));
    const recherche = $("#lectureChercher", dialogue);
    if (recherche) {
      setTimeout(() => recherche.focus(), 50);
      recherche.oninput = () => this.filtrerChoix(dialogue, recherche);
      recherche.onkeydown = evenement => {
        if (evenement.key === "Enter") {
          const premierVisible = dialogue.querySelector(".lectureFichier:not(.hidden)");
          if (premierVisible) premierVisible.click();
        }
      };
    }
    $("[data-annuler]", dialogue).onclick = () => fermer(null);
    $("#lectureDepuisOrdinateur", dialogue).onclick = () => $("#lectureChoisirFichier", dialogue).click();
    $("#lectureChoisirFichier", dialogue).onchange = evenement => {
      const fichier = evenement.target.files[0];
      if (fichier) fermer({ fichier });
    };
  },
  /* la recherche : chaque mot cherché doit se trouver dans le nom ou le dossier ; les récents se cachent pendant ce temps */
  filtrerChoix(dialogue, recherche) {
    const mots = texteDeRecherche(recherche.value).split(/\s+/).filter(Boolean);
    let n = 0;
    dialogue.querySelectorAll(".lectureFichier").forEach(ligneDoc => {
      const visible =
        (!mots.length || !ligneDoc.classList.contains("lectureRecente")) &&
        mots.every(mot => ligneDoc.dataset.lectureRecherche.includes(mot));
      ligneDoc.classList.toggle("hidden", !visible);
      if (visible) n++;
    });
    dialogue.querySelectorAll(".lectureGroupe").forEach(groupe => {
      let x = groupe.nextElementSibling,
        vis = false;
      while (x && x.classList.contains("lectureFichier")) {
        if (!x.classList.contains("hidden")) vis = true;
        x = x.nextElementSibling;
      }
      groupe.classList.toggle("hidden", !vis);
    });
    $(".lcRien", dialogue).classList.toggle("hidden", n > 0);
  },
  /** Ouvre un document du dossier et le garde parmi les récents. */
  ouvrirDoc(chemin, nom) {
    this.cache = { cle: null, paras: null };
    this.regler(x => {
      const k = [...(chemin || []), nom].join("/");
      x.recents = [
        { chemin, nom },
        ...(x.recents || []).filter(recent => [...(recent.chemin || []), recent.nom].join("/") !== k),
      ].slice(0, 8);
    });
    this.ouvrirSource({ type: "doc", chemin, nom });
  },
  /** Ouvre la source choisie (texte tapé, fichier ou document). */
  ouvrirSource(src) {
    this.docCle = undefined;
    this.pageAct = 0; // nouveau document : sa page retenue sera reprise
    if (Fluence.actif) {
      Fluence.retablir({ actif: false });
      clearInterval(Fluence.minut);
    }
    this.suivi = false;
    this.curseur = -1;
    Tableau.regler(etat => {
      etat.type = "lecture";
      etat.lecture.source = src;
    });
    if (vue === "tab") Tableau.rendre();
    else afficherVue("tab");
    const fond = $("#tbFond");
    if (fond) fond.scrollTop = 0;
  },
  /** Demande un texte à lire et l'affiche. */
  async saisir() {
    const reglages = this.p();
    const texte = await Dialogue.saisir({
      titre: "Texte à lire",
      multi: true,
      valeur: reglages.texte || "",
      ok: "Afficher",
      placeholder: "Ex. : Léo a vu la lune. Elle brille dans le ciel.",
      aide: "Tapez ou collez le texte. Il est gardé : « ✎ Texte… » le rouvre pour le modifier. Ctrl + Entrée pour valider.",
    });
    if (texte == null) return;
    this.regler(x => (x.texte = texte));
    this.ouvrirSource({ type: "texte" });
  },
  /* ----- suivi mot à mot ----- */
  basculerSuivi() {
    this.suivi = !this.suivi;
    if (this.suivi) this.aller(Math.max(0, this.curseur));
    else $("#tbFond .lectureMot.on")?.classList.remove("on");
    Tableau.outils();
  },
  /** Va au mot numéro i (en faisant défiler la page si demandé). */
  aller(i, defiler = true) {
    {
      /* page par page : aller à un mot d'une autre page affiche cette page */
      const mots = document.querySelectorAll("#tbFond .lectureMot");
      if (mots.length && this.parPage()) {
        const j = Math.max(0, Math.min(mots.length - 1, i)),
          k = this.secs().indexOf(mots[j].closest(".lectureSection"));
        if (k >= 0 && k !== this.pageAct) this.montrerPage(k);
      }
    }
    this.allerMot(i, defiler);
  },
  /* surligner le mot i (sans changer de page) */
  allerMot(i, defiler = true) {
    const mots = document.querySelectorAll("#tbFond .lectureMot");
    if (!mots.length) return;
    i = Math.max(0, Math.min(mots.length - 1, i));
    this.curseur = i;
    document.querySelectorAll("#tbFond .lectureMot.on").forEach(mot => mot.classList.remove("on"));
    const motEl = mots[i];
    motEl.classList.add("on");
    if (defiler) {
      const fond = $("#tbFond"),
        rectMot = motEl.getBoundingClientRect(),
        rectFond = fond.getBoundingClientRect();
      if (rectMot.bottom > rectFond.bottom - rectFond.height * 0.15 || rectMot.top < rectFond.top + 10)
        fond.scrollBy({ top: rectMot.top - rectFond.top - rectFond.height * 0.35, behavior: "smooth" });
    }
  },
  /** Réagit aux touches du clavier (suivant, précédent, taille). */
  touche(evenement) {
    if (this.enSyllabaire()) return Syllabaire.touche(evenement);
    if (this.touchePages(evenement)) return true; // pages et sommaire
    if (Fluence.actif && Fluence.touche(evenement)) return true; // chronomètre de fluence
    const k = evenement.key;
    if (this.suivi && this.toucheDuSuivi(k)) return true;
    return this.toucheDeDefilement(k) || this.toucheDeTaille(k);
  },
  /** Les touches du surligneur : → ou espace pour avancer, ← pour revenir, Début, Échap pour arrêter. */
  toucheDuSuivi(k) {
    if (k === "ArrowRight" || k === " ") this.aller(this.curseur + 1);
    else if (k === "ArrowLeft") this.aller(this.curseur - 1);
    else if (k === "Home") this.aller(0);
    else if (k === "Escape") this.basculerSuivi();
    else return false;
    return true;
  },
  /** Les flèches haut et bas, Page suivante et Page précédente font défiler le texte. */
  toucheDeDefilement(k) {
    const fond = $("#tbFond");
    if (k === "ArrowDown" || k === "PageDown") {
      fond?.scrollBy({ top: fond.clientHeight * (k === "PageDown" ? 0.85 : 0.25), behavior: "smooth" });
      return true;
    }
    if (k === "ArrowUp" || k === "PageUp") {
      fond?.scrollBy({ top: -fond.clientHeight * (k === "PageUp" ? 0.85 : 0.25), behavior: "smooth" });
      return true;
    }
    return false;
  },
  /** « + » et « - » grossissent ou rapetissent le texte. */
  toucheDeTaille(k) {
    if (k !== "+" && k !== "=" && k !== "-") return false;
    const reglages = this.p();
    const taille = Math.round(Math.max(1.4, Math.min(7, reglages.taille + (k === "-" ? -0.2 : 0.2))) * 10) / 10;
    this.regler(x => (x.taille = taille));
    this.majClasses();
    const champ = $("#lectureTaille");
    if (champ) champ.value = taille;
    return true;
  },
  /* ----- corrections de l'enseignant ----- */
  async corriger(mot) {
    const motNormal = Syllabes.normal(mot),
      cor = this.corrections();
    const auto = Syllabes.versNotation(Syllabes.mot(mot, [], false, {}));
    const actuel = cor[motNormal] ?? auto;
    /** Montre l'analyse en syllabes du mot pour la notation tapée. */
    const apercu = notation => {
      try {
        const analyse = this.analyseNotation(mot, notation);
        return analyse
          ? this.motHtml(mot, analyse, 0)
          : `<span class="small" style="color:#b0413e">Les lettres ne correspondent pas au mot « ${esc(mot)} ».</span>`;
      } catch {
        return "";
      }
    };
    const reponse = await Dialogue.ouvrir(
      `<h3>Découpage de « ${esc(mot)} »</h3>
      <p class="small">Un tiret entre les syllabes écrites, les lettres muettes entre parenthèses. ` +
        `Exemples : <b>to-ma-te</b>, <b>tem(ps)</b>, <b>man-ge(nt)</b>. ` +
        `Le mot sera découpé ainsi dans tous les textes.</p>
      <input type="text" id="lecturePageActuelle" value="${esc(actuel)}" autocomplete="off" spellcheck="false">
      <div class="lectureApercu ${this.classes()}" id="lectureApercuZone">${apercu(actuel)}</div>
      <div class="boutonsDialogue">${cor[motNormal] != null ? `<button class="btn" id="lcAuto">Revenir à l'automatique (${esc(auto)})</button>` : ""}<span style="flex:1">` +
        `</span><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
      (dialogue, fermer) => {
        const i = $("#lecturePageActuelle", dialogue);
        setTimeout(() => {
          i.focus();
          i.select();
        }, 30);
        i.oninput = () => ($("#lectureApercuZone", dialogue).innerHTML = apercu(i.value));
        i.onkeydown = evenement => {
          if (evenement.key === "Enter") {
            evenement.preventDefault();
            fermer({ valeur: i.value });
          }
        };
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-ok]", dialogue).onclick = () => fermer({ valeur: i.value });
        $("#lcAuto", dialogue)?.addEventListener("click", () => fermer({ auto: true }));
      }
    );
    if (!reponse) return;
    const corrections = { ...(Prefs.lire().syllabes || {}) };
    if (reponse.auto) delete corrections[motNormal];
    else {
      const saisie = reponse.valeur.trim().toLowerCase();
      if (!this.analyseNotation(mot, saisie))
        return toast("Les lettres ne correspondent pas au mot : découpage non enregistré.", "warn");
      if (saisie === auto) delete corrections[motNormal];
      else corrections[motNormal] = saisie;
    }
    Prefs.ecrire({ syllabes: corrections });
    this.rafraichir();
    toast(reponse.auto ? `« ${esc(mot)} » : découpage automatique.` : `« ${esc(mot)} » sera découpé ainsi partout.`);
  },
  analyseNotation(mot, notation) {
    if (Syllabes.normal(notation.replace(/[-/·()\s]/g, "")) !== Syllabes.normal(mot)) return null;
    return Syllabes.mot(mot, [], this.p().mode === "orales", { [Syllabes.normal(mot)]: notation.replace(/\s/g, "") });
  },
  /** Ouvre la liste des corrections de syllabes déjà notées. */
  async listeCorrections() {
    const cor = this.corrections(),
      lignesCor = Object.entries(cor).sort((premier, second) => premier[0].localeCompare(second[0], "fr"));
    const correctionsHtml = lignesCor.length
      ? `<div class="lcCor">${lignesCor.map(ligneDeCorrectionHtml).join("")}</div>`
      : `<p>Aucune correction pour l'instant.</p>`;
    await Dialogue.ouvrir(
      `<h3>Mots corrigés</h3>
      <p class="small">Double-cliquez sur un mot du texte pour corriger son découpage. Ces corrections servent dans tous les textes.</p>
      ${correctionsHtml}
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue.querySelectorAll("[data-del]").forEach(
          bouton =>
            (bouton.onclick = () => {
              const corrections = { ...(Prefs.lire().syllabes || {}) };
              delete corrections[bouton.dataset.del];
              Prefs.ecrire({ syllabes: corrections });
              bouton.parentNode.remove();
              this.rafraichir();
            })
        );
      }
    );
  },
  /* ----- navigation dans un long document (une page à la fois, sommaire, page retenue) ----- */
  pageAct: 0,
  som: false,
  docCle: undefined,
  secs() {
    return [...document.querySelectorAll("#tbFond .lectureSection")];
  },
  parPage() {
    return this.p().vue !== "tout" && this.secs().length > 1;
  },
  /** Le nom du document lu, sans son extension (« Texte tapé » pour un texte saisi). */
  nomDoc() {
    const source = this.p().source;
    if (!source) return "";
    if (source.type === "texte") return "Texte tapé";
    return String(source.nom || "").replace(/\.[^.]+$/, "");
  },
  extrait(paragraphe, n = 60) {
    const texte = paragraphe ? paragraphe.textContent.replace(/\s+/g, " ").trim() : "";
    return texte.length > n ? texte.slice(0, n).replace(/\s+\S*$/, "") + "…" : texte;
  },
  /** Retient la position de lecture pour la reprendre plus tard. */
  memoPos(i) {
    const cle = this.cle(this.p().source);
    if (!cle || cle === "texte") return;
    if ((this.p().positions || {})[cle] === i) return;
    this.regler(x => {
      x.positions = { ...(x.positions || {}), [cle]: i };
    });
  },
  /* afficher la page i ; opt.haut : revenir en haut · opt.curseur : en suivi, le surligneur passe au 1er mot */
  montrerPage(i, option = {}) {
    const sections = this.secs();
    if (!sections.length) return;
    i = Math.max(0, Math.min(sections.length - 1, i));
    this.pageAct = i;
    const parPageListe = this.parPage(),
      fond = $("#tbFond");
    $("#tbFond .lcPage")?.classList.toggle("parPage", parPageListe);
    sections.forEach((section, indice) => section.classList.toggle("elementCourant", indice === i));
    if (option.haut !== false) {
      if (parPageListe) fond.scrollTop = 0;
      else fond.scrollTo({ top: Math.max(0, sections[i].offsetTop - 12), behavior: option.doux ? "smooth" : "auto" });
    }
    if (option.curseur && this.suivi) {
      const w = sections[i].querySelector(".lectureMot");
      if (w) this.allerMot(+w.dataset.w, false);
    }
    if (option.memo !== false) this.memoPos(i);
    this.majNav();
  },
  /* la barre de navigation, en bas du tableau */
  majNav() {
    const zone = $("#tbZone");
    if (!zone) return;
    let n = zone.querySelector(".lcNav");
    const sections = this.secs();
    if (!sections.length) {
      n?.remove();
      return;
    }
    if (!n) {
      n = el("div", { class: "lcNav" });
      zone.append(n);
    }
    const i = this.pageAct,
      vue = this.p().vue === "tout" ? "tout" : "page";
    n.innerHTML = `<button class="btn${this.som ? " on" : ""}" id="lectureSommaire" title="Sommaire : pages, titres, paragraphes (S)">${svg("liste")} Sommaire</button>
      <button class="lnDoc" id="lectureChangerDocument" title="Changer de document">${svg("fichier")} ${esc(this.nomDoc())}</button>
      ${this.paginationHtml(sections, i, vue)}`;
    $("#lectureSommaire", n).onclick = () => this.basculerSom();
    $("#lectureChangerDocument", n).onclick = () => this.choisir();
    $("#lnPrev", n)?.addEventListener("click", () => this.montrerPage(this.pageAct - 1, { curseur: true, doux: true }));
    $("#lnNext", n)?.addEventListener("click", () => this.montrerPage(this.pageAct + 1, { curseur: true, doux: true }));
    n.querySelectorAll("[data-lecture-vue]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.regler(x => (x.vue = bouton.dataset.lectureVue));
          this.montrerPage(this.pageAct, { memo: false });
        })
    );
    zone
      .querySelectorAll(".lcSom [data-lecture-sommaire-cle]")
      .forEach(bouton => bouton.classList.toggle("on", +bouton.dataset.lectureSommaireCle === i));
  },
  /** Les boutons de page (précédente, numéro, suivante) et le choix « Une page / Tout », s'il y a plusieurs pages. */
  paginationHtml(sections, i, vue) {
    const nombre = sections.length;
    if (nombre <= 1) return "";
    const precedenteInactiveHtml = i ? "" : " disabled",
      suivanteInactiveHtml = i < nombre - 1 ? "" : " disabled";
    const numeroHtml = `page <b>${esc(sections[i].dataset.lecturePage)}</b> / ${esc(sections[nombre - 1].dataset.lecturePage)}`;
    return (
      `<span class="lecturePagination">` +
      `<button class="btn" id="lnPrev" title="Page précédente (flèche gauche)"${precedenteInactiveHtml}>${svg("precedent")}</button>` +
      `<span class="lecturePageNumero">${numeroHtml}</span>` +
      `<button class="btn" id="lnNext" title="Page suivante (flèche droite)"${suivanteInactiveHtml}>${svg("suivant")}</button></span>
        <span class="boutonsSegmentes">` +
      `<button class="btn${vue === "page" ? " on" : ""}" data-lecture-vue="page" title="Afficher une seule page à la fois">Une page</button>` +
      `<button class="btn${vue === "tout" ? " on" : ""}" data-lecture-vue="tout" title="Afficher tout le document, à faire défiler">Tout</button></span>`
    );
  },
  /** Affiche ou masque le sommaire des pages. */
  basculerSom() {
    this.som = !this.som;
    this.majSom();
    this.majNav();
  },
  /** Met à jour le sommaire. */
  majSom() {
    const zone = $("#tbZone");
    if (!zone) return;
    zone.querySelector(".lcSom")?.remove();
    const sections = this.secs();
    zone.classList.toggle("somOn", this.som && !!sections.length);
    if (!this.som || !sections.length) return;
    let h = "",
      nombreL = 0;
    sections.forEach((section, indice) => {
      const paragraphes = [...section.querySelectorAll(".lectureParagraphe")].filter(paragraphe =>
          paragraphe.textContent.trim()
        ),
        tis = paragraphes.filter(paragraphe => paragraphe.dataset.lectureTitre != null);
      if (sections.length > 1) {
        const prem = paragraphes.find(paragraphe => paragraphe.dataset.lectureTitre == null) || paragraphes[0];
        h +=
          `<button class="lectureSommairePage${indice === this.pageAct ? " on" : ""}" data-lecture-sommaire-cle="${indice}">` +
          `<b>Page ${esc(section.dataset.lecturePage)}</b>${prem ? `<span>${esc(this.extrait(prem, 70))}</span>` : ""}</button>`;
      }
      /* une seule page sans titre : on liste les débuts de paragraphes */
      let entrees = [];
      if (tis.length) entrees = tis;
      else if (sections.length === 1) entrees = paragraphes;
      entrees.forEach(paragraphe => {
        if (nombreL++ < 300)
          h +=
            `<button class="boutonSommaire${paragraphe.dataset.lectureTitre != null ? " ti" : ""}" data-k="${indice}"` +
            ` data-lecture-paragraphe="${paragraphe.dataset.lectureParagraphe}">${esc(this.extrait(paragraphe, 70))}</button>`;
      });
    });
    const barre = el(
      "div",
      { class: "lcSom" },
      `<div class="lectureSommaireEntete"><b>Sommaire</b><span class="small">${esc(this.nomDoc())}</span>` +
        `<button class="btn mini" id="lectureFermerSommaire" title="Fermer le sommaire">${svg("fermer")}</button></div>` +
        `<div class="lectureSommaireListe">${h || `<p class="small">Pas de titre repéré dans ce document.</p>`}</div>`
    );
    zone.append(barre);
    $("#lectureFermerSommaire", barre).onclick = () => this.basculerSom();
    barre
      .querySelectorAll("[data-lecture-sommaire-cle]")
      .forEach(
        bouton => (bouton.onclick = () => this.montrerPage(+bouton.dataset.lectureSommaireCle, { curseur: true }))
      );
    barre
      .querySelectorAll("[data-lecture-paragraphe]")
      .forEach(bouton => (bouton.onclick = () => this.allerPara(+bouton.dataset.k, bouton.dataset.lectureParagraphe)));
    barre.querySelector(".lectureSommairePage.on")?.scrollIntoView({ block: "nearest" });
  },
  /** Va au paragraphe k de la page donnée. */
  allerPara(k, numeroParagraphe) {
    this.montrerPage(k, { haut: false });
    const fond = $("#tbFond"),
      paragraphe = fond?.querySelector(`.lectureParagraphe[data-lecture-paragraphe="${numeroParagraphe}"]`);
    if (!paragraphe) return;
    fond.scrollTo({ top: Math.max(0, paragraphe.offsetTop - fond.clientHeight * 0.12), behavior: "smooth" });
    paragraphe.classList.remove("lsFlash");
    void paragraphe.offsetWidth;
    paragraphe.classList.add("lsFlash");
    if (this.suivi) {
      const w = paragraphe.querySelector(".lectureMot");
      if (w) this.allerMot(+w.dataset.w, false);
    }
  },
  /* en mode « Tout », la page affichée suit le défilement */
  suivreDefil(fond) {
    if (fond._lecDefil) return;
    fond._lecDefil = true;
    fond.addEventListener(
      "scroll",
      () => {
        if (this.parPage() || this._rafD) return;
        this._rafD = requestAnimationFrame(() => {
          this._rafD = 0;
          const sections = this.secs();
          if (!sections.length) return;
          const y = fond.scrollTop + fond.clientHeight * 0.3;
          let i = 0;
          sections.forEach((section, indice) => {
            if (section.offsetTop <= y) i = indice;
          });
          if (i !== this.pageAct) {
            this.pageAct = i;
            this.majNav();
            clearTimeout(this._memoD);
            this._memoD = setTimeout(() => this.memoPos(this.pageAct), 800);
          }
        });
      },
      { passive: true }
    );
  },
  /** Branche le défilement et les pages du texte. */
  brancherPages(fond) {
    const zone = $("#tbZone"),
      page = $(".lcPage", fond);
    if (!page || page.classList.contains("vide") || !page.querySelector(".lectureSection")) {
      zone?.querySelector(".lcNav")?.remove();
      zone?.querySelector(".lcSom")?.remove();
      zone?.classList.remove("somOn");
      return;
    }
    const cle = this.cle(this.p().source),
      sections = this.secs();
    let i = this.pageAct,
      retour = false;
    if (cle !== this.docCle) {
      this.docCle = cle;
      i = (this.p().positions || {})[cle] ?? 0;
      retour = i > 0 && i < sections.length;
      if (!retour) i = 0;
    }
    this.suivreDefil(fond);
    this.montrerPage(i, { memo: false, haut: retour || this.parPage() ? true : false });
    if (retour)
      toast(
        `Reprise à la page ${sections[i].dataset.lecturePage}, là où vous vous étiez arrêté. (☰ Sommaire pour aller ailleurs)`
      );
    this.majSom();
  },
  /** Réagit aux touches de changement de page. */
  touchePages(evenement) {
    const k = evenement.key,
      sections = this.secs();
    if (sections.length && (k === "s" || k === "S")) {
      this.basculerSom();
      return true;
    }
    if (sections.length <= 1 || this.suivi || Fluence.actif) return false;
    if (k === "ArrowRight") {
      this.montrerPage(this.pageAct + 1, { doux: true });
      return true;
    }
    if (k === "ArrowLeft") {
      this.montrerPage(this.pageAct - 1, { doux: true });
      return true;
    }
    return this.parPage() && this.toucheEnBasOuEnHaut(k, sections);
  },
  /** Vue « une page » : en bas de la page, ↓ ou Page suivante passe à la page suivante ; en haut, ↑ ou Page précédente revient. */
  toucheEnBasOuEnHaut(k, sections) {
    const descendre = k === "PageDown" || k === "ArrowDown",
      monter = k === "PageUp" || k === "ArrowUp";
    if (!descendre && !monter) return false;
    const fond = $("#tbFond"),
      bas = fond.scrollTop + fond.clientHeight >= fond.scrollHeight - 4,
      haut = fond.scrollTop <= 2;
    if (descendre && bas && this.pageAct < sections.length - 1) {
      this.montrerPage(this.pageAct + 1);
      return true;
    }
    if (monter && haut && this.pageAct > 0) {
      this.montrerPage(this.pageAct - 1, { haut: false });
      fond.scrollTop = fond.scrollHeight;
      return true;
    }
    return false;
  },
};
/* ----- raccords avec le tableau ----- */
Tableau.declarerType("lecture", {
  prefs: reglages => ({ ...LEC_DEFAUT, ...(reglages.tableau?.lecture || {}) }),
  fond: fond => Lecture.rendreFond(fond),
  options: conteneur => Lecture.options(conteneur),
  actions: () => Lecture.actions(),
  touche: evenement => Lecture.touche(evenement),
});

/* « Lire en couleur » depuis les documents (panneau, visionneuse, fenêtre d'un document) : inscription */
Docs.declarerTableaux({ lecture: Lecture, extLecture: EXT_LECT });

export { EXT_LECT, Lecture };
