#!/usr/bin/env python3
"""Couverture des modules par les scénarios (règle : « un module est couvert par au moins un scénario avant sa
restructuration »). Lit tests/carte-scenarios.json (refaite par « tests/cibles.py --tous --carte ») et
écrit docs/COUVERTURE.md ; aucun navigateur n'est lancé.

    python3 tests/couverture.py            écrit docs/COUVERTURE.md
    python3 tests/couverture.py --verifier  rend 1 si docs/COUVERTURE.md n'est plus à jour

Trois catégories de modules JavaScript (build/modules.txt) :
- aucune fonction appelée par aucun scénario, même au démarrage ;
- seulement le démarrage commun (fonctions appelées par au moins 90 % des scénarios) : aucun scénario ne les fait
  travailler en propre ;
- un ou deux scénarios seulement.
Un module sans fonction (données seules : tables, dessins) est signalé comme tel : il n'a rien à parcourir.

La carte ne voit que les scénarios du navigateur. S'y ajoutent (22 novembre 2026) :
- les tests rapides de la logique (tests/logique/*.test.js) : chacun couvre les modules de sa ligne « // couvre: »,
  à défaut ceux de sa ligne « // modules: » (sauf coeur/edition.js, chargé partout) ;
- un scénario qui vérifie un module appelé au démarrage (les fiches de la banque de l'Atelier, construites au
  chargement) le déclare par une ligne « # couvre: atelier/banque-maths.js … ».
"""

import pathlib, re, sys
from carte_des_fonctions import Carte

RACINE = pathlib.Path(__file__).resolve().parent.parent
SORTIE = RACINE / "docs" / "COUVERTURE.md"


def fonctions(texte):
    """Nombre approché de fonctions écrites dans un module (déclarations, flèches, méthodes)."""
    return len(re.findall(r"\bfunction\b|=>|^\s+(?:async\s+)?[A-Za-z_$][\w$]*\s*\([^)]*\)\s*\{", texte, re.M))


def scenarios_par_module(carte):
    """{module: [scénarios]} : ceux qui le font travailler au-delà du démarrage. L'inventaire compte pour un seul."""
    par = {}
    for module, appelants in carte.appelants.items():
        communes = carte.communes(module)
        qui = {nom.split(":")[0] for fonction, noms in appelants.items() if fonction not in communes for nom in noms}
        if qui:
            par[module] = sorted(qui)
    return par


def periode_des_releves(carte):
    """« 27/12/2026 », ou « 20/12/2026 au 27/12/2026 » : chaque scénario garde la date de son propre relevé."""
    dates = sorted({fiche["releve"].split()[0] for fiche in carte.scenarios.values()})
    jours = ["/".join(reversed(date.split("-"))) for date in dates]
    if not jours:
        return "?"
    return jours[0] if len(jours) == 1 else f"{jours[0]} au {jours[-1]}"


