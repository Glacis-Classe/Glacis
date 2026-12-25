"""Relit sur le site ce que les mises à jour de Glacis viennent d'y recevoir, et le compare aux fichiers de _site/.

    python site/outils/relire-en-ligne.py          (dernière étape de la mise en ligne)

Glacis refuse un fichier dont l'empreinte n'est pas celle que versions.json annonce. Or le site peut servir autre chose que
ce qu'on y a déposé : Cloudflare ajoute par exemple ses scripts aux pages HTML. Sont relus versions.json, les pages qu'il
annonce et tout le dossier appli/. Un écart fait échouer la publication : la version est en ligne, mais les postes la
refuseraient. Le site met quelques secondes à servir la nouvelle version partout : plusieurs lectures avant de conclure.
"""

import json, sys, time, urllib.error, urllib.request
from signer import EN_LIGNE, IDENTIFIANT_LECTEUR, SITE

LECTURES = 6
PAUSE = 10  # secondes entre deux lectures


def lire_en_ligne(chemin):
    """Les octets servis à une adresse du site, ou None si elle ne répond pas."""
    demande = urllib.request.Request(f"{EN_LIGNE}/{chemin}", headers={"User-Agent": IDENTIFIANT_LECTEUR})
    try:
        with urllib.request.urlopen(demande, timeout=60) as reponse:
            return reponse.read()
    except (urllib.error.URLError, TimeoutError):
        return None


def fichiers_des_mises_a_jour(site):
    """Chemins, dans _site/, de ce que lisent et téléchargent les mises à jour (la page et l'application)."""
    contenu = json.loads(json.loads((site / "versions.json").read_text(encoding="utf-8"))["contenu"])
    pages = {fichier["url"] for canal in contenu["canaux"].values() for fichier in canal["fichiers"].values()}
    appli = {fichier.relative_to(site).as_posix() for fichier in (site / "appli").rglob("*") if fichier.is_file()}
    return sorted({"versions.json"} | pages | appli)


def ecarts(site, chemins):
    """Les chemins dont le site ne sert pas exactement les octets déposés."""
    return [chemin for chemin in chemins if lire_en_ligne(chemin) != (site / chemin).read_bytes()]


def main():
    """Relit jusqu'à ce que tout soit identique ; arrêt en erreur si un écart demeure après la dernière lecture."""
    chemins = restants = fichiers_des_mises_a_jour(SITE)
    for lecture in range(LECTURES):
        if lecture:
            time.sleep(PAUSE)
        restants = ecarts(SITE, restants)
        if not restants:
            print(f"{EN_LIGNE} : {len(chemins)} fichiers relus, identiques aux fichiers publiés")
            return
    sys.exit(
        f"::error::{EN_LIGNE} ne sert pas les fichiers publiés ({', '.join(restants)}) : les postes refuseraient la mise à "
        "jour. Voir docs/PUBLICATION.md § 5 (Cloudflare modifie-t-il ces fichiers ?)"
    )


if __name__ == "__main__":
    main()
