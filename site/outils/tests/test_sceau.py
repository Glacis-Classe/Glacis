"""Sceau des versions (outils/sceau.py) et dépôt dans une Release (outils/deposer.py), avec une clé fabriquée ici et un
faux GitHub en mémoire : ni réseau, ni vraie clé."""

import json
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest import mock

import aide
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from test_publication import faux_paquet

import regles

assembler = aide.charger("assembler.py")
deposer = aide.charger("deposer.py")
sceau = aide.charger("sceau.py")
signer = aide.charger("signer.py")

COMMIT = "a" * 40
VERSION = "6.1.0-beta.4"
ETIQUETTE = "v" + VERSION


class AvecCle(unittest.TestCase):
    def setUp(self):
        """Un dossier temporaire et une clé de test, seule clé acceptée le temps du test ; rien ne s'écrit à l'écran."""
        self.dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dossier)
        self.cle = Ed25519PrivateKey.generate()
        self.remplacer(sceau, "cles_acceptees", lambda: [signer.cle_publique(self.cle)])
        sortie = redirect_stdout(StringIO())
        sortie.__enter__()
        self.addCleanup(sortie.__exit__, None, None, None)

    def remplacer(self, objet, nom, valeur):
        """Remplace un nom d'un module jusqu'à la fin du test."""
        remplacement = mock.patch.object(objet, nom, valeur)
        remplacement.start()
        self.addCleanup(remplacement.stop)

    def paquet_scelle(self, version=VERSION, commit=COMMIT, nom="paquet"):
        """Un paquet de version factice, scellé avec la clé de test."""
        dossier = self.dossier / nom / version
        faux_paquet(dossier, version)
        sceau.sceller(dossier, self.cle, commit)
        return dossier


class Sceau(AvecCle):
    def test_paquet_intact(self):
        self.assertEqual(sceau.controler(self.paquet_scelle(), VERSION), COMMIT)

    def test_fichier_change_ajoute_ou_retire(self):
        """Le moindre écart avec les fichiers publiés arrête tout, et le message nomme le fichier."""

        def changer(dossier):
            (dossier / "Glacis.html").write_text("autre page", encoding="utf-8")

        def ajouter(dossier):
            (dossier / "autre.txt").write_text("x", encoding="utf-8")

        def retirer(dossier):
            (dossier / "latest.json").unlink()

        attendus = {"Glacis.html a changé": changer, "autre.txt est en trop": ajouter, "latest.json manque": retirer}
        for rang, (message, geste) in enumerate(attendus.items()):
            dossier = self.paquet_scelle(nom=f"paquet-{rang}")
            geste(dossier)
            with self.subTest(message), self.assertRaisesRegex(SystemExit, message):
                sceau.controler(dossier, VERSION)

    def test_sans_sceau(self):
        dossier = self.paquet_scelle()
        (dossier / "sceau.json").unlink()
        with self.assertRaisesRegex(SystemExit, "sans sceau"):
            sceau.controler(dossier, VERSION)

    def test_autre_cle(self):
        dossier = self.paquet_scelle()
        sceau.sceller(dossier, Ed25519PrivateKey.generate(), COMMIT)
        with self.assertRaisesRegex(SystemExit, "signature du sceau refusée"):
            sceau.controler(dossier, VERSION)

    def test_sceau_illisible(self):
        dossier = self.paquet_scelle()
        for texte in ("", "[]", "{}", '{"contenu": 1, "signature": "AA=="}'):
            (dossier / "sceau.json").write_text(texte, encoding="utf-8")
            with self.subTest(texte), self.assertRaisesRegex(SystemExit, "illisible"):
                sceau.controler(dossier, VERSION)

    def test_vraie_version_sous_un_autre_numero(self):
        """Les fichiers authentiques d'une ancienne version ne passent pas pour une version plus récente."""
        with self.assertRaisesRegex(SystemExit, "celui de la version"):
            sceau.controler(self.paquet_scelle("6.1.0-beta.4"), "6.1.0")

    def test_autre_fiche_signee_avec_la_meme_cle(self):
        """versions.json est signé avec la même clé : il ne doit pas pouvoir servir de sceau."""
        dossier = self.paquet_scelle()
        fiche = signer.fiche_signee("glacis-sceau", '{"canaux":{}}', self.cle)
        (dossier / "sceau.json").write_text(json.dumps(fiche), encoding="utf-8")
        with self.assertRaisesRegex(SystemExit, "pas un sceau"):
            sceau.controler(dossier, VERSION)

    def test_version_d_avant_le_sceau(self):
        """Une version de la liste fermée passe avec ses empreintes relevées, et seulement avec elles."""
        dossier = self.paquet_scelle()
        (dossier / "sceau.json").unlink()
        liste = self.dossier / "liste.json"
        liste.write_text(json.dumps({VERSION: sceau.empreintes(dossier)}), encoding="utf-8")
        self.remplacer(sceau, "SANS_SCEAU", liste)
        self.assertIsNone(sceau.controler(dossier, VERSION))
        (dossier / "Glacis.html").write_text("autre page", encoding="utf-8")
        with self.assertRaisesRegex(SystemExit, "a changé"):
            sceau.controler(dossier, VERSION)

    def test_a_blanc(self):
        """L'essai à blanc passe et ne laisse rien dans le paquet."""
        dossier = self.dossier / VERSION
        faux_paquet(dossier, VERSION)
        avant = sceau.empreintes(dossier)
        sceau.a_blanc(dossier)
        self.assertEqual(sceau.empreintes(dossier), avant)
        self.assertFalse((dossier / "sceau.json").exists())


