/* Résultats ↔ classeur Excel : « Glacis/resultats/resultats.xlsx ».
   - Écriture : chaque saisie dans Glacis met le classeur à jour (une feuille par discipline : élèves × compétences,
     cases avec les sigles réglés (A, PA, NA, D, Abs par défaut) ; une feuille « Appréciations » : élève × période du
     livret, générale et par discipline ; une feuille « Compétences » ; une feuille « Lisez-moi »).
   - Lecture : quand le classeur a été modifié (Excel, OnlyOffice, LibreOffice), Glacis relit les cases au retour au
     premier plan (et toutes les minutes). Une colonne ajoutée dans Excel (titre en ligne 1, code vide) devient une
     compétence.
   - Sans dossier : export d'une copie et import ponctuel d'un classeur. Le classeur contient les noms des élèves : il
     reste dans le dossier de la classe.
   Couche : fonctions (resultats/). Emploie coeur/ (stockage, cadence, xlsx-lecture, dialogues), eleves/ (la liste de
     la classe), le socle (Zip, coeur/zip.js : pour fabriquer le .xlsx) et resultats.js (la grille).
   Données : écrit et lit resultats/resultats.xlsx dans le dossier de la classe ; garde {modif, taille} du classeur
     déjà relu dans le navigateur (clé MC + « -resxl ») ; un classeur relu met les résultats à jour par
     Resultats.enregistrer.
   Accroches : s'ajoute à Resultats (declarerPartie : Resultats.excel) : Resultats.ecrire appelle planifier, le bouton
     Excel de l'onglet ouvre fenetre ; relecture au retour au premier plan (focus de la fenêtre) et toutes les minutes
     (Cadence.chaque) ; Xlsx sert aussi au modèle d'emploi du temps (journee/configuration-classe.js).
   Pourquoi ainsi : resultats.js n'emploie plus ce module : l'écran des Résultats ne dépend pas du classeur. */
import { MC } from "../coeur/edition.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { $, el, esc } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { Zip } from "../coeur/zip.js";
import { Dialogue } from "../coeur/dialogues.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { LSU_LIM, Resultats } from "./resultats.js";

