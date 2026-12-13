"""Paquets de version (outils/paquet.py), rangement dans site/ (outils/assembler.py) et choix des Releases
(outils/releases.py), sans réseau ni installateur réel."""

import json
import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import aide

paquet = aide.charger("paquet.py")
assembler = aide.charger("assembler.py")
releases = aide.charger("releases.py")


def faux_paquet(dossier, version, signe=True):
    """Un paquet de version minimal, comme outils/paquet.py l'écrit (page factice, installateur factice)."""
    dossier.mkdir(parents=True)
    page = f'<meta name="glacis-version" content="{version}">'.encode()
    (dossier / "Glacis.html").write_bytes(page)
    (dossier / paquet.nom_installateur(version)).write_bytes(b"MZ")
    fiche = {"version": version, "date": "2026-12-13", "titre": "t", "notes": ["n"]}
    fiche["fichiers"] = {"classe": {"url": "Glacis.html", "taille": len(page), "sha256": "0"}}
    (dossier / "fiche.json").write_text(json.dumps(fiche), encoding="utf-8")
    plateforme = {"signature": "sig" if signe else "", "url": paquet.adresse_installateur(version)}
    fiche_appli = {"version": version, "notes": "n", "pub_date": "x", "platforms": {"windows-x86_64": plateforme}}
    (dossier / "latest.json").write_text(json.dumps(fiche_appli), encoding="utf-8")
    if "-" not in version:
        paquet.zipper(_en_ligne(dossier.parent), dossier / "essayer.zip")


def _en_ligne(racine):
    """Une version en ligne factice (index.html et un aperçu)."""
    dossier = racine / "en-ligne"
    (dossier / "apercus").mkdir(parents=True, exist_ok=True)
    (dossier / "index.html").write_text("<p>en ligne</p>", encoding="utf-8")
    (dossier / "apercus" / "a.jpg").write_bytes(b"jpg")
    return dossier


class Noms(unittest.TestCase):
    def test_installateur_et_adresse(self):
        self.assertEqual(paquet.nom_installateur("6.0.1"), "Glacis_6.0.1_x64-setup.exe")
        self.assertEqual(paquet.nom_installateur("6.1.0-beta.1"), "Glacis_6.1.0-beta.1_x64-setup-essai.exe")
        self.assertEqual(
            paquet.adresse_installateur("6.1.0-rc.2"),
            "https://glacis-classe.fr/appli/essai/Glacis_6.1.0-rc.2_x64-setup-essai.exe",
        )
        self.assertEqual(paquet.adresse_installateur("6.0.1"), "https://glacis-classe.fr/appli/Glacis_6.0.1_x64-setup.exe")

    def test_notes_de_la_version_du_code(self):
        """La version du code a ses notes : un titre et au moins une note."""
        titre, notes = paquet.lire_notes(paquet.version_du_code())
        self.assertTrue(titre)
        self.assertTrue(notes)


class Rangement(unittest.TestCase):
    def setUp(self):
        """site/ de test dans un dossier temporaire (assembler.SITE remplacé le temps du test)."""
        self.dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dossier)
        self.site = self.dossier / "site"
        self.site.mkdir()
        ancien = assembler.SITE
        assembler.SITE = self.site
        self.addCleanup(setattr, assembler, "SITE", ancien)

    def ranger(self, *versions, signe=True):
        """Fabrique un paquet par version et les range comme le ferait l'action."""
        paquets = []
        for version in versions:
            faux_paquet(self.dossier / version, version, signe)
            paquets.append(self.dossier / version)
        lus = [(dossier, *assembler.lire_paquet(dossier)) for dossier in paquets]
        with redirect_stdout(StringIO()):
            for dossier, fiche, fiche_appli, canal in lus:
                assembler.ranger(dossier, fiche, fiche_appli, canal)
            assembler.essai_suit_stable()
            assembler.controler(signe=True)

    def lire(self, chemin):
        return json.loads((self.site / chemin).read_text(encoding="utf-8"))

    def test_stable_seule(self):
        """Une stable seule : sa page, sa fiche, son installateur ; l'essai annonce la stable."""
        self.ranger("6.0.1")
        self.assertEqual(self.lire("entrees/stable.json")["fichiers"]["classe"]["url"], "stable/Glacis.html")
        self.assertTrue((self.site / "appli" / "Glacis_6.0.1_x64-setup.exe").is_file())
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.0.1")
        self.assertTrue((self.site / "essayer" / "apercus" / "a.jpg").is_file())

    def test_essai_plus_recent(self):
        """Une pré-version plus récente garde sa propre fiche d'application et son installateur."""
        self.ranger("6.0.1", "6.1.0-beta.1")
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.1.0-beta.1")
        self.assertTrue((self.site / "appli" / "essai" / "Glacis_6.1.0-beta.1_x64-setup-essai.exe").is_file())
        self.assertEqual(self.lire("entrees/essai.json")["fichiers"]["classe"]["url"], "essai/Glacis.html")

    def test_essai_depasse(self):
        """Une pré-version dépassée par la stable n'est plus annoncée, et son installateur n'est plus publié."""
        self.ranger("6.1.0", "6.1.0-rc.1")
        self.assertEqual(self.lire("appli/essai/latest.json")["version"], "6.1.0")
        self.assertEqual(list((self.site / "appli" / "essai").glob("*.exe")), [])

    def test_non_signe_refuse(self):
        with self.assertRaises(SystemExit):
            self.ranger("6.0.1", signe=False)


class Choix(unittest.TestCase):
    def test_stable_et_essai(self):
        self.assertEqual(
            releases.choisir(["6.0.0", "6.0.1", "6.1.0-beta.1", "6.1.0-beta.2"]),
            {"stable": "6.0.1", "essai": "6.1.0-beta.2"},
        )

    def test_essai_depasse(self):
        self.assertEqual(releases.choisir(["6.1.0-rc.1", "6.1.0"]), {"stable": "6.1.0"})

    def test_etiquettes(self):
        self.assertTrue(releases.ETIQUETTE.match("v6.1.0-beta.1"))
        self.assertFalse(releases.ETIQUETTE.match("6.1.0"))
        self.assertFalse(releases.ETIQUETTE.match("v6.1"))


if __name__ == "__main__":
    unittest.main()
