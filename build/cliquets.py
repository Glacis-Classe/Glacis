"""Cliquets de propreté (audit de sécurité et de propreté du 13 novembre 2026).

Comme build/valeurs.py pour les couleurs et les rayons, on compte dans chaque module de src/ :
  - catch-vide (modules .js) : les « catch {} » et « catch (e) {} » vides, qui font disparaître une erreur sans trace.
    Une erreur qui cache un problème de données se note par JournalErreurs.rattrapee(e, "où") ; un « catch {} » reste
    permis pour ce qui peut échouer sans conséquence (stockage du navigateur plein, focus, police absente…), mais pas
    au-delà du nombre d'aujourd'hui ;
  - important (feuilles .css) : les déclarations « !important » ;
  - plan (feuilles .css) : les z-index écrits en nombre à partir de 10 (les six plans communs sont des variables
    --rf-z-* de src/styles/charte.css ; un petit z-index local, de 0 à 9, reste libre) ;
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
  - bouton (feuilles .css ; charte § 14, article 8) : une règle qui donne sa forme à un bouton (sélecteur avec
    « button » ou « btn », et hauteur, marge intérieure, arrondi ou fond) hors de styles/composants.css. Un bouton
    nouveau emploie un composant commun (.btn, .btnIc, .valeur, .pasApas, .capsule) ; une feuille d'écran ne refait pas
    un bouton.
Les nombres permis sont dans build/cliquets-autorises.txt (« module mesure nombre »). Ils ne peuvent que DIMINUER ; un
module absent de la liste n'a droit à rien. La construction échoue au-delà.

    python build/construire.py --abaisser-valeurs   -> réécrit aussi cette liste avec les nombres d'aujourd'hui

N'augmenter un nombre à la main qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""

import re

# une mesure apparue après la première écriture de la liste (emoji, pictogramme, bouton) part de l'état du jour où
# elle apparaît : abaisser() l'inscrit avec les nombres d'aujourd'hui, puis elle ne peut que diminuer comme les autres
NOUVELLES = ("emoji", "pictogramme", "bouton", "console-sans-journal")
# l'emplacement unique des pictogrammes et des boutons
PICTOS_PERMIS = (
    "coeur/icones.js",
    "coeur/icones-illustrees.js",
    "outils/icones-illustrees.js",
    "outils/icones-outils.js",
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

CATCH_VIDE = re.compile(r"\bcatch\s*(?:\(\s*[\w$]*\s*\))?\s*\{\s*\}")
OBSERVATEUR = re.compile(r"\bnew\s+MutationObserver\b")
IMPORTANT = re.compile(r"!\s*important\b")
PLAN = re.compile(r"z-index\s*:\s*(-?\d+)")


def sans_commentaires_css(css):
    """Le texte d'une feuille sans ses commentaires /* … */."""
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def sans_commentaires_js(texte):
    """les commentaires /* … */ et // … (sauf « :// » d'une adresse) retirés, approximativement"""
    texte_nu = re.sub(r"/\*.*?\*/", "", texte, flags=re.S)
    return re.sub(r"(^|[\s;{}(,])//[^\n]*", r"\1", texte_nu)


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


def compter(module, texte):
    """{mesure: nombre} pour un module."""
    if module.endswith(".js"):
        return {
            "catch-vide": len(CATCH_VIDE.findall(texte)),
            "observateur": len(OBSERVATEUR.findall(texte)),
            "emoji": emojis(texte),
            "pictogramme": 0 if module in PICTOS_PERMIS else len(PICTO.findall(sans_commentaires_js(texte))),
            "console-sans-journal": avertissements_sans_journal(texte),
        }
    css_nu = sans_commentaires_css(texte)
    return {
        "important": len(IMPORTANT.findall(css_nu)),
        "plan": sum(1 for plan in PLAN.findall(css_nu) if int(plan) >= 10),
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


def verifier(textes, chemin):
    """textes : {module: contenu}. Renvoie (dépassements, nombre de modules allégés)."""
    autorise, trop, moins = lire(chemin), [], set()
    for module, texte in textes.items():
        for mesure, n in compter(module, texte).items():
            permis = autorise.get((module, mesure), 0)
            if n > permis:
                trop.append(f"{module} : {n} {mesure}, {permis} permis")
            if n < permis:
                moins.add(module)
    return trop, len(moins)


ENTETE = """# Cliquets de propreté (voir build/cliquets.py) : « module mesure nombre ». Ces nombres ne peuvent que DIMINUER.
# catch-vide : « catch {} » des modules .js ; observateur : « new MutationObserver » (lot 4) ; important : « !important » des feuilles ; plan : z-index en nombre >= 10.
# emoji : symboles dans les commandes (.js) ; pictogramme : dessin d'icône hors de coeur/icones.js (.js) ; bouton : forme de bouton hors de styles/composants.css (.css) (lot H0).
# console-sans-journal : « console.warn » sans JournalErreurs.rattrapee dans les trois lignes qui suivent (.js).
# Après un nettoyage : « python build/construire.py --abaisser-valeurs ». Un module absent n'a droit à rien.
# N'augmenter un nombre qu'exceptionnellement, en expliquant pourquoi dans le message du commit.
"""


def abaisser(textes, chemin, creer=False):
    """Réécrit la liste : chaque nombre devient min(permis, actuel). creer=True : première écriture de la liste. Une mesure
    de NOUVELLES encore absente de la liste y entre avec les nombres d'aujourd'hui."""
    autorise, lignes, n = lire(chemin), [], 0
    connues = {mesure for _, mesure in autorise}
    for module, texte in sorted(textes.items()):
        for mesure, actuel in sorted(compter(module, texte).items()):
            permis = autorise.get(
                (module, mesure), actuel if creer or (mesure in NOUVELLES and mesure not in connues) else 0
            )
            if min(actuel, permis) != permis:
                n += 1
            if min(actuel, permis):
                lignes.append(f"{module} {mesure} {min(actuel, permis)}")
    chemin.write_text(ENTETE + "\n".join(lignes) + "\n", encoding="utf-8")
    return n
