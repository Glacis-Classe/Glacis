"""Ce qu'on tape reste où on l'écrit : dans « Séance du jour », Entrée va à la ligne ; dans « Matériel », dans la note du
bilan, dans le panneau d'une activité et dans les prénoms de « Élèves de la classe », Entrée enregistre et garde le curseur,
même si une fenêtre s'ouvre entre-temps ; la suite de la frappe ne lance jamais un raccourci. Dans l'Atelier, un texte ou
une consigne qu'on vient de poser reçoit le curseur (souris et doigt). Une fenêtre de dialogue a un rôle et un nom, garde la
touche Tab, et rend le curseur au champ ou au bouton d'où elle vient, sauf au bouton cliqué à la souris : Espace ne la rouvre
pas. Entrée gardée enfoncée ne la confirme pas. Le tout au clavier, à 1366 × 768."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, jusqua, vaut, FICHIERS

EDT = json.load(open(FICHIERS / "edt-exemple.json"))
LIGNE = "#apresClassePreparation .ligneJour.ligneDePreparation"
# ce que des touches perdues auraient ouvert : une autre vue, une fenêtre volante
ECRAN = "[vue, [...document.querySelectorAll('.panel')].map(panneau => panneau.id).sort().join(' ')]"


async def nouvelle_page(navigateur, erreurs, vrai_code=False, **options):
    """Ouvre Glacis un jeudi de classe, avec l'emploi du temps d'exemple, dans son propre contexte ; sauf vrai_code, le code
    de protection est tenu pour donné."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce", **options)
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)[:300]))
    await page.goto(url() + "?t=2026-11-05T16:45")
    await page.click("#btnStart")
    if not vrai_code:
        await page.evaluate("Code.exiger = async () => true")
    await page.evaluate(
        "emploi => { const x = structuredClone(Store.get('edt')); x.jours = emploi.jours; Store.set('edt', x) }", EDT
    )
    return page


async def verifier_la_seance_du_jour(navigateur, erreurs):
    """« Séance du jour » : Entrée va à la ligne, et la suite s'écrit au lieu d'ouvrir un autre écran."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Preparer.ouvrir('journee')")
    contenu = page.locator(LIGNE).nth(2).locator(".journeeContenu")
    await contenu.click()
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("Lire la page 12")
    await page.keyboard.press("Enter")
    await page.keyboard.type("rituel puis tableau")
    verifier(
        await contenu.input_value() == "Lire la page 12\nrituel puis tableau",
        f"Entrée va à la ligne dans « Séance du jour » : {await contenu.input_value()!r}",
    )
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    await page.keyboard.press("Tab")
    jour = await page.evaluate("texteDeLaDate(Preparer.date)")
    await vaut(
        page,
        f"planComplet(new Date('{jour}T12:00'))[2].contenu",
        "Lire la page 12\nrituel puis tableau",
    )
    await page.context.close()


async def verifier_le_materiel(navigateur, erreurs):
    """« Matériel » : Entrée enregistre et garde le curseur ; la suite s'ajoute au même champ."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Preparer.ouvrir('journee')")
    materiel = page.locator(LIGNE).nth(2).locator(".journeeMateriel")
    await materiel.click()
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("Ardoises")
    await page.keyboard.press("Enter")
    jour = await page.evaluate("texteDeLaDate(Preparer.date)")
    await vaut(page, f"planComplet(new Date('{jour}T12:00'))[2].materiel", "Ardoises")
    await page.keyboard.type(", craies et tableau")
    verifier(
        await materiel.input_value() == "Ardoises, craies et tableau",
        f"le curseur reste dans « Matériel » après Entrée : {await materiel.input_value()!r}",
    )
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    await page.context.close()


async def ouvrir_le_panneau(page, carte=".grilleCarte:has(.grilleCarteTitre)"):
    """Préparer › Emploi du temps, et le panneau de la première activité (ou de la première pause commune) ouvert."""
    await page.evaluate("Preparer.ouvrir('type')")
    await page.locator(carte).first.click()
    await page.wait_for_selector("#panneauEdit #grilleTitre")
    await page.wait_for_timeout(200)


