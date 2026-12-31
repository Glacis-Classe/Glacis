"""Cliquets de la page de présentation : le style ne reçoit pas de nouvelle couleur écrite en dur (vitrine/page.css)."""

import re
import unittest

import aide
from regles import PAGES

PAGE_CSS = aide.RACINE / "vitrine" / "page.css"
PAGE_JS = aide.RACINE / "vitrine" / "page.js"
PAGE_404 = aide.RACINE / "404.html"

# Plafonds. Ils ne font que baisser : après avoir ramené des
# couleurs aux variables de `:root`, abaisser ces nombres au compte réel ; jamais les relever, ajouter plutôt une
# variable à `:root` (ou écrire `rgba(var(--encre-rvb), 0.3)` pour une transparence).
COULEURS_EN_DUR_MAX = 0
COULEURS_DIFFERENTES_MAX = 0
IMPORTANT_MAX = 1
# Noms d'une ou deux lettres dans page.js (sauf i, j, k, x, y, dx, dy, x1, y1, x2, y2, w, h, e, n, id, _) : il n'en reste
# aucun depuis la nouvelle ouverture (10 décembre 2026) ; ce plafond ne se relève jamais.
NOMS_COURTS_JS_MAX = 0
NOMS_LIBRES = {"i", "j", "k", "x", "y", "dx", "dy", "x1", "y1", "x2", "y2", "w", "h", "e", "n", "id", "_"}

# Une couleur « en dur » : un code hexadécimal ou rgb/rgba/hsl/hsla écrit avec des chiffres.
# `rgba(var(--…), 0.3)` n'en est pas une : elle reprend une variable.
COULEUR = re.compile(r"#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|(?:rgba?|hsla?)\(\s*\d[^)]*\)")


def style_hors_palette():
    """Le texte de page.css sans commentaires et sans le ou les blocs `:root` (la palette, où les couleurs sont permises)."""
    texte = re.sub(r"/\*.*?\*/", "", PAGE_CSS.read_text(encoding="utf-8"), flags=re.S)
    for bloc in re.findall(r":root\s*{.*?}", texte, re.S):
        texte = texte.replace(bloc, "")
    return texte


def noms_courts_de_page_js():
    """Les noms d'une ou deux lettres que page.js déclare (variables, paramètres de fonction), un par déclaration.
    Lecture approchée : commentaires et chaînes retirés, puis `const x`, `(a, b) =>`, `a =>` et `function (a)`."""
    texte = re.sub(r"/\*.*?\*/|//[^\n]*", "", PAGE_JS.read_text(encoding="utf-8"), flags=re.S)
    texte = re.sub(r"`[^`]*`|'[^'\n]*'|\"[^\"\n]*\"", "''", texte)
    noms = re.findall(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]?)(?![\w$])", texte)
    parametres = re.findall(r"(?:\(([^()]*)\)|\b([A-Za-z_$][\w$]*))\s*=>|\bfunction\s*\w*\s*\(([^()]*)\)", texte)
    for avec_parentheses, seul, fonction in parametres:
        for nom in (avec_parentheses or seul or fonction).split(","):
            noms.append(nom.split("=")[0].strip())
    return [nom for nom in noms if re.fullmatch(r"[A-Za-z_$][\w$]?", nom) and nom not in NOMS_LIBRES]


class NomsDeLaPage(unittest.TestCase):
    def test_pas_de_nouveau_nom_court_dans_page_js(self):
        """Un nom d'une ou deux lettres de plus dans page.js : lui donner un nom entier, en français."""
        courts = noms_courts_de_page_js()
        self.assertLessEqual(len(courts), NOMS_COURTS_JS_MAX, f"noms courts : {sorted(set(courts))}")

    def test_le_plafond_des_noms_courts_suit_les_baisses(self):
        """Quand des noms courts disparaissent, abaisser NOMS_COURTS_JS_MAX au compte réel."""
        self.assertEqual(len(noms_courts_de_page_js()), NOMS_COURTS_JS_MAX, "abaisser NOMS_COURTS_JS_MAX")


