"""Rappels : onglets Alarmes et Notes ; notes (titre, texte, liste, couleur, épingle, archive, recherche) avec ou sans rappel visuel ; anciennes notes reprises ; mode remplaçant."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def controler_ancienne_note(page):
    """Une ancienne note « à ne pas oublier » et une alarme : la cloche reste jaune."""
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    # une ancienne « note à ne pas oublier » et une alarme
    await page.evaluate(
        "Store.set('rappels', {liste:[{id:'a1', type:'alarme', texte:'Départ piscine', quand:'date', date:'2026-11-05', heure:'14:00', avance:5, son:false}, {id:'v1', type:'note', texte:'Rapporter les autorisations', quand:'date', date:'2026-11-05'}]}); Rappels.maj(true)"
    )
    verifier(await page.evaluate("$('#chipRappel').className") == "note", "ancienne note : la cloche reste jaune")
    await page.evaluate("AccesRapides.ouvrir()")
    await page.click("#chipRappel")
    await page.wait_for_timeout(400)
    verifier(await page.locator("#panneau-rappels [data-onglet-rappels]").count() == 2, "deux onglets")
    verifier(await page.evaluate("Rappels.onglet") == "notes", "la cloche jaune ouvre l'onglet Notes")
    verifier(
        await page.locator("#panneau-rappels .noteAujourdhui .ligneRappel").count() == 1
        and await page.locator('#panneau-rappels .carteNote[data-note-identifiant="v1"] .pastilleRappelNote').count()
        == 1,
        "ancienne note : à ne pas oublier aujourd'hui, avec son rappel",
    )
    # onglet Alarmes : pas de note
    await page.click('#panneau-rappels [data-onglet-rappels="alarmes"]')
    await page.wait_for_timeout(200)
    resultat = await page.evaluate(
        "[document.querySelectorAll('#panneau-rappels .ligneRappel.alarme').length, document.querySelectorAll('#panneau-rappels .ligneRappel.note').length, !!document.querySelector('#panneau-rappels [data-nouvelle-note-ou-alarme=note]'), !!document.querySelector('#panneau-rappels [data-nouvelle-note-ou-alarme=alarme]')]"
    )
    verifier(resultat == [1, 0, False, True], f"onglet Alarmes : alarmes seulement {resultat}")
    await page.click('#panneau-rappels [data-nouvelle-note-ou-alarme="alarme"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#panneau-rappels .formulaireRappel [data-type-rappel]").count() == 0,
        "le formulaire d'alarme ne propose plus « note »",
    )
    await page.click("#boutonAnnulerRappel")
    await page.wait_for_timeout(100)


async def controler_note_sans_rappel(page):
    """Une nouvelle note sans rappel ne change pas la cloche."""
    # nouvelle note sans rappel : ne change pas la cloche
    await page.click('#panneau-rappels [data-onglet-rappels="notes"]')
    await page.wait_for_timeout(200)
    await page.click("#panneau-rappels [data-ntnv]:not([data-ntnv=liste])")
    await page.wait_for_timeout(200)
    await page.fill("#champTitreNote", "Idées sortie")
    await page.fill("#champTexteNote", "Musée de la Cour d'Or\nPlan d'eau")
    await page.click('#panneau-rappels [data-coul="#d6f2d0"]')
    await page.wait_for_timeout(100)
    verifier(
        await page.input_value("#champTexteNote") == "Musée de la Cour d'Or\nPlan d'eau",
        "le texte survit au changement de couleur",
    )
    await page.click("#boutonEnregistrerNote")
    await page.wait_for_timeout(300)
    n = await page.evaluate("Rappels.liste().find(x => x.titre === 'Idées sortie')")
    verifier(
        n and n["keep"] and n["rappel"] is False and n["couleur"] == "#d6f2d0",
        f"note enregistrée sans rappel : {n}",
    )
    await page.evaluate("Rappels.cocher('v1', true)")
    await page.wait_for_timeout(200)
    verifier(await page.evaluate("$('#chipRappel').className") == "", "note sans rappel : cloche sans couleur")


async def controler_liste_a_cocher(page):
    """Liste à cocher, avec rappel visuel chaque jeudi."""
    # liste à cocher, avec rappel visuel chaque jeudi
    await page.click('#panneau-rappels [data-ntnv="liste"]')
    await page.wait_for_timeout(200)
    await page.fill("#champTitreNote", "Matériel arts")
    await page.fill('[data-element-liste="0"]', "Peinture")
    await page.press('[data-element-liste="0"]', "Enter")
    await page.wait_for_timeout(100)
    await page.keyboard.type("Pinceaux")
    await page.press('[data-element-liste="1"]', "Enter")
    await page.keyboard.type("Chiffons")
    await page.check("#caseRappelNote")
    await page.wait_for_timeout(100)
    await page.click('#panneau-rappels .noteRappelOptions [data-quand="semaine"]')
    await page.wait_for_timeout(100)
    verifier(
        await page.input_value('[data-element-liste="2"]') == "Chiffons",
        "la liste survit aux changements d'options",
    )
    await page.click("#boutonEnregistrerNote")
    await page.wait_for_timeout(300)
    n = await page.evaluate("Rappels.liste().find(x => x.titre === 'Matériel arts')")
    verifier(
        n
        and [i["texte"] for i in n["items"]] == ["Peinture", "Pinceaux", "Chiffons"]
        and n["rappel"]
        and n["quand"] == "semaine"
        and n["jours"] == [4],
        f"liste avec rappel chaque jeudi : {n}",
    )
    verifier(
        await page.evaluate("$('#chipRappel').className") == "note"
        and "Matériel arts" in await page.evaluate("$('#chipRappel').title"),
        "rappel visuel : cloche jaune avec le titre",
    )
    # cocher un élément depuis la carte
    await (
        page.locator("#panneau-rappels .carteNote")
        .filter(has_text="Matériel arts")
        .locator(".noteElements input")
        .nth(1)
        .check()
    )
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Rappels.liste().find(x => x.titre === 'Matériel arts').items[1].ok"),
        "élément coché depuis la carte",
    )
    verifier(
        await page.locator("#panneau-rappels .editionNote").count() == 0, "cocher un élément n'ouvre pas l'éditeur"
    )


async def controler_note_faite_aujourd_hui(largeur, page):
    """Une note « faite » aujourd'hui : la cloche redevient sans couleur, la note reste."""
    # « fait » aujourd'hui : la cloche redevient sans couleur, la note reste
    await (
        page.locator("#panneau-rappels .noteAujourdhui label").filter(has_text="Matériel arts").locator("input").check()
    )
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("$('#chipRappel').className") == ""
        and await page.evaluate("Rappels.liste().some(x => x.titre === 'Matériel arts')"),
        "note faite aujourd'hui : gris, note gardée",
    )
    # épingler, archiver, rechercher
    nid = await page.evaluate("Rappels.liste().find(x => x.titre === 'Idées sortie').id")
    await page.click(f'#panneau-rappels [data-epingler="{nid}"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("document.querySelector('#panneau-rappels .noteGrille .carteNote').dataset.noteIdentifiant")
        == nid,
        "note épinglée en premier",
    )
    await page.fill("#champRechercheNotes", "pinceaux")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#panneau-rappels .carteNote").count() == 1
        and await page.evaluate("document.activeElement.id") == "champRechercheNotes",
        "recherche (dans les listes aussi), le curseur reste",
    )
    await page.fill("#champRechercheNotes", "")
    await page.wait_for_timeout(200)
    await page.click(f'#panneau-rappels [data-archiver="{nid}"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(f'#panneau-rappels .carteNote[data-note-identifiant="{nid}"]').count() == 0,
        "note archivée cachée",
    )
    await page.click("#noteBoutonArchives")
    await page.wait_for_timeout(200)
    verifier(
        await page.locator(f'#panneau-rappels .carteNote[data-note-identifiant="{nid}"]').count() == 1,
        "visible dans les archives",
    )
    verifier(
        await page.locator("#panneau-rappels .noteArchivesZone").count() == 1
        and await page.evaluate("getComputedStyle($('#panneau-rappels .noteArchivesZone')).backgroundColor")
        != "rgba(0, 0, 0, 0)",
        "archives : zone de couleur à part",
    )
    await page.screenshot(path=f"notes-archives-{largeur}.png")
    await page.click("#panneau-rappels [data-ntretour]")
    await page.wait_for_timeout(200)
    return nid


