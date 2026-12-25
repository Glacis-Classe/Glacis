"""Suite de scénarios répartie sur plusieurs machines (tests/repartition.py) : aucun scénario perdu, un seul échec bloque tout."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

import aide

sys.path.append(str(aide.RACINE.parent / "tests"))  # en dernier : la vitrine a aussi son commun.py
import cibles
import repartition

SUITE = cibles.en_parties(cibles.tests_suite())


def comptes_rendus(nombre=6, moteur="chromium"):
    """Les comptes rendus de machines toutes réussies, qui couvrent la vraie suite."""
    durees = cibles.lire_durees()
    parts = repartition.repartir(SUITE, lambda nom: cibles.duree_prevue(nom, durees), nombre)
    return [
        {"machine": f"{rang}/{nombre}", "moteur": moteur, "scenarios": dict.fromkeys(noms, True)}
        for rang, noms in enumerate(parts, 1)
    ]


class Repartition(unittest.TestCase):
    def test_chaque_scenario_sur_une_machine_et_une_seule(self):
        for nombre in (1, 2, 5, 6, 9, len(SUITE) + 3):
            repartis = [nom for compte_rendu in comptes_rendus(nombre) for nom in compte_rendu["scenarios"]]
            self.assertEqual(sorted(repartis), sorted(SUITE), nombre)

    def test_la_meme_sur_chaque_machine(self):
        self.assertEqual(comptes_rendus(), comptes_rendus())

    def test_parts_de_durees_voisines(self):
        self.assertEqual(
            repartition.repartir(list("abcd"), {"a": 9, "b": 4, "c": 3, "d": 2}.get, 2), [["a"], ["b", "c", "d"]]
        )

    def test_machine_impossible(self):
        for machine in ("0/6", "7/6", "6", "a/b", "", "1/0"):
            with self.assertRaises(ValueError, msg=machine):
                repartition.lire_machine(machine)


class Controle(unittest.TestCase):
    def defauts(self, alterer=lambda lus: None, moteur="chromium"):
        """Les défauts trouvés après avoir altéré des comptes rendus complets."""
        lus = comptes_rendus()
        alterer(lus)
        return repartition.defauts_des_comptes_rendus(lus, SUITE, moteur)

    def test_complet(self):
        self.assertEqual(self.defauts(), [])

    def test_machine_absente_double_ou_d_une_autre_repartition(self):
        self.assertIn("machine 3/6 : 0 compte(s) rendu(s) au lieu d'un", self.defauts(lambda lus: lus.pop(2)))
        self.assertIn("machine 1/6 : 2 compte(s) rendu(s) au lieu d'un", self.defauts(lambda lus: lus.append(lus[0])))
        self.assertTrue(self.defauts(lambda lus: lus[0].update(machine="1/5")))
        self.assertTrue(self.defauts(lambda lus: lus.clear()))

    def test_scenario_oublie_en_double_inconnu_ou_en_echec(self):
        premier = next(iter(comptes_rendus()[0]["scenarios"]))
        self.assertEqual(
            self.defauts(lambda lus: lus[0]["scenarios"].pop(premier)), [f"« {premier} » n'a pas été joué"]
        )
        self.assertEqual(
            self.defauts(lambda lus: lus[1]["scenarios"].update({premier: True})), [f"« {premier} » a été joué 2 fois"]
        )
        self.assertEqual(
            self.defauts(lambda lus: lus[1]["scenarios"].update(intrus=True)), ["« intrus » n'est pas dans la suite"]
        )
        self.assertEqual(
            self.defauts(lambda lus: lus[0]["scenarios"].update({premier: False})),
            [f"« {premier} » a échoué (machine 1/6)"],
        )

    def test_autre_moteur(self):
        self.assertTrue(self.defauts(moteur="webkit"))

    def test_fichiers_relus(self):
        """Ce que chaque machine écrit est relu par le contrôle, où que l'artefact l'ait rangé."""
        with tempfile.TemporaryDirectory() as dossier:
            for rang, compte_rendu in enumerate(comptes_rendus(), 1):
                chemin = Path(dossier) / f"machine-{rang}" / "compte-rendu.json"
                repartition.ecrire_le_compte_rendu(
                    chemin, compte_rendu["machine"], "chromium", compte_rendu["scenarios"], []
                )
            lignes = []
            self.assertTrue(repartition.controler(Path(dossier), SUITE, "chromium", lignes.append), lignes)
            self.assertFalse(repartition.controler(Path(dossier), [], "chromium", lignes.append), "suite attendue vide")
            dernier = json.loads(chemin.read_text(encoding="utf-8"))
            rate = next(iter(dernier["scenarios"]))
            repartition.ecrire_le_compte_rendu(chemin, dernier["machine"], "chromium", dernier["scenarios"], [rate])
            self.assertFalse(
                repartition.controler(Path(dossier), SUITE, "chromium", lignes.append), "un seul échec suffit"
            )


if __name__ == "__main__":
    unittest.main()