async def verifier_la_frappe_apres_entree(page, champ, texte, suite, attendu):
    """Dans un champ du panneau : un texte, Entrée, puis la suite de la frappe, qui s'écrit sans rien ouvrir."""
    avant = await page.evaluate(ECRAN)
    await page.locator(champ).fill(texte)
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    await page.keyboard.type(suite, delay=20)
    ecrit = await page.evaluate("champ => document.querySelector(champ)?.value", champ)
    verifier(ecrit == attendu, f"{champ} : Entrée garde le curseur, la suite s'écrit : {ecrit!r}")
    ecran = await page.evaluate(ECRAN)
    verifier(ecran == avant, f"{champ} : aucun raccourci lancé par la suite : {ecran}")


async def verifier_le_panneau(navigateur, erreurs):
    """Panneau d'une activité et d'une pause commune : Entrée dans le titre enregistre et garde le curseur."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Store.set('edt', {...structuredClone(Store.get('edt')), alternance: {actif: true}})")
    await ouvrir_le_panneau(page)
    await verifier_la_frappe_apres_entree(page, "#grilleTitre", "Calcul", " rituel", "Calcul rituel")
    titres = "[...document.querySelectorAll('.grilleCarteTitre')].map(titre => titre.textContent)"
    verifier("Calcul" in await page.evaluate(titres), "Entrée enregistre le titre, la grille le montre")
    await page.keyboard.press("Tab")
    await vaut(page, "Object.values(Store.get('edt').jours).flat().some(({titre}) => titre === 'Calcul rituel')", True)
    await page.locator("#grilleSemaineBActive").check()
    await page.wait_for_selector("#grilleSemaineBTitre")
    await verifier_la_frappe_apres_entree(page, "#grilleSemaineBTitre", "Chorale", " rituel", "Chorale rituel")
    await page.keyboard.press("Escape")
    await ouvrir_le_panneau(page, ".grilleBande")
    await verifier_la_frappe_apres_entree(page, "#grilleTitre", "Pause", " rituel", "Pause rituel")
    await page.context.close()


async def verifier_les_heures(navigateur, erreurs):
    """Horaires : Entrée enregistre l'heure et garde le curseur ; le haut du panneau et la durée suivent, puis une autre heure
    se tape dans le même champ."""
    page = await nouvelle_page(navigateur, erreurs)
    await ouvrir_le_panneau(page)
    await page.evaluate(
        "document.querySelector('#grilleDecaler')?.checked && document.querySelector('#grilleDecaler').click()"
    )
    debut = await page.locator("#grilleDebut").input_value()
    fins = [f"{int(debut[:2]):02d}:{int(debut[3:]) + minutes:02d}" for minutes in (10, 20)]
    avant = await page.evaluate(ECRAN)
    await page.focus("#grilleFin")
    for fin in fins:
        await page.keyboard.type(fin.replace(":", ""), delay=30)
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(400)
        verifier(await page.evaluate("document.activeElement.id") == "grilleFin", f"{fin} : Entrée garde le curseur")
        entete = await page.locator(".grillePanneauEntete b").inner_text()
        affichee = f"{int(fin[:2])}\u00a0h\u00a0{fin[3:]}"
        verifier(affichee in entete.replace(" ", "\u00a0"), f"{fin} : le haut du panneau suit : {entete!r}")
        verifier(await page.locator("#grilleFin").input_value() == fin, f"{fin} : dans le champ")
    await page.keyboard.type("rm")
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    await page.context.close()


async def verifier_les_prenoms(navigateur, erreurs):
    """« Élèves de la classe » : Entrée enregistre le prénom, le curseur reste dans le champ redessiné ; après un ajout, il
    attend l'élève suivant. Une année tapée chiffre à chiffre n'est pas coupée."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Store.set('eleves', { liste: ['Alice', 'Bruno'], horsTirage: [], niveaux: ['CP'] })")
    await page.evaluate("Crochets.annoncer('classe:ouvrir')")
    avant = await page.evaluate(ECRAN)
    champ = page.locator('#panneau-classe [data-nom="0"]')
    await champ.fill("Alicia")
    await page.keyboard.press("Enter")
    await page.keyboard.type("n")  # tapé pendant l'enregistrement
    await vaut(page, "eleves()[0]", "Alicia")
    await page.keyboard.type("e")
    verifier(await champ.input_value() == "Aliciane", f"la suite reste dans le champ : {await champ.input_value()!r}")
    await page.keyboard.press("Tab")
    await vaut(page, "eleves()", ["Aliciane", "Bruno"])
    nouveau = page.locator("#classeNouvelEleve")
    await nouveau.click()
    for prenom in ("Chloé", "David"):
        await page.keyboard.type(prenom)
        await page.keyboard.press("Enter")
    await vaut(page, "eleves()", ["Aliciane", "Bruno", "Chloé", "David"])
    verifier(await nouveau.input_value() == "", "le champ d'ajout est prêt pour l'élève suivant")
    await page.locator('#panneau-classe [data-date-entree="Bruno"]').click(position={"x": 12, "y": 12})
    await page.keyboard.type("03112026")
    await vaut(page, "Store.get('eleves').dates.Bruno.entree", "2026-11-03")
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    await page.context.close()


