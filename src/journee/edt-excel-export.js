/* L'emploi du temps vers Excel : le classeur du modèle de Glacis rempli avec l'emploi du temps (colonnes des niveaux de
   la classe comprises), rangé dans le dossier ou téléchargé ; et le fichier du dossier adapté aux niveaux de la classe.
   Couche : fonctions (journee/). Partie de EdtXlsx (edt-excel.js), ajoutée par EdtXlsx.declarerPartie ; emploie le
     modèle (edt-modele.js), les résultats (Xlsx : noms des colonnes d'Excel) et le socle (Zip, lireZip, cheminsXlsx).
   Données : écrit reglages/emploi-du-temps.xlsx dans le dossier de la classe (exporter ; adapter aux niveaux : EdtNiveaux) ;
     lit l'emploi du temps (Store « edt »).
   Accroches : écoute « classe:niveaux » (eleves/classe.js : les niveaux de la classe ont changé → EdtNiveaux.majFichier).
   Pourquoi ainsi : l'export emploie l'adaptation aux niveaux (EdtNiveaux.adapter), qui emploie le fichier de l'emploi du
     temps (EdtXlsx.handle) : EdtNiveaux était dans configuration-classe.js, et les deux modules s'employaient l'un
     l'autre. Ici, l'export et l'adaptation sont ensemble ; la configuration de la classe les
     emploie sans être employée. L'écriture du XML des feuilles (cases, feuille remplie) est dans feuilles-excel-edt.js
     (décembre 2026). */
import { CONSTRUCTION } from "../coeur/construction.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { Dialogue } from "../coeur/dialogues.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { cheminsXlsx, indexDeColonne, lireZip } from "../coeur/xlsx-lecture.js";
import { Zip } from "../coeur/zip.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { EDT_XLSX } from "./edt-excel-lecture.js";
import { EDT_COULEURS, EDT_JOURS, EdtXlsx } from "./edt-excel.js";
import { EdtDonnees, matieresDeGlacis, trierPlan, typesActivites } from "./edt-modele.js";
import { adapterLesListes, ecrireCaseAvec, ecrireCaseXlsx, remplirFeuille, XL_NS } from "./feuilles-excel-edt.js";
import { pictogrammeChoisi } from "./pictogramme-du-creneau.js";
import { choixDePresence, presenceEnTexte } from "./presence-en-texte.js";
import { Xlsx } from "../resultats/resultats-excel.js";

/** @typedef {import("../coeur/xlsx-lecture.js").ArchiveZip} ArchiveZip */
/** @typedef {import("./edt-excel.js").EdtXlsxEntier} EdtXlsxEntier */
/** @typedef {import("./edt-excel.js").EmploiDuTemps} EmploiDuTemps */
/** @typedef {import("./feuilles-excel-edt.js").LigneAEcrire} LigneAEcrire */
/** Le classeur en cours d'adaptation aux niveaux : l'archive (zip), lire le XML (xml), l'écrire (S), le texte d'une case,
 *  le chemin d'une feuille par son nom, les niveaux en plus du premier (extra), la liste « Avec », les mots des
 *  en-têtes (lib), les feuilles réécrites (modifs, par chemin).
 *  @typedef {{zip: ArchiveZip, xml: function(string): Document, S: XMLSerializer, texte: function(Element): string,
 *    feuille: function(RegExp): (string|undefined), extra: string[], avecListe: string[], lib: Object<string, string>,
 *    modifs: Object<string, string>}} ClasseurAAdapter */
/** La première ligne d'une feuille en cours de changement : son document, la ligne, le style des en-têtes, s'il a
 *  changé, les colonnes ajoutées, la dernière colonne.
 *  @typedef {{doc: Document, row1: Element, style: ?string|undefined, change: boolean, ajout: number[], max: number}}
 *  FeuilleEnCours */
