"""Le choix des scénarios (tests/choix.py) et la carte (tests/carte_des_fonctions.py), sans navigateur : dans un dépôt
minuscule, chaque sorte de changement désigne les bons scénarios ; un scénario en échec garde son relevé ; le code qui
bouge ne périme pas la carte. Dernière ligne : « erreurs: aucune » (critère de tests/tout.py)."""

import functools, json, pathlib, re, subprocess, sys, tempfile

import carte_des_fonctions, choix
from carte_des_fonctions import Carte

RACINE = pathlib.Path(__file__).resolve().parent.parent
erreurs = []
PAGE = """/* Un module d'essai. */
import { bas } from "./bas.js";

const DELAI = 5;

const Page = {
  ouvrir(jour) {
    return bas(jour) + DELAI;
  },
  fermer() {
    return [1, 2].map((nombre) => nombre + 1);
  },
  jamais() {
    return 0;
  },
  demarrer() {
    return 1;
  }
};

export { Page };
"""
# Un inventaire minuscule : comme le vrai, il lit un module de src/ au moment où on le charge
INVENTAIRE = """import pathlib

MODULE = (pathlib.Path(__file__).resolve().parent.parent / "src" / "z" / "bas.js").read_text(encoding="utf-8")
ECRANS = {f"e{numero}": "un geste" for numero in range(5)}
FONCTIONS = [{"id": f"e{numero}.aide", "ecran": f"e{numero}"} for numero in range(5)]
"""
REFERENCE = {f"e{numero}.aide": 5 for numero in range(5)}
SOCLE = set(choix.SOCLE)
ECRANS = [f"inventaire:e{numero}" for numero in range(5)]
SUITE = [*choix.SOCLE, "inventaire", *choix.SCENARIOS_DES_CONTROLES[1:], "garde_choix", "a", "b", "c", "long"]


def attendre(titre, obtenu, attendu):
    """Note et montre une vérification."""
    if obtenu != attendu:
        erreurs.append(titre)
        print(f"ERR {titre} : {obtenu} au lieu de {attendu}")
    else:
        print("✓ " + titre)


def carte_d_essai():
    """a et b ouvrent la page, c la ferme, long fait tout ; tous la démarrent ; un seul écran la ferme, cinq l'ouvrent."""
    navigateur = {"a", "b", "c", "long"}
    durees = {nom: 10 for nom in [*SUITE, *ECRANS] if nom != "inventaire"} | {"long": 500}
    fonctions = {
        "Page.ouvrir": {"a", "b", "long", *ECRANS},
        "Page.fermer": {"c", "long", ECRANS[0]},
        "Page.fermer/map()": {"c", "long", ECRANS[0]},
        "Page.demarrer": navigateur | set(ECRANS),
    }
    return Carte(
        {nom: {"duree": duree, "releve": "essai"} for nom, duree in durees.items()},
        {"z/page.js": fonctions, "z/bas.js": {"bas": {"a", "long"}}},
    )


def git(depot, *arguments):
    """Une commande Git dans le dépôt d'essai, sous une identité d'essai et sans les crochets de l'atelier."""
    identite = ["-c", "user.name=Essai", "-c", "user.email=essai@exemple.fr", "-c", "core.hooksPath=/dev/null"]
    subprocess.run(["git", *identite, *arguments], cwd=depot, check=True, capture_output=True)


def choisis_dans(depot, fichier, texte, carte=None):
    """Les scénarios choisis (sans le socle) quand ce fichier prend ce texte."""
    cible = depot / fichier
    avant = cible.read_text(encoding="utf-8") if cible.exists() else None
    cible.parent.mkdir(parents=True, exist_ok=True)
    cible.write_text(texte, encoding="utf-8")
    raisons, _ = choix.choisir([fichier], carte or carte_d_essai(), SUITE, "HEAD")
    cible.unlink() if avant is None else cible.write_text(avant, encoding="utf-8")
    return set(raisons) - SOCLE


