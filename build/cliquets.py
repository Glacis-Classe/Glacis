"""Cliquets de propreté (audit de sécurité et de propreté du 13 novembre 2026).

On compte dans chaque module de src/ (les couleurs et rayons en dur, les « !important » et les z-index en nombre des
feuilles sont comptés à part, par Stylelint : build/plafonds-css.mjs) :
  (Les « catch {} » vides ne sont plus comptés ici : la règle ESLint « no-empty » les couvre, avec un plafond par fichier
  dans build/plafonds.json ; voir build/plafonds.mjs.)
  - observateur (modules .js, depuis la restructuration) : les « new MutationObserver ». Un module réagit
    à une accroche plutôt que de redessiner après coup ; un observateur gardé est justifié dans l'en-tête du module ;
  - emoji (modules .js, harmonisation ; charte § 14, article 2) : les émojis et symboles typographiques (flèches,
    triangles ◀ ▶, ⏮ ⏭, ✕ ✓, ⚙, ⤢, le signe −…) écrits sur une ligne qui fabrique une commande (« <button », « btn »),
    hors commentaires. Une commande montre un pictogramme de coeur/icones.js. Les émojis des contenus (élèves, thèmes)
    ne sont pas comptés quand ils ne sont pas sur une ligne de commande ;
  - pictogramme (modules .js) : un pictogramme dessiné à part (dessin « viewBox="0 0 24 24" », la grille des
    pictogrammes) ou ajouté à ICONES hors de coeur/icones.js (« ICONES.nom = », « ICONES.nom ||= »). Un pictogramme nouveau s'ajoute
    dans coeur/icones.js, avec son sens dans le lexique (charte § 14.2) ;
  - console-sans-journal (modules .js, 13 décembre 2026) : les « console.warn » qui ne sont pas suivis, dans les trois
    lignes, d'un JournalErreurs.rattrapee : un échec vu seulement dans la console ne se retrouve pas sur le poste de
    la classe (Réglages › Journal des erreurs). Un avertissement sans conséquence (icône inconnue, ancienne coquille,
    repli prévu) peut rester dans la console, mais pas au-delà du nombre d'aujourd'hui ;
  - couleur-en-dur-js (modules .js, garde-fou G3, 19 décembre 2026) : une couleur écrite en dur dans le JavaScript (« #fff »,
    « #1b3a57 », « rgba(0, 0, 0, .4) », « hsl(…) ») : style posé par le code, dessin, canvas, SVG écrit en chaîne. Stylelint ne lit
    que les feuilles .css ; une couleur posée par le JavaScript compte comme dans une feuille. Une couleur de thème ou de
    dessin se range dans une variable --rf-* ou --vr-* (charte), ou dans le module de données de ce dessin. Les modules
    de PICTOS_PERMIS (les pictogrammes dessinés) ne sont pas comptés : leurs couleurs sont leur dessin ;
  - url-objet-sans-retour (modules .js, garde-fou G12) : un « URL.createObjectURL » qui n'a pas son « URL.revokeObjectURL » dans
    le même module (nombre de créations moins nombre de révocations, jamais moins de 0). Une adresse d'objet garde son contenu
    en mémoire jusqu'à la fermeture de la page : une adresse créée à chaque export ou chaque aperçu s'accumule. Une adresse qui
    doit vivre aussi longtemps que la page (l'aperçu d'une fenêtre ouverte, une feuille de style) le dit dans un commentaire
    contenant « sans revokeObjectURL » (et pourquoi) : elle n'est pas comptée ;
  - bouton (feuilles .css ; charte § 14, article 8) : une règle qui donne sa forme à un bouton (sélecteur avec
    « button » ou « btn », et hauteur, marge intérieure, arrondi ou fond) hors de styles/composants.css. Un bouton
    nouveau emploie un composant commun (.btn, .btnIc, .valeur, .pasApas, .capsule) ; une feuille d'écran ne refait pas
    un bouton.
Les nombres permis sont dans build/cliquets-autorises.txt (« module mesure nombre »). Ils ne peuvent que DIMINUER ; un
module absent de la liste n'a droit à rien. La construction échoue au-delà. Les mesures de A_SEMER (couleur-en-dur-js,
url-objet-sans-retour) sont comptées dès maintenant mais ne bloquent rien tant que la liste ne les a pas semées :
« python build/construire.py --abaisser-valeurs » leur donne les nombres d'aujourd'hui et écrit la ligne « # actives : … »
qui les met en vigueur.

    python build/construire.py --abaisser-valeurs   -> réécrit cette liste avec les nombres d'aujourd'hui, jamais plus hauts

N'augmenter un nombre à la main qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""

import re

# une mesure apparue après la première écriture de la liste (emoji, pictogramme, bouton) part de l'état du jour où
# elle apparaît : abaisser() l'inscrit avec les nombres d'aujourd'hui, puis elle ne peut que diminuer comme les autres
NOUVELLES = ("emoji", "pictogramme", "bouton", "console-sans-journal")
# mesures posées par les garde-fous G3 et G12 : comptées tout de suite, mais sans plafond avant le premier abaissement (qui
# inscrit « # actives : … » dans la liste) ; ensuite, un module absent de la liste n'a droit à aucune couleur ni adresse
A_SEMER = ("couleur-en-dur-js", "url-objet-sans-retour")
# l'emplacement unique des pictogrammes et des boutons
PICTOS_PERMIS = (
    "coeur/icones.js",
    "coeur/icones-gamme.js",
    "coeur/icones-illustrees.js",
    "coeur/icones-outils.js",
    "outils/balance-objets.js",  # objets de la Balance dessinés (illustrations, pas des commandes)
)
BOUTONS_PERMIS = ("styles/composants.css",)
SYMBOLE = re.compile(
    "[\u2190-\u21ff\u2212\u2300-\u23ff\u25a0-\u25ff\u2600-\u27bf\u2900-\u297f\u2b00-\u2bff\U0001f000-\U0001faff]"
)
LIGNE_COMMANDE = re.compile(r"<button|\bbtn\b|\.btn|\bbtn[A-Z]")
PICTO = re.compile(r'viewBox="0 0 24 24"|\bICONES\.[A-Za-z_$][\w$]*\s*(?:\|\|)?=(?!=)')
REGLE = re.compile(r"([^{}]+)\{([^{}]*)\}")
FORME = re.compile(r"(?:^|;)\s*(?:min-)?(?:height|padding(?:-[a-z]+)?|border-radius|background(?:-color)?)\s*:")

OBSERVATEUR = re.compile(r"\bnew\s+MutationObserver\b")
# une couleur écrite en dur : #rgb, #rgba, #rrggbb, #rrggbbaa ou une fonction de couleur (rgb, rgba, hsl, hsla, hwb)
COULEUR_EN_DUR = re.compile(
    r"#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])|\b(?:rgba?|hsla?|hwb)\("
)
# un commentaire, une chaîne, un gabarit, ou une expression régulière (un « / » qui suit un signe : « (/a\/b/) »)
JETON_JS = re.compile(
    r"//[^\n]*|/\*.*?\*/|\"(?:[^\"\\\n]|\\.)*\"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`"
    r"|(?<=[(,=:\[!&|?{};])\s*/(?![*/])(?:[^/\\\n\[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/[a-z]*",
    re.S,
)
CREATION_URL_OBJET = re.compile(r"\bcreateObjectURL\s*\(")
REVOCATION_URL_OBJET = re.compile(r"\brevokeObjectURL\s*\(")
URL_OBJET_GARDEE = re.compile(r"sans\s+revokeObjectURL")


def sans_commentaires_css(css):
    """Le texte d'une feuille sans ses commentaires /* … */."""
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def sans_commentaires_js(texte):
    """Le texte sans ses commentaires /* … */ et // … Les chaînes, les gabarits et les expressions régulières sont lus
    d'abord, en entier : un « image/* » ou une adresse « https:// » écrits dans un texte ne cachent pas le code qui suit."""
    return JETON_JS.sub(lambda trouve: "" if trouve.group(0)[:2] in ("//", "/*") else trouve.group(0), texte)


