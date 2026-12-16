#!/usr/bin/env python3
"""Vérifie que la documentation reste vraie et qu'on s'y retrouve (décision du 2 décembre 2026).

    python3 build/documentation-lisible.py              bilan : chemins cités qui n'existent pas, dossiers sans fiche
    python3 build/documentation-lisible.py --abaisser   retire de la liste des écarts admis ceux qui sont corrigés

Trois contrôles :
- chemins cités : un fichier ou un dossier cité entre accents graves dans un document de référence (`src/…`,
  `build/…`, `tests/…`, `coeur/…`…) existe encore. Les documents d'histoire (journal, décisions, audits, chantiers,
  dettes, feuille de route, changelog, archives) gardent le droit de citer ce qui a disparu ;
- fiche de dossier : chaque dossier de src/ a son LISEZ-MOI.md (ce qu'il contient, par où commencer la lecture) ;
- nombres de la porte d'entrée : les modules JavaScript, les feuilles de style et les scénarios comptés dans README.md
  et docs/GUIDE_DE_SURVIE.md sont justes. « environ 270 modules JavaScript » peut s'écarter de 10 % du vrai nombre ;
  « 143 scénarios », sans « environ », est exact.

Les écarts d'aujourd'hui sont dans build/documentation-autorisee.txt : cette liste ne fait que raccourcir (accord pour y ajouter une ligne). Code de sortie 0 si tout va bien, 1 sinon. Bibliothèque standard seulement.
"""

import re, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
LISTE = RACINE / "build" / "documentation-autorisee.txt"
ENTETE = (
    "# Écarts admis de la documentation (build/documentation-lisible.py) : « chemin DOCUMENT CITÉ » ou « fiche DOSSIER ».\n"
    "# Cette liste ne fait que raccourcir : python3 build/documentation-lisible.py --abaisser.\n"
)
# Documents qui racontent l'histoire : ils peuvent citer un fichier retiré depuis.
HISTOIRE = (
    "JOURNAL",
    "DECISIONS",
    "CHANGELOG",
    "DETTES",
    "AUDIT_",
    "BILAN_",
    "CHANTIERS",
    "FEUILLE_DE_ROUTE",
    "ESSAI_",
    "ETAT_DEPOTS",
    "REFONTE",
    "LISIBILITE_MESURES",
)
# Les documents qu'un débutant lit d'abord : leurs nombres doivent être justes.
PORTE_D_ENTREE = ("README.md", "docs/GUIDE_DE_SURVIE.md")
# Ce que ces documents comptent : la chose comptée telle qu'elle s'écrit après le nombre.
CHOSES_COMPTEES = ("modules JavaScript", "feuilles de style", "scénarios")
ECART_ADMIS_AVEC_ENVIRON = 0.10
DEBUTS = "src|build|tests|docs|tauri|themes|vendor|coeur|outils|tableaux|journee|preparer|rituels|atelier|eleves|applis"
MOTIF_CHEMIN = re.compile(rf"`((?:{DEBUTS})/[\w./-]+?)`")


def documents_de_reference():
    """Les documents qui décrivent l'état d'aujourd'hui : docs/ (hors histoire et archives), AGENTS.md, README.md."""
    documents = [RACINE / "AGENTS.md", RACINE / "README.md"]
    for document in sorted((RACINE / "docs").rglob("*.md")):
        if "historique" not in document.parts and not document.name.startswith(HISTOIRE):
            documents.append(document)
    return [document for document in documents if document.exists()]


# fichiers de l'atelier, absents du dépôt public (retirés à l'export) : là-bas, leur mention n'est pas un écart
INTERNES = {
    "build/exporter-public.py",
    "build/publier-appli.py",
    "build/publier-version.py",
    "build/ranger-journal.py",
    "build/verifier-documentation.py",
    "docs/DECISIONS.md",
    "docs/JOURNAL_INTERVENTIONS.md",
    "docs/historique/",
    "tests/garde_export.py",
}


def chemin_existe(chemin, document):
    """Vrai si le chemin cité existe depuis la racine, src/, l'application (tauri/src-tauri), les applis intégrées ou
    le dossier du document : la documentation écrit souvent « coeur/x.js » pour « src/coeur/x.js »."""
    bases = (RACINE, RACINE / "src", RACINE / "tauri" / "src-tauri", RACINE / "src" / "applis" / "integrees")
    if chemin in INTERNES and not (RACINE / chemin).exists():
        return True
    return any((base / chemin).exists() for base in bases + (document.parent,))