def essayer_les_changements(depot):
    """Un changement à la fois, comparé au dernier commit, puis annulé."""
    choisis = functools.partial(choisis_dans, depot)

    # une ligne d'un module : la fonction qui la contient décide
    module = "src/z/page.js"
    ouvrir_change = PAGE.replace("bas(jour) + DELAI", "bas(jour) - DELAI")
    attendre(
        "fonction changée : ses scénarios, pas les écrans du code commun",
        choisis(module, ouvrir_change),
        {"a", "b", "long"},
    )
    attendre(
        "fonction d'un seul écran : l'écran aussi",
        choisis(module, PAGE.replace("nombre + 1", "nombre + 2")),
        {"c", "long", ECRANS[0]},
    )
    attendre(
        "commentaire seul : le socle", choisis(module, PAGE.replace("const DELAI", "// un mot\nconst DELAI")), set()
    )
    fermer_type = PAGE.replace("return [1, 2]", "/** @type {any} */ (this).total = 3;\n    return [1, 2]")
    attendre("code derrière un commentaire de type : du code", choisis(module, fermer_type), {"c", "long", ECRANS[0]})
    attendre(
        "commentaire de deux lignes sans étoile : le socle",
        choisis(module, PAGE.replace("const DELAI", "/* un mot\n   et un autre */\nconst DELAI")),
        set(),
    )
    attendre("constante : le groupe réduit du module", choisis(module, PAGE.replace("= 5", "= 6")), {"a", "c"})
    attendre(
        "fonction que rien n'appelle : le groupe réduit",
        choisis(module, PAGE.replace("return 0", "return 9")),
        {"a", "c"},
    )
    attendre("démarrage commun : le groupe réduit", choisis(module, PAGE.replace("return 1;", "return 2;")), {"a", "c"})
    attendre("module qui ne se lit plus : le groupe réduit", choisis(module, PAGE + "}}"), {"a", "c"})
    # les autres fichiers : types, contrôles, documentation, fabrication
    attendre("types seuls : les contrôles", choisis("src/z/page.d.ts", "export type Jour = string;\n"), set())
    attendre(
        "plafond resserré : les contrôles",
        choisis("build/plafonds.json", "{}\n"),
        set(choix.SCENARIOS_DES_CONTROLES) - SOCLE,
    )
    attendre("documentation : rien", choisis("docs/TESTS.md", "# Tests\n"), set())
    toute_la_suite = set(SUITE) - SOCLE - {"inventaire"}
    attendre(
        "fabrication : toute la suite, sans l'inventaire", choisis("build/construire.py", "essai = 1\n"), toute_la_suite
    )
    attendre("fichier d'aide que tous emploient : toute la suite", choisis("tests/commun.py", "?"), toute_la_suite)
    attendre("fichier inconnu : toute la suite", choisis("inconnu.bin", "?"), toute_la_suite)
    liste = (depot / "build" / "modules.txt").read_text(encoding="utf-8")
    attendre(
        "feuille de style ajoutée : toute la suite", choisis("build/modules.txt", "z/z.css\n" + liste), toute_la_suite
    )


def essayer_l_inventaire(depot):
    """Un chiffre de la référence ne rejoue que son écran ; quand le départ ne se relit pas, tous, et l'outil le dit."""
    fichier, change = "tests/inventaire-reference.json", json.dumps({**REFERENCE, "e1.aide": 6})
    attendre("référence d'un écran : cet écran seul", choisis_dans(depot, fichier, change), {ECRANS[1]})
    description = "tests/inventaire_donnees.py"
    neuve = INVENTAIRE.replace("range(5)}", 'range(5)} | {"e2": "un autre geste"}')
    attendre("description d'un écran : cet écran seul", choisis_dans(depot, description, neuve), {ECRANS[2]})
    (depot / description).write_text("raise ValueError\n", encoding="utf-8")
    git(depot, "commit", "-qam", "Une description illisible")
    (depot / description).write_text(INVENTAIRE, encoding="utf-8")
    raisons, remarques = choix.choisir([description], carte_d_essai(), SUITE, "HEAD")
    dit = any("ne se relit pas" in remarque for remarque in remarques)
    attendre("départ illisible : tous les écrans, et c'est dit", (set(raisons), dit), (set(ECRANS), True))
    git(depot, "commit", "-qam", "La description se lit de nouveau")


