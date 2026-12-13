"""Banque des attendus PS → CM2 (voir LISEZ-MOI.md de ce dossier) : lit les fichiers du dossier (mat.txt, m_eps.txt, CP.txt,
CE1.txt … CM2.txt, arts_c2.txt, arts_c3.txt) et écrit sur la sortie standard le tableau PROG_NIV_SRC de
src/resultats/programmes-niveaux.js. Usage : python3 gen.py > data.js. Les identifiants dépendent de l'ordre des lignes.
"""

import json, sys, os

DOSSIER = os.path.dirname(os.path.abspath(__file__))
CODES_DES_DISCIPLINES = {  # le code de deux lettres qui entre dans l'identifiant d'un attendu
    "francais": "fr",
    "maths": "ma",
    "qlm": "qm",
    "sciences": "sc",
    "hg": "hg",
    "emc": "em",
    "eps": "ep",
    "anglais": "lv",
    "arts": "ar",
    "evar": "va",
}
ORDRE_DES_DISCIPLINES = ["francais", "maths", "qlm", "sciences", "hg", "emc", "eps", "anglais", "arts", "evar"]
NIVEAUX = ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2"]
ARTS_PAR_NIVEAU = [  # niveau → fichiers d'arts plastiques et d'éducation musicale ajoutés à son fichier
    ("CP", ["arts_c2.txt"]),
    ("CE1", ["arts_c2.txt"]),
    ("CE2", ["arts_c2.txt"]),
    ("CM1", ["arts_c3.txt"]),
    ("CM2", ["arts_c3.txt"]),
]


def lire_sections(chemin):
    """Les sections d'un fichier (« # discipline | domaine », puis un attendu par ligne) : [[discipline, domaine, [attendus]]]."""
    sections = []
    section_courante = None
    for ligne in open(chemin, encoding="utf-8"):
        ligne = ligne.rstrip("\n")
        if not ligne.strip():
            continue
        if ligne.startswith("#"):
            discipline, domaine = [partie.strip() for partie in ligne[1:].split("|", 1)]
            section_courante = [discipline, domaine, []]
            sections.append(section_courante)
        else:
            section_courante[2].append(ligne.strip())
    return sections


def lire_maternelle(niveaux):
    """Range dans niveaux (PS, MS, GS) les attendus de mat.txt et de m_eps.txt, une section par discipline et domaine."""
    for nom_du_fichier, discipline_fixe in [("mat.txt", None), ("m_eps.txt", "eps")]:
        for ligne in open(os.path.join(DOSSIER, nom_du_fichier), encoding="utf-8"):
            ligne = ligne.strip()
            if not ligne or ligne.startswith("#"):
                continue
            morceaux = ligne.split("|")
            if discipline_fixe:
                discipline, domaine, niveau, texte = discipline_fixe, morceaux[0], morceaux[1], morceaux[2]
            else:
                discipline, domaine, niveau, texte = morceaux
            sections = niveaux[niveau]
            section = next(
                (candidate for candidate in sections if candidate[0] == discipline and candidate[1] == domaine), None
            )
            if not section:
                section = [discipline, domaine, []]
                sections.append(section)
            section[2].append(texte)


def lire_elementaire(niveaux):
    """Range dans niveaux (CP à CM2) les attendus du fichier de chaque niveau, suivis de ceux des arts."""
    for niveau, fichiers_d_arts in ARTS_PAR_NIVEAU:
        niveaux[niveau] = lire_sections(os.path.join(DOSSIER, niveau + ".txt"))
        for fichier_d_arts in fichiers_d_arts:
            niveaux[niveau] += lire_sections(os.path.join(DOSSIER, fichier_d_arts))


def ecrire_le_tableau(niveaux):
    """Écrit sur la sortie standard le tableau JavaScript des attendus, et sur la sortie d'erreur les totaux."""
    lignes = []
    total = 0
    identifiants = set()
    for niveau in NIVEAUX:
        sections = sorted(niveaux[niveau], key=lambda section: ORDRE_DES_DISCIPLINES.index(section[0]))
        compteur_par_discipline = {}
        lignes.append(f'  ["{niveau}", [')
        for discipline, domaine, attendus in sections:
            elements = []
            for texte in attendus:
                texte = texte.strip()
                if not texte.endswith((".", "?", "!", ")")):
                    texte += "."
                compteur_par_discipline[discipline] = compteur_par_discipline.get(discipline, 0) + 1
                identifiant = (
                    f"{niveau.lower()}-{CODES_DES_DISCIPLINES[discipline]}{compteur_par_discipline[discipline]}"
                )
                assert identifiant not in identifiants
                identifiants.add(identifiant)
                assert len(texte) < 170, texte
                elements.append(f"[{json.dumps(identifiant)}, {json.dumps(texte, ensure_ascii=False)}]")
                total += 1
            lignes.append(
                f"    [{json.dumps(discipline)}, {json.dumps(domaine, ensure_ascii=False)}, [\n      "
                + ",\n      ".join(elements)
                + "]],"
            )
        lignes.append("  ]],")
    print("// total", total, file=sys.stderr)
    for niveau in niveaux:
        print(niveau, sum(len(section[2]) for section in niveaux[niveau]), file=sys.stderr)
    print("\n".join(lignes))


def main():
    """Lit les fichiers du dossier puis écrit le tableau des attendus de la maternelle au CM2."""
    niveaux = {niveau: [] for niveau in ["PS", "MS", "GS"]}
    lire_maternelle(niveaux)
    lire_elementaire(niveaux)
    ecrire_le_tableau(niveaux)


if __name__ == "__main__":
    main()
