"""Traduit le texte d'un chapitre du mode d'emploi (docs/manuel/chapitres/*.md) en HTML.

Le Markdown compris est volontairement simple : c'est celui que décrit docs/manuel/LISEZ-MOI.md. Employé par
build/manuel.py, qui fabrique le PDF, et par build/verifier-manuel.py, qui refuse à chaque commit un chapitre dont une
marque resterait visible. Bibliothèque standard seulement.
"""

import html, re


def en_ligne(texte):
    """Mise en forme dans une ligne : **gras**, *italique*, `touche ou nom`, liens [texte](adresse)."""
    texte = html.escape(texte, quote=False)
    texte = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", texte)
    texte = re.sub(r"(?<![\w*])\*(?!\s)(.+?)\*(?!\w)", r"<em>\1</em>", texte)
    texte = re.sub(r"`(.+?)`", r"<kbd>\1</kbd>", texte)
    return re.sub(r"\[(.+?)\]\((.+?)\)", r'<a href="\2">\1</a>', texte)


def fermer_liste(sortie, liste):
    """Ferme la liste en cours (« ul » ou « ol ») s'il y en a une ; rend None (plus de liste ouverte)."""
    if liste:
        sortie.append(f"</{liste}>")
    return None


def cellules(ligne):
    """Les cases d'une ligne de tableau « | un | deux | »."""
    return [case.strip() for case in ligne.strip().strip("|").split("|")]


def tableau_html(lignes):
    """Un tableau : la ligne des titres, une ligne de tirets, puis une ligne par rangée, toutes de même longueur."""
    rangees = [cellules(ligne) for ligne in lignes]
    if len(rangees) < 3 or not all(re.fullmatch(r":?-{3,}:?", case) for case in rangees[1]):
        raise ValueError(f"tableau sans ligne de tirets sous ses titres : {lignes[0]}")
    for ligne, rangee in zip(lignes, rangees):
        if len(rangee) != len(rangees[0]):
            raise ValueError(f"tableau : {len(rangees[0])} cases attendues dans la ligne {ligne}")

    def rangee_html(cases, balise):
        return "<tr>" + "".join(f"<{balise}>{en_ligne(case)}</{balise}>" for case in cases) + "</tr>"

    corps = "".join(rangee_html(cases, "td") for cases in rangees[2:])
    return f"<table><thead>{rangee_html(rangees[0], 'th')}</thead><tbody>{corps}</tbody></table>"


def bloc_html(ligne, liste, sortie, figure):
    """Traduit une ligne de chapitre et l'ajoute à « sortie » ; rend le type de liste resté ouvert (ou None)."""
    image = re.match(r"!\[(.*)\]\(images/([\w-]+)\.png\)\s*$", ligne)
    puce, numero = re.match(r"[-*] (.*)", ligne), re.match(r"\d+\. (.*)", ligne)
    if puce or numero:
        voulue = "ul" if puce else "ol"
        if liste != voulue:
            fermer_liste(sortie, liste)
            sortie.append(f"<{voulue}>")
        sortie.append(f"<li>{en_ligne((puce or numero).group(1))}</li>")
        return voulue
    liste = fermer_liste(sortie, liste)
    titre = re.match(r"(#{1,3}) (.*)", ligne)
    if titre:
        niveau = len(titre.group(1))
        sortie.append(f"<h{niveau}>{en_ligne(titre.group(2))}</h{niveau}>")
    elif image:
        sortie.append(figure(image.group(1), image.group(2)))
    elif ligne.startswith("|"):
        sortie.append(tableau_html(ligne.splitlines()))
    elif ligne.startswith("> "):
        sortie.append(f'<p class="astuce">{en_ligne(ligne[2:])}</p>')
    elif ligne.strip():
        sortie.append(f"<p>{en_ligne(ligne)}</p>")
    return liste


def lignes_reunies(corps):
    """Réunit les lignes coupées pour la lecture du source : une ligne qui ne commence ni un titre, ni une puce, ni une
    image, ni un encadré (« > ») prolonge la précédente ; une ligne vide sépare les paragraphes. Les lignes d'un tableau
    (« | ») forment un seul bloc, chacune sur sa ligne."""
    reunies = []
    for ligne in corps.splitlines():
        if ligne.startswith("|") and reunies and reunies[-1].startswith("|"):
            reunies[-1] += "\n" + ligne
            continue
        debut = re.match(r"(#{1,3} |[-*] |\d+\. |!\[|> )", ligne)
        suite = ligne[2:] if ligne.startswith("> ") else ligne
        if ligne.strip() and reunies and reunies[-1].strip() and not (debut and not ligne.startswith("> ")):
            if not reunies[-1].startswith(("#", "![")):
                reunies[-1] += " " + suite.strip()
                continue
        reunies.append(ligne)
    return reunies


def chapitre_html(texte, figure):
    """Un chapitre en HTML, sans son en-tête (lignes entre les deux « --- » du début : titre, couvre). « figure » rend le
    HTML d'une capture, d'après sa légende et le nom de sa scène."""
    corps = re.sub(r"\A---\n.*?\n---\n", "", texte, flags=re.DOTALL)
    sortie, liste = [], None
    for ligne in lignes_reunies(corps):
        liste = bloc_html(ligne, liste, sortie, figure)
    fermer_liste(sortie, liste)
    return "\n".join(sortie)


def marques_restantes(page):
    """Les marques de Markdown restées dans une page déjà traduite : le lecteur les verrait telles quelles."""
    texte = re.sub(r"<[^>]+>", "", page)
    return [ligne.strip() for ligne in texte.splitlines() if re.search(r"\*\*|`|\]\(|\||^\s*#{1,6} ", ligne)]
