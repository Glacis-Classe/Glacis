#!/usr/bin/env python3
"""Construit « Glacis.html » (un seul fichier, hors ligne) à partir des modules de src/.

Les feuilles de style sont mises bout à bout dans l'ordre de build/modules.txt ; le programme est fabriqué par esbuild
en suivant les import (build/fabriquer.mjs) : il faut Node et « npm ci » une fois.

    python build/construire.py              -> dist/Glacis.html
    python build/construire.py --remplacant -> dist/remplacant/Glacis - Remplaçant.html (la même page, construite sans
                                               données de classe ; ce nom la fait démarrer en édition remplaçant)
    python build/construire.py --en-ligne   -> dist/en-ligne/index.html et ses aperçus (version en ligne de démonstration,
                                               construite sans données de classe ; voir docs/CONSTRUCTION_ET_EDITIONS.md)
    python build/construire.py --abaisser-valeurs          -> met à jour build/cliquets-autorises.txt (cliquets)
    python build/construire.py --lisible    -> la page avec un programme non réduit (chercher un défaut à l'œil ;
                                               jamais pour une publication)

Garde-fou : la construction échoue si un module a plus d'observateurs, d'émojis dans une commande, de pictogrammes
dessinés à part, d'avertissements sans journal ou de boutons refaits que build/cliquets-autorises.txt ne le permet
(voir build/cliquets.py). Les couleurs et les rayons en dur, les « !important » et les z-index en nombre des feuilles
sont comptés par Stylelint (npm run verifier:code, build/plafonds-css.mjs) ; un module qui redéfinit une fonction d'un
autre est refusé par build/dependances.mjs et par eslint.config.js.

Les prénoms des élèves ne sont jamais dans le dépôt : ils viennent de config/classe.local.json
(fichier ignoré par Git). Sans ce fichier, config/classe.exemple.json (vide) est utilisé.
"""

import base64, gzip, importlib, json, os, re, shutil, string, sys
from collections import OrderedDict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import reperes
import cliquets
import contrat_applis
import applis_atelier
import politique_page
from numeros import VERSION_JS

RACINE = Path(__file__).resolve().parent.parent
SRC, VENDOR, DIST = RACINE / "src", RACINE / "vendor", RACINE / "dist"
TUTORIEL_VIVANT = RACINE / "classe-de-demonstration" / "tutoriel-vivant.json"


def lire(chemin):
    return Path(chemin).read_text(encoding="utf-8")


def modules():
    lignes = [ligne.strip() for ligne in lire(RACINE / "build" / "modules.txt").splitlines()]
    return [ligne for ligne in lignes if ligne and not ligne.startswith("#")]


def config(remplacant):
    local = RACINE / "config" / "classe.local.json"
    fichier = local if local.exists() and not remplacant else RACINE / "config" / "classe.exemple.json"
    return json.loads(lire(fichier))


CLIQUETS = RACINE / "build" / "cliquets-autorises.txt"
CONTRAT_EXCEPTIONS = RACINE / "build" / "contrat-applis-exceptions.txt"


def textes_js():
    """Le texte de chaque module JavaScript, dans l'ordre de la liste : ce que lisent les gardes (cliquets, repères,
    contrat d'appli). Le programme de la page, lui, est fabriqué par esbuild (fabriquer_programme)."""
    return OrderedDict((module, lire(SRC / module)) for module in modules() if module.endswith(".js"))


def textes_css():
    return OrderedDict((module, lire(SRC / module)) for module in modules() if module.endswith(".css"))


def worker_pdf():
    """Le fil de lecture de pdf.js 4 est livré en module ; un fil « module » créé depuis un blob échoue dans une page
    ouverte depuis le disque (file://, Chromium). Il ne contient ni import ni import.meta : sans son « export » final,
    c'est un script classique (mode strict gardé), que Pdf.init lance comme avant."""
    w, n = re.subn(r"export\s*\{[^{}]*\}\s*;?\s*$", "", lire(VENDOR / "pdfjs/pdf.worker.min.mjs"))
    if n != 1 or re.search(
        r"(?<![\w$.\"'])(import\s*[{(*]|import\.meta|export\s*[{*]|export\s+(default|const|class|function))", w
    ):
        sys.exit("pdf.worker.min.mjs : forme inattendue (export final ou import), à revoir dans build/construire.py")
    return '"use strict";\n' + w


