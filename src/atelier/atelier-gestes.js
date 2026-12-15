/* Atelier, gestes : poser, déplacer, redimensionner et écrire sur la page, et mettre des images.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, messages, vues), texte-riche.js
     et imagier.js.
   Données : rien ne s'enregistre ici : un geste change l'élément (Atelier.doc) et redessine ; une image collée ou choisie
     est réduite (1 400 px au plus) et gardée dans la fiche.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.brancherGestes écoute le toucher sur la page, les
     touches du clavier et le collage d'une image (les touches et le collage ne comptent que si la vue « atelier » est
     ouverte et qu'aucune fenêtre ne l'est). */
import { $, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { vue } from "../coeur/vues.js";
import { TexteRiche } from "./texte-riche.js";
import { Imagier } from "./imagier.js";
import { Atelier } from "./atelier.js";

/* ---------- la taille de chaque sorte d'élément, qui découle de son contenu ---------- */

/* une opération : des cases carrées ; une largeur changée à la main change la taille des cases */
function tailleOperation(e) {
  const pose = Atelier.poseOp(e);
  e.tailleCase = Atelier.bornes(+e.tailleCase || 6, 4, 12);
  if (e.colonnes && Math.abs(e.w - e.tailleCase * e.colonnes) > 0.4)
    e.tailleCase = Atelier.bornes(Math.round((e.w / e.colonnes) * 2) / 2, 4, 12);
  e.colonnes = pose.cols;
  e.w = e.tailleCase * pose.cols;
  e.h = Math.round(Atelier.hOp(pose, e.tailleCase) * 100) / 100;
}

/* une réponse : des lignes l'une sous l'autre, ou une rangée de cases après l'étiquette */
function tailleReponse(e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 20);
  e.nbc = Atelier.bornes(Math.round(+e.nbc || 1), 1, 12);
  e.esp = +e.esp || 10;
  if (e.forme === "cases") {
    e.h = e.esp;
    e.w = Atelier.largeurEtiquette(e) + e.nbc * (e.esp + 2);
  } else e.h = e.n * e.esp;
}

/* du matériel de numération : la place des plaques, barres, cubes ou jetons */
function tailleMateriel(e) {
  e.cote = Atelier.bornes(+e.cote || 3, 2, 12);
  e.n = Atelier.bornes(Math.round(+e.n || 0), 0, 100);
  e.centaines = Atelier.bornes(Math.round(+e.centaines || 0), 0, 9);
  e.dizaines = Atelier.bornes(Math.round(+e.dizaines || 0), 0, 19);
  e.unites = Atelier.bornes(Math.round(+e.unites || 0), 0, 19);
  const geometrie = Atelier.geoMat(e);
  e.w = Math.round(geometrie.w * 100) / 100;
  e.h = Math.round(geometrie.h * 100) / 100;
}

/* une horloge : ronde, avec la place de l'heure écrite en chiffres dessous */
function tailleHorloge(e) {
  e.w = Atelier.bornes(e.w, 20, 120);
  e.h = e.w + (e.numerique && e.numerique !== "aucun" ? 11 : 0);
}

/* une fraction : n parts dont k sont colorées ; le disque est carré, la droite a une hauteur fixe */
function tailleFraction(e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 20);
  e.partsColoriees = Atelier.bornes(Math.round(+e.partsColoriees || 0), 0, e.n);
  e.unites = Atelier.bornes(Math.round(+e.unites || 1), 1, 10);
  if (e.modele === "disque") e.h = e.w;
  else if (e.modele === "droite") e.h = 16;
  else e.h = Math.max(5, e.h);
}

/* un dessin : la hauteur ajoute la place du mot écrit sous le dessin */
function tailleDessin(e) {
  e.w = Atelier.bornes(+e.w || 24, 8, 140);
  e.taille = Atelier.bornes(+e.taille || 14, 8, 40);
  e.h = Math.round((e.w + (e.mot ? e.taille * 0.3528 * 1.45 : 0)) * 100) / 100;
}

/* des mots à relier : un pas (e.pas mm) par mot de la colonne la plus longue */
function tailleRelier(e) {
  const nombreLignes = Math.max(Atelier.liste(e.gauche).length, Atelier.liste(e.droite).length, 1);
  e.pas = Atelier.bornes(+e.pas || 14, 7, 40);
  e.taille = Atelier.bornes(+e.taille || 15, 8, 40);
  e.h = nombreLignes * e.pas;
  e.w = Math.max(40, e.w);
}