class Reglages(unittest.TestCase):
    def test_cles_du_code(self):
        """Les clés acceptées se lisent dans le code de Glacis : chacune fait 32 octets."""
        for cle in sceau.cles_acceptees():
            self.assertEqual(len(sceau.base64.b64decode(cle)), 32)

    def test_liste_fermee(self):
        """Seules les deux versions en ligne avant l'arrivée du sceau s'en passent."""
        liste = json.loads(sceau.SANS_SCEAU.read_text(encoding="utf-8"))
        self.assertEqual(list(liste), ["6.0.1", "6.1.0-beta.3"])


class Assemblage(AvecCle):
    def assembler(self, *arguments):
        """Lance outils/assembler.py sur un site/ temporaire."""
        site = self.dossier / "site"
        site.mkdir(exist_ok=True)
        self.remplacer(assembler, "SITE", site)
        self.remplacer(sys, "argv", ["assembler.py", *map(str, arguments)])
        assembler.main()
        return site

    def test_paquets_scelles(self):
        site = self.assembler(self.paquet_scelle("6.1.0"), self.paquet_scelle("6.2.0-beta.1"))
        self.assertTrue((site / "stable" / "Glacis.html").is_file())

    def test_page_changee_jamais_rangee(self):
        """Le refus vient avant tout rangement : rien n'est écrit dans site/."""
        dossier = self.paquet_scelle()
        (dossier / "Glacis.html").write_text("autre page", encoding="utf-8")
        with self.assertRaisesRegex(SystemExit, "a changé"):
            self.assembler(dossier)
        self.assertEqual(list((self.dossier / "site").iterdir()), [])


class FauxGitHub:
    """Les commandes « gh release » et « gh api » dont deposer.py se sert, sur des Releases gardées en mémoire."""

    def __init__(self):
        self.releases = {}
        self.commandes = []
        self.abimer = False  # vrai : GitHub rend une autre page que celle déposée

    def etat(self, _depot, etiquette):
        release = self.releases.get(etiquette)
        return release and {"isDraft": release["brouillon"], "assets": list(release["fichiers"])}

    def gh(self, *arguments):
        """Joue une commande et note son verbe."""
        if arguments[0] == "api":
            return json.dumps([{"tag_name": nom, "draft": r["brouillon"]} for nom, r in self.releases.items()])
        _, verbe, etiquette, *suite = arguments
        self.commandes.append(verbe)
        if verbe == "create":
            self.releases[etiquette] = {"brouillon": "--draft" in suite, "fichiers": {}, "essai": False}
        release = self.releases[etiquette]
        if verbe == "edit":
            release["brouillon"] = "--draft=true" in suite
            release["essai"] = "--prerelease" in suite
        elif verbe == "upload":
            assert release["brouillon"], "aucun fichier ne se dépose dans une Release publiée"
            release["fichiers"].update({Path(x).name: Path(x).read_bytes() for x in suite if Path(x).is_file()})
        elif verbe == "download":
            for nom, contenu in release["fichiers"].items():
                fausse = self.abimer and nom == "Glacis.html"
                (Path(suite[suite.index("--dir") + 1]) / nom).write_bytes(b"autre page" if fausse else contenu)
        return ""


