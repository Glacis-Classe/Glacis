"""Le sceau d'une version : la preuve que les fichiers d'une Release sont bien ceux que la publication a fabriqués.

La publication pose dans chaque paquet de version (outils/paquet.py) un fichier `sceau.json`, signé en Ed25519 avec la
clé des fiches (secret MAJ_CLE_PRIVEE). Il dit la version, le commit publié, et la taille et l'empreinte SHA-256 de
chaque fichier du paquet. Chaque publication reprend les versions déjà en ligne depuis les Releases : elle contrôle
d'abord leur sceau, et s'arrête si un fichier a été changé, ajouté ou retiré, ou si le sceau est celui d'une autre
version. Rien n'est alors ni signé ni mis en ligne.

Les versions publiées avant l'arrivée du sceau n'en ont pas : leurs empreintes, relevées et contrôlées une fois pour
toutes, sont écrites dans outils/versions-sans-sceau.json. Cette liste est fermée : toute autre version doit être scellée.

Les clés acceptées sont celles que Glacis accepte pour ses fiches de mise à jour (CLES de src/coeur/mises-a-jour.js).
Changer de clé : docs/PUBLICATION.md § 4.

    python site/outils/sceau.py sceller <paquet>               # publication (secret MAJ_CLE_PRIVEE, GITHUB_SHA)
    python site/outils/sceau.py controler <paquet> <version>   # contrôle d'un paquet téléchargé
    python site/outils/sceau.py a-blanc <paquet>               # essai : clé jetable, rien n'est écrit dans le paquet
"""

import base64, hashlib, json, os, re, shutil, sys, tempfile
from pathlib import Path
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from signer import cle_publique, fiche_signee

OUTILS = Path(__file__).resolve().parent
MISES_A_JOUR = OUTILS.parent.parent / "src" / "coeur" / "mises-a-jour.js"
SANS_SCEAU = OUTILS / "versions-sans-sceau.json"
NOM_SCEAU = "sceau.json"
# Écrit dans le texte signé, et pas seulement à côté : la même clé signe versions.json, et aucune des deux fiches ne doit
# pouvoir passer pour l'autre.
NATURE = "glacis-sceau"


def cles_acceptees():
    """Les clés publiques (base64) dont le sceau est accepté : la liste CLES de src/coeur/mises-a-jour.js."""
    liste = re.search(r"^\s*CLES:\s*\[([^\]]*)\]", MISES_A_JOUR.read_text(encoding="utf-8"), re.M)
    cles = re.findall(r'"([A-Za-z0-9+/=]+)"', liste.group(1)) if liste else []
    if not cles:
        sys.exit("liste CLES introuvable dans src/coeur/mises-a-jour.js : aucun sceau ne peut être contrôlé")
    return cles


def empreintes(dossier):
    """{nom: taille et SHA-256} de chaque fichier du paquet, sauf le sceau lui-même."""
    trouvees = {}
    for fichier in sorted(Path(dossier).iterdir()):
        if fichier.is_symlink() or not fichier.is_file():
            sys.exit(f"{fichier} : un paquet de version ne contient que des fichiers")
        if fichier.name != NOM_SCEAU:
            contenu = fichier.read_bytes()
            trouvees[fichier.name] = {"taille": len(contenu), "sha256": hashlib.sha256(contenu).hexdigest()}
    return trouvees


def sceller(dossier, cle, commit):
    """Écrit sceau.json dans le paquet : version, commit et empreinte de chaque fichier, signés avec la clé privée."""
    dossier = Path(dossier)
    version = json.loads((dossier / "fiche.json").read_text(encoding="utf-8"))["version"]
    contenu = {"nature": NATURE, "version": version, "commit": commit, "fichiers": empreintes(dossier)}
    fiche = fiche_signee(NATURE, json.dumps(contenu, ensure_ascii=False, separators=(",", ":")), cle)
    (dossier / NOM_SCEAU).write_text(json.dumps(fiche, ensure_ascii=False) + "\n", encoding="utf-8")
    return contenu


def lire_sceau(dossier, cles):
    """Le contenu du sceau d'un paquet, une fois sa signature contrôlée ; arrête tout si l'une des clés ne l'a pas signé."""
    fichier = Path(dossier) / NOM_SCEAU
    if not fichier.is_file():
        sys.exit(f"{dossier} : version sans sceau ({NOM_SCEAU} absent) : rien n'est publié")
    try:
        fiche = json.loads(fichier.read_text(encoding="utf-8"))
        texte, signature = fiche["contenu"].encode("utf-8"), base64.b64decode(fiche["signature"], validate=True)
    except (ValueError, KeyError, TypeError, AttributeError):
        sys.exit(f"{fichier} : sceau illisible : rien n'est publié")
    for cle in cles:
        try:
            Ed25519PublicKey.from_public_bytes(base64.b64decode(cle)).verify(signature, texte)
        except InvalidSignature:
            continue
        contenu = json.loads(texte)
        if contenu.get("nature") != NATURE:
            sys.exit(f"{fichier} : cette fiche signée n'est pas un sceau de version : rien n'est publié")
        return contenu
    sys.exit(f"{fichier} : signature du sceau refusée : rien n'est publié")