async def verifier_l_annulation_apres_entree(navigateur, erreurs):
    """Entrée puis Ctrl+Z : le changement que l'on vient d'enregistrer s'annule, bien que le curseur soit resté dans le champ.
    Une lettre tapée après Entrée rend Ctrl+Z au champ : l'emploi du temps ne bouge pas."""
    page = await nouvelle_page(navigateur, erreurs)
    await ouvrir_le_panneau(page)
    jours = "JSON.stringify(Store.get('edt').jours)"
    avant = await page.evaluate(jours)
    for champ, texte in (("#grilleTitre", "Calcul"), ("#grilleFin", "0859")):
        await page.focus(champ)
        if champ == "#grilleTitre":
            await page.locator(champ).select_text()
        await page.keyboard.type(texte, delay=30)
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(400)
        change = await page.evaluate(jours)
        verifier(change != avant, f"{champ} : Entrée enregistre")
        await page.keyboard.press("Control+z")
        await page.wait_for_timeout(400)
        verifier(await page.evaluate(jours) == avant, f"{champ} : Ctrl+Z après Entrée annule ce qui vient d'être écrit")
        montre = await page.locator(champ).input_value()
        verifier(texte not in montre.replace(":", ""), f"{champ} : le champ montre encore {montre}")
        await page.keyboard.press("Control+y")
        await page.wait_for_timeout(400)
        verifier(await page.evaluate(jours) == change, f"{champ} : Ctrl+Y refait ce qu'on vient d'annuler")
        await page.keyboard.press("Control+z")
        await page.wait_for_timeout(400)
        curseur = await page.evaluate("'#' + document.activeElement.id")
        verifier(curseur == champ, f"{champ} : le curseur y reste après Ctrl+Z : {curseur}")
    await page.locator("#grilleTitre").select_text()
    await page.keyboard.type("Calcul", delay=30)
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    enregistre = await page.evaluate(jours)
    # Entrée qui n'écrit rien (rien de changé, heure refusée, titre vidé) : Ctrl+Z ne défait pas le geste d'avant
    for champ, texte in (("#grilleLieu", None), ("#grilleFin", "0700"), ("#grilleTitre", "")):
        await page.focus(champ)
        if texte is not None:
            await page.keyboard.type(texte, delay=30) if texte else await page.locator(champ).fill("")
        await page.keyboard.press("Enter")
        await page.wait_for_timeout(300)
        await page.keyboard.press("Control+z")
        await page.wait_for_timeout(300)
        verifier(
            await page.evaluate(jours) == enregistre, f"{champ} : Entrée n'a rien écrit, Ctrl+Z défait autre chose"
        )
    await page.locator("#grilleTitre").fill("Calcul")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    await page.keyboard.type(" rituel", delay=30)
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(400)
    verifier(await page.evaluate(jours) == enregistre, "une saisie en cours : Ctrl+Z reste au champ")
    await page.context.close()