def emojis(texte):
    """Le nombre de symboles écrits sur une ligne qui fabrique une commande (bouton)."""
    return sum(
        len(SYMBOLE.findall(ligne))
        for ligne in sans_commentaires_js(texte).splitlines()
        if LIGNE_COMMANDE.search(ligne)
    )


def boutons_css(css):
    """Le nombre de règles qui donnent sa forme à un bouton (sélecteur de bouton et déclaration de forme)."""
    return sum(
        1 for sel, decl in REGLE.findall(css) if re.search(r"\bbutton\b|btn", sel, re.I) and FORME.search(decl.strip())
    )


def avertissements_sans_journal(texte):
    """Le nombre de « console.warn » sans JournalErreurs.rattrapee dans les trois lignes qui suivent."""
    lignes = texte.split("\n")
    return sum(
        1
        for rang, ligne in enumerate(lignes)
        if "console.warn(" in ligne
        and not any("JournalErreurs.rattrapee(" in suite for suite in lignes[rang : rang + 4])
    )


def urls_objet_sans_retour(texte):
    """Le nombre de « createObjectURL » du module sans « revokeObjectURL » pour la défaire (jamais moins de 0). Un
    commentaire « sans revokeObjectURL : raison » excuse une création."""
    code = sans_commentaires_js(texte)
    creations = len(CREATION_URL_OBJET.findall(code))
    revocations = len(REVOCATION_URL_OBJET.findall(code))
    return max(0, creations - revocations - len(URL_OBJET_GARDEE.findall(texte)))


