"""Assemble et signe versions.json à partir de entrees/*.json, puis prépare le site (dossier _site).
Assemble et signe aussi applis.json, le catalogue du Store des applis, à partir de applis/entrees/*.json.

Le site est celui de Glacis, https://glacis-classe.fr (Cloudflare Pages) : pages de présentation (liste PAGES), icone.svg, vitrine/,
fiches signées, pages et installateurs. Les formats « ma-classe-versions » et « ma-classe-applis » gardent leur nom.
Lancé par GitHub Actions à chaque envoi (voir .github/workflows/publier.yml) ; la clé privée Ed25519
(base64, 32 octets) est lue dans la variable d'environnement MAJ_CLE_PRIVEE (secret de l'environnement « publication »).
Vérifie que chaque fichier annoncé existe et a bien l'empreinte annoncée avant de signer.

Contrôle de la clé : avant de signer, la clé publique de MAJ_CLE_PRIVEE
doit figurer dans la liste MiseAJour.CLES de chaque page publiée (celle du dépôt ET celle qui est en ligne, donc celle des
applications déjà à jour) ; sinon rien n'est signé. Cela empêche de signer avec une nouvelle clé avant d'avoir publié une
page qui l'accepte (changement de clé en deux temps, docs/PUBLICATION.md § 4). --cle-de-test (essais de la
branche de travail) saute ce contrôle : la clé de test ne signe rien de réel.

L'essai suit la stable (19 novembre 2026) : quand la version stable est au moins aussi récente que la version d'essai,
le canal « essai » de la fiche annonce la version stable (pages comme applis du Store ; pour l'application Windows :
outils/signer-appli.py). Les essais installés jusqu'à la bêta 13 ne lisent que le canal d'essai : ils reçoivent
ainsi la version stable dès sa sortie, et personne ne reste sur une ancienne version d'essai.
"""

import base64, hashlib, json, os, re, shutil, sys, urllib.error, urllib.request
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from regles import PAGES, adresses, ordre_version

ICI = Path(__file__).resolve().parent.parent
SITE = ICI / "_site"
# Fichiers de la racine copiés dans _site avec les pages de PAGES : icône, page « introuvable » (sans elle, Pages
# renvoie la page d'accueil avec le code 200 pour toute adresse inconnue, alors que l'application attend un vrai 404
# quand une fiche n'existe pas, comme appli/latest.json tant qu'aucune version stable n'est publiée), fichiers pour les
# moteurs de recherche.
FICHIERS_DU_SITE = ("icone.svg", "404.html", "robots.txt", "sitemap.xml", "favicon.ico", "icone-192.png")
EN_LIGNE = "https://glacis-classe.fr"
# Version en ligne de démonstration (lien « Essayer en ligne » du bandeau) : dossier déposé par
# outils/assembler.py, copié tel quel dans _site ; sa page reçoit la politique des pages Glacis.
DOSSIER_ESSAYER = "essayer"
PAGE_ESSAYER = DOSSIER_ESSAYER + "/index.html"
IDENTIFIANT_LECTEUR = "Mozilla/5.0 (compatible; Glacis-publication/1.0; +https://glacis-classe.fr)"
# Liste des clés publiques dans la page construite : « ADRESSE: "…/versions.json", CLES: ["…", "…"] » (MiseAJour).
# l'adresse des fiches, puis la liste des clés ; entre les deux, des espaces et des commentaires /* … */ (la page de la
# version candidate 6.0.0-rc.1 garde les commentaires de la source)
MOTIF_CLES = re.compile(r'versions\.json",(?:\s|/\*[\s\S]*?\*/)*CLES:\s*\[([^\]]*)\]')


def cles_de_la_page(html):
    """Clés publiques (base64) acceptées par une page de Glacis, ou None si la page n'a pas de module de mise à jour."""
    correspondance = MOTIF_CLES.search(html)
    return None if correspondance is None else re.findall(r'"([A-Za-z0-9+/=]+)"', correspondance.group(1))


def cle_publique(k):
    """Clé publique (base64 de ses 32 octets) d'une clé privée Ed25519."""
    return base64.b64encode(k.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)).decode()


