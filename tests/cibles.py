#!/usr/bin/env python3
"""Tests ciblés et suite en parallèle. Voir docs/TESTS.md § 1 bis.

    python3 tests/cibles.py                   scénarios touchés par les changements depuis origin/essai (commits de la
                                              branche + fichiers modifiés non enregistrés), lancés en parallèle
    python3 tests/cibles.py --liste           seulement la liste, avec la raison de chaque choix
    python3 tests/cibles.py --base REF        comparer à REF plutôt qu'à origin/essai
    python3 tests/cibles.py numeration outils ces scénarios-là (un écran de l'inventaire : inventaire:droite)
    python3 tests/cibles.py --lot             à la fin d'un lot : toute la suite, l'inventaire réduit aux écrans touchés ;
                                              avec --liste (comme --tous) : combien de scénarios et de minutes, sans rien lancer
    python3 tests/cibles.py --tous            toute la suite de tests/tout.py, inventaire entier (avant une bêta ou une stable)
    python3 tests/cibles.py --tous --carte    idem, et refait la carte (tests/carte-scenarios.json : qui appelle quoi, durées) ;
                                              aussi avec --lot ou des noms : seuls les scénarios joués sont refaits
    python3 tests/cibles.py --carte           relève seulement les scénarios qui n'ont pas encore de relevé
    python3 tests/cibles.py --publication     la suite sauf les scénarios de HORS_PUBLICATION : ce que l'action
                                              « Vérifier » lance à chaque envoi sur essai ou main (docs/PUBLICATION.md)
    python3 tests/cibles.py --fumee           le test de fumée (JEU_FUMEE) : ce que l'action « Publier » lance sur la page
                                              fabriquée juste avant de signer, avec --moteur webkit pour WebKit

    python3 tests/cibles.py --moteur webkit   le jeu de scénarios WebKit (JEU_WEBKIT, docs/TESTS.md § 1 decies) joué dans le
                                              WebKit de Playwright, le plus proche de WebKitGTK (Glacis sous Linux) ;
                                              avec des noms, ces scénarios-là sous WebKit ; Chromium reste le défaut

    python3 tests/cibles.py outils ergonomie --repeter 5 --charge 2
                                              durcissement : chaque scénario 5 fois, sans relance, pendant que 2 processus
                                              occupent les processeurs ; bilan « k échec(s) sur 5 » par scénario

    python3 tests/cibles.py --publication --machine 2/6 --compte-rendu 2.json
                                              la part d'une machine sur six (comme dans « Vérifier »), puis
                                              « --publication --controler DOSSIER » : chaque scénario a-t-il été joué ?
                                              (tests/repartition.py, docs/TESTS.md § 5)

Options : --moteur chromium|webkit, --jobs N (scénarios en même temps ; par défaut, le nombre de processeurs), --sortie LOG (copie de la sortie,
« FIN » en dernière ligne : pour un lancement en arrière-plan), --sans-relance (pas de seconde chance).
La sortie complète de chaque échec est gardée dans tests/sorties/echecs/<scénario>.<heure>.log.

Même critère de réussite que tests/tout.py. Un scénario en échec est relancé seul, sans charge parallèle, jusqu'à deux
fois : il est alors compté « réussi à la relance » (à écrire tel quel dans le journal). Les deux éditions sont
reconstruites d'abord si la page est plus ancienne que les sources. CHROME est cherché dans /opt/pw-browsers s'il n'est
pas donné.

Le choix des scénarios est dans tests/choix.py, la carte dans tests/carte_des_fonctions.py.
"""

import argparse, ast, datetime, glob, hashlib, json, os, pathlib, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

