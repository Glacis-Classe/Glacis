/* Atelier, fiches : la banque, les fiches enregistrées (« Mes fiches »), le brouillon et l'impression.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, messages, icones, stockage,
     dialogues), eleves/eleves-et-appel.js (niveauxClasse) et banque.js (les thèmes).
   Données : déclare, lit et écrit la donnée « atelier » (atelier/fiches.json du dossier de la classe, par Store) ; écrit
     le brouillon de la fiche en cours dans IndexedDB (clé « atelier:brouillon », par IDB).
   Accroches : déclare la donnée « atelier » ; ajoute ses membres à Atelier (declarerPartie) ; pose Atelier.BANQUE à la fin du fichier, à partir des thèmes
     de AtelierBanque ; écoute « afterprint » le temps d'une impression. */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { declarerDonnee, DossierRetenu, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { TexteRiche } from "./texte-riche.js";
import { AtelierBanque } from "./banque.js";
import { Atelier } from "./atelier.js";

declarerDonnee("atelier", "atelier/fiches.json", { fiches: [] }, { gros: true });

Atelier.declarerPartie({
  /* ---------- banque de fiches (atelier/banque*.js) : un thème = une fiche A5 et une fiche A4 ---------- */
  NIV: AtelierBanque.NIVEAUX,
  PARTIES: AtelierBanque.PARTIES,
  DEPART: "ma-cp-nombres-20",
  auCranSuperieur: valeur => Math.ceil(valeur / 4 - 1e-6) * 4,

  c2d: document.createElement("canvas").getContext("2d"),

  /* hauteur (mm) d'un texte posé sur la fiche, comme .atTxt le dessine : retour à la ligne aux espaces, interligne 1,25 */
  hauteurTexte(texte, corps, w, gras = false, numero = 0, interligne = 1.25) {
    const pixels = (corps * 96) / 72,
      largeurPx = w * Atelier.PX * 0.97;
    Atelier.c2d.font = `${gras ? "700 " : ""}${pixels}px "Glacis Lecture", sans-serif`;
    const esp = Atelier.c2d.measureText(" ").width;
    let n = 0;
    String(texte)
      .split("\n")
      .forEach((par, i) => {
        let x = i === 0 && numero ? pixels * 1.75 : 0,
          nombreLignes = 1,
          vide = !x;
        for (const mot of par.split(" ")) {
          const largeurMot = Atelier.c2d.measureText(mot).width;
          if (!vide && x + esp + largeurMot > largeurPx) {
            nombreLignes++;
            x = largeurMot;
          } else {
            x += (vide ? 0 : esp) + largeurMot;
          }
          vide = false;
        }
        n += nombreLignes;
      });
    return (n * corps * (+interligne || 1.25) * 25.4) / 72;
  },

  /* une page de fiche à partir des blocs d'un thème : en-tête (prénom, date, titre), consignes numérotées et leur icône,
     objets placés sous la consigne ; un texte sans hauteur est mesuré ; tout tombe sur la grille (multiples de 4 mm) */
  /* typographie française des fiches de la banque : espace insécable devant ? ! : ; » et après « (pas de « ? » seul en début de ligne) */
  insec: texte =>
    typeof texte === "string" ? texte.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : texte,

  /** Compose une page de fiche à partir de ses blocs (titre, consignes, objets). */
  composer(fmt, titre, blocs, k = 0, numero = { n: 0 }) {
    const socle = Atelier.socle(fmt),
      els = [],
      estA4 = fmt === "a4",
      /** Crée un élément de la page. */
      element = (type, x, y, w, h, plus = {}) => {
        const e = {
          id: "e" + Atelier.compteur++,
          type,
          x,
          y,
          w,
          h,
          ...structuredClone(Atelier.TYPES[type].base),
          ...plus,
        };
        els.push(e);
        return e;
      };
    let y = socle.y;
    if (!k) {
      element("texte", socle.x, y, socle.W, 8, {
        texte: "Prénom : " + ".".repeat(estA4 ? 40 : 26) + "      Date : " + ".".repeat(estA4 ? 30 : 20),
        taille: 11,
        couleur: Atelier.GRIS,
      });
      y += 8;
    }
    const corps = estA4 ? 20 : 17,
      titrePage = k ? titre + " (suite)" : titre,
      hauteurTitre = Atelier.auCranSuperieur(Atelier.hauteurTexte(titrePage, corps, socle.W, true));
    element("texte", socle.x, y, socle.W, hauteurTitre, {
      texte: titrePage,
      taille: corps,
      gras: true,
      couleur: Atelier.COUL[1],
    });
    y += hauteurTitre + 4;
    for (const bloc of blocs) {
      if (bloc.consigne) y = Atelier.poserLaConsigne(bloc, socle, y, element, numero);
      y += Atelier.poserLesObjets(bloc.objets || [], socle, y, element) + (bloc.gap ?? 8);
    }
    Atelier.suivre(els);
    return { elements: els };
  },
  /** Pose la consigne numérotée d'un bloc et son icône ; rend la hauteur où poser la suite. */
  poserLaConsigne(bloc, socle, y, element, numero) {
    const consigne = Atelier.insec(bloc.consigne),
      hauteurConsigne = Atelier.hauteurTexte(consigne, 13, socle.W - 8, true, 1),
      elementConsigne = element("consigne", socle.x + 8, y, socle.W - 8, Atelier.auCranSuperieur(hauteurConsigne), {
        texte: consigne,
        numero: ++numero.n,
      });
    element("icone", socle.x, y, 6, 6, { i: bloc.i || "ecris", attache: elementConsigne.id });
    return y + Atelier.auCranSuperieur(hauteurConsigne + 2);
  },
  /** Pose les objets d'un bloc (un texte sans hauteur prend celle de ses lignes) ; rend la hauteur du bloc, au cran
   *  supérieur. */
  poserLesObjets(objets, socle, y, element) {
    let h = 0;
    for (const [type, dx, dy, w, hauteurObjet, plus] of objets) {
      const proprietes = type === "texte" ? { ...plus, texte: Atelier.insec(plus.texte) } : plus;
      const e = element(type, socle.x + dx, y + dy, w, hauteurObjet, proprietes);
      Atelier.taille(e);
      if (Atelier.estTexte(e) && !hauteurObjet)
        e.h = Atelier.auCranSuperieur(Atelier.hauteurTexte(e.texte, e.taille, w, e.gras, e.numero, e.interligne));
      h = Math.max(h, dy + e.h + (e.type === "figure" && e.cotes ? 6 : 0));
    }
    return Atelier.auCranSuperieur(h);
  },

  /* un thème donne ses pages (le résultat de sa fonction : des blocs, une liste de pages, ou {blocs, note}) */
  sortie: (theme, fmt) => {
    const sortie = theme.fabriquer({ a4: fmt === "a4", fmt, W: Atelier.socle(fmt).W });
    return Array.isArray(sortie) ? { blocs: sortie } : sortie;
  },

  /** Fabrique les pages d'un modèle de la banque. */
  pagesTheme(theme, fmt) {
    const { blocs: blocs } = Atelier.sortie(theme, fmt),
      pages = Array.isArray(blocs[0]) ? blocs : [blocs],
      numero = { n: 0 };
    return pages.map((blocsPage, indice) => Atelier.composer(fmt, theme.titre, blocsPage, indice, numero));
  },

  /* le rangement d'une fiche (banque ou Mes fiches) en clair : « CP · Maths · Nombres » */
  libelle: (niveau, dom, sous) =>
    [niveau, dom ? AtelierBanque.court(dom) : "", dom && sous ? Atelier.PARTIES[dom]?.[sous] : ""]
      .filter(Boolean)
      .join(" · "),

  nivDepart: () => {
    const niveaux = niveauxClasse();
    return Atelier.NIV.includes(niveaux[0]) ? niveaux[0] : "CP";
  },

  /* essais : chaque page dessinée hors de l'écran, à sa vraie taille ; signale ce qui sort de la zone utile ou se chevauche
     (ce qui est posé DANS un quadrillage ou un cadre rectangulaire est voulu : un modèle à reproduire, une case, un tableau) */
  controler(pages, fmt) {
    const zone = document.createElement("div"),
      socle = Atelier.socle(fmt),
      problemes = [];
    zone.style.cssText = "position:fixed;left:-4000px;top:0;visibility:hidden";
    document.body.append(zone);
    pages.forEach((page, indice) => {
      zone.innerHTML = Atelier.pageNue(page, fmt);
      const pageVue = zone.firstElementChild,
        rectPage = pageVue.getBoundingClientRect(),
        pixelsParMm = rectPage.width / Atelier.FORMATS[fmt].w;
      const boites = [...pageVue.querySelectorAll(".atelierElement")].map(elementVu => {
        const e = page.elements.find(element => element.id === elementVu.dataset.id),
          rect = elementVu.getBoundingClientRect(),
          avecCotes = e.type === "figure" && e.cotes;
        return {
          e,
          x: (rect.left - rectPage.left) / pixelsParMm,
          y: (rect.top - rectPage.top) / pixelsParMm,
          w: rect.width / pixelsParMm + (avecCotes && e.forme !== "segment" && e.forme !== "cercle" ? 12 : 0),
          h: rect.height / pixelsParMm + (avecCotes ? 6 : 0),
        };
      });
      const nom = boite =>
        boite.e.type + (Atelier.estTexte(boite.e) ? ` « ${String(boite.e.texte).slice(0, 24)} »` : "");
      for (const boite of boites)
        if (
          boite.x < socle.x - 0.3 ||
          boite.y < socle.y - 0.3 ||
          boite.x + boite.w > socle.x + socle.W + 0.3 ||
          boite.y + boite.h > socle.y + socle.H + 0.3
        )
          problemes.push(`page ${indice + 1} : ${nom(boite)} sort de la zone utile`);
      /** Dit si une boîte est dans une autre. */
      const dans = (boiteA, boiteB) =>
        (boiteB.e.type === "quadrillage" || (boiteB.e.type === "figure" && boiteB.e.forme === "carre")) &&
        boiteA !== boiteB &&
        boiteA.x >= boiteB.x - 0.3 &&
        boiteA.y >= boiteB.y - 0.3 &&
        boiteA.x + boiteA.w <= boiteB.x + boiteB.w + 0.3 &&
        boiteA.y + boiteA.h <= boiteB.y + boiteB.h + 0.3;
      for (let i = 0; i < boites.length; i++)
        for (let j = i + 1; j < boites.length; j++) {
          const boiteA = boites[i],
            boiteB = boites[j];
          if (
            boiteA.x + boiteA.w <= boiteB.x + 0.2 ||
            boiteB.x + boiteB.w <= boiteA.x + 0.2 ||
            boiteA.y + boiteA.h <= boiteB.y + 0.2 ||
            boiteB.y + boiteB.h <= boiteA.y + 0.2 ||
            dans(boiteA, boiteB) ||
            dans(boiteB, boiteA)
          )
            continue;
          problemes.push(`page ${indice + 1} : ${nom(boiteA)} et ${nom(boiteB)} se chevauchent`);
        }
    });
    zone.remove();
    return problemes;
  },

  /* ---------- mes fiches (dossier de la classe) ; la banque ne change jamais : on en ouvre une copie ---------- */
  /* l'empreinte de la fiche (ses champs dans un ordre fixe : ranger puis déranger une fiche ne la rend pas « modifiée ») */
  signature: () =>
    JSON.stringify(
      Object.fromEntries(Object.entries(Atelier.doc).sort(([cleA], [cleB]) => (cleA < cleB ? -1 : 1))),
      (k, valeur) => {
        if (k === "src") return String(valeur).length;
        return k === "id" && typeof valeur === "string" && valeur[0] === "e" ? undefined : valeur;
      }
    ),
  sale: () => Atelier.signature() !== Atelier.enr,

  /** Retient l'état de la fiche tel qu'il vient d'être enregistré. */
  garder() {
    Atelier.noterHisto();
    clearTimeout(Atelier.tGarde);
    Atelier.tGarde = setTimeout(
      () =>
        DossierRetenu.set(Atelier.BROUILLON, {
          doc: Atelier.doc,
          pageCourante: Atelier.cur,
          signatureEnregistree: Atelier.enr,
        }),
      400
    );
  },

  /** Met à jour l'indication « modifiée » ou « enregistrée ». */
  majEtat() {
    const i = Atelier.dansAtelier("#atelierNomFiche");
    if (document.activeElement !== i) i.value = Atelier.doc.nom || "";
    const e = Atelier.dansAtelier("#atEtat"),
      modifiee = Atelier.sale();
    const etatEnregistre = modifiee ? "modifiée, à enregistrer" : "enregistrée";
    e.textContent = Atelier.doc.id ? etatEnregistre : "pas encore enregistrée";
    e.classList.toggle("atelierEtatModifie", !!Atelier.doc.id && modifiee);
  },

  ecrireFiches(liste) {
    Store.set("atelier", { ...Store.get("atelier"), fiches: liste });
  },

  /** Enregistre la fiche dans « Mes fiches ». */
  enregistrer() {
    Atelier.validerTexte();
    Atelier.validerLigne();
    Atelier.doc.nom = (Atelier.dansAtelier("#atelierNomFiche").value || "").trim() || "Fiche sans nom";
    Atelier.doc.id ||= "f" + Date.now().toString(36);
    const liste = structuredClone(Atelier.fiches()),
      fiche = { ...structuredClone(Atelier.doc), modifiee: new Date().toISOString() },
      i = liste.findIndex(fiche => fiche.id === Atelier.doc.id);
    if (i >= 0) liste[i] = fiche;
    else liste.unshift(fiche);
    Atelier.ecrireFiches(liste);
    Atelier.enr = Atelier.signature();
    Atelier.dessiner();
    toast("« " + esc(Atelier.doc.nom) + " » est dans Mes fiches.");
  },

  /* ---------- contrôle des fiches relues (sécurité) ----------
     Une fiche vient du fichier atelier/fiches.json du dossier de la classe ou du brouillon : un fichier modifié à la main
     ou venu d'ailleurs ne doit rien glisser dans la page. Les textes sont déjà échappés quand on les écrit dans le HTML ;
     ici, on contrôle ce qui y va tel quel : identifiants, nombres (positions, tailles, réglages), couleurs et images. */

  /** Réglages en nombre que tous les types peuvent porter, en plus des nombres de leur valeur de départ. */
  NOMBRES_COMMUNS: ["x", "y", "w", "h", "taille", "interligne", "numero"],
  /** Seules les images collées dans la fiche (copiées dedans, en PNG ou JPEG) : aucune adresse vers un autre site. */
  IMAGE_PERMISE: /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/,
  /** Un nombre écrit en texte (« 0,5 ») est gardé : chiffres, signe, point, virgule et espaces ne peuvent rien glisser. */
  NOMBRE_EN_TEXTE: /^[-+]?[0-9.,\s]*$/,

  /** La valeur d'un champ d'un élément neuf de ce type (largeur, hauteur ou réglage de base), sinon rien. */
  valeurDeDepart(type, cle) {
    if (cle in type.base) return type.base[cle];
    if (cle === "w") return type.w;
    return cle === "h" ? type.h : undefined;
  },
  /** Un nombre gardé tel quel : un vrai nombre fini, ou un nombre écrit en texte. */
  nombreAccepte: valeur =>
    (typeof valeur === "number" && Number.isFinite(valeur)) ||
    (typeof valeur === "string" && Atelier.NOMBRE_EN_TEXTE.test(valeur)),
  /** Les champs numériques d'un élément (largeur, taille…) : une valeur qui n'est pas un nombre reprend sa valeur de
   *  départ. */
  garderLesNombres(element, type) {
    for (const [cle, valeur] of Object.entries(element)) {
      const depart = Atelier.valeurDeDepart(type, cle);
      const estNombre = typeof depart === "number" || (depart === undefined && Atelier.NOMBRES_COMMUNS.includes(cle));
      if (estNombre && !Atelier.nombreAccepte(valeur)) element[cle] = depart ?? 0;
    }
  },
  /** Un élément de fiche contrôlé, ou null si son type est inconnu (il est alors retiré). */
  elementPropre(brut) {
    const type = brut && typeof brut === "object" ? Atelier.TYPES[brut.type] : null;
    if (!type) return null;
    const element = { ...brut };
    Atelier.garderLesNombres(element, type);
    if ("couleur" in element && !TexteRiche.couleur(element.couleur))
      element.couleur = type.base.couleur ?? Atelier.COUL[0];
    if (brut.type === "image" && !Atelier.IMAGE_PERMISE.test(String(element.src ?? ""))) element.src = "";
    if (!/^e[0-9]+$/.test(String(element.id))) element.id = null;
    return element;
  },

  /** Une fiche contrôlée : format connu, pages en liste, éléments contrôlés, identifiant sûr pour chaque élément. */
  fichePropre(brute) {
    const fiche = brute && typeof brute === "object" ? { ...brute } : {};
    if (!Atelier.FORMATS[fiche.format]) fiche.format = "a5";
    const pages = Array.isArray(fiche.pages) && fiche.pages.length ? fiche.pages : [{ elements: [] }];
    fiche.pages = pages.map(page => ({
      ...(page && typeof page === "object" ? page : {}),
      elements: (Array.isArray(page?.elements) ? page.elements : []).map(Atelier.elementPropre).filter(Boolean),
    }));
    const elements = fiche.pages.flatMap(page => page.elements);
    let suivant = 1 + Math.max(0, ...elements.map(element => +String(element.id).slice(1) || 0));
    for (const element of elements) if (!element.id) element.id = "e" + suivant++;
    return fiche;
  },

  /* dernière liste lue dans la donnée « atelier » et sa copie contrôlée */
  fichesLues: null,
  fichesControlees: [],

  /** Les fiches enregistrées, contrôlées une fois par lecture du fichier (voir Atelier.fiches). */
  fichesPropres(brutes) {
    if (brutes !== Atelier.fichesLues) {
      Atelier.fichesLues = brutes;
      Atelier.fichesControlees = (Array.isArray(brutes) ? brutes : []).map(Atelier.fichePropre);
    }
    return Atelier.fichesControlees;
  },

  /** Charge une fiche (ou une copie) dans l'Atelier. */
  charger(fiche, copie = false) {
    Atelier.doc = Atelier.fichePropre(structuredClone(fiche));
    delete Atelier.doc.modifiee;
    if (copie) Atelier.doc.id = null;
    Atelier.doc.grille ??= true;
    Atelier.cur = 0;
    Atelier.elementChoisi = null;
    Atelier.zoom = 0;
    Atelier.compteur =
      1 +
      Math.max(
        0,
        ...Atelier.doc.pages.flatMap(page => page.elements.map(element => +String(element.id).slice(1) || 0))
      );
    Atelier.enr = Atelier.signature();
    Atelier.oublierHisto();
    Atelier.dessiner();
  },

  /* quitter une fiche modifiée : enregistrer, continuer sans, ou rester */
  async avantDeQuitter() {
    if (!Atelier.sale()) return true;
    const reponse = await Dialogue.ouvrir(
      `<h3>Changements non enregistrés</h3><p>« ${esc(Atelier.doc.nom)} » ${Atelier.doc.id ? "a été modifiée depuis son dernier enregistrement" : "n'est pas encore dans Mes fiches"}.</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn" data-sans>Continuer sans enregistrer</button>` +
        `<button class="btn actionPrincipale" data-enr>Enregistrer d'abord</button></div>`,
      (dialogue, fermer) => {
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-sans]", dialogue).onclick = () => fermer("sans");
        $("[data-enr]", dialogue).onclick = () => fermer("enr");
      }
    );
    if (reponse === "enr") Atelier.enregistrer();
    return !!reponse;
  },

  dateCourte: iso => {
    const date = new Date(iso);
    return isNaN(date) ? "" : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  },

  /* la fenêtre Fiches : deux onglets (Mes fiches, Banque), des filtres, des cartes rangées par groupes ;
     ouverte une fois, seule la liste se redessine (la recherche garde la main) */
  FL: { niv: null, dom: "ma", fmt: null, recherche: "", mNiv: "", mDom: "" },

  /** Met un texte en minuscules sans accents, pour la recherche. */
  norm: texte =>
    String(texte || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, ""),

  /** Des boutons segmentés (un seul allumé) : chaque choix [valeur, libellé] porte data-attr="valeur". */
  seg: (attr, liste, actif) => {
    const boutons = liste.map(
      ([valeur, libelle]) =>
        `<button type="button" class="btn${valeur === actif ? " on" : ""}" data-${attr}="${esc(valeur)}">${esc(libelle)}</button>`
    );
    return `<span class="boutonsSegmentes">${boutons.join("")}</span>`;
  },

  /** Écrit les groupes de cartes avec leur titre. */
  groupes: liste =>
    liste
      .filter(([, cartes]) => cartes.length)
      .map(
        ([titreGroupe, cartes]) =>
          `${titreGroupe ? `<h4 class="atGroupe">${esc(titreGroupe)}</h4>` : ""}<div class="atGrille">${cartes.join("")}</div>`
      )
      .join(""),

  domOrdre: () => Object.keys(AtelierBanque.domaines()),

  /* cartes rangées par domaine puis par partie (dans l'ordre fixe des listes) ; « À classer » d'abord */
  ranger(liste, carte, sansDomaine = "À classer") {
    const groupes = [[sansDomaine, liste.filter(fiche => !fiche.domaine).map(carte)]];
    for (const domaine of Atelier.domOrdre()) {
      const duDomaine = liste.filter(fiche => fiche.domaine === domaine);
      if (!duDomaine.length) continue;
      const parties = Atelier.PARTIES[domaine] || {},
        nomD = AtelierBanque.domaines()[domaine];
      for (const [partie, nomP] of Object.entries(parties))
        groupes.push([nomD + " · " + nomP, duDomaine.filter(fiche => fiche.sous === partie).map(carte)]);
      groupes.push([nomD, duDomaine.filter(fiche => !parties[fiche.sous]).map(carte)]);
    }
    return Atelier.groupes(groupes);
  },

  selNiv: (attr, valeur, i) =>
    `<select ${attr}="${i}" aria-label="Niveau"><option value="">Niveau…</option>${Atelier.NIV.map(niveau => `<option${niveau === valeur ? " selected" : ""}>${niveau}</option>`).join("")}</select>`,

  /** Écrit le menu de choix du domaine. */
  selDom: (attr, valeur, i) =>
    `<select ${attr}="${i}" aria-label="Domaine"><option value="">Domaine…</option>${Atelier.domOrdre()
      .map(
        domaine =>
          `<option value="${domaine}"${domaine === valeur ? " selected" : ""}>${esc(AtelierBanque.domaines()[domaine])}</option>`
      )
      .join("")}</select>`,

  /** Ouvre la fenêtre des fiches (les miennes ou la banque). */
  ouvrirFiches(onglet = "miennes") {
    Atelier.FL.niv ||= Atelier.nivDepart();
    Atelier.FL.fmt ||= Atelier.doc.format;
    const etat = { ong: onglet, fermer: null };
    Dialogue.ouvrir(
      `<div class="atDlgT"><h3>Fiches</h3><span class="boutonsSegmentes">` +
        `<button type="button" class="btn" data-ong="miennes">Mes fiches</button>` +
        `<button type="button" class="btn" data-ong="banque">Banque</button></span>
        <input type="search" class="atCherche" id="atCherche" placeholder="Chercher…" aria-label="Chercher une fiche" value="${esc(Atelier.FL.recherche)}"></div>
      <div class="atFiltres" id="atFiltres"></div><div class="atBanque" id="atListe"></div><p class="atAide" id="atAideF"></p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("atDlg");
        etat.fermer = fermer;
        Atelier.rendreFiches(etat);
        $("#atCherche", dialogue).oninput = evenement => {
          Atelier.FL.recherche = evenement.target.value;
          Atelier.rendreFiches(etat, false);
        };
        $("#atCherche", dialogue).onkeydown = evenement => {
          if (evenement.key !== "Escape") evenement.stopPropagation();
        };
        dialogue.addEventListener("click", evenement => Atelier.cliquerFiches(evenement, dialogue, etat));
        dialogue.addEventListener("change", evenement => Atelier.changerFiches(evenement, etat));
        dialogue.addEventListener("keydown", evenement => {
          if (evenement.target.matches("input") && evenement.key !== "Escape") evenement.stopPropagation();
        });
      }
    );
    return etat.fermer;
  },
  /** Écrit les filtres de la fenêtre des fiches. */
  filtresFiches(onglet) {
    const fiches = Atelier.fiches();
    // onglet « Banque » : filtres de niveau, de domaine (seulement ceux qui ont des modèles) et de format
    if (onglet === "banque") {
      const doms = Atelier.domOrdre().filter(domaine => Atelier.BANQUE.some(modele => modele.domaine === domaine));
      // le domaine choisi n'a plus de modèle : on prend le premier
      if (!doms.includes(Atelier.FL.dom)) Atelier.FL.dom = doms[0];
      return (
        Atelier.seg(
          "n",
          Atelier.NIV.map(niveau => [niveau, niveau]),
          Atelier.FL.niv
        ) +
        Atelier.seg(
          "d",
          doms.map(domaine => [domaine, AtelierBanque.court(domaine)]),
          Atelier.FL.dom
        ) +
        Atelier.seg(
          "bf",
          Object.entries(Atelier.FORMATS).map(([cleFormat, x]) => [cleFormat, x.nom]),
          Atelier.FL.fmt
        )
      );
    }
    // onglet « Mes fiches » : filtres limités aux niveaux et domaines réellement utilisés
    const niveaux = Atelier.NIV.filter(niveau => fiches.some(fiche => fiche.niveau === niveau)),
      doms = Atelier.domOrdre().filter(domaine => fiches.some(fiche => fiche.domaine === domaine));
    // un filtre qui ne correspond plus à aucune fiche (après une suppression) revient sur « Tous »
    if (Atelier.FL.mNiv && !niveaux.includes(Atelier.FL.mNiv)) Atelier.FL.mNiv = "";
    if (Atelier.FL.mDom && Atelier.FL.mDom !== "-" && !doms.includes(Atelier.FL.mDom)) Atelier.FL.mDom = "";
    // les filtres n'apparaissent que s'ils servent : plusieurs fiches de niveaux ou de domaines différents, ou des fiches à classer
    const aClasser = fiches.some(fiche => !fiche.domaine);
    const filtresUtiles = fiches.length > 1 && (niveaux.length > 1 || doms.length > 1 || aClasser);
    return (
      `<button type="button" class="btn" data-neuve="a5">${svg("ajouter")} Fiche vierge A5</button>` +
      `<button type="button" class="btn" data-neuve="a4">${svg("ajouter")} Fiche vierge A4</button>` +
      (filtresUtiles ? Atelier.filtresDeMesFiches(niveaux, doms, aClasser) : "")
    );
  },
  /** Les filtres de « Mes fiches » : par niveau, puis par domaine (et « À classer »). */
  filtresDeMesFiches(niveaux, doms, aClasser) {
    const domaines = [
      ["", "Tous"],
      ...doms.map(domaine => [domaine, AtelierBanque.court(domaine)]),
      ...(aClasser ? [["-", "À classer"]] : []),
    ];
    return (
      Atelier.seg("mn", [["", "Tous"], ...niveaux.map(niveau => [niveau, niveau])], Atelier.FL.mNiv) +
      Atelier.seg("md", domaines, Atelier.FL.mDom)
    );
  },
  /** Écrit la liste des fiches à montrer. */
  listeFiches(onglet) {
    const recherche = Atelier.norm(Atelier.FL.recherche.trim()),
      vide = Atelier.doc.pages.every(page => !page.elements.length);
    if (onglet === "banque") {
      let modeles = Atelier.BANQUE.filter(modele => modele.fmt === Atelier.FL.fmt);
      const tous = recherche
        ? modeles.filter(modele =>
            Atelier.norm(
              modele.titre + " " + (Atelier.PARTIES[modele.domaine]?.[modele.sous] || "") + " " + modele.niveau
            ).includes(recherche)
          )
        : modeles.filter(modele => modele.niveau === Atelier.FL.niv && modele.domaine === Atelier.FL.dom);
      modeles = tous.slice(0, 36);
      /** Écrit la carte d'un modèle de la banque. */
      const carte = modele => {
        const pages = modele.fabriquer(),
          i = Atelier.BANQUE.indexOf(modele);
        return (
          `<div class="atCarte">${Atelier.mini(pages[0], modele.fmt, 170)}<b>${esc(modele.titre)}</b>` +
          `<small>${esc(Atelier.libelle(modele.niveau, modele.domaine, modele.sous))} ` +
          `· ${esc(Atelier.FORMATS[modele.fmt].nom)}${pages.length > 1 ? ` · ${pages.length} pages` : ""}</small>` +
          `${modele.note ? `<small class="atNote" title="${esc(modele.note)}">${esc(modele.note)}</small>` : ""}
          <div class="atActions"><button type="button" class="btn actionPrincipale" data-o="${i}">Ouvrir une ` +
          `copie</button>${vide || Atelier.doc.format !== modele.fmt ? "" : `<button type="button" class="btn" data-ajouter-fiche="${i}">Ajouter à la suite</button>`}</div></div>`
        );
      };
      if (recherche)
        return (
          (modeles.length
            ? Atelier.groupes(
                Atelier.NIV.flatMap(niveau =>
                  Atelier.domOrdre().map(domaine => [
                    niveau + " · " + AtelierBanque.domaines()[domaine],
                    modeles.filter(modele => modele.niveau === niveau && modele.domaine === domaine).map(carte),
                  ])
                )
              )
            : `<p class="atAide">Aucune fiche de la banque ne contient « ${esc(Atelier.FL.recherche.trim())} ».</p>`) +
          (tous.length > modeles.length
            ? `<p class="atAide">${tous.length - modeles.length} autres fiches : précisez la recherche.</p>`
            : "")
        );
      return (
        Atelier.ranger(modeles, carte, "") ||
        '<p class="atAide">Pas encore de fiche pour ce niveau dans ce domaine.</p>'
      );
    }
    const toutes = Atelier.fiches();
    let fiches = toutes.map((fiche, i) => ({ ...fiche, i }));
    if (Atelier.FL.mNiv) fiches = fiches.filter(fiche => fiche.niveau === Atelier.FL.mNiv);
    if (Atelier.FL.mDom)
      fiches = fiches.filter(fiche => (Atelier.FL.mDom === "-" ? !fiche.domaine : fiche.domaine === Atelier.FL.mDom));
    if (recherche) fiches = fiches.filter(fiche => Atelier.norm(fiche.nom).includes(recherche));
    if (!toutes.length)
      return (
        `<div class="atVide"><b>Aucune fiche enregistrée pour l'instant.</b>` +
        `<br>« Enregistrer », dans la barre de l'Atelier, range la fiche affichée ici. Elle reste modifiable : on la rouvre, on la change, on l'enregistre de nouveau.</div>`
      );
    // la carte d'une fiche : sa première page en petit, son nom à changer, son format et ses boutons
    const carte = fiche =>
      `<div class="atCarte">${Atelier.mini(fiche.pages[0], fiche.format, 170)}<input class="atNomC champBrut" data-nom="${fiche.i}" value="${esc(fiche.nom)}" aria-label="Nom ` +
      `de la fiche"><small>${esc(Atelier.FORMATS[fiche.format].nom)} · ${fiche.pages.length} ` +
      `page${fiche.pages.length > 1 ? "s" : ""} ` +
      `· ${Atelier.dateCourte(fiche.modifiee)}${fiche.id === Atelier.doc.id ? " · affichée" : ""}</small>
        <div class="atRang">${Atelier.selNiv("data-rn", fiche.niveau, fiche.i)}${Atelier.selDom("data-rd", fiche.domaine, fiche.i)}</div>
        <div class="atActions"><button type="button" class="btn actionPrincipale" data-ouv="${fiche.i}">Ouvrir</button>` +
      `<button type="button" class="btn" data-dup="${fiche.i}">Dupliquer</button>` +
      `<button type="button" class="btn" data-sup="${fiche.i}">Supprimer</button></div></div>`;
    return Atelier.ranger(fiches, carte) || '<p class="atAide">Aucune fiche ne correspond.</p>';
  },
  /** Redessine la fenêtre des fiches. */
  rendreFiches(etat, tout = true) {
    const dialogue = $(".fenetreDialogue.atDlg");
    if (!dialogue) return;
    if (tout) {
      Atelier.tousLes("[data-ong]", dialogue).forEach(bouton =>
        bouton.classList.toggle("on", bouton.dataset.ong === etat.ong)
      );
      $("[data-ong=miennes]", dialogue).textContent =
        "Mes fiches" + (Atelier.fiches().length ? " · " + Atelier.fiches().length : "");
      $("#atFiltres", dialogue).innerHTML = Atelier.filtresFiches(etat.ong);
      $("#atAideF", dialogue).textContent =
        etat.ong === "banque"
          ? "Chaque thème existe en A5 (court, à coller dans le cahier) et en A4 (plus d'exercices). La banque ne change" +
            " pas : vous en ouvrez une copie, à modifier puis à enregistrer dans « Mes fiches » ; elle garde son rangement."
          : "Vos fiches sont gardées dans le dossier de la classe (« atelier »). Le nom se change en le touchant ; le" +
            " niveau et le domaine rangent la fiche (aussi dans les réglages de la fiche, quand rien n'est choisi).";
    }
    $("#atListe", dialogue).innerHTML = Atelier.listeFiches(etat.ong);
  },
  /* une fiche de Mes fiches modifiée depuis sa carte (nom, rangement) : la fiche affichée suit si c'est elle */
  changerFiche(i, fonction) {
    const copie = structuredClone(Atelier.fiches()),
      x = copie[i];
    if (!x) return;
    fonction(x);
    Atelier.ecrireFiches(copie);
    if (x.id === Atelier.doc.id) {
      const modifiee = Atelier.sale();
      Object.assign(Atelier.doc, { nom: x.nom, niveau: x.niveau, domaine: x.domaine, sous: x.sous });
      if (!modifiee) Atelier.enr = Atelier.signature();
      Atelier.dessiner();
    }
  },
  /* un clic dans la fenêtre des fiches : onglets et filtres, puis l'action d'un bouton de carte */
  async cliquerFiches(evenement, dialogue, etat) {
    const bouton = evenement.target.closest("button");
    if (!bouton || !dialogue.contains(bouton)) return;
    const k = bouton.dataset;
    if (k.x !== undefined) return etat.fermer(null);
    if (k.ong) {
      etat.ong = k.ong;
      return Atelier.rendreFiches(etat);
    }
    if (k.n) {
      Atelier.FL.niv = k.n;
      return Atelier.rendreFiches(etat);
    }
    if (k.d) {
      Atelier.FL.dom = k.d;
      return Atelier.rendreFiches(etat);
    }
    if (k.bf) {
      Atelier.FL.fmt = k.bf;
      return Atelier.rendreFiches(etat);
    }
    if (k.mn !== undefined) {
      Atelier.FL.mNiv = k.mn;
      return Atelier.rendreFiches(etat);
    }
    if (k.md !== undefined) {
      Atelier.FL.mDom = k.md;
      return Atelier.rendreFiches(etat);
    }
    return Atelier.actionFiche(k, bouton, etat);
  },
  /* un bouton d'une carte : nouvelle fiche, ouvrir, copie de la banque, ajouter des pages, dupliquer, supprimer */
  async actionFiche(k, bouton, etat) {
    // fiche vierge : on propose d'abord d'enregistrer la fiche en cours
    if (k.neuve) {
      etat.fermer(null);
      if (await Atelier.avantDeQuitter())
        Atelier.charger({
          id: null,
          nom: "Nouvelle fiche",
          format: k.neuve,
          grille: Atelier.doc.grille,
          niveau: Atelier.nivDepart(),
          pages: [{ elements: [] }],
        });
      return;
    }
    // ouvre une fiche de « Mes fiches »
    if (k.ouv) {
      const fiche = Atelier.fiches()[+k.ouv];
      etat.fermer(null);
      if (await Atelier.avantDeQuitter()) Atelier.charger(fiche);
      return;
    }
    // ouvre une copie d'un modèle de la banque : ses pages se fabriquent à ce moment (x.fabriquer())
    if (k.o) {
      const x = Atelier.BANQUE[+k.o];
      etat.fermer(null);
      if (await Atelier.avantDeQuitter())
        Atelier.charger({
          id: null,
          nom: x.titre,
          format: x.fmt,
          grille: Atelier.doc.grille,
          niveau: x.niveau,
          domaine: x.domaine,
          sous: x.sous,
          note: x.note,
          pages: x.fabriquer(),
        });
      return;
    }
    // ajoute les pages du modèle à la suite de la fiche en cours, sans la remplacer
    if (k.aj) {
      const x = Atelier.BANQUE[+k.aj];
      Atelier.cur = Atelier.doc.pages.length;
      Atelier.doc.pages.push(...x.fabriquer());
      Atelier.elementChoisi = null;
      etat.fermer(null);
      Atelier.dessiner();
      return;
    }
    // duplique une fiche enregistrée : nouvel identifiant, nom « (copie) », rangée juste après l'originale
    if (k.dup) {
      const copie = structuredClone(Atelier.fiches()),
        fiche = structuredClone(copie[+k.dup]);
      fiche.id = "f" + Date.now().toString(36);
      fiche.nom += " (copie)";
      fiche.modifiee = new Date().toISOString();
      copie.splice(+k.dup + 1, 0, fiche);
      Atelier.ecrireFiches(copie);
      return Atelier.rendreFiches(etat);
    }
    // suppression en deux clics : le premier change le texte du bouton, le second supprime
    if (k.sup) {
      if (k.sur !== "1") {
        bouton.dataset.sur = "1";
        bouton.textContent = "Supprimer pour de bon ?";
        return;
      }
      const copie = structuredClone(Atelier.fiches()),
        [fiche] = copie.splice(+k.sup, 1);
      // si la fiche supprimée est celle qui est ouverte, elle redevient une fiche non enregistrée
      if (fiche.id === Atelier.doc.id) Atelier.doc.id = null;
      Atelier.ecrireFiches(copie);
      Atelier.dessiner();
      return Atelier.rendreFiches(etat);
    }
  },
  /* un champ d'une carte modifié : nom, niveau ou domaine de la fiche */
  changerFiches(evenement, etat) {
    const cible = evenement.target,
      k = cible.dataset;
    if (k.nom !== undefined)
      Atelier.changerFiche(+k.nom, x => {
        x.nom = cible.value.trim() || x.nom;
      });
    else if (k.rn !== undefined) {
      Atelier.changerFiche(+k.rn, x => {
        if (cible.value) x.niveau = cible.value;
        else delete x.niveau;
      });
      Atelier.rendreFiches(etat);
    } else if (k.rd !== undefined) {
      Atelier.changerFiche(+k.rd, x => {
        if (cible.value) x.domaine = cible.value;
        else delete x.domaine;
        if (!Atelier.PARTIES[x.domaine]?.[x.sous]) delete x.sous;
      });
      Atelier.rendreFiches(etat);
    }
  },

  /* ---------- impression et PDF : taille réelle ; « 2 par feuille A4 » est un choix d'impression ---------- */
  feuilles(mode, portee) {
    const format = Atelier.F(),
      pages = portee === "page" ? [Atelier.P()] : Atelier.doc.pages;
    if (Atelier.doc.format === "a5" && mode !== "simple") {
      const paires =
        mode === "double"
          ? pages.map(page => [page, page])
          : pages.reduce(
              (paires, page, i) => (i % 2 ? paires[paires.length - 1].push(page) : paires.push([page]), paires),
              []
            );
      return {
        taille: [297, 210],
        html: paires
          .map(
            ([pageGauche, pageDroite]) =>
              `<div class="atFeuille" style="width:297mm;height:210mm">` +
              `<div class="atDemi">${Atelier.pageNue(pageGauche, "a5")}</div>` +
              `<div class="atDemi">${Atelier.pageNue(pageDroite, "a5")}</div></div>`
          )
          .join(""),
        n: paires.length,
      };
    }
    return {
      taille: [format.w, format.h],
      html: pages
        .map(
          page =>
            `<div class="atFeuille" style="width:${format.w}mm;height:${format.h}mm">${Atelier.pageNue(page, Atelier.doc.format)}</div>`
        )
        .join(""),
      n: pages.length,
    };
  },

  /** Imprime la fiche (simple, livret ou deux par feuille). */
  imprimer(mode = "simple", portee = "tout") {
    Atelier.validerTexte();
    Atelier.validerLigne();
    const x = Atelier.feuilles(mode, portee),
      h = document.documentElement;
    let zone = $("#atImpression");
    if (!zone) {
      zone = document.createElement("div");
      zone.id = "atImpression";
      document.body.append(zone);
    }
    zone.innerHTML = x.html;
    $("#atImpStyle")?.remove();
    const style = document.createElement("style");
    style.id = "atImpStyle";
    style.textContent = `@media print{@page{size:${x.taille[0]}mm ${x.taille[1]}mm;margin:0}}`;
    document.head.append(style);
    /** Remet la page en état après l'impression. */
    const fin = () => {
      h.classList.remove("impAtelier");
      style.remove();
      zone.innerHTML = "";
    };
    h.classList.add("impAtelier");
    if (window.__sansImpression) return x.n; // essais : la page reste prête à être regardée
    addEventListener("afterprint", fin, { once: true });
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {
        fin();
        toast("Impression impossible : " + esc(e.message || e), "warn");
      }
    }, 80);
    return x.n;
  },

  /** Ouvre la fenêtre des choix d'impression. */
  ouvrirImpression() {
    // A5 : en double ou à la suite sur une A4 paysage, ou seul sur une feuille A5 ; A4 : une page par feuille
    const estA5 = Atelier.doc.format === "a5",
      nombrePages = Atelier.doc.pages.length,
      choixHtml = (valeur, titre, detail, coche) =>
        `<label class="atChoix"><input type="radio" name="atMode" value="${valeur}"${coche ? " checked" : ""}><span><b>${esc(titre)}</b><small>${detail}</small></span></label>`;
    const suite = choixHtml(
      "suite",
      "2 par feuille A4 paysage : les pages à la suite",
      "Pages 1 et 2 sur la première feuille, 3 et 4 sur la suivante…"
    );
    const modesA5 =
      choixHtml(
        "double",
        "2 par feuille A4 paysage : la même fiche en double",
        "Un coup de massicot, deux fiches identiques : une feuille pour deux élèves.",
        true
      ) +
      (nombrePages > 1 ? suite : "") +
      choixHtml("simple", "1 par feuille A5", "Pour une imprimante chargée en A5, ou un PDF au format A5.");
    const modeA4 = choixHtml(
      "simple",
      "1 par feuille A4",
      "La fiche à taille réelle sur une feuille A4 portrait.",
      true
    );
    const pagesATirer =
      `<label class="atChamp"><span>Pages</span><select id="atPortee"><option value="tout">les ${nombrePages} pages</option>` +
      `<option value="page">la page ${Atelier.cur + 1} seulement</option></select></label>`;
    // la fenêtre : mode d'impression, pages à tirer et rappel des réglages de l'imprimante
    Dialogue.ouvrir(
      `<h3>Imprimer ou enregistrer en PDF</h3>
      ${estA5 ? modesA5 : modeA4}
      ${nombrePages > 1 ? pagesATirer : ""}
      <p class="small">Dans la fenêtre d'impression, gardez l'échelle à 100 % (pas d'ajustement à la page) et ` +
        `aucune marge : les carreaux et les figures gardent leur taille réelle. Pour un PDF, choisissez « Enregistrer ` +
        `au format PDF » comme imprimante (sur l'iPad : pincer l'aperçu, puis ` +
        `Partager › Enregistrer dans Fichiers).</p>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn" data-word title="La fiche à l'identique dans Word : textes et tableaux modifiables">${svg("word")} Word</button>` +
        `<button class="btn actionPrincipale" data-ok>${svg("imprimer")} Imprimer · PDF</button></div>`,
      // Word ou Imprimer : la fenêtre se ferme avant de lancer l'export ou l'impression
      (dialogue, fermer) => {
        dialogue.classList.add("atDlgP");
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        $("[data-word]", dialogue).onclick = () => {
          fermer(null);
          Atelier.enregistrerWord();
        };
        $("[data-ok]", dialogue).onclick = () => {
          const mode = $("input[name=atMode]:checked", dialogue).value,
            portee = $("#atPortee", dialogue)?.value || "tout";
          fermer(null);
          Atelier.imprimer(mode, portee);
        };
      }
    );
  },
});

Atelier.BANQUE = AtelierBanque.themes.flatMap(theme =>
  ["a5", "a4"].map(fmt => {
    const sortie = Atelier.sortie(theme, fmt),
      noteBrute = sortie.note ?? theme.note,
      note = (typeof noteBrute === "function" ? noteBrute({ a4: fmt === "a4" }) : noteBrute) ?? "";
    return {
      id: theme.id,
      niveau: theme.niveau,
      domaine: theme.domaine,
      sous: theme.sous,
      titre: theme.titre,
      note,
      fmt,
      fabriquer: () => Atelier.pagesTheme(theme, fmt),
    };
  })
);
