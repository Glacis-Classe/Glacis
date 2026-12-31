"""Chiffres de la page (outils/chiffres.py) : lecture des applis, écriture des nombres. Sans Chrome."""

import json
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import aide

chiffres = aide.charger("chiffres.py")
ECHECS = {
    "id": "echecs",
    "nom": "Échecs",
    "version": "1.2.0",
    "description": "Apprendre les échecs",
    "couleur": "#2f4fa8",
    "icone": "data:image/svg+xml;base64,AAAA",
    "fiche": json.dumps({"categorie": "Jeux · Échecs"}),
    "entree": "index.html",
}


class Applis(unittest.TestCase):
    def test_appli_lue(self):
        """La carte reprend le nom, la description, la couleur, l'icône et la catégorie de la fiche."""
        lue = chiffres.appli_lue(ECHECS)
        self.assertEqual(lue["categorie"], "Jeux · Échecs")
        self.assertEqual((lue["nom"], lue["couleur"]), ("Échecs", "#2f4fa8"))
        self.assertNotIn("entree", lue)
        self.assertEqual(chiffres.appli_lue({**ECHECS, "fiche": "pas du JSON"})["categorie"], "")

    def test_secours_page_ancienne(self):
        """Sans Chrome, les pages d'avant la restructuration du programme se lisent encore dans leur texte."""
        dossier = Path(tempfile.mkdtemp())
        page = dossier / "Glacis.html"
        page.write_text("<script>const APPLIS_INTEGREES = " + json.dumps([ECHECS]) + ";</script>", encoding="utf-8")
        self.assertEqual([appli["id"] for appli in chiffres.applis(page)], ["echecs"])
        page.write_text("<script>Glacis = {applisIntegrees: CONSTRUCTION.applisIntegrees}</script>", encoding="utf-8")
        self.assertEqual(chiffres.applis(page), [])

    def test_carte_echappe(self):
        carte = chiffres.carte_appli({**chiffres.appli_lue(ECHECS), "nom": "<b>Échecs</b>"})
        self.assertIn("&lt;b&gt;Échecs&lt;/b&gt;", carte)

    def test_typographie(self):
        self.assertEqual(chiffres.typographie("L'essai « 1 » : fait"), "L’essai «\u00a01\u00a0»\u00a0: fait")


PAGE = (
    "<html><body>"
    "<b><!--C:outils-->1<!--/C--></b> <b><!--C:rituels-->1<!--/C--></b> <b><!--C:poids-->1<!--/C--></b>"
    "<p><!--C:version-->?<!--/C--></p><p><!--TELECHARGER-->x<!--/TELECHARGER--></p><p><!--EMPREINTE-->x<!--/EMPREINTE--></p>"
    '<section id="applis" hidden><!--APPLIS--><!--/APPLIS--></section>'
    "<script>var a = 1;</script></body></html>"
)
VALEURS = {
    "canal": "essai",
    "version": "6.0 · bêta 30",
    "poids": "3,8",
    "sha256": "ab" * 32,
    "lien": "https://glacis-classe.fr/appli/essai/Glacis_6.0.0-beta.30_x64-setup-essai.exe",
    "outils": "17",
    "rituels": "6",
    "applis": [chiffres.appli_lue(ECHECS)],
}


def avertissements(fonction, *args):
    """Rend (résultat, texte affiché) : les avertissements de l'action sortent sur la sortie standard."""
    sortie = StringIO()
    with redirect_stdout(sortie):
        resultat = fonction(*args)
    return resultat, sortie.getvalue()


class LectureDeChrome(unittest.TestCase):
    def test_sonde_avant_la_fin_du_corps(self):
        page = chiffres.page_avec_sonde("<body>a</body>")
        self.assertTrue(page.startswith("<body>a<script>") and page.endswith("</script></body>"))
        self.assertTrue(chiffres.page_avec_sonde("sans corps").endswith("</script>"))

    def test_sonde_sans_la_politique_de_la_page(self):
        """La politique de contenu de la page n'admet que les scripts de Glacis : la copie de lecture ne la garde pas."""
        politique = """<meta http-equiv="Content-Security-Policy" content="script-src 'sha256-abc='">"""
        page = chiffres.page_avec_sonde(f"<head>{politique}<title>Glacis</title></head><body>a</body>")
        self.assertTrue(page.startswith("<head><title>Glacis</title></head><body>a<script>"), page[:80])

    def test_comptes_lus(self):
        """Les comptes lus dans la page (outils, rituels, applis) sont rendus tels quels, sans avertissement."""
        dom = (
            '<pre id="glacis-chiffres">'
            + json.dumps({"outils": 17, "rituels": 6, "applis": [ECHECS]}).replace('"', "&quot;")
            + "</pre>"
        )
        lus, avis = avertissements(chiffres.lire_comptes, dom)
        self.assertEqual((lus["outils"], lus["rituels"], lus["applis"][0]["id"]), ("17", "6", "echecs"))
        self.assertEqual(avis, "")

    def test_sonde_absente_ou_vide(self):
        """Rien n'est inventé : un avertissement, et la valeur déjà écrite dans la page reste."""
        lus, avis = avertissements(chiffres.lire_comptes, "<html></html>")
        self.assertEqual(lus, {})
        self.assertIn("::warning::", avis)
        lus, avis = avertissements(chiffres.lire_comptes, '<pre id="glacis-chiffres">{"outils":0,"rituels":0}</pre>')
        self.assertEqual(lus, {})
        self.assertIn("outils ou rituels introuvables", avis)