import repartition
from carte_des_fonctions import Carte, est_un_ecran
from choix import choisir, fichiers_modifies, git, modules_suite

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent
RELEVES = ICI / "sorties" / "carte"
ECHECS = ICI / "sorties" / "echecs"  # sortie complète de chaque échec (le bilan n'en montre que la fin)
DELAI = 900  # secondes au plus par scénario (un scénario bloqué ne bloque pas la suite)
DELAIS = {
    "inventaire": 7200
}  # l'inventaire rejoue plus de 460 fonctions (27 novembre 2026) : plus long sur une machine chargée
# Scénarios que l'action de publication ne lance pas (--publication), avec la raison. Tous les autres sont lancés.
# Vide depuis le 14 décembre 2026 : l'inventaire a des tirages rejouables et passe en parties, l'historique des métiers
# lit le titre de sa fenêtre seul et tire au hasard depuis une graine fixe.
HORS_PUBLICATION = {}
# Scénarios longs lancés en plusieurs parties en même temps (« --partie k/n » donné au scénario) : chaque partie
# compte comme un scénario (jouée, relancée seule si elle échoue). Avec --carte, l'inventaire passe écran par écran.
PARTIES = {"inventaire": 6}
# Jeu joué sous WebKit (--moteur webkit sans nom de scénario) : 30 scénarios, au moins un par domaine couvert.
# La liste commentée, avec ce que chaque scénario couvre, est dans docs/TESTS.md § 1 decies.
JEU_WEBKIT = [
    "chargement",  # premier lancement : la page s'ouvre sans erreur
    "lot2a_chargement",  # pdf.js chargé à la première ouverture seulement
    "accueil_widgets",  # Accueil
    "journee",
    "fenetres",  # fenêtres et z-index
    "ergonomie_lot_b",  # verre : backdrop-filter, color-mix
    "refonte_navigation",  # barre de menus et menus
    "onglets",
    "dock_lanceur",
    "mode_leger",  # sans flou : backdrop-filter
    "themes_moteur",  # color-mix des thèmes
    "numeration",  # Tableaux
    "tableaux_traces",
    "geometrie_instruments",
    "tableau_nombres",
    "reglettes",
    "rituels_progression",  # Rituels
    "rituels_commandes",
    "rituels_organisation",
    "outils",  # Outils
    "manipuler",
    "balance_minuteur_problemes",
    "metiers_images",  # Élèves
    "metiers_historique",
    "resultats",
    "documents_pdf",  # PDF et Word
    "documents_word",
    "applis_integrees",  # applis (dont les sons)
    "csp_page",  # politique de contenu de la page ouverte depuis le disque (moteur de Safari et de l'iPad)
    "rappels_notes",  # popover (widget Notes)
]
# Test de fumée (--fumee) : joué par l'action « Publier » sur la page réellement fabriquée, juste avant de signer. La suite
# complète a déjà passé dans « Vérifier » sur le même commit ; ici, une preuve rapide sur l'objet publié : la page s'ouvre,
# l'Accueil s'affiche, les applis intégrées se lancent, un PDF et un Word s'ouvrent. Tous attendent un état, jamais une durée
# (durcis par « --repeter 3 --charge 2 » sous Chromium et sous WebKit) ; en ajouter un demande la même épreuve ; pas
# « donnees_dossier » : il lit le dossier privé du navigateur, que le WebKit de Playwright n'a pas.
JEU_FUMEE = [
    "fumee",  # ouverture, Accueil, les quatre applis intégrées, un PDF et un Word
    "chargement",  # la page s'ouvre sans erreur JavaScript ni erreur de console
    "lot2a_chargement",  # pdf.js chargé à la première ouverture seulement
    "chargement_erreurs",  # un chargement qui échoue se dit sans casser la page
    "metiers_images",  # Élèves : les images des métiers
    "documents_pdf",  # PDF : télécommande
    "documents_word",  # Word : feuilles, page suivante
    "journee",  # l'Accueil et la journée
    "fenetres",  # fenêtres et z-index
    "onglets",
    "themes_moteur",  # les thèmes (color-mix)
]


def tests_suite():
    s = (ICI / "tout.py").read_text(encoding="utf-8")
    return ast.literal_eval(re.search(r"^TESTS = (\[.*?\])", s, re.M | re.S).group(1))


def reussi(code, sortie):
    return code == 0 and "Traceback" not in sortie and "erreurs: aucune" in sortie and "ERR" not in sortie


def trouver_chrome(env):
    """Si CHROME n'est pas donné, prend le Chromium le plus récent installé dans /opt/pw-browsers (inutile sous WebKit)."""
    if env.get("MOTEUR") != "webkit" and not env.get("CHROME"):
        candidats = sorted(glob.glob("/opt/pw-browsers/chromium-*/chrome-linux*/chrome"))
        if candidats:
            env["CHROME"] = candidats[-1]


