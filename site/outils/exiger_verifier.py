"""Exige que l'action « Vérifier » soit verte sur exactement le commit qu'on publie (appelé par publier.yml).

« Publier » ne rejoue plus la suite complète des scénarios : « Vérifier » la joue à chaque envoi sur essai ou main (Chromium
et WebKit, sur la page construite), et « Publier » refuse de continuer si cette preuve manque pour le même commit. Un
scénario instable ne bloque donc plus une version : on relance « Vérifier » (Re-run failed jobs, ou Run workflow sur la
branche), puis « Publier » (Re-run) sans recréer d'étiquette. Le code testé est celui qui est publié ; ce qui peut encore
différer, la fabrication elle-même, est vérifié par le test de fumée de « Publier » sur la page réellement fabriquée.

Une exécution de « Vérifier » compte si elle porte ce commit, vient de ce dépôt, est terminée en « success » et si ses
travaux de scénarios (TRAVAUX_EXIGES) ont tous réussi : un commit vérifié avant l'arrivée des scénarios ne passe pas.
Une exécution en cours est attendue (jusqu'à --attente minutes) ; une exécution absente est attendue quelques minutes
seulement (l'envoi d'une étiquette précède parfois de peu la création de l'exécution de la branche).

Usage : python exiger_verifier.py --depot PROPRIETAIRE/DEPOT --commit SHA [--attente 120] [--pause 30]
Le jeton est lu dans GH_TOKEN (permission « actions: read »). Écrit « run_id=… » dans GITHUB_OUTPUT. Code de sortie 1 si
la preuve manque, avec le détail dans une annotation ::error::."""

import argparse
import json
import os
import sys
import time
import urllib.request

FICHIER_DE_L_ACTION = "verifier.yml"
# les travaux de « Vérifier » qui jouent les scénarios dans le navigateur : sans eux, la preuve ne vaut rien
TRAVAUX_EXIGES = ("Scénarios Chromium", "Scénarios WebKit")
ATTENTE_SI_ABSENTE = 5  # minutes : l'exécution de « Vérifier » peut naître juste après l'étiquette


def decider(executions, depot, commit, travaux_de=None):
    """Rend (verdict, message, identifiant) d'après les exécutions de « Vérifier » trouvées pour ce commit.
    verdict : « ok », « attendre » (une exécution tourne), « absente » ou « echec ». travaux_de(execution) rend la liste
    des travaux ({name, conclusion}) d'une exécution réussie ; None : on ne les regarde pas."""
    siennes = [
        execution
        for execution in executions
        if execution.get("head_sha") == commit and (execution.get("head_repository") or {}).get("full_name") == depot
    ]
    if not siennes:
        return "absente", f"aucune exécution de « Vérifier » pour le commit {commit[:7]}", None
    manques = []
    for execution in siennes:
        if execution.get("status") == "completed" and execution.get("conclusion") == "success":
            travaux = travaux_de(execution) if travaux_de else None
            if travaux is not None:
                reussis = {travail["name"] for travail in travaux if travail.get("conclusion") == "success"}
                absents = [nom for nom in TRAVAUX_EXIGES if nom not in reussis]
                if absents:
                    manques.append(
                        f"{execution.get('html_url')} est verte mais sans « {' », « '.join(absents)} » réussi"
                    )
                    continue
            return "ok", f"« Vérifier » est vert sur {commit[:7]} : {execution.get('html_url')}", execution["id"]
    if any(execution.get("status") != "completed" for execution in siennes):
        return "attendre", f"« Vérifier » tourne encore sur {commit[:7]}", None
    details = manques or [f"{e.get('html_url')} : {e.get('conclusion')}" for e in siennes]
    return "echec", f"« Vérifier » n'est pas vert sur {commit[:7]} : " + " ; ".join(details), None


def appeler(chemin, jeton):
    """Un appel GET à l'API de GitHub, rendu en JSON."""
    requete = urllib.request.Request(
        "https://api.github.com" + chemin,
        headers={
            "Authorization": "Bearer " + jeton,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with urllib.request.urlopen(requete, timeout=60) as reponse:
        return json.load(reponse)


def lire_executions(depot, commit, jeton):
    """Les exécutions de « Vérifier » enregistrées par GitHub pour ce commit."""
    chemin = f"/repos/{depot}/actions/workflows/{FICHIER_DE_L_ACTION}/runs?head_sha={commit}&per_page=100"
    return appeler(chemin, jeton).get("workflow_runs", [])


def lire_travaux(depot, execution, jeton):
    """Les travaux d'une exécution, avec leur conclusion."""
    return appeler(f"/repos/{depot}/actions/runs/{execution['id']}/jobs?per_page=100", jeton).get("jobs", [])


def attendre_la_preuve(lire, travaux, depot, commit, attente, pause, dormir=time.sleep, horloge=time.monotonic):
    """Interroge « Vérifier » jusqu'à une réponse définitive. lire() rend les exécutions ; rend (verdict, message, id)."""
    debut = horloge()
    while True:
        verdict, message, identifiant = decider(lire(), depot, commit, travaux)
        ecoule = (horloge() - debut) / 60
        if verdict in ("ok", "echec"):
            return verdict, message, identifiant
        if verdict == "absente" and ecoule >= ATTENTE_SI_ABSENTE:
            return verdict, message, identifiant
        if ecoule >= attente:
            return "delai", f"{message} : délai de {attente} min dépassé", None
        print(f"{message} ; nouvelle lecture dans {pause} s ({ecoule:.0f} min écoulées)", flush=True)
        dormir(pause)


def main():
    """Lit les arguments, attend la preuve et sort en erreur (avec la marche à suivre) si elle manque."""
    analyseur = argparse.ArgumentParser(description="Exige « Vérifier » vert sur ce commit")
    analyseur.add_argument("--depot", required=True)
    analyseur.add_argument("--commit", required=True)
    analyseur.add_argument("--attente", type=int, default=120, help="minutes d'attente au plus")
    analyseur.add_argument("--pause", type=int, default=30, help="secondes entre deux lectures")
    arguments = analyseur.parse_args()
    jeton = os.environ.get("GH_TOKEN", "")
    if not jeton:
        sys.exit("::error::GH_TOKEN absent : impossible de lire l'état de « Vérifier »")
    verdict, message, identifiant = attendre_la_preuve(
        lambda: lire_executions(arguments.depot, arguments.commit, jeton),
        lambda execution: lire_travaux(arguments.depot, execution, jeton),
        arguments.depot,
        arguments.commit,
        arguments.attente,
        arguments.pause,
    )
    print(message)
    if verdict != "ok":
        marche = (
            "Actions › Vérifier › Run workflow (branche essai ou main), ou « Re-run failed jobs » sur l'exécution en "
            "échec ; quand elle est verte, relancer cette exécution de « Publier » (Re-run all jobs) : "
            "pas besoin de recréer l'étiquette."
        )
        sys.exit(f"::error::{message}. {marche}")
    sortie = os.environ.get("GITHUB_OUTPUT")
    if sortie:
        with open(sortie, "a", encoding="utf-8") as fichier:
            fichier.write(f"run_id={identifiant}\n")


if __name__ == "__main__":
    main()
