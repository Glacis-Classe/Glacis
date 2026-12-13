"""Numéros de version de Glacis (docs/VERSIONS_ET_PUBLICATION.md § 1), commun aux scripts de build/.

Format « versionnage sémantique » : MAJEUR.MINEUR.CORRECTIF, et un suffixe de pré-version pour les essais qui mènent à
une version : « 6.0.0-beta » suivi d'un rang (1, 2, 3…), puis 6.0.0-rc.1 (facultatif) et enfin 6.0.0.
Ordre : 5.2.51 < pré-versions bêta (leur rang se compare comme un nombre : 2 avant 10) < 6.0.0-rc.1 < 6.0.0 = 6.0
< 6.0.1 < pré-versions de 6.1.0.
Le même ordre est codé dans MiseAJour.comparer (src/coeur/mises-a-jour.js) et dans tauri/src-tauri/src/chemins.rs.
"""

import re

# un numéro, tel qu'il s'écrit dans version.js, une fiche ou un nom d'installateur
MOTIF = r"\d+(?:\.\d+)*(?:-[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*)?"
VERSION_JS = re.compile(rf'VERSION_APPLI = "({MOTIF})"')


def decouper(numero):
    """« 6.0.0-rc.1 » → ([6, 0, 0], ["rc", "1"])."""
    base, _, pre = str(numero).strip().split("+")[0].partition("-")
    return [int(x) for x in base.split(".") if x.isdigit()], [x for x in pre.split(".") if x] if pre else []


def cle(numero):
    """Clé de tri : sorted(versions, key=cle) ; cle(a) < cle(b) si a est plus ancienne que b."""
    n, pre = decouper(numero)
    n = tuple(n + [0] * (3 - len(n)))
    while len(n) > 3 and n[-1] == 0:
        n = n[:-1]
    return n, 0 if pre else 1, tuple((0, int(x), "") if x.isdigit() else (1, 0, x) for x in pre)


def trois(numero):
    """Trois nombres, comme le veut Tauri, suffixe gardé : 4.18 → 4.18.0, 6.0-rc.1 → 6.0.0-rc.1."""
    base, sep, pre = str(numero).strip().partition("-")
    n = base.split(".")
    return ".".join(n + ["0"] * (3 - len(n))) + sep + pre


def libelle(numero):
    """Numéro lisible, comme MiseAJour.libelle : « 6.0.0-rc.1 » → « 6.0 · version candidate 1 »."""
    n, pre = decouper(numero)
    court = f"{n[0]}.{n[1] if len(n) > 1 else 0}" if len(n) >= 3 and n[2] == 0 else ".".join(map(str, n))
    if not pre:
        return court
    nom = {"alpha": "préversion", "beta": "bêta", "rc": "version candidate"}.get(pre[0], pre[0])
    return f"{court} · {nom}" + (" " + ".".join(pre[1:]) if pre[1:] else "")


if __name__ == "__main__":
    ordre = [
        "5.2.50",
        "5.2.51",
        "6.0.0-beta.1",
        "6.0.0-beta.2",
        "6.0.0-beta.10",
        "6.0.0-rc.1",
        "6.0.0",
        "6.0.1",
        "6.1.0-beta.1",
    ]
    assert sorted(reversed(ordre), key=cle) == ordre and cle("6.0") == cle("6.0.0") and cle("4.16") == cle("4.16.0")
    assert trois("4.18") == "4.18.0" and trois("6.0-beta.1") == "6.0.0-beta.1" and trois("5.2.51") == "5.2.51"
    assert cle("4.10") > cle("4.9") and libelle("6.0.0-beta.3") == "6.0 · bêta 3" and libelle("5.2.50") == "5.2.50"
    print("numeros.py : ordre et libellés corrects.")