async def verifier_la_fenetre_imprevue(navigateur, erreurs):
    """« Matériel », Entrée, puis une fenêtre s'ouvre d'elle-même : Préparer attend qu'elle se ferme pour se redessiner, et la
    suite de la frappe s'écrit dans le champ."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Preparer.ouvrir('journee')")
    materiel = page.locator(LIGNE).nth(2).locator(".journeeMateriel")
    await materiel.click()
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("Ardoises")
    await page.keyboard.press("Enter")
    await page.evaluate("void Dialogue.confirmer('Une question ?')")
    await page.wait_for_timeout(500)
    await page.keyboard.press("Escape")
    await page.keyboard.type(", rituel")
    verifier(
        await materiel.input_value() == "Ardoises, rituel",
        f"la fenêtre fermée, la frappe revient dans « Matériel » : {await materiel.input_value()!r}",
    )
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    # une donnée changée pendant une question : l'écran se redessine une fois la fenêtre fermée, sans autre geste
    await page.keyboard.press("Tab")
    await page.evaluate("document.activeElement.blur(); void Dialogue.confirmer('Une autre question ?')")
    await page.evaluate(
        """() => { const jour = texteDeLaDate(Preparer.date), plan = structuredClone(planComplet(Preparer.date));
          plan[2].titre = 'Titre venu pendant la question'; CahierJournal.enregistrerJours({[jour]: plan}, 'Essai'); }"""
    )
    await page.wait_for_timeout(300)
    await page.keyboard.press("Escape")
    redessine = await jusqua(
        page, "document.querySelector('#vuePreparer').textContent.includes('Titre venu pendant la question')"
    )
    verifier(redessine, "Préparer ne s'est pas redessiné après la fermeture de la fenêtre")
    await page.context.close()


async def verifier_la_note_du_bilan(navigateur, erreurs):
    """Note du bilan : Entrée enregistre sans redessiner la ligne sous le curseur, donc sans perdre la suite."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Preparer.ouvrir('journee')")
    await page.get_by_role("button", name="Afficher le bilan").click()
    note = page.locator("#apresClasseBilan .journeeNote").first
    await note.click()
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("À reprendre")
    await page.keyboard.press("Enter")
    await page.keyboard.type(" avec le matériel, page 12", delay=25)
    verifier(
        await note.input_value() == "À reprendre avec le matériel, page 12",
        f"le curseur reste dans la note après Entrée : {await note.input_value()!r}",
    )
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la suite : {await page.evaluate(ECRAN)}")
    await page.keyboard.press("Tab")
    await page.evaluate("Preparer.ouvrir('semaine')")
    await page.evaluate("Preparer.ouvrir('journee')")
    await vaut(
        page, "document.querySelector('#apresClasseBilan .journeeNote')?.value", "À reprendre avec le matériel, page 12"
    )
    await page.context.close()