def essayer_les_deplacements(depot):
    """La carte reste juste quand un module a bougé depuis le relevé : ligne ajoutée, fonction déplacée, module renommé."""
    page, module = depot / "src" / "z" / "page.js", "src/z/page.js"
    choisis = functools.partial(choisis_dans, depot)
    ouvrir_change = PAGE.replace("bas(jour) + DELAI", "bas(jour) - DELAI")
    page.write_text(ouvrir_change.replace("const DELAI", "const AVANT = 1;\n\nconst DELAI"), encoding="utf-8")
    git(depot, "commit", "-qam", "Le module bouge")
    encore = page.read_text(encoding="utf-8").replace("nombre + 1", "nombre + 3")
    attendre("module modifié depuis le relevé : reconnu par le nom", choisis(module, encore), {"c", "long", ECRANS[0]})
    ailleurs = carte_d_essai()
    ailleurs.appelants["z/ancien.js"] = {"Page.jamais": {"b"}}
    texte = page.read_text(encoding="utf-8").replace("return 0", "return 8")
    attendre("fonction venue d'un autre module", choisis(module, texte, ailleurs), {"b"})
    homonyme = page.read_text(encoding="utf-8").replace("return 0", "return 0;\n  },\n  bas() {\n    return 4")
    deja_la = carte_d_essai()
    deja_la.appelants["z/bas.js"] = {"Page.bas": {"b"}}
    (depot / "src" / "z" / "bas.js").write_text("const Page = {\n  bas() {},\n};\n", encoding="utf-8")
    attendre(
        "fonction neuve, du nom d'une autre encore là : le groupe réduit",
        choisis(module, homonyme, deja_la),
        {"a", "c"},
    )
    git(depot, "checkout", "-q", "--", "src/z/bas.js")
    git(depot, "mv", module, "src/z/feuille.js")
    git(depot, "commit", "-qm", "Le module change de nom")
    fichiers = choix.fichiers_modifies("HEAD~1")
    attendre("module renommé : les deux noms", fichiers, ["src/z/feuille.js", module])
    raisons, _ = choix.choisir(fichiers, carte_d_essai(), SUITE, "HEAD~1")
    attendre("module renommé : tous ceux qui l'appelaient", {"a", "b", "c", "long", ECRANS[0]} <= set(raisons), True)
    git(depot, "mv", "src/z/feuille.js", module)
    git(depot, "commit", "-qm", "Le module reprend son nom")
    sans_releve = carte_d_essai()
    del sans_releve.scenarios["b"]
    attendre("scénario jamais relevé : lancé par prudence", "b" in choisis(module, texte, sans_releve), True)


