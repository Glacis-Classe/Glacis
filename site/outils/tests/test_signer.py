"""Signature des fiches et préparation du site (outils/signer.py) : en-têtes, refus de la politique de contenu."""

import base64
import gzip
import hashlib
import json
import os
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

signer = aide.charger("signer.py")


class EnTetes(unittest.TestCase):
    def test_politique_pour_chaque_adresse(self):
        """Le _headers du dépôt donne une politique de contenu complète à chaque adresse de chaque page."""
        with redirect_stdout(StringIO()):
            texte = signer.entetes()
        utiles = "\n".join(ligne for ligne in texte.splitlines() if not ligne.startswith("#"))
        self.assertNotIn("__PAGE__", utiles)
        self.assertNotIn("__SCRIPTS_EN_LIGNE__", utiles)
        from regles import PAGES, adresses, entetes_pour, lire_entetes

        regles_lues = lire_entetes(texte)
        for nom in PAGES:
            for adresse in adresses(nom):
                csp = [valeur for n, valeur in entetes_pour(regles_lues, adresse) if n == "Content-Security-Policy"]
                self.assertEqual(len(csp), 1, adresse)
                self.assertIn("'sha256-", csp[0])

    def test_l_application_hors_des_moteurs(self):
        """La démonstration et les pages de l'application ne paraissent pas dans un moteur à la place du site, qui y reste."""
        from regles import PAGES, adresses, entetes_pour, lire_entetes

        regles_lues = lire_entetes((aide.RACINE / "_headers").read_text(encoding="utf-8"))
        for adresse in ("/essayer/", "/stable/Glacis", "/stable/Glacis.txt", "/essai/Glacis"):
            self.assertIn(("X-Robots-Tag", "noindex"), entetes_pour(regles_lues, adresse), adresse)
        for adresse in [adresse for nom in PAGES for adresse in adresses(nom)]:
            self.assertNotIn("X-Robots-Tag", dict(entetes_pour(regles_lues, adresse)), adresse)


class PolitiqueDeContenu(unittest.TestCase):
    def page(self, contenu):
        """Une page factice dans un dossier temporaire, lue par scripts_en_ligne à la place du dépôt."""
        dossier = Path(tempfile.mkdtemp())
        (dossier / "essai.html").write_text(contenu, encoding="utf-8")
        ancien = signer.ICI
        signer.ICI = dossier
        self.addCleanup(setattr, signer, "ICI", ancien)

    def test_empreinte(self):
        """L'empreinte du script écrit dans la page est son SHA-256 en base 64, dans la forme de la politique de contenu."""
        self.page("<p>x</p><script>a()</script>")
        with redirect_stdout(StringIO()):
            empreintes = signer.scripts_en_ligne("essai.html")
        import hashlib

        attendu = base64.b64encode(hashlib.sha256(b"a()").digest()).decode()
        self.assertEqual(empreintes, f"'sha256-{attendu}'")

    def test_gestionnaire_refuse(self):
        """Un onclick dans une balise est refusé : la politique de contenu le bloquerait en ligne."""
        self.page('<button onclick="x()">x</button>')
        with self.assertRaises(SystemExit):
            signer.scripts_en_ligne("essai.html")

    def test_script_avec_attributs_refuse(self):
        self.page('<script type="module">x()</script>')
        with self.assertRaises(SystemExit):
            signer.scripts_en_ligne("essai.html")


class MiseEnFormeAJour(unittest.TestCase):
    """Une page neuve ne doit jamais s'afficher avec l'ancienne feuille de style gardée par le navigateur."""

    def dossier_du_site(self, style):
        """Un site factice d'une feuille de style, lu par page_a_publier à la place du dépôt."""
        dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dossier)
        (dossier / "vitrine").mkdir()
        (dossier / "vitrine" / "page.css").write_text(style, encoding="utf-8")
        return mock.patch.object(signer, "ICI", dossier)

    def publiee(self, style, page='<link rel="stylesheet" href="vitrine/page.css">'):
        """La page publiée quand la feuille de style contient `style`."""
        with self.dossier_du_site(style):
            return signer.page_a_publier(page)

    def test_l_adresse_suit_le_contenu(self):
        """Même contenu, même adresse ; contenu modifié, adresse neuve."""
        self.assertRegex(self.publiee("a{}"), r'href="vitrine/page\.css\?v=[0-9a-f]{12}"')
        self.assertEqual(self.publiee("a{}"), self.publiee("a{}"))
        self.assertNotEqual(self.publiee("a{}"), self.publiee("b{}"))

    def test_fichier_absent_arrete(self):
        with self.assertRaises(SystemExit):
            self.publiee("a{}", '<script src="vitrine/absent.js"></script>')

    def test_le_reste_de_la_page_ne_change_pas(self):
        """Images, liens et adresses d'un autre site restent tels quels."""
        page = '<img src="vitrine/une.webp"><a href="https://exemple.fr/vitrine/page.css">x</a><script>a()</script>'
        self.assertEqual(self.publiee("a{}", page), page)

    def test_chaque_page_publiee(self):
        """Dans chaque vraie page, la feuille de style et le script portent leur empreinte."""
        from regles import PAGES

        for nom in PAGES:
            page = signer.page_a_publier((signer.ICI / nom).read_text(encoding="utf-8"))
            self.assertRegex(page, r'href="vitrine/page\.css\?v=[0-9a-f]{12}"', nom)
            self.assertRegex(page, r'src="vitrine/page\.js\?v=[0-9a-f]{12}"', nom)
            self.assertIsNone(signer.FICHIER_DE_MISE_EN_FORME.search(page), nom)


