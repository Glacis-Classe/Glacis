"""Contrôle, avant la mise en ligne, que chaque page de Glacis pourra exécuter ses scripts sur le site.

    python site/outils/controler-politique.py <dossier _site>

Le site est toujours préparé par les outils de la branche main (docs/PUBLICATION.md § 1), même pour une bêta. Ils calculent
donc la politique de contenu d'une page plus récente qu'eux : si la bêta range ses scripts autrement, ou si elle a besoin
d'une adresse de plus (bloc __GLACIS__ de _headers), elle resterait bloquée en ligne sans que rien ne le dise. Ce script,
pris dans la version qu'on publie, connaît sa page : il refait le compte et compare. Un écart arrête tout : porter d'abord
dans main le changement de signer.py ou de _headers. Que main permette davantage ne gêne pas.
"""

import sys
from pathlib import Path
from regles import adresses, entetes_pour, lire_entetes
from signer import ICI, scripts_de_glacis

POLITIQUE = "Content-Security-Policy"


def directives(politique):
    """Une politique rangée : {directive: ensemble de ce qu'elle permet}."""
    return {
        nom: set(permis) for nom, *permis in (morceau.split() for morceau in politique.split(";") if morceau.strip())
    }


def manques(attendue, publiee):
    """Vrai si la politique publiée ne permet pas tout ce qu'attend la version."""
    return any(permis - {"'none'"} - publiee.get(directive, set()) for directive, permis in attendue.items())


def pages_bloquees(site):
    """Les adresses des pages de Glacis dont la politique publiée ne permet pas tout ce dont la version a besoin."""
    regles = lire_entetes((site / "_headers").read_text(encoding="utf-8"))
    modele = dict(dict(lire_entetes((ICI / "_headers").read_text(encoding="utf-8")))["__GLACIS__"])[POLITIQUE]
    bloquees = []
    for page in sorted({*site.glob("stable/*.html"), *site.glob("essai/*.html"), *site.glob("essayer/index.html")}):
        attendue = directives(modele.replace("__SCRIPTS_EN_LIGNE__", scripts_de_glacis(page)))
        for adresse in adresses(page.relative_to(site).as_posix()):
            politiques = [directives(valeur) for nom, valeur in entetes_pour(regles, adresse) if nom == POLITIQUE]
            if not politiques or any(manques(attendue, publiee) for publiee in politiques):
                bloquees.append(adresse)
    return bloquees


def main():
    """Arrête la publication si une page de Glacis serait bloquée en ligne."""
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    bloquees = pages_bloquees(Path(sys.argv[1]).resolve())
    if bloquees:
        sys.exit(
            f"::error::politique de contenu incomplète pour {', '.join(bloquees)} : le site de main ne connaît pas cette page. "
            "Porter d'abord dans main le changement de site/outils/signer.py ou de site/_headers, puis « Re-run failed jobs »"
        )
    print("politique de contenu : les pages de Glacis ont tout ce qu'il leur faut")


if __name__ == "__main__":
    main()
