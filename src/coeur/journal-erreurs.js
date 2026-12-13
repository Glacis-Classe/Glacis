/* =====================================================================
   JOURNAL DES ERREURS : les 50 dernières erreurs JavaScript non rattrapées
   (exceptions et promesses rejetées), gardées dans ce navigateur seulement
   et visibles dans Réglages › Journal des erreurs, pour diagnostiquer un
   problème sur un poste (classe, collègue, remplaçant).
   Chargé en premier : il note aussi les erreurs du démarrage.
   =====================================================================
   Couche : socle (coeur/). Emploie les messages ; employé par tout module qui rattrape une erreur.
   Données : clé du navigateur MC + « -erreurs » (journal de ce poste, jamais envoyé), et « -erreurs-vu » (la dernière
     erreur vue) ; relues par la conversion des noms (coeur/conversion-noms.js).
   Accroches : aucune. */
import { VERSION_APPLI } from "./version.js";
import { EDITION, MC } from "./edition.js";
import { toast } from "./messages.js";
import { svg } from "./icones.js";
import { ConversionNoms } from "./conversion-noms.js";

/** Le journal des erreurs de ce poste : rattrapee(e, où), liste, nouvelles, section des Réglages ; rien n'est envoyé. */
const JournalErreurs = {
  cle: MC + "-erreurs",
  max: 50,
  /** Lit la liste des erreurs gardées dans le navigateur. */
  liste() {
    try {
      // un journal écrit avec les anciens noms courts est relu avec les nouveaux (coeur/conversion-noms.js)
      const liste = ConversionNoms.convertir(
        "navigateur:erreurs",
        JSON.parse(localStorage.getItem(this.cle) || "[]")
      ).valeur;
      return Array.isArray(liste) ? liste : [];
    } catch {
      return [];
    }
  },
  /** Note une erreur dans le journal. */
  noter(type, message, endroit) {
    const liste = this.liste(),
      texteMessage = String(message || "erreur inconnue").slice(0, 300),
      texteEndroit = String(endroit || "").slice(0, 200),
      date = new Date().toISOString();
    const der = liste[liste.length - 1];
    if (der && der.message === texteMessage && der.endroit === texteEndroit) {
      der.nombre = (der.nombre || 1) + 1;
      der.date = date;
    } // la même erreur répétée : un compteur
    else liste.push({ date: date, type: type, message: texteMessage, endroit: texteEndroit });
    try {
      localStorage.setItem(this.cle, JSON.stringify(liste.slice(-this.max)));
    } catch {}
  },
  /** Vide le journal des erreurs. */
  vider() {
    try {
      localStorage.removeItem(this.cle);
    } catch {}
  },
  /* erreur rattrapée qui cache un problème de données (fichier illisible, écriture impossible) : notée plutôt
     qu'ignorée, pour qu'on la retrouve dans Réglages › Journal des erreurs (lot F de l'audit, 13 novembre 2026).
     Un fichier ou un dossier absent (NotFoundError) n'est pas une erreur. */
  rattrapee(e, endroit) {
    if (e?.name !== "NotFoundError") this.noter("rattrapée", e?.message || String(e), endroit);
  },
  /* erreurs notées depuis la dernière fois que l'enseignant a copié ou écarté le journal depuis l'assistant */
  derniereVue() {
    try {
      return ConversionNoms.convertir(
        "navigateur:erreurs-vu",
        JSON.parse(localStorage.getItem(this.cle + "-vu") || "null")
      ).valeur;
    } catch {
      return null;
    }
  },
  /** Retient la dernière erreur déjà vue. */
  marquerVu(e = this.liste().at(-1)) {
    try {
      if (e)
        localStorage.setItem(
          this.cle + "-vu",
          JSON.stringify({ date: e.date, message: e.message, endroit: e.endroit })
        );
    } catch {}
  },
  /* après la dernière erreur vue (repérée par sa date et son message) ; si elle est sortie du journal, celles d'après sa date */
  nouvelles() {
    const dejaVu = this.derniereVue(),
      liste = this.liste();
    if (!dejaVu) return liste;
    const k = liste.findLastIndex(
      erreur => erreur.date === dejaVu.date && erreur.message === dejaVu.message && erreur.endroit === dejaVu.endroit
    );
    return k >= 0 ? liste.slice(k + 1) : liste.filter(erreur => erreur.date > dejaVu.date);
  },
  /** Copie le journal dans le presse-papiers. */
  async copier() {
    const texte = this.texte();
    try {
      await navigator.clipboard.writeText(texte);
      return true;
    } catch {
      return false;
    }
  },
  ligne(e) {
    return `${String(e.date).slice(0, 16).replace("T", " ")} · ${e.type}${e.nombre > 1 ? ` (×${e.nombre})` : ""} · ${e.message}${e.endroit ? " · " + e.endroit : ""}`;
  },
  /** Écrit le journal en texte. */
  texte() {
    return this.liste()
      .map(erreur => this.ligne(erreur))
      .join("\n");
  },
  /** Le journal en document lisible : un en-tête (version, édition, navigateur, date) puis une erreur par ligne,
   *  de la plus ancienne à la plus récente. Aucune donnée de la classe n'y figure. @returns {string} */
  document() {
    const liste = this.liste(),
      maintenant = new Date().toLocaleString("fr-FR");
    const entete = [
      "Glacis – Ma classe : journal des erreurs",
      `Version : ${VERSION_APPLI} (édition ${EDITION})`,
      `Navigateur : ${navigator.userAgent}`,
      `Enregistré le : ${maintenant}`,
      `Erreurs notées sur ce poste : ${liste.length}`,
      "",
      "Date (heure universelle) · type · message · endroit",
    ];
    // \r\n : le Bloc-notes de Windows et les messageries passent bien à la ligne
    return [...entete, ...liste.map(erreur => this.ligne(erreur))].join("\r\n") + "\r\n";
  },
  /** Le nom du fichier proposé, daté du jour : « Glacis - journal des erreurs 2026-12-11.txt ». */
  nomFichier() {
    const jour = new Date().toLocaleDateString("sv-SE"); // la forme AAAA-MM-JJ, à l'heure de ce poste
    return `Glacis - journal des erreurs ${jour}.txt`;
  },
  /** Enregistre le journal en fichier texte : l'enseignant choisit l'endroit quand le navigateur le permet,
   *  sinon le fichier va dans Téléchargements. @returns {Promise<boolean>} faux si l'enseignant a renoncé */
  async enregistrer() {
    const fichier = new Blob([this.document()], { type: "text/plain;charset=utf-8" });
    if (!window.showSaveFilePicker) {
      this.telecharger(fichier);
      toast("Journal des erreurs enregistré dans Téléchargements.");
      return true;
    }
    try {
      const emplacement = await showSaveFilePicker({
        suggestedName: this.nomFichier(),
        types: [{ description: "Texte", accept: { "text/plain": [".txt"] } }],
      });
      const ecriture = await emplacement.createWritable();
      await ecriture.write(fichier);
      await ecriture.close();
      toast(`Journal des erreurs enregistré : <b>${emplacement.name.replace(/[&<>]/g, "")}</b>`);
      return true;
    } catch (e) {
      if (e?.name === "AbortError") return false; // fenêtre « Enregistrer » fermée sans choisir
      this.telecharger(fichier);
      toast("Journal des erreurs enregistré dans Téléchargements.");
      return true;
    }
  },
  /* sans fenêtre « Enregistrer sous » (Safari, Firefox) : un lien de téléchargement cliqué aussitôt */
  telecharger(fichier) {
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(fichier);
    lien.download = this.nomFichier();
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(lien.href), 4000);
  },
  /* section de Réglages */
  section(zone) {
    if (!zone) return;
    const liste = this.liste(),
      /** Protège un texte avant de l'écrire en HTML. */
      echap = texte =>
        String(texte).replace(
          /[&<>"]/g,
          caractere => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[caractere]
        );
    zone.innerHTML = !liste.length
      ? `<p class="small" style="margin:0">Aucune erreur enregistrée sur ce poste.</p>`
      : `<p class="small" style="margin-top:0">${liste.length} erreur${liste.length > 1 ? "s" : ""} enregistrée${liste.length > 1 ? "s" : ""} sur ce poste (les ${Math.min(5, liste.length)} dernières ci-dessous).
          Copiez le journal, ou enregistrez-le en fichier texte, pour le transmettre si un outil ne marche plus.</p>
        <ul class="small jeListe" style="margin:.2rem 0 .5rem;padding-left:1.2rem;max-height:9rem;overflow:auto">${liste
          .slice(-5)
          .reverse()
          .map(erreur => `<li>${echap(this.ligne(erreur))}</li>`)
          .join("")}</ul>
        <div class="ligne"><button class="btn" id="jeCopier">${svg("dupliquer", "iconeSvg iconeDansTexte")}Copier le journal</button>
          <button class="btn" id="jeEnregistrer">${svg("fichier", "iconeSvg iconeDansTexte")}Enregistrer en fichier…</button>
          <button class="btn" id="jeVider">Effacer</button></div>
        <textarea id="jeTexte" class="hidden" readonly rows="5" style="width:100%"></textarea>`;
    zone.querySelector("#jeCopier")?.addEventListener("click", async () => {
      const texte = this.texte();
      try {
        await navigator.clipboard.writeText(texte);
        toast("Journal des erreurs copié.");
      } catch {
        const zoneTexte = zone.querySelector("#jeTexte");
        zoneTexte.value = texte;
        zoneTexte.classList.remove("hidden");
        zoneTexte.select();
        toast("Sélectionnez le texte puis Ctrl+C pour le copier.", "warn");
      }
    });
    zone.querySelector("#jeEnregistrer")?.addEventListener("click", () => this.enregistrer());
    zone.querySelector("#jeVider")?.addEventListener("click", () => {
      this.vider();
      this.section(zone);
    });
  },
};
/* « ResizeObserver loop… » : simple avis du navigateur (un dessin remis à l'image suivante), sans effet sur l'appli : pas noté */
window.addEventListener("error", evenement => {
  if ((evenement.message || evenement.error) && !/^ResizeObserver loop/.test(evenement.message || ""))
    JournalErreurs.noter(
      "erreur",
      evenement.error?.message || evenement.message,
      evenement.lineno ? `ligne ${evenement.lineno}:${evenement.colno}` : ""
    );
});
window.addEventListener("unhandledrejection", evenement => {
  const raison = evenement.reason;
  JournalErreurs.noter(
    "promesse",
    raison?.message || String(raison),
    String(raison?.stack || "")
      .split("\n")[1]
      ?.trim() || ""
  );
});

export { JournalErreurs };
