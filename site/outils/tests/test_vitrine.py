"""Outils de la vitrine (outils/vitrine/) : calculs du moteur des films, scénarios, rangement, boucles.

Rien n'ouvre de navigateur : Playwright, Pillow et ffmpeg ne sont pas nécessaires à ces tests.
"""

import inspect
import unittest

import aide
import boucles
import film
import ranger
import scenarios


class Moteur(unittest.TestCase):
    def test_une_seconde_fait_trente_images(self):
        """Les pas de 33 ou 34 ms ne dérivent pas : 30 pas font exactement une seconde, 900 pas 30 secondes."""
        self.assertEqual(sum(film.duree_du_pas(k) for k in range(1, 31)), 1000)
        self.assertEqual(sum(film.duree_du_pas(k) for k in range(1, 901)), 30000)
        self.assertEqual({film.duree_du_pas(k) for k in range(1, 300)}, {33, 34})

    def test_lissage(self):
        self.assertEqual((film.lissage(0), film.lissage(0.5), film.lissage(1)), (0, 0.5, 1))

    def test_cadre_dans_l_ecran(self):
        """La zone filmée garde le rapport demandé, tient dans l'écran et a des côtés pairs (H.264)."""
        boite = {"x": 1200, "y": 680, "width": 60, "height": 30}
        cadre = film.cadre_autour(boite, 28, 1.5, 1280, 720)
        self.assertLessEqual(cadre["x"] + cadre["width"], 1280)
        self.assertLessEqual(cadre["y"] + cadre["height"], 720)
        self.assertEqual((cadre["width"] % 2, cadre["height"] % 2), (0, 0))
        self.assertAlmostEqual(cadre["width"] / cadre["height"], 1.5, delta=0.02)

    def test_commande_ffmpeg(self):
        commande = film.commande_ffmpeg(aide.RACINE, aide.RACINE / "x.mp4", 1600, 27)
        self.assertEqual(commande[commande.index("-framerate") + 1], "30")
        self.assertIn("scale=1600:-2:flags=lanczos", commande)


class Scenarios(unittest.TestCase):
    def test_chaque_film_est_decrit(self):
        """Chaque scénario dit ce qu'il montre, et chaque film a son affiche dans ranger.py."""
        for nom, scenario in scenarios.FILMS.items():
            self.assertTrue(inspect.iscoroutinefunction(scenario), nom)
            self.assertTrue(scenario.__doc__, f"{nom} : description absente")
        self.assertEqual(list(scenarios.FILMS), list(ranger.AFFICHES))

    def test_films_cites_dans_le_lisez_moi(self):
        lisez_moi = (aide.OUTILS / "vitrine" / "LISEZ-MOI.md").read_text(encoding="utf-8")
        for nom in scenarios.FILMS:
            self.assertIn(f"`{nom}`", lisez_moi, nom)

    def test_hasard_fixe(self):
        """Le hasard des films est fixé : la même graine donne toujours le même tirage."""
        self.assertEqual(
            scenarios.hasard_fixe(7),
            "(g=>{let x=g;Math.random=()=>(x=(x*1664525+1013904223)%4294967296)/4294967296})(7)",
        )


class Rangement(unittest.TestCase):
    def test_melange(self):
        """color-mix(in srgb, …) précalculé : 85 % de blanc sur du noir donne #d9d9d9."""
        self.assertEqual(ranger.melange("#ffffff", "#000000", 0.85), "#d9d9d9")
        self.assertEqual(ranger.melange("#2f4fa8", "#ffffff", 1), "#2f4fa8")

    def test_tuile_echappe_le_nom(self):
        outil = {"g1": "#ffffff", "g2": "#2f4fa8", "dessin": "<circle r='1'/>", "nom": "Dés & cartes"}
        self.assertIn("Dés &amp; cartes", ranger.tuile(outil))

    def test_affiches_dans_le_film(self):
        self.assertTrue(all(0 <= part <= 1 for part in ranger.AFFICHES.values()))


class Boucles(unittest.TestCase):
    def test_zones_dans_le_film(self):
        """Chaque boucle découpe une zone du film de 1600 × 900, dans un film rangé, avec une durée positive."""
        for nom, boucle in boucles.BOUCLES.items():
            self.assertLessEqual(boucle.x + boucle.largeur, 1600, nom)
            self.assertLessEqual(boucle.y + boucle.hauteur, 900, nom)
            self.assertGreater(boucle.fin - boucle.debut, 2 * boucles.FONDU, nom)
            self.assertIn(boucle.film, scenarios.FILMS, nom)

    def test_filtres(self):
        cadre, avec_fondus = boucles.filtres(boucles.BOUCLES["droite"])
        self.assertEqual(cadre, "crop=1300:381:145:276,scale=1200:352:flags=lanczos")
        self.assertTrue(avec_fondus.endswith("fade=t=out:st=5.65:d=0.35:color=0xfcfaf4"))


if __name__ == "__main__":
    unittest.main()
