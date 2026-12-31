"""« Verrouiller » ferme tous les écrans protégés. La liste vient de Glacis lui-même (EcransProteges.liste) : chaque écran est
ouvert avec le code, puis Glacis est verrouillé. Plus aucune de ses fenêtres n'est là, le texte protégé n'est nulle part dans
la page, le même geste redemande le code, et rien ne s'écrit dans le dossier. Puis un remplaçant fait les mêmes gestes : rien ne
s'ouvre pour lui.

Un écran neuf s'ajoute dans ECRANS ; tests/logique/ecrans-proteges.test.js le rappelle. Classe fictive, mardi 10 novembre
2026, code 1234."""

import asyncio, json
from typing import Awaitable, Callable, NamedTuple
from playwright.async_api import async_playwright
from commun import jusqua, lancer, mettre_l_ordinateur_a, url, verifier
from prenom_modifie import LIRE, POSER
from remplacant_notice import IMPORTER, docx, paragraphe

CODE = "1234"
MARDI = "2026-11-10"
NOTE = "Lina confond encore deux sons."
BILAN = "Semaine difficile pour Adam."
MOT_DES_PARENTS = "Rendez-vous annoncé par la famille."
NOTE_DU_CALENDRIER = "Équipe éducative de Bruno."
MESSAGE = "Bruno a pleuré en récréation."
ANCIEN = "Zébulon"
COMPETENCE = "Lire des syllabes simples"
BILAN_DE_FICHE = "Bruno à revoir seul, sans le groupe."
NOTICE = "Lina a une trousse d'urgence dans l'armoire."

PAVE = ".codeSecretPave"
DIALOGUE = ".fenetreDialogue"


async def executer(page, expression):
    """Lance une fonction de Glacis, comme après un geste, sans attendre sa fin : elle attend peut-être le code."""
    await page.keyboard.press("Shift")
    await page.evaluate(f"() => {{ {expression}; }}")


def par(expression):
    """Un écran qui s'ouvre par une fonction de Glacis."""
    return lambda page: executer(page, expression)


async def ouvrir_les_reglages_d_explorer(page):
    """Explorer, puis sa roue dentée."""
    await executer(page, "if (!Applis.ouvert) Applis.ouvrir()")
    await page.locator("#explorerBoutonReglages").wait_for()
    await page.click("#explorerBoutonReglages")


async def modifier_le_calendrier(page):
    """Le calendrier, puis « Modifier »."""
    if not await page.locator("#calEdit").count():
        await executer(page, "VueCal.ouvrir()")
    await page.click("#calEdit")


async def ouvrir_un_jour_du_calendrier(page):
    """En modification, un clic sur le jour ouvre son éditeur, où se lit la note personnelle."""
    await page.click(f'.calendrierJour[data-date-jour="{MARDI}"]')


async def copier_un_jour_de_l_emploi_du_temps(page):
    """« Copier une journée » de l'emploi du temps vers le mardi : le code est demandé au moment d'écrire."""
    await executer(page, "EdtSemaine.copierType('lundi')")
    await page.click(f"{DIALOGUE} input[type=checkbox]")
    await page.click(f"{DIALOGUE} [data-ok]")


async def corriger_un_repas(page):
    """L'historique de la cantine se lit sans code ; un clic sur un prénom le demande."""
    if not await page.locator("#cantineHistoriqueEleves").count():
        await executer(page, "Cantine.ouvrir()")
        await page.click("[data-onglet-cantine=historique]")
        await page.locator("[data-jour-cantine]").first.click()
    await page.locator("#cantineHistoriqueEleves [data-eleve=Bruno]").click()


async def cliquer_sur_une_note_du_bilan(page):
    """Le bilan du jour se voit et se coche sans code ; un clic dans une note le demande."""
    if not await page.locator("#apresClasseBilan .journeeNote").first.is_visible():
        await executer(page, f"Preparer.ouvrir('jour', dateDuTexte('{MARDI}'))")
        if "Afficher" in await page.locator("#preparerBilanBascule").inner_text():
            await page.click("#preparerBilanBascule")
    await page.locator("#apresClasseBilan .journeeNote").first.click()


async def cliquer_sur_le_bilan_d_une_fiche(page):
    """Une fiche de préparation s'ouvre sans code, avec son aperçu ; écrire dans son bilan le demande."""
    champ = page.locator('[data-champ-fiche="bilan"]')
    if not await champ.count():
        await executer(page, "FichesPrep.editer('fiche-essai')")
        await executer(page, "FichesPrep.ouvrirFenetre('fiche-essai')")  # sa fenêtre aussi, comme pendant l'activité
    await champ.press("Enter")  # au clavier : la fenêtre de la fiche peut le recouvrir


