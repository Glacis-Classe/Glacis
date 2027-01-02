"""Quels scénarios lancer pour ces fichiers modifiés ? (appelé par tests/cibles.py, docs/TESTS.md § 1 bis)

Principe : une fonction changée relance les scénarios qui l'appellent, d'après la carte. Quand le changement n'est dans
aucune fonction connue (constante, fonction neuve, fonction que rien n'appelle) ou touche le démarrage commun, on ne peut
désigner personne : on lance alors le plus petit groupe de scénarios qui, ensemble, font travailler tout le module.
Ce tri sert à travailler vite ; ce qu'il laisse passer, la suite de fin de lot (« --lot ») le voit."""

import io, json, os, pathlib, re, subprocess, sys, tarfile, tempfile

from carte_des_fonctions import est_un_ecran, nommer_les_fonctions

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent
# Lancés dès qu'un fichier de src/ change : démarrage, dossier de la classe, chargement interrompu, tests rapides, et
# l'élève témoin (un prénom peut se mettre à être gardé n'importe où)
SOCLE = ["logique", "chargement", "donnees_dossier", "depart_robuste", "eleve_temoin"]
SCENARIOS_DES_APPLIS = ["applis_integrees", "applis", "contrat_applis"]
SCENARIOS_DE_LA_DEMONSTRATION = [
    "logique",
    "assistant_demonstration",
    "version_en_ligne",
    "tutoriel_vivant",
    "journee_validation",
    "dossier_temoin",
    "eleve_temoin",
]
# Les contrôles du code et leurs propres essais : ce qui change dans build/ sans changer la page
SCENARIOS_DES_CONTROLES = ["logique", "garde_fou_couches", "garde_fou_noms", "garde_fou_plafonds", "garde_fou_themes"]
# Un écran de l'inventaire est « touché » par une fonction que trois écrans au plus font travailler ; au-delà, c'est du
# code commun : l'inventaire entier le verra avant la bêta.
ECRANS_AU_PLUS = 3
# Un fichier d'aide lance les scénarios qui l'emploient ; au-delà de ce nombre, il sert à tous : toute la suite.
EMPLOIS_AU_PLUS = 30

# Sans effet sur la page ni sur les contrôles : ne lancent rien
NEUTRES = re.compile(
    r"^(docs/|site/|public/|\.agents/|\.githooks/|\.github/|\.gitlab/|\.git[^/]*$|LICENSE"
    r"|rust-toolchain\.toml$|[^/]*\.md$|.*/[^/]*\.md$"
    r"|tests/(repartition|couverture|tout|_mesure|garde_export|garde_publier|garde_crochets)\.py$"
    r"|tests/audit/|tests/carte-scenarios\.json$)"
)
# Le choix des scénarios lui-même : son essai, et l'élève témoin, qui relève les fonctions de la même façon
OUTILS_DU_CHOIX = re.compile(r"^tests/(cibles|choix|carte|carte_des_fonctions)\.py$|^tests/fonctions\.mjs$")
# Dans build/ : ce qui dit à l'élève témoin où chaque donnée s'écrit
OUTILS_DU_TEMOIN = re.compile(r"^build/(donnees|modules-standard)\.mjs$")
# Dans build/ : ce qui fabrique la page. Le reste contrôle, mesure ou publie.
FABRICATION = re.compile(
    r"^build/(construire|applis_atelier|politique_page)\.py$|^build/(fabriquer|fichiers-du-depot)\.mjs$"
)
CONTROLES = re.compile(
    r"^build/|^eslint\.config\.js$|^stylelint\.config\.mjs$|^jsconfig\.json$|^pyproject\.toml$|^\.prettier"
)


def git(*arguments):
    """La sortie d'une commande Git (noms de fichiers accentués écrits tels quels), ou None si elle échoue."""
    resultat = subprocess.run(
        ["git", "-c", "core.quotePath=false", *arguments], cwd=RACINE, capture_output=True, text=True, encoding="utf-8"
    )
    return resultat.stdout if resultat.returncode == 0 else None