def garde_cliquets():
    """Refuse un observateur, un émoji de commande, un pictogramme, un avertissement sans journal ou un bouton refait de plus : voir build/cliquets.py."""
    trop, moins = cliquets.verifier({**textes_js(), **textes_css()}, CLIQUETS)
    if trop:
        sys.exit(
            "Construction refusée : propreté en recul :\n  "
            + "\n  ".join(trop)
            + "\nVoir build/cliquets.py pour ce que chaque mesure demande à la place."
        )
    if moins:
        print(f"{moins} module(s) plus propre(s) : lancez « python build/construire.py --abaisser-valeurs »")


def garde_contrat():
    """Contrat d'appli : fiches et pages conformes, aucune citation d'une appli hors de son dossier : voir build/contrat_applis.py."""
    textes = {**textes_js(), "index.html": lire(SRC / "index.html")}
    erreurs = contrat_applis.verifier(dossiers_des_applis(), textes, CONTRAT_EXCEPTIONS)
    if erreurs:
        sys.exit(
            "Construction refusée : contrat d'appli non respecté :\n  "
            + "\n  ".join(erreurs)
            + "\nVoir docs/APPLIS.md « Ajouter ou retirer une appli » et build/contrat_applis.py."
        )


def dossiers_des_applis():
    """Les dossiers construits des applis intégrées (dist/applis/<appli>/), refaits depuis l'atelier s'il a changé :
    voir build/applis_atelier.py. La première demande les prépare ; les suivantes reprennent la même liste."""
    if not DOSSIERS_DES_APPLIS:
        try:
            dossiers, phrase = applis_atelier.preparer()
        except RuntimeError as erreur:
            sys.exit(f"Construction refusée : applis intégrées : {erreur}")
        print(phrase)
        DOSSIERS_DES_APPLIS.append(dossiers)
    return DOSSIERS_DES_APPLIS[0]


DOSSIERS_DES_APPLIS = []  # mémoire de dossiers_des_applis() pour une construction


def garde_fou():
    """Refuse un repère de visite ou de tutoriel invalide : voir build/reperes.py."""
    erreurs, _ = reperes.verifier(textes_js())
    if erreurs:
        sys.exit(
            "Construction refusée : repère(s) de visite ou de tutoriel invalide(s) :\n  "
            + "\n  ".join(erreurs)
            + '\nÉcrire « #id », « @nom » (data-tour="nom") ou « #id [data-x="y"] » (voir build/reperes.py).'
        )


def version():
    """Numéro de version, lu dans src/coeur/version.js (VERSION_APPLI)."""
    correspondance = VERSION_JS.search(lire(SRC / "coeur" / "version.js"))
    if not correspondance:
        sys.exit("VERSION_APPLI introuvable dans src/coeur/version.js")
    return correspondance.group(1)


LICENCES = [  # (titre, fichier) : textes montrés par Réglages › À propos › Licences des composants (coeur/licences.js)
    (
        "Glacis : © 2026-2027 Franck VARAULT, GNU GPL version 3 ou ultérieure (documentation et contenus : CC BY-SA 4.0)",
        RACINE / "LICENSE",
    ),
    (
        "Police de lecture « Glacis Lecture » : version réduite et renommée de la police Andika 6.101 (SIL International), "
        "SIL Open Font License 1.1 — modifications décrites dans vendor/polices/FONTLOG-Glacis-Lecture.txt",
        VENDOR / "polices/LICENCE-Glacis-Lecture.txt",
    ),
    ("Police cursive Marelle : SIL Open Font License 1.1", VENDOR / "polices/LICENCE-Marelle.txt"),
    (
        "Lecteur PDF : pdf.js 4.10.38 (Mozilla Foundation ; parties © 1996-2003 Glyph & Cog, LLC et © 2014 Opera Software ASA), Apache License 2.0",
        VENDOR / "pdfjs/LICENSE",
    ),
    ("Images JPEG 2000 du lecteur PDF : OpenJPEG, BSD 2-Clause", VENDOR / "pdfjs/LICENSE_OPENJPEG"),
    (
        "Images JPEG 2000 du lecteur PDF : adaptation d'OpenJPEG (Mozilla Foundation), BSD 2-Clause",
        VENDOR / "pdfjs/LICENSE_PDFJS_OPENJPEG",
    ),
    (
        "Images JPEG 2000 du lecteur PDF : code ajouté par l'outil de compilation Emscripten, licence MIT",
        VENDOR / "pdfjs/LICENSE_EMSCRIPTEN",
    ),
    (
        "Images JPEG 2000 du lecteur PDF : bibliothèque C musl, ajoutée par Emscripten, licence MIT",
        VENDOR / "pdfjs/LICENSE_MUSL",
    ),
    ("Écriture des PDF : @cantoo/pdf-lib 2.11.1, fflate et tslib", VENDOR / "pdf-ecriture/LICENCES.txt"),
    ("Cartes de géographie : bibliothèque de projection et fonds de carte", VENDOR / "geo/LICENCES.txt"),
    (
        "Banque d'images : OpenMoji, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/legalcode.fr)",
        VENDOR / "banque-cp/SOURCE.md",
    ),
    (
        "Découpage des mots en syllabes : base Lexique 3.83 (New et Pallier), CC BY-SA 4.0",
        VENDOR / "lexique/LICENCE.txt",
    ),
    (
        "Images de l'appli « Les sons » : émojis Noto (Google et Arjen Nienhuis), Apache License 2.0, recadrés et réduits",
        VENDOR / "noto-emoji/LICENCE-Noto-Emoji.txt",
    ),
]


