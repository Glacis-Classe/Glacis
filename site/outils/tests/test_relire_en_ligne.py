"""Relecture du site après la mise en ligne (outils/relire-en-ligne.py), sans réseau."""

import http.client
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
PAGE_DEPOSEE = '<p>écrire à <a href="mailto:a@b.fr">a@b.fr</a></p>\n<script src="page.js"></script>\n</body>\n'
# la même, comme Cloudflare la sert : adresse chiffrée (clé 01), ses trois scripts ajoutés
PAGE_SERVIE = (
    '<p>écrire à <a href="/cdn-cgi/l/email-protection#016041632f6773">'
    '<span class="__cf_email__" data-cfemail="016041632f6773">[email&#160;protected]</span></a></p>\n'
    '<script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/email-decode.min.js"></script>'
    '<script src="page.js"></script>\n'
    '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon="{}"></script>\n'
    "<script>(function(){var s='/cdn-cgi/challenge-platform/scripts/jsd/main.js';})();</script></body>\n"
)


class Relecture(unittest.TestCase):
    def setUp(self):
        """Un _site/ minimal : la fiche des versions, la page à télécharger et l'application."""
        self.site = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.site)
        stable = {"version": "6.2.2", "fichiers": {"classe": {"url": "stable/Glacis.txt"}}}
        contenu = json.dumps({"canaux": {"stable": stable}})
        for chemin, texte in {
            "versions.json": json.dumps({"contenu": contenu}),
            "stable/Glacis.txt": "<p>page</p>",
            "appli/latest.json": "{}",
            "index.html": "<p>accueil</p>",
            "telecharger.html": PAGE_DEPOSEE,
        }.items():
            (self.site / chemin).parent.mkdir(exist_ok=True)
            (self.site / chemin).write_text(texte, encoding="utf-8")

    def relire(self, servir, *options):
        """Lance la relecture, sans attendre entre deux lectures ; `servir` : ce que rend le site pour un chemin."""
        with (
            mock.patch.object(relire, "SITE", self.site),
            mock.patch.object(relire, "PAUSE", 0),
            mock.patch.object(relire, "lire_en_ligne", servir),
            mock.patch("sys.argv", ["relire-en-ligne.py", *options]),
            redirect_stdout(StringIO()) as sortie,
        ):
            relire.main()
        return sortie.getvalue()

    def deposes(self, chemin):
        """Ce que rend un site qui sert tout comme déposé ; les pages sont à leur adresse publique, sans « .html »."""
        if chemin == "telecharger":
            return PAGE_SERVIE.encode("utf-8")
        return (self.site / (chemin or "index.html")).read_bytes()

    def test_fichiers_relus(self):
        """La fiche, la page qu'elle annonce et l'application d'un côté ; les pages que Cloudflare complète de l'autre."""
        chemins = relire.fichiers_des_mises_a_jour(self.site)
        self.assertEqual(chemins, ["appli/latest.json", "stable/Glacis.txt", "versions.json"])
        self.assertEqual(relire.pages_du_site(self.site), ["index.html", "telecharger.html"])

    def test_site_identique(self):
        self.assertIn("3 fichiers et 2 pages relus", self.relire(self.deposes, "--attendue", "6.2.2"))

    def test_lecture_coupee(self):
        """Une coupure d'un instant se relit au lieu d'arrêter la publication."""
        for panne in (ConnectionResetError(), http.client.IncompleteRead(b""), TimeoutError()):
            with self.subTest(panne), mock.patch("urllib.request.urlopen", side_effect=panne):
                self.assertIsNone(relire.lire_en_ligne("versions.json"))

    def test_courriel_hors_d_un_lien(self):
        """Cloudflare fait un lien d'une adresse écrite dans le texte ; elle redevient l'adresse."""
        servie = (
            b'<p><a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="016041632f6773">[x]</a></p>'
        )
        self.assertEqual(relire.telle_que_deposee(servie, b""), b"<p>a@b.fr</p>")

    def test_version_attendue(self):
        """Une fiche qui n'annonce pas la version publiée sur son canal arrête la publication."""
        for version, canal in (("6.2.3", "stable"), ("6.3.0-beta.1", "essai")):
            with self.subTest(version), self.assertRaises(SystemExit) as arret:
                self.relire(self.deposes, "--attendue", version)
            self.assertIn(f"sur le canal {canal}, et non {version}", str(arret.exception))

    def test_page_d_une_autre_version(self):
        """Une ancienne page, ou un script étranger ajouté, se voit ; le message dit que les mises à jour marchent."""
        for autre in (
            PAGE_SERVIE.replace("écrire", "écrivez"),
            PAGE_SERVIE.replace("page.js", "page.js?v=0"),
            PAGE_SERVIE + '<script src="https://exemple.fr/autre.js"></script>',
        ):
            with self.subTest(autre[:20]), self.assertRaises(SystemExit) as arret:
                self.relire(lambda chemin: autre.encode() if chemin == "telecharger" else self.deposes(chemin))
            self.assertIn("des pages du site diffèrent", str(arret.exception))
            self.assertIn("(telecharger.html)", str(arret.exception))

    def test_page_modifiee_en_route(self):
        """Un script ajouté à la page par le site arrête la publication, et le message nomme le fichier."""
        with self.assertRaises(SystemExit) as arret:
            self.relire(lambda chemin: self.deposes(chemin) + (b"<script>" if chemin.endswith(".txt") else b""))
        self.assertIn("(stable/Glacis.txt)", str(arret.exception))

    def test_site_en_retard(self):
        """L'ancienne version servie les premières secondes n'est pas une erreur ; seul ce qui manquait est relu."""
        lectures = []

        def servir(chemin):
            lectures.append(chemin)
            return None if len(lectures) <= 3 else self.deposes(chemin)

        self.assertIn("3 fichiers et 2 pages relus", self.relire(servir))
        self.assertEqual(len(lectures), 5 + 3)


if __name__ == "__main__":
    unittest.main()