def construire_si_besoin():
    """Reconstruit les éditions si la page construite est plus ancienne que les sources."""
    page = RACINE / "dist" / "Glacis.html"
    sources = [
        fichier
        for dossier in ("src", "build", "themes", "vendor", "config", "atelier-applis", "classe-de-demonstration")
        for fichier in (RACINE / dossier).rglob("*")
        if fichier.is_file()
    ]
    recent = max((fichier.stat().st_mtime for fichier in sources), default=0)
    if page.exists() and page.stat().st_mtime >= recent:
        return
    for arguments in ([],):  # édition Remplaçant hors 6.0 (22 novembre 2026)
        resultat = subprocess.run([sys.executable, str(RACINE / "build" / "construire.py"), *arguments], cwd=RACINE)
        if resultat.returncode:
            sys.exit("Construction refusée : voir ci-dessus.")


class Sortie:
    def __init__(self, chemin):
        self.f = open(chemin, "w", encoding="utf-8") if chemin else None

    def __call__(self, *args):
        """Écrit une ligne à l'écran et, si --sortie est donné, dans le fichier (même si l'écran est coupé)."""
        texte = " ".join(str(x) for x in args)
        try:
            print(texte, flush=True)
        except BrokenPipeError:  # sortie coupée (| head) : le fichier --sortie reste complet
            pass
        if self.f:
            self.f.write(texte + "\n")
            self.f.flush()


def en_parties(noms):
    """Les scénarios à jouer : un scénario de PARTIES devient ses parties (« inventaire:1/4 »…), les autres restent."""
    return [
        f"{nom}:{rang}/{PARTIES[nom]}" if nom in PARTIES else nom
        for nom in noms
        for rang in range(1, PARTIES.get(nom, 1) + 1)
    ]


def ecrans_de_l_inventaire():
    """L'inventaire écran par écran (« inventaire:droite »…) : c'est ainsi qu'il est relevé et joué pendant le travail."""
    import inventaire_donnees

    return [f"inventaire:{ecran}" for ecran in inventaire_donnees.ECRANS]


def lire_durees():
    """La durée de chaque scénario, relevée par la carte ; celle de l'inventaire entier est la somme de ses écrans."""
    carte = Carte.lire()
    durees = {nom: carte.duree(nom) for nom in carte.scenarios}
    ecrans = [duree for nom, duree in durees.items() if est_un_ecran(nom)]
    return {**durees, "inventaire": sum(ecrans)} if ecrans else durees


def duree_prevue(nom, durees):
    """La durée relevée par la carte ; pour une partie (« inventaire:2/6 »), celle du scénario entier divisée d'autant."""
    fichier, _, partie = nom.partition(":")
    if "/" in partie:
        return durees.get(fichier, 60) / int(partie.split("/")[1])
    return durees.get(nom, 60)


def lancer(noms, jobs, env_base, ecrire, relance=True, carte=False, ordre_donne=False):
    """Joue les scénarios en parallèle (jobs à la fois), relance seuls ceux qui échouent, puis rend durées, échecs, rattrapés et durée totale."""

    def jouer_un_scenario(nom, env):
        """Joue un scénario dans un processus à part (délai limité) ; garde la sortie complète s'il échoue.
        Un nom « scénario:k/n » joue la partie k sur n du scénario ; « inventaire:droite », un seul écran."""
        debut = time.time()
        fichier, _, partie = nom.partition(":")
        precision = ["--partie" if "/" in partie else "--seul", partie] if partie else []
        try:
            resultat = subprocess.run(
                [sys.executable, "-u", str(ICI / f"{fichier}.py"), *precision],
                capture_output=True,
                text=True,
                cwd=ICI,
                env=env,
                timeout=DELAIS.get(fichier, DELAI),
            )
            sortie = (resultat.stdout + resultat.stderr).strip()
            code = resultat.returncode
        except subprocess.TimeoutExpired:
            sortie, code = f"délai de {DELAIS.get(fichier, DELAI)} s dépassé", 1
        succes = reussi(code, sortie)
        if not succes:
            ECHECS.mkdir(parents=True, exist_ok=True)
            nom_du_journal = nom.replace(":", ".partie-").replace("/", "-sur-")
            (
                ECHECS / f"{nom_du_journal}.{time.strftime('%H%M%S')}.{os.getpid()}-{int(debut * 1000) % 100000}.log"
            ).write_text(sortie, encoding="utf-8")
        return nom, succes, sortie, time.time() - debut

    def env_de(nom):
        """L'environnement d'un scénario : celui de base, et pour --carte le dossier des relevés et son nom."""
        e = dict(env_base)
        if carte:
            e["CARTE_SCENARIOS"], e["CARTE_NOM"] = str(RELEVES), nom
        return e

    durees = lire_durees()
    if not ordre_donne:
        noms = en_parties(noms)

    # les plus longs d'abord
    ordre = list(noms) if ordre_donne else sorted(noms, key=lambda nom: -duree_prevue(nom, durees))
    debut, res, echecs = time.time(), {}, []
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        for fut in as_completed([pool.submit(jouer_un_scenario, n, env_de(n)) for n in ordre]):
            nom, succes, sortie, secondes = fut.result()
            res[nom] = secondes
            ecrire(("✓ " if succes else "✗ ") + f"{nom} ({secondes:.0f} s)" + ("" if succes else "\n" + sortie[-1500:]))
            if not succes:
                echecs.append(nom)
    rattrapes = []
    if relance:
        for nom in list(echecs):
            for essai in (1, 2):
                _, succes, sortie, secondes = jouer_un_scenario(nom, env_de(nom))
                ecrire(
                    ("✓ " if succes else "✗ ")
                    + f"{nom} : relance {essai}, seul ({secondes:.0f} s)"
                    + ("" if succes else "\n" + sortie[-800:])
                )
                if succes:
                    rattrapes.append(nom)
                    echecs.remove(nom)
                    break
    duree = time.time() - debut
    return res, echecs, rattrapes, duree


