"""Réécrit les chiffres et les cartes des applis des pages de présentation (_site/<page> pour chaque page de PAGES, dans
outils/regles.py), à chaque publication.

Règle : la page ne parle que de la version publiée, et ses chiffres suivent chaque publication.
Dès qu'une version stable existe (entrees/stable.json), on ne parle que d'elle et de son poids ; avant, de la version
d'essai.

Sources, pour le canal retenu :
  · version : entrees/<canal>.json ;
  · poids de l'installateur Windows : _site/appli/<sous-dossier>/*.exe, rangé par « Ranger les installateurs fabriqués »
    (lancer ce script APRÈS cette étape) ; affiché en Mo comme Windows le montre (1 Mo = 1 048 576 octets) ;
  · outils, rituels, applis : comptés dans la page publiée elle-même (entrees/<canal>.json, fichier « classe ») :
    les applis rangées dans Glacis sont lues dans APPLIS_INTEGREES ; les outils (OUTILS) et les rituels (RITUELS) sont
    comptés en ouvrant une copie de la page dans Chrome sans fenêtre (google-chrome des machines de GitHub, ou CHROME=…).
Une source illisible : la valeur déjà écrite dans index.html reste, avec un avertissement (l'action continue : la page
reste en ligne). La section « les applis » reste cachée tant qu'aucune appli n'est rangée dans la page.

Les liens de téléchargement (repères TELECHARGER pour Windows, TELECHARGER_LINUX pour le .deb, quand la version en a un)
et l'empreinte SHA-256 de l'installateur (repères EMPREINTE) sont écrits aussi dans la page : sans script (robots, assistants qui lisent la page), on voit le vrai lien, pas « Bientôt disponible ».

Repères dans les pages : <!--C:nom-->valeur<!--/C--> (nom : version, poids, outils, rituels), autant qu'il en faut dans
chaque page ; <!--APPLIS-->…<!--/APPLIS--> (avec <section id="applis" hidden>), <!--TELECHARGER-->…<!--/TELECHARGER-->,
<!--TELECHARGER_LINUX-->…<!--/TELECHARGER_LINUX--> et <!--EMPREINTE-->…<!--/EMPREINTE-->, une seule fois chacun sur l'ensemble du site, dans la page de son choix (aujourd'hui :
les applis dans index.html, les liens et l'empreinte dans telecharger.html).
Ils sont hors des scripts : les empreintes de la politique de contenu (_headers, outils/signer.py) ne changent pas, et ce
script le vérifie.

Usage : python outils/chiffres.py [--site _site] [--montrer]   (--montrer : affiche les valeurs sans rien écrire)
"""

import argparse, base64, hashlib, html, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from regles import DOSSIER_APPLI as SOUS
from regles import PAGES, PLATEFORMES_LINUX, version_courte

ICI = Path(__file__).resolve().parent.parent


def avertir(message):
    """Avertissement dans le journal de l'action (la valeur déjà écrite dans la page reste)."""
    print(f"::warning::chiffres : {message}")


def nombre(x, decimales=0):
    """Nombre écrit à la française : 3,8."""
    return f"{x:.{decimales}f}".replace(".", ",")


def typographie(texte):
    """Apostrophes courbes et espaces insécables, comme dans le reste des pages : « : » ne passe jamais seul à la ligne."""
    return re.sub(r" (?=[:;!?»])|(?<=«) ", "\u00a0", texte.replace("'", "’"))


def carte_appli(appli):
    """La carte d'une appli dans la section « les applis » : icône, nom, catégorie, description (textes échappés)."""
    icone = (
        appli["icone"]
        if str(appli.get("icone", "")).startswith("data:image/")
        else "data:image/svg+xml;base64," + base64.b64encode(str(appli.get("icone", "")).encode("utf-8")).decode()
    )
    couleur = appli.get("couleur") or "#2f4fa8"
    if not re.fullmatch(r"#[0-9a-fA-F]{3,8}", couleur):
        couleur = "#2f4fa8"
    e = lambda texte: html.escape(typographie(str(texte or "")), quote=True)
    return (
        f'\n        <li class="appli" style="--c:{couleur}"><img src="{icone}" alt="" width="76" height="76">'
        f'<h3>{e(appli["nom"])}</h3><span class="cat">{e(appli.get("categorie"))}</span><p>{e(appli.get("description"))}</p></li>'
    )