def compter(module, texte):
    """{mesure: nombre} pour un module."""
    if module.endswith(".js"):
        code = sans_commentaires_js(texte)
        return {
            "observateur": len(OBSERVATEUR.findall(texte)),
            "emoji": emojis(texte),
            "pictogramme": 0 if module in PICTOS_PERMIS else len(PICTO.findall(code)),
            "console-sans-journal": avertissements_sans_journal(texte),
            "couleur-en-dur-js": 0 if module in PICTOS_PERMIS else len(COULEUR_EN_DUR.findall(code)),
            "url-objet-sans-retour": urls_objet_sans_retour(texte),
        }
    css_nu = sans_commentaires_css(texte)
    return {
        "bouton": 0 if module in BOUTONS_PERMIS else boutons_css(css_nu),
    }


def lire(chemin):
    """Les plafonds de la liste : {(module, mesure): nombre} ; vide si la liste n'existe pas."""
    plafonds = {}
    if chemin.exists():
        for ligne in chemin.read_text(encoding="utf-8").splitlines():
            if ligne.strip() and not ligne.startswith("#"):
                module, mesure, nombre = ligne.split()
                plafonds[(module, mesure)] = int(nombre)
    return plafonds


def lire_actives(chemin):
    """Les mesures de A_SEMER que la liste a déjà semées (ligne « # actives : mesure mesure ») ; vide si la liste manque."""
    if not chemin.exists():
        return set()
    for ligne in chemin.read_text(encoding="utf-8").splitlines():
        if ligne.startswith("# actives :"):
            return set(ligne.removeprefix("# actives :").split())
    return set()


def verifier(textes, chemin, toutes_les_mesures=False):
    """textes : {module: contenu}. Renvoie (dépassements, nombre de modules allégés). Une mesure de A_SEMER ne compte
    qu'une fois semée dans la liste ; « toutes_les_mesures » (les fautes glissées de tests/garde_fou_noms.py) la compte
    d'office."""
    autorise, trop, moins = lire(chemin), [], set()
    actives = lire_actives(chemin)
    for module, texte in textes.items():
        for mesure, n in compter(module, texte).items():
            if mesure in A_SEMER and mesure not in actives and not toutes_les_mesures:
                continue
            permis = autorise.get((module, mesure), 0)
            if n > permis:
                trop.append(f"{module} : {n} {mesure}, {permis} permis")
            if n < permis:
                moins.add(module)
    return trop, len(moins)


ENTETE = """# Cliquets de propreté (voir build/cliquets.py) : « module mesure nombre ». Ces nombres ne peuvent que DIMINUER.
# observateur : « new MutationObserver » ;
# emoji : symboles dans les commandes (.js) ; pictogramme : dessin d'icône hors de coeur/icones.js (.js) ; bouton : forme de bouton hors de styles/composants.css (.css) (lot H0).
# console-sans-journal : « console.warn » sans JournalErreurs.rattrapee dans les trois lignes qui suivent (.js).
# couleur-en-dur-js : couleur écrite en dur dans le JavaScript (« #fff », « rgba(…) »), hors dessins des pictogrammes (.js) ;
# url-objet-sans-retour : « createObjectURL » sans « revokeObjectURL » dans le même module (.js).
# Après un nettoyage : « python build/construire.py --abaisser-valeurs ». Un module absent n'a droit à rien.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""


def abaisser(textes, chemin, creer=False):
    """Réécrit la liste : chaque nombre devient min(permis, actuel). creer=True : première écriture de la liste. Une mesure
    de NOUVELLES encore absente de la liste y entre avec les nombres d'aujourd'hui."""
    autorise, lignes, n = lire(chemin), [], 0
    connues = {mesure for _, mesure in autorise}
    a_semer = set(A_SEMER) - lire_actives(chemin)
    for module, texte in sorted(textes.items()):
        for mesure, actuel in sorted(compter(module, texte).items()):
            nouvelle = mesure in a_semer or (mesure in NOUVELLES and mesure not in connues)
            permis = autorise.get((module, mesure), actuel if creer or nouvelle else 0)
            if min(actuel, permis) != permis:
                n += 1
            if min(actuel, permis):
                lignes.append(f"{module} {mesure} {min(actuel, permis)}")
    actives = f"# actives : {' '.join(A_SEMER)}\n"
    chemin.write_text(ENTETE + actives + "\n".join(lignes) + "\n", encoding="utf-8")
    return n