def page_en_ligne(chemin):
    """Texte de la page publiée sous ce chemin sur glacis-classe.fr ; None si elle n'existe pas encore (404)."""
    # Cloudflare refuse (403) l'identifiant par défaut de Python : on se présente comme un navigateur, avec notre nom.
    demande = urllib.request.Request(f"{EN_LIGNE}/{chemin}", headers={"User-Agent": IDENTIFIANT_LECTEUR})
    try:
        with urllib.request.urlopen(demande, timeout=30) as reponse:
            return reponse.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        sys.exit(
            f"lecture de {EN_LIGNE}/{chemin} refusée (HTTP {e.code}) : contrôle de la clé impossible, rien n'est signé"
        )


def controler_cle(k, dossiers, lire_en_ligne=page_en_ligne):
    """Arrête tout si une page (du dépôt ou en ligne) n'accepterait pas les fiches signées avec cette clé."""
    publique = cle_publique(k)
    vues = 0
    for dossier_de_canal in dossiers:
        for page in sorted((ICI / dossier_de_canal).glob("*.html")):
            chemin = f"{dossier_de_canal}/{page.name}"
            for origine, html in (("dépôt", page.read_text(encoding="utf-8")), ("en ligne", lire_en_ligne(chemin))):
                cles = None if html is None else cles_de_la_page(html)
                if cles is None:
                    continue
                vues += 1
                if publique not in cles:
                    sys.exit(
                        f"{chemin} ({origine}) n'accepte pas la clé {publique} (MAJ_CLE_PRIVEE) : rien n'est signé. "
                        "Publier d'abord une page dont MiseAJour.CLES contient cette clé (docs/PUBLICATION.md § 4)."
                    )
    if not vues:
        sys.exit(
            "aucune page publiée ne porte la liste MiseAJour.CLES : contrôle de la clé impossible, rien n'est signé"
        )
    print(f"clé de signature acceptée par les pages du dépôt et en ligne : {publique}")


def fiche_signee(format_, contenu, cle):
    """Fiche signée : le texte JSON `contenu` et sa signature Ed25519, telle que l'application la vérifie."""
    return {
        "format": format_,
        "contenu": contenu,
        "signature": base64.b64encode(cle.sign(contenu.encode("utf-8"))).decode(),
    }


def essai_suit_stable(canaux, quoi):
    """Canal d'essai remplacé par la version stable quand celle-ci est au moins aussi récente (voir l'en-tête)."""
    canal_stable, canal_essai = canaux.get("stable"), canaux.get("essai")
    if canal_stable and (
        not canal_essai or ordre_version(canal_stable["version"]) >= ordre_version(canal_essai["version"])
    ):
        canaux["essai"] = canal_stable
        if canal_essai:
            print(
                f"{quoi} : le canal d'essai annonce la version stable {canal_stable['version']} (essai {canal_essai['version']} dépassé)"
            )
    return canaux


def scripts_en_ligne(nom):
    """Empreintes CSP des scripts écrits dans la page (sans attribut) ; arrête tout si la politique de contenu les refuserait."""
    page = (ICI / nom).read_text(encoding="utf-8")
    scripts = re.findall(r"<script>(.*?)</script>", page, re.S)
    if re.search(r"<script(?![^>]*\bsrc=)[^>]+>", page):
        sys.exit(f"{nom} : script en ligne avec attributs, non pris en compte par la politique de contenu")
    if re.search(r"\son[a-z]+\s*=", re.sub(r"<script>.*?</script>", "", page, flags=re.S)):
        sys.exit(f"{nom} : gestionnaire d'événement dans une balise, refusé par la politique de contenu")
    print(f"_headers : {nom}, {len(scripts)} script(s) en ligne autorisé(s) par empreinte")
    return " ".join(empreinte(x) for x in scripts)


def empreinte(script):
    """L'empreinte d'un script en ligne, écrite comme la politique de contenu l'attend (« 'sha256-…' »)."""
    return "'sha256-" + base64.b64encode(hashlib.sha256(script.encode("utf-8")).digest()).decode() + "'"