def valeurs(site):
    """Ce que la page doit dire : canal, version, poids, empreinte et lien de l'installateur, applis, outils, rituels."""
    canal = "stable" if (ICI / "entrees" / "stable.json").is_file() else "essai"
    entree = json.loads((ICI / "entrees" / f"{canal}.json").read_text(encoding="utf-8"))
    chiffres_du_canal = {"canal": canal, "version": version_courte(entree["version"])}
    exe = sorted((site / "appli" / SOUS[canal]).glob("*.exe")) if (site / "appli").is_dir() else []
    fiche = site / "appli" / SOUS[canal] / "latest.json"
    if exe:
        chiffres_du_canal["poids"] = nombre(exe[-1].stat().st_size / 1048576, 1)
        chiffres_du_canal["sha256"] = hashlib.sha256(exe[-1].read_bytes()).hexdigest()
        plateformes = json.loads(fiche.read_text(encoding="utf-8"))["platforms"] if fiche.is_file() else {}
        url = plateformes.get("windows-x86_64", {}).get("url", "")
        if url.rsplit("/", 1)[-1] == exe[-1].name:
            chiffres_du_canal["lien"] = url
            for plateforme_linux in PLATEFORMES_LINUX:  # absente d'une version sans .deb
                if plateforme_linux in plateformes:
                    chiffres_du_canal["lien_linux"] = plateformes[plateforme_linux]["url"]
        else:
            avertir(f"{fiche.name} n'annonce pas {exe[-1].name} : lien de téléchargement inchangé")
    else:
        avertir(f"aucun installateur dans {site.name}/appli/{SOUS[canal]} : poids et lien inchangés")
    page = ICI / entree["fichiers"]["classe"]["url"]
    lus = compter(page)
    chiffres_du_canal["applis"] = lus.pop("applis", None)
    if (
        chiffres_du_canal["applis"] is None
    ):  # Chrome absent ou page illisible : lecture du texte de la page (pages d'avant la restructuration du programme)
        chiffres_du_canal["applis"] = applis(page)
    chiffres_du_canal.update(lus)
    return chiffres_du_canal


def appli_lue(appli):
    """Ce que la carte d'une appli montre, tiré de son entrée dans APPLIS_INTEGREES (catégorie : dans sa fiche)."""
    try:
        cat = json.loads(appli.get("fiche") or "{}").get("categorie", "")
    except ValueError:
        cat = ""
    champs = ("id", "nom", "version", "description", "couleur")
    return {**{k: appli.get(k) for k in champs}, "categorie": cat, "icone": appli.get("icone", "")}


def applis(page):
    """Secours sans Chrome : le tableau APPLIS_INTEGREES écrit en JSON dans le texte de la page (pages construites
    avant la restructuration du programme ; les pages suivantes le rangent dans window.Glacis)."""
    source = page.read_text(encoding="utf-8")
    declaration = re.search(r"const APPLIS_INTEGREES = (?:/\*.*?\*/)?", source)
    if not declaration:
        return []
    try:
        liste, _ = json.JSONDecoder().raw_decode(source[declaration.end() :])
    except ValueError:
        avertir("APPLIS_INTEGREES illisible : applis inchangées")
        return []
    return [appli_lue(appli) for appli in liste]


# Lignes ajoutées à la fin d'une copie de la page : elles lisent ce que Glacis expose (window.Glacis, ou directement les
# noms pour une page d'avant la restructuration du programme) et l'écrivent dans la page, d'où Chrome le rend avec --dump-dom.
SONDE = (
    "<script>(() => {"
    "const lire = (nom) => (window.Glacis && nom in window.Glacis ? window.Glacis[nom]"
    " : eval('typeof ' + nom) !== 'undefined' ? eval(nom) : undefined);"
    "const outils = lire('OUTILS'), rituels = lire('RITUELS'), applis = lire('APPLIS_INTEGREES');"
    "const sortie = { outils: outils ? outils.length : 0, rituels: rituels ? rituels.length : 0 };"
    "if (Array.isArray(applis)) sortie.applis = applis;"
    'document.body.insertAdjacentHTML("beforeend", "<pre id=glacis-chiffres></pre>");'
    'document.getElementById("glacis-chiffres").textContent = JSON.stringify(sortie);'
    "})()</script>"
)


def trouver_chrome():
    """Le Chrome à lancer : CHROME=…, sinon google-chrome, chromium ou chromium-browser ; None s'il n'y en a aucun."""
    return (
        os.environ.get("CHROME")
        or shutil.which("google-chrome")
        or shutil.which("chromium")
        or shutil.which("chromium-browser")
    )


