"""Accueil à widgets : Mot du jour et Phrase du jour (groupe « Rituels de tous niveaux »).
Mot et phrase partagés avec l'onglet Rituels dans les deux sens, écriture dans le widget (sans toucher à l'autre champ), « Piocher » dans la Lecture flash,
cursive en grande taille, analyse au clic (CP : numéros qui se recomptent ; CE1 : verbe, sujet ; CM2 : aussi complément), Effacer, déchiffrable au CP,
niveau qui suit les Rituels, messages quand rien n'est écrit, 1366 × 768 rangé, remplaçant (modifiable), aucune erreur JS.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

RANGES = """(() => { const g = $('#grilleDesWidgetsAccueil').getBoundingClientRect(), r = [...document.querySelectorAll('#grilleDesWidgetsAccueil > .widgetDeGrille')].map(w => w.getBoundingClientRect());
  const dedans = r.every(x => x.left >= g.left - 1 && x.top >= g.top - 1 && x.right <= g.right + 1 && x.bottom <= g.bottom + 1);
  const croise = r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
  return dedans && !croise && g.bottom <= innerHeight; })()"""
# rien ne dépasse de sa carte : titre, boutons, texte du mot, mots de la phrase
DEDANS = """(() => [...document.querySelectorAll('[data-type-widget=mot], [data-type-widget=phrase]')].every(w => { const c = w.getBoundingClientRect();
  return [...w.querySelectorAll('.enteteDeCarteNiveau > *, .texteDuMot, .motDePhrase, .defiRituel, .legendePhrase')].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1); }); }))()"""
MISE = """(() => { const j = structuredClone(jour()); j.rituel = {mot:'banane', phrase:'Le chat de Lola mange une souris.'}; Store.set(Store.cleJour(), j);
  const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'mot',x:1,y:1,taille:'grand'}, {type:'phrase',x:3,y:1,taille:'grand'}]}; Store.set('prefs', p); Widgets.dessiner();
  return Widgets.disposition().map(w => w.type).join(' '); })()"""
RIT = "jour().rituel"


async def page(navigateur, largeur, h, instant, edition=("Glacis.html", "")):
    """Ouvre l'accueil à la date et à l'heure données, dans une fenêtre de la taille voulue, et rend le contexte, l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": h})
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    onglet.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await onglet.goto(url(*edition) + "?t=" + instant)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    return contexte, onglet, errs


async def numeros(onglet):
    return await onglet.evaluate(
        "[...document.querySelectorAll('[data-type-widget=phrase] .motDePhrase')].map(b => b.querySelector('.numeroDeMot')?.textContent || '').join(',')"
    )


async def marques(onglet):
    return await onglet.evaluate(
        "[...document.querySelectorAll('[data-type-widget=phrase] .motDePhrase')].map(b => b.dataset.marque || '-').join(',')"
    )