/** Un en-tête de la première ligne : sa case, son texte, sa colonne, s'il est une colonne d'un niveau (kind :
 *  « activite » ou « detail », colonneDeNiveau : le niveau), « Avec l'enseignant » ou « Niveau ».
 *  @typedef {{cellule: Element, texte: string, colonne: number, kind: ?string, colonneDeNiveau: ?string, avec: boolean, niveau: boolean}}
 *  EnteteDeColonne */
/** Les membres de EdtXlsx écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{modele: () => File, serie: (iso: string) => number,
 *    classeur: (e?: EmploiDuTemps, niveaux?: string[]) => Promise<Blob>,
 *    lignesClasseur: (e: EmploiDuTemps, niveaux: string[]) => {semaine: LigneAEcrire[], variantes: LigneAEcrire[],
 *      types: LigneAEcrire[]},
 *    exporter: () => Promise<boolean>, telecharger: () => Promise<void>}} MembresDeLExport */

const FICHIER_EXCEL_NON_ECRIT =
  "Le fichier Excel de l'emploi du temps n'a pas reçu les niveaux de la classe : il est sans doute ouvert ailleurs. Fermez-le, puis réessayez.";

/** Le fichier Excel de l'emploi du temps suit les niveaux de la classe : colonnes « Activité CE1 », « Détail CE1 »…
 *  pour chaque niveau en plus du premier, liste « Avec l'enseignant » (qui sert aussi à un seul niveau, pour ses moments en
 *  autonomie) ; les colonnes d'un niveau retiré sont mises de côté (« (non utilisé) … »), rien n'est effacé. */