# La politique de contenu que la page porte en elle-même : elle n'admet que les scripts de Glacis, donc pas la sonde.
POLITIQUE_DE_LA_PAGE = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>')


def page_avec_sonde(texte):
    """La page avec la sonde ajoutée juste avant </body> (à la fin si la page n'en a pas), sans sa politique de contenu :
    cette copie provisoire n'est lue que par outils/chiffres.py, jamais publiée."""
    texte = POLITIQUE_DE_LA_PAGE.sub("", texte, count=1)
    i = texte.rfind("</body>")
    return texte[:i] + SONDE + texte[i:] if i >= 0 else texte + SONDE


def ouvrir_dans_chrome(chrome, texte):
    """Ouvre `texte` (une page HTML) dans Chrome sans fenêtre et rend le DOM obtenu ; None si Chrome échoue (avertissement)."""
    with tempfile.TemporaryDirectory() as dossier_temporaire:
        copie = Path(dossier_temporaire) / "page.html"
        copie.write_text(texte, encoding="utf-8")
        commande = [
            chrome,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--no-first-run",
            f"--user-data-dir={dossier_temporaire}/profil",
            "--virtual-time-budget=8000",
            "--dump-dom",
            copie.as_uri(),
        ]
        try:
            return subprocess.run(commande, capture_output=True, text=True, timeout=120).stdout
        except (OSError, subprocess.TimeoutExpired) as e:
            avertir(f"Chrome : {e} ; outils et rituels inchangés")
            return None


def lire_comptes(dom):
    """Les comptes écrits par la sonde dans le DOM rendu : {"outils": "17", "rituels": "6", "applis": [...]}, avec un
    avertissement pour ce qui manque ({} si la sonde n'a rien écrit)."""
    bloc = re.search(r'<pre id="glacis-chiffres">(.*?)</pre>', dom)
    if not bloc:
        avertir("comptes absents de la page ouverte dans Chrome : outils, rituels et applis lus autrement ou inchangés")
        return {}
    donnees = json.loads(html.unescape(bloc.group(1)))
    lus = {k: str(donnees[k]) for k in ("outils", "rituels") if isinstance(donnees.get(k), int) and donnees[k] > 0}
    if len(lus) < 2:
        avertir("outils ou rituels introuvables dans la page : valeurs inchangées")
    if isinstance(donnees.get("applis"), list):
        lus["applis"] = [appli_lue(appli) for appli in donnees["applis"]]
    return lus


def compter(page):
    """Outils, rituels et applis : lus par la page elle-même, ouverte dans Chrome sans fenêtre (une copie, avec la sonde
    ajoutée à la fin). Depuis la restructuration du programme, ces noms ne sont visibles que dans
    window.Glacis ; une page plus ancienne les montre directement."""
    chrome = trouver_chrome()
    if not chrome:
        avertir("Chrome introuvable : outils et rituels inchangés")
        return {}
    dom = ouvrir_dans_chrome(chrome, page_avec_sonde(page.read_text(encoding="utf-8")))
    return {} if dom is None else lire_comptes(dom)


def remplacer_comptes(page, chiffres):
    """Écrit les valeurs de `v` entre les repères <!--C:nom--> de la page `s` ; un repère sans valeur reste tel quel, un
    nom inconnu arrête tout."""
    inconnus = set()

    def remplacer(correspondance):
        """Écrit la valeur entre un repère <!--C:nom--> et <!--/C--> ; un repère sans valeur reste tel quel."""
        if correspondance.group(1) not in chiffres:
            inconnus.add(correspondance.group(1))
            return correspondance.group(0)
        return f"<!--C:{correspondance.group(1)}-->{html.escape(chiffres[correspondance.group(1)])}<!--/C-->"

    page = re.sub(r"<!--C:(\w+)-->(.*?)<!--/C-->", remplacer, page, flags=re.S)
    if inconnus - {"poids", "outils", "rituels"}:
        sys.exit(f"pages du site : repères inconnus {sorted(inconnus)}")
    return page


def remplacer_une_fois(pages, motif, remplacement, description):
    """Remplace `motif` par `remplacement` dans les pages {nom: texte} ; arrête tout si le motif ne se trouve pas
    exactement une fois sur l'ensemble du site (absent, ou en double dans une page ou dans deux)."""
    total = 0
    for nom, texte in pages.items():
        pages[nom], n = re.subn(motif, remplacement, texte, flags=re.S)
        total += n
    if total != 1:
        sys.exit(f"pages du site : {description} absents ou en double ({total} fois)")
    return pages