def licences():
    """Texte des licences des composants intégrés à la page (relu à chaque construction)."""
    trait = "=" * 78
    morceaux = [
        "Licences de Glacis et des composants que la page contient. Chaque composant reste sous sa propre licence."
    ]
    for titre, fichier in LICENCES:
        if not fichier.exists():
            sys.exit(f"Licence introuvable : {fichier.relative_to(RACINE)}")
        morceaux += ["", trait, titre, trait, "", lire(fichier).replace("\r\n", "\n").strip()]
    return "\n".join(morceaux) + "\n"


def texte_de_la_page(nom, octets):
    """La page d'une appli intégrée en texte : elle est rangée telle quelle (et non en base64, qui l'alourdit d'un tiers).
    Garde : la page doit être de l'UTF-8 valide, sinon le texte ne redonnerait pas les mêmes octets une fois déposée."""
    try:
        texte = octets.decode("utf-8")
    except UnicodeDecodeError as erreur:
        sys.exit(f"Appli intégrée « {nom} » : sa page doit être en UTF-8 ({erreur}).")
    if texte.encode("utf-8") != octets:
        sys.exit(f"Appli intégrée « {nom} » : sa page ne se range pas en texte sans changer ses octets.")
    return texte


def json_dans_la_page(valeur):
    """Une valeur en JSON que le HTML ne peut pas confondre avec une balise : chaque « < » devient « \\u003c » (donc ni
    « </script » ni « <!-- » ne survivent), et les deux séparateurs de ligne d'Unicode sont écrits aussi."""
    texte = json.dumps(valeur, ensure_ascii=False)
    return texte.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def paquet(octets):
    """Un gros bloc rangé compressé dans la page : gzip (date effacée et système fixé, pour que deux constructions donnent
    les mêmes octets et la même empreinte, quelle que soit la version de Python), écrit en base64. La page le décompresse au premier emploi (paquetDeLaPage,
    src/coeur/page.js). Pourquoi : du texte compressé pèse 3 à 7 fois moins ; le base64 n'en reprend qu'un tiers."""
    compresse = bytearray(gzip.compress(octets, compresslevel=9, mtime=0))
    compresse[9] = 3  # le dixième octet nomme le système : 3 avec Python 3.12, 255 avec Python 3.13
    return base64.b64encode(compresse).decode()


def balise_de_paquet(identifiant, octets):
    """La balise d'un paquet : un texte que le navigateur n'exécute pas, lu par paquetDeLaPage(identifiant)."""
    return f'<script type="text/plain" id="{identifiant}" data-paquet="gzip">{paquet(octets)}</script>'


def banque_cp():
    """Le catalogue de vendor/banque-cp (nom, thème, code de chaque illustration) et, à part, le dessin SVG de chacune
    (par code). Le catalogue entre dans le programme ; les dessins, rangés en paquet, sont lus au premier emploi."""
    catalogue = json.loads(lire(VENDOR / "banque-cp/catalogue.json"))
    dessins = {
        image["code"]: (VENDOR / "banque-cp" / (image["code"] + ".svg")).read_bytes().decode() for image in catalogue
    }
    return catalogue, dessins