const RES_XLSX = "resultats.xlsx";
/** Fabrique un classeur .xlsx sans bibliothèque (feuilles, styles, couleurs conditionnelles, listes). `Xlsx.creer(feuilles, codes)` rend un Blob. */
const Xlsx = {
  /** Protège un texte pour l'écrire dans le XML du classeur (&, <, >, guillemets). */
  x: texte =>
    String(texte ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  /** Le nom de colonne d'une position (0 → « A », 26 → « AA »). */
  col(i) {
    let lettres = "";
    i++;
    while (i > 0) {
      const reste = (i - 1) % 26;
      lettres = String.fromCharCode(65 + reste) + lettres;
      i = Math.floor((i - 1) / 26);
    }
    return lettres;
  },
  nomFeuille: nom =>
    String(nom)
      .replace(/[\[\]:*?\/\\]/g, "-")
      .slice(0, 31),
  /* feuilles : [{nom, lignes:[[valeur ou {v, s}]], largeurs:[…], hauteurs:{ligne:pt}, figer:[lignes, colonnes], valeurs:"B3:K30"}] */
  /* codes affichés dans les cases (sigles) et leurs couleurs : [{s, texte, fond}] dans l'ordre A, PA, NA, D, Abs */
  codes: [
    ["A", "1D7A43", "DFF3E6"],
    ["PA", "9A5B00", "FFF1D6"],
    ["NA", "B42318", "FDE3E3"],
    ["D", "1F4FA3", "DDE9FB"],
    ["Abs", "5A6470", "ECEFF3"],
  ].map(([sigle, texte, fond]) => ({ s: sigle, texte, fond })),
  /** Fabrique le classeur : une feuille XML par feuille, les styles, puis l'ensemble zippé en fichier .xlsx. */
  creer(feuilles, codes = this.codes) {
    const xmlFeuilles = feuilles.map(feuille => {
      const rows = feuille.lignes
        .map(
          (ligne, numeroLigne) =>
            `<row r="${numeroLigne + 1}"${feuille.hauteurs?.[numeroLigne] ? ` ht="${feuille.hauteurs[numeroLigne]}" customHeight="1"` : ""}>${ligne
              .map((cellule, j) => {
                if (cellule == null || cellule === "") return "";
                const contenu = typeof cellule === "object" ? cellule : { v: cellule },
                  ref = this.col(j) + (numeroLigne + 1),
                  style = contenu.s ? ` s="${contenu.s}"` : "";
                return typeof contenu.v === "number"
                  ? `<c r="${ref}"${style}><v>${contenu.v}</v></c>`
                  : contenu.v === ""
                    ? `<c r="${ref}"${style}/>`
                    : `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${this.x(contenu.v)}</t></is></c>`;
              })
              .join("")}</row>`
        )
        .join("");
      const [nombreLignesFigees, nombreColonnesFigees] = feuille.figer || [0, 0],
        vue =
          nombreLignesFigees || nombreColonnesFigees
            ? `<sheetViews><sheetView workbookViewId="0"><pane${nombreColonnesFigees ? ` xSplit="${nombreColonnesFigees}"` : ""}${nombreLignesFigees ? ` ySplit="${nombreLignesFigees}"` : ""} topLeftCell="${this.col(nombreColonnesFigees)}${nombreLignesFigees + 1}" activePane="${nombreLignesFigees && nombreColonnesFigees ? "bottomRight" : nombreLignesFigees ? "bottomLeft" : "topRight"}" state="frozen"/></sheetView></sheetViews>`
            : "";
      const colonnes = feuille.largeurs?.length
        ? `<cols>${feuille.largeurs.map((largeur, j) => `<col min="${j + 1}" max="${j + 1}" width="${largeur}" customWidth="1"/>`).join("")}</cols>`
        : "";
      const zoneValeurs = feuille.valeurs,
        mfc = zoneValeurs
          ? `<conditionalFormatting sqref="${zoneValeurs}">${codes.map((code, i) => `<cfRule type="cellIs" dxfId="${i}" priority="${i + 1}" operator="equal"><formula>"${this.x(code.s.replace(/"/g, '""'))}"</formula></cfRule>`).join("")}</conditionalFormatting>` +
            `<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Glacis" error="Codes possibles : ${this.x(codes.map(code => code.s).join(", "))}" sqref="${zoneValeurs}"><formula1>"${this.x(codes.map(code => code.s.replace(/[",]/g, "")).join(","))}"</formula1></dataValidation></dataValidations>`
          : "";
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${vue}<sheetFormatPr defaultRowHeight="15"/>${colonnes}<sheetData>${rows}</sheetData>${mfc}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" paperSize="9"/></worksheet>`;
    });
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><sz val="8"/><color rgb="FF9AA3AD"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF2F6FD6"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F5"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF7F8FA"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFC9CFD6"/></left><right style="thin"><color rgb="FFC9CFD6"/></right><top style="thin"><color rgb="FFC9CFD6"/></top><bottom style="thin"><color rgb="FFC9CFD6"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
<dxfs count="${codes.length}">${/* même ordre que les règles */ codes.map(code => `<dxf><font><b/><color rgb="FF${esc(code.texte)}"/></font><fill><patternFill><bgColor rgb="FF${code.fond}"/></patternFill></fill></dxf>`).join("")}</dxfs></styleSheet>`;
    const fichiers = {
      "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${feuilles.map((feuille, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
      "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${feuilles.map((feuille, i) => `<sheet name="${this.x(feuille.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${feuilles.map((feuille, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${feuilles.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      "xl/styles.xml": styles,
    };
    xmlFeuilles.forEach((xmlFeuille, i) => (fichiers[`xl/worksheets/sheet${i + 1}.xml`] = xmlFeuille));
    return new Blob([Zip.creer(fichiers)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  },
};