SCRIPT_EXECUTE = re.compile(r"<script>(.*?)</script>", re.S)  # script en ligne sans attribut : celui qui s'exécute
SCRIPT_QUELCONQUE = re.compile(r"<script\b(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)  # tout script écrit dans la page
PONT_PAR_ADRESSE = re.compile(r"<script\b[^>]*\bsrc=[\"']/_ma-classe/pont\.js[\"'][^>]*>\s*</script>", re.I)
PAGE_D_APPLI = re.compile(r'"html":\s*"([A-Za-z0-9+/=]+)"')  # page d'une appli intégrée, en base64 dans la page


def scripts_de_glacis(nom):
    """Empreintes de tout ce que la page Glacis exécute en ligne : ses
    propres scripts, et ceux des applis intégrées, qui s'ouvrent dans un cadre « blob: » et héritent de la politique de
    la page. Une appli est composée comme le fait Applis.pageIntegree (applis/applis-lancement.js de Glacis) : sa page,
    où la balise du pont (« /_ma-classe/pont.js ») est remplacée par le texte du pont (#pontApplis) en ligne."""
    page = (ICI / nom).read_text(encoding="utf-8")
    pont = re.search(r'<script type="text/plain" id="pontApplis">(.*?)</script>', page, re.S)
    # tous les scripts non vides, comme l'application (Tauri) : Glacis recrée pdf.js en ligne à partir du texte de
    # #pdfLib, qui doit donc être autorisé lui aussi
    scripts = [texte for texte in SCRIPT_QUELCONQUE.findall(page) if texte]
    applis = PAGE_D_APPLI.findall(page)
    for code in applis:
        page_appli = base64.b64decode(code).decode("utf-8")
        if pont:
            page_appli = PONT_PAR_ADRESSE.sub(lambda _: "<script>" + pont.group(1) + "</" + "script>", page_appli, 1)
        scripts += SCRIPT_EXECUTE.findall(page_appli)
    uniques = list(dict.fromkeys(scripts))
    print(f"_headers : {nom}, {len(uniques)} script(s) en ligne autorisé(s) par empreinte ({len(applis)} appli(s))")
    return " ".join(empreinte(script) for script in uniques)


def ecrire_bloc(texte, marque, pages, empreintes_de):
    """Remplace le bloc modèle « marque » de _headers par un bloc par adresse de chaque page, avec ses empreintes à la
    place de __SCRIPTS_EN_LIGNE__ (aucun bloc si aucune page : le modèle disparaît)."""
    bloc = re.search(rf"^{marque}\n((?:[ \t]+.*\n?)+)", texte, re.M)
    if not bloc:
        sys.exit(f"_headers : bloc {marque} absent (politique de contenu)")
    modele = bloc.group(1).rstrip("\n")
    blocs = []
    for nom in pages:
        empreintes = empreintes_de(nom)
        for adresse in adresses(nom):
            blocs.append(f"{adresse}\n" + modele.replace("__SCRIPTS_EN_LIGNE__", empreintes))
    return texte[: bloc.start()] + "\n\n".join(blocs) + "\n" + texte[bloc.end() :]


def entetes(pages_glacis=()):
    """_headers où le bloc __PAGE__ est écrit pour chaque page de PAGES et le bloc __GLACIS__ pour chaque page Glacis
    publiée (pages_glacis), avec les empreintes de leurs scripts en ligne : la politique de contenu suit d'elle-même
    chaque modification des pages."""
    texte = (ICI / "_headers").read_text(encoding="utf-8")
    texte = ecrire_bloc(texte, "__PAGE__", PAGES, scripts_en_ligne)
    return ecrire_bloc(texte, "__GLACIS__", pages_glacis, scripts_de_glacis)


def verifier_fichier(origine, x):
    """Arrête tout si le fichier annoncé par une fiche (adresse, taille, SHA-256) manque ou diffère : rien n'est publié."""
    chemin = ICI / x["url"]
    if not chemin.is_file():
        sys.exit(f"{origine} : fichier absent {x['url']}")
    contenu = chemin.read_bytes()
    if hashlib.sha256(contenu).hexdigest() != x["sha256"] or len(contenu) != x["taille"]:
        sys.exit(f"{origine} : {x['url']} ne correspond pas à son empreinte")


def catalogue_applis(k):
    """Store des applis : applis/entrees/<id>.json (écrits par build/publier-applis.py) -> applis.json
    signé, au même format que versions.json mais de type « applis » ; seuls les paquets annoncés sont mis en ligne."""
    applis, paquets, resume = [], set(), []
    dossier = ICI / "applis" / "entrees"
    for fiche_entree in sorted(dossier.glob("*.json")) if dossier.is_dir() else []:
        e = json.loads(fiche_entree.read_text(encoding="utf-8"))
        if e.get("id") != fiche_entree.stem or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", fiche_entree.stem):
            sys.exit(f"{fiche_entree.name} : identifiant d'appli invalide")
        for canal, canal_de_appli in (e.get("canaux") or {}).items():
            if canal not in ("stable", "essai"):
                sys.exit(f"{fiche_entree.name} : canal inconnu {canal}")
            x = canal_de_appli["fichier"]
            if not x["url"].startswith("applis/paquets/"):
                sys.exit(f"{fiche_entree.name} : paquet hors de applis/paquets/")
            verifier_fichier(fiche_entree.name, x)
            paquets.add(x["url"])
            resume.append(f"{e['id']} {canal_de_appli['version']} ({canal})")
        if e.get("canaux"):
            applis.append({**e, "canaux": essai_suit_stable(dict(e["canaux"]), e["id"])})
    contenu = json.dumps({"type": "applis", "applis": applis}, ensure_ascii=False, separators=(",", ":"))
    fiche = fiche_signee("ma-classe-applis", contenu, k)
    for paquet in sorted(paquets):
        (SITE / paquet).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ICI / paquet, SITE / paquet)
    (SITE / "applis.json").write_text(json.dumps(fiche, ensure_ascii=False), encoding="utf-8")
    print("applis.json signé :", ", ".join(resume) or "aucune appli")