def mots_connus():
    """Les mots de vendor/lexique/mots.txt, à la suite, chacun sans les lettres qu'il partage avec le mot d'avant : leur
    nombre est écrit devant, de 0 à Z. Une fois compressée, la liste pèse deux fois moins ; lue par lecture/mots-connus.js."""
    precedent, morceaux = "", []
    for mot in lire(VENDOR / "lexique/mots.txt").split():
        communes = min(len(os.path.commonprefix([precedent, mot])), 35)
        morceaux.append((string.digits + string.ascii_uppercase)[communes] + mot[communes:])
        precedent = mot
    return "".join(morceaux)


def classe_de_demonstration():
    """Les fichiers de la classe de démonstration, par chemin (classe-de-demonstration/LISEZ-MOI.md) : « dossier », la classe
    telle qu'elle est avant la semaine ; « semaine », pour chaque jour, les fichiers tels qu'ils sont ce soir-là ;
    « coursDouble », par jour, ce qui change quand la classe a deux niveaux. « autresClasses » : la même chose pour chaque
    classe rangée dans son propre dossier.
    Un texte est écrit tel quel, un PDF en base64. « tutorielVivant » : la liste des gestes à faire."""

    def contenu(fichier):
        if fichier.suffix == ".pdf":
            return {"base64": base64.b64encode(fichier.read_bytes()).decode()}
        return lire(fichier)

    def fichiers(dossier):
        presents = [fichier for fichier in sorted(dossier.rglob("*")) if fichier.is_file()]
        return {fichier.relative_to(dossier).as_posix(): contenu(fichier) for fichier in presents}

    def par_jour(dossier):
        return {jour.name: fichiers(jour) for jour in sorted(dossier.iterdir())} if dossier.is_dir() else {}

    def classe(racine):
        """Une classe : son dossier, sa semaine, et ses jours à deux niveaux quand elle n'en a qu'un d'ordinaire."""
        return {
            "dossier": fichiers(racine / "dossier"),
            "semaine": par_jour(racine / "semaine"),
            "coursDouble": par_jour(racine / "cours-double"),
        }

    racine = RACINE / "classe-de-demonstration"
    return {
        **classe(racine),
        "autresClasses": {dossier.parent.name: classe(dossier.parent) for dossier in sorted(racine.glob("*/dossier"))},
        "tutorielVivant": json.loads(lire(TUTORIEL_VIVANT)),
    }


def paquets_de_la_page():
    """Les balises des paquets posées à la fin de la page (repère PAQUETS) : la page de chaque appli intégrée, les
    dessins de la banque CP, les mots connus et la classe de démonstration."""
    balises = [balise_de_paquet(appli["paquet"], appli["html"].encode("utf-8")) for appli in applis_integrees()]
    dessins = json.dumps(banque_cp()[1], ensure_ascii=False, separators=(",", ":"))
    balises.append(balise_de_paquet("paquet-banque-cp", dessins.encode("utf-8")))
    balises.append(balise_de_paquet("paquet-mots-connus", mots_connus().encode("utf-8")))
    classe = json.dumps(classe_de_demonstration(), ensure_ascii=False, separators=(",", ":"))
    balises.append(balise_de_paquet("paquet-classe-de-demonstration", classe.encode("utf-8")))
    return "\n".join(balises)


def applis_integrees():
    """Les applis livrées avec Glacis : le dossier construit de chaque appli de l'atelier (docs/APPLIS.md)."""
    out = []
    for dossier in dossiers_des_applis():
        fiche = json.loads(lire(dossier / "appli.json"))
        entree = fiche.get("entree") or "index.html"
        octets_page = (dossier / entree).read_bytes()
        if re.search(
            rb"<(?:script|link|img)[^>]+(?:src|href)=[\"'](?!data:|#|/_ma-classe/pont\.js)[^\"']+", octets_page
        ):
            sys.exit(
                f"Appli intégrée « {dossier.name} » : sa page doit être d'un seul tenant (un fichier lié a été trouvé)."
            )
        icone = fiche.get("icone") or ""
        mime = {"svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "jpg": "image/jpeg"}.get(
            icone.rsplit(".", 1)[-1].lower()
        )
        out.append(
            {
                "id": dossier.name,
                "nom": fiche["nom"],
                "version": str(fiche["version"]),
                "description": fiche.get("description", ""),
                "couleur": fiche.get("couleur", ""),
                "auteur": str(fiche.get("auteur", ""))[:60],
                "permissions": list(fiche.get("permissions", [])),
                "entree": entree,
                "iconeNom": icone if mime else "",
                "icone": (
                    f"data:{mime};base64," + base64.b64encode((dossier / icone).read_bytes()).decode() if mime else ""
                ),
                "fiche": json.dumps(fiche, ensure_ascii=False, indent=1),
                "html": texte_de_la_page(dossier.name, octets_page),  # rangée à part, en paquet (paquets_de_la_page)
                "paquet": "paquet-appli-" + dossier.name,
            }
        )
    return out