def comparer(dossier, attendues):
    """Arrête tout si un fichier du paquet manque, est en trop ou n'a pas l'empreinte attendue."""
    presentes = empreintes(dossier)
    ecarts = [f"{nom} manque" for nom in sorted(attendues.keys() - presentes.keys())]
    ecarts += [f"{nom} est en trop" for nom in sorted(presentes.keys() - attendues.keys())]
    ecarts += [
        f"{nom} a changé" for nom in sorted(attendues.keys() & presentes.keys()) if attendues[nom] != presentes[nom]
    ]
    if ecarts:
        sys.exit(f"{dossier} : {', '.join(ecarts)} depuis la publication de cette version : rien n'est publié")


def controler(dossier, version, cles=None):
    """Arrête tout si le paquet n'est pas, au fichier près, celui qui a été publié sous ce numéro. Rend le commit publié
    (None pour une version d'avant le sceau)."""
    anciennes = json.loads(SANS_SCEAU.read_text(encoding="utf-8"))
    if version in anciennes and not (Path(dossier) / NOM_SCEAU).exists():
        comparer(dossier, anciennes[version])
        print(f"{version} : fichiers identiques aux empreintes relevées (version d'avant le sceau)")
        return None
    contenu = lire_sceau(dossier, cles or cles_acceptees())
    if contenu["version"] != version:
        sys.exit(f"{dossier} : le sceau est celui de la version {contenu['version']}, pas de {version} : rien n'est publié")
    comparer(dossier, contenu["fichiers"])
    print(f"{version} : sceau contrôlé ({len(contenu['fichiers'])} fichiers, commit {contenu['commit'][:7]})")
    return contenu["commit"]


def sceller_pour_publier(dossier):
    """Scelle le paquet avec la clé du secret, puis le contrôle comme le feront les publications suivantes."""
    cle_privee, commit = os.environ.get("MAJ_CLE_PRIVEE", "").strip(), os.environ.get("GITHUB_SHA", "")
    if not cle_privee or not commit:
        sys.exit("MAJ_CLE_PRIVEE (secret de l'environnement « publication ») ou GITHUB_SHA absent : rien n'est scellé")
    contenu = sceller(dossier, Ed25519PrivateKey.from_private_bytes(base64.b64decode(cle_privee)), commit)
    controler(dossier, contenu["version"])


def exiger_refus(quoi, dossier, version, cles=None):
    """Arrête l'essai si un contrôle qui devait refuser le paquet l'a accepté."""
    try:
        controler(dossier, version, cles)
    except SystemExit as refus:
        print(f"{quoi} : bien refusé ({refus})")
    else:
        sys.exit(f"{quoi} : accepté, le contrôle du sceau est défaillant")


def a_blanc(dossier):
    """Scelle une copie du paquet avec une clé jetable, la contrôle, puis exige trois refus : la clé jetable face aux
    vraies clés, un autre numéro de version, une page modifiée."""
    with tempfile.TemporaryDirectory() as temporaire:
        copie = Path(temporaire) / "paquet"
        shutil.copytree(dossier, copie)
        cle = Ed25519PrivateKey.generate()
        jetable = [cle_publique(cle)]
        version = sceller(copie, cle, "essai-a-blanc")["version"]
        controler(copie, version, jetable)
        exiger_refus("clé jetable", copie, version)
        exiger_refus("autre version", copie, "0.0.1", jetable)
        (copie / "Glacis.html").write_bytes((copie / "Glacis.html").read_bytes() + b" ")
        exiger_refus("page modifiée", copie, version, jetable)
    print("sceau à blanc : bon")


def main():
    """Lance l'action demandée (voir l'en-tête)."""
    actions = {"sceller": (sceller_pour_publier, 1), "controler": (controler, 2), "a-blanc": (a_blanc, 1)}
    action, *arguments = sys.argv[1:] or [""]
    if action not in actions or len(arguments) != actions[action][1]:
        sys.exit(__doc__)
    actions[action][0](*arguments)


if __name__ == "__main__":
    main()
