"""Prépare une appli HTML pour le Store des applis de Glacis (dépôt public « ma-classe-versions »).

    python build/publier-applis.py <dossier de l'appli> <dossier du dépôt ma-classe-versions> [--canal stable|essai]
    python build/publier-applis.py --retirer <id> <dossier du dépôt ma-classe-versions> [--canal stable|essai]

L'appli est un dossier avec une page HTML et un « appli.json » qui donne au moins son nom et sa version :
    {"id":"mon-appli", "nom":"Mon appli", "version":"1.2.0", "description":"…", "couleur":"#7048c2",
     "icone":"icone.png", "notes":["…"], "maClasseMin":"5.2.5", "entree":"index.html"}
(« id » : à défaut, le nom du dossier ; c'est aussi le nom du dossier installé dans « Glacis/Applis »).

Écrit <dépôt>/applis/paquets/<id>-<version>.zip (tout le dossier SAUF « donnees », les fichiers et dossiers cachés et
« __pycache__ » ; zip reproductible : même contenu, même empreinte) et la partie <canal> de
<dépôt>/applis/entrees/<id>.json (version, date, notes, empreinte SHA-256, taille ; icône intégrée, 64 Ko au plus).
Les anciens paquets de l'appli que plus aucun canal n'annonce sont retirés.
La signature n'est PAS faite ici : le dépôt public signe le catalogue (applis.json) avec la clé des mises à jour,
puis le publie. Le paquet est public : n'y mettre que du contenu dont l'auteur possède les droits, sans donnée d'élève.
Canal « stable » : seulement sur une décision explicite du responsable du projet ; « essai » : règle permanente des essais.
"""

import base64, hashlib, io, json, re, sys, unicodedata, zipfile
from datetime import date
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
MAX_FICHIERS, MAX_OCTETS, MAX_ICONE = 2000, 200 * 1024 * 1024, 64 * 1024
MIME = {
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}
DATE_ZIP = (1980, 1, 1, 0, 0, 0)


def ident(texte):
    texte_ascii = unicodedata.normalize("NFD", texte).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", texte_ascii).strip("-")[:41]


def version_ok(numero):
    return isinstance(numero, str) and re.fullmatch(r"\d+(\.\d+){0,3}", numero)


def fichiers_du_paquet(dossier):
    """Chemins relatifs (avec « / ») mis dans le paquet, triés."""
    out = []
    for chemin in sorted(dossier.rglob("*")):
        rel = chemin.relative_to(dossier).parts
        if any(x.startswith(".") or x == "__pycache__" for x in rel) or rel[0].lower() == "donnees":
            continue
        if chemin.is_symlink():
            sys.exit(f"{'/'.join(rel)} : lien symbolique refusé")
        if chemin.is_file():
            if any(re.search(r'[\\:*?"<>|\x00-\x1f]', x) for x in rel):
                sys.exit(f"{'/'.join(rel)} : nom de fichier refusé par Windows")
            out.append("/".join(rel))
    return out


def paquet(dossier, noms):
    """Zip reproductible (dates fixes, ordre trié, compression « deflate »)."""
    tampon, total = io.BytesIO(), 0
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for n in noms:
            octets = (dossier / n).read_bytes()
            total += len(octets)
            if total > MAX_OCTETS:
                sys.exit("appli trop lourde (200 Mo au plus)")
            info = zipfile.ZipInfo(n, DATE_ZIP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, octets)
    return tampon.getvalue()


def icone(dossier, fiche, noms):
    """L'icône du paquet en adresse « data: » (celle de la fiche, sinon icone.png, icone.svg…), ou « » s'il n'y en a pas."""
    candidats = [fiche.get("icone")] + [f"icone{e}" for e in MIME] + ["icon.png", "icon.svg"]
    n = next((candidat for candidat in candidats if isinstance(candidat, str) and candidat in noms), None)
    if not n:
        return ""
    octets = (dossier / n).read_bytes()
    if len(octets) > MAX_ICONE:
        sys.exit(f"icône {n} trop lourde ({len(octets) // 1024} Ko ; 64 Ko au plus pour le catalogue)")
    return f"data:{MIME.get(Path(n).suffix.lower(), 'image/png')};base64," + base64.b64encode(octets).decode()


def lire_entree(chemin, id_):
    return json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else {"id": id_, "canaux": {}}