def themes_integres():
    """Les thèmes livrés avec Glacis : chaque générateur de themes/ qui définit pack_integre() (docs/THEMES.md).
    Garde : la collection doit passer build/verifier-theme.py sans erreur."""
    dossier = RACINE / "themes"
    sys.path.insert(0, str(dossier))
    verificateur = importlib.import_module("verifier-theme")
    out, modules = [], []
    try:
        for fichier_theme in sorted(dossier.glob("*.py")):
            if fichier_theme.stem == "atelier":
                continue
            module_theme = importlib.import_module(fichier_theme.stem)
            if hasattr(module_theme, "pack_integre"):
                modules.append((getattr(module_theme, "ORDRE", 100), fichier_theme, module_theme))
        # ordre du calendrier (ORDRE dans chaque générateur) : c'est l'ordre de la liste « Thèmes de Glacis »
        for _, fichier_theme, module_theme in sorted(modules, key=lambda x: (x[0], x[1].name)):
            pack = module_theme.pack_integre()
            bilan = verificateur.verifier(pack, len(json.dumps(pack, ensure_ascii=False)))
            if bilan.erreurs:
                sys.exit(
                    f"Thème livré avec Glacis « {fichier_theme.name} » refusé par le contrôle :\n"
                    + "\n".join(f"  {code} {message}" for _, code, message in bilan.erreurs)
                )
            out.append(pack)
    finally:
        sys.path.remove(str(dossier))
    return out


def repere(page, nom, valeur, forme="texte"):
    """Remplace le repère de construction NOM de src/index.html, qui doit se trouver EXACTEMENT UNE FOIS dans la page.
    Deux formes : « commentaire » = /*@@NOM@@*/ (feuilles de style et programme) ; « texte » = @@NOM@@ (bibliothèques,
    polices, version). Un repère introuvable ou en double arrête la construction (audit de lisibilité du 24 novembre
    2026, § 8). Aucun repère n'est dans le code JavaScript : les données de construction arrivent
    par coeur/construction.js (fabriquer_construction). La valeur est insérée telle quelle (aucun motif interprété)."""
    motif = {"commentaire": r"/\*@@" + nom + r"@@\*/", "texte": "@@" + nom + "@@"}[forme]
    trouves = list(re.finditer(motif, page))
    if len(trouves) != 1:
        sys.exit(f"Construction refusée : repère @@{nom}@@ trouvé {len(trouves)} fois (attendu : une fois).")
    return page[: trouves[0].start()] + valeur + page[trouves[0].end() :]


MODULE_FABRIQUE = "coeur/construction.js"


