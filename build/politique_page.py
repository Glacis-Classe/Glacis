"""La politique de contenu écrite dans la page (balise <meta http-equiv="Content-Security-Policy"> de src/index.html).

Pourquoi : la page Glacis.html téléchargée s'ouvre depuis le disque ; aucun serveur ni aucune application n'ajoute de
politique autour d'elle. Elle porte donc la sienne : seuls les scripts de Glacis s'exécutent, reconnus un par un à leur
empreinte (SHA-256). L'application et le site posent la leur par-dessus : un script doit passer les deux. La liste, au
repère @@SCRIPTS_AUTORISES@@, réunit les scripts de la page, pdf.js et la bibliothèque qui réécrit un PDF (rangés comme
texte, exécutés au premier PDF) et ceux des applis intégrées : sans dossier relié, une appli s'ouvre dans un cadre
« blob: » (Applis.adresse) qui hérite de cette politique, et resterait blanche. build/construire-appli.py et
tests/csp_serveur.py les ajoutent à la politique de l'application ; site/outils/signer.py refait ce calcul à part.
"""

import base64, gzip, hashlib, re, sys
from html.parser import HTMLParser

PONT_PAR_ADRESSE = re.compile(r"<script\b[^>]*\bsrc=[\"']/_ma-classe/pont\.js[\"'][^>]*>\s*</script>", re.I)


class LecteurDeScripts(HTMLParser):
    """Lit une page comme un navigateur : « scripts » (exécutés), « textes » (rangés : {id: texte}), « refus » (bloqués)."""

    def __init__(self, page):
        """Lit toute la page, d'un coup."""
        super().__init__(convert_charrefs=False)
        self.scripts, self.textes, self.refus = [], {}, []
        self.script_ouvert = None  # attributs du script en cours de lecture
        self.feed(page)
        self.close()

    def handle_starttag(self, tag, attrs):
        """Relève ce que la politique bloquerait (attribut d'évènement, script lié) ; ouvre un script."""
        self.refus += [f"attribut {nom} dans <{tag}>" for nom, _ in attrs if nom.startswith("on")]
        if tag == "script":
            self.script_ouvert, self.contenu = dict(attrs), ""
            self.refus += [f"script lié : {adresse}" for nom, adresse in attrs if nom == "src"]

    def handle_data(self, donnees):
        if self.script_ouvert is not None:
            self.contenu += donnees

    def handle_endtag(self, tag):
        """Range le script qui se ferme : exécuté, ou simple texte (type="text/plain")."""
        if tag == "script" and self.script_ouvert is not None:
            if self.script_ouvert.get("type") in (None, "module"):
                self.scripts.append(self.contenu)
            else:
                self.textes[self.script_ouvert.get("id")] = self.contenu
            self.script_ouvert = None


def empreintes(scripts):
    """Les empreintes des scripts, sans doublon, écrites comme la politique les attend (« 'sha256-…' »)."""
    condenses = [hashlib.sha256(script.encode("utf-8")).digest() for script in dict.fromkeys(scripts) if script]
    return [f"'sha256-{base64.b64encode(condense).decode()}'" for condense in condenses]


def scripts_des_applis(textes):
    """Les scripts des applis intégrées, dépaquetées comme le fait Applis.pageIntegree : la balise du pont, reçue d'une
    adresse, y est remplacée par le texte du pont (#pontApplis)."""
    pages = [gzip.decompress(base64.b64decode(textes[nom])) for nom in textes if str(nom).startswith("paquet-appli-")]
    pont = "<script>" + textes.get("pontApplis", "") + "</script>"
    en_ligne = [PONT_PAR_ADRESSE.sub(lambda _: pont, page.decode("utf-8"), count=1) for page in pages]
    return [script for page in en_ligne for script in LecteurDeScripts(page).scripts]


def empreintes_des_applis(page):
    """Les empreintes des scripts des applis intégrées de la page de Glacis."""
    return empreintes(scripts_des_applis(LecteurDeScripts(page).textes))


def scripts_autorises(page):
    """Les empreintes à écrire dans script-src. Arrête la construction si la page contient un script que sa propre
    politique bloquerait : mieux vaut aucune page qu'une page blanche."""
    lecteur = LecteurDeScripts(page)
    if lecteur.refus:
        sys.exit("Construction refusée : la politique de la page bloquerait :\n  " + "\n  ".join(lecteur.refus))
    pdf = lecteur.textes.get("bibliothequePdf", "")
    paquet = lecteur.textes.get("bibliothequeEcriturePdf", "")  # rangée compressée, exécutée décompressée
    ecriture_pdf = gzip.decompress(base64.b64decode(paquet)).decode("utf-8") if paquet else ""
    return " ".join(empreintes([*lecteur.scripts, pdf, ecriture_pdf, *scripts_des_applis(lecteur.textes)]))