def chemins_absents():
    """Les écarts « chemin DOCUMENT CITÉ » : chemins cités par un document de référence et introuvables."""
    ecarts = []
    for document in documents_de_reference():
        for cite in MOTIF_CHEMIN.findall(document.read_text(encoding="utf-8")):
            chemin = cite.rstrip(".")
            if any(signe in chemin for signe in "*<{") or chemin_existe(chemin, document):
                continue
            ecarts.append(f"chemin {document.relative_to(RACINE).as_posix()} {chemin}")
    return ecarts


def fiches_absentes():
    """Les écarts « fiche DOSSIER » : dossiers de src/ sans LISEZ-MOI.md."""
    dossiers = sorted(dossier for dossier in (RACINE / "src").iterdir() if dossier.is_dir())
    return [f"fiche src/{dossier.name}/" for dossier in dossiers if not (dossier / "LISEZ-MOI.md").exists()]


def compter_vraiment():
    """Le vrai nombre de chaque chose comptée : modules .js et feuilles .css de src/ (hors applis intégrées, qui sont
    des pages à part), scénarios de la liste TESTS de tests/tout.py."""
    src = RACINE / "src"
    hors_applis = [chemin for chemin in src.rglob("*") if "integrees" not in chemin.relative_to(src).parts]
    liste = re.search(r"TESTS\s*=\s*\[(.*?)\]", (RACINE / "tests" / "tout.py").read_text(encoding="utf-8"), re.S)
    return {
        "modules JavaScript": sum(1 for chemin in hors_applis if chemin.suffix == ".js"),
        "feuilles de style": sum(1 for chemin in hors_applis if chemin.suffix == ".css"),
        "scénarios": len(re.findall(r"[\"'](\w+)[\"']", liste.group(1))) if liste else 0,
    }


def nombres_faux():
    """Les écarts « nombre DOCUMENT CHOSE CITÉ » : un nombre de la porte d'entrée qui ne dit plus vrai."""
    vrais, ecarts = compter_vraiment(), []
    for nom_document in PORTE_D_ENTREE:
        texte = (RACINE / nom_document).read_text(encoding="utf-8")
        for chose in CHOSES_COMPTEES:
            for environ, nombre in re.findall(rf"(environ\s+)?(\d+)\s+{chose}", texte):
                ecart_admis = vrais[chose] * ECART_ADMIS_AVEC_ENVIRON if environ else 0
                if abs(int(nombre) - vrais[chose]) <= ecart_admis:
                    continue
                cite = f"environ {nombre}" if environ else nombre
                print(f"  · {nom_document} écrit « {cite} {chose} » ; il y en a {vrais[chose]}.")
                ecarts.append(f"nombre {nom_document} {chose.replace(' ', '-')} {nombre}")
    return ecarts


def lire_admis():
    """Les écarts admis aujourd'hui (lignes de build/documentation-autorisee.txt hors commentaires)."""
    if not LISTE.exists():
        return set()
    lignes = LISTE.read_text(encoding="utf-8").splitlines()
    return {ligne.strip() for ligne in lignes if ligne.strip() and not ligne.startswith("#")}


def main():
    """Compare les écarts trouvés à ceux qui sont admis ; --abaisser réécrit la liste sans les écarts corrigés."""
    trouves, admis = set(chemins_absents() + fiches_absentes() + nombres_faux()), lire_admis()
    if "--abaisser" in sys.argv:
        restants = sorted(trouves & admis)
        LISTE.write_text(ENTETE + "\n".join(restants) + "\n", encoding="utf-8")
        print(f"build/documentation-autorisee.txt : {len(admis)} → {len(restants)} écart(s) admis.")
        return 0
    nouveaux = sorted(trouves - admis)
    for ecart in nouveaux:
        print("  ✗", ecart, "(corriger le document ou le nombre, ou créer la fiche du dossier)")
    corriges = len(admis - trouves)
    if corriges:
        print(f"  · {corriges} écart(s) corrigé(s) : python3 build/documentation-lisible.py --abaisser")
    print(f"Documentation : {len(trouves)} écart(s), dont {len(nouveaux)} nouveau(x).")
    return 1 if nouveaux else 0


if __name__ == "__main__":
    sys.exit(main())
