"""Signe les paquets de l'application d'un paquet de version (outils/paquet.py) : l'installateur Windows et, quand la
version les a, le .deb et l'AppImage de Linux. La signature (Minisign, pour le module de mise à jour de Tauri) est
écrite dans le latest.json du paquet, plateforme par plateforme. L'application refuse un paquet dont la signature ne
correspond pas à sa clé publique.

La clé privée vient seulement du secret TAURI_SIGNING_PRIVATE_KEY, son mot de passe du secret
TAURI_SIGNING_PRIVATE_KEY_PASSWORD : jamais d'un fichier.

Chaîne de signature :
  · l'outil (Tauri) est installé AVANT que la clé soit dans l'environnement, depuis site/outils/signature/ (version et
    empreintes fixées par package-lock.json, « npm ci --ignore-scripts ») : plus rien n'est téléchargé au moment de
    signer, et aucun script d'installation ne tourne ;
  · chaque signature est revérifiée ici comme le fait l'application (minisign-verify dans installer_paquet) : clé
    publique CLE_MAJ de tauri/src-tauri/src/lib.rs, signature du paquet, signature du commentaire, nom et version du
    fichier signé ; une signature que l'application refuserait n'est jamais publiée. Le nom signé donne aussi le format
    du paquet (.exe, .deb, .AppImage) : l'application n'installe que le format sous lequel elle a été installée.

    python site/outils/signer-appli.py <paquet>              # publication (secret TAURI_SIGNING_PRIVATE_KEY)
    python site/outils/signer-appli.py --a-blanc <paquet>    # essai : clé jetable, rien n'est écrit
"""

import base64, hashlib, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

ICI = Path(__file__).resolve().parent.parent
RACINE = ICI.parent
OUTILS = ICI / "outils" / "signature"
LIB_RS = RACINE / "tauri" / "src-tauri" / "src" / "lib.rs"


def outil():
    """L'outil installé par « npm ci » dans outils/signature/, à la version fixée par son package-lock.json."""
    lot = json.loads((OUTILS / "package-lock.json").read_text(encoding="utf-8"))
    attendue = lot["packages"]["node_modules/@tauri-apps/cli"]["version"]
    exe = OUTILS / "node_modules" / ".bin" / ("tauri.cmd" if os.name == "nt" else "tauri")
    if not exe.exists():
        sys.exit("outil de signature absent : « npm ci --ignore-scripts » dans site/outils/signature/ d'abord")
    version = subprocess.run([str(exe), "--version"], capture_output=True, text=True, check=True).stdout.split()[-1]
    if version != attendue:
        sys.exit(f"outil de signature en {version}, {attendue} attendue (site/outils/signature/package-lock.json)")
    return str(exe)


def lignes(b64):
    """Lignes du texte d'une clé ou d'une signature Minisign, que Tauri écrit encodé en base64."""
    return base64.b64decode(b64.strip()).decode("utf-8").splitlines()


def cle_application():
    """Clé publique CLE_MAJ écrite dans le code Rust de l'application (celle avec laquelle elle vérifie)."""
    correspondance = re.search(r'const CLE_MAJ: &str = "([A-Za-z0-9+/=]+)";', LIB_RS.read_text(encoding="utf-8"))
    if not correspondance:
        sys.exit("clé publique CLE_MAJ introuvable dans tauri/src-tauri/src/lib.rs")
    return correspondance.group(1)


def cles_acceptees():
    """CLE_MAJ de l'application, plus, pendant un changement de clé seulement, l'ancienne clé publique (celle des
    applications déjà installées, qui vérifient la mise à jour) écrite dans site/outils/cle-precedente.txt."""
    fichier = ICI / "outils" / "cle-precedente.txt"
    return [cle_application()] + ([fichier.read_text(encoding="utf-8").strip()] if fichier.exists() else [])


def verifier_une(exe, signature, cles, version):
    """La signature passe le contrôle avec l'une des clés acceptées ; sinon, l'erreur de la première clé est levée."""
    erreur = None
    for cle in cles:
        try:
            return verifier(exe, signature, cle, version)
        except ValueError as e:
            erreur = erreur or e
    raise erreur


def verifier(exe, signature, cle, version):
    """Même contrôle que l'application : minisign (Ed25519 ; « ED » = empreinte BLAKE2b-512 du fichier), puis
    signature du commentaire de confiance, qui doit nommer ce fichier ; version du nom = version annoncée."""
    k = base64.b64decode(lignes(cle)[1])
    sig = lignes(signature)
    if len(sig) < 4 or not sig[2].startswith("trusted comment: "):
        raise ValueError("signature mal formée")
    signature_brute, empreinte_brute = base64.b64decode(sig[1]), base64.b64decode(sig[3])
    if k[:2] != b"Ed" or len(k) != 42 or len(signature_brute) != 74 or len(empreinte_brute) != 64:
        raise ValueError("clé ou signature mal formée")
    if signature_brute[2:10] != k[2:10]:
        raise ValueError("signée avec une autre clé que celle de l'application")
    pub = Ed25519PublicKey.from_public_bytes(k[10:])
    octets = exe.read_bytes()
    if signature_brute[:2] == b"ED":
        octets = hashlib.blake2b(octets).digest()
    elif signature_brute[:2] != b"Ed":
        raise ValueError("algorithme de signature inconnu")
    commentaire = sig[2][len("trusted comment: ") :]
    try:
        pub.verify(signature_brute[10:], octets)
        pub.verify(empreinte_brute, signature_brute[10:] + commentaire.encode("utf-8"))
    except InvalidSignature:
        raise ValueError("signature invalide") from None
    if f"file:{exe.name}" not in commentaire.split("\t"):
        raise ValueError(f"commentaire signé sans le nom {exe.name}")
    correspondance = re.search(
        r"_(\d+(?:\.\d+)*(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?)_", exe.name
    )  # 5.2.51, 6.0.0-rc.1
    if not correspondance or correspondance.group(1) != version:
        raise ValueError(
            f"version du fichier signé ({correspondance and correspondance.group(1)}) différente de {version}"
        )