async def verifier_le_mot_du_jour(onglet):
    """Vérifie le widget Mot du jour : affichage, pastille de niveau, défi du niveau."""
    # Mot du jour
    verifier(
        (await onglet.locator("[data-type-widget=mot] .texteDuMot").inner_text()) == "banane", "mot du jour affiché"
    )
    verifier(
        "CP" in await onglet.locator("[data-type-widget=mot] .niveauDeWidget").inner_text(), "mot : pastille niveau"
    )
    verifier(
        (await onglet.locator("[data-type-widget=mot] .defiRituel").inner_text())
        == await onglet.evaluate("DEFI_MOT.CP"),
        "mot : défi du niveau",
    )
    verifier(
        await onglet.locator("[data-type-widget=mot] .cursiveDuMot svg.seyes").count() == 1,
        "mot : cursive sur Seyès en grande taille",
    )
    # écrire dans le widget : la phrase reste intacte
    await onglet.click("[data-type-widget=mot] .ecrireRituel")
    await onglet.fill("[data-type-widget=mot] .texteRituelFrancais", "tomate")
    await onglet.click("[data-type-widget=mot] .boutonValiderTexte")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate(RIT + ".mot") == "tomate"
        and await onglet.evaluate(RIT + ".phrase") == "Le chat de Lola mange une souris.",
        f"écrire le mot garde la phrase ({await onglet.evaluate('JSON.stringify(' + RIT + ')')})",
    )
    verifier(
        (await onglet.locator("[data-type-widget=mot] .texteDuMot").inner_text()) == "tomate",
        "le widget montre le mot écrit",
    )
    # piocher dans la liste de la Lecture flash
    await onglet.click("[data-type-widget=mot] .piocherRituel")
    await onglet.wait_for_timeout(300)
    mot = await onglet.evaluate(RIT + ".mot")
    verifier(
        mot != "tomate"
        and await onglet.evaluate("mot => RitLecture.liste().includes(mot)", mot)
        and (await onglet.locator("[data-type-widget=mot] .texteDuMot").inner_text()) == mot,
        f"piocher : un mot de la liste de lecture ({mot})",
    )
    verifier(await onglet.evaluate(RIT + ".phrase") == "Le chat de Lola mange une souris.", "piocher garde la phrase")
    return mot


async def verifier_le_partage_avec_les_rituels(onglet, mot):
    """Vérifie que le mot et la phrase sont partagés avec l'onglet Rituels, dans les deux sens."""
    # partagé avec l'onglet Rituels, dans les deux sens
    await onglet.evaluate("Rituels.ouvrir('mot')")
    await onglet.wait_for_timeout(1200)
    verifier(
        await onglet.evaluate("$('#motDuJourChamp').value") == mot
        and await onglet.evaluate("$('#phraseDuJourChamp').value") == "Le chat de Lola mange une souris.",
        "l'onglet Rituels montre ce que le widget a écrit",
    )
    await onglet.fill("#motDuJourChamp", "souris")
    await onglet.fill("#phraseDuJourChamp", "Papa lit un livre.")
    await onglet.press("#phraseDuJourChamp", "Enter")
    await onglet.wait_for_timeout(500)
    await onglet.evaluate("afficherVue('journee')")
    await onglet.wait_for_timeout(900)
    verifier(
        (await onglet.locator("[data-type-widget=mot] .texteDuMot").inner_text()) == "souris"
        and "Papa lit un livre."
        in (await onglet.locator("[data-type-widget=phrase] .motsDePhrase").inner_text()).replace("\n", " "),
        "le widget montre ce que l'onglet Rituels a écrit",
    )
    # Phrase du jour, CP : numéroter les mots
    verifier(
        (await onglet.locator("[data-type-widget=phrase] .defiRituel").inner_text())
        == await onglet.evaluate("DEFI_PHRASE.CP"),
        "phrase : défi du niveau",
    )
    verifier(
        await onglet.locator("[data-type-widget=phrase] .motDePhrase").count() == 4 and await numeros(onglet) == ",,,",
        "CP : 4 mots-boutons, aucun numéro au départ",
    )
    for i in (0, 1, 2):
        await onglet.click(f'[data-type-widget=phrase] [data-indice="{i}"]')
    verifier(await numeros(onglet) == "1,2,3,", f"CP : un clic numérote les mots ({await numeros(onglet)})")
    await onglet.click('[data-type-widget=phrase] [data-indice="1"]')
    verifier(
        await numeros(onglet) == "1,,2,", f"CP : retirer un numéro recompte les suivants ({await numeros(onglet)})"
    )
    await onglet.click('[data-type-widget=phrase] [data-indice="3"]')
    verifier(
        await numeros(onglet) == "1,,2,3"
        and "3" in await onglet.locator("[data-type-widget=phrase] .legendePhrase b").inner_text(),
        "CP : le total compté est rappelé",
    )
    verifier(
        await onglet.evaluate("Store.get('prefs').accueil.widgets.length") == 2
        and await onglet.evaluate("JSON.stringify(Store.get(Store.cleJour())).includes('widgetPhrase')") is False,
        "les marques ne sont pas enregistrées",
    )
    await onglet.click("[data-type-widget=phrase] .effacerPhrase")
    await onglet.wait_for_timeout(150)
    verifier(await numeros(onglet) == ",,,", "Effacer retire les numéros")