const EdtNiveaux = {
  /** adapte un classeur (ArrayBuffer) aux niveaux ; rend {blob, change}
   *  @param {ArrayBuffer} buf @param {string[]} niveaux @returns {Promise<{change: boolean, blob?: Blob}>} */
  async adapter(buf, niveaux) {
    const zip = await lireZip(buf);
    const contexteXl = await this.contexte(zip, niveaux);
    /* feuilles « Semaine type » et « Variantes » : en-têtes des colonnes de niveau */
    for (const motif of [/semaine/, /variante/]) await this.adapterEntetes(contexteXl, motif);
    await this.adapterListes(contexteXl);
    if (!Object.keys(contexteXl.modifs).length) return { change: false };
    /** @type {Object<string, string | Uint8Array>} */
    const fichiers = {};
    for (const nom of zip.noms()) fichiers[nom] = contexteXl.modifs[nom] ?? (await zip.octets(nom));
    return {
      change: true,
      blob: new Blob([Zip.creer(fichiers)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    };
  },
  /* le classeur ouvert : lire le XML, le texte d'une case (chaînes partagées comprises), les feuilles par leur nom, les
     niveaux en plus du premier (extra), la liste « Avec », les feuilles réécrites (modifs) */
  /** @param {ArchiveZip} zip @param {string[]} niveaux @returns {Promise<ClasseurAAdapter>} */
  async contexte(zip, niveaux) {
    const lecteur = new DOMParser(),
      xml = (/** @type {string} */ source) => lecteur.parseFromString(source, "application/xml"),
      chemins = await cheminsXlsx(zip);
    const ssx = await zip.texte("xl/sharedStrings.xml");
    const partages = ssx
      ? [...xml(ssx).getElementsByTagName("si")].map(entree =>
          [...entree.getElementsByTagName("t")]
            .filter(noeud => /** @type {Element} */ (noeud.parentNode).localName !== "rPh")
            .map(noeud => noeud.textContent)
            .join("")
        )
      : [];
    /** Lit le texte d'une cellule. */
    const texte = (/** @type {Element} */ cellule) => {
      const type = cellule.getAttribute("t"),
        valeur = cellule.getElementsByTagName("v")[0]?.textContent;
      if (type === "s") return partages[+valeur] ?? "";
      if (type === "inlineStr") return [...cellule.getElementsByTagName("t")].map(noeud => noeud.textContent).join("");
      return valeur ?? "";
    };
    return {
      zip,
      xml,
      S: new XMLSerializer(),
      texte,
      feuille: (/** @type {RegExp} */ motif) =>
        chemins[/** @type {string} */ (Object.keys(chemins).find(cle => motif.test(texteDeRecherche(cle))))],
      extra: niveaux.slice(1),
      avecListe: choixDePresence(niveaux),
      lib: { activite: "Activité", detail: "Détail" },
      modifs: {},
    };
  },
  /* une feuille (trouvée par re) : ses en-têtes de niveau, « Avec l'enseignant » et « Niveau » suivent les niveaux de la
     classe ; une colonne ajoutée reçoit sa largeur */
  /** @param {ClasseurAAdapter} contexteXl @param {RegExp} motif */
  async adapterEntetes(contexteXl, motif) {
    const chemin = contexteXl.feuille(motif);
    if (!chemin) return;
    const doc = contexteXl.xml(/** @type {string} */ (await contexteXl.zip.texte(chemin))),
      row1 = [...doc.getElementsByTagName("row")].find(ligne => ligne.getAttribute("r") === "1");
    if (!row1) return;
    const cells = [...row1.getElementsByTagName("c")];
    const info = cells.map(cellule => {
      const texte = contexteXl.texte(cellule),
        trouve = texteDeRecherche(texte).match(/^(?:non utilise )?(activite|detail) (\S+)$/);
      return {
        cellule,
        texte,
        colonne: indexDeColonne(/** @type {string} */ (cellule.getAttribute("r"))),
        kind: trouve && NIVEAUX.includes(trouve[2].toUpperCase()) ? trouve[1] : null,
        colonneDeNiveau: trouve ? trouve[2].toUpperCase() : null,
        avec: /^(non utilise )?avec/.test(texteDeRecherche(texte)),
        niveau: /^(non utilise )?niveau/.test(texteDeRecherche(texte)),
      };
    });
    /* la feuille en cours de changement : sa première ligne, le style de ses en-têtes, sa dernière colonne, les
       colonnes ajoutées */
    /** @type {FeuilleEnCours} */
    const feuilleXml = {
      doc,
      row1,
      style: cells.find(cellule => cellule.getAttribute("s"))?.getAttribute("s"),
      change: false,
      ajout: [],
      max: Math.max(...info.map(entree => entree.colonne)),
    };
    this.entetesDesNiveaux(contexteXl, feuilleXml, info);
    this.colonneNiveau(contexteXl, feuilleXml, info);
    if (feuilleXml.ajout.length) this.elargir(feuilleXml);
    adapterLesListes(feuilleXml, contexteXl.avecListe, info.find(entree => entree.avec)?.colonne);
    if (feuilleXml.change) contexteXl.modifs[chemin] = contexteXl.S.serializeToString(doc);
  },
  /** une colonne ajoutée en fin de première ligne @param {FeuilleEnCours} feuilleXml @param {string} texte */
  nouvelleColonne(feuilleXml, texte) {
    feuilleXml.max++;
    const cellule = feuilleXml.doc.createElementNS(XL_NS, "c");
    cellule.setAttribute("r", Xlsx.colonne(feuilleXml.max) + "1");
    if (feuilleXml.style) cellule.setAttribute("s", feuilleXml.style);
    ecrireCaseXlsx(feuilleXml.doc, cellule, texte);
    feuilleXml.row1.append(cellule);
    feuilleXml.ajout.push(feuilleXml.max);
    feuilleXml.change = true;
  },
  /* « Activité CE1 », « Détail CE1 »… : renommées, mises de côté (« (non utilisé) ») ou ajoutées ; « Avec l'enseignant » */
  /** @param {ClasseurAAdapter} contexteXl @param {FeuilleEnCours} feuilleXml @param {EnteteDeColonne[]} info */
  entetesDesNiveaux(contexteXl, feuilleXml, info) {
    for (const colonne of info)
      if (colonne.kind) {
        const libelle = `${contexteXl.extra.includes(/** @type {string} */ (colonne.colonneDeNiveau)) ? "" : "(non utilisé) "}${contexteXl.lib[colonne.kind]} ${colonne.colonneDeNiveau}`;
        if (libelle !== colonne.texte) {
          ecrireCaseXlsx(feuilleXml.doc, colonne.cellule, libelle);
          feuilleXml.change = true;
        }
      }
    for (const niveau of contexteXl.extra)
      for (const k of ["activite", "detail"])
        if (!info.some(entree => entree.kind === k && entree.colonneDeNiveau === niveau))
          this.nouvelleColonne(feuilleXml, `${contexteXl.lib[k]} ${niveau}`);
    const avecNiv = info.find(entree => entree.avec),
      tav = "Avec l'enseignant";
    if (avecNiv) {
      if (avecNiv.texte !== tav) {
        ecrireCaseXlsx(feuilleXml.doc, avecNiv.cellule, tav);
        feuilleXml.change = true;
      }
    } else if (contexteXl.extra.length) this.nouvelleColonne(feuilleXml, tav);
  },
  /* colonne « Niveau » : une ligne pour un seul niveau peut avoir lieu en même temps qu'une autre, avec ses propres
     horaires ; ajoutée, elle reçoit sa liste de choix */
  /** @param {ClasseurAAdapter} contexteXl @param {FeuilleEnCours} feuilleXml @param {EnteteDeColonne[]} info */
  colonneNiveau(contexteXl, feuilleXml, info) {
    const colonneNiveau = info.find(entree => entree.niveau),
      tni = `${contexteXl.extra.length ? "" : "(non utilisé) "}Niveau (vide : toute la classe)`;
    if (colonneNiveau) {
      if (colonneNiveau.texte !== tni) {
        ecrireCaseXlsx(feuilleXml.doc, colonneNiveau.cellule, tni);
        feuilleXml.change = true;
      }
    } else if (contexteXl.extra.length) {
      this.nouvelleColonne(feuilleXml, tni);
      this.listeDeChoix(feuilleXml.doc, Xlsx.colonne(feuilleXml.max));
    }
  },
  /** la liste de choix d'une colonne (lignes 2 à 400), prise dans la feuille « Listes »
   *  @param {Document} doc @param {string} valeursListe la lettre de la colonne */
  listeDeChoix(doc, valeursListe) {
    let dvs = doc.getElementsByTagName("dataValidations")[0];
    if (!dvs) {
      dvs = doc.createElementNS(XL_NS, "dataValidations");
      const apres = [
        "hyperlinks",
        "printOptions",
        "pageMargins",
        "pageSetup",
        "headerFooter",
        "drawing",
        "legacyDrawing",
        "tableParts",
        "extLst",
      ]
        .map(balise => doc.getElementsByTagName(balise)[0])
        .find(Boolean);
      doc.documentElement.insertBefore(dvs, apres || null);
    }
    const validation = doc.createElementNS(XL_NS, "dataValidation");
    validation.setAttribute("type", "list");
    validation.setAttribute("allowBlank", "1");
    validation.setAttribute("sqref", `${valeursListe}2:${valeursListe}400`);
    const formule = doc.createElementNS(XL_NS, "formula1");
    formule.textContent = "Listes!$G$2:$G$4";
    validation.append(formule);
    dvs.append(validation);
    // setAttribute écrit le nombre en texte
    dvs.setAttribute(
      "count",
      /** @type {string} */ (/** @type {unknown} */ (dvs.getElementsByTagName("dataValidation").length))
    );
  },
  /** les colonnes ajoutées : leur largeur, la portée de la première ligne et de la feuille
   *  @param {FeuilleEnCours} feuilleXml */
  elargir(feuilleXml) {
    const { doc, row1, max } = feuilleXml;
    if (row1.getAttribute("spans")) row1.setAttribute("spans", `1:${max + 1}`);
    let colonnes = doc.getElementsByTagName("cols")[0];
    const donneesFeuille = doc.getElementsByTagName("sheetData")[0];
    if (!colonnes) {
      colonnes = doc.createElementNS(XL_NS, "cols");
      /** @type {Node} */ (donneesFeuille.parentNode).insertBefore(colonnes, donneesFeuille);
    }
    feuilleXml.ajout.forEach(ajout => {
      const colonneXml = doc.createElementNS(XL_NS, "col");
      colonneXml.setAttribute("min", /** @type {string} */ (/** @type {unknown} */ (ajout + 1)));
      colonneXml.setAttribute("max", /** @type {string} */ (/** @type {unknown} */ (ajout + 1)));
      colonneXml.setAttribute("width", "28");
      colonneXml.setAttribute("customWidth", "1");
      colonnes.append(colonneXml);
    });
    const dim = doc.getElementsByTagName("dimension")[0],
      trouve = /** @type {{getAttribute(nom: string): string}|undefined} */ (dim)
        ?.getAttribute("ref")
        .match(/^([A-Z]+\d+):([A-Z]+)(\d+)$/);
    const [, premiere, derniere, ligne] = trouve || [];
    if (derniere && indexDeColonne(derniere) < max) dim.setAttribute("ref", `${premiere}:${Xlsx.colonne(max)}${ligne}`);
  },
  /** feuille « Listes » : la liste « Avec » (colonne titrée « Avec ») suit les niveaux
   *  @param {ClasseurAAdapter} contexteXl */
  async adapterListes(contexteXl) {
    const chL = contexteXl.feuille(/^listes?$/);
    if (!chL) return;
    // lire la feuille « Listes » et trouver la colonne titrée « Avec » ; sans elle, rien à adapter
    const doc = contexteXl.xml(/** @type {string} */ (await contexteXl.zip.texte(chL))),
      rows = [...doc.getElementsByTagName("row")],
      row1 = rows.find(ligne => ligne.getAttribute("r") === "1");
    const celluleA =
      row1 &&
      [...row1.getElementsByTagName("c")].find(cellule => texteDeRecherche(contexteXl.texte(cellule)) === "avec");
    if (!celluleA) return;
    const lettreCol = /** @type {string} */ (celluleA.getAttribute("r")).replace(/\d+/g, ""),
      k = indexDeColonne(lettreCol),
      donneesFeuille = doc.getElementsByTagName("sheetData")[0];
    // lignes 2 à 12 de la colonne « Avec » : une valeur de la liste par case, case créée au besoin, retirée si la liste est plus courte
    let change = false;
    for (let numero = 2; numero <= 12; numero++)
      if (ecrireCaseAvec(contexteXl, doc, donneesFeuille, numero, lettreCol, k)) change = true;
    // la feuille n'est réécrite que si une case a vraiment changé
    if (change) contexteXl.modifs[chL] = contexteXl.S.serializeToString(doc);
  },
  /** adapte le fichier du dossier (s'il existe) ; rend "absent", "ok", "maj" ou "bloque"
     (illisible, ou ouvert ailleurs et laissé tel quel) @returns {Promise<"absent" | "ok" | "maj" | "bloque">} */
  async majFichier(niveaux = niveauxClasse()) {
    const h = await EdtXlsx.handle();
    if (!h) return "absent";
    let resultat;
    try {
      resultat = await this.adapter(await (await h.getFile()).arrayBuffer(), niveaux);
    } catch (err) {
      console.warn("emploi du temps", err);
      JournalErreurs.rattrapee(err, "emploi du temps : lecture du fichier Excel");
      toast(`Fichier Excel de l'emploi du temps non adapté (${/** @type {Error} */ (err).message}).`, "warn");
      return "bloque";
    }
    if (!resultat.change) return "ok";
    try {
      const w = await h.createWritable();
      await w.write(/** @type {Blob} */ (resultat.blob));
      await w.close();
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "emploi du temps : écriture du fichier Excel");
      // une fenêtre déjà ouverte garde sa place, et ce qu'on y écrit : le message en bas de l'écran suffit alors
      if (!Dialogue.fermer && (await DialogueProtege.confirmer(FICHIER_EXCEL_NON_ECRIT, { ok: "Réessayer" })))
        return this.majFichier(); // les niveaux de maintenant : ils ont pu changer pendant la question
      toast(
        "Le fichier Excel de l'emploi du temps garde ses anciens niveaux. Fermez-le, puis choisissez de nouveau les niveaux dans « Élèves de la classe ».",
        "warn",
        12000
      );
      return "bloque";
    }
    return "maj";
  },
};

/** L'export de l'emploi du temps (membres de EdtXlsx) ; « satisfies » vérifie les membres, et leur « this » est
 *  EdtXlsx entier. */
EdtXlsx.declarerPartie(
  /** @satisfies {MembresDeLExport & ThisType<EdtXlsxEntier>} */ ({
    /** Décode le modèle Excel intégré à l'application. */
    modele() {
      const binaire = atob(CONSTRUCTION.modeleEdtXlsx), // modèle de vendor/modeles, reçu à la construction (coeur/construction.js)
        octets = new Uint8Array(binaire.length);
      for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
      return new File([octets], EDT_XLSX, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
    },
    serie(iso) {
      const [annee, mois, jourNum] = iso.split("-").map(Number);
      return Math.round((Date.UTC(annee, mois - 1, jourNum) - Date.UTC(1899, 11, 30)) / 864e5);
    },
    /* le classeur du modèle (Mode d'emploi, listes déroulantes) rempli avec l'emploi du temps e, colonnes des niveaux comprises */
    async classeur(e = /** @type {EmploiDuTemps} */ (Store.get("edt")), niveaux = niveauxClasse()) {
      let buf = await this.modele().arrayBuffer();
      const adapte = await EdtNiveaux.adapter(buf, niveaux);
      if (adapte.change) buf = await /** @type {Blob} */ (adapte.blob).arrayBuffer();
      const zip = await lireZip(buf),
        chemins = await cheminsXlsx(zip),
        lecteur = new DOMParser(),
        serialiseur = new XMLSerializer();
      const feuille = (/** @type {RegExp} */ motif) =>
        chemins[/** @type {string} */ (Object.keys(chemins).find(cle => motif.test(texteDeRecherche(cle))))];
      const { semaine, variantes, types } = this.lignesClasseur(e, niveaux);
      /* le classeur ouvert : son zip, ses feuilles (feuille), de quoi lire et écrire le XML, les feuilles réécrites */
      const contexte = /** @type {import("./feuilles-excel-edt.js").ClasseurEnCours} */ ({
        zip,
        feuille,
        P: lecteur,
        S: serialiseur,
        modifs: {},
      });
      await remplirFeuille(contexte, /semaine/, semaine);
      await remplirFeuille(contexte, /variante/, variantes);
      await remplirFeuille(contexte, /^types?\b/, types);
      /** @type {Object<string, string | Uint8Array>} */
      const fichiers = {};
      for (const nom of zip.noms()) fichiers[nom] = contexte.modifs[nom] ?? (await zip.octets(nom));
      return new Blob([Zip.creer(fichiers)], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
    },
    /* les lignes des trois feuilles : la semaine type, les périodes particulières, les types d'activités */
    lignesClasseur(e, niveaux) {
      const typesActivite = typesActivites(),
        extra = niveaux.slice(1);
      /** Prépare une ligne de la feuille à partir d'un créneau. */
      const ligne = (/** @type {import("./edt-modele.js").CreneauDuPlan} */ creneau) => {
        const ligneObj = /** @type {Object<string, string>} */ ({
          debut: creneau.debut,
          fin: creneau.fin,
          activite: creneau.titre,
          type: creneau.type ? typesActivite[creneau.type]?.nom || creneau.type : "",
          icone: pictogrammeChoisi(creneau),
          detail: creneau.detail || "",
          avec: presenceEnTexte(creneau, niveaux),
          niveau: creneau.niveau || "",
        });
        for (const niveau of extra) {
          const x = creneau.variantesParNiveau?.[niveau];
          if (x) {
            ligneObj["activite " + texteDeRecherche(niveau)] = x.titre || "";
            ligneObj["detail " + texteDeRecherche(niveau)] = x.detail || "";
          }
        }
        return ligneObj;
      };
      const semaine = EDT_JOURS.flatMap(j =>
        trierPlan(e.jours?.[j] || []).map(creneau => ({ jour: j, ...ligne(creneau) }))
      );
      const variantes = (e.variantes || []).flatMap(
        (/** @type {import("./edt-modele.js").PeriodeParticuliere} */ variante) =>
          variante.creneaux.map(creneau => ({
            active: "oui",
            variante: variante.nom,
            du: this.serie(variante.du),
            au: this.serie(variante.au),
            jour: variante.jour === "tous" ? "tous les jours" : variante.jour,
            portee: variante.portee === "journee" ? "journée entière" : "créneaux concernés",
            ...ligne(creneau),
          }))
      );
      const nomCouleur = (/** @type {string} */ couleurNom) =>
        Object.entries(EDT_COULEURS).find(([, x]) => x === String(couleurNom).toLowerCase())?.[0] || couleurNom;
      const types = Object.entries(typesActivite).map(([cle, typeInfo]) => ({
        type: typeInfo.nom,
        couleur: nomCouleur((e.types?.[cle] ?? matieresDeGlacis()[cle])?.couleur ?? ""),
        icone: typeInfo.icone,
      }));
      return { semaine, variantes, types };
    },

    /* « Exporter vers Excel » : dans « Glacis/reglages » (sans dossier : téléchargé). Un fichier modifié hors de Glacis depuis
     le dernier import ou export n'est remplacé qu'après accord. Rend true si le fichier est écrit. */
    async exporter() {
      // sans dossier connecté, le fichier est téléchargé au lieu d'être écrit
      if (!Store.dir) {
        await this.telecharger();
        return true;
      }
      // ne pas écraser sans prévenir un fichier modifié hors de Glacis depuis le dernier import ou export
      const e = Store.get("edt"),
        handleAncien = await this.handle(),
        fichierAncien = handleAncien ? await handleAncien.getFile().catch(() => null) : null,
        sig = e.fichier;
      if (
        fichierAncien?.size &&
        !(sig && sig.modif === fichierAncien.lastModified && sig.taille === fichierAncien.size) &&
        !(await DialogueProtege.confirmer(
          `Le fichier « reglages/${EDT_XLSX} » a été modifié ${esc(this.quand(fichierAncien.lastModified))}, ` +
            `depuis le dernier import ou export. L'exporter le remplacera par l'emploi du temps de Glacis. ` +
            `Pour garder ses changements, utilisez d'abord « Importer depuis Excel… ».`,
          { ok: "Remplacer le fichier", danger: true }
        ))
      )
        return false;
      // fabriquer le classeur, puis l'écrire dans reglages/
      const blob = await this.classeur(),
        h = handleAncien || (await this.handle(true));
      if (!h) {
        toast("Impossible d'écrire le fichier Excel dans le dossier.", "warn");
        return false;
      }
      try {
        const w = await h.createWritable();
        await w.write(blob);
        await w.close();
      } catch {
        toast(
          `Le fichier « reglages/${EDT_XLSX} » est ouvert ailleurs : fermez-le, puis exportez de nouveau.`,
          "warn",
          9000
        );
        return false;
      }
      // noter date et taille du fichier écrit : au prochain export, un écart signalera qu'il a été modifié depuis
      const fichier = await h.getFile();
      EdtDonnees.ecrireEdt(
        {
          ...structuredClone(Store.get("edt")),
          fichier: { nom: EDT_XLSX, modif: fichier.lastModified, taille: fichier.size },
          exporte: new Date().toISOString(),
        },
        { technique: true }
      );
      return true;
    },
    /** Télécharge le classeur Excel. */
    async telecharger() {
      telechargerFichier(await this.classeur(), EDT_XLSX);
    },
  })
);

/* les niveaux de la classe viennent de changer (Réglages › Classe, eleves/classe.js) : le fichier Excel de l'emploi du
   temps les suit (eleves/classe.js n'appelle pas EdtNiveaux.majFichier) */
Crochets.sur("classe:niveaux", () => EdtNiveaux.majFichier());

export { EdtNiveaux };
