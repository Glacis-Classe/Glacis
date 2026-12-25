#!/usr/bin/env python3
"""Tests ciblés et suite en parallèle. Voir docs/TESTS.md § 1 bis.

    python3 tests/cibles.py                   scénarios touchés par les changements depuis origin/essai (commits de la
                                              branche + fichiers modifiés non enregistrés), lancés en parallèle
    python3 tests/cibles.py --liste           seulement la liste, avec la raison de chaque choix
    python3 tests/cibles.py --base REF        comparer à REF plutôt qu'à origin/essai
    python3 tests/cibles.py numeration outils ces scénarios-là
    python3 tests/cibles.py --tous            toute la suite de tests/tout.py, en parallèle (avant une publication)
    python3 tests/cibles.py --tous --carte    idem, et refait tests/carte-scenarios.json (modules utilisés, durées)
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

Choix des scénarios (fonction choisir) : un module JavaScript de src/ lance les scénarios qui l'ont fait travailler
d'après la carte (tests/carte-scenarios.json, relevée par tests/carte.py), plus le socle ; une feuille de style suit le
module JavaScript du même nom (à défaut, ceux de son dossier) ; classe-de-demonstration/ lance les scénarios de la
démonstration ; src/styles/, src/index.html, la construction, vendor/,
config/, tests/commun.py et tout fichier inconnu lancent toute la suite ; la documentation ne lance rien.
"""

import argparse, ast, glob, json, os, pathlib, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

import repartition

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent
CARTE = ICI / "carte-scenarios.json"
RELEVES = ICI / "sorties" / "carte"
ECHECS = ICI / "sorties" / "echecs"  # sortie complète de chaque échec (le bilan n'en montre que la fin)
DELAI = 900  # secondes au plus par scénario (un scénario bloqué ne bloque pas la suite)
DELAIS = {
    "inventaire": 7200
}  # l'inventaire rejoue plus de 460 fonctions (27 novembre 2026) : plus long sur une machine chargée
SEUIL_UNIVERSEL = 0.9  # fonction appelée par au moins 90 % des scénarios : démarrage commun, ne désigne aucun scénario
# Socle : lancé dès qu'un fichier de src/ change (démarrage, deux éditions, dossier, chargement interrompu)
SOCLE = [
    "logique",
    "chargement",
    "donnees_dossier",
    "depart_robuste",
]  # sans « remplacant » (édition hors 6.0, 22 novembre 2026) ; logique : sans navigateur, une seconde
# Scénarios des applis intégrées : lancés dès qu'un fichier de l'atelier (atelier-applis/) change
SCENARIOS_DES_APPLIS = ["applis_integrees", "applis", "contrat_applis"]
# Scénarios qui ouvrent la classe de démonstration : lancés dès qu'un de ses fichiers (classe-de-demonstration/) change
SCENARIOS_DE_LA_DEMONSTRATION = [
    "logique",
    "assistant_demonstration",
    "version_en_ligne",
    "tutoriel_vivant",
    "journee_validation",
    "dossier_temoin",
]
# Scénarios que l'action de publication ne lance pas (--publication), avec la raison. Tous les autres sont lancés.
# Vide depuis le 14 décembre 2026 : l'inventaire a des tirages rejouables et passe en parties, l'historique des métiers
# lit le titre de sa fenêtre seul et tire au hasard depuis une graine fixe.
HORS_PUBLICATION = {}
# Scénarios longs lancés en plusieurs parties en même temps (« --partie k/n » donné au scénario) : chaque partie
# compte comme un scénario (jouée, relancée seule si elle échoue). Pas avec --carte ni --repeter, qui les lancent entiers.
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
# Outils et documents sans effet sur la page : ne lancent rien
NEUTRES = re.compile(
    r"^(docs/|\.github/|\.gitlab/|\.gitlab-ci\.yml$|README|CHANGELOG|LICENSE|AGENTS\.md|CLA"
    r"UDE\.md|.*\.md$|tests/(cibles|repartition|carte|couverture|tout|_mesure|garde_export|csp_serveur)\.py$"
    r"|tests/carte-scenarios\.json$|build/(inventaire|verifier-documentation|numeroter-essai|exporter-public|licences-rust|verifier-prenoms)\.py$"
    r"|build/forge\.json$|\.gitignore$)"
)


