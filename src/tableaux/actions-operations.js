/* Tableaux, aides de l'ancien tableau d'opérations : nouvelles opérations au hasard, correction du résultat écrit (ou
   réponse montrée), correction guidée colonne par colonne avec les retenues.
   Couche : fonctions (tableaux/).
   Données : rien de lu ni d'écrit dans le dossier (les cases de la page seulement).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de actions.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer ; les cases elles-mêmes sont dans tableaux-anciennes-operations.js. Typé en mode strict dès sa naissance. */
import { toast } from "../coeur/messages.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les rangées d'une opération (actions.js). @typedef {import("./actions.js").LignesDUneOperation} LignesDUneOperation */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{lignesOp: (operation: Element) => LignesDUneOperation, lireNb: (row: Element) => number|null,
 *    ecrireNb: (row: Element, n: number|null) => void,
 *    calcul: (premier: number, second: number, signe: string) => number, opsGenerer: () => void,
 *    opsCorriger: () => void, opsColonne: () => void}} MembresDesOperations */
/** Les aides de l'ancien tableau d'opérations (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesOperations & ThisType<TableauEntier>} */ ({
    /* ---------- opérations ---------- */
    lignesOp(operation) {
      const rows = [...operation.querySelectorAll(".operationPoseeRangee")].filter(
        ligne => !ligne.classList.contains("operationPoseeRangeeEntete")
      );
      return { ret: rows[0], premier: rows[1], second: rows[2], resultat: /** @type {Element} */ (rows.at(-1)) };
    },
    /** Le nombre écrit dans les cases d'une ligne d'opération (null si elle est vide ou incomplète). */
    lireNb(row) {
      const texte = [.../** @type {NodeListOf<HTMLInputElement>} */ (row.querySelectorAll("input.celluleNombre"))]
        .map(i => i.value.trim())
        .join("");
      return /^\d+$/.test(texte) ? +texte : null;
    },
    /** Écrit un nombre dans les cases d'une ligne d'opération. */
    ecrireNb(row, n) {
      const cases = [...row.querySelectorAll("input.celluleNombre")],
        texte = n == null ? "" : String(n);
      cases.forEach((caseSaisie, i) => {
        const j = i - (cases.length - texte.length);
        caseSaisie.value = j >= 0 ? texte[j] : "";
      });
    },
    /* le résultat de l'opération de l'ancien tableau : addition, soustraction ou multiplication */
    calcul(premier, second, signe) {
      if (signe === "+") return premier + second;
      if (signe === "−") return premier - second;
      return premier * second;
    },
    /** Génère de nouvelles opérations au hasard. */
    opsGenerer() {
      const etat = this.prefs(),
        k = etat.ops.colonnes,
        signe = etat.ops.signe,
        max = 10 ** k - 1,
        tirer = (/** @type {number} */ min, /** @type {number} */ max) =>
          min + Math.floor(Math.random() * (max - min + 1));
      document.querySelectorAll("#surfaceDuTableau .operationPoseeTableau").forEach(operation => {
        let premier, second;
        if (signe === "+") {
          const plancher = k >= 3 ? 10 ** (k - 2) : 1;
          premier = tirer(plancher, Math.floor(max * 0.6));
          second = tirer(plancher, Math.max(plancher, max - premier));
        } else if (signe === "−") {
          premier = tirer(10 ** (k - 1), max);
          second = tirer(k >= 3 ? 10 ** (k - 2) : 1, premier - 1);
        } else {
          second = tirer(2, 9);
          premier = tirer(k >= 3 ? 10 ** (k - 2) : 2, Math.max(2, Math.floor(max / second)));
        }
        const lignes = this.lignesOp(operation);
        this.ecrireNb(lignes.premier, premier);
        this.ecrireNb(lignes.second, second);
        this.ecrireNb(lignes.ret, null);
        this.ecrireNb(lignes.resultat, null);
        operation
          .querySelectorAll("input.celluleNombre")
          .forEach(i => i.classList.remove("ok", "faux", "colonneAllumee", "montre"));
      });
      this.colonnePas = 0;
      this.outils();
    },
    /** Corrige les opérations écrites (cases justes et fausses). */
    opsCorriger() {
      const signe = this.prefs().ops.signe;
      let rien = true;
      document.querySelectorAll("#surfaceDuTableau .operationPoseeTableau").forEach(operation => {
        const lignes = this.lignesOp(operation),
          premier = this.lireNb(lignes.premier),
          second = this.lireNb(lignes.second);
        if (premier == null || second == null) return;
        rien = false;
        const resultat = this.calcul(premier, second, signe),
          cases = [
            .../** @type {NodeListOf<HTMLInputElement>} */ (lignes.resultat.querySelectorAll("input.celluleNombre")),
          ],
          vide = cases.every(caseVide => !caseVide.value.trim());
        if (resultat < 0) return toast("Le premier nombre doit être le plus grand.", "warn");
        const texte = String(resultat).padStart(cases.length, " ");
        cases.forEach((caseEl, i) => {
          const att = texte[i].trim();
          caseEl.classList.remove("ok", "faux", "montre");
          if (vide) {
            caseEl.value = att;
            if (att) caseEl.classList.add("montre");
          } else if (caseEl.value.trim() || att) caseEl.classList.add(caseEl.value.trim() === att ? "ok" : "faux");
        });
      });
      if (rien) toast("Écrivez d'abord les deux nombres (ou « Nouvelle opération »).", "warn");
    },
    /* correction guidée : une colonne à la fois, de droite à gauche, avec la retenue */
    opsColonne() {
      const signe = this.prefs().ops.signe;
      let fini = true;
      document.querySelectorAll("#surfaceDuTableau .operationPoseeTableau").forEach(operation => {
        const lignes = this.lignesOp(operation),
          premier = this.lireNb(lignes.premier),
          second = this.lireNb(lignes.second);
        if (premier == null || second == null || (signe === "−" && premier < second)) return;
        const resultat = this.calcul(premier, second, signe),
          n = lignes.resultat.querySelectorAll("input.celluleNombre").length,
          j = this.colonnePas;
        operation.querySelectorAll("input.celluleNombre").forEach(i => i.classList.remove("colonneAllumee"));
        if (j >= Math.min(n, String(resultat).length)) return;
        fini = false;
        /** Prend les cases de chaque ligne et les corrige (colonne par colonne). @param {unknown} [rows] (rien n'est passé) */
        const colonne = rows =>
          [lignes.ret, lignes.premier, lignes.second, lignes.resultat].forEach(ligne => {
            const cases = [...ligne.querySelectorAll("input.celluleNombre")];
            cases[cases.length - 1 - j]?.classList.add("colonneAllumee");
          });
        colonne();
        /* chiffre du résultat et retenue pour la colonne suivante */
        const casesRes = [...lignes.resultat.querySelectorAll("input.celluleNombre")],
          casesRet = [...lignes.ret.querySelectorAll("input.celluleNombre")];
        const puissance = 10 ** j,
          chiffre = Math.floor(resultat / puissance) % 10;
        casesRes[casesRes.length - 1 - j].value =
          j === String(resultat).length - 1 && signe !== "−"
            ? String(Math.floor(resultat / puissance)).slice(-1)
            : String(chiffre);
        casesRes[casesRes.length - 1 - j].classList.add("montre");
        let ret = 0;
        if (signe === "+")
          ret = Math.floor(((premier % (puissance * 10)) + (second % (puissance * 10))) / (puissance * 10));
        if (signe === "×") ret = Math.floor(((premier % (puissance * 10)) * second) / (puissance * 10)) % 10;
        if (signe === "−") ret = premier % (puissance * 10) < second % (puissance * 10) ? 1 : 0;
        if (ret && casesRet[casesRet.length - 2 - j]) casesRet[casesRet.length - 2 - j].value = String(ret);
      });
      this.colonnePas = fini ? 0 : this.colonnePas + 1;
      if (fini) toast("Opération terminée.");
      this.outils();
    },
  })
);
