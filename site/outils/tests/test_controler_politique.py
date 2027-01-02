"""La politique de contenu écrite par les outils de main, contrôlée avec ceux de la version (controler-politique.py)."""

import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

import aide
import regles
import signer

controle = aide.charger("controler-politique.py")


class Politique(unittest.TestCase):
    def setUp(self):
        """Un _site/ avec une page Glacis par canal et la version en ligne ; seules leurs empreintes changent."""
        self.site = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.site)
        for nom in ("stable/Glacis.html", "essai/Glacis.html", "essayer/index.html"):
            (self.site / nom).parent.mkdir()
            (self.site / nom).write_text(f"<script>ouvrir('{nom}')</script>", encoding="utf-8")

    def ecrire_entetes(self, oubliee="", retire=" "):
        """Un _headers complet, sauf pour la page oubliée, dont la politique n'autorise qu'un autre script, et sans le morceau
        « retire » du modèle du dépôt."""
        blocs = dict(regles.lire_entetes((signer.ICI / "_headers").read_text(encoding="utf-8")))
        modele = dict(blocs["__GLACIS__"])["Content-Security-Policy"].replace(retire, " ")
        lignes = []
        for page in sorted(self.site.rglob("*.html")):
            nom = page.relative_to(self.site).as_posix()
            with redirect_stdout(StringIO()):
                empreintes = signer.empreinte("autre") if nom == oubliee else signer.scripts_de_glacis(page)
            politique = modele.replace("__SCRIPTS_EN_LIGNE__", empreintes)
            lignes += [f"{adresse}\n  Content-Security-Policy: {politique}" for adresse in signer.adresses(nom)]
        (self.site / "_headers").write_text("\n".join(lignes), encoding="utf-8")

    def bloquees(self):
        with redirect_stdout(StringIO()):
            return controle.pages_bloquees(self.site)

    def test_tout_est_autorise(self):
        self.ecrire_entetes()
        self.assertEqual(self.bloquees(), [])

    def test_page_que_main_ne_connait_pas(self):
        """Un script de la bêta absent de la politique : ses deux adresses sont nommées."""
        self.ecrire_entetes(oubliee="essai/Glacis.html")
        self.assertEqual(self.bloquees(), ["/essai/Glacis", "/essai/Glacis.html"])

    def test_adresse_que_main_ne_permet_pas(self):
        """Une source permise par la version (ici « blob: ») et absente du site de main bloque les trois pages."""
        self.ecrire_entetes(retire=" blob:")
        self.assertEqual(len(self.bloquees()), 6)

    def test_page_sans_politique(self):
        (self.site / "_headers").write_text("/*\n  X-Frame-Options: DENY\n", encoding="utf-8")
        self.assertEqual(len(self.bloquees()), 6)


if __name__ == "__main__":
    unittest.main()
