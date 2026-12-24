"""La page « Sous le capot » cite le code de Glacis : ses extraits et ses liens doivent rester vrais quand le code change."""

import html
import json
import re
import unittest

import aide

DEPOT = aide.RACINE.parent
PAGE = (aide.RACINE / "sous-le-capot.html").read_text(encoding="utf-8")
ADRESSE = "https://github.com/Glacis-Classe/Glacis/blob/main/"


def fichier_du_depot(chemin):
    """Le fichier cité, dans ce dépôt ; dans l'atelier, les actions du dépôt public sont rangées sous .github/."""
    prepare = DEPOT / "public" / "github" / chemin.removeprefix(".github/")
    return prepare if chemin.startswith(".github/") and prepare.is_file() else DEPOT / chemin


def fichiers_non_publies():
    """Les fichiers et dossiers que l'export garde dans l'atelier (aucun dans le dépôt public, qui n'a pas ce réglage)."""
    reglages = DEPOT / "build" / "forge.json"
    if not reglages.is_file():
        return []
    return json.loads(reglages.read_text(encoding="utf-8"))["depots"]["ma-classe"]["exclus"]


class LiensVersLeCode(unittest.TestCase):
    def test_chaque_fichier_cite_existe_et_est_publie(self):
        chemins = re.findall(re.escape(ADRESSE) + r'([^"#]+)', PAGE)
        self.assertGreater(len(chemins), 10)
        for chemin in chemins:
            with self.subTest(chemin=chemin):
                self.assertTrue(fichier_du_depot(chemin).is_file(), "fichier absent : corriger le lien de la page")
                if not chemin.startswith(".github/"):
                    self.assertFalse(
                        any(
                            chemin == exclu or (exclu.endswith("/") and chemin.startswith(exclu))
                            for exclu in fichiers_non_publies()
                        ),
                        "fichier gardé dans l'atelier : le lien serait mort dans le dépôt public",
                    )


class ExtraitsDuCode(unittest.TestCase):
    def test_chaque_extrait_est_celui_du_fichier(self):
        """Les lignes montrées se suivent dans le fichier cité (l'indentation ne compte pas)."""
        extraits = re.findall(r'aria-label="Extrait de ([^"]+)"><code>(.*?)</code>', PAGE, re.S)
        self.assertGreaterEqual(len(extraits), 3)
        for chemin, code in extraits:
            with self.subTest(chemin=chemin):
                montrees = [ligne.strip() for ligne in html.unescape(code).splitlines()]
                source = [ligne.strip() for ligne in fichier_du_depot(chemin).read_text(encoding="utf-8").splitlines()]
                self.assertIn("\n".join(montrees), "\n".join(source), "le code a changé : reprendre l'extrait")


class DossierDeLaClasse(unittest.TestCase):
    def test_chaque_sous_dossier_cite_existe_dans_glacis(self):
        """Les données sont décrites dans docs/reference/DONNEES.md, comparé au code par build/donnees.mjs."""
        listes = re.findall(r'<ul class="rangement">.*?</ul>', PAGE, re.S)
        noms = re.findall(r"<li><b>([^<]+)</b>", "".join(listes))
        self.assertGreaterEqual(len(noms), 10)
        donnees = (DEPOT / "docs" / "reference" / "DONNEES.md").read_text(encoding="utf-8")
        self.assertEqual([nom for nom in noms if f"{nom}/" not in donnees], [], "sous-dossier inconnu de Glacis")


if __name__ == "__main__":
    unittest.main()
