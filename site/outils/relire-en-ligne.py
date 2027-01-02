"""Relit sur le site ce que la publication vient d'y déposer, et le compare aux fichiers de _site/.

    python site/outils/relire-en-ligne.py [--attendue 6.2.2]          (dernière étape de la mise en ligne)

Les mises à jour : Glacis refuse un fichier dont l'empreinte n'est pas celle que versions.json annonce. Sont donc relus, à
l'octet près, versions.json, les pages qu'il annonce et tout le dossier appli/. Avec --attendue, la fiche servie doit aussi
annoncer cette version sur son canal : c'est celle qu'on vient de publier.

Les pages : chaque page de présentation, la version en ligne et la page de Glacis de chaque canal. Cloudflare les modifie
en chemin (`telle_que_deposee`) ; à cela près, ce sont celles de _site/, donc celles de la dernière version stable.

Un écart fait échouer la publication alors que la version est en ligne : le message dit ce qui diffère, et pour qui. Le site
met quelques secondes à servir la nouvelle version partout : plusieurs lectures avant de conclure.
"""

import argparse, http.client, json, re, sys, time, urllib.request
from regles import PAGES, adresses, canal_de
from signer import EN_LIGNE, IDENTIFIANT_LECTEUR, PAGE_ESSAYER, SITE

LECTURES = 6
PAUSE = 10  # secondes entre deux lectures
# ce que Cloudflare change dans une page HTML : il ajoute ses scripts (protection contre les robots, mesure de
# fréquentation), et chiffre chaque adresse de courriel pour que les robots ne la lisent pas (un script la remet en clair)
SCRIPT = re.compile(rb"<script\b.*?</script>\n?", re.S)
SCRIPT_DE_CLOUDFLARE = re.compile(rb"/cdn-cgi/|https://static\.cloudflareinsights\.com/")
COURRIEL_AFFICHE = re.compile(rb'<(span|a)\b[^>]* data-cfemail="([0-9a-f]+)"[^>]*>.*?</\1>', re.S)
COURRIEL_LIE = re.compile(rb'"/cdn-cgi/l/email-protection#([0-9a-f]+)"')


def lire_en_ligne(chemin):
    """Les octets servis à une adresse du site, ou None si elle ne répond pas."""
    demande = urllib.request.Request(f"{EN_LIGNE}/{chemin}", headers={"User-Agent": IDENTIFIANT_LECTEUR})
    try:
        with urllib.request.urlopen(demande, timeout=60) as reponse:
            return reponse.read()
    except (OSError, http.client.HTTPException):  # adresse absente, site muet ou lecture coupée : à relire
        return None


def contenu_des_versions(fiche):
    """Ce qu'annonce versions.json : le texte signé, lu."""
    return json.loads(json.loads(fiche)["contenu"])["canaux"]


def fichiers_des_mises_a_jour(site):
    """Chemins, dans _site/, de ce que lisent et téléchargent les mises à jour (la page et l'application)."""
    canaux = contenu_des_versions((site / "versions.json").read_bytes())
    pages = {fichier["url"] for canal in canaux.values() for fichier in canal["fichiers"].values()}
    appli = {fichier.relative_to(site).as_posix() for fichier in (site / "appli").rglob("*") if fichier.is_file()}
    return sorted({"versions.json"} | pages | appli)


def pages_du_site(site):
    """Les pages HTML à relire, dans _site/ : présentation, version en ligne, et Glacis sur chaque canal."""
    noms = (*PAGES, PAGE_ESSAYER, "stable/Glacis.html", "essai/Glacis.html")
    return [nom for nom in noms if (site / nom).is_file()]


def courriel_en_clair(chiffre):
    """Une adresse de courriel chiffrée par Cloudflare : le premier octet est la clé, à combiner avec chacun des autres."""
    cle, *lettres = bytes.fromhex(chiffre.decode())
    return bytes(lettre ^ cle for lettre in lettres)


def telle_que_deposee(servie, deposee):
    """La page servie, sans ce que Cloudflare y ajoute. Un script qu'il aurait modifié, lui, reste un écart."""
    servie = COURRIEL_AFFICHE.sub(lambda trouve: courriel_en_clair(trouve[2]), servie)
    servie = COURRIEL_LIE.sub(lambda trouve: b'"mailto:' + courriel_en_clair(trouve[1]) + b'"', servie)
    return SCRIPT.sub(
        lambda script: b"" if SCRIPT_DE_CLOUDFLARE.search(script[0]) and script[0] not in deposee else script[0], servie
    )


def est_servi(site, chemin):
    """Vrai si le site sert ce fichier de _site/ : à l'octet près, ou telle que déposée pour une page HTML."""
    deposee = (site / chemin).read_bytes()
    if not chemin.endswith(".html"):
        return lire_en_ligne(chemin) == deposee
    servie = lire_en_ligne(adresses(chemin)[0].lstrip("/"))
    return servie is not None and telle_que_deposee(servie, deposee) == deposee


def relire(site, chemins):
    """Les chemins que le site ne sert toujours pas comme déposés après la dernière lecture."""
    for lecture in range(LECTURES):
        if lecture:
            time.sleep(PAUSE)
        chemins = [chemin for chemin in chemins if not est_servi(site, chemin)]
        if not chemins:
            break
    return chemins


def controler_la_version(site, version):
    """Arrête tout si la fiche du site n'annonce pas la version attendue sur son canal."""
    annoncee = contenu_des_versions((site / "versions.json").read_bytes()).get(canal_de(version), {}).get("version")
    if annoncee != version:
        sys.exit(f"::error::le site annonce {annoncee} sur le canal {canal_de(version)}, et non {version}")


def main():
    """Relit les mises à jour, puis les pages ; arrêt en erreur si un écart demeure."""
    lecteur = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    lecteur.add_argument("--attendue", help="la version qu'on vient de publier")
    arguments = lecteur.parse_args()
    fichiers, pages = fichiers_des_mises_a_jour(SITE), pages_du_site(SITE)
    ecarts = relire(SITE, fichiers + pages)
    if set(ecarts) & set(fichiers):
        sys.exit(
            f"::error::{EN_LIGNE} ne sert pas les fichiers publiés ({', '.join(ecarts)}) : les postes refuseraient la mise à "
            "jour. Voir docs/PUBLICATION.md § 5 (Cloudflare modifie-t-il ces fichiers ?)"
        )
    if arguments.attendue:
        controler_la_version(SITE, arguments.attendue)
    if ecarts:
        sys.exit(
            f"::error::la version est en ligne et se met à jour, mais des pages du site diffèrent de celles déposées "
            f"({', '.join(ecarts)}). Voir docs/PUBLICATION.md § 5 (Cloudflare y ajoute-t-il autre chose ?)"
        )
    print(f"{EN_LIGNE} : {len(fichiers)} fichiers et {len(pages)} pages relus, comme ils ont été déposés")


if __name__ == "__main__":
    main()