class PolitiqueDeGlacis(unittest.TestCase):
    """Page Glacis en ligne : ses scripts et ceux des applis intégrées."""

    def empreintes(self, contenu):
        """Les empreintes que signer.py donne à une page Glacis factice."""
        dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dossier)
        (dossier / "Glacis.html").write_text(contenu, encoding="utf-8")
        ancien = signer.ICI
        signer.ICI = dossier
        self.addCleanup(setattr, signer, "ICI", ancien)
        with redirect_stdout(StringIO()):
            return signer.scripts_de_glacis("Glacis.html")

    def test_scripts_de_la_page_et_des_applis(self):
        """Le script de la page, pdf.js en texte, l'écriture des PDF compressée, et dans chaque appli son script et le pont mis à la place de sa balise."""
        empreintes = self.empreintes(self.page_avec_une_appli())
        for script in ("demarrer()", "pdf()", "reecrire()", "pont()", "jouer()"):
            self.assertIn(signer.empreinte(script), empreintes, script)

    def page_avec_une_appli(self, annoncee='paquet:"paquet-appli-jeu"'):
        """Une page Glacis factice : son script, pdf.js et le pont en texte, une appli rangée en paquet (gzip, base64)."""
        appli = '<script src="/_ma-classe/pont.js"></script><script>jouer()</script>'
        code = base64.b64encode(gzip.compress(appli.encode("utf-8"))).decode()
        ecriture = base64.b64encode(gzip.compress(b"reecrire()")).decode()
        return (
            '<script>demarrer()</script><script type="text/plain" id="bibliothequePdf">pdf()</script>'
            f'<script type="text/plain" id="bibliothequeEcriturePdf" data-paquet="gzip">{ecriture}</script>'
            '<script type="text/plain" id="pontApplis">pont()</script>'
            f'<script>const APPLIS = [{{id: "jeu", {annoncee}}}];</script>'
            f'<script type="text/plain" id="paquet-appli-jeu" data-paquet="gzip">{code}</script>'
        )

    def test_appli_annoncee_sans_page_refusee(self):
        """Une appli annoncée dont la page n'est pas lue ne s'ouvrirait pas en ligne : rien n'est signé."""
        page = self.page_avec_une_appli('paquet:"paquet-appli-jeu"},{id:"autre",paquet:"paquet-appli-autre"')
        with self.assertRaises(SystemExit):
            self.empreintes(page)

    def site_factice(self):
        """Un site/ de test : le _headers et les pages de présentation du dépôt, une page Glacis et une version en ligne
        factices (les vraies sont fabriquées à la publication)."""
        dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dossier)
        for nom in ("_headers",) + signer.PAGES:
            shutil.copyfile(aide.RACINE / nom, dossier / nom)
        for nom in ("essai/Glacis.html", "essayer/index.html"):
            (dossier / nom).parent.mkdir()
            (dossier / nom).write_text("<script>demarrer()</script>", encoding="utf-8")
        ancien = signer.ICI
        signer.ICI = dossier
        self.addCleanup(setattr, signer, "ICI", ancien)

    def test_bloc_pour_chaque_adresse(self):
        """Le bloc __GLACIS__ du _headers du dépôt devient une politique pour /essai/Glacis et /essai/Glacis.html."""
        self.site_factice()
        with redirect_stdout(StringIO()):
            texte = signer.entetes(["essai/Glacis.html"])
        from regles import entetes_pour, lire_entetes

        regles_lues = lire_entetes(texte)
        self.assertNotIn("__GLACIS__", "\n".join(ligne for ligne in texte.splitlines() if not ligne.startswith("#")))
        for adresse in ("/essai/Glacis", "/essai/Glacis.html"):
            csp = [valeur for n, valeur in entetes_pour(regles_lues, adresse) if n == "Content-Security-Policy"]
            self.assertEqual(len(csp), 1, adresse)
            self.assertIn("'sha256-", csp[0])
            self.assertIn("frame-ancestors 'self'", csp[0])

    def test_bloc_de_la_version_en_ligne(self):
        """La version en ligne (essayer/index.html) reçoit la politique des pages Glacis à /essayer/ et /essayer/index.html."""
        self.site_factice()
        with redirect_stdout(StringIO()):
            texte = signer.entetes(["essai/Glacis.html", "essayer/index.html"])
        from regles import entetes_pour, lire_entetes

        regles_lues = lire_entetes(texte)
        for adresse in ("/essayer/", "/essayer/index.html"):
            csp = [valeur for n, valeur in entetes_pour(regles_lues, adresse) if n == "Content-Security-Policy"]
            self.assertEqual(len(csp), 1, adresse)
            self.assertIn("frame-ancestors 'self'", csp[0])