def fichiers_modifies(base):
    """Les fichiers changés depuis la base : commits de la branche, modifications non enregistrées et fichiers nouveaux."""
    base_commune = (git("merge-base", base, "HEAD") or "").strip()
    trouves = set()
    # un fichier renommé compte deux fois : sous son ancien nom, celui que la carte connaît, et sous le nouveau
    noms = ["diff", "--name-only", "--no-renames"]
    for liste in (
        git(*noms, f"{base_commune}..HEAD") if base_commune else git(*noms, base),
        git(*noms, "HEAD"),
        git("ls-files", "--others", "--exclude-standard"),
    ):
        if liste is None:
            sys.exit(f"Comparaison impossible avec « {base} » (git fetch origin essai, ou --base).")
        trouves |= {ligne.strip() for ligne in liste.splitlines() if ligne.strip()}
    return sorted(trouves)


def modules_suite():
    """Les modules et les feuilles de style de la page, dans l'ordre de build/modules.txt."""
    lignes = [ligne.strip() for ligne in (RACINE / "build" / "modules.txt").read_text(encoding="utf-8").splitlines()]
    return [ligne for ligne in lignes if ligne and not ligne.startswith("#")]


def _debuts_des_lignes(texte):
    """debuts[k] : place de la ligne k (la première porte le numéro 1), en unités UTF-16."""
    debuts = [0, 0]
    for ligne in texte.splitlines(keepends=True):
        debuts.append(debuts[-1] + len(ligne.encode("utf-16-le")) // 2)
    return debuts


def _sans_code(texte, commentaires, debut, fin):
    """Ce passage n'est-il fait que de lignes vides et de commentaires ? La page n'en garde rien."""
    unites, restes = texte.encode("utf-16-le"), []
    for debut_du_commentaire, fin_du_commentaire in commentaires:
        if debut_du_commentaire < fin and debut < fin_du_commentaire:
            restes.append(unites[2 * debut : 2 * max(debut, debut_du_commentaire)])
            debut = fin_du_commentaire
    restes.append(unites[2 * debut : 2 * max(debut, fin)])
    return not b"".join(restes).decode("utf-16-le", "replace").strip()


def _touchees(fonctions, commentaires, texte, premiere, nombre):
    """Les fonctions touchées par « nombre » lignes à partir de « premiere » : la plus petite qui contient tout le
    passage, et celles qu'il recouvre en partie ou en entier. None parmi elles : du code hors de toute fonction."""
    if nombre == 0:
        return set()
    lignes = texte.splitlines()[premiere - 1 : premiere - 1 + nombre]
    debuts = _debuts_des_lignes(texte)
    dernier = len(debuts) - 1
    # sans les espaces du bord : la première ligne d'une fonction et sa dernière accolade lui appartiennent
    debut = debuts[min(premiere, dernier)] + len(lignes[0]) - len(lignes[0].lstrip())
    fin = debuts[min(premiere + nombre, dernier)] - 1
    if _sans_code(texte, commentaires, debut, fin):
        return set()
    contenant = [fonction for fonction in fonctions if fonction[1] <= debut and fin <= fonction[2] + 1]
    recouvertes = {
        fonction[0] for fonction in fonctions if fonction[1] < fin and debut < fonction[2] and fonction not in contenant
    }
    if contenant:
        return recouvertes | {min(contenant, key=lambda fonction: fonction[2] - fonction[1])[0]}
    return recouvertes | {None}


def fonctions_changees(ancien, nouveau, difference):
    """Les noms des fonctions touchées par une différence « git diff -U0 », avant et après ; None pour du code hors de
    toute fonction. Rend None si l'un des deux textes ne se lit pas."""
    textes = {"ancien": ancien, "nouveau": nouveau}
    noms, commentaires = nommer_les_fonctions(textes), nommer_les_fonctions(textes, "--commentaires")
    if noms["ancien"] is None or noms["nouveau"] is None:
        return None
    changees = set()
    for avant, combien_avant, apres, combien_apres in re.findall(
        r"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@", difference, re.M
    ):
        changees |= _touchees(noms["ancien"], commentaires["ancien"], ancien, int(avant), int(combien_avant or 1))
        changees |= _touchees(noms["nouveau"], commentaires["nouveau"], nouveau, int(apres), int(combien_apres or 1))
    return changees


def _a_encore(module, nom):
    """Ce module de src/ contient-il toujours une fonction de ce nom ?"""
    fichier = RACINE / "src" / module
    if not fichier.exists():
        return False
    noms = nommer_les_fonctions({module: fichier.read_text(encoding="utf-8")})[module]
    return noms is None or any(connue[0] == nom for connue in noms)


def appelants(carte, module, nom):
    """Les scénarios qui appellent cette fonction, d'après son nom. Une fonction numérotée (« forEach()#2 ») a pu changer
    de numéro : on prend toutes celles du même nom au même endroit. Une fonction venue d'un autre module depuis le relevé
    se reconnaît à son nom, s'il n'était porté que par ce module et que ce module ne l'a plus. Ensemble vide : personne de
    connu."""
    connues = carte.appelants.get(module, {})
    sans_numero = lambda texte: re.sub(r"#\d+", "", texte)
    meme_nom = [qui for autre, qui in connues.items() if sans_numero(autre) == sans_numero(nom)]
    if not meme_nom:
        ailleurs = [autre for autre, fonctions in carte.appelants.items() if autre != module and nom in fonctions]
        if len(ailleurs) == 1 and "/" not in nom and not _a_encore(ailleurs[0], nom):
            meme_nom = [carte.appelants[ailleurs[0]][nom]]
    return set().union(*meme_nom)


def groupe_reduit(carte, modules, tests):
    """Le plus petit groupe de scénarios (en durée, à peu près) qui, ensemble, appellent toutes les fonctions relevées de
    ces modules : le plus rentable d'abord, jusqu'à ce que plus rien ne manque."""
    restantes = {}
    for module in modules:
        communes = carte.communes(module)
        for nom, qui in carte.appelants.get(module, {}).items():
            possibles = {scenario for scenario in qui if scenario in tests}
            if possibles and nom not in communes:
                restantes[(module, nom)] = possibles
    choisis = []
    while restantes:
        gains = {}
        for qui in restantes.values():
            for scenario in qui:
                gains[scenario] = gains.get(scenario, 0) + 1
        meilleur = max(sorted(gains), key=lambda scenario: gains[scenario] / max(1, carte.duree(scenario)))
        choisis.append(meilleur)
        restantes = {cle: qui for cle, qui in restantes.items() if meilleur not in qui}
    return choisis


class Choix:
    """Le choix en cours : raisons par scénario, remarques, et ce qui oblige à lancer toute la suite."""

    def __init__(self, carte, tests, base):
        """carte : la Carte ; tests : la suite ; base : le commit de comparaison."""
        self.carte, self.tests, self.base = carte, tests, base
        self.raisons, self.remarques, self.tout = {}, [], []
        self.src_touche = False
        self.modules = modules_suite()

    def ajouter(self, noms, raison):
        """Ajoute des scénarios de la suite, ou des écrans de l'inventaire, avec leur raison."""
        for nom in noms:
            if nom.partition(":")[0] in self.tests:
                self.raisons.setdefault(nom, []).append(raison)

    def mentionnent(self, mot):
        """Les scénarios dont le texte cite ce mot."""
        textes = {nom: ICI / f"{nom}.py" for nom in self.tests}
        return [
            nom for nom, fichier in textes.items() if fichier.exists() and mot in fichier.read_text(encoding="utf-8")
        ]

    def emploient(self, fichier):
        """Les scénarios qui emploient ce fichier d'aide de tests/, directement ou par un autre : un module Python
        importé, un autre fichier nommé entre guillemets. Aucun s'il sert à trop de monde (EMPLOIS_AU_PLUS)."""
        textes = {chemin: chemin.read_text(encoding="utf-8") for chemin in ICI.glob("*.py")}
        vus, a_voir = set(), [ICI / fichier.name]
        while a_voir:
            chemin = a_voir.pop()
            importe = rf"^\s*(from {re.escape(chemin.stem)}\b|import [^#\n]*\b{re.escape(chemin.stem)}\b)"
            cite = importe if chemin.suffix == ".py" else rf"""["'/]{re.escape(chemin.name)}["']"""
            nouveaux = {autre for autre, texte in textes.items() if autre not in vus and re.search(cite, texte, re.M)}
            vus |= nouveaux
            a_voir.extend(nouveaux)
        return sorted(chemin.stem for chemin in vus if chemin.stem in self.tests) if len(vus) <= EMPLOIS_AU_PLUS else []

    def module_entier(self, modules, raison):
        """Le groupe réduit de ces modules ; pour un module sans fonction relevée (une table de données), celui des
        modules qui l'importent."""
        choisis = groupe_reduit(self.carte, modules, self.tests)
        if not choisis:
            choisis = groupe_reduit(self.carte, self.importateurs(modules), self.tests)
            raison += " (par les modules qui l'importent)"
        if choisis:
            self.ajouter(choisis, raison)
        else:
            self.remarques.append(
                f"{', '.join(modules)[:90]} : aucun scénario connu ne le fait travailler (socle seulement)"
            )

    def importateurs(self, modules):
        """Les modules de src/ qui importent l'un de ceux-ci."""
        fins = tuple("/" + pathlib.PurePosixPath(module).name + '"' for module in modules)
        trouves = []
        for module in self.modules:
            if module.endswith(".js") and (RACINE / "src" / module).exists():
                texte = (RACINE / "src" / module).read_text(encoding="utf-8")
                chemins = re.findall(r'^(?:import|\}|export) [^;]*?from ("[^"]+")', texte, re.M)
                dossier = pathlib.PurePosixPath(module).parent
                voulus = {os.path.normpath(dossier / chemin.strip('"')) for chemin in chemins if chemin.endswith(fins)}
                if voulus & {os.path.normpath(visé) for visé in modules}:
                    trouves.append(module)
        return trouves

    def module_modifie(self, fichier, module):
        """Un module JavaScript : les scénarios des fonctions changées, sinon le groupe réduit du module."""
        self.src_touche = True
        ancien = git("show", f"{self.base}:{fichier}") if self.base else None
        nouveau = (RACINE / fichier).read_text(encoding="utf-8") if (RACINE / fichier).exists() else None
        if ancien is None:
            return self.module_entier([module], f"{fichier} (module neuf)")
        if nouveau is None:  # retiré ou renommé : tous ceux qui appelaient ses fonctions
            return self.designer(module, set(self.carte.appelants.get(module, {})))
        changees = fonctions_changees(ancien, nouveau, git("diff", "-U0", self.base, "--", fichier) or "")
        if changees is None:
            return self.module_entier([module], f"{fichier} (illisible)")
        self.designer(module, changees)

    def designer(self, module, changees):
        """Les scénarios et les écrans qui appellent ces fonctions ; le groupe réduit du module pour celles que personne
        de précis n'appelle. changees : des noms, ou None pour du code hors de toute fonction."""
        communes, sans_designation = self.carte.communes(module), []
        for nom in sorted(changees, key=str):
            qui = appelants(self.carte, module, nom) if nom and nom not in communes else set()
            self.ajouter(sorted(scenario for scenario in qui if not est_un_ecran(scenario)), f"{module} › {nom}")
            ecrans = sorted(scenario for scenario in qui if est_un_ecran(scenario))
            if len(ecrans) <= ECRANS_AU_PLUS:
                self.ajouter(ecrans, f"{module} › {nom}")
            if not qui - set(ecrans) and (len(ecrans) > ECRANS_AU_PLUS or not ecrans):
                sans_designation.append(nom or "hors de toute fonction")
        if sans_designation:
            self.module_entier([module], f"{module}, groupe réduit : {', '.join(sans_designation)[:80]}")

    def feuille_modifiee(self, fichier, feuille):
        """Une feuille de style suit le module du même nom ; à défaut, ceux de son dossier."""
        self.src_touche = True
        javascript = [module for module in self.modules if module.endswith(".js")]
        jumeau = feuille[:-4] + ".js"
        if feuille.startswith("styles/"):
            self.tout.append(fichier)
        elif jumeau in javascript:
            self.module_entier([jumeau], fichier)
        else:
            dossier = feuille.rsplit("/", 1)[0] + "/"
            self.module_entier([module for module in javascript if module.startswith(dossier)], fichier)

    def fichier_de_src(self, fichier):
        """Range un fichier de src/ : module, feuille de style, pont des applis, types, ou inconnu (toute la suite)."""
        module = fichier[len("src/") :]
        if module.startswith("applis/") and module not in self.modules:
            self.src_touche = True
            self.module_entier(["applis/applis.js"], fichier)
            self.ajouter(self.mentionnent("pont"), fichier)
        elif module.endswith(".d.ts"):
            self.ajouter(["logique"], fichier)  # des types : la page n'en garde rien, les contrôles les lisent
        elif module.endswith(".js"):
            self.module_modifie(fichier, module)
        elif module.endswith(".css"):
            self.feuille_modifiee(fichier, module)
        else:
            self.tout.append(fichier)

    def fichier_de_tests(self, fichier):
        """Range un fichier de tests/ : un scénario se lance lui-même, un fichier d'aide lance ceux qui l'emploient, ce
        qui sert à tous lance tout."""
        chemin = pathlib.PurePosixPath(fichier)
        if re.match(r"^tests/inventaire(_\w+\.py|-reference\.json)$", fichier):
            ecrans, lisible = ecrans_de_l_inventaire_changes(self.base)
            if not lisible:
                self.remarques.append("l'inventaire du départ ne se relit pas : tous ses écrans, par prudence")
            self.ajouter([f"inventaire:{ecran}" for ecran in ecrans], fichier)
        elif chemin.parent.name == "tests" and chemin.stem in self.tests:
            self.ajouter([chemin.stem], fichier)
        elif fichier.startswith("tests/logique/"):
            self.ajouter(["logique"], fichier)
        elif chemin.parent.name != "tests" and self.mentionnent(chemin.parts[1]):
            self.ajouter(self.mentionnent(chemin.name) or self.mentionnent(chemin.parts[1]), fichier)
        else:
            # une liste de dépendances (.txt) peut changer la page de chaque scénario : elle lance tout
            emplois = self.emploient(chemin) if chemin.suffix != ".txt" else []
            if emplois:
                self.ajouter(emplois, fichier)
            else:
                self.tout.append(fichier)  # commun.py, repos.js, requirements.txt…

    def ranger(self, fichier):
        """Range un fichier modifié et ajoute ce qu'il demande de lancer."""
        parties = pathlib.PurePosixPath(fichier).parts
        if OUTILS_DU_CHOIX.match(fichier):
            self.ajouter(["garde_choix", "eleve_temoin"], fichier)
        elif NEUTRES.match(fichier):
            return
        elif fichier.startswith("tests/"):
            self.fichier_de_tests(fichier)
        elif fichier.startswith("src/"):
            self.fichier_de_src(fichier)
        elif fichier.startswith("themes/"):
            self.src_touche = True
            self.ajouter([nom for nom in self.tests if nom.startswith("themes_")], fichier)
        elif fichier.startswith("atelier-applis/"):
            # les sources d'une appli : les scénarios des applis et ceux qui la nomment ; le canevas commun : les premiers
            dans_une_appli = parties[2:] if parties[1] == "_sources" else parties[1:]
            nommee = self.mentionnent(dans_une_appli[0]) if len(dans_une_appli) > 1 else []
            self.ajouter(SCENARIOS_DES_APPLIS + nommee, fichier)
        elif fichier.startswith("classe-de-demonstration/"):
            self.ajouter(SCENARIOS_DE_LA_DEMONSTRATION, fichier)
        elif fichier.startswith("tauri/"):
            self.ajouter(self.mentionnent("__TAURI__") + ["mises_a_jour", "csp_application"], fichier)
        elif fichier == "build/modules.txt":
            # l'ordre des feuilles de style compte ; les modules, eux, suivent leurs import
            if re.search(r"^[-+][^-+].*\.css", git("diff", "-U0", self.base or "HEAD", "--", fichier) or "", re.M):
                self.tout.append(fichier)
            self.ajouter(SCENARIOS_DES_CONTROLES, fichier)
        elif CONTROLES.match(fichier) and not FABRICATION.match(fichier):
            self.ajouter(SCENARIOS_DES_CONTROLES, fichier)
            if OUTILS_DU_TEMOIN.match(fichier):
                self.ajouter(["eleve_temoin"], fichier)
        else:
            self.tout.append(fichier)  # la fabrication, vendor/, config/, package.json, inconnu : prudence

    def conclure(self):
        """Ajoute le socle, les scénarios jamais relevés et, s'il le faut, toute la suite (sauf l'inventaire entier)."""
        if self.tout:
            raison = "toute la suite (" + ", ".join(self.tout[:3]) + (" …" if len(self.tout) > 3 else "") + ")"
            self.ajouter([nom for nom in self.tests if nom != "inventaire"], raison)
            self.remarques.append("inventaire entier : avant une bêta, ou avant et après une refonte (« --tous »)")
        elif self.src_touche:
            self.ajouter(SOCLE, "socle")
            absents = [nom for nom in self.carte.absents(self.tests) if nom != "inventaire"]
            self.ajouter(absents, "jamais relevé")
            if absents:
                self.remarques.append(
                    f"{len(absents)} scénario(s) jamais relevé(s), lancés par prudence : python3 tests/cibles.py --carte"
                )


def deplier_le_depart(base, dossier):
    """Pose dans ce dossier l'inventaire de la base, avec src/ à côté : en se chargeant, sa description lit des modules."""
    a_la_racine = [
        nom for nom in (git("ls-tree", "--name-only", base) or "").splitlines() if nom in ("src", "package.json")
    ]
    essais = (git("ls-tree", "--name-only", base, "tests/") or "").splitlines()
    inventaire = [nom for nom in essais if re.match(r"^tests/inventaire[_-]", nom)]
    archive = subprocess.run(
        ["git", "archive", "--format=tar", base, "--", *a_la_racine, *inventaire],
        cwd=RACINE,
        capture_output=True,
        check=True,
    )
    with tarfile.open(fileobj=io.BytesIO(archive.stdout)) as fichiers:
        fichiers.extractall(dossier, filter="data")


def ecrans_de_l_inventaire_changes(base):
    """Les écrans dont la description, les fonctions ou la référence ont changé depuis la base, et si celle-ci se relit
    encore (sinon, tous les écrans)."""
    lire = (
        "import json, sys; sys.path.insert(0, sys.argv[1]); import inventaire_donnees as d; "
        "r = json.load(open(sys.argv[1] + '/inventaire-reference.json', encoding='utf-8')); "
        "print(json.dumps({e: [repr(v), [[repr(f), r.get(f['id'])] for f in d.FONCTIONS if f['ecran'] == e]] "
        "for e, v in d.ECRANS.items()}))"
    )
    # -B : rien ne s'écrit à côté des fichiers lus
    lire_le_dossier = lambda dossier: json.loads(
        subprocess.run(
            [sys.executable, "-B", "-c", lire, str(dossier)], capture_output=True, text=True, check=True
        ).stdout
    )
    maintenant = lire_le_dossier(ICI)
    with tempfile.TemporaryDirectory() as dossier:
        try:
            deplier_le_depart(base or "HEAD", dossier)
            avant = lire_le_dossier(pathlib.Path(dossier) / "tests")
        except (subprocess.CalledProcessError, ValueError):
            avant = {}  # l'ancienne description ne se lit plus : tous les écrans
    return [ecran for ecran, contenu in maintenant.items() if contenu != avant.get(ecran)], bool(avant)


def choisir(fichiers, carte, tests, base=None):
    """{scénario ou écran: [raisons]} et la liste des remarques, pour ces fichiers modifiés depuis la base (un commit)."""
    choix = Choix(carte, tests, base)
    for fichier in fichiers:
        choix.ranger(fichier)
    choix.conclure()
    return choix.raisons, choix.remarques
