"""Petits PDF de test générés en mémoire, sans données de classe."""


def pdf_pages(nombre, largeur=200, hauteur=300):
    """PDF de « nombre » pages unies ; largeur > hauteur : pages en paysage."""
    flux = f"0 0.5 0.2 rg 0 0 {largeur} {hauteur} re f 1 1 1 rg 0 0 20 20 re f"
    objets = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [%s] /Count %d >>" % (" ".join(f"{i + 3} 0 R" for i in range(nombre)), nombre),
    ]
    objets += [
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {largeur} {hauteur}] /Contents {nombre + 3} 0 R >>"
        for _ in range(nombre)
    ]
    objets.append(f"<< /Length {len(flux)} >>\nstream\n{flux}\nendstream")
    return fichier_pdf(objets)


LARGEURS_HELVETICA = (
    "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 "
    "584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 "
    "667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 "
    "556 500 722 500 500 500 334 260 334 584"
)
"""La largeur des signes de Helvetica, du numéro 32 au numéro 126."""


def pdf_de_texte(pages, largeur=595, hauteur=842):
    """PDF aux pages écrites en noir, en Helvetica 24 : pour chaque page, ses lignes (x, y, texte), et leur
    encre si elle n'est pas noire (« 1 1 1 » : blanc)."""
    police = (
        f"/BaseFont /Helvetica /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 126 /Widths [{LARGEURS_HELVETICA}]"
    )
    polices = f"<< /Font << /F1 << /Type /Font /Subtype /Type1 {police} >> >> >>"
    noeuds = " ".join(f"{3 + 2 * rang} 0 R" for rang in range(len(pages)))
    objets = ["<< /Type /Catalog /Pages 2 0 R >>", f"<< /Type /Pages /Kids [{noeuds}] /Count {len(pages)} >>"]
    for rang, lignes in enumerate(pages):
        flux = "".join(
            f"BT {(encre or ['0 0 0'])[0]} rg /F1 24 Tf 1 0 0 1 {x} {y} Tm ({texte}) Tj ET\n"
            for x, y, texte, *encre in lignes
        )
        objets.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {largeur} {hauteur}] /Resources {polices} /Contents {4 + 2 * rang} 0 R >>"
        )
        objets.append(f"<< /Length {len(flux)} >>\nstream\n{flux}\nendstream")
    return fichier_pdf(objets)


def fichier_pdf(objets):
    """Un fichier PDF fait de ces objets, avec la table qui dit où chacun commence."""
    out, positions = b"%PDF-1.4\n", []
    for i, objet in enumerate(objets, 1):
        positions.append(len(out))
        out += f"{i} 0 obj\n{objet}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objets) + 1}\n0000000000 65535 f \n".encode()
    out += b"".join(b"%010d 00000 n \n" % position for position in positions)
    return out + f"trailer\n<< /Size {len(objets) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
