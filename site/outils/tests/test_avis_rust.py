"""Avis de sécurité Rust acceptés pour un temps (outils/avis_rust.py) : dates et exceptions mal écrites, sans cargo."""

import datetime
import json
import unittest
from contextlib import redirect_stdout
from io import StringIO
from unittest import mock

import aide

avis_rust = aide.charger("avis_rust.py")
JOUR = datetime.date(2027, 1, 20)


def exception(**changements):
    """Une exception bien écrite, avec les changements demandés."""
    return {"avis": "RUSTSEC-2027-0001", "raison": "code jamais appelé", "fin": "2027-02-15", **changements}


def en_cours(*exceptions, jour=JOUR):
    """Les avis acceptés ce jour-là."""
    with redirect_stdout(StringIO()):
        return avis_rust.avis_en_cours(exceptions, jour)


class AvisAcceptes(unittest.TestCase):
    def test_acceptee_jusqu_au_dernier_jour_compris(self):
        """La date de fin est le dernier jour ; le lendemain, l'avis arrête de nouveau la vérification."""
        self.assertEqual(en_cours(exception()), ["RUSTSEC-2027-0001"])
        self.assertEqual(en_cours(exception(), jour=datetime.date(2027, 2, 15)), ["RUSTSEC-2027-0001"])
        self.assertEqual(en_cours(exception(), jour=datetime.date(2027, 2, 16)), [])

    def test_une_exception_mal_ecrite_arrete_tout(self):
        """Sans raison, sans date, sans numéro, ou pour trop longtemps : refusée, jamais ignorée en silence."""
        sans_date = exception()
        del sans_date["fin"]
        refusees = [
            sans_date,
            exception(raison=" "),
            exception(raison=None),
            exception(fin=20270215),
            exception(fin="bientôt"),
            exception(fin="2027-12-31"),
            exception(avis="chrono"),
            "RUSTSEC-2027-0001",
        ]
        for refusee in refusees:
            with self.subTest(refusee), self.assertRaises(SystemExit):
                en_cours(refusee)

    def test_pas_d_exception_ailleurs(self):
        """Le fichier de réglages propre à « cargo audit » accepterait un avis sans raison ni date : il arrête tout."""
        with mock.patch.object(avis_rust, "AUTRES_REGLAGES", avis_rust.AVIS_ACCEPTES), self.assertRaises(SystemExit):
            avis_rust.main()

    def test_la_liste_du_depot_est_bien_ecrite(self):
        """Une exception passée est signalée par la vérification, mais ne rend pas la liste illisible."""
        liste = json.loads(avis_rust.AVIS_ACCEPTES.read_text(encoding="utf-8"))
        en_cours(*liste, jour=datetime.datetime.now(datetime.timezone.utc).date())


if __name__ == "__main__":
    unittest.main()
