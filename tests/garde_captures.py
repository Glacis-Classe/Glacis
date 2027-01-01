"""La comparaison de deux séries de captures (tests/captures.py --comparer), sans navigateur : sur des séries minuscules
fabriquées ici, elle répond « rien n'a changé » quand c'est vrai, et voit chaque façon de se tromper : pixel, texte,
style, écran ou relevé manquant, prise ratée. Dernière ligne : « erreurs: aucune » (critère de tests/tout.py)."""

import contextlib, io, json, pathlib, shutil, tempfile

from PIL import Image

from captures import comparer

COTE = 40
erreurs = []


def fabriquer(dossier):
    """Écrit une série de deux écrans unis, avec leurs relevés et leur index."""
    ecrans = dossier / "1366x768" / "origine"
    ecrans.mkdir(parents=True)
    for nom in ("accueil", "atelier"):
        Image.new("RGB", (COTE, COTE), (250, 250, 245)).save(ecrans / f"{nom}.png")
        (ecrans / f"{nom}.styles.json").write_text(json.dumps({"body": 1, "div0": 2}), encoding="utf-8")
    ecrire_l_index(dossier)


def ecrire_l_index(dossier, echecs=(), styles=True):
    """Écrit l'index de la série : la page prise, les échecs, et si les styles ont été relevés."""
    serie = {"ecrans": ["accueil", "atelier"], "echecs": [list(echec) for echec in echecs]}
    index = {"commit": "abc", "page": "123", "styles": styles, "series": {"1366x768/origine": serie}}
    (dossier / "index.json").write_text(json.dumps(index), encoding="utf-8")


def peindre(dossier, couleur):
    """Change un seul pixel de l'Accueil."""
    fichier = dossier / "1366x768" / "origine" / "accueil.png"
    image = Image.open(fichier).convert("RGB")
    image.putpixel((3, 3), couleur)
    image.save(fichier)


def effacer(dossier, motif):
    """Retire de la série les fichiers de ce nom."""
    for fichier in dossier.rglob(motif):
        fichier.unlink()


def sans_releve(dossier):
    """Une série prise sans --styles."""
    effacer(dossier, "*.styles.json")
    ecrire_l_index(dossier, styles=False)


# ce qu'on fait subir à la deuxième série, et si la comparaison doit le refuser
CAS = {
    "rien n'a changé": (lambda serie: None, False),
    "un bord qui tremble": (lambda serie: peindre(serie, (210, 250, 245)), False),
    "un seul pixel changé": (lambda serie: peindre(serie, (20, 30, 90)), True),
    "un texte ou un style changé": (
        lambda serie: (serie / "1366x768/origine/accueil.styles.json").write_text('{"body": 1, "div0": 3}'),
        True,
    ),
    "un écran de moins": (lambda serie: effacer(serie, "atelier.*"), True),
    "un relevé de moins": (lambda serie: effacer(serie, "atelier.styles.json"), True),
    "une série sans relevé": (sans_releve, True),
    "un écran qui ne s'est pas ouvert": (lambda serie: ecrire_l_index(serie, [["reglages", "délai dépassé"]]), True),
    "une série pas finie": (lambda serie: effacer(serie, "index.json"), True),
    "un dossier vide": (shutil.rmtree, True),
}


def refusee(avant, apres):
    """Vrai si la comparaison finit en erreur ; son texte n'est pas affiché."""
    with contextlib.redirect_stdout(io.StringIO()):
        return comparer(avant, apres) != 0


for cas, (abimer, attendu) in CAS.items():
    for sens in ("avant", "après"):  # la faute peut être d'un côté comme de l'autre
        with tempfile.TemporaryDirectory() as dossier:
            saine, abimee = pathlib.Path(dossier, "saine"), pathlib.Path(dossier, "abimee")
            fabriquer(saine)
            fabriquer(abimee)
            abimer(abimee)
            series = (abimee, saine) if sens == "avant" else (saine, abimee)
            if refusee(*series) != attendu:
                erreurs.append(f"{cas} ({sens}) : {'laissé passer' if attendu else 'refusé à tort'}")

print("erreurs:", erreurs or "aucune")