def essayer_la_carte(dossier):
    """Écrire puis relire ne perd rien ; un scénario rejoué remplace son relevé, un scénario en échec garde le sien."""
    fichier = dossier / "carte.json"
    carte = carte_d_essai()
    carte.ecrire(fichier)
    relue = Carte.lire(fichier)
    attendre("carte écrite puis relue", (relue.scenarios, relue.appelants), (carte.scenarios, carte.appelants))
    fichier.write_text("{", encoding="utf-8")
    attendre("carte abîmée : vide, sans erreur", Carte.lire(fichier).scenarios, {})
    try:
        Carte.lire_pour_ecrire(fichier)
        refusee = False
    except ValueError:
        refusee = True
    attendre("carte abîmée : jamais remplacée", refusee, True)

    # « a » est rejoué et n'appelle plus que « fermer » ; « b » a échoué : il n'est pas dans les durées
    debut, fin = PAGE.index("fermer()"), PAGE.index("  },\n  jamais") + 3
    releves = {"a": {"z/page.js": {(debut, fin)}}, "b": {"z/page.js": {(debut, fin)}}}
    perdues, gardes = relue.actualiser(releves, {"a": 21.4, "c": 5}, "aujourd'hui")
    page = relue.appelants["z/page.js"]
    attendre(
        "scénario rejoué : son relevé remplacé", ("a" in page["Page.ouvrir"], "a" in page["Page.fermer"]), (False, True)
    )
    attendre(
        "scénario en échec : relevé précédent gardé",
        ("b" in page["Page.ouvrir"], "b" in page["Page.fermer"]),
        (True, False),
    )
    attendre("durée et date du relevé", relue.scenarios["a"], {"duree": 21, "releve": "aujourd'hui"})
    attendre("aucune place perdue", perdues, 0)
    attendre(
        "relevé vide (src/ modifié pendant la suite) : le précédent gardé, et dit",
        (gardes, "c" in page["Page.fermer"], relue.scenarios["c"]["releve"]),
        (["c"], True, "essai"),
    )
    page_perimee = carte_d_essai()
    del page_perimee.scenarios["c"]
    releves["neuf"] = releves["a"]
    _, gardes = page_perimee.actualiser(releves, {"a": 21, "c": 5, "neuf": 3}, "aujourd'hui", ["z/page.js"])
    attendre(
        "module modifié pendant la suite : ce qu'on savait de lui est gardé, un relevé vide ou neuf n'est pas retenu",
        ("a" in page_perimee.appelants["z/page.js"]["Page.ouvrir"], gardes, "neuf" in page_perimee.scenarios),
        (True, ["c", "neuf"], False),
    )
    relue.oublier([nom for nom in [*SUITE, *ECRANS] if nom != "long"])
    attendre("scénario retiré de la suite : oublié", "long" in relue.scenarios or "long" in page["Page.fermer"], False)


def essayer_la_liste_de_la_fabrication():
    """Ce que build/construire.py importe fabrique la page (toute la suite) ou ne fait que la refuser (les contrôles)."""
    texte = (RACINE / "build" / "construire.py").read_text(encoding="utf-8")
    importes = set(re.findall(r"^(?:import|from) (\w+)", texte, re.M))
    voisins = {nom for nom in importes if (RACINE / "build" / f"{nom}.py").exists()}
    controles = {nom for nom in voisins if not choix.FABRICATION.match(f"build/{nom}.py")}
    attendre(
        "outils de build/ qui refusent sans fabriquer", controles, {"cliquets", "contrat_applis", "numeros", "reperes"}
    )


def main():
    """Prépare le dépôt minuscule, y fait lire tests/choix.py, puis joue les essais."""
    with tempfile.TemporaryDirectory() as dossier:
        depot = pathlib.Path(dossier) / "depot"
        for nom, texte in {
            "src/z/page.js": PAGE,
            "src/z/bas.js": "/* Le bas. */\nconst bas = (jour) => jour;\n\nexport { bas };\n",
            "build/modules.txt": "z/bas.js\nz/page.js\n",
            "tests/inventaire_donnees.py": INVENTAIRE,
            "tests/inventaire-reference.json": json.dumps(REFERENCE),
        }.items():
            (depot / nom).parent.mkdir(parents=True, exist_ok=True)
            (depot / nom).write_text(texte, encoding="utf-8")
        git(depot, "init", "-q")
        git(depot, "add", ".")
        git(depot, "commit", "-qm", "Départ")
        choix.RACINE = carte_des_fonctions.RACINE = depot
        choix.ICI = depot / "tests"
        carte_des_fonctions.OUTIL = RACINE / "tests" / "fonctions.mjs"
        essayer_la_carte(pathlib.Path(dossier))
        essayer_les_changements(depot)
        essayer_l_inventaire(depot)
        essayer_les_deplacements(depot)
        choix.RACINE = carte_des_fonctions.RACINE = RACINE
        choix.ICI = RACINE / "tests"
    essayer_la_liste_de_la_fabrication()
    print("erreurs: aucune" if not erreurs else f"erreurs: {len(erreurs)}")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
