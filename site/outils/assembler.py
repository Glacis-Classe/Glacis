"""Range dans site/ les paquets des versions publiées (un par canal), comme outils/signer.py les attend :

    stable/Glacis.html (ouverte en ligne) et stable/Glacis.txt (les mêmes octets, à télécharger : voir PAGE_A_TELECHARGER
        dans outils/regles.py), entrees/stable.json, appli/latest.json et appli/Glacis_<v>_x64-setup.exe (avec, pour Linux,
        Glacis_<v>_amd64.deb et .AppImage quand la version les a), essayer/
    essai/Glacis.html et essai/Glacis.txt, entrees/essai.json, appli/essai/latest.json et appli/essai/Glacis_<v>_x64-setup-essai.exe
        (et les paquets Linux « -essai »)

    python site/outils/assembler.py [--a-blanc] <paquet> [<paquet>]

Chaque paquet est un dossier écrit par outils/paquet.py (ou téléchargé d'une Release par outils/releases.py). Son canal
se lit dans son numéro : une pré-version va sur le canal d'essai. La version en ligne (essayer/) est celle de la version la plus
récente qui en a une : les bêtas publiées avant la 6.2.0-beta.3 n'en ont pas. Tant que le dépôt en est à cette même version, la
liste de son tutoriel vivant vient du dépôt : une phrase corrigée est en ligne dès que le site est republié, sans nouvelle
version.
Ces dossiers sont fabriqués : ignorés par Git, refaits à chaque publication.

L'essai suit la stable : quand l'application stable est au moins aussi récente que celle d'essai, appli/essai/latest.json
annonce l'installateur stable (même fiche signée), et personne ne reste sur une ancienne version d'essai.
Avant tout rangement, chaque paquet est contrôlé avec son sceau (outils/sceau.py), sauf --a-blanc.
Contrôle final : chaque latest.json a ses paquets à côté de lui et leurs signatures (sauf --a-blanc, pour les essais
de la branche de travail, où rien n'est signé).
"""

import json, shutil, sys, zipfile
from pathlib import Path
from paquet import version_du_code
from regles import DOSSIER_APPLI, EXTENSIONS_PAQUETS, LIMITE_FICHIER_SITE, PAGE_A_TELECHARGER, canal_de, ordre_version
from sceau import controler as controler_le_sceau

SITE = Path(__file__).resolve().parent.parent
TUTORIEL_VIVANT = SITE.parent / "classe-de-demonstration" / "tutoriel-vivant.json"
ARCHIVE_EN_LIGNE = "essayer.zip"
FABRIQUES = ("stable", "essai", "essayer", "entrees", "appli", "_site")


def lire_paquet(dossier):
    """La fiche, la fiche de l'application et le canal d'un paquet ; arrêt si un fichier attendu manque."""
    dossier = Path(dossier)
    for nom in ("Glacis.html", "fiche.json", "latest.json"):
        if not (dossier / nom).is_file():
            sys.exit(f"{dossier} : {nom} absent (ce n'est pas un paquet de version)")
    fiche = json.loads((dossier / "fiche.json").read_text(encoding="utf-8"))
    fiche_appli = json.loads((dossier / "latest.json").read_text(encoding="utf-8"))
    if fiche["version"] != fiche_appli["version"]:
        sys.exit(f"{dossier} : fiche en {fiche['version']}, application en {fiche_appli['version']}")
    return fiche, fiche_appli, canal_de(fiche["version"])


