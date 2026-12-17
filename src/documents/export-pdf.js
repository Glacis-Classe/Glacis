/* ENREGISTRER EN PDF : à côté de chaque bouton d'impression (data-imprimer) des générateurs
   de Préparer (modèles d'écriture, graphisme, conjugaison, horloges, cartes,
   compteurs, plan de classe, structure de l'école…), un bouton « PDF »
   enregistre la fiche dans le dossier choisi sur l'ordinateur.
   · On choisit d'abord où enregistrer (fenêtre de Windows), puis chaque page
     est dessinée à 240 points par pouce, sans perte, dans un vrai fichier PDF.
   · Rien ne part sur Internet : tout se fait dans l'appli.
   Couche : fonctions (documents/) ; employé par les fiches de Préparer, les fiches de préparation et les rituels
     (rituels/pdf.js). Dans preparer/ autrefois : les rituels, que la journée emploie, l'importaient (boucle de
     dossiers).
   Données : aucune dans le dossier de la classe (le PDF va où l'enseignant le choisit).
   Accroches : aucune.
   Pourquoi ainsi : les boutons PDF sont produits avec la barre de sortie de chaque outil (documents/barre-sortie.js), à côté
     du bouton d'impression qu'ils doublent : l'observateur de mutations qui les ajoutait après coup n'existe plus
     (harmonisation, 28 novembre 2026). */
import { toast } from "../coeur/messages.js";
import { el, esc } from "../coeur/page.js";

