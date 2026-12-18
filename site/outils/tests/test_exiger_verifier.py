"""Exigence de « Vérifier » vert sur le commit publié (outils/exiger_verifier.py) : sans réseau, avec des exécutions inventées."""

import unittest

import aide  # noqa: F401  (chemins des scripts)
import exiger_verifier as exiger

DEPOT = "glacis-classe/glacis"
COMMIT = "a" * 40
TOUS_VERTS = [{"name": nom, "conclusion": "success"} for nom in ("Vérification du code", *exiger.TRAVAUX_EXIGES)]


def execution(statut="completed", conclusion="success", commit=COMMIT, depot=DEPOT, numero=1):
    """Une exécution de « Vérifier » comme l'API la décrit (les champs que l'outil lit)."""
    return {
        "id": numero,
        "status": statut,
        "conclusion": conclusion,
        "head_sha": commit,
        "head_repository": {"full_name": depot},
        "html_url": f"https://github.com/{DEPOT}/actions/runs/{numero}",
    }


class Decision(unittest.TestCase):
    def test_verte_avec_ses_travaux(self):
        """Vérifier vert, scénarios compris : on continue et on garde l'identifiant de l'exécution."""
        verdict, _, numero = exiger.decider([execution(numero=7)], DEPOT, COMMIT, lambda e: TOUS_VERTS)
        self.assertEqual((verdict, numero), ("ok", 7))

    def test_aucune_execution(self):
        verdict, message, _ = exiger.decider([], DEPOT, COMMIT)
        self.assertEqual(verdict, "absente")
        self.assertIn(COMMIT[:7], message)

    def test_un_autre_commit_ne_compte_pas(self):
        verdict, _, _ = exiger.decider([execution(commit="b" * 40)], DEPOT, COMMIT)
        self.assertEqual(verdict, "absente")

    def test_un_autre_depot_ne_compte_pas(self):
        """Une exécution venue d'une copie du dépôt ne prouve rien."""
        verdict, _, _ = exiger.decider([execution(depot="quelquun/glacis")], DEPOT, COMMIT)
        self.assertEqual(verdict, "absente")

    def test_en_cours_on_attend(self):
        verdict, _, _ = exiger.decider([execution("in_progress", None)], DEPOT, COMMIT)
        self.assertEqual(verdict, "attendre")

    def test_en_echec(self):
        verdict, message, _ = exiger.decider([execution(conclusion="failure")], DEPOT, COMMIT)
        self.assertEqual(verdict, "echec")
        self.assertIn("failure", message)

    def test_annulee_ne_vaut_pas_verte(self):
        verdict, _, _ = exiger.decider([execution(conclusion="cancelled")], DEPOT, COMMIT)
        self.assertEqual(verdict, "echec")

    def test_une_reussite_suffit_apres_un_echec(self):
        """Un test instable : la première exécution échoue, la relance réussit sur le même commit."""
        executions = [execution(conclusion="failure", numero=1), execution(numero=2)]
        verdict, _, numero = exiger.decider(executions, DEPOT, COMMIT, lambda e: TOUS_VERTS)
        self.assertEqual((verdict, numero), ("ok", 2))

    def test_sans_les_scenarios_la_preuve_ne_vaut_rien(self):
        """Un commit vérifié avant l'arrivée des scénarios n'est pas accepté, même vert."""
        sans = [{"name": "Vérification du code", "conclusion": "success"}]
        verdict, message, _ = exiger.decider([execution()], DEPOT, COMMIT, lambda e: sans)
        self.assertEqual(verdict, "echec")
        self.assertIn("Scénarios WebKit", message)

    def test_scenario_en_echec_dans_une_execution_verte_refuse(self):
        travaux = [
            {"name": "Scénarios Chromium", "conclusion": "success"},
            {"name": "Scénarios WebKit", "conclusion": "skipped"},
        ]
        verdict, _, _ = exiger.decider([execution()], DEPOT, COMMIT, lambda e: travaux)
        self.assertEqual(verdict, "echec")


class Attente(unittest.TestCase):
    def attendre(self, reponses, attente=120):
        """Joue la boucle avec une horloge truquée : chaque pause fait avancer l'heure de 30 s."""
        heure = [0.0]
        suite = list(reponses)
        lire = lambda: suite.pop(0) if len(suite) > 1 else suite[0]
        dormir = lambda secondes: heure.__setitem__(0, heure[0] + secondes)
        return exiger.attendre_la_preuve(
            lire, lambda e: TOUS_VERTS, DEPOT, COMMIT, attente, 30, dormir=dormir, horloge=lambda: heure[0]
        )

    def test_attend_la_fin_de_verifier(self):
        verdict, _, numero = self.attendre(
            [[execution("queued", None)], [execution("in_progress", None)], [execution(numero=3)]]
        )
        self.assertEqual((verdict, numero), ("ok", 3))

    def test_absente_attend_un_peu_puis_renonce(self):
        verdict, _, _ = self.attendre([[]])
        self.assertEqual(verdict, "absente")

    def test_absente_puis_creee(self):
        """L'étiquette est parfois envoyée juste avant la création de l'exécution de la branche."""
        verdict, _, _ = self.attendre([[], [], [execution()]])
        self.assertEqual(verdict, "ok")

    def test_delai(self):
        verdict, message, _ = self.attendre([[execution("in_progress", None)]], attente=10)
        self.assertEqual(verdict, "delai")
        self.assertIn("délai", message)


if __name__ == "__main__":
    unittest.main()