async def verifier_le_dechiffrable_au_cp(onglet):
    """Vérifie, au CP, le bouton Déchiffrable et l'analyse des mots."""
    # déchiffrable au CP
    verifier(
        await onglet.locator("[data-type-widget=phrase] .decoderPhrase").count() == 1,
        "CP : bouton Déchiffrable (vérifier coché)",
    )
    await onglet.click("[data-type-widget=phrase] .decoderPhrase")
    await onglet.wait_for_timeout(150)
    verifier(
        await onglet.locator("[data-type-widget=phrase] .analysePhrase .analyseTexte").count() == 1
        and await onglet.locator("[data-type-widget=phrase] .motDePhrase").count() == 0,
        "CP : l'analyse du déchiffrable remplace les mots",
    )
    await onglet.click("[data-type-widget=phrase] .decoderPhrase")
    await onglet.wait_for_timeout(150)
    verifier(await onglet.locator("[data-type-widget=phrase] .motDePhrase").count() == 4, "CP : retour aux mots")
    await onglet.evaluate("ritRegler(r => r.verifier = false); Widgets.dessiner()")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator("[data-type-widget=phrase] .decoderPhrase").count() == 0,
        "vérifier décoché : pas de bouton Déchiffrable",
    )
    await onglet.evaluate("ritRegler(r => r.verifier = true); Widgets.dessiner()")
    # écrire la phrase dans le widget : le mot reste
    await onglet.click("[data-type-widget=phrase] .ecrireRituel")
    await onglet.fill("[data-type-widget=phrase] .texteRituelFrancais", "Le chien de Nina dort sur le lit.")
    await onglet.press("[data-type-widget=phrase] .texteRituelFrancais", "Enter")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate(RIT + ".phrase") == "Le chien de Nina dort sur le lit."
        and await onglet.evaluate(RIT + ".mot") == "souris",
        "écrire la phrase garde le mot",
    )
    verifier(
        await onglet.locator("[data-type-widget=phrase] .motDePhrase").count() == 8
        and await numeros(onglet) == ",,,,,,,",
        "nouvelle phrase : marques effacées",
    )


async def verifier_l_analyse_au_ce1(onglet):
    """Vérifie, au CE1, l'analyse verbe et sujet (sans Déchiffrable)."""
    # CE1 : verbe, sujet, rien
    await onglet.click('[data-type-widget=phrase] [data-indice="0"]')
    await onglet.evaluate("ritRegler(r => r.niveau = 'CE1'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await marques(onglet) == "-,-,-,-,-,-,-,-",
        f"du CP au CE1 : un mot compté n'est ni verbe ni sujet ({await marques(onglet)})",
    )
    verifier(
        "CE1" in await onglet.locator("[data-type-widget=phrase] .niveauDeWidget").inner_text()
        and "CE1" in await onglet.locator("[data-type-widget=mot] .niveauDeWidget").inner_text(),
        "le niveau suit les Rituels (CE1)",
    )
    verifier(
        (await onglet.locator("[data-type-widget=phrase] .defiRituel").inner_text())
        == await onglet.evaluate("DEFI_PHRASE.CE1"),
        "CE1 : défi du niveau",
    )
    verifier(
        await onglet.locator("[data-type-widget=phrase] .pucePhrase").count() == 2
        and await onglet.locator("[data-type-widget=phrase] .decoderPhrase").count() == 0,
        "CE1 : légende verbe, sujet ; pas de Déchiffrable",
    )
    seq = []
    for k in range(3):
        await onglet.click('[data-type-widget=phrase] [data-indice="3"]')
        seq.append((await marques(onglet)).split(",")[3])
    verifier(seq == ["verbe", "sujet", "-"], f"CE1 : verbe, sujet, rien ({seq})")
    # cours double CP-CE1 : d'un niveau à l'autre, chacun retrouve son analyse
    await onglet.click('[data-type-widget=phrase] [data-indice="3"]')
    await onglet.evaluate("ritRegler(r => r.niveau = 'CP'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await numeros(onglet) == "1,,,,,,,", f"revenu au CP : le mot compté l'est encore ({await numeros(onglet)})"
    )
    await onglet.evaluate("ritRegler(r => r.niveau = 'CE1'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await marques(onglet) == "-,-,-,verbe,-,-,-,-", f"revenu au CE1 : le verbe aussi ({await marques(onglet)})"
    )
    await onglet.click("[data-type-widget=phrase] .effacerPhrase")
    await onglet.click('[data-type-widget=phrase] [data-indice="1"]')
    await onglet.click('[data-type-widget=phrase] [data-indice="1"]')
    await onglet.click('[data-type-widget=phrase] [data-indice="0"]')
    await onglet.click('[data-type-widget=phrase] [data-indice="0"]')
    verifier(
        await marques(onglet) == "sujet,sujet,-,-,-,-,-,-", f"CE1 : plusieurs mots marqués ({await marques(onglet)})"
    )
    await onglet.click("[data-type-widget=phrase] .effacerPhrase")
    verifier(await marques(onglet) == "-,-,-,-,-,-,-,-", "CE1 : Effacer")