class DepotDansUneRelease(AvecCle):
    def setUp(self):
        super().setUp()
        self.github = FauxGitHub()
        releases = aide.charger("releases.py")
        self.remplacer(deposer, "etat", self.github.etat)
        self.remplacer(deposer, "gh", self.github.gh)
        self.remplacer(deposer, "telecharger", releases.telecharger)
        self.remplacer(deposer, "versions_publiees", releases.versions_publiees)
        for module in {releases, sys.modules["releases"]}:
            self.remplacer(module, "gh", self.github.gh)

    def deposer(self, dossier, commit=COMMIT):
        return deposer.deposer("organisation/depot", dossier, commit)

    def controler_publiee(self):
        """La version est publiée, complète, et marquée comme pré-version."""
        release = self.github.releases[ETIQUETTE]
        self.assertFalse(release["brouillon"])
        self.assertTrue(release["essai"])
        self.assertIn("sceau.json", release["fichiers"])
        self.assertIn(regles.nom_paquet("windows-x86_64", VERSION), release["fichiers"])

    def test_sans_release(self):
        self.assertTrue(self.deposer(self.paquet_scelle()))
        self.assertEqual(self.github.commandes, ["create", "upload", "download", "edit"])
        self.controler_publiee()

    def test_release_vide_deja_publiee(self):
        """Le cas courant : l'étiquette a été créée dans la page Releases, avec une Release publiée sans fichier."""
        self.github.releases[ETIQUETTE] = {"brouillon": False, "fichiers": {}, "essai": True}
        self.deposer(self.paquet_scelle())
        self.assertEqual(self.github.commandes, ["edit", "upload", "download", "edit"])
        self.controler_publiee()

    def test_brouillon_interrompu(self):
        self.github.releases[ETIQUETTE] = {"brouillon": True, "fichiers": {"Glacis.html": b"reste"}, "essai": False}
        self.deposer(self.paquet_scelle())
        self.controler_publiee()

    def test_relance_apres_publication(self):
        """Relancer après l'échec de la mise en ligne : la Release publiée ne bouge plus."""
        dossier = self.paquet_scelle()
        self.deposer(dossier)
        self.github.commandes.clear()
        self.assertFalse(self.deposer(dossier))
        self.assertEqual(self.github.commandes, ["download"])

    def test_publiee_depuis_un_autre_commit(self):
        self.deposer(self.paquet_scelle())
        autre = "b" * 40
        with self.assertRaisesRegex(SystemExit, "autre commit"):
            self.deposer(self.paquet_scelle(commit=autre, nom="autre"), autre)

    def test_relecture_differente(self):
        """Un fichier rendu autrement qu'il a été déposé : la Release reste un brouillon."""
        self.github.abimer = True
        with self.assertRaisesRegex(SystemExit, "Glacis.html a changé"):
            self.deposer(self.paquet_scelle())
        self.assertTrue(self.github.releases[ETIQUETTE]["brouillon"])

    def test_paquet_d_un_autre_commit(self):
        with self.assertRaisesRegex(SystemExit, "pas scellé pour le commit"):
            self.deposer(self.paquet_scelle(), "b" * 40)
        self.assertEqual(self.github.commandes, [])


if __name__ == "__main__":
    unittest.main()
