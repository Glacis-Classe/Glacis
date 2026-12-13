"""Contrôle des prénoms : cherche les prénoms de la vraie classe dans le dépôt et dans tout son historique.

Les prénoms viennent de config/classe.local.json (le fichier que lit build/construire.py, jamais envoyé sur GitHub).
Le contrôle lit :
  - les fichiers suivis par Git, tels qu'ils sont dans le dossier ;
  - chaque version de chaque fichier de toutes les branches et étiquettes (historique) ;
  - les messages de tous les commits.
Il n'affiche JAMAIS un prénom : seulement combien de prénoms différents sont trouvés, et dans combien de fichiers,
de versions ou de messages. Avec --chemins, il dit aussi quels fichiers du dossier en contiennent (sans le prénom).

    python3 build/verifier-prenoms.py            # résumé chiffré
    python3 build/verifier-prenoms.py --chemins  # et les fichiers du dossier concernés

Code de sortie : 0 si aucun prénom n'est trouvé, 1 si au moins un l'est, 2 si le fichier des prénoms manque.
Un prénom de la classe qui est aussi un prénom fictif de la démonstration (Alice, Bruno…) se trouve forcément dans le
dépôt : il est compté à part et ne fait pas échouer le contrôle."""

import json, re, subprocess, sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
FICHIERS_DE_PRENOMS = ("config/classe.local.json", "config/classe.json")
DEMONSTRATION = RACINE / "src" / "accompagnement" / "demonstration.js"
TAILLE_MAXIMALE = 30 * 1024 * 1024  # au-delà, un fichier de l'historique n'est pas lu (installateurs, vidéos)


def git(*arguments, entree=None):
    """Lance « git … » à la racine du dépôt et rend sa sortie en octets."""
    return subprocess.run(["git", "-C", str(RACINE), *arguments], input=entree, capture_output=True, check=True).stdout


def mots_du_prenom(texte):
    """Les mots d'une entrée de la liste (« Léa M. » → « Léa ») : les initiales et les mots de moins de 3 lettres ne
    servent pas, car on les trouverait partout."""
    return [mot for mot in re.findall(r"[^\W\d_][^\W\d_'’-]*(?:[-'’][^\W\d_]+)*", texte) if len(mot) >= 3]


def entrees(valeur):
    """Les textes d'une liste de la classe : une chaîne, ou un objet dont on lit prenom, nom et label."""
    if isinstance(valeur, str):
        yield valeur
    elif isinstance(valeur, dict):
        for cle in ("prenom", "nom", "label"):
            if isinstance(valeur.get(cle), str):
                yield valeur[cle]
    elif isinstance(valeur, list):
        for element in valeur:
            yield from entrees(element)


def lire_prenoms():
    """Les prénoms de la classe (sans doublon), lus dans les fichiers de prénoms présents ; None s'il n'y en a aucun."""
    presents = [RACINE / chemin for chemin in FICHIERS_DE_PRENOMS if (RACINE / chemin).exists()]
    if not presents:
        return None
    prenoms = set()
    for fichier in presents:
        donnees = json.loads(fichier.read_text(encoding="utf-8"))
        for cle in ("eleves", "horsTirage", "horsMetiers"):
            for texte in entrees(donnees.get(cle, [])):
                prenoms.update(mot.casefold() for mot in mots_du_prenom(texte))
    return prenoms


def prenoms_fictifs():
    """Les prénoms de la classe de démonstration (ELEVES de demonstration.js), en minuscules."""
    texte = DEMONSTRATION.read_text(encoding="utf-8") if DEMONSTRATION.exists() else ""
    liste = re.search(r"ELEVES:\s*\[([^\]]*)\]", texte)
    return {prenom.casefold() for prenom in re.findall(r'"([^"]+)"', liste.group(1))} if liste else set()


def motif(prenoms):
    """Une seule expression qui trouve chacun des prénoms comme mot entier, sans tenir compte des majuscules."""
    tries = sorted(prenoms, key=len, reverse=True)
    return re.compile(r"(?<![\w])(" + "|".join(re.escape(prenom) for prenom in tries) + r")(?![\w])", re.IGNORECASE)