def paquets(fiche):
    """Les paquets annoncés par le latest.json d'un paquet de version, posés à côté de lui : la fiche et une liste de
    (plateforme, fichier). L'installateur Windows est obligatoire ; les paquets Linux le sont s'ils sont annoncés."""
    fiche_appli = json.loads(fiche.read_text(encoding="utf-8"))
    if "windows-x86_64" not in fiche_appli["platforms"]:
        sys.exit("installateur Windows absent du latest.json : rien n'est signé")
    trouves = []
    for plateforme, annonce in fiche_appli["platforms"].items():
        fichier = fiche.parent / annonce["url"].rsplit("/", 1)[-1]
        if not fichier.is_file():
            sys.exit(f"{fichier.name} manquant dans {fiche.parent}")
        trouves.append((plateforme, fichier))
    return fiche_appli, trouves


def signer_un(tauri, fichier, env):
    """La signature Minisign du fichier, telle que l'outil de Tauri l'écrit (fichier .sig lu puis supprimé)."""
    subprocess.run([tauri, "signer", "sign", str(fichier)], check=True, env=env)
    sigf = fichier.parent / (fichier.name + ".sig")
    try:
        return sigf.read_text(encoding="utf-8").strip()
    finally:
        sigf.unlink()


def signer(fiche, tauri, env, cles, ecrire=True):
    """Signe chaque paquet du latest.json, revérifie sa signature, l'écrit dans latest.json si `ecrire`. Rien n'est
    écrit tant qu'un paquet n'est pas signé et vérifié."""
    fiche_appli, trouves = paquets(fiche)
    signatures = {}
    for plateforme, fichier in trouves:
        signature = signer_un(tauri, fichier, env)
        try:
            verifier_une(fichier, signature, cles, fiche_appli["version"])
        except ValueError as e:
            sys.exit(f"{fichier.name} : {e} : rien n'est publié")
        print(f"{fichier.name} signé, signature vérifiée comme dans l'application")
        signatures[plateforme] = signature
    if ecrire:
        for plateforme, signature in signatures.items():
            fiche_appli["platforms"][plateforme]["signature"] = signature
        fiche.write_text(json.dumps(fiche_appli, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def a_blanc(tauri, fiche):
    """Toute la chaîne (outil installé, signature, contrôle) avec une clé jetable ; le contrôle doit aussi refuser
    cette signature avec la vraie clé de l'application. Rien n'est écrit dans le paquet."""
    with tempfile.TemporaryDirectory() as dossier_temporaire:
        k = Path(dossier_temporaire) / "jetable.key"
        subprocess.run([tauri, "signer", "generate", "--ci", "-p", "", "-w", str(k)], check=True, capture_output=True)
        env = {
            **os.environ,
            "TAURI_SIGNING_PRIVATE_KEY": k.read_text(encoding="utf-8").strip(),
            "TAURI_SIGNING_PRIVATE_KEY_PASSWORD": "",
        }
        jetable = (Path(dossier_temporaire) / "jetable.key.pub").read_text(encoding="utf-8").strip()
        signer(fiche, tauri, env, [jetable], ecrire=False)
        fiche_appli, trouves = paquets(fiche)
        for _, fichier in trouves:
            signature = signer_un(tauri, fichier, env)
            try:
                verifier_une(fichier, signature, cles_acceptees(), fiche_appli["version"])
            except ValueError:
                print(f"{fichier.name} : clé jetable bien refusée par la clé de l'application")
            else:
                sys.exit("une signature de clé jetable passe le contrôle : contrôle défaillant")
    print("chaîne de signature à blanc : bonne")


def main():
    """Publication : signe et revérifie chaque paquet de l'application ; --a-blanc : la même chaîne avec une clé jetable."""
    arguments = [x for x in sys.argv[1:] if x != "--a-blanc"]
    if len(arguments) != 1:
        sys.exit(__doc__)
    fiche = Path(arguments[0]) / "latest.json"
    if not fiche.is_file():
        sys.exit(f"{fiche} absent : ce n'est pas un paquet de version (site/outils/paquet.py)")
    tauri = outil()
    if "--a-blanc" in sys.argv:
        return a_blanc(tauri, fiche)
    if not os.environ.get("TAURI_SIGNING_PRIVATE_KEY"):
        sys.exit("secret TAURI_SIGNING_PRIVATE_KEY absent : l'application ne peut pas être publiée")
    env = {**os.environ, "TAURI_SIGNING_PRIVATE_KEY_PASSWORD": os.environ.get("TAURI_SIGNING_PRIVATE_KEY_PASSWORD", "")}
    signer(fiche, tauri, env, cles_acceptees())


if __name__ == "__main__":
    main()