class Ecran(NamedTuple):
    """Un écran protégé : le geste qui demande le code, ce qu'on voit une fois le code donné (rien : le geste s'écrit et ne
    montre rien de plus), et un texte de la classe qui ne se lit que là."""

    ouvrir: Callable[[object], Awaitable[None]]
    montre: str = ""
    secret: str = ""
    ensuite: Callable[[object], Awaitable[None]] | None = None


ECRANS = {
    "Rapport du jour": Ecran(
        par(f"JourneeFaites.ouvrir(dateDuTexte('{MARDI}'))"), "#panneau-rapportjour .panneauCorps", NOTE
    ),
    "Rapport de la semaine": Ecran(par("Rapport.ouvrir()"), "#rapportBilan", BILAN),
    "Élèves de la classe": Ecran(par("Crochets.annoncer('classe:ouvrir')"), "#classeTrierAlphabetique", ANCIEN),
    "Corriger l'historique de l'appel": Ecran(
        par("Appel.editer('2026-11-09', 'Lina')"), "#appelEditionNote", MOT_DES_PARENTS
    ),
    "Corriger l'historique de la cantine": Ecran(corriger_un_repas),
    "Prévoir une absence": Ecran(par("Appel.prevoir()"), "#appNom"),
    "Réglages": Ecran(par("ouvrirReglages()"), "#panneau-reglages"),
    "Réglages d'Explorer": Ecran(ouvrir_les_reglages_d_explorer, ".explorerReglages"),
    "Modifier le calendrier": Ecran(
        modifier_le_calendrier, "#panneau-jour", NOTE_DU_CALENDRIER, ensuite=ouvrir_un_jour_du_calendrier
    ),
    "Emploi du temps": Ecran(copier_un_jour_de_l_emploi_du_temps),
    "Résultats des élèves": Ecran(par("Resultats.ouvrir()"), "#resultatsReglages", COMPETENCE),
    "Notes de l'enseignant": Ecran(
        par("Deroule.note(0, creneaux(maintenant())[0])"), f"{DIALOGUE} #champTexteDialogue", NOTE
    ),
    "Notes du bilan": Ecran(cliquer_sur_une_note_du_bilan, ".journeeNote:not([readonly])", NOTE),
    "Bilan d'une fiche": Ecran(
        cliquer_sur_le_bilan_d_une_fiche, '[data-champ-fiche="bilan"]:not([readonly])', BILAN_DE_FICHE
    ),
    "Ce que l’assistant peut faire": Ecran(par("Assistant.reglerActions()"), ".assistantReglage"),
    "Tutoriel protégé": Ecran(
        par("AideAssistant.lancer(AideAssistant.disponibles().find(tutoriel => tutoriel.protege).id)"), "#tourBulle"
    ),
    "Réinitialisation : code de protection": Ecran(par("Reinit.lancer()"), "#champMotReinitialisation"),
    "Aperçu du panneau du remplaçant": Ecran(
        par("PanneauRemplacant.apercevoir('notice')"), "#panneau-apercuRemplacant .sectionNotice", NOTICE
    ),
    "Pendant votre absence": Ecran(par("document.querySelector('#chipRemp').click()"), "#panneau-retour", MESSAGE),
}

# le geste lui-même n'existe pas pour un remplaçant : l'historique de la cantine est fermé, ces tutoriels ne sont pas proposés
SANS_GESTE_EN_MODE_REMPLACANT = {"Corriger l'historique de la cantine", "Tutoriel protégé"}