def ranger(depot, id_, entree):
    """Écrit l'entrée (ou la retire si plus aucun canal) et efface les paquets de l'appli que plus rien n'annonce."""
    ent = depot / "applis" / "entrees" / f"{id_}.json"
    gardes = {canal_publie["fichier"]["url"] for canal_publie in entree["canaux"].values()}
    if entree["canaux"]:
        ent.parent.mkdir(parents=True, exist_ok=True)
        ent.write_text(json.dumps(entree, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    elif ent.exists():
        ent.unlink()
    for fichier_paquet in (depot / "applis" / "paquets").glob(f"{id_}-*.zip"):
        if f"applis/paquets/{fichier_paquet.name}" not in gardes:
            fichier_paquet.unlink()
            print(f"  ancien paquet retiré : {fichier_paquet.name}")


def publier(dossier, depot, canal):
    """Contrôle la fiche, fabrique le paquet zip et met à jour l'entrée de l'appli pour ce canal dans le dépôt public."""
    if not dossier.is_dir():
        sys.exit(f"{dossier} n'est pas un dossier")
    # la fiche appli.json : au moins un nom et une version
    try:
        fiche = json.loads((dossier / "appli.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        sys.exit("appli.json manquant (au moins « nom » et « version »)")
    # l'identifiant : « id » de la fiche, sinon le nom du dossier, mis en forme par ident() puis contrôlé
    id_ = ident(str(fiche.get("id") or dossier.name))
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", id_):
        sys.exit(f"identifiant d'appli invalide : {id_!r}")
    numero_de_version = fiche.get("version")
    if not version_ok(numero_de_version):
        sys.exit("appli.json : « version » attendue, par exemple « 1.0.0 »")
    if not isinstance(fiche.get("nom"), str) or not fiche["nom"].strip():
        sys.exit("appli.json : « nom » attendu")
    if fiche.get("maClasseMin") and not version_ok(fiche["maClasseMin"]):
        sys.exit("appli.json : « maClasseMin » invalide")
    # le contenu du paquet : tout le dossier sauf « donnees », les fichiers cachés et __pycache__
    noms = fichiers_du_paquet(dossier)
    if len(noms) > MAX_FICHIERS:
        sys.exit(f"trop de fichiers ({len(noms)} ; {MAX_FICHIERS} au plus)")
    # la page d'entrée : celle de la fiche, sinon index.html, sinon la première page HTML à la racine
    entree_page = (
        fiche.get("entree")
        if fiche.get("entree") in noms
        else next((n for n in noms if re.fullmatch(r"index\.html?", n, re.I)), None)
        or next((n for n in noms if "/" not in n and re.search(r"\.html?$", n, re.I)), None)
    )
    if not entree_page:
        sys.exit("aucune page HTML à la racine de l'appli")
    # le zip est reproductible : même contenu, même empreinte
    archive = paquet(dossier, noms)
    sha = hashlib.sha256(archive).hexdigest()
    url = f"applis/paquets/{id_}-{numero_de_version}.zip"
    cible = depot / url
    # une version déjà publiée ne change plus : un autre contenu sous la même version est refusé
    if cible.exists() and hashlib.sha256(cible.read_bytes()).hexdigest() != sha:
        sys.exit(
            f"{cible.name} existe déjà avec un autre contenu : une version publiée ne change plus, augmenter « version » dans appli.json"
        )
    cible.parent.mkdir(parents=True, exist_ok=True)
    cible.write_bytes(archive)
    # la partie du canal choisi est mise à jour dans l'entrée de l'appli, les autres canaux sont gardés
    ent = depot / "applis" / "entrees" / f"{id_}.json"
    entree = {
        "id": id_,
        "nom": fiche["nom"].strip()[:60],
        "description": str(fiche.get("description", "")).strip()[:200],
        "couleur": fiche["couleur"] if re.fullmatch(r"#[0-9a-fA-F]{6}", str(fiche.get("couleur", ""))) else "",
        "icone": icone(dossier, fiche, noms),
        "canaux": lire_entree(ent, id_).get("canaux", {}),
    }
    entree_du_canal = {
        "version": numero_de_version,
        "date": date.today().isoformat(),
        "notes": [str(x)[:300] for x in fiche.get("notes", [])][:20],
        "fichier": {"url": url, "taille": len(archive), "sha256": sha},
    }
    if fiche.get("maClasseMin"):
        entree_du_canal["maClasseMin"] = fiche["maClasseMin"]
    entree["canaux"][canal] = entree_du_canal
    ranger(depot, id_, entree)
    print(
        f"Appli « {entree['nom']} » ({id_}) {numero_de_version} prête sur le canal {canal} : {len(noms)} fichiers, paquet de {len(archive) // 1024} Ko.\n"
        "Pousser le dépôt public : il signe le catalogue applis.json et le publie."
    )


def retirer(id_, depot, canal):
    """Retire l'appli du canal dans le catalogue du dépôt public (et ses paquets que plus rien n'annonce)."""
    ent = depot / "applis" / "entrees" / f"{id_}.json"
    if not ent.exists():
        sys.exit(f"aucune appli « {id_} » dans le catalogue")
    entree = lire_entree(ent, id_)
    if not entree["canaux"].pop(canal, None):
        sys.exit(f"« {id_} » n'est pas publiée sur le canal {canal}")
    ranger(depot, id_, entree)
    print(f"Appli « {id_} » retirée du canal {canal}.")


def main():
    """Lit les arguments : publier un dossier d'appli, ou --retirer un identifiant ; --canal stable ou essai."""
    arguments = [argument for argument in sys.argv[1:]]
    canal = "stable"
    if "--canal" in arguments:
        i = arguments.index("--canal")
        canal = arguments[i + 1]
        del arguments[i : i + 2]
    if canal not in ("stable", "essai"):
        sys.exit("canal : stable ou essai")
    if arguments[:1] == ["--retirer"] and len(arguments) == 3:
        return retirer(arguments[1], Path(arguments[2]).resolve(), canal)
    if len(arguments) != 2:
        sys.exit(__doc__)
    publier(Path(arguments[0]).resolve(), Path(arguments[1]).resolve(), canal)


if __name__ == "__main__":
    main()