def trouves(expression, octets):
    """Les prénoms (en minuscules) présents dans un contenu ; rien pour un fichier binaire."""
    if b"\0" in octets[:8192]:
        return set()
    texte = octets.decode("utf-8", errors="replace")
    return {resultat.casefold() for resultat in expression.findall(texte)}


def fichiers_du_dossier(expression):
    """Pour chaque fichier suivi par Git, tel qu'il est dans le dossier : les prénoms qu'il contient."""
    resultat = {}
    for chemin in git("ls-files", "-z").decode("utf-8").split("\0"):
        fichier = RACINE / chemin
        if chemin and fichier.is_file() and fichier.stat().st_size <= TAILLE_MAXIMALE:
            prenoms = trouves(expression, fichier.read_bytes())
            if prenoms:
                resultat[chemin] = prenoms
    return resultat


def versions_de_l_historique():
    """Les identifiants de toutes les versions de fichiers (blobs) de toutes les branches et étiquettes."""
    objets = git("rev-list", "--all", "--objects").decode("utf-8").splitlines()
    identifiants = "\n".join(ligne.split(" ", 1)[0] for ligne in objets) + "\n"
    descriptions = git(
        "cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)", entree=identifiants.encode()
    )
    for ligne in descriptions.decode().splitlines():
        identifiant, genre, taille = ligne.split()
        if genre == "blob" and int(taille) <= TAILLE_MAXIMALE:
            yield identifiant


def historique(expression):
    """Les prénoms trouvés dans l'historique : (prénoms, nombre de versions de fichiers, nombre de messages)."""
    prenoms, versions, messages = set(), 0, 0
    identifiants = list(dict.fromkeys(versions_de_l_historique()))
    contenus = git("cat-file", "--batch", entree=("\n".join(identifiants) + "\n").encode())
    position = 0
    # sortie de « cat-file --batch » : une ligne « id blob taille », puis le contenu, puis un retour à la ligne
    for _ in identifiants:
        fin_entete = contenus.index(b"\n", position)
        taille = int(contenus[position:fin_entete].split()[2])
        contenu = contenus[fin_entete + 1 : fin_entete + 1 + taille]
        position = fin_entete + 1 + taille + 1
        dans_ce_fichier = trouves(expression, contenu)
        if dans_ce_fichier:
            prenoms |= dans_ce_fichier
            versions += 1
    for message in git("log", "--all", "--format=%B%x00").split(b"\0"):
        dans_ce_message = trouves(expression, message)
        if dans_ce_message:
            prenoms |= dans_ce_message
            messages += 1
    return prenoms, versions, messages


def main():
    """Lit les prénoms, cherche dans le dossier puis dans l'historique, et affiche le résumé chiffré."""
    prenoms = lire_prenoms()
    if prenoms is None:
        print("Aucun fichier de prénoms (config/classe.local.json) : rien à comparer.")
        return 2
    if not prenoms:
        print("Le fichier des prénoms ne contient aucun prénom : rien à comparer.")
        return 0
    fictifs = prenoms & prenoms_fictifs()
    expression = motif(prenoms - fictifs) if prenoms - fictifs else None
    print(
        f"{len(prenoms)} prénom(s) dans le fichier de la classe ; {len(fictifs)} aussi prénom(s) fictif(s) de la démonstration, laissé(s) de côté."
    )
    if expression is None:
        return 0
    dossier = fichiers_du_dossier(expression)
    dans_le_dossier = set().union(*dossier.values()) if dossier else set()
    print(f"Dossier : {len(dans_le_dossier)} prénom(s) trouvé(s), dans {len(dossier)} fichier(s) suivi(s).")
    if "--chemins" in sys.argv:
        for chemin, trouves_ici in sorted(dossier.items()):
            print(f"  {chemin} : {len(trouves_ici)} prénom(s)")
    dans_l_historique, versions, messages = historique(expression)
    print(
        f"Historique : {len(dans_l_historique)} prénom(s) trouvé(s), dans {versions} version(s) de fichier(s) "
        f"et {messages} message(s) de commit."
    )
    total = dans_le_dossier | dans_l_historique
    print(
        "Aucun prénom de la classe dans le dépôt ni dans son historique."
        if not total
        else f"À VOIR : {len(total)} prénom(s) de la classe trouvé(s)."
    )
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
