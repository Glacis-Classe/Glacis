"""Règles partagées (outils/regles.py) : ordre des versions, écriture des numéros, adresses, en-têtes."""

import unittest

import aide  # noqa: F401  (chemins des scripts)
import regles


class OrdreDesVersions(unittest.TestCase):
    def test_ordre(self):
        """L'ordre de Glacis : nombre par nombre, une version publiée après ses essais."""
        attendu = ["5.1", "5.2.9", "5.2.51", "6.0.0-beta.2", "6.0.0-beta.10", "6.0.0-rc.1", "6.0.0", "6.0.1"]
        melange = ["6.0.0", "6.0.0-beta.10", "5.2.51", "6.0.1", "6.0.0-rc.1", "5.1", "6.0.0-beta.2", "5.2.9"]
        self.assertEqual(sorted(melange, key=regles.ordre_version), attendu)

    def test_numero_court_et_long(self):
        """« 5.1 » vaut « 5.1.0 »."""
        self.assertEqual(regles.ordre_version("5.1"), regles.ordre_version("5.1.0"))


class EcritureDesNumeros(unittest.TestCase):
    def test_trois_nombres(self):
        self.assertEqual(regles.trois_nombres("5.1"), "5.1.0")
        self.assertEqual(regles.trois_nombres("6.0-beta.1"), "6.0.0-beta.1")
        self.assertEqual(regles.trois_nombres("6.0.0-beta.30"), "6.0.0-beta.30")

    def test_version_courte(self):
        """Comme la page (vitrine/page.js) et Glacis l'affichent."""
        self.assertEqual(regles.version_courte("6.0.0"), "6.0")
        self.assertEqual(regles.version_courte("6.0.0-beta.28"), "6.0 · bêta 28")
        self.assertEqual(regles.version_courte("6.0.0-rc.1"), "6.0 · version candidate 1")
        self.assertEqual(regles.version_courte("6.1.2"), "6.1.2")


class PagesEtEnTetes(unittest.TestCase):
    def test_adresses(self):
        self.assertEqual(regles.adresses("index.html"), ["/", "/index.html"])
        self.assertEqual(regles.adresses("coulisses.html"), ["/coulisses", "/coulisses.html"])
        self.assertEqual(regles.adresses("essayer/index.html"), ["/essayer/", "/essayer/index.html"])

    def test_pages_existent(self):
        """Chaque page de PAGES existe à la racine du dépôt."""
        for nom in regles.PAGES:
            self.assertTrue((aide.RACINE / nom).is_file(), nom)

    def test_lecture_des_en_tetes(self):
        """Les règles de _headers se lisent par adresse : la règle générale s'applique partout, une règle propre s'y ajoute."""
        texte = "# commentaire\n/*\n  X-Un: 1\n\n/\n  X-Deux: a: b\n/autre\n  X-Trois: 3\n"
        regles_lues = regles.lire_entetes(texte)
        self.assertEqual(regles_lues[0], ("/*", [("X-Un", "1")]))
        self.assertEqual(regles.entetes_pour(regles_lues, "/"), [("X-Un", "1"), ("X-Deux", "a: b")])
        self.assertEqual(regles.entetes_pour(regles_lues, "/vitrine/page.css"), [("X-Un", "1")])

    def test_dossiers_de_l_application(self):
        self.assertEqual(set(regles.DOSSIER_APPLI), {"stable", "essai"})


if __name__ == "__main__":
    unittest.main()