# la classe : trois élèves, un ancien, un emploi du temps, l'appel de la veille, un remplacement à revoir
CLASSE = {
    "reglages/eleves.json": {
        "liste": ["Adam", "Bruno", "Lina"],
        "horsTirage": [],
        "niveaux": ["CP"],
        "anciens": [ANCIEN],
        "dates": {ANCIEN: {"entree": "2026-09-01", "sortie": "2026-10-16"}},
    },
    "resultats/resultats.json": {
        "competences": [{"id": "lire", "disc": "francais", "dom": "", "lib": COMPETENCE, "prog": "", "per": [2]}],
        "evals": {"lire": {"Lina": {"code": "B", "date": "2026-11-09"}}},
    },
    "suivi/2026-11-09.json": {
        "date": "2026-11-09",
        "absents": ["Lina"],
        "messageRemplacant": MESSAGE,
        "appel": {
            "matin": {"absents": ["Lina"], "valide": "2026-11-09T08:40:00"},
            "apm": None,
            "retards": {"matin": [], "apm": []},
            "motifs": {"Lina": {"motif": "Motif donné", "note": MOT_DES_PARENTS}},
        },
        "cantine": {"liste": ["Adam"], "valide": True},
    },
    "preparer/fiches-de-preparation.json": {
        "fiches": [
            {"id": "fiche-essai", "titre": "Le son [ou]", "type": "francais", "phases": [], "bilan": BILAN_DE_FICHE}
        ]
    },
    "suivi/remplacement.json": {"jours": ["2026-11-09"], "programmes": {}, "relais": None},
}
PREPARER = """async ({note, bilan, mardi, noteDuCalendrier}) => {
  const creneau = (id, titre, debut, fin, type) => ({id, titre, debut, fin, type, icone: 'livre'}),
    journee = [creneau('lecture', 'Lecture', '08:30', '10:00', 'francais'), creneau('calcul', 'Calcul', '10:15', '11:30', 'maths')];
  Store.set('edt', {...structuredClone(Store.get('edt')), source: 'fichier',
    jours: Object.fromEntries(['lundi', 'mardi', 'jeudi', 'vendredi'].map(jour => [jour, structuredClone(journee)]))});
  Store.set('cal', {...structuredClone(Store.get('cal')), jours: {[mardi]: {note: noteDuCalendrier}}});
  await toutRafraichir();
  Deroule.modifier(suivi => { suivi.journal ||= [];
    noterBilan(suivi.journal, creneaux(maintenant())[0], 0, entree => { entree.statut = 'fait'; entree.note = note; }); });
  const journal = Store.get('cj');
  Store.set('cj', {...journal, bilans: {...journal.bilans, '2026-11-09': bilan}});
  Store.set('prefs', {...Store.get('prefs'), codeHash: await Code.empreinte('1234')});
  await Store.vider();
}"""
# tout ce que la page contient, visible ou non, ce qui est écrit dans ses champs et dans la feuille préparée pour l'imprimante
TOUTE_LA_PAGE = """() => document.body.outerHTML + ' '
  + [...document.querySelectorAll('input, textarea')].map(champ => champ.value).join(' ')
  + ' ' + [...document.querySelectorAll('iframe')].map(cadre => cadre.contentDocument?.body?.innerHTML ?? '').join(' ')"""
FERMER = """document.querySelectorAll('.panel').forEach(panneau => Panneaux.fermer(cleDuPanneau(panneau)));
  if (Applis.ouvert) Applis.fermer(); afficherVue('journee')"""


async def taper_le_code(page, chiffres=CODE):
    """Tape un code sur le pavé, qui se ferme."""
    await page.locator(PAVE).wait_for()
    for chiffre in chiffres:
        await page.click(f'{PAVE} [data-touche="{chiffre}"]')
    await page.locator(PAVE).wait_for(state="detached")


async def ouvrir_glacis(playwright, erreurs):
    """Glacis relié au dossier de la classe fictive, verrouillé."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    contexte = await navigateur.new_context(viewport={"width": 1500, "height": 950}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await preparer_la_classe(page)
    return navigateur, page


async def preparer_la_classe(page):
    """Ouvre Glacis dans cette page, avec la classe fictive et son dossier, verrouillé."""
    page.set_default_timeout(8000)
    await mettre_l_ordinateur_a(page, f"{MARDI}T10:20")
    await page.goto(f"{url()}?t={MARDI}T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(300)
    await page.evaluate(POSER, CLASSE)
    donnees = {"note": NOTE, "bilan": BILAN, "mardi": MARDI, "noteDuCalendrier": NOTE_DU_CALENDRIER}
    notice = docx(paragraphe("Santé", "Heading1") + paragraphe(NOTICE))
    await page.evaluate(IMPORTER, [notice, "notice.docx"])
    await page.evaluate(PREPARER, donnees)
    await page.evaluate("document.querySelectorAll('.toast').forEach(toast => toast.remove())")


async def dossier_ecrit(page):
    """Tous les fichiers du dossier, une fois enregistré ce qui attendait ; sans ce que Glacis tient de lui-même : la liste
    des semaines archivées, le signe de vie de ce poste."""
    await page.evaluate("Store.vider()")
    fichiers = await page.evaluate(LIRE)
    journal = json.loads(fichiers["cahier-journal/journees.json"])
    journal.pop("archives", None)
    autres = {chemin: texte for chemin, texte in fichiers.items() if not chemin.startswith("reglages/poste")}
    return {**autres, "cahier-journal/journees.json": journal}


async def ouvrir_avec_le_code(page, nom, ecran):
    """Le geste demande le code ; le code donné, l'écran se montre avec son texte."""
    await ecran.ouvrir(page)
    await page.locator(PAVE).wait_for()
    verifier(
        not ecran.secret or ecran.secret not in await page.evaluate(TOUTE_LA_PAGE), f"{nom} : lisible sans le code"
    )
    await taper_le_code(page)
    if ecran.ensuite:
        await ecran.ensuite(page)
    if ecran.montre:
        await page.locator(ecran.montre).first.wait_for()
    if ecran.secret:
        await jusqua(page, f"({TOUTE_LA_PAGE})().includes({ecran.secret!r})")
    await page.wait_for_timeout(150)


