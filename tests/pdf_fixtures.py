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
    out, positions = b"%PDF-1.4\n", []
    for i, objet in enumerate(objets, 1):
        positions.append(len(out))
        out += f"{i} 0 obj\n{objet}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objets) + 1}\n0000000000 65535 f \n".encode()
    out += b"".join(b"%010d 00000 n \n" % position for position in positions)
    return out + f"trailer\n<< /Size {len(objets) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
