#!/usr/bin/env python3
"""Vérifie que le mode d'emploi suit le code.

    python3 build/verifier-manuel.py              bilan : fonctions sans page, pages orphelines, captures
    python3 build/verifier-manuel.py --liste      toutes les fonctions trouvées dans le code, avec leur page
    python3 build/verifier-manuel.py --abaisser   retire de build/manuel-autorises.txt les fonctions qui ont une page

Le mode d'emploi est écrit dans docs/manuel/chapitres/*.md ; chaque chapitre dit, dans son en-tête, les fonctions
qu'il décrit (ligne « couvre: outil:minuteur, widget:minuteur »). Ce script relit le code de src/ pour dresser la
liste des fonctions visibles (outils, tableaux, rituels, outils de Préparer, widgets, fonctions du dock, applis
intégrées), puis compare. Une fonction sans page est refusée, sauf si elle figure dans build/manuel-autorises.txt :
cette liste ne fait que raccourcir (comme les autres plafonds du dépôt). Il refuse aussi une page qui décrit une
fonction disparue, une capture citée par un chapitre sans scène dans docs/manuel/scenes.json, une scène dont la
classe d'exemple n'est pas dans docs/manuel/classes.json, et un chapitre dont une marque de mise en forme (« ** »,
« | »…) resterait visible dans le PDF.
Code de sortie 0 si tout va bien, 1 sinon. Bibliothèque standard seulement.
"""

import hashlib, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import applis_atelier  # noqa: E402
import texte_du_manuel  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
SOURCES = RACINE / "src"
MANUEL = RACINE / "docs" / "manuel"
CHAPITRES = MANUEL / "chapitres"
SCENES = MANUEL / "scenes.json"
CLASSES = MANUEL / "classes.json"
EMPREINTE = MANUEL / "empreinte.txt"
AUTORISES = RACINE / "build" / "manuel-autorises.txt"

# Familles de fonctions visibles : famille → (motif de l'appel qui déclare, motif du nom dans cet appel).
# Le nom est pris dans le texte de l'appel (parenthèses équilibrées), pour ne pas compter un « id » pris ailleurs.
DECLARATIONS = {
    "outil": (r"\bdeclarerOutils\(", r'\bid:\s*"([\w-]+)"'),
    "tableau": (r"\bTableau\.declarerOnglet\(", r'^\(\s*"([\w-]+)"'),
    "preparer": (r"\bPreparer\.declarerOutil\(", r'^\(\s*"([\w-]+)"'),
    "widget": (r"\bWidgets\.declarer\(", r'^\(\s*"([\w-]+)"'),
    "fonction": (r"\bLanceur\.declarerFonction\(", r'\bcle:\s*"f:([\w-]+)"'),
}
# Les écrans de base ne se déclarent auprès d'aucun registre : ils sont écrits ici (un écran nouveau s'y ajoute).
ECRANS = ["accueil", "rituels", "tableaux", "explorer", "boite-a-outils", "reglages", "assistant", "remplacant"]
MOTIF_COUVRE = re.compile(r"^couvre:\s*(.*)$", re.MULTILINE)
MOTIF_IMAGE = re.compile(r"!\[[^\]]*\]\(images/([\w-]+)\.png\)")


def texte_appel(texte, debut, ouvrante="(", fermante=")"):
    """Rend le texte d'un appel (ou d'un bloc), de son signe ouvrant (position « debut ») au fermant qui lui répond."""
    profondeur = 0
    for position in range(debut, len(texte)):
        caractere = texte[position]
        if caractere == ouvrante:
            profondeur += 1
        elif caractere == fermante:
            profondeur -= 1
            if profondeur == 0:
                return texte[debut : position + 1]
    return texte[debut:]


def objets_etales(texte, appel):
    """Les noms d'un objet étalé dans l'appel (« ...Object.entries(MP_FEN) ») : relus dans sa déclaration du fichier."""
    noms = []
    for objet in re.findall(r"Object\.(?:entries|values)\((\w+)\)", appel):
        declaration = re.search(rf"\bconst {objet}\s*=\s*", texte)
        if declaration:
            bloc = texte_appel(texte, texte.index("{", declaration.end()), "{", "}")
            noms += re.findall(r'\bid:\s*"([\w-]+)"', bloc)
    return noms