async def verifier_la_note_protegee(navigateur, erreurs):
    """Note du bilan protégée par un vrai code : le code donné, la suite s'écrit dans la note ; refusé, il ne revient pas."""
    page = await nouvelle_page(navigateur, erreurs, vrai_code=True)
    await page.evaluate(
        "Code.empreinte('1234').then(codeHash => Store.set('prefs', {...Store.get('prefs'), codeHash}))"
    )
    await page.evaluate("Preparer.ouvrir('journee')")
    await page.get_by_role("button", name="Afficher le bilan").click()
    note = page.locator("#apresClasseBilan .journeeNote").first
    # écrit juste avant : Préparer se redessine derrière le pavé du code
    await page.locator(LIGNE).nth(2).locator(".journeeContenu").click()
    await page.keyboard.type("Lire")
    await note.click()
    await page.wait_for_selector(".codeSecretPave")
    await page.wait_for_timeout(300)
    await page.keyboard.type("1234", delay=30)
    await jusqua(page, "document.activeElement.matches('.journeeNote')")
    await page.keyboard.type("Vu, ")
    await page.keyboard.press("Tab")
    await vaut(page, "document.querySelector('#apresClasseBilan .journeeNote')?.value", "Vu,")
    await page.evaluate("Code.verrouiller(false)")
    await note.click()
    await page.wait_for_selector(".codeSecretPave")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    verifier(await page.locator(".codeSecretPave").count() == 0, "code refusé : la note ne le redemande pas")
    await note.click()
    await page.wait_for_selector(".codeSecretPave")
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("1234", delay=30)
    await jusqua(page, "document.activeElement.matches('.journeeNote')")
    await page.keyboard.press("End")
    await page.keyboard.type(" rituel oublié")
    verifier(
        await note.input_value() == "Vu, rituel oublié",
        f"après le code, la note s'écrit : {await note.input_value()!r}",
    )
    verifier(await page.evaluate(ECRAN) == avant, f"aucun raccourci lancé par la note : {await page.evaluate(ECRAN)}")
    await page.context.close()


async def verifier_le_texte_pose(navigateur, erreurs, au_doigt):
    """Atelier : « Texte » et « Consigne », posés d'un clic ou du doigt, reçoivent le curseur ; Espace ne lance rien."""
    page = await nouvelle_page(navigateur, erreurs, has_touch=au_doigt)
    geste = "au doigt" if au_doigt else "à la souris"
    await page.evaluate("afficherVue('atelier'), 0")
    await page.evaluate("OUTILS.find(outil => outil.id === 'minuteur').ouvrir()")
    for sorte in ["texte", "consigne"]:
        tuile = page.locator(f'#atelierBoiteZone [data-type-element="{sorte}"]')
        await (tuile.tap() if au_doigt else tuile.click())
        await page.wait_for_timeout(300)
        await page.keyboard.type("Lis la phrase 3")
        ecrit = await page.evaluate("Atelier.element(Atelier.elementChoisi)?.texte")
        verifier(ecrit == "Lis la phrase 3", f"{sorte} posé {geste} : la frappe s'écrit dedans ({ecrit!r})")
        verifier(not await page.evaluate("!!Minuteur.marche"), f"{sorte} posé {geste} : le minuteur ne part pas")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(150)
    # une balance, qui ne s'écrit pas, ne prend pas le curseur ; un texte laissé tel quel reste « Texte »
    tuile = page.locator('#atelierBoiteZone [data-type-element="texte"]')
    await (tuile.tap() if au_doigt else tuile.click())
    await page.wait_for_timeout(300)
    await page.keyboard.press("Escape")
    verifier(
        await page.evaluate("Atelier.element(Atelier.elementChoisi)?.texte") == "Texte",
        f"un texte posé {geste} et laissé vide garde son mot de départ",
    )
    await page.context.close()


FENETRE = """(() => { const fenetre = document.querySelector('.fenetreDialogue');
  const nom = (fenetre?.getAttribute('aria-labelledby') || '').split(' ').filter(Boolean)
    .map(id => document.getElementById(id)?.textContent.trim()).join(' ') || fenetre?.getAttribute('aria-label') || '';
  return [fenetre?.getAttribute('role'), fenetre?.getAttribute('aria-modal'), nom] })()"""
DEDANS = "!!document.activeElement?.closest('.fenetreDialogue')"
ORIGINE = '.boutonLateral[data-act="preparer"]'