def tests_suite():
    s = (ICI / "tout.py").read_text(encoding="utf-8")
    return ast.literal_eval(re.search(r"^TESTS = (\[.*?\])", s, re.M | re.S).group(1))


def reussi(code, sortie):
    return code == 0 and "Traceback" not in sortie and "erreurs: aucune" in sortie and "ERR" not in sortie


def git(*arguments):
    """La sortie d'une commande Git (noms de fichiers accentués écrits tels quels), ou None si elle échoue."""
    resultat = subprocess.run(
        ["git", "-c", "core.quotePath=false", *arguments], cwd=RACINE, capture_output=True, text=True
    )
    return resultat.stdout if resultat.returncode == 0 else None


def fichiers_modifies(base):
    """Les fichiers changés depuis la base : commits de la branche, modifications non enregistrées et fichiers nouveaux."""
    base_commune = (git("merge-base", base, "HEAD") or "").strip()
    out = set()
    for liste in (
        git("diff", "--name-only", f"{base_commune}..HEAD") if base_commune else git("diff", "--name-only", base),
        git("diff", "--name-only", "HEAD"),
        git("ls-files", "--others", "--exclude-standard"),
    ):
        if liste is None:
            sys.exit(f"Comparaison impossible avec « {base} » (git fetch origin essai, ou --base).")
        out |= {ligne.strip() for ligne in liste.splitlines() if ligne.strip()}
    return sorted(out)


def lire_carte():
    """La carte des scénarios (tests/carte-scenarios.json), ou une carte vide si elle manque ou est illisible."""
    try:
        return json.loads(CARTE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"scenarios": {}}