def durcir(noms, args, env, ecrire):
    """Durcissement : chaque scénario --repeter fois, sans relance, à tour de rôle, pendant que --charge processus
    occupent les processeurs (un raté « sous la charge » se reproduit ainsi sans attendre une suite complète)."""
    charge = [subprocess.Popen([sys.executable, "-c", "while True: pass"]) for _ in range(args.charge)]
    try:
        _, echecs, _, duree = lancer(
            list(noms) * args.repeter, max(1, args.jobs), env, ecrire, relance=False, ordre_donne=True
        )
    finally:
        for processus in charge:
            processus.kill()
    ecrire(
        f"\nDurcissement : {args.repeter} passage(s), {args.jobs} en parallèle, charge {args.charge}, {duree / 60:.1f} min."
    )
    for n in dict.fromkeys(noms):
        ecrire(f"  {n} : {echecs.count(n)} échec(s) sur {args.repeter}")
    ecrire("Tout est bon." if not echecs else f"Sorties complètes des échecs : {ECHECS.relative_to(RACINE)}/")
    ecrire("FIN")
    sys.exit(1 if echecs else 0)


def lire_les_releves():
    """Ce que tests/carte.py a noté pendant la suite : {scénario: {module: {(début, fin), …}}}. Un scénario relancé a
    plusieurs relevés : ils s'ajoutent."""
    releves = {}
    for fichier in RELEVES.glob("*.json"):
        contenu = json.loads(fichier.read_text(encoding="utf-8"))
        for module, plages in contenu["modules"].items():
            deja = releves.setdefault(contenu["scenario"], {}).setdefault(module, set())
            deja.update(tuple(plage) for plage in plages)
    return releves


def empreintes_des_modules():
    """{module: empreinte de son texte} : ce que la page construite contient, au lancement de la suite."""
    return {module: hashlib.sha256((RACINE / "src" / module).read_bytes()).hexdigest() for module in modules_suite()}


def refaire_carte(durees, echecs, tests, ecrire, au_lancement):
    """Range dans la carte le relevé des scénarios joués ; un scénario en échec garde son relevé précédent.
    au_lancement : les empreintes des modules quand la suite est partie."""
    carte = Carte.lire_pour_ecrire()
    carte.oublier([*tests, *ecrans_de_l_inventaire()])
    reussis = {nom: duree for nom, duree in durees.items() if nom not in echecs}
    releve_le = f"{datetime.date.today().isoformat()} {(git('rev-parse', '--short', 'HEAD') or '').strip()}"
    a_la_fin = empreintes_des_modules()
    changes = sorted(nom for nom in au_lancement | a_la_fin if au_lancement.get(nom) != a_la_fin.get(nom))
    perdues, gardes = carte.actualiser(lire_les_releves(), reussis, releve_le, changes)
    carte.ecrire()
    ecrire(
        f"Carte refaite pour {len(reussis) - len(gardes)} scénario(s) sur {len(carte.scenarios)} → tests/carte-scenarios.json"
    )
    if echecs:
        ecrire(f"  en échec, relevé précédent gardé : {', '.join(echecs)}")
    if perdues:
        ecrire(f"  {perdues} fonction(s) relevée(s) introuvable(s) dans src/ (modifié pendant la suite ?)")
    if changes:
        ecrire(f"  src/ modifié pendant la suite, ce qu'on savait de ces modules est gardé : {', '.join(changes)}")
    if gardes:
        ecrire(f"  aucun relevé, rien ne change pour eux (src/ modifié pendant la suite ?) : {', '.join(gardes)}")


