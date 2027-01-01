/* Atelier, liste des fiches : les filtres et les cartes de la fenêtre « Fiches » (Mes fiches et la banque), rangées par
   domaine puis par partie.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, banque.js (les domaines) et coeur/ (icones, page).
   Données : rien ne s'enregistre ici ; la liste lit les fiches enregistrées (Atelier.fiches) et les modèles de la banque.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; atelier-fiches-fenetre.js en redessine la liste.
   Pourquoi ainsi : la fenêtre est ouverte une fois et seule la liste se redessine, pour que la recherche garde la main ;
     les filtres n'apparaissent que s'ils servent à quelque chose. */

import { Atelier } from "./atelier.js";
import { AtelierBanque } from "./banque.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";

/** Un choix d'un groupe de boutons segmentés : [valeur, libellé].
 *  @typedef {[string, string]} ChoixSegmente */
/** Un groupe de cartes avec son titre : [titre, cartes écrites].
 *  @typedef {[string, string[]]} GroupeDeCartes */
/** Une fiche rangeable dans la liste : son niveau, son domaine et sa partie de domaine.
 *  @typedef {{ niveau?: string, domaine?: string, sous?: string }} FicheRangeable */
/** Une fiche enregistrée avec sa place dans « Mes fiches ».
 *  @typedef {import('./atelier.js').FicheAtelier & { i: number }} FicheDeLaListe */
/** Une fiche de la banque (voir Atelier.banque) : ce qui la classe, sa note, et ses pages fabriquées à la demande.
 *  @typedef {{ id: string, niveau: string, domaine: string, sous?: string, titre: string, note: string, fmt: string,
 *    fabriquer: () => import('./atelier.js').PageAtelier[] }} ModeleDeLaBanque */

/** Le nom entier d'un domaine (« Mathématiques »), d'après son code. @param {string} domaine @returns {string} */
const nomDuDomaine = domaine => /** @type {Record<string, string>} */ (AtelierBanque.domaines())[domaine];