def noms_declares(texte, motif_appel, motif_nom):
    """Les noms déclarés dans un fichier par une famille : chaque appel, puis le nom pris dans le texte de l'appel."""
    noms = []
    for appel_trouve in re.finditer(motif_appel, texte):
        appel = texte_appel(texte, appel_trouve.end() - 1)
        noms += re.findall(motif_nom, appel, re.MULTILINE)
        noms += objets_etales(texte, appel)
    return noms


def familles_ecrites_a_part():
    """Les familles qui ne passent pas par un appel : écrans de base, minuteur (écrit dans la liste des outils),
    rituels (registre), tableaux de base, Préparer › Journée, applis intégrées (un dossier chacune)."""
    trouvees = [f"ecran:{nom}" for nom in ECRANS]
    outils = (SOURCES / "outils" / "outils.js").read_text(encoding="utf-8")
    liste_outils = texte_appel(outils, outils.index("[", outils.index("const OUTILS")), "[", "]")
    trouvees += [f"outil:{nom}" for nom in re.findall(r'\bid:\s*"([\w-]+)"', liste_outils)]
    registre = (SOURCES / "rituels" / "rituels-registre.js").read_text(encoding="utf-8")
    liste = texte_appel(registre, registre.index("[", registre.index("const RITUELS")), "[", "]")
    trouvees += [f"rituel:{nom}" for nom in re.findall(r'^\s{4}id:\s*"([\w-]+)"', liste, re.MULTILINE)]
    tableaux = (SOURCES / "tableaux" / "tableaux.js").read_text(encoding="utf-8")
    bloc = re.search(r"const TYPES_TAB = \{(.*?)\};", tableaux, re.DOTALL).group(1)
    trouvees += [f"tableau:{nom}" for nom in re.findall(r"^\s*(\w+):", bloc, re.MULTILINE)]
    if re.search(
        r"\bPreparer\.declarerJournee\(", "".join(module.read_text(encoding="utf-8") for module in fichiers_js())
    ):
        trouvees.append("preparer:journee")
    trouvees += [f"appli:{identifiant}" for identifiant in applis_atelier.identifiants()]
    return trouvees


def fichiers_js():
    """Les modules de la page (src/)."""
    return sorted(SOURCES.rglob("*.js"))


def inventaire():
    """Toutes les fonctions visibles trouvées dans le code, écrites « famille:nom », sans doublon, triées."""
    trouvees = familles_ecrites_a_part()
    for fichier in fichiers_js():
        texte = fichier.read_text(encoding="utf-8")
        for famille, (motif_appel, motif_nom) in DECLARATIONS.items():
            trouvees += [f"{famille}:{nom}" for nom in noms_declares(texte, motif_appel, motif_nom)]
    return sorted(set(trouvees))


def chapitres():
    """Chaque chapitre du mode d'emploi : {chemin : (fonctions couvertes, captures citées)}."""
    resultat = {}
    for fichier in sorted(CHAPITRES.glob("*.md")) if CHAPITRES.exists() else []:
        texte = fichier.read_text(encoding="utf-8")
        couvre = [nom.strip() for ligne in MOTIF_COUVRE.findall(texte) for nom in ligne.split(",") if nom.strip()]
        resultat[fichier.relative_to(RACINE).as_posix()] = (couvre, MOTIF_IMAGE.findall(texte))
    return resultat


def lire_autorises():
    """Les fonctions encore admises sans page (build/manuel-autorises.txt, lignes non vides hors commentaires)."""
    if not AUTORISES.exists():
        return set()
    lignes = AUTORISES.read_text(encoding="utf-8").splitlines()
    return {ligne.strip() for ligne in lignes if ligne.strip() and not ligne.startswith("#")}


def empreinte_sources():
    """Empreinte des sources du mode d'emploi (chapitres, scènes, classes d'exemple) : dit s'il faut refabriquer le PDF."""
    calcul = hashlib.sha256()
    for fichier in sorted(CHAPITRES.glob("*.md")) + [source for source in (SCENES, CLASSES) if source.exists()]:
        calcul.update(fichier.read_bytes())
    return calcul.hexdigest()[:16]