async def verifier_l_analyse_au_cm2(onglet, errs, contexte):
    """Vérifie, au CM2, l'analyse verbe, sujet et complément."""
    # CM2 : aussi complément
    await onglet.evaluate("ritRegler(r => r.niveau = 'CM2'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.locator("[data-type-widget=phrase] .pucePhrase").count() == 3,
        "CM2 : légende verbe, sujet, complément",
    )
    seq = []
    for k in range(4):
        await onglet.click('[data-type-widget=phrase] [data-indice="2"]')
        seq.append((await marques(onglet)).split(",")[2])
    verifier(seq == ["verbe", "sujet", "complément", "-"], f"CM2 : verbe, sujet, complément, rien ({seq})")
    await onglet.click('[data-type-widget=phrase] [data-indice="2"]')
    await onglet.click('[data-type-widget=phrase] [data-indice="2"]')
    await onglet.click('[data-type-widget=phrase] [data-indice="2"]')
    await onglet.wait_for_timeout(150)
    verifier(
        await onglet.evaluate(
            "getComputedStyle($('[data-type-widget=phrase] .motDePhrase[data-marque=\"complément\"]')).boxShadow"
        )
        != "none"
        and await onglet.locator("[data-type-widget=phrase] .motDePhrase small").inner_text() == "complément",
        "CM2 : le complément est marqué et nommé sous le mot",
    )
    await onglet.click('[data-type-widget=phrase] [data-indice="5"]')
    await onglet.evaluate("ritRegler(r => r.niveau = 'CE2'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await marques(onglet) == "-,-,-,-,-,verbe,-,-",
        f"du CM2 au CE2 : le verbe reste, le complément n'est pas montré ({await marques(onglet)})",
    )
    await onglet.evaluate("ritRegler(r => r.niveau = 'CP'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        await numeros(onglet) == "1,,,,,,,", f"du CM2 au CP : des numéros, pas de natures ({await numeros(onglet)})"
    )
    await onglet.click('[data-type-widget=phrase] [data-indice="4"]')
    verifier(await numeros(onglet) == "1,,,,2,,,", f"revenu au CP, le compte continue ({await numeros(onglet)})")
    # messages quand rien n'est écrit
    await onglet.evaluate(
        "(() => { const j = structuredClone(jour()); j.rituel = {mot:'', phrase:''}; Store.set(Store.cleJour(), j); Widgets.dessiner(); })()"
    )
    await onglet.wait_for_timeout(300)
    verifier(
        "Aucun mot" in await onglet.locator("[data-type-widget=mot] .widgetVide").inner_text()
        and "Aucune phrase" in await onglet.locator("[data-type-widget=phrase] .widgetVide").inner_text(),
        "messages clairs sans mot ni phrase",
    )
    verifier(not errs, errs)
    print("mot et phrase :", errs or "aucune")
    await contexte.close()


