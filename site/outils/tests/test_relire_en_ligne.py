"""Relecture du site après la mise en ligne (outils/relire-en-ligne.py), sans réseau."""

import json
import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest import mock

import aide

relire = aide.charger("relire-en-ligne.py")


class Relecture(unittest.TestCase):
    def setUp(self):
        """Un _site/ minimal : la fiche des versions, la page à télécharger et l'application."""
        self.site = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.site)
        contenu = json.dumps({"canaux": {"stable": {"fichiers": {"classe": {"url": "stable/Glacis.txt"}}}}})
        for chemin, texte in {
            "versions.json": json.dumps({"contenu": contenu}),
            "stable/Glacis.txt": "<p>page</p>",
            "appli/latest.json": "{}",
            "index.html": "<p>accueil</p>",
        }.items():
            (self.site / chemin).parent.mkdir(exist_ok=True)
            (self.site / chemin).write_text(texte, encoding="utf-8")

    def relire(self, servir):
        """Lance la relecture, sans attendre entre deux lectures ; `servir` : ce que rend le site pour un chemin."""
        with (
            mock.patch.object(relire, "SITE", self.site),
            mock.patch.object(relire, "PAUSE", 0),
            mock.patch.object(relire, "lire_en_ligne", servir),
            redirect_stdout(StringIO()) as sortie,
        ):
            relire.main()
        return sortie.getvalue()

    def deposes(self, chemin):
        return (self.site / chemin).read_bytes()

    def test_fichiers_relus(self):
        """La fiche, la page qu'elle annonce et l'application ; pas les pages de présentation, que Cloudflare complète."""
        chemins = relire.fichiers_des_mises_a_jour(self.site)
        self.assertEqual(chemins, ["appli/latest.json", "stable/Glacis.txt", "versions.json"])

    def test_site_identique(self):
        self.assertIn("3 fichiers relus", self.relire(self.deposes))

    def test_page_modifiee_en_route(self):
        """Un script ajouté à la page par le site arrête la publication, et le message nomme le fichier."""
        with self.assertRaises(SystemExit) as arret:
            self.relire(lambda chemin: self.deposes(chemin) + (b"<script>" if chemin.endswith(".txt") else b""))
        self.assertIn("(stable/Glacis.txt)", str(arret.exception))

    def test_site_en_retard(self):
        """L'ancienne version servie les premières secondes n'est pas une erreur."""
        lectures = []

        def servir(chemin):
            lectures.append(chemin)
            return None if len(lectures) <= 3 else self.deposes(chemin)

        self.assertIn("3 fichiers relus", self.relire(servir))


if __name__ == "__main__":
    unittest.main()
