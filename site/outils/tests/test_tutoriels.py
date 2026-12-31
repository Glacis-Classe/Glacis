"""Les tutoriels de « Prise en main » : chaque film, chaque image et chaque lien interne de la page existe."""

import re
import unittest

import aide

PAGE = (aide.RACINE / "prise-en-main.html").read_text(encoding="utf-8")
# Ces gestes se font hors de Glacis (navigateur, Windows, dossiers) : le texte suffit tant qu'aucune capture n'est prise.
ETAPES_EN_TEXTE_SEUL = [
    "Télécharger Glacis",
    "Passer l’alerte de Windows",
    "Préparer le dossier",
    "Garder une copie ailleurs",
]


class Tutoriels(unittest.TestCase):
    def test_les_films_et_les_images_existent(self):
        fichiers = set(re.findall(r'(?:src|data-affiche)="(vitrine/[^"]+)"', PAGE))
        self.assertGreater(len(fichiers), 80)
        absents = [fichier for fichier in fichiers if not (aide.RACINE / fichier).is_file()]
        self.assertEqual(absents, [], "fichier cité par la page mais absent du site")

    def test_chaque_fichier_de_tutoriel_sert(self):
        """Un film retiré de la page est aussi retiré du site."""
        dossier = aide.RACINE / "vitrine" / "tutoriels"
        inutiles = [f.name for f in dossier.iterdir() if f"vitrine/tutoriels/{f.name}" not in PAGE]
        self.assertEqual(inutiles, [])

    def test_les_liens_menent_a_une_partie_de_la_page(self):
        parties = set(re.findall(r'\bid="([^"]+)"', PAGE))
        liens = set(re.findall(r'href="#([^"]+)"', PAGE))
        self.assertEqual(liens - parties, set(), "lien sans destination")

    def test_chaque_etape_montre_une_image(self):
        """Un film ou une capture à chaque étape, sauf aux étapes en texte seul : leur liste ne peut que se réduire."""
        sans_image = []
        for etape in re.findall(r'<li class="pasTuto">(.*?)</li>(?=\n)', PAGE, re.S):
            if '<figure class="ecran ' not in etape:
                sans_image.append(re.search(r"<h3>(.*?)</h3>", etape)[1])
        self.assertEqual(sans_image, ETAPES_EN_TEXTE_SEUL)

    def test_chaque_tutoriel_est_un_encadre_complet(self):
        """Un encadré se présente (image, titre, bouton), puis donne ses étapes ; un seul s'ouvre à la fois (`name`)."""
        encadres = re.findall(
            r'<details class="tutoriel" id="([^"]+)" name="tutoriel">(.*?)\n        </details>', PAGE, re.S
        )
        self.assertEqual(len(encadres), PAGE.count('class="tutoriel"'))
        self.assertGreaterEqual(len(encadres), 9)
        for nom, contenu in encadres:
            with self.subTest(tutoriel=nom):
                presentation, _, etapes = contenu.partition("</summary>")
                self.assertIn(f"vignette-{nom}.webp", presentation)
                self.assertIn("Voir le tutoriel", presentation)
                self.assertGreaterEqual(etapes.count('class="pasTuto"'), 4)


if __name__ == "__main__":
    unittest.main()