async def verifier_une_fenetre(page, ouvrir, nom_attendu):
    """Une fenêtre de dialogue, ouverte au clavier depuis un bouton : nommée, elle garde Tab, puis rend le curseur."""
    await page.keyboard.press("Shift")  # une touche : le bouton est tenu pour atteint au clavier, pas à la souris
    await page.evaluate(f"document.querySelector('{ORIGINE}').focus()")
    await page.evaluate(f"void ({ouvrir})")
    verifier(await page.evaluate(DEDANS), f"« {nom_attendu} » : le curseur entre tout de suite dans la fenêtre")
    await page.wait_for_timeout(60)
    annonce = await page.evaluate(FENETRE)
    verifier(annonce == ["dialog", "true", nom_attendu], f"rôle et nom pour un lecteur d'écran : {annonce}")
    for touche in ["Tab", "Shift+Tab"]:
        sorties = 0
        for _ in range(16):
            await page.keyboard.press(touche)
            sorties += not await page.evaluate(DEDANS)
        verifier(not sorties, f"« {nom_attendu} » : {touche} sort de la fenêtre ({sorties} fois sur 16)")
    await page.keyboard.press("Escape")
    verifier(await page.locator(".fondDeDialogue").count() == 0, f"« {nom_attendu} » : Échap ferme")
    verifier(
        await page.evaluate(f"document.activeElement === document.querySelector('{ORIGINE}')"),
        f"« {nom_attendu} » : le curseur revient au bouton d'où vient la fenêtre",
    )


async def verifier_les_fenetres(navigateur, erreurs):
    """Les trois sortes de fenêtre (confirmer, saisir, code), puis deux fenêtres de suite."""
    page = await nouvelle_page(navigateur, erreurs)
    await verifier_une_fenetre(page, "Dialogue.confirmer('Effacer cette page ?')", "Effacer cette page ?")
    await verifier_une_fenetre(page, "Dialogue.saisir({titre: 'Nom de la fiche', multi: true})", "Nom de la fiche")
    await verifier_une_fenetre(page, "Dialogue.code('Code de l\\'enseignant')", "Code de l'enseignant")
    # une fenêtre qui en remplace une autre : la première répond « rien », et le curseur revient au premier bouton
    await page.evaluate(f"document.querySelector('{ORIGINE}').focus()")
    await page.evaluate(
        "window.reponses = []; Dialogue.confirmer('Un ?').then(reponse => reponses.push(['un', reponse]));"
        "Dialogue.confirmer('Deux ?').then(reponse => reponses.push(['deux', reponse])); 0"
    )
    await page.wait_for_timeout(60)
    await page.keyboard.press("Escape")
    await vaut(page, "reponses", [["un", False], ["deux", False]])
    verifier(
        await page.evaluate(f"document.activeElement === document.querySelector('{ORIGINE}')"),
        "deux fenêtres de suite : le curseur revient au bouton d'origine",
    )
    # Échap, une fois la fenêtre fermée, n'est plus retenu par elle : il ferme le panneau du dessus
    await page.evaluate("PanneauAppel.ouvrir()")
    await page.wait_for_selector("#panneau-appel")
    await page.keyboard.press("Escape")
    await jusqua(page, "!document.querySelector('#panneau-appel')")
    await page.context.close()