def main():
    """Vérifie les fiches entrees/*.json, signe versions.json, prépare _site/ (pages, médias, en-têtes), signe applis.json."""
    cle = os.environ.get("MAJ_CLE_PRIVEE", "").strip()
    if not cle:
        sys.exit(
            "Secret MAJ_CLE_PRIVEE absent : Settings › Environments › publication, ou Secrets and variables › Actions"
        )
    k = Ed25519PrivateKey.from_private_bytes(base64.b64decode(cle))
    canaux = {}
    for fiche_entree in sorted((ICI / "entrees").glob("*.json")):
        e = json.loads(fiche_entree.read_text(encoding="utf-8"))
        for nom_de_fichier, x in e["fichiers"].items():
            verifier_fichier(fiche_entree.name, x)
        canaux[fiche_entree.stem] = e
    if not canaux:
        sys.exit("aucune version à publier (entrees/*.json)")
    if "stable" not in canaux:
        print("::warning::pas encore de version stable (entrees/stable.json) : seuls les essais sont publiés")
    dossiers = list(canaux)  # dossiers à mettre en ligne : ceux des fiches entrees/
    if "--cle-de-test" not in sys.argv:
        controler_cle(k, dossiers)
    canaux = essai_suit_stable(dict(canaux), "versions.json")
    contenu = json.dumps({"canaux": canaux}, ensure_ascii=False, separators=(",", ":"))
    fiche = fiche_signee("ma-classe-versions", contenu, k)
    shutil.rmtree(SITE, ignore_errors=True)
    SITE.mkdir()
    for dossier_de_canal in dossiers:
        shutil.copytree(ICI / dossier_de_canal, SITE / dossier_de_canal)
    for nom in PAGES + FICHIERS_DU_SITE:
        if (ICI / nom).is_file():
            shutil.copyfile(ICI / nom, SITE / nom)
    if (ICI / "_headers").is_file():  # en-têtes de Cloudflare Pages, avec la politique de contenu
        pages_glacis = {x["url"] for e in canaux.values() for x in e["fichiers"].values() if x["url"].endswith(".html")}
        if (ICI / PAGE_ESSAYER).is_file():
            pages_glacis.add(PAGE_ESSAYER)
        pages_glacis = sorted(pages_glacis)
        (SITE / "_headers").write_text(entetes(pages_glacis), encoding="utf-8")
    if (ICI / "vitrine").is_dir():
        shutil.copytree(ICI / "vitrine", SITE / "vitrine")  # images, films et polices de la page de présentation
    if (ICI / DOSSIER_ESSAYER).is_dir():
        shutil.copytree(ICI / DOSSIER_ESSAYER, SITE / DOSSIER_ESSAYER)  # version en ligne et ses aperçus
    if (ICI / "appli").is_dir():
        shutil.copytree(ICI / "appli", SITE / "appli")  # application Windows (latest.json + installateur signé)
    (SITE / "versions.json").write_text(json.dumps(fiche, ensure_ascii=False), encoding="utf-8")
    print(
        "versions.json signé :",
        ", ".join(f"{dossier_de_canal} {e['version']}" for dossier_de_canal, e in canaux.items()),
    )
    catalogue_applis(k)


if __name__ == "__main__":
    main()