class CouleursDeLaPage(unittest.TestCase):
    def test_le_compte_ne_monte_pas(self):
        """page.css ne contient pas plus de couleurs écrites en dur que le plafond, ni plus de teintes différentes."""
        couleurs = COULEUR.findall(style_hors_palette())
        self.assertLessEqual(
            len(couleurs),
            COULEURS_EN_DUR_MAX,
            "page.css : une couleur écrite en dur de plus que le plafond ; la mettre dans :root ou reprendre une variable",
        )
        self.assertLessEqual(len({couleur.lower() for couleur in couleurs}), COULEURS_DIFFERENTES_MAX)

    def test_le_plafond_suit_les_baisses(self):
        """Si des couleurs ont été ramenées aux variables, le plafond doit descendre avec elles (le cliquet se resserre)."""
        couleurs = COULEUR.findall(style_hors_palette())
        self.assertGreaterEqual(
            len(couleurs),
            COULEURS_EN_DUR_MAX,
            "abaisser COULEURS_EN_DUR_MAX au compte réel dans outils/tests/test_page.py",
        )
        self.assertGreaterEqual(
            len({couleur.lower() for couleur in couleurs}),
            COULEURS_DIFFERENTES_MAX,
            "abaisser COULEURS_DIFFERENTES_MAX",
        )

    def test_pas_de_important_en_plus(self):
        texte = re.sub(r"/\*.*?\*/", "", PAGE_CSS.read_text(encoding="utf-8"), flags=re.S)
        self.assertLessEqual(texte.count("!important"), IMPORTANT_MAX)

    def test_le_script_n_ecrit_pas_de_couleur(self):
        """Les couleurs vivent dans la feuille de style : le script lit des variables ou ajoute des classes."""
        self.assertEqual(COULEUR.findall(PAGE_JS.read_text(encoding="utf-8")), [])


class PageIntrouvable(unittest.TestCase):
    """404.html garde son petit style à elle (sans dépendre de page.css) : sa palette ne doit pas s'éloigner de celle de la page."""

    def test_palette_identique(self):
        """Chaque couleur de la palette de la 404 (écrite en hexadécimal) est, dans page.css, la même couleur : écrite en
        hexadécimal, ou en composantes (--encre-rvb: 31, 45, 85)."""
        feuille = PAGE_CSS.read_text(encoding="utf-8")
        racine = re.search(r":root\s*{([^}]*)}", PAGE_404.read_text(encoding="utf-8")).group(1)
        variables = re.findall(r"--([\w-]+):\s*#([0-9a-fA-F]{6})", racine)
        self.assertGreaterEqual(len(variables), 5)
        for nom, hexa in variables:
            rvb = ", ".join(str(int(hexa[i : i + 2], 16)) for i in (0, 2, 4))
            ecrite = re.search(rf"--{nom}:\s*#{hexa}\b", feuille, re.I) or re.search(
                rf"--{nom}-rvb:\s*{rvb}\s*;", feuille
            )
            self.assertTrue(ecrite, f"404.html : --{nom} (#{hexa}) n'est plus la couleur de page.css")

    def test_pas_de_nouvelle_couleur_dans_404(self):
        """Une couleur de plus dans la 404 : la mettre dans sa palette. Plafond au 29 novembre 2026 : les 5 de :root, le blanc du bouton et le bleu du focus."""
        style = re.search(r"<style>(.*?)</style>", PAGE_404.read_text(encoding="utf-8"), re.S).group(1)
        self.assertLessEqual(len(COULEUR.findall(style)), 7)


class TitresEtClavier(unittest.TestCase):
    """Ce que cherche d'abord un lecteur d'écran : un titre principal par page, et un lien qui saute la barre du site."""

    def test_un_titre_principal_visible(self):
        for nom in PAGES:
            with self.subTest(page=nom):
                titres = re.findall(r"<h1\b[^>]*>", (aide.RACINE / nom).read_text(encoding="utf-8"))
                self.assertEqual(len(titres), 1)
                self.assertNotIn("cache", titres[0])

    def test_aller_au_contenu(self):
        for nom in PAGES:
            with self.subTest(page=nom):
                texte = (aide.RACINE / nom).read_text(encoding="utf-8")
                self.assertRegex(texte, r'<body>\s*<a class="allerAuContenu[^"]*" href="#haut">')
                self.assertIn('<main id="haut" tabindex="-1">', texte)


if __name__ == "__main__":
    unittest.main()
