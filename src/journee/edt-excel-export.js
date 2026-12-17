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
     emploie sans être employée. */
import { CONSTRUCTION } from "../coeur/construction.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { el, esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { cheminsXlsx, indexDeColonne, lireZip } from "../coeur/xlsx-lecture.js";
import { Zip } from "../coeur/zip.js";
import { NIVEAUX, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { EDT_COULEURS, EDT_JOURS, EDT_XLSX, EdtXlsx } from "./edt-excel.js";
import { EdtDonnees, trierPlan, typesActivites } from "./edt-modele.js";
import { Xlsx } from "../resultats/resultats-excel.js";

/* l'espace de noms des feuilles Excel (SpreadsheetML) */
const XL_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
/* une case remplacée par un texte écrit dans la case même (inlineStr) */
function ecrireCaseXlsx(doc, cellule, texte) {
  while (cellule.firstChild) cellule.removeChild(cellule.firstChild);
  cellule.setAttribute("t", "inlineStr");
  const noeudIs = doc.createElementNS(XL_NS, "is"),
    noeudTexte = doc.createElementNS(XL_NS, "t");
  noeudTexte.textContent = texte;
  noeudIs.append(noeudTexte);
  cellule.append(noeudIs);
}
/* une case de la colonne « Avec » de la feuille « Listes » (ligne numero) : écrite avec la valeur voulue, créée au
   besoin, retirée si la liste est plus courte ; rend vrai si la feuille change */
function ecrireCaseAvec(contexteXl, doc, donneesFeuille, numero, lettreCol, k) {
  const voulu = contexteXl.avecListe[numero - 2] || "";
  let ligne = [...donneesFeuille.getElementsByTagName("row")].find(ligneXml => +ligneXml.getAttribute("r") === numero);
  if (!ligne) {
    if (!voulu) return false;
    ligne = doc.createElementNS(XL_NS, "row");
    ligne.setAttribute("r", numero);
    const ligneSuivante = [...donneesFeuille.getElementsByTagName("row")].find(
      ligneXml => +ligneXml.getAttribute("r") > numero
    );
    donneesFeuille.insertBefore(ligne, ligneSuivante || null);
  }
  let cellule = [...ligne.getElementsByTagName("c")].find(
    celluleXml => indexDeColonne(celluleXml.getAttribute("r")) === k
  );
  if (!voulu) {
    if (cellule) {
      ligne.removeChild(cellule);
      return true;
    }
    return false;
  }
  if (!cellule) {
    cellule = doc.createElementNS(XL_NS, "c");
    cellule.setAttribute("r", lettreCol + numero);
    const celluleSuivante = [...ligne.getElementsByTagName("c")].find(
      celluleXml => indexDeColonne(celluleXml.getAttribute("r")) > k
    );
    ligne.insertBefore(cellule, celluleSuivante || null);
  }
  if (contexteXl.texte(cellule) !== voulu) {
    ecrireCaseXlsx(doc, cellule, voulu);
    return true;
  }
  return false;
}
/** Le fichier Excel de l'emploi du temps suit les niveaux de la classe : colonnes « Activité CE1 », « Détail CE1 »…
 *  pour chaque niveau en plus du premier, liste « Avec l'enseignant » ; les colonnes d'un niveau retiré sont mises de
 *  côté (« (non utilisé) … »), rien n'est effacé. */
const EdtNiveaux = {
  /* adapte un classeur (ArrayBuffer) aux niveaux ; rend {blob, change} */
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
  async contexte(zip, niveaux) {
    const lecteur = new DOMParser(),
      xml = source => lecteur.parseFromString(source, "application/xml"),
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
    const texte = cellule => {
      const type = cellule.getAttribute("t"),
        valeur = cellule.getElementsByTagName("v")[0]?.textContent;
      if (type === "s") return partages[+valeur] ?? "";
      if (type === "inlineStr") return [...cellule.getElementsByTagName("t")].map(noeud => noeud.textContent).join("");
      return valeur ?? "";
    };
    return {
      z: zip,
      xml,
      S: new XMLSerializer(),
      texte,
      feuille: motif => chemins[Object.keys(chemins).find(cle => motif.test(texteDeRecherche(cle)))],
      extra: niveaux.slice(1),
      avecListe: [...niveaux, niveaux.length === 2 ? "les deux" : "tous"],
      lib: { activite: "Activité", detail: "Détail" },
      modifs: {},
    };
  },
  /* une feuille (trouvée par re) : ses en-têtes de niveau, « Avec l'enseignant » et « Niveau » suivent les niveaux de la
     classe ; une colonne ajoutée reçoit sa largeur */
  async adapterEntetes(contexteXl, motif) {
    const chemin = contexteXl.feuille(motif);
    if (!chemin) return;
    const doc = contexteXl.xml(await contexteXl.z.texte(chemin)),
      row1 = [...doc.getElementsByTagName("row")].find(ligne => ligne.getAttribute("r") === "1");
    if (!row1) return;
    const cells = [...row1.getElementsByTagName("c")];
    /* la feuille en cours de changement : sa première ligne, le style de ses en-têtes, sa dernière colonne, les
       colonnes ajoutées */
    const feuilleXml = {
      doc,
      row1,
      style: cells.find(cellule => cellule.getAttribute("s"))?.getAttribute("s"),
      change: false,
      ajout: [],
      max: 0,
    };
    const info = cells.map(cellule => {
      const texte = contexteXl.texte(cellule),
        trouve = texteDeRecherche(texte).match(/^(?:non utilise )?(activite|detail) (\S+)$/);
      return {
        c: cellule,
        t: texte,
        col: indexDeColonne(cellule.getAttribute("r")),
        kind: trouve && NIVEAUX.includes(trouve[2].toUpperCase()) ? trouve[1] : null,
        niv: trouve ? trouve[2].toUpperCase() : null,
        avec: /^(non utilise )?avec/.test(texteDeRecherche(texte)),
        niveau: /^(non utilise )?niveau/.test(texteDeRecherche(texte)),
      };
    });
    feuilleXml.max = Math.max(...info.map(entree => entree.col));
    this.entetesDesNiveaux(contexteXl, feuilleXml, info);
    this.colonneNiveau(contexteXl, feuilleXml, info);
    if (feuilleXml.ajout.length) this.elargir(feuilleXml);
    let xmlTexte = contexteXl.S.serializeToString(doc);
    const xmlCorrige = xmlTexte.replace(/(Listes!\$G\$2:\$G\$)\d+/g, `$1${1 + contexteXl.avecListe.length}`);
    if (xmlCorrige !== xmlTexte || feuilleXml.change) contexteXl.modifs[chemin] = xmlCorrige;
  },
  /* une colonne ajoutée en fin de première ligne */
  nouvelleColonne(feuilleXml, texte) {
    feuilleXml.max++;
    const cellule = feuilleXml.doc.createElementNS(XL_NS, "c");
    cellule.setAttribute("r", Xlsx.col(feuilleXml.max) + "1");
    if (feuilleXml.style) cellule.setAttribute("s", feuilleXml.style);
    ecrireCaseXlsx(feuilleXml.doc, cellule, texte);
    feuilleXml.row1.append(cellule);
    feuilleXml.ajout.push(feuilleXml.max);
    feuilleXml.change = true;
  },
  /* « Activité CE1 », « Détail CE1 »… : renommées, mises de côté (« (non utilisé) ») ou ajoutées ; « Avec l'enseignant » */
  entetesDesNiveaux(contexteXl, feuilleXml, info) {
    for (const x of info)
      if (x.kind) {
        const libelle = `${contexteXl.extra.includes(x.niv) ? "" : "(non utilisé) "}${contexteXl.lib[x.kind]} ${x.niv}`;
        if (libelle !== x.t) {
          ecrireCaseXlsx(feuilleXml.doc, x.c, libelle);
          feuilleXml.change = true;
        }
      }
    for (const niveau of contexteXl.extra)
      for (const k of ["activite", "detail"])
        if (!info.some(entree => entree.kind === k && entree.niv === niveau))
          this.nouvelleColonne(feuilleXml, `${contexteXl.lib[k]} ${niveau}`);
    const avecNiv = info.find(entree => entree.avec),
      tav = `${contexteXl.extra.length ? "" : "(non utilisé) "}Avec l'enseignant`;
    if (avecNiv) {
      if (avecNiv.t !== tav) {
        ecrireCaseXlsx(feuilleXml.doc, avecNiv.c, tav);
        feuilleXml.change = true;
      }
    } else if (contexteXl.extra.length) this.nouvelleColonne(feuilleXml, tav);
  },
  /* colonne « Niveau » : une ligne pour un seul niveau peut avoir lieu en même temps qu'une autre, avec ses propres
     horaires ; ajoutée, elle reçoit sa liste de choix */
  colonneNiveau(contexteXl, feuilleXml, info) {
    const colonneNiveau = info.find(entree => entree.niveau),
      tni = `${contexteXl.extra.length ? "" : "(non utilisé) "}Niveau (vide : toute la classe)`;
    if (colonneNiveau) {
      if (colonneNiveau.t !== tni) {
        ecrireCaseXlsx(feuilleXml.doc, colonneNiveau.c, tni);
        feuilleXml.change = true;
      }
    } else if (contexteXl.extra.length) {
      this.nouvelleColonne(feuilleXml, tni);
      this.listeDeChoix(feuilleXml.doc, Xlsx.col(feuilleXml.max));
    }
  },
  /* la liste de choix d'une colonne (lignes 2 à 400), prise dans la feuille « Listes » */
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
    dvs.setAttribute("count", dvs.getElementsByTagName("dataValidation").length);
  },
  /* les colonnes ajoutées : leur largeur, la portée de la première ligne et de la feuille */
  elargir(feuilleXml) {
    const { doc, row1, max } = feuilleXml;
    if (row1.getAttribute("spans")) row1.setAttribute("spans", `1:${max + 1}`);
    let colonnes = doc.getElementsByTagName("cols")[0];
    const donneesFeuille = doc.getElementsByTagName("sheetData")[0];
    if (!colonnes) {
      colonnes = doc.createElementNS(XL_NS, "cols");
      donneesFeuille.parentNode.insertBefore(colonnes, donneesFeuille);
    }
    feuilleXml.ajout.forEach(ajout => {
      const e = doc.createElementNS(XL_NS, "col");
      e.setAttribute("min", ajout + 1);
      e.setAttribute("max", ajout + 1);
      e.setAttribute("width", "28");
      e.setAttribute("customWidth", "1");
      colonnes.append(e);
    });
    const dim = doc.getElementsByTagName("dimension")[0],
      trouve = dim?.getAttribute("ref").match(/^([A-Z]+\d+):([A-Z]+)(\d+)$/);
    if (trouve && indexDeColonne(trouve[2]) < max) dim.setAttribute("ref", `${trouve[1]}:${Xlsx.col(max)}${trouve[3]}`);
  },
  /* feuille « Listes » : la liste « Avec » (colonne titrée « Avec ») suit les niveaux */
  async adapterListes(contexteXl) {
    const chL = contexteXl.feuille(/^listes?$/);
    if (!chL) return;
    // lire la feuille « Listes » et trouver la colonne titrée « Avec » ; sans elle, rien à adapter
    const doc = contexteXl.xml(await contexteXl.z.texte(chL)),
      rows = [...doc.getElementsByTagName("row")],
      row1 = rows.find(ligne => ligne.getAttribute("r") === "1");
    const celluleA =
      row1 &&
      [...row1.getElementsByTagName("c")].find(cellule => texteDeRecherche(contexteXl.texte(cellule)) === "avec");
    if (!celluleA) return;
    const lettreCol = celluleA.getAttribute("r").replace(/\d+/g, ""),
      k = indexDeColonne(lettreCol),
      donneesFeuille = doc.getElementsByTagName("sheetData")[0];
    // lignes 2 à 12 de la colonne « Avec » : une valeur de la liste par case, case créée au besoin, retirée si la liste est plus courte
    let change = false;
    for (let numero = 2; numero <= 12; numero++)
      if (ecrireCaseAvec(contexteXl, doc, donneesFeuille, numero, lettreCol, k)) change = true;
    // la feuille n'est réécrite que si une case a vraiment changé
    if (change) contexteXl.modifs[chL] = contexteXl.S.serializeToString(doc);
  },
  /* adapte le fichier du dossier (s'il existe) ; rend "absent", "ok", "maj" ou "bloque" */
  async majFichier(niveaux = niveauxClasse()) {
    const h = await EdtXlsx.handle();
    if (!h) return "absent";
    let resultat;
    try {
      resultat = await this.adapter(await (await h.getFile()).arrayBuffer(), niveaux);
    } catch (err) {
      console.warn("emploi du temps", err);
      JournalErreurs.rattrapee(err, "emploi du temps : lecture du fichier Excel");
      toast(`Fichier Excel de l'emploi du temps non adapté (${esc(err.message)}).`, "warn");
      return "bloque";
    }
    if (!resultat.change) return "ok";
    try {
      const w = await h.createWritable();
      await w.write(resultat.blob);
      await w.close();
    } catch {
      toast(
        "Le fichier Excel de l'emploi du temps est ouvert ailleurs : fermez-le, puis « Adapter le fichier aux niveaux » dans les Réglages.",
        "warn",
        9000
      );
      return "bloque";
    }
    return "maj";
  },
};