def scenarios_du_lot(args, tests, ecrire):
    """La suite de fin de lot : tous les scénarios, et de l'inventaire les seuls écrans touchés depuis la base."""
    choix, notes = choisir(fichiers_modifies(args.base), Carte.lire(), tests, commit_de_depart(args.base))
    for note in notes:
        ecrire("  remarque : " + note)
    ecrans = sorted(nom for nom in choix if est_un_ecran(nom))
    ecrire(f"Fin de lot : {len(tests) - 1} scénarios ; inventaire : {', '.join(ecrans) or 'aucun écran touché'}.")
    return [nom for nom in tests if nom != "inventaire"] + ecrans


def scenarios_demandes(args, tests, ecrire):
    """Les scénarios demandés sur la ligne de commande (--tous, --publication, --fumee ou des noms), ou None s'il faut choisir
    d'après les changements depuis la base."""
    if args.tous:
        ecrire(f"Toute la suite : {len(tests)} scénarios.")
        return list(tests)
    if args.lot:
        return scenarios_du_lot(args, tests, ecrire)
    if args.fumee:
        inconnus = [n for n in JEU_FUMEE if n not in tests]
        if inconnus:
            sys.exit("Scénario(s) de JEU_FUMEE absent(s) de tests/tout.py : " + ", ".join(inconnus))
        ecrire(f"Test de fumée : {len(JEU_FUMEE)} scénarios sur {len(tests)}.")
        return list(JEU_FUMEE)
    if args.publication:
        noms = [n for n in tests if n not in HORS_PUBLICATION]
        ecrire(f"Scénarios de la publication : {len(noms)} sur {len(tests)}.")
        for nom, raison in HORS_PUBLICATION.items():
            ecrire(f"  sans {nom} : {raison}")
        return noms
    if args.scenarios:
        permis = {n for n in args.scenarios if (ICI / f"{n}.py").exists()} | set(ecrans_de_l_inventaire())
        inconnus = [n for n in args.scenarios if n not in permis]
        if inconnus:
            sys.exit("Scénario(s) inconnu(s) : " + ", ".join(inconnus))
        return args.scenarios
    if args.moteur == "webkit":
        ecrire(f"Jeu WebKit : {len(JEU_WEBKIT)} scénarios sur {len(tests)}.")
        return list(JEU_WEBKIT)
    if args.carte:
        noms = [n for n in [*tests, *ecrans_de_l_inventaire()] if n != "inventaire"]
        absents = Carte.lire().absents(noms)
        ecrire(f"Jamais relevés : {len(absents)} sur {len(noms)}.")
        return absents
    return None


def commit_de_depart(base):
    """Le dernier commit commun avec la base : c'est depuis lui que se comptent les changements."""
    return (git("merge-base", base, "HEAD") or "").strip() or base


def lire_arguments():
    """Les options de la ligne de commande (voir l'en-tête)."""
    analyseur = argparse.ArgumentParser(description="Tests ciblés et suite en parallèle (docs/TESTS.md § 1 bis)")
    analyseur.add_argument("scenarios", nargs="*")
    analyseur.add_argument("--base", default="origin/essai")
    analyseur.add_argument("--liste", action="store_true")
    analyseur.add_argument("--tous", action="store_true")
    analyseur.add_argument("--lot", action="store_true")
    analyseur.add_argument("--carte", action="store_true")
    analyseur.add_argument("--publication", action="store_true")
    analyseur.add_argument("--fumee", action="store_true")
    analyseur.add_argument("--moteur", choices=["chromium", "webkit"], default="chromium")
    analyseur.add_argument("--jobs", type=int, default=os.cpu_count() or 2)
    analyseur.add_argument("--sortie")
    analyseur.add_argument("--sans-relance", action="store_true")
    analyseur.add_argument("--repeter", type=int, default=1)
    analyseur.add_argument("--charge", type=int, default=0)
    analyseur.add_argument("--machine")
    analyseur.add_argument("--compte-rendu", type=pathlib.Path)
    analyseur.add_argument("--controler", type=pathlib.Path)
    return analyseur.parse_args()