class Fiches(unittest.TestCase):
    def test_fiche_signee_verifiable(self):
        """La signature porte sur le texte exact de « contenu », comme l'application la vérifie."""
        cle = Ed25519PrivateKey.from_private_bytes(bytes(range(32)))
        fiche = signer.fiche_signee("ma-classe-versions", '{"canaux":{}}', cle)
        cle.public_key().verify(base64.b64decode(fiche["signature"]), fiche["contenu"].encode("utf-8"))
        self.assertEqual(json.loads(fiche["contenu"]), {"canaux": {}})

    def test_essai_suit_stable(self):
        """Le canal d'essai annonce la stable quand elle est au moins aussi récente, pas avant."""
        stable, essai = {"version": "6.0.0"}, {"version": "6.0.0-beta.30"}
        with redirect_stdout(StringIO()):
            self.assertEqual(signer.essai_suit_stable({"stable": stable, "essai": essai}, "t")["essai"], stable)
        plus_recent = {"version": "6.1.0-beta.1"}
        self.assertEqual(signer.essai_suit_stable({"stable": stable, "essai": plus_recent}, "t")["essai"], plus_recent)
        self.assertEqual(signer.essai_suit_stable({"essai": essai}, "t"), {"essai": essai})


class SitePrepare(unittest.TestCase):
    """Le dossier _site écrit par main(), à partir d'un site de test : l'adresse de la bêta quand la stable l'a dépassée."""

    def preparer(self, *canaux, entetes=False):
        """Prépare le site avec une page par canal (« stable », « essai ») et rend son dossier _site ; `entetes` : avec un
        fichier _headers."""
        dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dossier)
        if entetes:
            (dossier / "_headers").write_text("", encoding="utf-8")
        (dossier / "entrees").mkdir()
        for canal, version in canaux:
            page = f"<title>{version}</title>".encode()
            (dossier / canal).mkdir()
            for nom in ("Glacis.html", "Glacis.txt"):
                (dossier / canal / nom).write_bytes(page)
            fichier = {
                "url": f"{canal}/Glacis.txt",
                "taille": len(page),
                "sha256": hashlib.sha256(page).hexdigest(),
            }
            fiche = {"version": version, "fichiers": {"classe": fichier}}
            (dossier / "entrees" / f"{canal}.json").write_text(json.dumps(fiche), encoding="utf-8")
        cle_de_test = base64.b64encode(bytes(range(32))).decode()
        with (
            mock.patch.object(signer, "ICI", dossier),
            mock.patch.object(signer, "SITE", dossier / "_site"),
            mock.patch.dict(os.environ, {"MAJ_CLE_PRIVEE": cle_de_test}),
            mock.patch.object(sys, "argv", ["signer.py", "--cle-de-test"]),
            redirect_stdout(StringIO()),
        ):
            signer.main()
        return dossier / "_site"

    def test_politique_de_la_page_ouverte_en_ligne(self):
        """versions.json annonce Glacis.txt ; la page ouverte en ligne, Glacis.html, garde sa politique de contenu."""
        with mock.patch.object(signer, "entetes", side_effect=lambda pages: "\n".join(pages)):
            site = self.preparer(("stable", "6.0.1"), ("essai", "6.1.0-beta.3"), entetes=True)
        self.assertEqual((site / "_headers").read_text(encoding="utf-8"), "essai/Glacis.html\nstable/Glacis.html")
        self.assertTrue((site / "stable" / "Glacis.txt").is_file())

    def test_beta_publiee_sans_redirection(self):
        """Tant qu'une bêta est publiée, son adresse montre la bêta : une redirection la rendrait inaccessible."""
        site = self.preparer(("stable", "6.0.1"), ("essai", "6.1.0-beta.3"))
        self.assertIn("6.1.0-beta.3", (site / "essai" / "Glacis.html").read_text(encoding="utf-8"))
        self.assertFalse((site / "_redirects").exists())

    def test_beta_depassee_mene_a_la_stable(self):
        """La stable sortie, /essai/Glacis mène à /stable/Glacis au lieu de « Cette page n'existe pas »."""
        site = self.preparer(("stable", "6.1.0"))
        self.assertFalse((site / "essai").exists())
        self.assertEqual((site / "_redirects").read_text(encoding="utf-8"), "/essai/* /stable/:splat 302\n")
        self.assertTrue((site / "stable" / "Glacis.html").is_file())

    def test_beta_seule_sans_redirection(self):
        """Sans version stable, rien vers quoi rediriger."""
        self.assertFalse((self.preparer(("essai", "6.1.0-beta.3")) / "_redirects").exists())