async def verifier_d_ou_vient_la_fenetre(navigateur, erreurs):
    """Le curseur revient au champ où l'on écrivait, pas au bouton cliqué à la souris ; Entrée maintenue ne confirme rien."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Crochets.annoncer('reglages:ouvrir')")
    await page.locator("#panneau-reglages").get_by_text("La classe", exact=True).first.click()
    champ = page.locator("#configurationNomClasse")
    await champ.fill("")
    avant = await page.evaluate(ECRAN)
    await page.keyboard.type("CP ")
    await page.evaluate("void Dialogue.confirmer('Un message ?')")
    await page.wait_for_timeout(60)
    await page.keyboard.press("Escape")
    await page.keyboard.type("rituel")
    verifier(await champ.input_value() == "CP rituel", f"la suite reste au champ : {await champ.input_value()!r}")
    verifier(await page.evaluate(ECRAN) == avant, "la suite de la frappe ne lance aucun raccourci")
    # un bouton d'essai, qui compte ses confirmations
    await page.evaluate(
        """(() => { const bouton = document.createElement('button'); bouton.id = 'essai'; bouton.textContent = 'Essai';
          bouton.style.cssText = 'position:fixed;left:40%;top:40%;z-index:9999'; window.confirmations = 0;
          bouton.onclick = () => Dialogue.confirmer('Vraiment ?').then(oui => { if (oui) confirmations++; });
          document.body.append(bouton); })()"""
    )
    await page.click("#essai")
    await page.click(".fenetreDialogue [data-annuler]")
    await page.keyboard.press("Space")
    await page.wait_for_timeout(60)
    verifier(await page.locator(".fondDeDialogue").count() == 0, "bouton cliqué à la souris : Espace ne rouvre rien")
    await page.focus("#essai")
    for _ in range(12):
        await page.keyboard.down("Enter")
        await page.wait_for_timeout(35)
    await page.keyboard.up("Enter")
    verifier(await page.evaluate("confirmations") == 0, "Entrée gardée enfoncée ne confirme pas")
    for _ in range(6):
        await page.keyboard.down("Enter")
        await page.wait_for_timeout(35)
    await page.keyboard.up("Enter")
    await jusqua(page, "confirmations === 1")
    verifier(
        await page.locator(".fondDeDialogue").count() == 0, "Entrée gardée sur « Confirmer » ne rouvre pas la fenêtre"
    )
    # une commande cachée au bout de la fenêtre ne laisse pas sortir la touche Tab
    await page.evaluate(
        "void Dialogue.confirmer('Deux ?'); document.querySelector('[data-ok]').style.visibility = 'hidden'"
    )
    for touche in ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]:
        await page.keyboard.press(touche)
        verifier(await page.evaluate(DEDANS), f"{touche} reste dans la fenêtre dont le dernier bouton est caché")
    await page.context.close()


async def verifier_le_retour_des_panneaux(navigateur, erreurs):
    """L'appel et la cantine, ouverts au clavier depuis la barre du haut : Échap rend le curseur à leur bouton."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé']})")
    for bouton, panneau in [("chipPresents", "panneau-appel"), ("chipCantine", "panneau-cantine")]:
        await page.focus(f"#{bouton}")
        await page.keyboard.press("Enter")
        await page.wait_for_selector(f"#{panneau}")
        await page.keyboard.press("Escape")
        await jusqua(page, f"!document.querySelector('#{panneau}')")
        verifier(
            await page.evaluate("document.activeElement.id") == bouton,
            f"« {bouton} » retrouve le curseur : {await page.evaluate('document.activeElement.outerHTML.slice(0, 80)')}",
        )
    await page.context.close()


async def main():
    """Lance les vérifications, chacune dans son contexte, toutes en même temps."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        try:
            await asyncio.gather(
                verifier_la_seance_du_jour(navigateur, erreurs),
                verifier_le_materiel(navigateur, erreurs),
                verifier_le_panneau(navigateur, erreurs),
                verifier_les_heures(navigateur, erreurs),
                verifier_l_annulation_apres_entree(navigateur, erreurs),
                verifier_la_fenetre_imprevue(navigateur, erreurs),
                verifier_les_prenoms(navigateur, erreurs),
                verifier_la_note_du_bilan(navigateur, erreurs),
                verifier_la_note_protegee(navigateur, erreurs),
                verifier_le_texte_pose(navigateur, erreurs, False),
                verifier_le_texte_pose(navigateur, erreurs, True),
                verifier_les_fenetres(navigateur, erreurs),
                verifier_d_ou_vient_la_fenetre(navigateur, erreurs),
                verifier_le_retour_des_panneaux(navigateur, erreurs),
            )
        finally:
            await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