async def verrouiller_et_regarder(page, nom, ecran):
    """Après le verrou : aucune fenêtre protégée, aucun texte protégé, et le même geste redemande le code sans rien écrire."""
    avant = await dossier_ecrit(page)
    await page.evaluate("Code.verrouiller()")
    restent = await page.evaluate(
        """() => EcransProteges.liste.flatMap(({fenetres}) => fenetres).filter(cle => document.querySelector('#panneau-' + cle))
          .concat([...document.querySelectorAll('.fondDeDialogue, .menuFlottant:popover-open')].map(element => element.className))"""
    )
    verifier(restent == [], f"{nom} : encore ouvert après le verrou : {restent}")
    for moment in ("tout de suite", "un peu plus tard"):  # une lecture commencée avant le verrou finit après
        contenu = await page.evaluate(TOUTE_LA_PAGE)
        verifier(
            not ecran.secret or ecran.secret not in contenu, f"{nom} : son texte est encore dans la page, {moment}"
        )
        verifier(not ecran.montre or not await page.locator(ecran.montre).count(), f"{nom} : encore montré, {moment}")
        await page.wait_for_timeout(300)
    await ecran.ouvrir(page)
    await page.locator(PAVE).wait_for()
    await page.keyboard.press("Escape")
    await page.locator(PAVE).wait_for(state="detached")
    apres = await dossier_ecrit(page)
    changes = [chemin for chemin in {*avant, *apres} if avant.get(chemin) != apres.get(chemin)]
    verifier(changes == [], f"{nom} : écrit dans le dossier sans le code : {changes}")


async def rien_de_plus_pour_un_remplacant(page):
    """Le mode remplaçant ne connaît pas le code : le même geste ne montre ni le texte protégé, ni la fenêtre, ni le pavé."""
    await page.evaluate("Remplacant.demarrer()")
    await page.locator("#panneau-remp").wait_for()
    protegees = await page.evaluate("EcransProteges.liste.flatMap(({fenetres}) => fenetres)")
    for nom, ecran in ECRANS.items():
        if nom in SANS_GESTE_EN_MODE_REMPLACANT:
            continue
        await page.evaluate(f"() => {{ Dialogue.fermer?.(null); {FERMER}; }}")
        await ecran.ouvrir(page)
        await page.wait_for_timeout(250)
        verifier(not await page.locator(PAVE).count(), f"{nom} : le code est demandé à un remplaçant")
        ouvertes = [cle for cle in protegees if await page.locator(f"#panneau-{cle}").count()]
        verifier(ouvertes == [], f"{nom} : ouvert à un remplaçant : {ouvertes}")
        contenu = await page.evaluate(TOUTE_LA_PAGE)
        verifier(not ecran.secret or ecran.secret not in contenu, f"{nom} : lisible par un remplaçant")


async def main():
    """Chaque écran de la liste de Glacis, l'un après l'autre."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur, page = await ouvrir_glacis(playwright, erreurs)
        inscrits = await page.evaluate("EcransProteges.liste.map(({nom}) => nom)")
        verifier(sorted(inscrits) == sorted(ECRANS), f"écrans inscrits : {inscrits}")
        for nom in inscrits:
            await ouvrir_avec_le_code(page, nom, ECRANS[nom])
            await verrouiller_et_regarder(page, nom, ECRANS[nom])
            await page.evaluate(f"() => {{ {FERMER}; }}")
            print("fermé par le verrou :", nom, flush=True)
        await rien_de_plus_pour_un_remplacant(page)
        verifier(await page.evaluate("JournalErreurs.liste()") == [], "journal des erreurs vide")
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


if __name__ == "__main__":
    asyncio.run(main())
