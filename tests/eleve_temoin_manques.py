"""La liste des manques connus de l'élève témoin (tests/eleve-temoin-manques.json) : la lire, et refuser qu'elle grossisse.

Employé par tests/eleve_temoin.py et, à chaque vérification rapide, par tests/logique.py."""

import json, pathlib, subprocess

from lieux_des_prenoms import FABRIQUE, HISTORIQUE, REGLAGE, TEXTE, nature, nature_actuelle, tous_les_lieux

RACINE = pathlib.Path(__file__).resolve().parent.parent
MANQUES = RACINE / "tests" / "eleve-temoin-manques.json"
LIEUX_LIBRES = {lieu for lieu in tous_les_lieux() if nature(lieu) == TEXTE}


def par_fichier(lieux):
    """Des lieux « fichier › chemin » → {fichier: [chemins]}, tels que la liste des manques les range."""
    ranges = {}
    for lieu in sorted(lieux):
        fichier, _, chemin = lieu.partition(" › ")
        ranges.setdefault(fichier, []).append(chemin)
    return ranges


def en_lieux(ranges):
    """L'inverse de par_fichier."""
    return {f"{fichier} › {chemin}" if chemin else fichier for fichier in ranges for chemin in ranges[fichier]}


def manques_ajoutes(texte, texte_d_avant, lieux_d_avant):
    """Ce qu'une version de la liste a de plus que celle d'avant : rien, si elle ne fait que baisser. Seul un texte libre
    qui n'existait pas encore peut s'y ajouter : Glacis ne réécrit pas ce que l'enseignant a tapé."""
    avant = json.loads(texte_d_avant)["manques"]
    texte_libre_neuf = lambda lieu: lieu in LIEUX_LIBRES and lieu not in lieux_d_avant
    return [
        f"{situation} : {lieu}"
        for situation, ranges in json.loads(texte)["manques"].items()
        for lieu in sorted(en_lieux(ranges) - en_lieux(avant.get(situation, {})))
        if not texte_libre_neuf(lieu)
    ]


# ce qu'on attend d'un lieu, du moins strict au plus strict
EXIGENCE = {TEXTE: 0, FABRIQUE: 0, HISTORIQUE: 1, REGLAGE: 2}


def natures_relachees(natures, natures_d_avant):
    """Les lieux déclarés avant dont on attend moins aujourd'hui : déclarer « historique » un réglage viderait la liste des
    manques sans rien réparer. natures : None pour un lieu qui n'est plus déclaré."""
    return [
        f"{lieu} : {avant} devenu {natures[lieu]}"
        for lieu, avant in sorted(natures_d_avant.items())
        if natures.get(lieu) and EXIGENCE[natures[lieu]] < EXIGENCE[avant]
    ]


def comparer_a_l_histoire():
    """(ce qui s'ajoute, versions comparées) : la liste et les natures d'aujourd'hui, face à la version commune avec essai,
    à celle commune avec main et au dernier commit (celui d'avant, si rien n'a bougé depuis). Une version qui n'a pas la
    liste ne compte pas."""
    git = lambda *arguments: (
        subprocess.run(["git", *arguments], cwd=RACINE, capture_output=True, text=True, encoding="utf-8").stdout
    )
    ajouts, comparees = set(), []
    retouchees = git("status", "--porcelain", "--", f"tests/{MANQUES.name}", "tests/lieux_des_prenoms.py")
    for nom in ("origin/essai", "origin/main", "HEAD" if retouchees else "HEAD^"):
        depart = git("merge-base", nom, "HEAD").strip()
        avant = git("show", f"{depart}:tests/{MANQUES.name}") if depart else ""
        if not avant:
            continue
        lieux = {}
        exec(git("show", f"{depart}:tests/lieux_des_prenoms.py"), lieux)  # notre propre fichier, à ce commit
        natures_d_avant = {lieu: lieux["nature"](lieu) for lieu in lieux["tous_les_lieux"]()}
        ajouts.update(manques_ajoutes(MANQUES.read_text(encoding="utf-8"), avant, natures_d_avant))
        ajouts.update(natures_relachees({lieu: nature_actuelle(lieu) for lieu in natures_d_avant}, natures_d_avant))
        comparees.append(nom)
    return sorted(ajouts), comparees
