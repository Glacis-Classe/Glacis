"""Fiche pour les logithèques de Linux (outils/fiche_linux.py)."""

import json
import unittest

import aide  # noqa: F401  (chemins des scripts)
import fiche_linux

MODELE = (fiche_linux.LINUX / fiche_linux.NOM).read_text(encoding="utf-8")


class FicheLinux(unittest.TestCase):
    def test_preversion(self):
        """Une bêta est annoncée comme telle, avant la version qu'elle prépare, avec ses notes échappées."""
        fiche = fiche_linux.completer(MODELE, "9.9.0-beta.2", ["Un texte.", "Un « a < b »."], "2026-01-31")
        self.assertIn('<release version="9.9.0~beta.2" date="2026-01-31" type="development">', fiche)
        self.assertIn("<p>Un texte.</p>", fiche)
        self.assertIn("<p>Un « a &lt; b ».</p>", fiche)

    def test_version_stable_sans_notes(self):
        fiche = fiche_linux.completer(MODELE, "9.9.0", [], "2026-01-31")
        self.assertIn('<release version="9.9.0" date="2026-01-31" type="stable" />', fiche)

    def test_meme_resume_que_le_paquet(self):
        """Avant l'installation, la logithèque lit le paquet ; après, la fiche : le résumé ne doit pas changer."""
        reglages = json.loads((fiche_linux.RACINE / "tauri/src-tauri/tauri.linux.conf.json").read_text(encoding="utf-8"))
        self.assertIn(f"<summary>{reglages['bundle']['shortDescription']}</summary>", MODELE)


if __name__ == "__main__":
    unittest.main()