def controler(fonctions, pages, autorises):
    """Compare le code et le mode d'emploi ; rend (erreurs, avis), listes de phrases à afficher."""
    erreurs, avis = [], []
    couvertes = {nom for couvre, _ in pages.values() for nom in couvre}
    for nom in sorted(set(fonctions) - couvertes - autorises):
        erreurs.append(f"{nom} : fonction nouvelle sans page dans docs/manuel/chapitres/ (ajouter « couvre: {nom} »)")
    for nom in sorted(autorises & couvertes):
        avis.append(f"{nom} a maintenant sa page : python3 build/verifier-manuel.py --abaisser")
    for nom in sorted(autorises - set(fonctions)):
        avis.append(f"{nom} n'existe plus dans le code : python3 build/verifier-manuel.py --abaisser")
    for chemin, (couvre, _) in pages.items():
        for nom in sorted(set(couvre) - set(fonctions)):
            erreurs.append(f"{chemin} décrit « {nom} », qui n'existe pas (ou plus) dans le code")
    erreurs += controler_scenes(pages) + controler_mise_en_forme()
    return erreurs, avis + controler_empreinte(pages)


def controler_scenes(pages):
    """Chaque capture citée a sa scène dans scenes.json, et la classe d'exemple d'une scène existe dans classes.json."""
    scenes = json.loads(SCENES.read_text(encoding="utf-8")) if SCENES.exists() else {}
    classes = json.loads(CLASSES.read_text(encoding="utf-8"))["classes"] if CLASSES.exists() else {}
    erreurs = [
        f"scenes.json, scène « {nom} » : classe « {scene['classe']} » absente de classes.json"
        for nom, scene in scenes.items()
        if scene.get("classe") and scene["classe"] not in classes
    ]
    for chemin, (_, images) in pages.items():
        for image in images:
            if image not in scenes:
                erreurs.append(f"{chemin} cite images/{image}.png : scène « {image} » absente de scenes.json")
    return erreurs


def controler_mise_en_forme():
    """Chaque chapitre se traduit en entier : aucune marque de Markdown ne reste dans le texte imprimé."""
    erreurs = []
    for fichier in sorted(CHAPITRES.glob("*.md")):
        try:
            page = texte_du_manuel.chapitre_html(fichier.read_text(encoding="utf-8"), lambda legende, scene: "")
        except ValueError as probleme:
            erreurs.append(f"{fichier.name} : {probleme}")
            continue
        for ligne in texte_du_manuel.marques_restantes(page):
            erreurs.append(f"{fichier.name} : mise en forme non comprise, « {ligne[:80]} » (docs/manuel/LISEZ-MOI.md)")
    return erreurs


def controler_empreinte(pages):
    """Avis seulement : le PDF a été fabriqué avec d'autres chapitres (il se refabrique avant une publication)."""
    if not pages:
        return []
    ancienne = EMPREINTE.read_text(encoding="utf-8").split()[0] if EMPREINTE.exists() else ""
    if ancienne != empreinte_sources():
        return ["le PDF du mode d'emploi ne suit plus ses chapitres : python3 build/manuel.py (avant de publier)"]
    return []


def abaisser(fonctions, pages, autorises):
    """Réécrit build/manuel-autorises.txt sans les fonctions qui ont une page ou qui ont disparu du code."""
    couvertes = {nom for couvre, _ in pages.values() for nom in couvre}
    restantes = sorted((autorises & set(fonctions)) - couvertes)
    entete = [ligne for ligne in AUTORISES.read_text(encoding="utf-8").splitlines() if ligne.startswith("#")]
    AUTORISES.write_text("\n".join(entete + restantes) + "\n", encoding="utf-8")
    print(f"build/manuel-autorises.txt : {len(autorises)} → {len(restantes)} fonction(s) sans page admise(s).")


def main():
    """Lit les arguments, dresse l'inventaire, compare, affiche le bilan."""
    fonctions, pages, autorises = inventaire(), chapitres(), lire_autorises()
    if "--abaisser" in sys.argv:
        return abaisser(fonctions, pages, autorises) or 0
    if "--liste" in sys.argv:
        for nom in fonctions:
            page = next((chemin for chemin, (couvre, _) in pages.items() if nom in couvre), "—")
            print(f"{nom:28} {page}")
        return 0
    erreurs, avis = controler(fonctions, pages, autorises)
    for phrase in avis:
        print("  ·", phrase)
    for phrase in erreurs:
        print("  ✗", phrase)
    couvertes = len({nom for couvre, _ in pages.values() for nom in couvre} & set(fonctions))
    print(f"Mode d'emploi : {couvertes} fonction(s) sur {len(fonctions)} décrite(s), {len(pages)} chapitre(s).")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
