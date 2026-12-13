"""Contrat d'appli (décision du 27 novembre 2026).

Une appli livrée avec Glacis = un dossier de src/applis/integrees/<identifiant>/ avec sa fiche appli.json. Le cœur de
Glacis ne la connaît que par le repérage des dossiers (applis_integrees() de build/construire.py) : l'ajouter ou la
retirer ne demande de modifier AUCUNE ligne du reste de src/. Deux gardes, à chaque construction :

  1. la fiche et la page de chaque appli sont conformes (verifier_fiches) :
       - identifiant = nom du dossier, en minuscules, chiffres et tirets (« labo-signes ») ;
       - appli.json : nom, version (« 1.2.0 »), description, couleur (« #2f4fa8 »), icone (fichier présent), entree
         (fichier présent), donnees (liste de noms de fichiers sûrs, sans dossier), auteur, licence ; facultatif :
         permissions (micro, caméra, lecture du presse-papiers : rien par défaut) ;
       - la page parle à Glacis par le pont (« /_ma-classe/pont.js ») et déclare son en-tête selon le canevas commun
         (docs/APPLIS.md § 2.2 : « MaClasse.barre » par Canevas.monter) ;
       - une appli n'en importe jamais une autre (aucune adresse « appli:// » ou « appli.localhost/ » vers une autre) ;
  2. aucun module de src/ hors de applis/integrees/ ne cite l'identifiant d'une appli (verifier_citations). Une citation
     qui n'est pas un lien avec l'appli (par exemple un pictogramme générique) est justifiée par écrit dans
     build/contrat-applis-exceptions.txt (« module | extrait de la ligne | raison »).

Le scénario tests/contrat_applis.py rejoue l'ajout et le retrait d'un dossier d'appli sur une copie de src/.
"""

import json, re

IDENTIFIANT = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
COULEUR = re.compile(r"^#[0-9a-fA-F]{6}$")
VERSION = re.compile(r"^\d+(?:\.\d+){1,2}$")
FICHIER = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
CLES = ("nom", "version", "description", "couleur", "icone", "entree", "donnees", "auteur", "licence")
PERMISSIONS = ("microphone", "camera", "clipboard-read")  # ce qu'une appli peut demander en plus (applis-lancement.js)


def dossiers(racine):
    """Les dossiers d'applis : tout dossier de src/applis/integrees dont le nom ne commence ni par « _ » ni par « . »."""
    return sorted(
        dossier for dossier in racine.iterdir() if dossier.is_dir() and not dossier.name.startswith(("_", "."))
    )


