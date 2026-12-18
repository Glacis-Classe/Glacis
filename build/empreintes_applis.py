"""Empreintes (SHA-256) des scripts des applis intégrées, pour la politique de contenu de l'application de bureau.

Pourquoi : sans dossier connecté (jamais choisi, ou plus relié), l'application ouvre une appli intégrée dans un cadre
« blob: » (Applis.adresse, src/applis/applis-lancement.js). Ce cadre hérite de la politique de contenu de la page, dont
script-src n'admet que 'self' et les scripts de la page elle-même (empreintes calculées par Tauri). Les scripts de
l'appli, rangés compressés dans un paquet de la page (paquetDeLaPage, src/coeur/page.js), y étaient donc bloqués :
l'appli restait blanche (18 décembre 2026). build/construire-appli.py ajoute ces empreintes à script-src de
tauri/src-tauri/tauri.conf.json ; tests/csp_serveur.py fait de même pour les scénarios. Glacis en ligne fait le même
calcul dans site/outils/signer.py (outil du site, qui ne dépend pas de build/).

Une appli est composée comme le fait Applis.pageIntegree : sa page, où la balise du pont (« /_ma-classe/pont.js ») est
remplacée par le texte du pont (#pontApplis) en ligne.
"""

import base64, gzip, hashlib, re

PAQUET_D_APPLI = re.compile(
    r'<script type="text/plain" id="paquet-appli-[^"]*" data-paquet="gzip">\s*([A-Za-z0-9+/=\s]+?)\s*</script>'
)
PONT = re.compile(r'<script type="text/plain" id="pontApplis">(.*?)</script>', re.S)
PONT_PAR_ADRESSE = re.compile(r"<script\b[^>]*\bsrc=[\"']/_ma-classe/pont\.js[\"'][^>]*>\s*</script>", re.I)
SCRIPT_EN_LIGNE = re.compile(r"<script\b(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S | re.I)


def empreinte(script):
    """L'empreinte d'un script en ligne, écrite comme la politique de contenu l'attend (« 'sha256-…' »)."""
    return "'sha256-" + base64.b64encode(hashlib.sha256(script.encode("utf-8")).digest()).decode() + "'"


def pages_des_applis(page):
    """Les pages des applis intégrées rangées dans la page de Glacis, pont en ligne, comme Glacis les ouvre."""
    pont = PONT.search(page)
    pages = []
    for code in PAQUET_D_APPLI.findall(page):
        page_appli = gzip.decompress(base64.b64decode(code)).decode("utf-8")
        if pont:
            page_appli = PONT_PAR_ADRESSE.sub(lambda _: "<script>" + pont.group(1) + "</" + "script>", page_appli, 1)
        pages.append(page_appli)
    return pages


def empreintes_des_applis(page):
    """Les empreintes, sans doublon, de chaque script en ligne non vide des applis intégrées de la page."""
    scripts = [texte for page_appli in pages_des_applis(page) for texte in SCRIPT_EN_LIGNE.findall(page_appli) if texte]
    return [empreinte(script) for script in dict.fromkeys(scripts)]