def main():
    """Choisit les scénarios (toute la suite, nommés, ou touchés par les changements), les joue, affiche le bilan."""
    args = lire_arguments()
    ecrire = Sortie(args.sortie)
    tests = tests_suite()
    if args.carte and args.moteur != "chromium":
        sys.exit("--carte : seul Chromium sait dire quelles fonctions sont appelées.")
    if args.carte:
        try:
            Carte.lire_pour_ecrire()
        except ValueError as erreur:
            sys.exit(f"--carte : {erreur}")
    # quels scénarios lancer : toute la suite, ceux qui sont nommés, ou ceux que touchent les changements depuis la base
    noms = scenarios_demandes(args, tests, ecrire)
    if noms is None:
        fichiers = fichiers_modifies(args.base)
        choix, notes = choisir(fichiers, Carte.lire(), tests, commit_de_depart(args.base))
        ecrire(f"{len(fichiers)} fichier(s) modifié(s) depuis {args.base} → {len(choix)} scénario(s) sur {len(tests)}.")
        for n in notes:
            ecrire("  remarque : " + n)
        durees = lire_durees()
        noms = sorted(choix, key=lambda n: (tests.index(n.partition(":")[0]), n))
        for n in noms:
            ecrire(f"  {n} (≈ {durees.get(n, 60)} s) : " + ", ".join(dict.fromkeys(choix[n]))[:160])
        if noms:
            ecrire(
                f"Durée estimée : ≈ {sum(durees.get(n, 60) for n in noms) / max(1, args.jobs) / 60:.0f} min avec {args.jobs} en parallèle."
            )
        if args.liste or not noms:
            if not noms:
                ecrire("Aucun scénario à lancer (documentation : python3 build/verifier-documentation.py).")
            ecrire("FIN")
            return
    elif args.liste:  # avec --lot, --tous… : montrer ce qui serait joué, sans rien lancer
        durees = lire_durees()
        ecrire(f"{len(noms)} scénario(s), ≈ {sum(durees.get(n, 60) for n in noms) / max(1, args.jobs) / 60:.0f} min.")
        ecrire("FIN")
        return
    if args.carte:  # un relevé par écran
        noms = [n for n in noms if n != "inventaire"] + (ecrans_de_l_inventaire() if "inventaire" in noms else [])
    if args.controler:
        sys.exit(0 if repartition.controler(args.controler, en_parties(noms), args.moteur, ecrire) else 1)
    if args.machine:
        rang, nombre = repartition.lire_machine(args.machine)
        toute_la_suite, durees = en_parties(noms), lire_durees()
        noms = repartition.repartir(toute_la_suite, lambda nom: duree_prevue(nom, durees), nombre)[rang - 1]
        ecrire(f"Machine {args.machine} : {len(noms)} scénarios sur {len(toute_la_suite)} (parties comprises).")
    # préparation : Chrome est trouvé, et la page est reconstruite si elle est plus ancienne que les sources
    env = dict(os.environ)
    env["MOTEUR"] = args.moteur
    trouver_chrome(env)
    construire_si_besoin()
    au_lancement = empreintes_des_modules() if args.carte else {}
    if args.carte:
        for fichier in RELEVES.glob("*.json"):
            fichier.unlink()
    if args.repeter > 1 or args.charge:
        durcir(noms, args, env, ecrire)
        return
    # lancement en parallèle, puis bilan ; un scénario en échec est relancé seul (sauf --sans-relance)
    res, echecs, rattrapes, duree = lancer(
        noms, max(1, args.jobs), env, ecrire, relance=not args.sans_relance, carte=args.carte
    )
    if args.compte_rendu:
        repartition.ecrire_le_compte_rendu(args.compte_rendu, args.machine or "1/1", args.moteur, res, echecs)
    noms = list(res)  # les parties des scénarios longs comptent chacune
    bilan = f"\n{len(noms)} scénario(s) en {duree / 60:.1f} min ({args.jobs} en parallèle) : {len(noms) - len(echecs) - len(rattrapes)} réussi(s) du premier coup"
    if rattrapes:
        bilan += f", {len(rattrapes)} réussi(s) à la relance seul ({', '.join(rattrapes)})"
    bilan += f", {len(echecs)} en échec" + (f" ({', '.join(echecs)})" if echecs else "")
    ecrire(bilan)
    if args.carte:
        refaire_carte(res, echecs, tests, ecrire, au_lancement)
    ecrire("Tout est bon." if not echecs else "Des scénarios échouent.")
    ecrire("FIN")
    sys.exit(1 if echecs else 0)


if __name__ == "__main__":
    main()
