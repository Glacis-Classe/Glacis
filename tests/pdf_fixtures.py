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


def pdf_de_texte(pages, largeur=595, hauteur=842):
    """PDF aux pages écrites en noir, en Helvetica 24 : pour chaque page, ses lignes (x, y, texte)."""
    polices = "<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >>"
    noeuds = " ".join(f"{3 + 2 * rang} 0 R" for rang in range(len(pages)))
    objets = ["<< /Type /Catalog /Pages 2 0 R >>", f"<< /Type /Pages /Kids [{noeuds}] /Count {len(pages)} >>"]
    for rang, lignes in enumerate(pages):
        flux = "".join(f"BT /F1 24 Tf 1 0 0 1 {x} {y} Tm ({texte}) Tj ET\n" for x, y, texte in lignes)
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