/* mélange de deux couleurs (#rrggbb), t = part de la première */
const melangeHex = (couleurA, couleurB, part) => {
  const composantes = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = composantes(couleurA),
    y = composantes(couleurB);
  return x
    .map((composante, i) =>
      Math.round(composante * part + y[i] * (1 - part))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
    .toUpperCase();
};
/* texte sans accents, sans casse ni espaces en trop : pour retrouver un élève ou un titre de colonne */
const rxNorm = texte =>
  String(texte ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ");
/** Le fichier Excel des résultats (resultats/) : le lire, l'écrire, le comparer à ce qui est enregistré. */
const ResultatsExcel = {
  /* les codes tels qu'ils s'affichent (sigles, couleurs réglées dans le rouage des Résultats) */
  codes() {
    const resultats = Resultats,
      reglages = resultats.reg();
    return ["A", "PA", "NA", "D", "Abs"]
      .filter(code => code !== "D" || reglages.avecD)
      .map(code => {
        const couleurReglee = reglages.couleurs?.[code],
          defaut = Xlsx.codes.find(codeXlsx => codeXlsx.s === code);
        return {
          v: code,
          s: resultats.sig(code, reglages),
          texte: couleurReglee ? melangeHex(couleurReglee, "#000000", 0.82) : defaut.texte,
          fond: couleurReglee ? melangeHex(couleurReglee, "#ffffff", 0.16) : defaut.fond,
        };
      });
  },
  FEUILLE_C: "Compétences",
  FEUILLE_L: "Lisez-moi",
  FEUILLE_A: "Appréciations",
  /* ---------- fabrication du classeur ---------- */
  classeur() {
    const resultats = Resultats,
      donnees = resultats.donnees(),
      listeEleves = eleves();
    const feuilles = [
      ...this.feuillesDisc(resultats, donnees, listeEleves),
      this.feuilleAppr(resultats, donnees, listeEleves),
      this.feuilleComp(resultats, donnees),
      this.feuilleAide(resultats),
    ];
    return Xlsx.creer(feuilles, this.codes());
  },
  /* une feuille par discipline qui a des compétences : élèves × compétences, cases avec les sigles réglés */
  feuillesDisc(resultats, donnees, listeEleves) {
    const feuilles = [];
    for (const x of RES_DISC) {
      const competences = donnees.competences.filter(competence => competence.disc === x.k);
      if (!competences.length) continue;
      const lignes = [
        [{ v: "Élève", s: 1 }, ...competences.map(competence => ({ v: competence.lib, s: 1 }))],
        [{ v: "code (ne pas modifier)", s: 2 }, ...competences.map(competence => ({ v: competence.id, s: 2 }))],
        ...listeEleves.map(eleve => [
          { v: eleve, s: 4 },
          ...competences.map(competence => {
            const valeur = resultats.val(competence.id, eleve);
            return { v: valeur ? resultats.sig(valeur) : "", s: 3 };
          }),
        ]),
      ];
      feuilles.push({
        nom: Xlsx.nomFeuille(x.n),
        lignes,
        largeurs: [22, ...competences.map(() => 15)],
        hauteurs: { 0: 75 },
        figer: [2, 1],
        valeurs:
          competences.length && listeEleves.length ? `B3:${Xlsx.col(competences.length)}${listeEleves.length + 2}` : "",
      });
    }
    return feuilles;
  },
  /* la feuille des appréciations : une ligne par élève et par période du livret */
  feuilleAppr(resultats, donnees, listeEleves) {
    /* appréciations : une ligne par élève et par période du livret, jusqu'à la période en cours */
    const nombreA = resultats.decoupe().periodes.length,
      jusqu = Math.min(
        nombreA,
        Math.max(
          1,
          resultats.perLsuDe(resultats.periodeActuelle()),
          ...Object.keys(donnees.appr || {})
            .map(Number)
            .filter(cle => cle <= nombreA)
        )
      );
    const disciplines = RES_DISC.filter(
      discipline =>
        donnees.competences.some(competence => competence.disc === discipline.k) ||
        Object.values(donnees.appr || {}).some(periode =>
          Object.values(periode).some(appreciation => appreciation.disciplines?.[discipline.k]?.trim())
        )
    );
    const lignesA = [
      [
        { v: "Élève", s: 1 },
        { v: "Période", s: 1 },
        { v: "Appréciation générale", s: 1 },
        ...disciplines.map(discipline => ({ v: discipline.n, s: 1 })),
      ],
    ];
    for (let i = 1; i <= jusqu; i++)
      listeEleves.forEach(eleve => {
        const appreciation = resultats.appr(i, eleve);
        lignesA.push([
          { v: eleve, s: 4 },
          { v: resultats.perNom(i), s: 3 },
          { v: appreciation?.generale || "", s: 5 },
          ...disciplines.map(discipline => ({ v: appreciation?.disciplines?.[discipline.k] || "", s: 5 })),
        ]);
      });
    return { nom: this.FEUILLE_A, lignes: lignesA, largeurs: [22, 9, 70, ...disciplines.map(() => 45)], figer: [1, 2] };
  },
  /* la feuille des compétences : code, discipline, niveau, domaine, libellé, périodes, lien au programme, coefficient */
  feuilleComp(resultats, donnees) {
    return {
      nom: this.FEUILLE_C,
      largeurs: [11, 20, 8, 28, 44, 10, 70, 12],
      figer: [1, 0],
      lignes: [
        ["Code", "Discipline", "Niveau", "Domaine", "Libellé", "Périodes", "Lien au programme", "Coefficient"].map(
          titre => ({ v: titre, s: 1 })
        ),
        ...donnees.competences.map(competence => {
          const programme = competence.prog && PROG_PAR_ID[competence.prog];
          return [
            { v: competence.id, s: 2 },
            { v: resultats.discInfo(competence.disc).n, s: 5 },
            { v: competence.niv || programme?.n || "", s: 5 },
            { v: competence.dom || "", s: 5 },
            { v: competence.lib, s: 5 },
            { v: (competence.per || []).join(", "), s: 5 },
            { v: programme ? `${programme.n} · ${programme.dom} : ${programme.titre}` : "", s: 5 },
            { v: +competence.coef || 1, s: 3 },
          ];
        }),
      ],
    };
  },
  /* la feuille « Lisez-moi » : comment utiliser le classeur */
  feuilleAide(resultats) {
    const aide = [
      "Glacis · résultats de la classe",
      "",
      "Une feuille par discipline : une ligne par élève, une colonne par compétence.",
      `Codes : ${this.codes()
        .map(code => `${code.s} (${resultats.lib(code.v).toLowerCase()})`)
        .join(", ")}. Une case vide = pas encore évalué.`,
      "Glacis relit ce classeur quand vous revenez dans l'appli : enregistrez-le (format .xlsx) dans « Glacis/resultats ».",
      "Ajouter une compétence : écrivez son libellé en ligne 1 d'une colonne vide et laissez la ligne « code » vide.",
      "Ne modifiez pas les codes (ligne 2) ni les noms des élèves (colonne A) : ils servent à retrouver chaque case.",
      "Feuille « Compétences » : vous pouvez y changer le libellé, le domaine, les périodes (ex. 1, 2) et le coefficient.",
      "Feuille « Appréciations » : une ligne par élève et par période du livret ; 1 500 caractères au plus pour l'appréciation générale, 600 par discipline.",
      "Saisissez soit dans Excel, soit dans Glacis, pas les deux en même temps : fermez le classeur avant de saisir dans l'appli.",
      "Ce classeur contient les noms des élèves : ne le diffusez pas.",
    ];
    return { nom: this.FEUILLE_L, largeurs: [120], lignes: aide.map((ligne, i) => [i ? ligne : { v: ligne, s: 6 }]) };
  },
  /* ---------- lecture d'un classeur (fusion dans les résultats) ---------- */
  appliquer(feuilles) {
    const resultats = Resultats,
      donnees = resultats.donnees(),
      listeEleves = eleves();
    const parNom = new Map(listeEleves.map(eleve => [rxNorm(eleve), eleve])),
      parId = new Map(donnees.competences.map(competence => [competence.id, competence]));
    const bilan = { cases: 0, comps: 0, nouv: 0, appr: 0, inconnus: new Set(), codes: new Set() },
      auj = texteDeLaDate(maintenant());
    const sigles = new Map(
      ["NA", "PA", "A", "D", "Abs"].map(code => [resultats.sig(code).toUpperCase().replace(/\s+/g, ""), code])
    );
    /** Lit un code de case (sigle écrit en toutes lettres ou abrégé) ; « » si la case est vide, null si le code est
     *  inconnu. */
    const code = cellule => {
      const texte = String(cellule ?? "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "");
      if (!texte) return "";
      if (sigles.has(texte)) return sigles.get(texte);
      return { A: "A", PA: "PA", NA: "NA", D: "D", ABS: "Abs", AB: "Abs", X: "Abs" }[texte] ?? null;
    };
    const contexte = { R: resultats, donnees, parNom, parId, bilan, auj, code };
    this.lireCompetences(feuilles[this.FEUILLE_C], contexte);
    this.lireAppreciations(feuilles[this.FEUILLE_A], contexte);
    this.lireDisciplines(feuilles, contexte);
    return bilan;
  },
  /* feuille Compétences : libellé, domaine, périodes, coefficient */
  lireCompetences(feuilleCompetences, { parId, bilan }) {
    if (feuilleCompetences)
      for (const ligne of feuilleCompetences.slice(1)) {
        const competence = ligne && parId.get(String(ligne[0] ?? "").trim());
        if (!competence) continue;
        const lib = String(ligne[4] ?? "").trim(),
          dom = String(ligne[3] ?? "").trim(),
          per = [...new Set(String(ligne[5] ?? "").match(/[1-5]/g) || [])].map(Number).sort();
        if (lib && lib !== competence.lib) {
          competence.lib = lib;
          bilan.comps++;
        }
        if (dom !== (competence.dom || "")) {
          competence.dom = dom;
          bilan.comps++;
        }
        if (per.join() !== (competence.per || []).join()) {
          competence.per = per;
          bilan.comps++;
        }
        const k = +String(ligne[7] ?? "").replace(",", ".");
        if (k >= 0.1 && k <= 100 && k !== (+competence.coef || 1)) {
          competence.coef = k;
          bilan.comps++;
        }
      }
  },
  /* feuille Appréciations : colonnes reconnues par leur titre */
  lireAppreciations(feuilleAppreciations, { R: resultats, parNom, bilan }) {
    if (feuilleAppreciations?.length) {
      const nombreA = resultats.decoupe().periodes.length,
        colonnes = (feuilleAppreciations[0] || []).map((entete, j) =>
          j < 2
            ? null
            : /g[ée]n[ée]rale/i.test(String(entete ?? ""))
              ? "g"
              : RES_DISC.find(discipline => rxNorm(discipline.n) === rxNorm(entete))?.k || null
        );
      for (const ligne of feuilleAppreciations.slice(1)) {
        if (!ligne || ligne[0] == null || !String(ligne[0]).trim()) continue;
        const e = parNom.get(rxNorm(ligne[0]));
        if (!e) {
          bilan.inconnus.add(String(ligne[0]).trim());
          continue;
        }
        const i = +(String(ligne[1] ?? "").match(/\d/)?.[0] || 0);
        if (!i || i > nombreA) continue;
        colonnes.forEach((colonne, j) => {
          if (!colonne) return;
          const texte = String(ligne[j] ?? "")
              .trim()
              .slice(0, colonne === "g" ? LSU_LIM.generale : LSU_LIM.discipline),
            appreciation = resultats.appr(i, e);
          if (
            texte === ((colonne === "g" ? appreciation?.generale : appreciation?.disciplines?.[colonne]) || "").trim()
          )
            return;
          const modifiable = resultats.appr(i, e, true);
          if (colonne === "g") modifiable.generale = texte;
          else modifiable.disciplines[colonne] = texte;
          bilan.appr++;
        });
      }
    }
  },
  /* feuilles des disciplines : une colonne par compétence (une colonne ajoutée dans Excel devient une compétence), une case par élève */
  lireDisciplines(feuilles, { R: resultats, donnees, parNom, parId, bilan, auj, code }) {
    for (const [nom, lignes] of Object.entries(feuilles)) {
      if (nom === this.FEUILLE_C || nom === this.FEUILLE_L || nom === this.FEUILLE_A || !lignes) continue;
      const ligneCodes = lignes.findIndex(ligne => ligne && /^code/i.test(String(ligne[0] ?? "").trim()));
      if (ligneCodes < 1) continue;
      const tete = lignes[ligneCodes - 1] || [],
        codes = lignes[ligneCodes],
        disc = RES_DISC.find(discipline => Xlsx.nomFeuille(discipline.n) === nom)?.k || "autre";
      const colonnes = [];
      for (let j = 1; j < Math.max(tete.length, codes.length); j++) {
        const id = String(codes[j] ?? "").trim(),
          lib = String(tete[j] ?? "").trim();
        let competence = id && parId.get(id);
        if (!competence && !id && lib) {
          // colonne ajoutée dans Excel
          competence = donnees.competences.find(
            competence => competence.disc === disc && rxNorm(competence.lib) === rxNorm(lib)
          );
          if (!competence) {
            competence = { id: resultats.id(), disc, dom: "", lib, prog: "", per: [resultats.periodeActuelle()] };
            donnees.competences.push(competence);
            parId.set(competence.id, competence);
            bilan.nouv++;
          }
        }
        colonnes[j] = competence || null;
      }
      for (const ligne of lignes.slice(ligneCodes + 1)) {
        if (!ligne || ligne[0] == null || String(ligne[0]).trim() === "") continue;
        const e = parNom.get(rxNorm(ligne[0]));
        if (!e) {
          bilan.inconnus.add(String(ligne[0]).trim());
          continue;
        }
        colonnes.forEach((competence, j) => {
          if (!competence) return;
          const valeur = code(ligne[j]);
          if (valeur === null) {
            bilan.codes.add(String(ligne[j]).trim());
            return;
          }
          const avant = resultats.val(competence.id, e);
          if (valeur === avant) return;
          donnees.evals[competence.id] ||= {};
          if (valeur) donnees.evals[competence.id][e] = { code: valeur, date: auj };
          else delete donnees.evals[competence.id][e];
          bilan.cases++;
        });
      }
    }
  },
  /* ---------- fichier lié dans le dossier ---------- */
  connu() {
    try {
      return JSON.parse(localStorage.getItem(MC + "-resxl") || "null");
    } catch {
      return null;
    }
  },
  /** Retient la date et la taille du fichier lu, pour savoir plus tard s'il a été modifié ailleurs. */
  retenir(fichier) {
    try {
      localStorage.setItem(MC + "-resxl", JSON.stringify({ modif: fichier.lastModified, taille: fichier.size }));
    } catch {}
  },
  /** Retrouve (ou crée) le fichier du classeur dans le dossier « resultats » ; null si c'est impossible. */
  async handle(creer) {
    if (!Store.dir) return null;
    try {
      return await (await Store.sousDossier(["resultats"], !!creer)).getFileHandle(RES_XLSX, { create: !!creer });
    } catch {
      return null;
    }
  },
  /** Écrit le classeur dans le dossier ; dit si cela a réussi (échec : le classeur est ouvert ailleurs). */
  async ecrire(creer) {
    const h = await this.handle(creer);
    if (!h) return false;
    try {
      const w = await h.createWritable();
      await w.write(this.classeur());
      await w.close();
      this.retenir(await h.getFile());
      this._bloque = false;
      return true;
    } catch (err) {
      console.warn("résultats xlsx", err);
      JournalErreurs.rattrapee(err, "résultats : fichier Excel");
      if (!this._bloque)
        toast(
          "Le classeur Excel des résultats est ouvert ailleurs : il sera mis à jour quand vous l'aurez fermé.",
          "warn",
          7000
        );
      this._bloque = true;
      return false;
    }
  },
  /* une saisie dans l'appli : mise à jour du classeur un peu plus tard */
  planifier() {
    if (this._import || !Store.dir) return;
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.synchroniser(), 1800);
  },
  /** Relit le classeur s'il a été modifié dans Excel, puis le réécrit avec les saisies de l'appli. */
  async synchroniser() {
    if (this._encours) return;
    this._encours = true;
    try {
      const h = await this.handle();
      if (!h) return;
      const fichier = await h.getFile(),
        k = this.connu();
      if (!k || k.modif !== fichier.lastModified || k.taille !== fichier.size) await this.importer(fichier, true); // modifié dans Excel d'abord
      await this.ecrire();
    } finally {
      this._encours = false;
    }
  },
  /* retour dans l'appli : le classeur a-t-il été modifié ? */
  async verifier() {
    if (this._encours || !Store.dir) return;
    this._encours = true;
    try {
      const h = await this.handle();
      if (!h) return;
      const fichier = await h.getFile(),
        k = this.connu();
      if (!k || k.modif !== fichier.lastModified || k.taille !== fichier.size) await this.importer(fichier, true);
      else if (this._bloque) await this.ecrire();
    } catch (err) {
      console.warn("résultats xlsx", err);
      JournalErreurs.rattrapee(err, "résultats : fichier Excel");
    } finally {
      this._encours = false;
    }
  },
  /** Lit un fichier .xlsx, fusionne son contenu dans les résultats et affiche ce qui a changé. */
  async importer(fichier, auto) {
    // lire le classeur : s'il est illisible, on prévient et on ne touche à rien
    let feuilles;
    try {
      feuilles = await lireXlsx(await fichier.arrayBuffer());
    } catch (err) {
      toast(`Classeur des résultats non lu (${esc(err.message)}).`, "warn");
      return false;
    }
    const resultats = Resultats,
      bilan = this.appliquer(feuilles);
    // pendant l'enregistrement, planifier() ne doit pas relancer une réécriture du classeur qu'on vient de lire
    this._import = true;
    try {
      resultats.enregistrer(structuredClone(resultats.donnees()));
    } finally {
      this._import = false;
    }
    // relecture automatique : retenir la date du fichier pour ne pas le relire tant qu'Excel n'y retouche pas
    if (auto) this.retenir(fichier);
    // le message : ce qui a changé, puis ce qui est à vérifier (élèves ou sigles inconnus)
    const parts = [
      bilan.cases && `${bilan.cases} case${bilan.cases > 1 ? "s" : ""}`,
      bilan.nouv && `${bilan.nouv} nouvelle${bilan.nouv > 1 ? "s" : ""} compétence${bilan.nouv > 1 ? "s" : ""}`,
      bilan.appr && `${bilan.appr} appréciation${bilan.appr > 1 ? "s" : ""}`,
      bilan.comps && "des libellés ou des périodes",
    ].filter(Boolean);
    const alertes = [
      bilan.inconnus.size &&
        `élève${bilan.inconnus.size > 1 ? "s" : ""} inconnu${bilan.inconnus.size > 1 ? "s" : ""} : ${[...bilan.inconnus].slice(0, 4).join(", ")}`,
      bilan.codes.size &&
        `codes non reconnus : ${[...bilan.codes].slice(0, 4).join(", ")} (${this.codes()
          .map(code => code.s)
          .join(", ")})`,
    ].filter(Boolean);
    if (parts.length || alertes.length || !auto)
      toast(
        `Résultats ${auto ? "relus depuis Excel" : "importés"} : ${parts.length ? parts.join(", ") : "rien de nouveau"}.${alertes.length ? " À vérifier — " + alertes.join(" ; ") + "." : ""}`,
        alertes.length ? "warn" : undefined,
        8000
      );
    // redessiner l'onglet avec les résultats relus
    resultats.rendre();
    return true;
  },
  /** Télécharge une copie du classeur (.xlsx). */
  telecharger() {
    const adresse = URL.createObjectURL(this.classeur());
    const lien = el("a", { href: adresse, download: `resultats-${texteDeLaDate(maintenant())}.xlsx` });
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 5000);
  },
  /* ---------- fenêtre « Excel » ---------- */
  async fenetre() {
    // le classeur lié (s'il existe) et sa date de dernière modification
    const h = await this.handle(),
      fichier = h && (await h.getFile().catch(() => null));
    const quand = fichier
      ? new Date(fichier.lastModified).toLocaleString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
    // la fenêtre : texte selon l'état (pas de dossier, classeur lié, pas encore créé), puis les boutons possibles
    const reponse = await Dialogue.ouvrir(
      `<h3>Résultats et Excel</h3>
      ${
        !Store.dir
          ? `<p class="small">Glacis n'est pas relié au dossier de la classe : le classeur ne peut pas être suivi automatiquement. Vous pouvez exporter une copie ou importer un classeur.</p>`
          : fichier
            ? `<p class="rsXlOk"><b>Classeur lié</b> · « Glacis/resultats/${RES_XLSX} » · modifié ${esc(quand)}</p><p class="small">Chaque saisie dans Glacis met le classeur à jour ; ce que vous écrivez dans Excel (puis enregistrez) revient dans Glacis quand vous y revenez. Fermez le classeur avant de saisir dans l'appli.</p>`
            : `<p class="small">Créez le classeur : une feuille par discipline (élèves × compétences), une feuille pour les appréciations, mise à jour à chaque saisie, et relue quand vous le modifiez dans Excel, OnlyOffice ou LibreOffice.</p>`
      }
      <div class="rsXlB">${Store.dir && !fichier ? `<button class="btn actionPrincipale" data-a="creer">Créer le classeur lié</button>` : ""}
        ${fichier ? `<button class="btn actionPrincipale" data-a="relire">Relire maintenant</button><button class="btn" data-a="ecrire">Réécrire depuis Glacis</button>` : ""}
        <button class="btn" data-a="exporter">${svg("exporter", "iconeSvg iconeDansTexte")}Exporter une copie (.xlsx)</button>
        <button class="btn" data-a="importer">Importer un classeur…</button><input type="file" accept=".xlsx" class="hidden" id="rsXlIn"></div>
      <p class="small">Le classeur contient les noms des élèves : il reste dans le dossier de la classe et ne se diffuse pas.</p>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Fermer</button></div>`,
      (boite, fermer) => {
        // « Importer » ouvre le sélecteur de fichiers caché ; les autres boutons ferment la fenêtre en rendant leur choix
        boite
          .querySelectorAll("[data-a]")
          .forEach(
            bouton =>
              (bouton.onclick = () =>
                bouton.dataset.a === "importer" ? $("#rsXlIn", boite).click() : fermer({ a: bouton.dataset.a }))
          );
        $("#rsXlIn", boite).onchange = evenement =>
          evenement.target.files[0] && fermer({ a: "fichier", f: evenement.target.files[0] });
        $("[data-annuler]", boite).onclick = () => fermer(null);
      }
    );
    // faire ce qui a été choisi après la fermeture, puis redessiner les Résultats
    if (!reponse) return;
    if (reponse.a === "creer") {
      if (await this.ecrire(true))
        toast(
          `Classeur créé : « Glacis/resultats/${RES_XLSX} ». Ouvrez-le avec Excel ou OnlyOffice : Glacis suivra vos modifications.`
        );
    } else if (reponse.a === "relire" && fichier) await this.importer(fichier, true);
    else if (reponse.a === "ecrire") {
      if (await this.ecrire()) toast("Classeur réécrit depuis Glacis.");
    } else if (reponse.a === "exporter") this.telecharger();
    else if (reponse.a === "fichier") {
      if (await this.importer(reponse.f, false)) this.planifier();
    }
    Resultats.rendre();
  },
};
/* toute écriture des résultats prépare la mise à jour du classeur */
window.addEventListener("focus", () => {
  if (demarre) {
    clearTimeout(ResultatsExcel._fx);
    ResultatsExcel._fx = setTimeout(() => ResultatsExcel.verifier(), 900);
  }
});
Cadence.chaque(
  60,
  () => {
    if (demarre) ResultatsExcel.verifier();
  },
  { visible: true }
);

/* Resultats.ecrire et le bouton Excel passent par Resultats.excel : resultats.js n'emploie plus ce module */
Resultats.declarerPartie({ excel: ResultatsExcel });

export { Xlsx, ResultatsExcel };