def fabriquer_construction(modele, remplacant=False):
    """Le module des données de construction tel qu'il entre dans la page.
    Dans src/, coeur/construction.js n'est qu'un modèle vide (des listes et des textes vides) ; ici, chaque clé reçoit
    sa vraie valeur, écrite en JSON (une ligne par clé). Les autres modules l'importent comme n'importe quel module :
    plus aucune valeur n'est collée dans le code à la place d'un repère. Garde : les clés fabriquées doivent être
    exactement celles du modèle, dans le même ordre ; sinon la construction s'arrête."""
    configuration = config(remplacant)
    en_json = lambda valeur: json.dumps(valeur, ensure_ascii=False, separators=(",", ":"))
    # Illustrations CP : le catalogue seul ; les dessins sont dans un paquet de la page (BanqueImages.preparer)
    banque = banque_cp()[0]
    # applis intégrées : leur fiche seule ; la page de chacune est dans un paquet (« paquet-appli-<id> »)
    applis = [{cle: valeur for cle, valeur in appli.items() if cle != "html"} for appli in applis_integrees()]
    # textures d'aquarelle (themes/textures) : écrites une seule fois, même si plusieurs thèmes les utilisent ; les
    # thèmes y renvoient par « glacis-texture:N » (Themes.integres les remet en place)
    integres, textures = json.dumps(themes_integres(), ensure_ascii=False, separators=(",", ":")), []

    def _texture(trouvaille):
        if trouvaille.group(0) not in textures:
            textures.append(trouvaille.group(0))
        return f"glacis-texture:{textures.index(trouvaille.group(0))}"

    integres = re.sub(r"data:image/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]{4000,}", _texture, integres)
    valeurs = OrderedDict(
        [
            ("eleves", en_json(configuration.get("eleves", []))),  # données de la classe (hors dépôt)
            ("horsTirage", en_json(configuration.get("horsTirage", []))),
            ("horsMetiers", en_json(configuration.get("horsMetiers", []))),
            ("banqueCP", json.dumps(banque, ensure_ascii=False).replace("</", "<\\/")),
            ("themesIntegres", integres.replace("</", "<\\/")),
            ("themesTextures", json.dumps(textures)),
            # applis intégrées (dist/applis/<id>/, construites depuis l'atelier : appli.json, page d'un seul tenant, icône)
            ("applisIntegrees", json_dans_la_page(applis)),
            ("licences", json.dumps(licences()).replace("</", "<\\/")),
            (
                "modeleEdtXlsx",
                json.dumps(base64.b64encode((VENDOR / "modeles/emploi-du-temps.xlsx").read_bytes()).decode()),
            ),
        ]
    )
    cles = re.findall(r'^  (\w+): (?:\[\]|""),$', modele, re.M)
    if cles != list(valeurs) or not modele.startswith("/*"):
        sys.exit(
            f"Construction refusée : src/{MODULE_FABRIQUE} doit donner, une par ligne et dans cet ordre, les clés vides "
            f"{', '.join(valeurs)} (trouvé : {', '.join(cles) or 'aucune'})."
        )
    entete = modele[: modele.index("*/") + 2]
    return (
        entete
        + "\nconst CONSTRUCTION = {\n"
        + "".join(f"  {k}: {valeur_json},\n" for k, valeur_json in valeurs.items())
        + "};\n"
    )


CARTE_DES_SOURCES = DIST / "Glacis.programme.map"


