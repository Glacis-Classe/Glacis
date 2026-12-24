"""Numéro du paquet Linux (outils/version_deb.py) : l'ordre de Linux est celui de Glacis."""

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import aide  # noqa: F401  (chemins des scripts)
import version_deb

CONTROLE = "Package: glacis\nVersion: {}\nArchitecture: amd64\nMaintainer: Essai\nDescription: Essai\n"


def numero_du_paquet(version):
    """Le numéro écrit dans le paquet pour une version de Glacis."""
    return version_deb.CHAMP_VERSION.search(version_deb.renumeroter(CONTROLE.format(version)))[1]


class VersionDuPaquet(unittest.TestCase):
    def test_ecriture(self):
        self.assertEqual(numero_du_paquet("6.1.0-beta.4"), "1:6.1.0~beta.4")
        self.assertEqual(numero_du_paquet("6.1.0"), "1:6.1.0")

    def test_deja_reecrit(self):
        """Lancé deux fois, l'outil s'arrête au lieu d'ajouter une seconde époque."""
        with self.assertRaises(SystemExit):
            version_deb.renumeroter(CONTROLE.format("1:6.1.0"))

    @unittest.skipUnless(shutil.which("dpkg"), "dpkg absent (hors de Debian et d'Ubuntu)")
    def test_ordre_de_linux(self):
        """Du plus ancien au plus récent, en partant des paquets déjà installés avec l'ancien numéro."""
        nouveaux = ["6.1.0-beta.4", "6.1.0-beta.10", "6.1.0-rc.1", "6.1.0", "6.1.1", "6.2.0-beta.1"]
        ordre = ["6.1.0-beta.3", "6.1.0-beta.3+polices2", *map(numero_du_paquet, nouveaux)]
        for ancien, recent in zip(ordre, ordre[1:]):
            comparaison = subprocess.run(["dpkg", "--compare-versions", ancien, "lt", recent])
            self.assertEqual(comparaison.returncode, 0, f"{ancien} devrait précéder {recent}")

    @unittest.skipUnless(shutil.which("dpkg-deb"), "dpkg-deb absent (hors de Debian et d'Ubuntu)")
    def test_paquet_recopie(self):
        """Même nom, même contenu, numéro réécrit."""
        with tempfile.TemporaryDirectory() as temporaire:
            racine = Path(temporaire)
            source, sortie = racine / "source", racine / "sortie"
            (source / "DEBIAN").mkdir(parents=True)
            sortie.mkdir()
            (source / "DEBIAN" / "control").write_text(CONTROLE.format("6.1.0-beta.4"), encoding="utf-8")
            (source / "essai.txt").write_text("contenu", encoding="utf-8")
            paquet = racine / "Glacis_6.1.0-beta.4_amd64.deb"
            subprocess.run(["dpkg-deb", "--build", source, paquet], check=True, capture_output=True)
            copie = version_deb.recopier(paquet, sortie)
            numero = subprocess.run(["dpkg-deb", "-f", copie, "Version"], check=True, capture_output=True, text=True)
            fichiers = subprocess.run(["dpkg-deb", "-c", copie], check=True, capture_output=True, text=True)
        self.assertEqual(copie.name, paquet.name)
        self.assertEqual(numero.stdout.strip(), "1:6.1.0~beta.4")
        self.assertIn("essai.txt", fichiers.stdout)


if __name__ == "__main__":
    unittest.main()