async def controler_modifier_une_ancienne_note(largeur, page, nid):
    """Modifier une ancienne note : elle devient une note du bloc-notes, rappel gardé."""
    verifier(
        await page.locator("#panneau-rappels .noteArchivesZone").count() == 0
        and await page.locator(f'#panneau-rappels .carteNote[data-note-identifiant="{nid}"]').count() == 0,
        "Revenir aux notes",
    )
    await page.click("#noteBoutonArchives")
    await page.wait_for_timeout(100)
    await page.click("#noteBoutonArchives")
    await page.wait_for_timeout(100)
    # modifier une ancienne note : elle devient une note du bloc-notes, rappel gardé
    await page.click('#panneau-rappels .carteNote[data-note-identifiant="v1"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.is_checked("#caseRappelNote")
        and await page.input_value("#champTexteNote") == "Rapporter les autorisations",
        "ancienne note ouverte avec son rappel",
    )
    await page.click("#boutonEnregistrerNote")
    await page.wait_for_timeout(200)
    rappel = await page.evaluate("Rappels.liste().find(x => x.id === 'v1')")
    verifier(
        rappel["keep"] and rappel["rappel"] and rappel.get("fini"),
        f"ancienne note reprise, ce qui était coché est gardé : {rappel}",
    )
    # le nettoyage ne supprime pas une note du bloc-notes dont le rappel est fini depuis longtemps
    await page.evaluate(
        "(() => { const r = structuredClone(Store.get('rappels')); r.liste.push({id:'k9', type:'note', keep:true, titre:'Vieille', texte:'à garder', rappel:true, quand:'date', date:'2026-08-01', fini:true, finiLe:'2026-08-01'}, {id:'o9', type:'note', texte:'ancienne', quand:'date', date:'2026-08-01', fini:true, finiLe:'2026-08-01'}); Store.set('rappels', r); Rappels.nettoyer(); })()"
    )
    resultat = await page.evaluate(
        "[Rappels.liste().some(x => x.id === 'k9'), Rappels.liste().some(x => x.id === 'o9')]"
    )
    verifier(resultat == [True, False], f"nettoyage : note gardée, ancien rappel fini retiré {resultat}")
    # la boucle de chaque minute ne coupe pas la saisie
    await page.click('#panneau-rappels [data-ntnv="liste"]')
    await page.wait_for_timeout(200)
    await page.fill('[data-element-liste="0"]', "Gom")
    await page.evaluate("Rappels.rendre()")
    await page.wait_for_timeout(100)
    verifier(await page.input_value('[data-element-liste="0"]') == "Gom", "édition préservée par le rafraîchissement")
    await page.click("#boutonAnnulerNote")
    await page.wait_for_timeout(100)
    await page.screenshot(path=f"notes-{largeur}.png")


async def controler_mode_remplacant(page):
    """Mode remplaçant : pas d'onglet Notes."""
    # mode remplaçant : pas d'onglet Notes
    await page.evaluate("document.body.classList.add('modeRemp'); Rappels.rendre(true)")
    await page.wait_for_timeout(100)
    verifier(
        await page.locator("#panneau-rappels [data-onglet-rappels]").count() == 0
        and await page.locator("#panneau-rappels .carteNote").count() == 0,
        "mode remplaçant : notes cachées",
    )
    await page.evaluate("document.body.classList.remove('modeRemp')")
    await page.context.close()


async def main():
    """Lance le navigateur et vérifie les rappels et les notes aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = []
        for largeur, hauteur in ((1920, 1080), (1366, 768)):
            page = await (await navigateur.new_context(viewport={"width": largeur, "height": hauteur})).new_page()
            page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(url() + "?t=2026-11-05T10:20")
            await controler_ancienne_note(page)
            await controler_note_sans_rappel(page)
            await controler_liste_a_cocher(page)
            nid = await controler_note_faite_aujourd_hui(largeur, page)
            await controler_modifier_une_ancienne_note(largeur, page, nid)
            await controler_mode_remplacant(page)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