def fabriquer_programme(construction):
    """Le programme de la page, fabriqué par esbuild à partir des import (build/fabriquer.mjs).
    Chaque module garde sa portée ; le tout est une seule fonction exécutée tout de suite, réduite sauf avec --lisible. La fabrication s'arrête au
    moindre avertissement d'esbuild. Écrit aussi la
    carte des sources (dist/Glacis.programme.map, hors de la page), que lit tests/carte.py."""
    import shutil, subprocess, tempfile

    # esbuild tourne sous Node : sans lui, la page ne peut pas se construire
    if not shutil.which("node"):
        sys.exit(
            "Construction impossible : Node est nécessaire (fabrication du programme par esbuild, voir docs/REGLES_DU_CODE.md § 7)."
        )
    if not (RACINE / "node_modules" / "esbuild").exists():
        sys.exit(
            "Construction impossible : esbuild n'est pas installé. Lancer « npm ci » une fois à la racine du dépôt."
        )
    # tout se passe dans un dossier temporaire : la demande est écrite en JSON, build/fabriquer.mjs la lit
    with tempfile.TemporaryDirectory() as dossier_temporaire:
        dossier_temporaire = Path(dossier_temporaire)
        (dossier_temporaire / "construction.js").write_text(
            construction + "\nexport { CONSTRUCTION };\n", encoding="utf-8"
        )
        demande = {
            "modules": [nom_module for nom_module in modules() if nom_module.endswith(".js")],
            "construction": str(dossier_temporaire / "construction.js"),
            "sortie": str(dossier_temporaire / "programme.js"),
            "carte": str(dossier_temporaire / "programme.map"),
            "lisible": "--lisible" in sys.argv,  # programme non réduit (build/fabriquer.mjs)
        }
        (dossier_temporaire / "demande.json").write_text(json.dumps(demande), encoding="utf-8")
        # le script Node fabrique le programme ; un refus (erreur ou avertissement d'esbuild) arrête la construction
        resultat = subprocess.run(
            ["node", str(RACINE / "build" / "fabriquer.mjs"), str(dossier_temporaire / "demande.json")],
            cwd=RACINE,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if resultat.returncode:
            sys.exit(
                "Construction refusée : "
                + (resultat.stderr.strip() or resultat.stdout.strip()).removeprefix("Fabrication refusée : ")
            )
        # la carte des sources est gardée hors de la page (tests/carte.py la lit), le programme fabriqué est rendu
        DIST.mkdir(exist_ok=True)
        shutil.copyfile(dossier_temporaire / "programme.map", CARTE_DES_SOURCES)
        return (dossier_temporaire / "programme.js").read_text(encoding="utf-8")


def assembler(remplacant=False, en_ligne=False):
    """La page complète : les gardes, puis les feuilles, le programme et chaque bibliothèque posés à leur repère de src/index.html.
    en_ligne : la version en ligne de démonstration (sans données de classe, balise « glacis-publication » à « en-ligne »).
    """
    noms_des_modules = modules()
    for nom_module in noms_des_modules:
        if not (SRC / nom_module).exists():
            sys.exit(f"Module introuvable : src/{nom_module}")
    garde_fou()
    garde_cliquets()
    garde_contrat()
    css = "".join(lire(SRC / nom_module) for nom_module in noms_des_modules if nom_module.endswith(".css"))
    sans_classe = remplacant or en_ligne  # ni le remplaçant ni la version en ligne ne portent les prénoms de la classe
    programme = fabriquer_programme(fabriquer_construction(textes_js()[MODULE_FABRIQUE], sans_classe))
    page = repere(lire(SRC / "index.html"), "CSS", css.rstrip("\n"), "commentaire")
    page = repere(page, "JS", programme.rstrip("\n"), "commentaire")
    page = repere(page, "VERSION", version())  # lu par « Importer une mise à jour… »
    page = repere(page, "PUBLICATION", "en-ligne" if en_ligne else "classe")  # lu par coeur/edition.js (EN_LIGNE)

    # bibliothèques et polices, intégrées pour un fonctionnement hors ligne
    b64 = lambda chemin: base64.b64encode((VENDOR / chemin).read_bytes()).decode()
    echap = lambda texte: texte.replace("</script", "<\\/script").replace("<!--", "<\\!--")
    # police de lecture « Glacis Lecture » : Andika (SIL) réduite aux caractères latins et renommée, comme le veut sa
    # licence (noms réservés « Andika » et « SIL ») ; fabriquée par build/police-lecture.py
    page = repere(page, "LECTURE400", b64("polices/glacis-lecture-400.woff2"))
    page = repere(page, "LECTURE700", b64("polices/glacis-lecture-700.woff2"))
    page = repere(page, "MARELLE", b64("polices/Marelle-Regular.woff"))
    # pdf.js 4 (modules) : rangé comme texte, exécuté en module à la première ouverture d'un PDF (Pdf.charger) ; la
    # dernière ligne annonce qu'il est prêt (un module ne rend pas la main de façon synchrone). Le texte rangé et le
    # module exécuté sont identiques : même empreinte pour la politique de contenu de l'application.
    page = repere(
        page,
        "PDFJS",
        echap(lire(VENDOR / "pdfjs/pdf.min.mjs") + '\n;globalThis.dispatchEvent(new Event("pdfjs:pret"));\n'),
    )
    # son fil de lecture (1,4 Mo), lui, est rangé compressé : il n'est lu que par Pdf.init, en adresse blob: (permise
    # par la politique de contenu pour un fil), et non comme un script de la page dont l'empreinte devrait être connue
    page = repere(page, "PDFWORKER", paquet(worker_pdf().encode("utf-8")))
    # exécutée au premier PDF colorié (lecture/pdf-bibliotheque.js) ; empreinte du texte décompressé : politique_page.py
    ecriture_pdf = (VENDOR / "pdf-ecriture/pdf-ecriture.min.js").read_bytes()
    page = repere(page, "PDF_ECRITURE", balise_de_paquet("bibliothequeEcriturePdf", ecriture_pdf))
    page = repere(page, "PAQUETS", paquets_de_la_page())
    page = repere(page, "GEOJS", echap(lire(VENDOR / "geo/geo.min.js")))
    page = repere(page, "GEODATA", lire(VENDOR / "geo/cartes.json").replace("</", "<\\/"))
    # le pont des applis, rangé comme texte : dans un navigateur, Glacis le glisse dans la page de l'appli (src/applis/applis.js)
    page = repere(page, "PONT_APPLIS", echap(lire(SRC / "applis/pont-applis.js")))
    # en dernier : les empreintes se calculent sur les scripts tels qu'ils sont dans la page finie
    return repere(page, "SCRIPTS_AUTORISES", politique_page.scripts_autorises(page))


# Les aperçus de la version en ligne : les captures du mode d'emploi (build/manuel.py, dans dist/manuel/images/) que
# montre une fonction grisée (src/coeur/en-ligne.js, APERCUS). Gardée en JPEG réduit : la page se charge sur le site.
CAPTURES_MANUEL = DIST / "manuel" / "images"
LARGEUR_APERCU = 1366


def scenes_des_apercus():
    """Les noms des scènes citées par les aperçus de src/coeur/en-ligne.js (« scenes: ["atelier", …] »)."""
    texte = lire(SRC / "coeur" / "en-ligne.js")
    noms = []
    for liste in re.findall(r"scenes:\s*\[([^\]]*)\]", texte):
        noms += re.findall(r"[\"']([\w-]+)[\"']", liste)
    return sorted(set(noms))


def construire_en_ligne():
    """Écrit dist/en-ligne/index.html (la version en ligne) et, à côté, le tutoriel vivant et le dossier apercus/ des captures.
    Une capture absente n'arrête pas la construction : l'aperçu montre alors seulement son texte ; la liste est dite."""
    dossier = DIST / "en-ligne"
    (dossier / "apercus").mkdir(parents=True, exist_ok=True)
    page = assembler(en_ligne=True)
    (dossier / "index.html").write_text(page, encoding="utf-8")
    shutil.copyfile(TUTORIEL_VIVANT, dossier / TUTORIEL_VIVANT.name)  # lu à la place de celui de la page
    manquantes = []
    for scene in scenes_des_apercus():
        source = CAPTURES_MANUEL / f"{scene}.png"
        if not source.exists():
            manquantes.append(scene)
            continue
        reduire_capture(source, dossier / "apercus" / f"{scene}.jpg")
    print(f"dist/en-ligne/index.html : {len(page) // 1024} Ko, {len(scenes_des_apercus()) - len(manquantes)} aperçu(s)")
    if manquantes:
        print("Captures absentes (python3 build/manuel.py les prend) : " + ", ".join(manquantes))


def reduire_capture(source, cible):
    """Copie une capture du mode d'emploi en JPEG, à la largeur des aperçus (Pillow)."""
    from PIL import Image

    with Image.open(source) as image:
        image = image.convert("RGB")
        if image.width > LARGEUR_APERCU:
            image = image.resize((LARGEUR_APERCU, round(image.height * LARGEUR_APERCU / image.width)))
        image.save(cible, "JPEG", quality=82, optimize=True)


def main():
    """Lit les options de la ligne de commande : abaisser les plafonds des cliquets, ou construire la page."""
    if "--abaisser-valeurs" in sys.argv:
        n = cliquets.abaisser({**textes_js(), **textes_css()}, CLIQUETS, creer=not CLIQUETS.exists())
        print(f"build/cliquets-autorises.txt : {n} nombre(s) abaissé(s)")
        return
    DIST.mkdir(exist_ok=True)
    pour_remplacant = "--remplacant" in sys.argv
    if (
        pour_remplacant
    ):  # décision du 22 novembre 2026 ; code gardé pour la refonte (coeur/edition.js : REMPLACANT_DISPONIBLE)
        sys.exit(
            "Édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : seule la page de la classe se construit."
        )
    if "--en-ligne" in sys.argv:
        construire_en_ligne()
        return
    page = assembler(remplacant=pour_remplacant)
    if not pour_remplacant:
        (DIST / "Glacis.html").write_text(page, encoding="utf-8")
        print(f"dist/Glacis.html : {len(page) // 1024} Ko, {len(modules())} modules")
        return
    # une seule page pour la classe et le remplaçant depuis le 12 novembre 2026 (coeur/edition.js) : « --remplacant » écrit
    # la même page, construite sans données de classe, sous l'ancien nom, qui la fait démarrer en édition remplaçant
    # (anciennes copies et leurs mises à jour, publication, tests). Plus de zip ni de LISEZ-MOI pour la clé USB.
    (DIST / "remplacant").mkdir(exist_ok=True)
    fichier = DIST / "remplacant" / "Glacis - Remplaçant.html"
    fichier.write_text(page, encoding="utf-8")
    vieux = DIST / "Glacis - Remplaçant.zip"
    if vieux.exists():
        vieux.unlink()
    print(f"{fichier.relative_to(RACINE)} : {len(page) // 1024} Ko (même page, sans données de classe)")


if __name__ == "__main__":
    main()