/* des étiquettes : la hauteur découle de leur rangement */
function tailleEtiquettes(e) {
  e.taille = Atelier.bornes(+e.taille || 16, 8, 48);
  e.w = Math.max(20, e.w);
  e.h = Math.round(Atelier.placerEtiq(e).h * 100) / 100;
}

/* la hauteur d'une frise suit la police : en dates, l'axe puis deux rangées d'évènements (trois dès cinq) ;
   en cases, la rangée de cases et les bornes */
function hauteurDeFrise(e) {
  const taillePolice = e.taille * 0.3528;
  if (e.modele !== "dates") {
    const bornes = Atelier.liste(e.bornes).length ? 2.6 + taillePolice * 0.85 * 1.2 : 0;
    return 1.5 + Math.max(8, taillePolice * 2.4) + 1.5 + bornes;
  }
  const nombreEvenements = Atelier.evenements(e.evenements).length;
  if (!nombreEvenements) return taillePolice * 1.4 + 6;
  return taillePolice * 1.4 + 3 + 6 + (nombreEvenements > 4 ? 3 : 2) * (taillePolice * 1.6 + 3);
}

/* une frise : au moins 40 mm de large */
function tailleFrise(e) {
  e.taille = Atelier.bornes(+e.taille || 12, 8, 28);
  e.w = Math.max(40, e.w);
  e.h = Math.round(hauteurDeFrise(e) * 100) / 100;
}

/* un graphique garde au moins 40 mm de large et 30 mm de haut */
function tailleGraphique(e) {
  e.taille = Atelier.bornes(+e.taille || 11, 8, 24);
  e.w = Math.max(40, e.w);
  e.h = Math.max(30, e.h);
}

/* des sons : de 1 à 8 cases carrées, espacées d'un quart de case ; la largeur découle de la hauteur */
function tailleSons(e) {
  e.n = Atelier.bornes(Math.round(+e.n || 1), 1, 8);
  e.caseColoriee = Atelier.bornes(Math.round(+e.caseColoriee || 0), 0, e.n);
  e.h = Atelier.bornes(+e.h || 9, 5, 24);
  e.w = Math.round((e.n * e.h + (e.n - 1) * e.h * 0.25) * 100) / 100;
}

/* un tableau : au moins 5 mm par ligne et 8 mm par colonne */
function tailleTableau(e) {
  e.lignes = Atelier.bornes(Math.round(+e.lignes || 1), 1, 20);
  e.colonnes = Atelier.bornes(Math.round(+e.colonnes || 1), 1, 10);
  e.taille = Atelier.bornes(+e.taille || 12, 8, 28);
  e.h = Math.max(5 * e.lignes, e.h);
  e.w = Math.max(8 * e.colonnes, e.w);
}

/* la taille selon la sorte d'élément (les autres gardent celle qu'on leur donne) */
const TAILLE_SELON_LE_TYPE = new Map([
  ["operation", tailleOperation],
  ["reponse", tailleReponse],
  ["barres", e => (e.h = e.modele === "comparaison" ? 24 : 17)],
  ["materiel", tailleMateriel],
  ["horloge", tailleHorloge],
  [
    "monnaie",
    e => {
      e.w = Math.max(30, e.w);
      e.h = Math.round(Atelier.placerMonnaie(e).h * 100) / 100;
    },
  ],
  ["fraction", tailleFraction],
  ["dessin", tailleDessin],
  ["relier", tailleRelier],
  ["etiquettes", tailleEtiquettes],
  ["frise", tailleFrise],
  ["graphique", tailleGraphique],
  ["sons", tailleSons],
  ["tableau", tailleTableau],
]);

/* des lignes Seyès : des carreaux entiers (un carreau = 4 interlignes) */
function formeSeyes(e) {
  const marge = 4 * e.pas;
  e.h = Math.max(marge, Math.round(e.h / marge) * marge);
  e.w = Math.max(marge, Math.round(e.w / marge) * marge);
}

/* un tableau des nombres : des cases carrées, de 1 à 10 lignes de dix */
function formeTableauDesNombres(e) {
  e.lignes = Math.max(1, Math.min(10, +e.lignes || 1));
  e.w = Math.max(40, e.w);
  e.h = (e.w / 10) * e.lignes;
}

/* un quadrillage : des carreaux entiers */
function formeQuadrillage(e) {
  e.w = Math.max(e.pas, Math.round(e.w / e.pas) * e.pas);
  e.h = Math.max(e.pas, Math.round(e.h / e.pas) * e.pas);
}

