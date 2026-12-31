"""Ce commit vient-il d'être entièrement vérifié par une autre exécution de « Vérifier » ? (appelé par verifier.yml)

Une version envoyée en même temps sur « essai » et « main » est un seul et même commit : la vérifier deux fois ne prouve
rien de plus. La première exécution joue tout ; la seconde l'attend, et ne saute ses travaux que si la première les a
tous réussis. La règle : au moindre doute, on rejoue.

  · seulement après un envoi, à la première tentative : une relance à la main (Run workflow, Re-run all jobs) rejoue
    toujours tout (condition écrite dans verifier.yml) ;
  · seulement le même commit, du même dépôt, avec tous les travaux de TRAVAUX_A_RETROUVER réussis (un travail sauté ne
    compte pas : une exécution qui s'est elle-même appuyée sur une autre ne sert jamais de preuve), depuis moins de
    FRAICHEUR heures (la base des failles de cargo audit change) ;
  · l'autre exécution échoue, est annulée, reste introuvable, tarde trop, ou l'API ne répond pas : tout est rejoué ;
  · deux exécutions en cours ne s'attendent jamais l'une l'autre : seule la plus récente (le plus grand identifiant)
    attend.

« Publier » ne voit pas de différence : exiger_verifier.py veut toujours une exécution verte sur le commit exact, dont les
scénarios Chromium et WebKit ont vraiment été joués ; une exécution aux travaux sautés ne lui suffit pas.

Usage : python deja_verifie.py --depot PROPRIETAIRE/DEPOT --commit SHA --execution ID [--attente 60] [--pause 30]
Le jeton est lu dans GH_TOKEN (permission « actions: read »). Écrit « deja=oui » ou « deja=non » dans GITHUB_OUTPUT."""

import argparse
import datetime
import os
import time

import exiger_verifier

# les travaux de « Vérifier » qui doivent tous avoir réussi ailleurs pour être sautés ici
TRAVAUX_A_RETROUVER = (
    "Vérification du code",
    "Page construite",
    *exiger_verifier.TRAVAUX_EXIGES,
    "Audit des dépendances Rust",
)
FRAICHEUR = 24  # heures


def est_fraiche(execution, maintenant):
    """Vrai si l'exécution s'est terminée depuis moins de FRAICHEUR heures."""
    fin = datetime.datetime.fromisoformat(execution["updated_at"].replace("Z", "+00:00"))
    return maintenant - fin < datetime.timedelta(hours=FRAICHEUR)


def a_tout_reussi(travaux):
    """Vrai si chaque travail de TRAVAUX_A_RETROUVER est là et a réussi (« skipped » ne compte pas)."""
    reussis = {travail["name"] for travail in travaux if travail.get("conclusion") == "success"}
    return all(nom in reussis for nom in TRAVAUX_A_RETROUVER)


def decider(executions, depot, commit, moi, travaux_de, maintenant):
    """Rend (verdict, message) : « oui » (tout est déjà prouvé), « attendre » (une exécution plus ancienne tourne) ou
    « non » (tout rejouer). moi : l'identifiant de l'exécution qui pose la question."""
    autres = [
        execution
        for execution in executions
        if execution.get("head_sha") == commit
        and (execution.get("head_repository") or {}).get("full_name") == depot
        and execution["id"] != moi
    ]
    for execution in autres:
        verte = execution.get("status") == "completed" and execution.get("conclusion") == "success"
        if verte and est_fraiche(execution, maintenant) and a_tout_reussi(travaux_de(execution)):
            return "oui", f"commit {commit[:7]} déjà entièrement vérifié : {execution.get('html_url')}"
    for execution in autres:
        if execution.get("status") != "completed" and execution["id"] < moi:
            return "attendre", f"le même commit est en cours de vérification : {execution.get('html_url')}"
    return "non", f"aucune autre vérification complète et réussie de {commit[:7]} : tout est joué ici"


def attendre_la_reponse(interroger, attente, pause, dormir=time.sleep, horloge=time.monotonic):
    """Repose la question tant qu'une exécution plus ancienne tourne ; au bout du délai, « non ». interroger() rend
    (verdict, message) ; une erreur (réseau, réponse inattendue) vaut « non »."""
    debut = horloge()
    while True:
        try:
            verdict, message = interroger()
        except Exception as erreur:  # au moindre doute, on rejoue : aucune panne ne doit faire sauter une vérification
            return "non", f"réponse de GitHub illisible ({type(erreur).__name__} : {erreur}) : tout est joué ici"
        if verdict != "attendre":
            return verdict, message
        if (horloge() - debut) / 60 >= attente:
            return "non", f"{message}, depuis plus de {attente} min : tout est joué ici"
        print(f"{message} ; nouvelle lecture dans {pause} s", flush=True)
        dormir(pause)


def main():
    """Lit les arguments, pose la question à GitHub et écrit la réponse pour les travaux suivants."""
    analyseur = argparse.ArgumentParser(description="Ce commit est-il déjà entièrement vérifié ?")
    analyseur.add_argument("--depot", required=True)
    analyseur.add_argument("--commit", required=True)
    analyseur.add_argument("--execution", type=int, required=True, help="identifiant de l'exécution en cours")
    analyseur.add_argument("--attente", type=int, default=60, help="minutes d'attente au plus")
    analyseur.add_argument("--pause", type=int, default=30, help="secondes entre deux lectures")
    arguments = analyseur.parse_args()
    jeton = os.environ.get("GH_TOKEN", "")

    def interroger():
        """Une lecture des exécutions de « Vérifier » pour ce commit, puis la décision."""
        return decider(
            exiger_verifier.lire_executions(arguments.depot, arguments.commit, jeton),
            arguments.depot,
            arguments.commit,
            arguments.execution,
            lambda execution: exiger_verifier.lire_travaux(arguments.depot, execution, jeton),
            datetime.datetime.now(datetime.timezone.utc),
        )

    verdict, message = attendre_la_reponse(interroger, arguments.attente, arguments.pause)
    print(message)
    for variable, texte in (("GITHUB_OUTPUT", f"deja={verdict}\n"), ("GITHUB_STEP_SUMMARY", message + "\n")):
        if os.environ.get(variable):
            with open(os.environ[variable], "a", encoding="utf-8") as fichier:
                fichier.write(texte)


if __name__ == "__main__":
    main()