EdtXlsx.declarerPartie({
  /** Décode le modèle Excel intégré à l'application. */
  modele() {
    const binaire = atob(CONSTRUCTION.modeleEdtXlsx), // modèle de vendor/modeles, reçu à la construction (coeur/construction.js)
      octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
    return new File([octets], EDT_XLSX, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  },
  serie(iso) {
    const [y, mois, jourNum] = iso.split("-").map(Number);
    return Math.round((Date.UTC(y, mois - 1, jourNum) - Date.UTC(1899, 11, 30)) / 864e5);
  },
  /* le classeur du modèle (Mode d'emploi, listes déroulantes) rempli avec l'emploi du temps e, colonnes des niveaux comprises */
  async classeur(e = Store.get("edt"), niveaux = niveauxClasse()) {
    let buf = await this.modele().arrayBuffer();
    const adapte = await EdtNiveaux.adapter(buf, niveaux);
    if (adapte.change) buf = await adapte.blob.arrayBuffer();
    const zip = await lireZip(buf),
      chemins = await cheminsXlsx(zip),
      lecteur = new DOMParser(),
      serialiseur = new XMLSerializer();
    const feuille = motif => chemins[Object.keys(chemins).find(cle => motif.test(texteDeRecherche(cle)))];
    const { semaine, variantes, types } = this.lignesClasseur(e, niveaux);
    /* le classeur ouvert : son zip, ses feuilles (feuille), de quoi lire et écrire le XML, les feuilles réécrites */
    const contexte = { z: zip, feuille, P: lecteur, S: serialiseur, modifs: {} };
    await this.remplirFeuille(contexte, /semaine/, semaine);
    await this.remplirFeuille(contexte, /variante/, variantes);
    await this.remplirFeuille(contexte, /^types?\b/, types);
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
    /* la colonne « Avec » : « tous » s'écrit « les deux » quand la classe a deux niveaux */
    const avec = x => {
      if (x !== "tous") return x || "";
      return niveaux.length === 2 ? "les deux" : "tous";
    };
    /** Prépare une ligne de la feuille à partir d'un créneau. */
    const ligne = creneau => {
      const ligneObj = {
        debut: creneau.debut,
        fin: creneau.fin,
        activite: creneau.titre,
        type: creneau.type ? typesActivite[creneau.type]?.nom || creneau.type : "",
        icone: creneau.icone || "",
        detail: creneau.detail || "",
        avec: avec(creneau.avec),
        niveau: creneau.niveau || "",
      };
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
    const variantes = (e.variantes || []).flatMap(variante =>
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
    const nomCouleur = couleurNom =>
      Object.entries(EDT_COULEURS).find(([, x]) => x === String(couleurNom).toLowerCase())?.[0] || couleurNom;
    const types = Object.entries(typesActivite).map(([cle, typeInfo]) => ({
      type: typeInfo.nom,
      couleur: e.types?.[cle]?.couleur ? nomCouleur(e.types[cle].couleur) : "",
      icone: typeInfo.icone,
    }));
    return { semaine, variantes, types };
  },
  /* une feuille du modèle (trouvée par re) : ses en-têtes gardés, ses lignes remplacées par les nôtres, avec le style de
     la deuxième ligne du modèle */
  async remplirFeuille(contexte, motif, lignes) {
    const chemin = contexte.feuille(motif);
    if (!chemin) return;
    // lire la feuille du modèle : ligne 1 = en-têtes, ligne 2 = exemple dont on copie le style
    const doc = contexte.P.parseFromString(await contexte.z.texte(chemin), "application/xml"),
      donneesFeuille = doc.getElementsByTagName("sheetData")[0],
      rows = [...donneesFeuille.getElementsByTagName("row")];
    const ligne1 = rows.find(ligne => ligne.getAttribute("r") === "1"),
      ligne2 = rows.find(ligne => ligne.getAttribute("r") === "2");
    if (!ligne1) return;
    const texte = cellule => [...cellule.getElementsByTagName("t")].map(noeud => noeud.textContent).join("");
    // colonnes utiles : celles dont l'en-tête n'est pas « non utilisé »
    const entetes = [...ligne1.getElementsByTagName("c")]
      .map(cellule => ({ col: indexDeColonne(cellule.getAttribute("r")), t: texteDeRecherche(texte(cellule)) }))
      .filter(entete => entete.t && !/^non utilise/.test(entete.t));
    const colonneDe = k =>
      (entetes.find(entete => entete.t === k) || entetes.find(entete => entete.t.split(" ")[0] === k))?.col;
    const style = {};
    for (const cellule of ligne2 ? ligne2.getElementsByTagName("c") : [])
      style[indexDeColonne(cellule.getAttribute("r"))] = cellule.getAttribute("s");
    // on garde la ligne d'en-têtes et on remplace toutes les autres par nos lignes
    for (const ligne of rows) if (ligne !== ligne1) donneesFeuille.removeChild(ligne);
    // une ligne Excel par ligne de données, chaque valeur sous l'en-tête de même nom ; les valeurs vides sont sautées
    lignes.forEach((ligneDonnees, i) => {
      const n = i + 2,
        row = doc.createElementNS(XL_NS, "row");
      row.setAttribute("r", n);
      const cases = Object.entries(ligneDonnees)
        .map(([cle, valeur]) => [colonneDe(cle), valeur, cle])
        .filter(([colonne, valeur]) => colonne != null && valeur !== "" && valeur != null)
        .sort((premier, second) => premier[0] - second[0]);
      for (const [colonne, valeur, k] of cases) {
        const x = doc.createElementNS(XL_NS, "c"),
          styleCase = style[colonne] ?? style[colonneDe(k.split(" ")[0])];
        x.setAttribute("r", Xlsx.col(colonne) + n);
        if (styleCase) x.setAttribute("s", styleCase);
        if (typeof valeur === "number") {
          const w = doc.createElementNS(XL_NS, "v");
          w.textContent = String(valeur);
          x.append(w);
        } else {
          x.setAttribute("t", "inlineStr");
          const noeudIs = doc.createElementNS(XL_NS, "is"),
            noeudTexte = doc.createElementNS(XL_NS, "t");
          noeudTexte.textContent = valeur;
          noeudIs.append(noeudTexte);
          x.append(noeudIs);
        }
        row.append(x);
      }
      donneesFeuille.append(row);
    });
    // la taille annoncée de la feuille suit le nombre de lignes écrites
    const dim = doc.getElementsByTagName("dimension")[0];
    if (dim)
      dim.setAttribute("ref", `A1:${Xlsx.col(Math.max(0, ...entetes.map(entete => entete.col)))}${lignes.length + 1}`);
    contexte.modifs[chemin] = contexte.S.serializeToString(doc);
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
      !(await Dialogue.confirmer(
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
    const adresse = URL.createObjectURL(await this.classeur());
    const lien = el("a", { href: adresse, download: EDT_XLSX });
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 5000);
  },
});

/* les niveaux de la classe viennent de changer (Réglages › Classe, eleves/classe.js) : le fichier Excel de l'emploi du
   temps les suit (eleves/classe.js n'appelle pas EdtNiveaux.majFichier) */
Crochets.sur("classe:niveaux", () => EdtNiveaux.majFichier());

export { EdtNiveaux };
