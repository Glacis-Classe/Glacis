"""Cherche les avis de sécurité publiés sur les bibliothèques Rust de l'application (« cargo audit », base RustSec), moins
ceux que le projet accepte pour un temps.

    python3 site/outils/avis_rust.py      # lancé par l'action « Vérifier » ; il faut cargo-audit

Une faille connue arrête tout, même annoncée le jour où part une correction urgente et sans rapport avec elle. Les simples
avertissements (bibliothèque abandonnée, par exemple) s'affichent sans arrêter. Pour ne pas retenir une correction, l'avis
s'inscrit dans `avis-acceptes.json`, à côté de ce script, après l'avoir lu :

    [{"avis": "RUSTSEC-2027-0001", "raison": "pourquoi Glacis n'est pas concerné, ou peut attendre", "fin": "2027-02-15"}]

La date de fin est obligatoire, à trois mois au plus. Le lendemain, l'avis arrête de nouveau tout.
"""

import datetime, json, re, subprocess, sys
from pathlib import Path

OUTILS = Path(__file__).resolve().parent
AVIS_ACCEPTES = OUTILS / "avis-acceptes.json"
APPLICATION = OUTILS.parent.parent / "tauri" / "src-tauri"
AUTRES_REGLAGES = APPLICATION / ".cargo" / "audit.toml"  # « cargo audit » y lirait des exceptions sans raison ni fin
DUREE_LA_PLUS_LONGUE = datetime.timedelta(days=92)
NUMERO_D_AVIS = re.compile(r"RUSTSEC-\d{4}-\d{4}")


def defaut(exception, aujourdhui):
    """Ce qui manque à une exception pour être admise, ou une chaîne vide."""
    if not isinstance(exception, dict) or set(exception) != {"avis", "raison", "fin"}:
        return "il faut « avis », « raison » et « fin », et rien d'autre"
    if not all(isinstance(valeur, str) for valeur in exception.values()):
        return "« avis », « raison » et « fin » s'écrivent entre guillemets"
    if not NUMERO_D_AVIS.fullmatch(exception["avis"]):
        return "« avis » doit être un numéro RUSTSEC-AAAA-NNNN"
    if not exception["raison"].strip():
        return "la raison est vide"
    try:
        fin = datetime.date.fromisoformat(exception["fin"])
    except ValueError:
        return "« fin » doit être une date AAAA-MM-JJ"
    if fin - aujourdhui > DUREE_LA_PLUS_LONGUE:
        return "la date de fin est à plus de trois mois"
    return ""


def avis_en_cours(exceptions, aujourdhui):
    """Les numéros des avis encore acceptés ce jour-là ; arrête tout si une exception est mal écrite."""
    acceptes = []
    for exception in exceptions:
        manque = defaut(exception, aujourdhui)
        if manque:
            sys.exit(f"{AVIS_ACCEPTES.name}, {exception} : {manque}")
        if datetime.date.fromisoformat(exception["fin"]) < aujourdhui:
            print(f"::warning::{exception['avis']} n'est plus accepté depuis le {exception['fin']}")
            continue
        print(f"{exception['avis']} accepté jusqu'au {exception['fin']} : {exception['raison']}")
        acceptes.append(exception["avis"])
    return acceptes


def main():
    """Lance « cargo audit » dans le dossier de l'application et rend son code de sortie."""
    if AUTRES_REGLAGES.exists():
        sys.exit(f"{AUTRES_REGLAGES} : les exceptions s'écrivent dans {AVIS_ACCEPTES.name}, avec une raison et une fin")
    exceptions = json.loads(AVIS_ACCEPTES.read_text(encoding="utf-8"))
    aujourdhui = datetime.datetime.now(datetime.timezone.utc).date()
    ignores = [f"--ignore={avis}" for avis in avis_en_cours(exceptions, aujourdhui)]
    resultat = subprocess.run(["cargo", "audit", *ignores], cwd=APPLICATION)
    if resultat.returncode:
        print(
            "::error::« cargo audit » a échoué (lire ci-dessus). Base des avis injoignable : relancer. Avis de sécurité sur une "
            "bibliothèque : la monter (cargo update -p <nom>, puis build/licences-rust.py), ou accepter l'avis pour un "
            "temps (docs/PUBLICATION.md § 6)"
        )
    sys.exit(resultat.returncode)


if __name__ == "__main__":
    main()