def remplacer_bloc(pages, nom, contenu):
    """Remplace le contenu entre <!--NOM--> et <!--/NOM-->, présents une seule fois sur l'ensemble du site."""
    return remplacer_une_fois(
        pages,
        f"<!--{nom}-->.*?<!--/{nom}-->",
        lambda correspondance: f"<!--{nom}-->{contenu}<!--/{nom}-->",
        f"repères <!--{nom}-->",
    )


def ecrire_telechargement(pages, chiffres):
    """Le lien de téléchargement et l'empreinte écrits dans la page (lisibles sans script), avec la pastille « bêta »."""
    pastille = '<span class="pastille essai">Version bêta</span>' if chiffres["canal"] == "essai" else ""
    lien = html.escape(chiffres["lien"], quote=True)
    version = html.escape(chiffres["version"])
    pages = remplacer_bloc(
        pages, "TELECHARGER", f'<a class="bouton" href="{lien}">Télécharger pour Windows</a>{pastille}'
    )
    if "lien_linux" in chiffres:  # sinon la page garde son texte, qui mène aux paquets des versions précédentes
        lien_linux = html.escape(chiffres["lien_linux"], quote=True)
        pages = remplacer_bloc(
            pages,
            "TELECHARGER_LINUX",
            f'<a class="bouton" href="{lien_linux}">Télécharger pour Linux</a>{pastille}',
        )
    empreinte = (
        f"Glacis {version} · {chiffres['poids']}&nbsp;Mo · empreinte SHA-256&nbsp;: <code>{chiffres['sha256']}</code>"
    )
    return remplacer_bloc(pages, "EMPREINTE", empreinte)


def ecrire_applis(pages, applis):
    """Les cartes des applis écrites entre les repères APPLIS, et la section « les applis » rendue visible."""
    pages = remplacer_une_fois(
        pages,
        r"<!--APPLIS-->.*?<!--/APPLIS-->",
        lambda correspondance: "<!--APPLIS-->" + "".join(map(carte_appli, applis)) + "\n      <!--/APPLIS-->",
        "repères <!--APPLIS-->",
    )
    return remplacer_une_fois(
        pages, r'<section id="applis" hidden>', '<section id="applis">', '<section id="applis" hidden>'
    )


def ecrire_valeurs(pages, chiffres):
    """Les pages {nom: texte} avec toutes les valeurs de `chiffres` écrites ; arrête tout si un script d'une page a
    changé (la politique de contenu en calcule les empreintes)."""
    scripts = {nom: re.findall(r"<script>(.*?)</script>", texte, re.S) for nom, texte in pages.items()}
    pages = {nom: remplacer_comptes(texte, chiffres) for nom, texte in pages.items()}
    if "lien" in chiffres:
        pages = ecrire_telechargement(pages, chiffres)
    if chiffres["applis"]:
        pages = ecrire_applis(pages, chiffres["applis"])
    for nom, texte in pages.items():
        if re.findall(r"<script>(.*?)</script>", texte, re.S) != scripts[nom]:
            sys.exit(f"chiffres : un script de {nom} a changé (politique de contenu)")
    return pages


def main():
    """Calcule les valeurs, puis les écrit entre les repères des pages de _site (rien avec --montrer)."""
    lecteur_d_arguments = argparse.ArgumentParser()
    lecteur_d_arguments.add_argument("--site", default="_site")
    lecteur_d_arguments.add_argument("--montrer", action="store_true")
    arguments = lecteur_d_arguments.parse_args()
    site = (ICI / arguments.site) if not Path(arguments.site).is_absolute() else Path(arguments.site)
    chiffres = valeurs(site)
    print(
        "chiffres :",
        ", ".join(f"{k} = {len(x) if k == 'applis' else x[:16] if k == 'sha256' else x}" for k, x in chiffres.items()),
    )
    if arguments.montrer:
        return
    pages = ecrire_valeurs({nom: (site / nom).read_text(encoding="utf-8") for nom in PAGES}, chiffres)
    for nom, texte in pages.items():
        (site / nom).write_text(texte, encoding="utf-8")
    print(f"{', '.join(PAGES)} : chiffres de la version {chiffres['version']} ({chiffres['canal']}) écrits")


if __name__ == "__main__":
    main()