def verifier_fiches(racine):
    """Les écarts au contrat : une phrase par écart (liste vide : tout est conforme)."""
    erreurs, dossiers_des_applis = [], dossiers(racine)
    ids = [dossier.name for dossier in dossiers_des_applis]
    for dossier in dossiers_des_applis:
        identifiant = dossier.name
        if not IDENTIFIANT.match(identifiant):
            erreurs.append(
                f"« {identifiant} » : l'identifiant (nom du dossier) s'écrit en minuscules, chiffres et tirets"
            )
        # la fiche appli.json doit exister et se lire ; sinon on passe à l'appli suivante
        fiche_f = dossier / "appli.json"
        if not fiche_f.is_file():
            erreurs.append(f"« {identifiant} » : appli.json manque")
            continue
        try:
            fiche = json.loads(fiche_f.read_text(encoding="utf-8"))
        except ValueError as e:
            erreurs.append(f"« {identifiant} » : appli.json illisible ({e})")
            continue
        # les clés obligatoires, puis la forme de la version, de la couleur et des fichiers cités
        for k in CLES:
            if k not in fiche or fiche[k] in ("", None):
                erreurs.append(f"« {identifiant} » : appli.json sans « {k} »")
        if "version" in fiche and not VERSION.match(str(fiche["version"])):
            erreurs.append(f"« {identifiant} » : version « {fiche['version']} » (attendu : 1.2.0)")
        if "couleur" in fiche and not COULEUR.match(str(fiche["couleur"])):
            erreurs.append(f"« {identifiant} » : couleur « {fiche['couleur']} » (attendu : #2f4fa8)")
        for k in ("icone", "entree"):
            if fiche.get(k) and not (dossier / str(fiche[k])).is_file():
                erreurs.append(f"« {identifiant} » : le fichier « {fiche[k]} » (« {k} ») n'existe pas")
        # « donnees » : les fichiers que l'appli garde, des noms sûrs, sans dossier ni doublon
        donnees = fiche.get("donnees")
        if "donnees" in fiche and (
            not isinstance(donnees, list)
            or not donnees
            or not all(isinstance(x, str) and FICHIER.match(x) for x in donnees)
            or len(set(donnees)) != len(donnees)
        ):
            erreurs.append(
                f"« {identifiant} » : « donnees » : une liste de noms de fichiers sûrs, sans dossier ni doublon"
            )
        permissions = fiche.get("permissions", [])
        if not isinstance(permissions, list) or any(permission not in PERMISSIONS for permission in permissions):
            erreurs.append(f"« {identifiant} » : « permissions » : une liste prise dans {', '.join(PERMISSIONS)}")
        # la page d'entrée : elle charge le pont, déclare son en-tête et n'ouvre aucune autre appli
        entree = dossier / str(fiche.get("entree") or "index.html")
        if not entree.is_file():
            continue
        page = entree.read_text(encoding="utf-8")
        if "/_ma-classe/pont.js" not in page:
            erreurs.append(f'« {identifiant} » : la page ne charge pas le pont (<script src="/_ma-classe/pont.js">)')
        if "MaClasse.barre" not in page:
            erreurs.append(
                f"« {identifiant} » : la page ne déclare pas son en-tête (canevas commun : MaClasse.barre, docs/APPLIS.md § 2.2)"
            )
        for autre in ids:
            if autre != identifiant and re.search(rf"(?:appli://|appli\.localhost/){re.escape(autre)}(?![\w-])", page):
                erreurs.append(
                    f"« {identifiant} » : la page ouvre l'appli « {autre} » (une appli n'en importe jamais une autre)"
                )
    return erreurs


def lire_exceptions(fichier):
    """build/contrat-applis-exceptions.txt : « module | extrait de la ligne | raison » (« # » : commentaire)."""
    out = []
    if fichier and fichier.exists():
        for ligne in fichier.read_text(encoding="utf-8").splitlines():
            if ligne.strip() and not ligne.lstrip().startswith("#"):
                module, extrait, *_ = [x.strip() for x in ligne.split("|")]
                out.append((module, extrait))
    return out


def verifier_citations(textes, racine, exceptions=()):
    """Les citations de l'identifiant d'une appli dans un module de src/ hors de son dossier : une phrase par citation."""
    ids = [dossier.name for dossier in dossiers(racine)]
    if not ids:
        return []
    motif = re.compile(r"(?<![\w-])(" + "|".join(re.escape(i) for i in ids) + r")(?![\w-])")
    erreurs = []
    for module, texte in textes.items():
        for numero_ligne, ligne in enumerate(texte.splitlines(), 1):
            citation = motif.search(ligne)
            if citation and not any(module == mod and ext in ligne for mod, ext in exceptions):
                erreurs.append(
                    f"{module}:{numero_ligne} cite l'appli « {citation.group(1)} » : le cœur ne connaît les applis que par le repérage de leurs dossiers"
                    " (sinon, justifier la ligne dans build/contrat-applis-exceptions.txt)"
                )
    return erreurs


def verifier(racine, textes, fichier_exceptions=None):
    """Tous les écarts au contrat d'appli : les fiches et pages, puis les citations hors des dossiers d'applis."""
    return verifier_fiches(racine) + verifier_citations(textes, racine, lire_exceptions(fichier_exceptions))
