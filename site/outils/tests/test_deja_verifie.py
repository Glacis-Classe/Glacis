"""Un commit déjà vérifié n'est pas rejoué (outils/deja_verifie.py), et au moindre doute il l'est : sans réseau."""

import datetime
import re
import unittest

import aide
import deja_verifie
import exiger_verifier
from test_exiger_verifier import COMMIT, DEPOT, execution

MAINTENANT = datetime.datetime(2026, 12, 24, 20, 0, tzinfo=datetime.timezone.utc)
MOI = 50
TOUS_REUSSIS = [{"name": nom, "conclusion": "success"} for nom in deja_verifie.TRAVAUX_A_RETROUVER]
SAUTES = [{"name": nom, "conclusion": "skipped"} for nom in deja_verifie.TRAVAUX_A_RETROUVER]


def autre(numero=40, fin="2026-12-24T19:30:00Z", **champs):
    """Une autre exécution de « Vérifier », terminée à cette heure."""
    return {**execution(numero=numero, **champs), "updated_at": fin}


def decider(executions, travaux=TOUS_REUSSIS):
    """La réponse pour l'exécution MOI."""
    toutes = [autre(MOI, statut="in_progress", conclusion=None), *executions]
    return deja_verifie.decider(toutes, DEPOT, COMMIT, MOI, lambda _: travaux, MAINTENANT)[0]


class Decision(unittest.TestCase):
    def test_entierement_verifie_ailleurs(self):
        self.assertEqual(decider([autre()]), "oui")
        self.assertEqual(decider([autre(numero=60)]), "oui", "une exécution plus récente mais finie compte aussi")

    def test_seule_introuvable_ou_d_un_autre_commit(self):
        self.assertEqual(decider([]), "non")
        self.assertEqual(decider([autre(commit="b" * 40)]), "non")
        self.assertEqual(decider([autre(depot="quelquun/glacis")]), "non")

    def test_echec_annulation_ou_delai_ailleurs(self):
        for conclusion in ("failure", "cancelled", "timed_out", "skipped", None):
            self.assertEqual(decider([autre(conclusion=conclusion)]), "non", conclusion)

    def test_un_travail_saute_absent_ou_en_echec_ne_prouve_rien(self):
        self.assertEqual(decider([autre()], SAUTES), "non", "une exécution qui s'est appuyée sur une autre")
        self.assertEqual(decider([autre()], []), "non")
        for rang in range(len(TOUS_REUSSIS)):
            self.assertEqual(decider([autre()], TOUS_REUSSIS[:rang] + TOUS_REUSSIS[rang + 1 :]), "non")
            rate = [{**travail} for travail in TOUS_REUSSIS]
            rate[rang]["conclusion"] = "failure"
            self.assertEqual(decider([autre()], rate), "non")

    def test_preuve_trop_ancienne(self):
        self.assertEqual(decider([autre(fin="2026-12-23T19:59:00Z")]), "non")

    def test_deux_executions_ne_s_attendent_jamais(self):
        """Des deux envois simultanés, seul le second attend le premier."""
        en_cours = {"statut": "in_progress", "conclusion": None}
        self.assertEqual(decider([autre(numero=40, **en_cours)]), "attendre")
        self.assertEqual(decider([autre(numero=60, **en_cours)]), "non")


class Attente(unittest.TestCase):
    def attendre(self, reponses, attente=60):
        """Joue la boucle avec une horloge truquée : chaque pause fait avancer l'heure de 30 s."""
        heure, suite = [0.0], list(reponses)

        def interroger():
            """La réponse suivante (la dernière se répète) ; une exception est levée."""
            reponse = suite.pop(0) if len(suite) > 1 else suite[0]
            if isinstance(reponse, Exception):
                raise reponse
            return reponse, "message"

        return deja_verifie.attendre_la_reponse(
            interroger,
            attente,
            30,
            dormir=lambda secondes: heure.__setitem__(0, heure[0] + secondes),
            horloge=lambda: heure[0],
        )[0]

    def test_attend_puis_suit_le_verdict(self):
        self.assertEqual(self.attendre(["attendre", "attendre", "oui"]), "oui")
        self.assertEqual(self.attendre(["attendre", "non"]), "non")

    def test_delai_ou_panne_on_rejoue(self):
        self.assertEqual(self.attendre(["attendre"]), "non")
        self.assertEqual(self.attendre([OSError("réseau")]), "non")
        self.assertEqual(self.attendre(["attendre", KeyError("updated_at")]), "non")


class Publication(unittest.TestCase):
    def test_publier_retrouve_la_vraie_preuve(self):
        """L'exécution aux travaux sautés est verte, mais « Publier » retient celle qui a joué les scénarios."""
        travaux = {40: TOUS_REUSSIS, MOI: SAUTES}
        lire = lambda essai: travaux[essai["id"]]
        verdict, _, numero = exiger_verifier.decider([autre(MOI), autre()], DEPOT, COMMIT, lire)
        self.assertEqual((verdict, numero), ("ok", 40))
        verdict, _, _ = exiger_verifier.decider([autre(MOI)], DEPOT, COMMIT, lire)
        self.assertEqual(verdict, "echec")


class NomsDesTravaux(unittest.TestCase):
    def test_les_noms_sont_ceux_de_l_action(self):
        """Un travail renommé dans verifier.yml sans l'être ici ferait tout rejouer sans le dire."""
        racine = aide.RACINE.parent
        action = next(
            chemin
            for dossier in ("public/github", ".github")
            if (chemin := racine / dossier / "workflows" / "verifier.yml").exists()
        ).read_text(encoding="utf-8")
        noms = re.findall(r"^    name: (.+)$", action, re.MULTILINE)
        for nom in deja_verifie.TRAVAUX_A_RETROUVER:
            self.assertEqual(noms.count(nom), 1, nom)


if __name__ == "__main__":
    unittest.main()