async def francais(navigateur):
    """Scénario des widgets Mot du jour et Phrase du jour en 1920 × 1080 : partage avec les Rituels, analyse par niveau."""
    contexte, onglet, errs = await page(navigateur, 1920, 1080, "2026-11-05T09:50")
    resultat = await onglet.evaluate(MISE)
    await onglet.wait_for_timeout(1200)
    verifier(resultat == "mot phrase", f"disposition mot + phrase ({resultat})")
    verifier(await onglet.evaluate(RANGES), "mot et phrase : widgets rangés")
    verifier(
        await onglet.evaluate(
            "Widgets.ordre.includes('mot') && Widgets.ordre.includes('phrase') && Widgets.types.mot.groupe === 'rituels' && Widgets.types.phrase.groupe === 'rituels'"
        ),
        "les deux widgets sont dans le groupe Rituels",
    )
    mot = await verifier_le_mot_du_jour(onglet)
    await verifier_le_partage_avec_les_rituels(onglet, mot)
    await verifier_le_dechiffrable_au_cp(onglet)
    await verifier_l_analyse_au_ce1(onglet)
    await verifier_l_analyse_au_cm2(onglet, errs, contexte)


async def petits(navigateur):
    """Vérifie en 1366 × 768 que le Mot du jour et la Phrase du jour, à toutes leurs tailles, ne débordent pas de leur carte."""
    # 1366 × 768 : toutes les tailles rangées, rien ne dépasse de sa carte ; thème Automne
    contexte, onglet, errs = await page(navigateur, 1366, 768, "2026-11-05T09:50")
    await onglet.evaluate(
        """(() => { const j = structuredClone(jour()); j.rituel = {mot:'anticonstitutionnel', phrase:'Pendant la récréation, les élèves joyeux jouent dans la cour ensoleillée, puis ils rentrent en classe.'}; Store.set(Store.cleJour(), j);
    const p = Store.get('prefs'); p.theme = 'glacis'; p.accueil = {version:1, widgets:[{type:'mot',x:1,y:1,taille:'petit'}, {type:'phrase',x:2,y:1,taille:'moyen'}]}; Store.set('prefs', p); appliquerTheme(); Widgets.dessiner(); })()"""
    )
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.evaluate(RANGES) and await onglet.evaluate(DEDANS),
        "1366 : mot petit et phrase moyenne rangés, sans débordement",
    )
    await onglet.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil.widgets = [{type:'mot',x:1,y:1,taille:'moyen'}, {type:'phrase',x:1,y:2,taille:'grand'}]; Store.set('prefs', p); Widgets.dessiner(); })()"
    )
    await onglet.wait_for_timeout(700)
    verifier(
        await onglet.evaluate(RANGES) and await onglet.evaluate(DEDANS),
        "1366 : mot moyen et phrase grande rangés, sans débordement",
    )
    await onglet.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil.widgets = [{type:'mot',x:1,y:1,taille:'grand'}, {type:'phrase',x:3,y:1,taille:'grand'}]; Store.set('prefs', p); Widgets.dessiner(); })()"
    )
    await onglet.wait_for_timeout(900)
    verifier(
        await onglet.evaluate(RANGES) and await onglet.evaluate(DEDANS),
        "1366 : mot grand et phrase grande rangés, sans débordement",
    )
    verifier(not errs, errs)
    print("1366 :", errs or "aucune")
    await contexte.close()


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur et déroule les scénarios des widgets de français."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await francais(navigateur)
        await petits(navigateur)
        print("erreurs: aucune")
        await navigateur.close()


asyncio.run(main())