def ecrire_une_page(page, valeurs):
    """Un site d'une seule page (index.html), écrit par chiffres.ecrire_valeurs : rend le texte de cette page."""
    return chiffres.ecrire_valeurs({"index.html": page}, valeurs)["index.html"]


class EcritureDeLaPage(unittest.TestCase):
    def test_tout_est_ecrit(self):
        """Chaque valeur du canal est écrite dans la page : comptes, version, mention bêta, empreinte."""
        page = ecrire_une_page(PAGE, VALEURS)
        for attendu in (
            "<!--C:outils-->17<",
            "<!--C:poids-->3,8<",
            "6.0 · bêta 30",
            "Version bêta",
            "SHA-256",
            "Échecs",
        ):
            self.assertIn(attendu, page)
        self.assertIn('<section id="applis">', page)
        self.assertNotIn("hidden", page)

    def test_pas_de_pastille_pour_la_stable(self):
        page = ecrire_une_page(PAGE, {**VALEURS, "canal": "stable"})
        self.assertNotIn("Version bêta", page)

    def test_lien_linux(self):
        """Le .deb a son lien quand la version en a un ; sinon la page garde son texte."""
        page = PAGE.replace("</body>", "<!--TELECHARGER_LINUX-->à venir<!--/TELECHARGER_LINUX--></body>")
        self.assertIn("à venir", ecrire_une_page(page, VALEURS))
        lien = "https://glacis-classe.fr/appli/Glacis_6.1.0_amd64.deb"
        ecrite = ecrire_une_page(page, {**VALEURS, "canal": "stable", "version": "6.1", "lien_linux": lien})
        self.assertIn(f'<a class="bouton" href="{lien}">Télécharger pour Linux</a><', ecrite)
        self.assertNotIn("à venir", ecrite)

    def test_repere_linux_de_la_page_publiee(self):
        """La vraie page Télécharger porte le repère du lien Linux, sans lequel la mise en ligne s'arrêterait."""
        page = (Path(chiffres.ICI) / "telecharger.html").read_text(encoding="utf-8")
        self.assertEqual(page.count("<!--TELECHARGER_LINUX-->"), 1)

    def test_sans_installateur_le_lien_reste(self):
        valeurs_sans_telechargement = {k: x for k, x in VALEURS.items() if k not in ("lien", "poids", "sha256")}
        page = ecrire_une_page(PAGE, valeurs_sans_telechargement)
        self.assertIn("<!--TELECHARGER-->x<!--/TELECHARGER-->", page)

    def test_repere_en_double_arrete(self):
        double = PAGE.replace("</body>", "<!--EMPREINTE-->y<!--/EMPREINTE--></body>")
        with self.assertRaises(SystemExit):
            ecrire_une_page(double, VALEURS)

    def test_repere_absent_arrete(self):
        with self.assertRaises(SystemExit):
            ecrire_une_page(PAGE.replace("EMPREINTE", "AUTRE"), VALEURS)

    def test_nom_de_repere_inconnu_arrete(self):
        with self.assertRaises(SystemExit):
            ecrire_une_page(PAGE.replace("C:poids", "C:inconnu"), VALEURS)

    def test_section_applis_absente_arrete(self):
        with self.assertRaises(SystemExit):
            ecrire_une_page(PAGE.replace(" hidden", ""), VALEURS)

    def test_reperes_repartis_sur_plusieurs_pages(self):
        """Le lien et l'empreinte peuvent être dans une autre page que les applis : chacun est écrit là où il est."""
        debut = PAGE.index("<!--TELECHARGER-->")
        fin = PAGE.index("<!--/EMPREINTE-->") + len("<!--/EMPREINTE-->")
        site = {"index.html": PAGE[:debut] + PAGE[fin:], "telecharger.html": PAGE[debut:fin]}
        ecrites = chiffres.ecrire_valeurs(site, VALEURS)
        self.assertIn("SHA-256", ecrites["telecharger.html"])
        self.assertIn("Échecs", ecrites["index.html"])
        self.assertNotIn("SHA-256", ecrites["index.html"])

    def test_repere_dans_deux_pages_arrete(self):
        """Un repère unique présent dans deux pages arrête tout : on ne saurait pas laquelle fait foi."""
        site = {"index.html": PAGE, "telecharger.html": "<!--EMPREINTE-->y<!--/EMPREINTE-->"}
        with self.assertRaises(SystemExit):
            chiffres.ecrire_valeurs(site, VALEURS)

    def test_pas_d_applis_la_section_reste_cachee(self):
        page = ecrire_une_page(PAGE, {**VALEURS, "applis": []})
        self.assertIn("hidden", page)


class Nombres(unittest.TestCase):
    def test_nombre_a_la_francaise(self):
        self.assertEqual(chiffres.nombre(3.84, 1), "3,8")
        self.assertEqual(chiffres.nombre(17), "17")


if __name__ == "__main__":
    unittest.main()
