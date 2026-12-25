"""Règles partagées par les scripts de outils/ : une seule écriture de chaque règle, que plusieurs scripts appliquent.

- l'ordre des versions (le même que Glacis : MiseAJour.comparer, build/numeros.py) ;
- l'écriture d'un numéro : à trois nombres pour Tauri, courte pour la page (« 6.0 · bêta 30 ») ;
- le canal d'une version et le dossier de l'application de chaque canal dans `appli/` ;
- les paquets de l'application (installateur Windows et `.deb` de Linux) : plateformes de `latest.json` et noms ;
- le nom sous lequel le site donne la page de Glacis à télécharger (`PAGE_A_TELECHARGER`) ;
- les pages de présentation du site (liste `PAGES`) et les adresses sous lesquelles Cloudflare Pages les sert ;
- la lecture d'un fichier `_headers` de Cloudflare Pages et les en-têtes qu'il joint à une adresse.

Ce module n'emploie que la bibliothèque standard de Python : les tests (outils/tests/) le lisent sans rien installer.
Les scripts de outils/ le trouvent parce que Python cherche d'abord dans le dossier du script lancé.
"""

import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent

# Pages de présentation, écrites à la main : la seule liste à compléter pour ajouter une page au site. Chacune est
# copiée dans _site par outils/signer.py et reçoit la politique de contenu du bloc __PAGE__ de _headers
# (docs/PUBLICATION.md § 5).
PAGES = ("index.html", "prise-en-main.html", "le-projet.html", "sous-le-capot.html", "telecharger.html", "fiche-direction.html")

# Dossier de l'application de chaque canal, dans appli/ du dépôt et dans _site/appli/ : le canal stable est à la
# racine (appli/latest.json), l'essai dans un sous-dossier (appli/essai/latest.json).
DOSSIER_APPLI = {"stable": "", "essai": "essai"}

# La page de Glacis à télécharger (mise à jour depuis Glacis, lien de telecharger.html), rangée à côté de Glacis.html, qui
# s'ouvre en ligne : mêmes octets, sous un nom de texte. Cloudflare peut ajouter ses scripts (protection contre les robots,
# mesure de fréquentation) à toute page HTML qu'il sert ; l'empreinte ne serait plus celle de versions.json, et Glacis
# refuserait la mise à jour. Il ne touche pas à un fichier texte, et le compresse toujours. _headers rend son vrai nom au
# fichier enregistré.
PAGE_A_TELECHARGER = "Glacis.txt"

# Les paquets de l'application : pour chaque plateforme de latest.json (celles que lit src/coeur/appli-bureau.js), le
# milieu et l'extension du nom du fichier publié. Tauri les fabrique sous « Glacis_<version>_<milieu>.<extension> » ;
# le paquet d'une pré-version prend « -essai » avant l'extension. Le format d'un paquet se lit dans ce nom (tauri/
# src-tauri/src/chemins.rs, format_signe) : ne pas le changer sans changer l'application.
PAQUETS = {
    "windows-x86_64": ("x64-setup", "exe"),
    "linux-x86_64-deb": ("amd64", "deb"),
}
PLATEFORMES_LINUX = ("linux-x86_64-deb",)
# Cloudflare Pages refuse tout fichier de plus de 25 Mio (sinon « Pages only supports files up to 25 MiB » arrête la mise en
# ligne) : un paquet plus gros ne se dépose pas sur le site, il reste dans la Release GitHub (c'était le cas de l'AppImage,
# ≈ 80 Mio, qui n'est plus publiée). L'application ne peut télécharger que depuis glacis-classe.fr (politique de contenu de
# la coquille) : la plateforme d'un tel paquet est retirée de latest.json publié sur le site (docs/PUBLICATION.md).
LIMITE_FICHIER_SITE = 25 * 1024 * 1024
EXTENSIONS_PAQUETS = tuple(f"*.{extension}" for _, extension in PAQUETS.values())