def rapport():
    """Le texte de docs/COUVERTURE.md : range chaque module de src/ selon les scénarios (et tests rapides) qui le font travailler."""
    carte = Carte.lire()
    mods = [
        ligne_texte.strip()
        for ligne_texte in (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()
        if ligne_texte.strip().endswith(".js") and not ligne_texte.strip().startswith("#")
    ]
    par = scenarios_par_module(carte)
    declares = {}  # module → tests qui le vérifient (lignes « couvre: », tests rapides)
    for fichier in sorted((RACINE / "tests" / "logique").glob("*.test.js")):
        txt = fichier.read_text(encoding="utf-8")
        for declaration in re.findall(r"^// couvre:(.*)$", txt, re.M):
            for module in declaration.split():
                declares.setdefault(module, []).append("logique/" + fichier.name[:-8])
    for fichier in sorted((RACINE / "tests").glob("*.py")):
        for declaration in re.findall(r"^# couvre:(.*)$", fichier.read_text(encoding="utf-8"), re.M):
            for module in declaration.split():
                declares.setdefault(module, []).append(fichier.stem)
    for module, tests_declares in declares.items():
        par[module] = sorted(set(par.get(module, [])) | set(tests_declares))
    info = {}
    for module in mods:
        texte_du_module = (RACINE / "src" / module).read_text(encoding="utf-8")
        info[module] = (round(len(texte_du_module.encode("utf-8")) / 1024), fonctions(texte_du_module))

    def ligne(module, extra=""):
        kilo_octets, nombre_fonctions = info[module]
        nature = "données seules" if nombre_fonctions == 0 else f"≈ {nombre_fonctions} fonctions"
        return f"| `{module}` | {kilo_octets} Ko | {nature} |{extra}"

    absents = [module for module in mods if module not in carte.appelants and module not in declares]
    commun = [module for module in mods if module in carte.appelants and module not in par]
    faibles = [
        module for module in mods if module not in absents and module not in commun and len(par.get(module, [])) <= 2
    ]
    code = lambda modules: [module for module in modules if info[module][1] > 0]
    avec = {
        nom for fonctions_appelees in carte.appelants.values() for qui in fonctions_appelees.values() for nom in qui
    }
    sans = [nom for nom in carte.scenarios if nom not in avec]
    lignes = [
        "# Couverture des modules par les scénarios",
        "",
        "Fabriqué par `python3 tests/couverture.py` à partir de `tests/carte-scenarios.json` (relevés du "
        f"{periode_des_releves(carte)}) : ne pas modifier à la main. Refaire la carte (`tests/cibles.py --tous --carte`) "
        "puis ce fichier après une suite complète.",
        "",
        "Règle : un module est couvert par au moins un scénario **avant** sa "
        "restructuration. Les modules « données seules » n'ont rien à parcourir. Les tests rapides de la logique "
        "(`tests/logique/`) et les lignes « couvre: » des scénarios comptent aussi (voir l'en-tête de `tests/couverture.py`).",
        "",
        f"**En bref** : {len(mods)} modules JavaScript ; **{len(code(absents))}** modules de code jamais parcourus, "
        f"**{len(code(commun))}** parcourus seulement au démarrage commun, **{len(code(faibles))}** par un ou deux scénarios.",
        "",
        "## 1. Aucune fonction appelée, même au démarrage",
        "",
        "| Module | Taille | Nature |",
        "|---|---|---|",
    ]
    lignes += [ligne(module) for module in absents]
    lignes += [
        "",
        "## 2. Seulement le démarrage commun",
        "",
        "Leurs fonctions sont appelées au chargement de Glacis (par au moins 90 % des scénarios), mais aucun scénario "
        "ne vérifie ce qu'elles font.",
        "",
        "| Module | Taille | Nature |",
        "|---|---|---|",
    ]
    lignes += [ligne(module) for module in commun]
    lignes += [
        "",
        "## 3. Un ou deux scénarios (ou tests rapides, `logique/…`)",
        "",
        "| Module | Taille | Nature | Scénarios |",
        "|---|---|---|---|",
    ]
    lignes += [ligne(module, " " + ", ".join(f"`{n}`" for n in par.get(module, [])) + " |") for module in faibles]
    lignes += [
        "",
        "## Scénarios sans relevé",
        "",
        "Ils n'ouvrent pas la page de façon suivie par la carte : " + ", ".join(f"`{n}`" for n in sans) + ".",
        "",
    ]
    return "\n".join(lignes)


if __name__ == "__main__":
    texte = rapport()
    if "--verifier" in sys.argv:
        a_jour = SORTIE.exists() and SORTIE.read_text(encoding="utf-8") == texte
        print(
            "docs/COUVERTURE.md à jour."
            if a_jour
            else "docs/COUVERTURE.md n'est plus à jour : python3 tests/couverture.py"
        )
        sys.exit(0 if a_jour else 1)
    SORTIE.write_text(texte, encoding="utf-8")
    print(texte.split("\n")[8])