const PARTIE_DE_LA_LISTE_DES_FICHES = {
  /** La date d'une fiche en court : « 3 déc. ». @returns {string} */
  dateCourte: (/** @type {string | undefined} */ iso) => {
    const date = new Date(/** @type {string} */ (iso));
    return isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  },

  /* la fenêtre Fiches : deux onglets (Mes fiches, Banque), des filtres, des cartes rangées par groupes ;
     ouverte une fois, seule la liste se redessine (la recherche garde la main) */
  FL: /** @type {{ niveau: ?string, dom: string, fmt: ?string, recherche: string, mNiv: string, mDom: string }} */ ({
    niveau: null,
    dom: "ma",
    fmt: null,
    recherche: "",
    mNiv: "",
    mDom: "",
  }),

  /** Met un texte en minuscules sans accents, pour la recherche. @returns {string} */
  norm: (/** @type {string} */ texte) =>
    String(texte || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, ""),

  /** Des boutons segmentés (un seul allumé) : chaque choix [valeur, libellé] porte data-attr="valeur".
   *  @returns {MorceauHtml} */
  seg: (/** @type {string} */ attr, /** @type {ChoixSegmente[]} */ liste, /** @type {?string} */ actif) => {
    const boutons = liste.map(
      ([valeur, libelle]) =>
        html`<button type="button" class="btn${valeur === actif ? " on" : ""}" ${html`data-${attr}`}="${valeur}">${libelle}</button>`
    );
    return html`<span class="boutonsSegmentes">${boutons}</span>`;
  },

  /** Écrit les groupes de cartes avec leur titre. @returns {MorceauHtml | ""} */
  groupes(/** @type {GroupeDeCartes[]} */ liste) {
    const presents = liste.filter(([, cartes]) => cartes.length);
    if (!presents.length) return "";
    return html`${presents.map(
      ([titreGroupe, cartes]) =>
        html`${titreGroupe ? html`<h4 class="atelierGroupe">${titreGroupe}</h4>` : ""}<div class="atelierGrille">${cartes}</div>`
    )}`;
  },

  /** @returns {string[]} */
  domOrdre: () => Object.keys(AtelierBanque.domaines()),

  /* cartes rangées par domaine puis par partie (dans l'ordre fixe des listes) ; « À classer » d'abord */
  /** @template {FicheRangeable} F une fiche à ranger, telle que sa carte la lit
   *  @returns {MorceauHtml | ""} */
  ranger(/** @type {F[]} */ liste, /** @type {(fiche: F) => MorceauHtml} */ carte, sansDomaine = "À classer") {
    /** @type {GroupeDeCartes[]} */
    const groupes = [[sansDomaine, liste.filter(fiche => !fiche.domaine).map(carte)]];
    for (const domaine of Atelier.domOrdre()) {
      const duDomaine = liste.filter(fiche => fiche.domaine === domaine);
      if (!duDomaine.length) continue;
      const parties = /** @type {Record<string, string>} */ (Atelier.PARTIES[domaine] || {}),
        nomD = nomDuDomaine(domaine);
      for (const [partie, nomP] of Object.entries(parties))
        groupes.push([nomD + " · " + nomP, duDomaine.filter(fiche => fiche.sous === partie).map(carte)]);
      groupes.push([nomD, duDomaine.filter(fiche => !parties[fiche.sous ?? ""]).map(carte)]);
    }
    return Atelier.groupes(groupes);
  },

  /** @returns {MorceauHtml} */
  menuDeNiveau: (
    /** @type {string} */ attr,
    /** @type {string | null | undefined} */ valeur,
    /** @type {number | string} */ i
  ) =>
    html`<select ${html`${attr}`}="${i}" aria-label="Niveau">\
<option value="">Niveau…</option>${Atelier.NIV.map((/** @type {string} */ niveau) => html`<option${niveau === valeur ? html` selected` : ""}>${niveau}</option>`)}</select>`,

  /** Écrit le menu de choix du domaine. @returns {MorceauHtml} */
  menuDeDomaine: (
    /** @type {string} */ attr,
    /** @type {string | null | undefined} */ valeur,
    /** @type {number | string} */ i
  ) =>
    html`<select ${html`${attr}`}="${i}" aria-label="Domaine"><option value="">Domaine…</option>${Atelier.domOrdre().map(
      (/** @type {string} */ domaine) =>
        html`<option value="${domaine}"${domaine === valeur ? html` selected` : ""}>${nomDuDomaine(domaine)}</option>`
    )}</select>`,
  /** Écrit les filtres de la fenêtre des fiches. @returns {MorceauHtml} */
  filtresFiches(/** @type {string} */ onglet) {
    /** @type {FicheRangeable[]} */
    const fiches = Atelier.fiches();
    // onglet « Banque » : filtres de niveau, de domaine (seulement ceux qui ont des modèles) et de format
    if (onglet === "banque") {
      const doms = Atelier.domOrdre().filter((/** @type {string} */ domaine) =>
        Atelier.banque().some((/** @type {ModeleDeLaBanque} */ modele) => modele.domaine === domaine)
      );
      // le domaine choisi n'a plus de modèle : on prend le premier
      if (!doms.includes(Atelier.FL.dom)) Atelier.FL.dom = doms[0];
      const niveauxSeg = Atelier.seg(
        "niveau-banque",
        Atelier.NIV.map((/** @type {string} */ niveau) => [niveau, niveau]),
        Atelier.FL.niveau
      );
      const domainesSeg = Atelier.seg(
        "domaine-banque",
        doms.map((/** @type {string} */ domaine) => [domaine, AtelierBanque.court(domaine)]),
        Atelier.FL.dom
      );
      const formatsSeg = Atelier.seg(
        "format-banque",
        Object.entries(Atelier.FORMATS).map(([cleFormat, format]) => [
          cleFormat,
          /** @type {{ nom: string }} */ (format).nom,
        ]),
        Atelier.FL.fmt
      );
      return html`${niveauxSeg}${domainesSeg}${formatsSeg}`;
    }
    // onglet « Mes fiches » : filtres limités aux niveaux et domaines réellement utilisés
    const niveaux = Atelier.NIV.filter((/** @type {string} */ niveau) => fiches.some(fiche => fiche.niveau === niveau)),
      doms = Atelier.domOrdre().filter((/** @type {string} */ domaine) =>
        fiches.some(fiche => fiche.domaine === domaine)
      );
    // un filtre qui ne correspond plus à aucune fiche (après une suppression) revient sur « Tous »
    if (Atelier.FL.mNiv && !niveaux.includes(Atelier.FL.mNiv)) Atelier.FL.mNiv = "";
    if (Atelier.FL.mDom && Atelier.FL.mDom !== "-" && !doms.includes(Atelier.FL.mDom)) Atelier.FL.mDom = "";
    // les filtres n'apparaissent que s'ils servent : plusieurs fiches de niveaux ou de domaines différents, ou des fiches à classer
    const aClasser = fiches.some(fiche => !fiche.domaine);
    const filtresUtiles = fiches.length > 1 && (niveaux.length > 1 || doms.length > 1 || aClasser);
    return html`<button type="button" class="btn" data-neuve="a5">${svg("ajouter")} Fiche vierge A5</button>\
<button type="button" class="btn" data-neuve="a4">${svg("ajouter")} Fiche vierge A4</button>\
${filtresUtiles && Atelier.filtresDeMesFiches(niveaux, doms, aClasser)}`;
  },
  /** Les filtres de « Mes fiches » : par niveau, puis par domaine (et « À classer »). @returns {MorceauHtml} */
  filtresDeMesFiches(/** @type {string[]} */ niveaux, /** @type {string[]} */ doms, /** @type {boolean} */ aClasser) {
    /** @type {ChoixSegmente[]} */
    const domaines = [
      ["", "Tous"],
      ...doms.map(domaine => /** @type {ChoixSegmente} */ ([domaine, AtelierBanque.court(domaine)])),
      ...(aClasser ? [/** @type {ChoixSegmente} */ (["-", "À classer"])] : []),
    ];
    /** @type {ChoixSegmente[]} */
    const choixDeNiveau = [["", "Tous"], ...niveaux.map(niveau => /** @type {ChoixSegmente} */ ([niveau, niveau]))];
    const niveauxSeg = Atelier.seg("niveau-mes-fiches", choixDeNiveau, Atelier.FL.mNiv);
    return html`${niveauxSeg}${Atelier.seg("domaine-mes-fiches", domaines, Atelier.FL.mDom)}`;
  },
  /** Écrit la liste des fiches à montrer. @returns {MorceauHtml} */
  listeFiches(/** @type {string} */ onglet) {
    const recherche = Atelier.norm(Atelier.FL.recherche.trim()),
      vide = Atelier.doc.pages.every((/** @type {import('./atelier.js').PageAtelier} */ page) => !page.elements.length);
    if (onglet === "banque") {
      /** @type {ModeleDeLaBanque[]} */
      let modeles = Atelier.banque().filter((/** @type {ModeleDeLaBanque} */ modele) => modele.fmt === Atelier.FL.fmt);
      const tous = recherche
        ? modeles.filter(modele =>
            Atelier.norm(
              modele.titre + " " + (Atelier.PARTIES[modele.domaine]?.[modele.sous ?? ""] || "") + " " + modele.niveau
            ).includes(recherche)
          )
        : modeles.filter(modele => modele.niveau === Atelier.FL.niveau && modele.domaine === Atelier.FL.dom);
      modeles = tous.slice(0, 36);
      /** Écrit la carte d'un modèle de la banque. */
      const carte = (/** @type {ModeleDeLaBanque} */ modele) => {
        const pages = modele.fabriquer(),
          i = Atelier.banque().indexOf(modele);
        return html`<div class="atelierCarte">${Atelier.mini(pages[0], modele.fmt, 170)}<b>${modele.titre}</b>\
<small>${Atelier.libelle(modele.niveau, modele.domaine, modele.sous)} \
· ${Atelier.FORMATS[modele.fmt].nom}${pages.length > 1 ? ` · ${pages.length} pages` : ""}</small>\
${modele.note ? html`<small class="atelierNote" title="${modele.note}">${modele.note}</small>` : ""}
          <div class="atelierActions"><button type="button" class="btn actionPrincipale" data-ouvrir-copie="${i}" aria-label="Ouvrir une copie : ${modele.titre}">Ouvrir une \
copie</button>${vide || Atelier.doc.format !== modele.fmt ? "" : html`<button type="button" class="btn" data-ajouter-fiche="${i}">Ajouter à la suite</button>`}</div></div>`;
      };
      if (recherche)
        return html`${
          modeles.length
            ? Atelier.groupes(
                Atelier.NIV.flatMap((/** @type {string} */ niveau) =>
                  Atelier.domOrdre().map(
                    (/** @type {string} */ domaine) =>
                      /** @type {GroupeDeCartes} */ ([
                        niveau + " · " + nomDuDomaine(domaine),
                        modeles.filter(modele => modele.niveau === niveau && modele.domaine === domaine).map(carte),
                      ])
                  )
                )
              )
            : html`<p class="atelierAide">Aucune fiche de la banque ne contient « ${Atelier.FL.recherche.trim()} ».</p>`
        }${
          tous.length > modeles.length &&
          html`<p class="atelierAide">${tous.length - modeles.length} autres fiches : précisez la recherche.</p>`
        }`;
      return (
        Atelier.ranger(modeles, carte, "") ||
        html`<p class="atelierAide">Pas encore de fiche pour ce niveau dans ce domaine.</p>`
      );
    }
    const toutes = Atelier.fiches();
    /** @type {FicheDeLaListe[]} */
    let fiches = toutes.map((/** @type {import('./atelier.js').FicheAtelier} */ fiche, /** @type {number} */ i) => ({
      ...fiche,
      i,
    }));
    if (Atelier.FL.mNiv) fiches = fiches.filter(fiche => fiche.niveau === Atelier.FL.mNiv);
    if (Atelier.FL.mDom)
      fiches = fiches.filter(fiche => (Atelier.FL.mDom === "-" ? !fiche.domaine : fiche.domaine === Atelier.FL.mDom));
    if (recherche) fiches = fiches.filter(fiche => Atelier.norm(fiche.nom).includes(recherche));
    if (!toutes.length)
      return html`<div class="atelierFichesVide"><b>Aucune fiche enregistrée pour l'instant.</b>\
<br>« Enregistrer », dans la barre de l'Atelier, range la fiche affichée ici. Elle reste modifiable : on la rouvre, on la change, on l'enregistre de nouveau.</div>`;
    // la carte d'une fiche : sa première page en petit, son nom à changer, son format et ses boutons
    const carte = (/** @type {FicheDeLaListe} */ fiche) =>
      html`<div class="atelierCarte">${Atelier.mini(fiche.pages[0], fiche.format, 170)}<input class="atelierFicheNom champBrut" data-nom="${fiche.i}" value="${fiche.nom}" aria-label="Nom \
de la fiche"><small>${Atelier.FORMATS[fiche.format].nom} · ${fiche.pages.length} \
page${fiche.pages.length > 1 ? "s" : ""} \
· ${Atelier.dateCourte(fiche.modifiee)}${fiche.id === Atelier.doc.id ? " · affichée" : ""}</small>
        <div class="atelierFicheRangement">${Atelier.menuDeNiveau("data-rangement-niveau", fiche.niveau, fiche.i)}${Atelier.menuDeDomaine("data-rangement-domaine", fiche.domaine, fiche.i)}</div>
        <div class="atelierActions"><button type="button" class="btn actionPrincipale" data-ouvrir-fiche="${fiche.i}">Ouvrir</button>\
<button type="button" class="btn" data-dupliquer-fiche="${fiche.i}">Dupliquer</button>\
<button type="button" class="btn" data-supprimer-fiche="${fiche.i}">Supprimer</button></div></div>`;
    return Atelier.ranger(fiches, carte) || html`<p class="atelierAide">Aucune fiche ne correspond.</p>`;
  },
};
Atelier.declarerPartie(PARTIE_DE_LA_LISTE_DES_FICHES);
/** Les membres de la liste des fiches (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DE_LA_LISTE_DES_FICHES} MembresDeLaListeDesFiches */