def canal_de(version):
    """Le canal d'une version : « essai » pour une pré-version (6.1.0-beta.1, 6.1.0-rc.1), « stable » sinon."""
    return "essai" if "-" in str(version) else "stable"


def version_linux(version):
    """Le numéro comme l'écrit Linux : « ~ » devant bêta ou rc, car 6.1.0-beta.3 y passerait pour plus récent que 6.1.0."""
    return version.replace("-", "~", 1)


def nom_paquet(plateforme, version):
    """Nom publié du paquet d'une plateforme : Glacis_6.0.1_x64-setup.exe, Glacis_6.1.0-beta.1_amd64-essai.deb."""
    milieu, extension = PAQUETS[plateforme]
    return f"Glacis_{version}_{milieu}" + ("-essai" if canal_de(version) == "essai" else "") + f".{extension}"


def ordre_version(version):
    """Clé de tri d'un numéro de version : nombre par nombre, puis une version publiée après ses essais.

    6.0.0 > 6.0.0-rc.10 > 6.0.0-rc.2 > 5.2.51 ; « 5.1 » vaut « 5.1.0 ».
    """
    base, _, suffixe = str(version).partition("-")
    nombres = [int(x) for x in base.split(".")]
    nombres += [0] * (3 - len(nombres))
    parties = []
    if suffixe:
        for x in suffixe.split("."):
            parties.append((0, int(x), "") if x.isdigit() else (1, 0, x))
    publiee = 0 if suffixe else 1
    return nombres, publiee, parties


def trois_nombres(version):
    """Le numéro écrit avec trois nombres, comme Tauri le veut ; le suffixe d'essai est gardé.

    5.1 -> 5.1.0 ; 6.0-rc.1 -> 6.0.0-rc.1.
    """
    base, separateur, suffixe = version.partition("-")
    nombres = base.split(".")
    return ".".join(nombres + ["0"] * (3 - len(nombres))) + separateur + suffixe


def version_courte(version):
    """Le numéro tel que la page et Glacis l'affichent.

    6.0.0 -> 6.0 ; 6.0.0-beta.N -> 6.0 · bêta N ; 6.0.0-rc.1 -> 6.0 · version candidate 1.
    """
    texte = re.sub(r"^(\d+\.\d+)\.0(?=$|-)", r"\1", str(version))
    texte = re.sub(r"-beta\.(\d+)$", r" · bêta \1", texte)
    return re.sub(r"-rc\.(\d+)$", r" · version candidate \1", texte)


def adresses(nom):
    """Adresses sous lesquelles Cloudflare Pages sert une page : / et /index.html pour l'accueil, /dossier/ et
    /dossier/index.html pour la page d'accueil d'un dossier (essayer/index.html), /nom et /nom.html sinon."""
    if nom == "index.html":
        return ["/", "/index.html"]
    if nom.endswith("/index.html"):
        return ["/" + nom[: -len("index.html")], "/" + nom]
    return ["/" + nom[: -len(".html")], "/" + nom]


def lire_entetes(texte):
    """Règles d'un fichier `_headers` de Cloudflare Pages : liste de (motif d'adresse, [(nom, valeur)]).

    Une ligne qui commence au bord est un motif d'adresse ; les lignes indentées qui suivent sont ses en-têtes ; les
    lignes vides et les commentaires (#) sont ignorés.
    """
    regles = []
    for ligne in texte.splitlines():
        if not ligne.strip() or ligne.lstrip().startswith("#"):
            continue
        if not ligne[0].isspace():
            regles.append((ligne.strip(), []))
        elif regles:
            nom, _, valeur = ligne.strip().partition(":")
            regles[-1][1].append((nom.strip(), valeur.strip()))
    return regles


def entetes_pour(regles, adresse):
    """En-têtes que Cloudflare Pages joint à une adresse : `/*` vaut pour toutes, les autres motifs pour la leur."""
    trouves = []
    for motif, liste in regles:
        expression = "^" + re.escape(motif).replace(r"\*", ".*") + "$"
        if re.match(expression, adresse):
            trouves += liste
    return trouves