def ranger(dossier, fiche, fiche_appli, canal):
    """Page, fiche du canal et application, à leur place dans site/."""
    (SITE / canal).mkdir()
    for nom in ("Glacis.html", PAGE_A_TELECHARGER):
        shutil.copyfile(dossier / "Glacis.html", SITE / canal / nom)
    fiche["fichiers"]["classe"]["url"] = f"{canal}/{PAGE_A_TELECHARGER}"
    (SITE / "entrees").mkdir(exist_ok=True)
    (SITE / "entrees" / f"{canal}.json").write_text(
        json.dumps(fiche, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    appli = SITE / "appli" / DOSSIER_APPLI[canal]
    appli.mkdir(parents=True, exist_ok=True)
    noms = []
    for nom_plateforme, plateforme in list(fiche_appli["platforms"].items()):
        nom = plateforme["url"].rsplit("/", 1)[-1]
        if not (dossier / nom).is_file():
            sys.exit(f"{dossier} : paquet {nom} absent")
        taille = (dossier / nom).stat().st_size
        if taille > LIMITE_FICHIER_SITE:
            # trop gros pour Cloudflare Pages : il reste dans la Release, et latest.json du site ne l'annonce pas
            if nom_plateforme == "windows-x86_64":
                sys.exit(f"{dossier} : l'installateur Windows ({taille} octets) dépasse la limite du site")
            print(
                f"{canal} : {nom} ({taille / 1048576:.1f} Mio) reste dans la Release, hors du site (limite {LIMITE_FICHIER_SITE // 1048576} Mio)"
            )
            del fiche_appli["platforms"][nom_plateforme]
            continue
        shutil.copyfile(dossier / nom, appli / nom)
        noms.append(nom)
    (appli / "latest.json").write_text(json.dumps(fiche_appli, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{canal} : {fiche['version']} rangée (page, fiche, {', '.join(noms)})")


def ranger_la_version_en_ligne(paquets):
    """essayer/ : la version en ligne du paquet le plus récent qui en a une (voir l'en-tête) ; une stable en a toujours une.
    `paquets` : le dossier et le numéro de chacun."""
    avec = []
    for dossier, version in paquets:
        if (dossier / ARCHIVE_EN_LIGNE).is_file():
            avec.append((dossier, version))
        elif canal_de(version) == "stable":
            sys.exit(f"{dossier} : {ARCHIVE_EN_LIGNE} absent (la version stable publie la version en ligne)")
    if not avec:
        return
    dossier, version = max(avec, key=lambda paquet: ordre_version(paquet[1]))
    with zipfile.ZipFile(dossier / ARCHIVE_EN_LIGNE) as archive:
        archive.extractall(SITE / "essayer")
    if version == version_du_code():  # une liste plus récente citerait des boutons que la page n'a pas
        shutil.copyfile(TUTORIEL_VIVANT, SITE / "essayer" / TUTORIEL_VIVANT.name)
    print(f"essayer/ : version en ligne de la {version}")


def essai_suit_stable():
    """appli/essai/latest.json annonce l'installateur stable quand celui-ci est au moins aussi récent (voir l'en-tête)."""
    fiche_stable, fiche_essai = SITE / "appli" / "latest.json", SITE / "appli" / "essai" / "latest.json"
    if not fiche_stable.exists():
        return
    version = json.loads(fiche_stable.read_text(encoding="utf-8"))["version"]
    essai = json.loads(fiche_essai.read_text(encoding="utf-8"))["version"] if fiche_essai.exists() else None
    if essai is not None and ordre_version(essai) > ordre_version(version):
        return
    if essai is not None:  # l'ancien installateur d'essai n'est plus annoncé : il n'est plus publié
        for motif in EXTENSIONS_PAQUETS:
            for ancien in fiche_essai.parent.glob(motif):
                ancien.unlink()
    fiche_essai.parent.mkdir(exist_ok=True)
    shutil.copyfile(fiche_stable, fiche_essai)
    print(
        f"appli/essai/latest.json : annonce la version stable {version}"
        + (f" (essai {essai} dépassé)" if essai else "")
    )


def controler(signe=True):
    """Chaque latest.json de appli/ a tous ses paquets (et, sauf essai à blanc, leur signature)."""
    for fichier in sorted((SITE / "appli").rglob("latest.json")):
        fiche_appli = json.loads(fichier.read_text(encoding="utf-8"))
        if "windows-x86_64" not in fiche_appli["platforms"]:
            sys.exit(f"{fichier.relative_to(SITE)} : l'installateur Windows manque")
        for nom_plateforme, plateforme in fiche_appli["platforms"].items():
            nom = plateforme["url"].rsplit("/", 1)[-1]
            sous = plateforme["url"].split("/appli/", 1)[1].rsplit("/", 1)
            paquet = SITE / "appli" / (sous[0] if len(sous) == 2 else "") / nom
            if not paquet.is_file():
                sys.exit(f"{fichier.relative_to(SITE)} annonce {nom}, absent de site/appli/")
            if signe and not plateforme["signature"]:
                sys.exit(f"{fichier.relative_to(SITE)} : {nom_plateforme} non signé")
            print(f"{fichier.relative_to(SITE)} : {fiche_appli['version']} -> {nom} ({paquet.stat().st_size} octets)")


def main():
    """Contrôle le sceau de chaque paquet, vide les dossiers fabriqués, range, applique « l'essai suit la stable », contrôle."""
    a_blanc = "--a-blanc" in sys.argv
    paquets = [Path(x) for x in sys.argv[1:] if x != "--a-blanc"]
    if not paquets:
        sys.exit(__doc__)
    lus = [(dossier, *lire_paquet(dossier)) for dossier in paquets]
    if not a_blanc:
        for dossier, fiche, *_ in lus:
            controler_le_sceau(dossier, fiche["version"])
    canaux = [canal for *_, canal in lus]
    if len(set(canaux)) != len(canaux):
        sys.exit(f"deux paquets pour le même canal : {canaux}")
    for nom in FABRIQUES:
        shutil.rmtree(SITE / nom, ignore_errors=True)
    for dossier, fiche, fiche_appli, canal in lus:
        ranger(dossier, fiche, fiche_appli, canal)
    ranger_la_version_en_ligne([(dossier, fiche["version"]) for dossier, fiche, *_ in lus])
    essai_suit_stable()
    controler(signe=not a_blanc)


if __name__ == "__main__":
    main()