/** Enregistrer en PDF les fiches de Préparer, dans le dossier choisi, sans Internet. */
const ExportPdf = {
  K: 2.5, // 96 × 2,5 = 240 points par pouce
  attente: null, // capture du prochain document d'impression
  /* le bouton d'impression est « cliqué » en mode capture : le document préparé pour l'imprimante est récupéré */
  capturer(bouton) {
    return new Promise((resoudre, rejeter) => {
      const minuterie = setTimeout(() => {
        this.attente = null;
        rejeter(new Error("la fiche n'a pas pu être préparée"));
      }, 6000);
      /** Reçoit le document préparé par le bouton d'impression : rend la main à capturer et arrête la minuterie. */
      this.attente = info => {
        clearTimeout(minuterie);
        this.attente = null;
        resoudre(info);
      };
      bouton.click();
    });
  },
  /** Le nom du fichier PDF d'après un titre : sans caractères interdits, « Fiche » par défaut, extension .pdf. */
  nomFichier(titre) {
    return (
      (String(titre || "Fiche")
        .replace(/[\\/:*?"<>|]+/g, "-")
        .replace(/\s+/g, " ")
        .trim() || "Fiche") + ".pdf"
    );
  },
  /** Demande à l'utilisateur où enregistrer le PDF (null si le navigateur ne le permet pas). */
  async choisirFichier(nom) {
    if (!window.showSaveFilePicker) return null;
    return showSaveFilePicker({
      suggestedName: nom,
      types: [{ description: "Document PDF", accept: { "application/pdf": [".pdf"] } }],
    });
  },
  /** Enregistre en PDF la fiche que le bouton d'impression btn préparerait.
   *  @param {HTMLElement} bouton @param {string} [nom] nom du fichier proposé (sinon l'attribut data-pdf-nom du bouton) */
  async enregistrer(bouton, nom) {
    if (this._occupe) return;
    this._occupe = true;
    const titre0 = nom || bouton.dataset.pdfNom || "Fiche";
    let h = null;
    try {
      /* d'abord le dossier et le nom (le navigateur ne le permet que juste après le clic) */
      try {
        h = await this.choisirFichier(this.nomFichier(titre0));
      } catch (e) {
        if (e.name === "AbortError") return;
        h = null;
      }
      toast("Préparation du PDF…", "", 2500);
      await new Promise(fin => setTimeout(fin, 30));
      const info = await this.capturer(bouton);
      if (!info.d) return; // le générateur a déjà dit ce qui manque
      const blob = await this.depuisDocument(info.d);
      if (h) {
        const w = await h.createWritable();
        await w.write(blob);
        await w.close();
        toast(`PDF enregistré : <b>${esc(h.name)}</b>`);
      } else {
        const lien = el("a", { href: URL.createObjectURL(blob), download: this.nomFichier(info.titre || titre0) });
        document.body.append(lien);
        lien.click();
        lien.remove();
        setTimeout(() => URL.revokeObjectURL(lien.href), 4000);
        toast("PDF enregistré dans Téléchargements.");
      }
    } catch (e) {
      toast("PDF impossible : " + esc(e.message || e), "warn");
    } finally {
      this._occupe = false;
    }
  },
  /** chaque page (.pageA4, ou chaque dessin pour les modèles d'écriture) devient une image nette dans le PDF */
  async depuisDocument(doc) {
    await (doc.fonts?.ready || Promise.resolve());
    let pages = [...doc.querySelectorAll(".pageA4")];
    if (!pages.length)
      pages = [...doc.body.children].filter(element => element.offsetWidth || element.getBoundingClientRect().width);
    if (!pages.length) throw new Error("aucune page");
    const css = [...doc.querySelectorAll("style")]
      .map(balise => balise.textContent)
      .join("\n")
      .replace(/@page\s*\{[^}]*\}/g, "")
      .replace(/\]\]>/g, "");
    const images = [];
    for (const page of pages) {
      const rect = page.getBoundingClientRect();
      images.push(await this.page(page, css, Math.round(rect.width), Math.round(rect.height)));
    }
    return this.ecrirePdf(images);
  },
  /** Une image (adresse) rendue en adresse « data: », pour qu'elle reste dans la page dessinée. */
  async dataUrl(src) {
    const blob = await (await fetch(src)).blob();
    return new Promise(resoudre => {
      const lecteur = new FileReader();
      lecteur.onload = () => resoudre(lecteur.result);
      lecteur.readAsDataURL(blob);
    });
  },
  /** Dessine une page de la fiche en image (via un dessin SVG) ; rend ses pixels compressés et sa taille en points. */
  async page(elementPage, css, w, h) {
    const copie = elementPage.cloneNode(true);
    for (const image of copie.querySelectorAll("img[src]"))
      if (!/^data:/.test(image.getAttribute("src")))
        try {
          image.setAttribute("src", await this.dataUrl(image.src));
        } catch {
          // image illisible : la page garde son adresse d'origine (l'image manquera dans le PDF)
        }
    for (const image of copie.querySelectorAll("image")) {
      const adresse = image.getAttribute("href") || image.getAttribute("xlink:href");
      if (adresse && !/^data:/.test(adresse))
        try {
          image.setAttribute("href", await this.dataUrl(adresse));
        } catch {
          // dessin illisible : même chose, la page reste dessinée sans lui
        }
    }
    const html = new XMLSerializer().serializeToString(copie);
    const svgTexte =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w * this.K}" height="${h * this.K}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;margin:0;background:#fff"><style><![CDATA[html,body{margin:0}${css}]]></style>${html}</div></foreignObject></svg>`;
    /* une adresse data: (et non blob:) : une page ouverte depuis un fichier (file://) ne « salit » pas le dessin */
    const adresseSvg = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTexte);
    const image = new Image();
    image.src = adresseSvg;
    await image.decode();
    await new Promise(fin => setTimeout(fin, 60));
    const largeurPixels = Math.round(w * this.K),
      hauteurPixels = Math.round(h * this.K),
      toile = document.createElement("canvas");
    toile.width = largeurPixels;
    toile.height = hauteurPixels;
    const contexte = toile.getContext("2d");
    contexte.fillStyle = "#fff";
    contexte.fillRect(0, 0, largeurPixels, hauteurPixels);
    contexte.drawImage(image, 0, 0, largeurPixels, hauteurPixels);
    const pixels = contexte.getImageData(0, 0, largeurPixels, hauteurPixels).data,
      rgb = new Uint8Array(largeurPixels * hauteurPixels * 3);
    for (let i = 0, j = 0; i < pixels.length; i += 4, j += 3) {
      rgb[j] = pixels[i];
      rgb[j + 1] = pixels[i + 1];
      rgb[j + 2] = pixels[i + 2];
    }
    return {
      W: largeurPixels,
      H: hauteurPixels,
      wpt: (w * 72) / 96,
      hpt: (h * 72) / 96,
      data: await this.deflate(rgb),
    };
  },
  /** Compresse des octets (algorithme deflate). */
  async deflate(octets) {
    const compression = new CompressionStream("deflate");
    const flux = new Blob([octets]).stream().pipeThrough(compression);
    return new Uint8Array(await new Response(flux).arrayBuffer());
  },
  /* un PDF minimal : une image par page, à la taille exacte de la page */
  ecrirePdf(pages) {
    const enc = new TextEncoder(),
      parts = [],
      offs = [];
    let n = 0;
    /** Ajoute du texte ou des octets au PDF et compte sa taille. */
    const add = x => {
      const morceau = typeof x === "string" ? enc.encode(x) : x;
      parts.push(morceau);
      n += morceau.length;
    };
    /** Écrit un objet PDF numéroté : son en-tête, son contenu (corps), sa fin. */
    const objet = (i, corps) => {
      offs[i] = n;
      add(`${i} 0 obj\n`);
      corps();
      add("\nendobj\n");
    };
    add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const nombrePages = pages.length,
      kids = pages.map((_, indice) => `${3 + indice * 3} 0 R`).join(" ");
    objet(1, () => add("<< /Type /Catalog /Pages 2 0 R >>"));
    objet(2, () => add(`<< /Type /Pages /Count ${nombrePages} /Kids [${kids}] >>`));
    pages.forEach((pageImage, indice) => {
      const i = 3 + indice * 3,
        largeurPt = pageImage.wpt.toFixed(2),
        hauteurPt = pageImage.hpt.toFixed(2),
        flux = `q ${largeurPt} 0 0 ${hauteurPt} 0 0 cm /Im0 Do Q`;
      objet(i, () =>
        add(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${largeurPt} ${hauteurPt}] /Resources << /XObject << /Im0 ${i + 2} 0 R >> >> /Contents ${i + 1} 0 R >>`
        )
      );
      objet(i + 1, () => {
        add(`<< /Length ${flux.length} >>\nstream\n`);
        add(flux);
        add("\nendstream");
      });
      objet(i + 2, () => {
        add(
          `<< /Type /XObject /Subtype /Image /Width ${pageImage.W} /Height ${pageImage.H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${pageImage.data.length} >>\nstream\n`
        );
        add(pageImage.data);
        add("\nendstream");
      });
    });
    const total = 3 + nombrePages * 3,
      x = n;
    add(
      `xref\n0 ${total}\n0000000000 65535 f \n` +
        Array.from({ length: total - 1 }, (_, k) => String(offs[k + 1]).padStart(10, "0") + " 00000 n \n").join("")
    );
    add(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  },
};

export { ExportPdf };