def modules_suite():
    lignes = [ligne.strip() for ligne in (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()]
    return [ligne for ligne in lignes if ligne and not ligne.startswith("#")]


def _u16(texte):
    return len(texte.encode("utf-16-le")) // 2


def par_fonctions(fichier, module, base_commune, carte, tests):
    """Scénarios qui ont appelé les fonctions touchées par les changements de src/<m> depuis mb, d'après la carte.
    None si la carte ne permet pas de conclure (module changé depuis la carte, changement hors fonction relevée ou
    dans une fonction du démarrage commun) : on se rabat alors sur le module entier."""
    fonctions_module = carte.get("fonctions", {}).get(module)
    if (
        not fonctions_module
        or not base_commune
        or (git("rev-parse", f"{base_commune}:{fichier}") or "").strip() != fonctions_module.get("empreinte")
    ):
        return None
    ancien, diff = git("show", f"{base_commune}:{fichier}"), git("diff", "-U0", base_commune, "--", fichier)
    if ancien is None or diff is None:
        return None
    debuts = [0, 0]  # debuts[k] : début de la ligne k (1 = première), UTF-16
    for ligne in ancien.splitlines(keepends=True):
        debuts.append(debuts[-1] + _u16(ligne))
    fonctions = [(debut, fin, None) for debut, fin in fonctions_module.get("communes", [])] + [
        (debut, fin, set(indices)) for debut, fin, indices in fonctions_module.get("appelees", [])
    ]
    ordre, noms, repli = carte.get("ordre", []), set(), False
    for debut, n in re.findall(r"^@@ -(\d+)(?:,(\d+))? ", diff, re.M):
        debut, n = int(debut), 1 if n == "" else int(n)
        if n == 0:
            x = y = debuts[min(debut + 1, len(debuts) - 1)]
        else:
            x, y = debuts[min(debut, len(debuts) - 1)], debuts[min(debut + n, len(debuts) - 1)]
        contenant = [fonction for fonction in fonctions if fonction[0] <= x and y <= fonction[1]]
        choisies = [min(contenant, key=lambda fonction: fonction[1] - fonction[0])] if contenant else []
        if y > x:
            choisies += [
                fonction
                for fonction in fonctions
                if fonction[0] < y and x < fonction[1] and not (fonction[0] <= x and y <= fonction[1])
            ]
        if not choisies or any(fonction[2] is None for fonction in choisies):
            repli = True  # hors fonction relevée, ou démarrage commun
        for fonction in choisies:
            if fonction[2]:
                noms |= {ordre[i] for i in fonction[2] if i < len(ordre)}
    return None if repli else sorted(n for n in noms if n in tests)


def choisir(fichiers, carte, tests, base_commune=None):
    """Renvoie {scénario: [raisons]} et la liste des remarques. mb : commit de comparaison (fonctions modifiées)."""
    scenarios = carte.get("scenarios", {})
    mods = modules_suite()
    modules_js = {module for module in mods if module.endswith(".js")}
    textes = {
        scenario: (ICI / f"{scenario}.py").read_text(encoding="utf-8")
        for scenario in tests
        if (ICI / f"{scenario}.py").exists()
    }
    choix, notes, tous = {}, [], []

    def ajouter(noms, raison):
        for n in noms:
            if n in tests:
                choix.setdefault(n, []).append(raison)

    def par_module(module, raison):
        """Ajoute au choix les scénarios que la carte dit avoir fait travailler ce module ; note s'il n'y en a aucun."""
        noms = [scenario for scenario in tests if module in scenarios.get(scenario, {}).get("modules", [])]
        if not noms:
            notes.append(f"{module} : aucun scénario ne le fait travailler en propre (socle seulement)")
        ajouter(noms, raison)

    def mentionnent(mot):
        return [scenario for scenario, texte in textes.items() if mot in texte]

    src_touche = False
    for fichier in fichiers:
        chemin = pathlib.PurePosixPath(fichier)
        if NEUTRES.match(fichier):
            continue
        if re.match(r"^tests/inventaire(_\w+\.py|-reference\.json)$", fichier):
            ajouter(["inventaire"], fichier)  # données et référence de l'inventaire : ce scénario seul
        elif fichier.startswith("tests/") and chemin.suffix == ".py" and chemin.parent.name == "tests":
            if chemin.stem in tests:
                ajouter([chemin.stem], fichier)
            else:
                tous.append(fichier)  # commun.py, requirements… : tout
        elif fichier.startswith("tests/logique/"):
            ajouter(["logique"], fichier)  # tests rapides de la logique (sans navigateur)
        elif fichier.startswith("tests/fichiers/"):
            ajouter(mentionnent(chemin.name) or mentionnent(chemin.parent.name), fichier)
        elif fichier.startswith("src/"):
            src_touche = True
            module = fichier[4:]
            if module in modules_js:
                fin = par_fonctions(fichier, module, base_commune, carte, tests)
                if fin is None:
                    par_module(module, fichier + " (module)")
                else:
                    ajouter(fin, fichier + " (fonctions modifiées)")
            elif module.endswith(".css") and module in mods:
                if module.startswith("styles/"):
                    tous.append(fichier)
                elif module[:-4] + ".js" in modules_js:
                    par_module(module[:-4] + ".js", fichier)
                else:
                    for j in sorted(j for j in modules_js if j.startswith(module.rsplit("/", 1)[0] + "/")):
                        par_module(j, fichier)
            elif module.startswith("applis/"):
                par_module("applis/applis.js", fichier)
                ajouter(mentionnent("pont"), fichier)
            elif module.endswith(".md"):
                continue
            elif module.endswith(".js") and module in carte.get("fonctions", {}):
                par_module(module, fichier + " (module retiré)")
            else:
                tous.append(fichier)  # index.html, fichier inconnu
        elif fichier.startswith("themes/"):
            src_touche = True
            ajouter([scenario for scenario in tests if scenario.startswith("themes_")], fichier)
        elif fichier.startswith("atelier-applis/"):
            # une appli intégrée (ses sources ou sa fiche) : les scénarios des applis et ceux qui la nomment ; le
            # canevas commun ou les outils de l'atelier : les scénarios des applis
            parties = chemin.parts[2:] if chemin.parts[1] == "_sources" else chemin.parts[1:]
            ajouter(SCENARIOS_DES_APPLIS + (mentionnent(parties[0]) if len(parties) > 1 else []), fichier)
        elif fichier.startswith("classe-de-demonstration/"):
            ajouter(SCENARIOS_DE_LA_DEMONSTRATION, fichier)
        elif fichier.startswith("tauri/"):
            ajouter(mentionnent("__TAURI__") + ["mises_a_jour", "csp_application"], fichier)
        else:
            tous.append(fichier)  # build/, vendor/, config/, inconnu : prudence
    if tous:
        for scenario in tests:
            choix.setdefault(scenario, []).append(
                "toute la suite (" + ", ".join(tous[:3]) + (" …" if len(tous) > 3 else "") + ")"
            )
        return choix, notes
    if src_touche:
        ajouter(SOCLE, "socle")
        absents = [scenario for scenario in tests if scenario not in scenarios]
        if absents:
            ajouter(absents, "absent de la carte")
            notes.append(
                f"{len(absents)} scénario(s) absent(s) de la carte : lancés par prudence (refaire la carte avec --tous --carte)"
            )
    return choix, notes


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


def lire_durees():
    """La durée de chaque scénario, relevée par la carte."""
    return {nom: fiche.get("duree", 60) for nom, fiche in lire_carte().get("scenarios", {}).items()}


def duree_prevue(nom, durees):
    """La durée relevée par la carte ; pour une partie, celle du scénario entier divisée par le nombre de parties."""
    fichier, _, partie = nom.partition(":")
    return durees.get(fichier, 60) / (int(partie.split("/")[1]) if partie else 1)


def lancer(noms, jobs, env_base, ecrire, relance=True, carte=False, ordre_donne=False):
    """Joue les scénarios en parallèle (jobs à la fois), relance seuls ceux qui échouent, puis rend durées, échecs, rattrapés et durée totale."""

    def jouer_un_scenario(nom, env):
        """Joue un scénario dans un processus à part (délai limité) ; garde la sortie complète s'il échoue.
        Un nom « scénario:k/n » joue la partie k sur n du scénario."""
        debut = time.time()
        fichier, _, partie = nom.partition(":")
        try:
            resultat = subprocess.run(
                [sys.executable, "-u", str(ICI / f"{fichier}.py"), *(["--partie", partie] if partie else [])],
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
    if not carte and not ordre_donne:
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


def refaire_carte(durees, tests):
    """Relevés de tests/sorties/carte → tests/carte-scenarios.json : pour chaque module, les fonctions appelées (début,
    fin, scénarios) et celles du démarrage commun ; pour chaque scénario, sa durée et ses modules (repli)."""
    # lire le relevé de chaque scénario : quelles fonctions de quels modules ont été appelées
    releves = {}
    for fichier_releve in RELEVES.glob("*.json"):
        nom = fichier_releve.name.split(".")[0]
        for module, plages in json.loads(fichier_releve.read_text(encoding="utf-8")).items():
            releves.setdefault(nom, {}).setdefault(module, set()).update(tuple(x) for x in plages)
    avec = [n for n in tests if n in releves]
    # pour chaque fonction, la liste des scénarios qui l'appellent
    qui = {}
    for n in avec:
        for module, plages in releves[n].items():
            for plage in plages:
                qui.setdefault((module, *plage), set()).add(n)
    # une fonction appelée par presque tous les scénarios (SEUIL_UNIVERSEL) fait partie du démarrage commun
    universel = {k for k, valeur in qui.items() if len(valeur) >= SEUIL_UNIVERSEL * len(avec)}
    rang = {n: i for i, n in enumerate(tests)}
    # par module : l'empreinte Git du fichier relevé, les fonctions communes et celles appelées (avec les rangs des scénarios)
    fonctions = {}
    for (module, debut, fin), valeur in sorted(qui.items()):
        e = fonctions.setdefault(
            module, {"empreinte": (git("hash-object", f"src/{module}") or "").strip(), "communes": [], "appelees": []}
        )
        if (module, debut, fin) in universel:
            e["communes"].append([debut, fin])
        else:
            e["appelees"].append([debut, fin, sorted(rang[x] for x in valeur)])
    # par scénario : sa durée arrondie à 5 s et les modules qu'il fait travailler au-delà du démarrage commun
    scen = {}
    for n in tests:
        mods = sorted(
            module
            for module, plages in releves.get(n, {}).items()
            if any((module, *plage) not in universel for plage in plages)
        )
        scen[n] = {"duree": 5 * round(durees.get(n, 60) / 5), "modules": mods}
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    # le JSON est écrit à la main, une ligne par scénario et par module
    lignes = [
        "{",
        '"lisez-moi":'
        + j(
            "Fabriqué par « python3 tests/cibles.py --tous --carte » (tests/carte.py) : ne pas modifier à la main. "
            "scenarios : durée (secondes) et modules de src/ que le scénario fait travailler au-delà du démarrage commun ; "
            "fonctions : par module, empreinte Git du fichier relevé, fonctions du démarrage commun [début, fin] et fonctions "
            "appelées [début, fin, rangs dans ordre] (positions en unités UTF-16 dans le fichier de src/, depuis le lot 13)."
        )
        + ",",
        '"commit":' + j((git("rev-parse", "--short", "HEAD") or "").strip()) + ",",
        '"ordre":' + j(list(tests)) + ",",
        '"scenarios":{',
    ]
    lignes += [
        j(n) + ":" + j(valeur) + ("," if k < len(scen) - 1 else "") for k, (n, valeur) in enumerate(scen.items())
    ]
    lignes += ["},", '"fonctions":{']
    lignes += [
        j(module) + ":" + j(valeur) + ("," if k < len(fonctions) - 1 else "")
        for k, (module, valeur) in enumerate(sorted(fonctions.items()))
    ]
    lignes += ["}", "}"]
    CARTE.write_text("\n".join(lignes) + "\n", encoding="utf-8")
    return len(avec), len(universel)


def scenarios_demandes(args, tests, ecrire):
    """Les scénarios demandés sur la ligne de commande (--tous, --publication, --fumee ou des noms), ou None s'il faut choisir
    d'après les changements depuis la base."""
    if args.tous:
        ecrire(f"Toute la suite : {len(tests)} scénarios.")
        return list(tests)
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
        inconnus = [n for n in args.scenarios if not (ICI / f"{n}.py").exists()]
        if inconnus:
            sys.exit("Scénario(s) inconnu(s) : " + ", ".join(inconnus))
        return args.scenarios
    if args.moteur == "webkit":
        ecrire(f"Jeu WebKit : {len(JEU_WEBKIT)} scénarios sur {len(tests)}.")
        return list(JEU_WEBKIT)
    return None


def lire_arguments():
    """Les options de la ligne de commande (voir l'en-tête)."""
    analyseur = argparse.ArgumentParser(description="Tests ciblés et suite en parallèle (docs/TESTS.md § 1 bis)")
    analyseur.add_argument("scenarios", nargs="*")
    analyseur.add_argument("--base", default="origin/essai")
    analyseur.add_argument("--liste", action="store_true")
    analyseur.add_argument("--tous", action="store_true")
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
    if args.carte and not args.tous:
        sys.exit("--carte demande --tous : la carte se compare sur toute la suite.")
    # quels scénarios lancer : toute la suite, ceux qui sont nommés, ou ceux que touchent les changements depuis la base
    noms = scenarios_demandes(args, tests, ecrire)
    if noms is None:
        fichiers = fichiers_modifies(args.base)
        # le point de départ commun avec la base : la carte dit quels scénarios chaque fichier modifié concerne
        base_commune = (git("merge-base", args.base, "HEAD") or "").strip() or args.base
        choix, notes = choisir(fichiers, lire_carte(), tests, base_commune)
        ecrire(f"{len(fichiers)} fichier(s) modifié(s) depuis {args.base} → {len(choix)} scénario(s) sur {len(tests)}.")
        for n in notes:
            ecrire("  remarque : " + n)
        durees = lire_durees()
        for n in sorted(choix, key=lambda n: tests.index(n)):
            raisons = choix[n]
            ecrire(f"  {n} (≈ {durees.get(n, 60)} s) : " + ", ".join(dict.fromkeys(raisons))[:160])
        noms = sorted(choix, key=lambda n: tests.index(n))
        if noms:
            ecrire(
                f"Durée estimée : ≈ {sum(durees.get(n, 60) for n in noms) / max(1, args.jobs) / 60:.0f} min avec {args.jobs} en parallèle."
            )
        if args.liste or not noms:
            if not noms:
                ecrire("Aucun scénario à lancer (documentation : python3 build/verifier-documentation.py).")
            ecrire("FIN")
            return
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
    # la carte n'est refaite que si tous les scénarios ont réussi
    if args.carte:
        if echecs:
            ecrire("Carte non refaite : des scénarios échouent.")
        else:
            n, communes = refaire_carte(res, tests)
            ecrire(
                f"Carte refaite : {n} scénarios relevés, {communes} fonctions du démarrage commun écartées → tests/carte-scenarios.json"
            )
    ecrire("Tout est bon." if not echecs else "Des scénarios échouent.")
    ecrire("FIN")
    sys.exit(1 if echecs else 0)


if __name__ == "__main__":
    main()