class ControleDeLaCle(unittest.TestCase):
    """Rien n'est signé avec une clé que les pages (du dépôt ou en ligne) n'acceptent pas."""

    def setUp(self):
        """Prépare un faux dépôt dans un dossier temporaire, avec une clé de test, et le remplace à la fin du test."""
        self.cle = Ed25519PrivateKey.from_private_bytes(bytes(range(32)))
        self.publique = signer.cle_publique(self.cle)
        dossier = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, dossier)
        (dossier / "essai").mkdir()
        self.page = dossier / "essai" / "Glacis.html"
        ancien = signer.ICI
        signer.ICI = dossier
        self.addCleanup(setattr, signer, "ICI", ancien)

    def html(self, *cles):
        liste = ", ".join(f'"{cle}"' for cle in cles)
        return f'const MiseAJour = {{ ADRESSE: "https://glacis-classe.fr/versions.json", CLES: [{liste}], }}; TexteRiche = {{ CLES: ["g"] }}'

    def controler(self, en_ligne):
        with redirect_stdout(StringIO()):
            signer.controler_cle(self.cle, ["essai"], lambda chemin: en_ligne)

    def test_lecture_des_cles(self):
        self.assertEqual(signer.cles_de_la_page(self.html("A=", "B=")), ["A=", "B="])
        self.assertIsNone(signer.cles_de_la_page("<html></html>"))

    def test_cle_acceptee_partout(self):
        self.page.write_text(self.html("ancienne=", self.publique), encoding="utf-8")
        self.controler(self.html(self.publique))

    def test_page_en_ligne_qui_refuse(self):
        """Nouvelle clé mise dans GitHub avant la page de transition : les applications installées la refuseraient."""
        self.page.write_text(self.html("ancienne=", self.publique), encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.controler(self.html("ancienne="))

    def test_page_du_depot_qui_refuse(self):
        self.page.write_text(self.html("ancienne="), encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.controler(None)

    def test_aucune_page_lisible(self):
        self.page.write_text("<html></html>", encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.controler(None)

    def test_cles_apres_un_commentaire(self):
        """La page de la 6.0.0-rc.1 garde un commentaire entre l'adresse et la liste (vu le 4 décembre 2026)."""
        page = (
            'ADRESSE: "https://glacis-classe.fr/versions.json",\n    /* Clés publiques […] (voir la page). */\n'
            '    CLES: ["AAAA", "BBB="],\n'
        )
        self.assertEqual(signer.cles_de_la_page(page), ["AAAA", "BBB="])
        self.assertEqual(signer.cles_de_la_page('versions.json", CLES: ["CCC="]'), ["CCC="])
        self.assertIsNone(signer.cles_de_la_page('versions.json", info: null, CLES: ["DDD="]'))

    def test_lecture_en_ligne_avec_identifiant(self):
        """Cloudflare refuse l'identifiant par défaut de Python (403 vu le 2 décembre 2026) : la demande en porte un."""
        vues = []

        class Reponse:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return False

            def read(self):
                return b"<html></html>"

        def ouvrir(demande, timeout):
            vues.append(demande.get_header("User-agent"))
            return Reponse()

        avant = signer.urllib.request.urlopen
        signer.urllib.request.urlopen = ouvrir
        try:
            self.assertEqual(signer.page_en_ligne("essai/Glacis.html"), "<html></html>")
        finally:
            signer.urllib.request.urlopen = avant
        self.assertEqual(vues, [signer.IDENTIFIANT_LECTEUR])
        self.assertTrue(vues[0].startswith("Mozilla/5.0"))


if __name__ == "__main__":
    unittest.main()