/* une image aux proportions gardées : la hauteur suit la largeur */
function formeImage(e) {
  if (e.prop && e.ratio) e.h = Math.max(2, Math.round((e.w / e.ratio) * 10) / 10);
}

/* la forme selon la sorte d'élément, une fois sa taille calculée : carreaux entiers, cases carrées, proportions */
const FORME_SELON_LE_TYPE = new Map([
  ["seyes", formeSeyes],
  ["tabnombres", formeTableauDesNombres],
  ["numeration", e => (e.lignes = Math.max(1, Math.min(8, +e.lignes || 1)))],
  ["quadrillage", formeQuadrillage],
  ["icone", e => (e.h = e.w = Math.max(4, Math.min(40, e.w)))],
  ["droite", e => (e.h = 16)],
  ["image", formeImage],
]);

Atelier.declarerPartie({
  grilleImg: "",

  /** Écrit la grille des images de l'imagier. */
  grilleImagier: () =>
    (Atelier.grilleImg ||= `<div class="atImagier">${Imagier.CATS.map(
      categorie =>
        `<h4 class="atImCat">${categorie}</h4>${Imagier.liste()
          .filter(cle => Imagier.DESSINS[cle].cat === categorie)
          .map(
            cle =>
              `<button type="button" data-img="${cle}" class="" title="${esc(Imagier.DESSINS[cle].nom)}" aria-label="${esc(Imagier.DESSINS[cle].nom)}">` +
              `<svg viewBox="0 0 100 100" aria-hidden="true">${Imagier.svg(cle)}</svg></button>`
          )
          .join("")}`
    ).join("")}</div>`),

  /* dupliquer, mettre devant, supprimer, détacher (ruban et réglages) */
  objet(action) {
    const e = Atelier.elt(Atelier.elementChoisi),
      els = Atelier.P().elements;
    if (!e) return;
    if (Atelier.edition?.id === e.id && action !== "suppr") Atelier.validerTexte();
    else Atelier.edition = null;
    if (action === "suppr") {
      Atelier.P().elements = els.filter(element => element !== e && element.attache !== e.id);
      Atelier.elementChoisi = null;
    } else if (action === "devant") {
      const siens = els.filter(element => element.attache === e.id);
      Atelier.P().elements = [...els.filter(element => element !== e && !siens.includes(element)), e, ...siens];
    } else if (action === "detacher") {
      delete e.attache;
      e.x = Atelier.cran(e.x - 8, Atelier.socle().x);
    } else {
      const copie = { ...structuredClone(e), id: "e" + Atelier.compteur++, y: e.y + (Atelier.doc.grille ? 8 : 6) };
      if (!Atelier.doc.grille) copie.x += 4;
      delete copie.attache;
      els.push(copie);
      for (const i of els.filter(element => element.attache === e.id))
        els.push({ ...structuredClone(i), id: "e" + Atelier.compteur++, attache: copie.id });
      Atelier.elementChoisi = copie.id;
    }
    Atelier.dessiner();
  },

  /* taille qui découle du contenu : cases d'une opération, lignes ou cases d'une réponse, hauteur d'un schéma ;
     sert aussi à la banque (composer) */
  taille(e) {
    TAILLE_SELON_LE_TYPE.get(e.type)?.(e);
  },

  /* la taille suit le contenu : carreaux entiers, cases carrées, proportions d'une image */
  ajuster(e) {
    const format = Atelier.F();
    Atelier.taille(e);
    FORME_SELON_LE_TYPE.get(e.type)?.(e);
    e.w = Math.max(2, Math.min(format.w, +e.w || 2));
    e.x = Math.max(0, Math.min(format.w - 4, +e.x || 0));
    e.y = Math.max(0, Math.min(format.h - 4, +e.y || 0));
    Atelier.suivre();
  },

  /** Insère un nouvel élément sur la page. */
  inserer(type, plus = {}, endroit = null) {
    const typeInfo = Atelier.TYPES[type],
      socle = Atelier.socle(),
      els = Atelier.P().elements,
      e = {
        id: "e" + Atelier.compteur++,
        type,
        w: Math.min(typeInfo.w, socle.W),
        h: typeInfo.h,
        ...structuredClone(typeInfo.base),
        ...plus,
      },
      cible = Atelier.elt(Atelier.elementChoisi);
    if (type === "consigne") {
      e.numero = els.filter(element => element.numero).length + 1;
      e.w = socle.W - 8;
    }
    if (endroit) {
      e.x = Atelier.cran(endroit.x - e.w / 2, socle.x);
      e.y = Atelier.cran(endroit.y - e.h / 2, socle.y);
    } else {
      const bas = Math.max(socle.y, ...els.map(element => element.y + (Atelier.estTexte(element) ? 8 : element.h) + 4));
      e.x = type === "consigne" ? socle.x + 8 : socle.x;
      e.y = Atelier.cran(bas + e.h <= socle.y + socle.H ? bas : socle.y + socle.H / 2, socle.y);
    }
    Atelier.ajuster(e);
    els.push(e);
    if (type === "icone") {
      // posée à un endroit : sur le texte le plus proche ; sinon sur le texte choisi, s'il n'a pas déjà son icône
      const libre = cible && Atelier.estTexte(cible) && !els.some(element => element.attache === cible.id),
        centre = endroit ? Atelier.aimant(e) : libre && cible;
      if (centre) e.attache = centre.id;
    }
    Atelier.elementChoisi = e.id;
    Atelier.dessiner();
    return e;
  },

  /* ---------- gestes : glisser, taille, écrire ---------- */
  pointPage: souris => {
    const rect = Atelier.dansAtelier("#atPage").getBoundingClientRect(),
      k = +Atelier.dansAtelier("#atPage").dataset.k * Atelier.PX;
    return souris.clientX > rect.left &&
      souris.clientX < rect.right &&
      souris.clientY > rect.top &&
      souris.clientY < rect.bottom
      ? { x: (souris.clientX - rect.left) / k, y: (souris.clientY - rect.top) / k }
      : null;
  },

  /* les gestes de la page : toucher et glisser un élément, touches du clavier, coller une image */
  brancherGestes() {
    Atelier.dansAtelier("#atPage").addEventListener("pointerdown", evenement => Atelier.toucherPage(evenement));
    document.addEventListener("keydown", evenement => Atelier.clavierPage(evenement));
    document.addEventListener("paste", evenement => Atelier.collerPage(evenement));
  },

  /* toucher la page : choisir un élément, puis le glisser (ou le redimensionner par sa poignée) ou le travailler au relâcher */
  toucherPage(evenement) {
    if (evenement.target.matches("input")) return;
    const elementVu = evenement.target.closest(".atelierElement"),
      k = +Atelier.dansAtelier("#atPage").dataset.k * Atelier.PX,
      socle = Atelier.socle();
    Atelier.validerLigne();
    if (!elementVu) {
      if (Atelier.elementChoisi) {
        Atelier.validerTexte();
        Atelier.elementChoisi = null;
        Atelier.dessiner();
      }
      return;
    }
    const e = Atelier.elt(elementVu.dataset.id);
    if (!e || elementVu.isContentEditable) return;
    const deja = Atelier.elementChoisi === e.id,
      taille = evenement.target.classList.contains("atPoignee"),
      departX = evenement.clientX,
      departY = evenement.clientY,
      origine = { ...e },
      rect = Atelier.dansAtelier("#atPage").getBoundingClientRect();
    const geste = {
      e,
      k,
      socle: socle,
      deja,
      taille,
      departX: departX,
      departY: departY,
      origine: origine,
      rect: rect,
      bouge: false,
    };
    Atelier.validerTexte();
    Atelier.elementChoisi = e.id;
    Atelier.dessiner();
    evenement.preventDefault();
    const suivre = souris => Atelier.suivreGeste(souris, geste);
    /** Termine le geste (déplacer ou redimensionner). */
    const fin = souris => {
      removeEventListener("pointermove", suivre);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      Atelier.finGeste(souris, geste);
    };
    addEventListener("pointermove", suivre);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },

  /* pendant le glissé : l'élément suit le doigt (déplacé, ou agrandi par la poignée), calé sur la grille */
  suivreGeste(souris, geste) {
    const { e, k, socle: socle, origine: origine, departX: departX, departY: departY, taille } = geste;
    const dx = (souris.clientX - departX) / k,
      dy = (souris.clientY - departY) / k;
    if (!geste.bouge && Math.hypot(dx, dy) < 0.8) return;
    geste.bouge = true;
    if (taille) {
      e.w = Math.max(4, Atelier.cranT(origine.w + dx));
      if (!Atelier.estTexte(e) && !(e.type === "image" && e.prop))
        e.h = Math.max(4, Atelier.cranT(origine.h + (e.type === "icone" ? dx : dy)));
    } else {
      e.x = Atelier.cran(origine.x + dx, socle.x);
      e.y = Atelier.cran(origine.y + dy, socle.y);
      if (e.type === "icone") {
        const aimante = Atelier.aimant({ ...e, x: origine.x + dx, y: origine.y + dy });
        if (aimante) e.attache = aimante.id;
        else delete e.attache;
      }
    }
    Atelier.ajuster(e);
    Atelier.dessinerPage();
  },

  /* au relâcher : un simple toucher sur l'élément déjà choisi l'écrit ; un glissé le remet au-dessus */
  finGeste(souris, geste) {
    const { e, deja } = geste;
    if (!geste.bouge && deja && Atelier.seRemplitAuToucher(e)) return Atelier.toucherLElementChoisi(souris, geste);
    /* le dernier déplacé passe au-dessus (une petite icône ne reste pas sous un tableau), ses icônes aimantées avec lui */
    if (geste.bouge) {
      const siens = Atelier.P().elements.filter(element => element.attache === e.id);
      Atelier.P().elements = [
        ...Atelier.P().elements.filter(element => element !== e && !siens.includes(element)),
        e,
        ...siens,
      ];
    }
    Atelier.dessiner();
  },

  /* un élément qu'un toucher remplit quand il est déjà choisi : un texte, des lignes, une opération, un tableau */
  seRemplitAuToucher: e => Atelier.estTexte(e) || ["seyes", "operation", "tableau"].includes(e.type),

  /* un toucher sur l'élément déjà choisi : écrire le texte, la ligne, la case de l'opération ou du tableau touchée */
  toucherLElementChoisi(souris, geste) {
    const { e, k, rect } = geste,
      pointX = (souris.clientX - rect.left) / k - e.x,
      pointY = (souris.clientY - rect.top) / k - e.y;
    if (Atelier.estTexte(e)) return Atelier.ecrire(e);
    if (e.type === "seyes") return Atelier.ecrireLigne(e, Math.floor(pointY / (4 * e.pas)));
    if (e.type === "operation") {
      Atelier.caseAct = Atelier.caseToucheeDansLOperation(e, pointX, pointY);
      return Atelier.dessiner();
    }
    const x = Atelier.colsTab(e);
    return Atelier.ecrireCase(
      e,
      Math.floor(pointY / (e.h / e.lignes)),
      Math.max(0, x.findIndex(valeur => valeur > pointX) - 1)
    );
  },

  /* la case d'une opération sous le point touché (en mm, depuis son coin) ; les retenues sont plus basses */
  caseToucheeDansLOperation(e, pointX, pointY) {
    const pose = Atelier.poseOp(e),
      decalageOp = pose.rangeesRetenue ? e.tailleCase * 0.55 : 0,
      rangee = pointY < decalageOp ? 0 : pose.rangeesRetenue + Math.floor((pointY - decalageOp) / e.tailleCase);
    return {
      id: e.id,
      colonne: Atelier.bornes(Math.floor(pointX / e.tailleCase), pose.de, pose.cols - 1),
      rangee: Atelier.bornes(rangee, 0, pose.rows - 1),
    };
  },

  /* touches : Ctrl + Z et Ctrl + Y annulent et rétablissent (atelier-historique.js), Suppr efface l'élément choisi, les
     flèches le déplacent d'un cran */
  clavierPage(evenement) {
    if (vue !== "atelier" || $(".dlgFond")) return;
    const champ = evenement.target.isContentEditable || evenement.target.matches?.("input,select,textarea");
    if (!champ && Atelier.toucheHisto(evenement)) return;
    const e = Atelier.elt(Atelier.elementChoisi);
    if (!e || evenement.target.isContentEditable || evenement.target.matches?.("input,select,textarea")) return;
    const pas = Atelier.doc.grille ? Atelier.G : 1;
    if (evenement.key === "Delete" || evenement.key === "Backspace") {
      Atelier.P().elements = Atelier.P().elements.filter(element => element !== e);
      Atelier.elementChoisi = null;
      Atelier.dessiner();
      evenement.preventDefault();
    }
    const deplacements = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[
      evenement.key
    ];
    if (deplacements && !e.attache) {
      e.x += deplacements[0];
      e.y += deplacements[1];
      Atelier.ajuster(e);
      Atelier.dessiner();
      evenement.preventDefault();
    }
  },

  /* coller une image au clavier */
  collerPage(evenement) {
    if (vue !== "atelier" || $(".dlgFond")) return;
    const fichier = [...(evenement.clipboardData?.files || [])].find(fichierDepose =>
      /^image\//.test(fichierDepose.type)
    );
    if (!fichier) return;
    evenement.preventDefault();
    Atelier.ajouterImage(fichier);
  },

  /* écrire un texte sur la page (texte brut : le navigateur n'y met pas sa propre mise en forme) ; chaque frappe est
     gardée tout de suite dans la fiche (un réglage changé pendant l'écriture ne doit pas remettre l'ancien texte) */
  posEdition: () => {
    const zoneTexte =
      Atelier.edition && $(`.atelierElement[data-id="${Atelier.edition.id}"] .t`, Atelier.dansAtelier("#atPage"));
    return zoneTexte ? TexteRiche.positions(zoneTexte) : null;
  },

  /** Ouvre l'écriture dans un élément de texte. */
  ecrire(e, debut = null, fin = null) {
    const elementVu = $(`.atelierElement[data-id="${e.id}"]`, Atelier.dansAtelier("#atPage")),
      zoneTexte = elementVu && $(".t", elementVu);
    if (!zoneTexte) return;
    try {
      elementVu.contentEditable = "plaintext-only";
    } catch (erreur) {
      elementVu.contentEditable = "true";
    }
    if (!elementVu.isContentEditable) elementVu.contentEditable = "true";
    Atelier.edition = { id: e.id, debut: debut ?? 0, fin: fin ?? e.texte.length };
    elementVu.focus({ preventScroll: true });
    TexteRiche.placer(zoneTexte, Atelier.edition.debut, Atelier.edition.fin);
    elementVu.oninput = () => {
      TexteRiche.ranger(e, TexteRiche.lire(zoneTexte));
      const x = Atelier.posEdition();
      if (x) Object.assign(Atelier.edition, x);
      Atelier.garder();
      Atelier.majEtat();
      Atelier.majRuban();
    };
    /* les touches restent dans le texte (pas de raccourci de Glacis) ; Ctrl ou Cmd + B, I, U : gras, italique, souligné ;
       Ctrl + Z, Ctrl + Y : annuler, rétablir (un mot à la fois) ; Échap termine */
    elementVu.onkeydown = evenement => {
      evenement.stopPropagation();
      if (Atelier.toucheHisto(evenement)) return;
      if (evenement.key === " " || evenement.key === "Enter") Atelier.couperHisto();
      if (evenement.key === "Escape") {
        evenement.preventDefault();
        Atelier.validerTexte();
        Atelier.dessiner();
        return;
      }
      const raccourci =
        (evenement.ctrlKey || evenement.metaKey) &&
        !evenement.altKey &&
        { b: "gras", i: "italique", u: "souligne" }[evenement.key.toLowerCase()];
      if (raccourci) {
        evenement.preventDefault();
        Atelier.formater(raccourci);
      }
    };
  },

  /** Valide le texte en cours d'écriture. */
  validerTexte() {
    const elementVu =
      Atelier.monte &&
      Atelier.tousLes(".atTxt", Atelier.dansAtelier("#atPage")).find(zoneTexte => zoneTexte.isContentEditable);
    Atelier.edition = null;
    if (!elementVu) return;
    const e = Atelier.elt(elementVu.dataset.id),
      zoneTexte = $(".t", elementVu);
    if (e && zoneTexte) {
      const morceaux = TexteRiche.lire(zoneTexte);
      while (morceaux.length && /\n$/.test(morceaux[morceaux.length - 1].texte)) {
        morceaux[morceaux.length - 1].texte = morceaux[morceaux.length - 1].texte.replace(/\n+$/, "");
        if (!morceaux[morceaux.length - 1].texte) morceaux.pop();
        else break;
      }
      TexteRiche.ranger(e, morceaux);
      if (!e.texte) {
        e.texte = "Texte";
        delete e.morceaux;
      }
    }
    elementVu.contentEditable = "false";
  },

  /* un lignage se remplit comme sur les tableaux : on touche une ligne et on écrit dessus en cursive */
  ecrireLigne(e, k) {
    Atelier.validerLigne();
    k = Math.max(0, Math.min(Atelier.nbLignes(e) - 1, k));
    const pasLigne = e.pas,
      i = document.createElement("input");
    i.className = "atSaisieL champBrut";
    i.value = e.lignes?.[k]?.texte || "";
    i.dataset.id = e.id;
    i.dataset.k = k;
    i.setAttribute("autocapitalize", "off");
    i.setAttribute("autocorrect", "off");
    i.spellcheck = false;
    i.setAttribute("aria-label", "Ligne " + (k + 1));
    i.style.cssText = `left:${e.x}mm;top:${e.y + 4 * k * pasLigne}mm;width:${e.w}mm;height:${4 * pasLigne}mm;font-size:${pasLigne / Atelier.ratioX}mm;padding:0 0 0 ${4 * pasLigne + 1}mm`;
    i.onkeydown = evenement => {
      if (evenement.key === "Enter") {
        evenement.preventDefault();
        const aSuivante = k + 1 < Atelier.nbLignes(e);
        Atelier.validerLigne();
        Atelier.dessiner();
        if (aSuivante) Atelier.ecrireLigne(e, k + 1);
      }
      if (evenement.key === "Escape") i.remove();
      evenement.stopPropagation();
    };
    i.onblur = () =>
      setTimeout(() => {
        if (i.isConnected) {
          Atelier.validerLigne();
          Atelier.dessiner();
        }
      }, 0);
    Atelier.dansAtelier("#atPage").append(i);
    i.focus();
  },

  /** Valide la ligne d'écriture en cours. */
  validerLigne() {
    const i = Atelier.monte && $(".atSaisieL", Atelier.dansAtelier("#atPage"));
    if (!i) return;
    const e = Atelier.elt(i.dataset.id);
    if (e) {
      if (i.dataset.r !== undefined) Atelier.ecrireDans(e, +i.dataset.r, +i.dataset.c, i.value);
      else Atelier.ligne(e, +i.dataset.k).texte = i.value;
    }
    i.remove();
  },

  /* un tableau se remplit sur la page : on touche une case et on écrit ; Entrée ou Tab passe à la case suivante */
  ecrireDans: (e, rangee, colonne, valeur) => {
    e.cases ||= [];
    while (e.cases.length <= rangee) e.cases.push([]);
    const ligne = e.cases[rangee];
    while (ligne.length <= colonne) ligne.push("");
    ligne[colonne] = valeur;
  },

  /** Ouvre l'écriture dans une case du tableau. */
  ecrireCase(e, rangee, colonne) {
    // ce qui s'écrivait ailleurs est validé d'abord ; la case visée est ramenée dans le tableau
    Atelier.validerLigne();
    rangee = Atelier.bornes(rangee, 0, e.lignes - 1);
    colonne = Atelier.bornes(colonne, 0, e.colonnes - 1);
    const x = Atelier.colsTab(e),
      hauteurLigne = e.h / e.lignes,
      i = document.createElement("input");
    Atelier.caseAct = { id: e.id, rangee: rangee, colonne: colonne };
    Atelier.majRuban();
    // la zone de saisie se pose sur la page, à la place exacte de la case, avec sa police, son fond et son alignement
    i.className = "atSaisieL atSaisieC champBrut";
    i.value = e.cases?.[rangee]?.[colonne] || "";
    i.dataset.id = e.id;
    i.dataset.r = rangee;
    i.dataset.c = colonne;
    i.spellcheck = false;
    i.setAttribute("aria-label", `Case ligne ${rangee + 1}, colonne ${colonne + 1}`);
    i.style.cssText =
      `left:${e.x + x[colonne]}mm;top:${e.y + rangee * hauteurLigne}mm;width:${x[colonne + 1] - x[colonne]}mm;height:${hauteurLigne}mm;font-size:${+e.taille || 12}pt;padding:0 ` +
      `1mm;text-align:${Atelier.alignCase(e, rangee, colonne)};background:${TexteRiche.couleur(e.fonds?.[rangee + "," + colonne]) || "white"}`;
    // Entrée ou Tab passe à la case suivante (Maj : la précédente) dans l'ordre de lecture ; Échap abandonne la saisie
    i.onkeydown = evenement => {
      if (evenement.key === "Enter" || evenement.key === "Tab") {
        evenement.preventDefault();
        const n = rangee * e.colonnes + colonne + (evenement.shiftKey ? -1 : 1),
          aSuivante = n >= 0 && n < e.lignes * e.colonnes;
        Atelier.validerLigne();
        Atelier.dessiner();
        if (aSuivante) Atelier.ecrireCase(e, Math.floor(n / e.colonnes), n % e.colonnes);
      }
      if (evenement.key === "Escape") i.remove();
      evenement.stopPropagation();
    };
    // quitter la case valide la saisie, sauf si le champ a déjà été retiré
    i.onblur = () =>
      setTimeout(() => {
        if (i.isConnected) {
          Atelier.validerLigne();
          Atelier.dessiner();
        }
      }, 0);
    // le texte de la case est sélectionné : écrire le remplace d'un coup
    Atelier.dansAtelier("#atPage").append(i);
    i.focus();
    i.select();
  },

  /* glisser une tuile de la palette jusqu'à la page (un simple clic insère à la suite) */
  palette(zone, attr, quoi) {
    zone.addEventListener("pointerdown", evenement => {
      const bouton = evenement.target.closest(`[${attr}]`);
      if (!bouton) return;
      const departX = evenement.clientX,
        departY = evenement.clientY;
      let fantome = null;
      /** Suit la souris pendant qu'on tire un élément de la palette. */
      const suivre = souris => {
        if (!fantome && Math.hypot(souris.clientX - departX, souris.clientY - departY) > 8) {
          fantome = document.createElement("div");
          fantome.className = "atFantome";
          fantome.textContent = bouton.title || bouton.textContent.trim();
          document.body.append(fantome);
        }
        if (fantome) {
          fantome.style.left = souris.clientX + "px";
          fantome.style.top = souris.clientY + "px";
        }
      };
      /** Pose l'élément tiré de la palette. */
      const fin = souris => {
        removeEventListener("pointermove", suivre);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        const [type, plus] = quoi(bouton),
          poser = endroit => (type === "image" ? Atelier.choisirImage(endroit) : Atelier.inserer(type, plus, endroit));
        if (!fantome) return souris.type === "pointerup" ? poser(null) : 0;
        fantome.remove();
        const endroit = Atelier.pointPage(souris);
        if (souris.type === "pointerup" && endroit) poser(endroit);
      };
      addEventListener("pointermove", suivre);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
    });
  },

  /* ---------- images : un fichier choisi, collé ou déposé ; réduit pour rester léger, gardé dans la fiche ---------- */
  choisirImage(endroit = null) {
    Atelier.ouImage = endroit;
    const i = Atelier.dansAtelier("#atFichier");
    i.value = "";
    i.click();
  },

  /** Ajoute une image à la page (réduite si elle est trop grande). */
  ajouterImage(fichier, endroit = null) {
    return new Promise(resoudre => {
      if (!fichier || !/^image\//.test(fichier.type || "image/")) return resoudre(false);
      const url = URL.createObjectURL(fichier),
        image = new Image();
      image.onload = () => {
        const MAX = 1400,
          k = Math.min(1, MAX / Math.max(image.naturalWidth, image.naturalHeight)),
          w = Math.max(1, Math.round(image.naturalWidth * k)),
          h = Math.max(1, Math.round(image.naturalHeight * k));
        const toile = document.createElement("canvas");
        toile.width = w;
        toile.height = h;
        const x = toile.getContext("2d"),
          photo = /jpe?g|heic|heif/i.test(fichier.type || "");
        if (photo) {
          x.fillStyle = "#fff";
          x.fillRect(0, 0, w, h);
        }
        x.drawImage(image, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const src = toile.toDataURL(photo ? "image/jpeg" : "image/png", 0.88),
          socle = Atelier.socle(),
          larg = Math.min(socle.W / 2, Math.max(16, Atelier.cranT(image.naturalWidth / Atelier.PX)));
        Atelier.inserer("image", { src, ratio: w / h, w: larg, h: larg / (w / h) }, endroit);
        resoudre(true);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        toast("Cette image n'a pas pu être lue.", "warn");
        resoudre(false);
      };
      image.src = url;
    });
  },

  /** Colle l'image du presse-papiers. */
  async collerImage() {
    try {
      for (const item of await navigator.clipboard.read()) {
        const typeImage = item.types.find(typeDuContenu => /^image\//.test(typeDuContenu));
        if (typeImage)
          return Atelier.ajouterImage(new File([await item.getType(typeImage)], "image", { type: typeImage }));
      }
      toast("Le presse-papiers ne contient pas d'image.");
    } catch (e) {
      toast("Collage refusé par le navigateur : utilisez Ctrl ou Cmd + V, ou « Choisir une image… ».", "warn");
    }
  },

  /** Accepte les images déposées sur la scène. */
  brancherDepot() {
    const scene = Atelier.dansAtelier("#atScene"),
      aImg = evenement => [...(evenement.dataTransfer?.types || [])].includes("Files");
    scene.addEventListener("dragover", evenement => {
      if (aImg(evenement)) {
        evenement.preventDefault();
        scene.classList.add("depot");
      }
    });
    scene.addEventListener("dragleave", () => scene.classList.remove("depot"));
    scene.addEventListener("drop", async evenement => {
      if (!aImg(evenement)) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      scene.classList.remove("depot");
      let endroit = Atelier.pointPage(evenement);
      for (const fichier of [...evenement.dataTransfer.files].filter(fichierDepose =>
        /^image\//.test(fichierDepose.type)
      )) {
        await Atelier.ajouterImage(fichier, endroit);
        if (endroit) endroit = { x: endroit.x + 8, y: endroit.y + 8 };
      }
    });
  },
});
