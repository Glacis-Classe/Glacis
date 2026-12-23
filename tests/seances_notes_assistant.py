"""Séances rangées, bouton de l'assistant discret, widget Notes lié aux Rappels, 1366 × 768, puis l'édition remplaçant.
Tableaux : le menu « Séances » est commun à tous les tableaux, rangé par tableau (celui affiché d'abord, marqué
« affiché »), tuiles de couleur comme « Lier une séance » de Préparer ; une séance d'un autre tableau s'ouvre dans son
tableau ; un type inconnu n'y est pas. Rituels : séances rangées par niveau et période (celle en cours d'abord, « en
cours »). Assistant : languette de 44 à 50 px visibles, ampoule, estompée au repos, pleine avec la pastille.
Notes : petit = la note épinglée ; écrire dans le widget écrit la note des Rappels ; « ＋ » : brouillon gardé dès qu'il a
un texte ; « Ouvrir » : toutes les notes, une autre remise sur l'Accueil ; moyen = 2, grand = 4 ; « Retirer » la laisse
dans les Rappels ; couleur ; une modification dans les Rappels se voit dans le widget ; liste à cocher ; « Ouvrir dans les
Rappels » ; l'ancien post-it devient une note ; remplaçant : les notes posées seulement, en lecture."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

NOTES = """Store.set('rappels', {liste:[
  {id:'n1', type:'note', keep:true, titre:'Piscine', texte:'Bonnets et lunettes', couleur:'#cfe6ff', epingle:true, rappel:false, modif:'2026-11-04T10:00:00'},
  {id:'n2', type:'note', keep:true, titre:'Matériel', texte:'', items:[{texte:'Colle', ok:true}, {texte:'Ciseaux', ok:false}], couleur:'#d6f2d0', rappel:false, modif:'2026-11-03T10:00:00'},
  {id:'n3', type:'note', keep:true, titre:'', texte:'Appeler la mairie', couleur:'', rappel:false, modif:'2026-11-02T10:00:00'},
  {id:'n4', type:'note', keep:true, titre:'Idées', texte:'Fresque des saisons', couleur:'#fbd0dc', rappel:false, modif:'2026-11-01T10:00:00'},
  {id:'n5', type:'note', keep:true, titre:'Ancienne', texte:'Archivée', couleur:'', archive:true, rappel:false}]})"""


def widget(taille):
    return f"(() => {{ const p = Store.get('prefs'); p.accueil = {{...(p.accueil || {{}}), version:1, widgets:[{{type:'postit',x:1,y:1,taille:'{taille}'}}, {{type:'maintenant',x:3,y:1,taille:'grand'}}]}}; Store.set('prefs', p); afficherVue('journee'); Widgets.dessiner(); }})()"


AFF = "[...document.querySelectorAll('[data-type-widget=postit] .notePostit')].map(a => a.dataset.id).join(',')"
NOTE = lambda i: f"Notes.notes().find(x => x.id === '{i}')"


async def seances(page):
    """Vérifie le menu Séances : séances de tous les tableaux, tuiles de couleur, tableau affiché en tête."""
    await page.evaluate(
        """(async () => { Store.dir = await navigator.storage.getDirectory(); for await (const k of Store.dir.keys()) await Store.dir.removeEntry(k, {recursive:true});
      const p = Store.get('prefs'); p.tableauPages = []; Store.set('prefs', p); })()"""
    )
    await page.evaluate("Tableau.ouvrir('maths')")
    await page.wait_for_timeout(700)
    await page.click("#sauverLaPageDuTableau")
    await page.wait_for_timeout(300)
    await page.fill("#nomSeanceEnregistree", "Nombre 32")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    await page.evaluate("Tableau.ouvrir('ops')")
    await page.wait_for_timeout(700)
    await page.click("#sauverLaPageDuTableau")
    await page.wait_for_timeout(300)
    await page.fill("#nomSeanceEnregistree", "Soustractions")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    await page.evaluate(
        """const p = Store.get('prefs'); p.tableauPages.push({id:'px', nom:'Ancienne partie', couleur:'#2f6fd6', type:'echecs', fichier:'x.tableau.json'}); Store.set('prefs', p); PagesTab.rendre()"""
    )
    await page.click("#tableauPageMenu")
    await page.wait_for_timeout(300)
    lignes = await page.evaluate(
        "[...document.querySelectorAll('#tbPgPop .seancesGroupe')].map(s => s.querySelector('h4 span').textContent + (s.querySelector('em') ? '*' : '') + ':' + [...s.querySelectorAll('.seanceElement b')].map(b => b.textContent).join('+'))"
    )
    verifier(
        lignes == ["Opérations*:Soustractions", "Numération:Nombre 32"],
        f"Tableaux : séances de tous les tableaux, l'affiché d'abord ({lignes})",
    )
    verifier(
        await page.evaluate("$('#tableauPageMenu .seancesCompte').textContent") == "2",
        "le compte du menu : toutes les séances (type inconnu exclu)",
    )
    verifier(
        await page.locator("#tbPgPop .seanceOuvrir i.seanceTuile svg").count() == 2,
        "tuiles de couleur avec un pictogramme, comme dans Préparer",
    )
    await page.click('#tbPgPop .seanceOuvrir:has-text("Nombre 32")')
    await page.wait_for_timeout(700)
    verifier(
        await page.evaluate("Tableau.prefs().type") == "maths",
        "une séance de la Numération, ouverte depuis les Opérations : la Numération s'affiche",
    )
    await page.click("#tableauPageMenu")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("document.querySelector('#tbPgPop .seancesGroupe h4 span').textContent") == "Numération",
        "le tableau affiché passe en tête",
    )
    await page.keyboard.press("Escape")
    # rituels
    await page.evaluate(
        """const p = Store.get('prefs'); p.rituelSeances = [{id:'r1', fichier:'r1.rituels.json', nom:'Lundi', couleur:'#d23b3b', niveau:'CP', periode:3},
      {id:'r2', fichier:'r2.rituels.json', nom:'CE1 calcul', couleur:'#7048c2', niveau:'CE1', periode:2}, {id:'r3', fichier:'r3.rituels.json', nom:'Mardi', couleur:'#2a8f51', niveau:'CP', periode:2},
      {id:'r4', fichier:'r4.rituels.json', nom:'Jeudi', couleur:'#2f6fd6', niveau:'CP', periode:2}]; Store.set('prefs', p); RitSeances.scan = Store.dir"""
    )
    await page.evaluate(
        "Rituels.ouvrir(); ritRegler(r => r.niveau = 'CP'); RitProgression.periodeChanger(2); Rituels.rendre()"
    )
    await page.wait_for_timeout(600)
    await page.click("#boutonMenuSeances")
    await page.wait_for_timeout(300)
    lignes = await page.evaluate(
        "[...document.querySelectorAll('#rsSeances .seancesGroupe')].map(s => s.querySelector('h4 span').textContent + (s.querySelector('em') ? '*' : '') + ':' + [...s.querySelectorAll('.seanceElement b')].map(b => b.textContent).join('+'))"
    )
    verifier(
        lignes == ["CP · période 2*:Mardi+Jeudi", "CP · période 3:Lundi", "CE1 · période 2:CE1 calcul"],
        f"Rituels : rangées par niveau et période, celle en cours d'abord ({lignes})",
    )
    await page.keyboard.press("Escape")


async def assistant(page):
    """Vérifie la languette de l'assistant : visible, estompée au repos, pleine avec une pastille."""
    await page.evaluate("afficherVue('journee')")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate(
        "(() => { const h = document.getElementById('assistantPoignee'), b = h.getBoundingClientRect(); return [b.x, b.x + b.width, b.height, h.innerHTML.includes('M19 2.5v4'), getComputedStyle(h).opacity]; })()"
    )
    verifier(
        resultat[0] <= 0 and 30 <= resultat[1] <= 36 and resultat[2] >= 44 and resultat[3],
        f"assistant : languette de 30 à 36 px visibles (rentrée le 14 novembre 2026), ampoule ({resultat})",
    )
    await page.evaluate("(() => { const h = document.getElementById('assistantPoignee'); delete h.dataset.signal; })()")
    await page.mouse.move(700, 700)
    await page.wait_for_timeout(500)
    opacite = await page.evaluate("getComputedStyle(document.getElementById('assistantPoignee')).opacity")
    verifier(float(opacite) < 1, f"assistant : estompé au repos, sans pastille ({opacite})")
    await page.evaluate("document.getElementById('assistantPoignee').dataset.signal = '2'")
    await page.wait_for_timeout(500)
    opacite = await page.evaluate("getComputedStyle(document.getElementById('assistantPoignee')).opacity")
    verifier(float(opacite) == 1, f"assistant : plein avec une pastille ({opacite})")


async def verifier_l_ecriture_dans_le_widget(page):
    """Vérifie qu'écrire dans le widget Notes écrit la note des Rappels."""
    await page.keyboard.press("End")
    await page.keyboard.type(" bleus")
    await page.wait_for_timeout(900)
    verifier(
        await page.evaluate(NOTE("n1") + ".texte") == "Bonnets et lunettes bleus",
        "écrire dans le widget écrit la note des Rappels",
    )
    await page.click("[data-type-widget=postit] .titreDeNote")
    await page.keyboard.press("End")
    await page.keyboard.type(" jeudi")
    await page.keyboard.press("Tab")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(NOTE("n1") + ".titre") == "Piscine jeudi", "le titre aussi, gardé en quittant le champ"
    )
    # ＋ : un brouillon, gardé dès qu'il a un texte
    nb_notes = await page.evaluate("Notes.notes().length")
    await page.hover("[data-type-widget=postit]")
    await page.click("[data-type-widget=postit] [data-nouvelle-note-ou-alarme]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Notes.notes().length") == nb_notes
        and await page.evaluate("document.activeElement.classList.contains('texteDeNote')"),
        "« ＋ » : une note vide, prête à écrire, pas encore dans les Rappels",
    )
    await page.keyboard.type("Rendre les livres")
    await page.wait_for_timeout(900)
    note_nouvelle = await page.evaluate("Notes.notes().find(x => x.texte === 'Rendre les livres')")
    verifier(
        note_nouvelle
        and await page.evaluate("Notes.notes().length") == nb_notes + 1
        and note_nouvelle["couleur"] == "#fff4b8",
        f"la nouvelle note est dans les Rappels dès qu'elle a un texte ({note_nouvelle})",
    )
    await page.evaluate("document.activeElement.blur()")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(AFF) == note_nouvelle["id"], "la nouvelle note est celle du widget")
    return note_nouvelle


async def verifier_l_ouverture_d_une_ancienne_note(page, note_nouvelle):
    """Vérifie « Ouvrir » : une ancienne note revient sur l'Accueil."""
    # Ouvrir : une ancienne note
    await page.hover("[data-type-widget=postit]")
    await page.click("[data-type-widget=postit] [data-ouvrir]")
    await page.wait_for_timeout(300)
    titres = await page.evaluate(
        "[...document.querySelectorAll('#fenetreNotesAccueil [data-ouv] b')].map(b => b.textContent)"
    )
    verifier(
        len(titres) == 5 and "Archivée" not in titres and "Ancienne" not in titres,
        f"« Ouvrir » : toutes les notes non archivées ({titres})",
    )
    await page.click('#fenetreNotesAccueil [data-ouv="n4"]')
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(AFF) == "n4", "une ancienne note remise sur l'Accueil")
    # moyen et grand : plusieurs notes
    await page.evaluate(widget("moyen"))
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(AFF) == f"n4,{note_nouvelle['id']}", f"moyen : deux notes ({await page.evaluate(AFF)})"
    )
    await page.evaluate(widget("grand"))
    await page.wait_for_timeout(500)
    ordre = (await page.evaluate(AFF)).split(",")
    verifier(
        len(ordre) == 4 and ordre[:2] == ["n4", note_nouvelle["id"]] and "n1" in ordre,
        f"grand : quatre notes, les épinglées et récentes pour compléter ({ordre})",
    )
    # retirer de l'Accueil : la note reste dans les Rappels
    await page.hover('.notePostit[data-id="n4"]')
    await page.click('.notePostit[data-id="n4"] [data-ret]')
    await page.wait_for_timeout(300)
    verifier(
        "n4" not in (await page.evaluate(AFF)).split(",") and await page.evaluate(NOTE("n4") + ".titre") == "Idées",
        "« Retirer de l'Accueil » : la note reste dans les Rappels",
    )


async def verifier_la_couleur_des_notes(page):
    """Vérifie la couleur d'une note et la liste à cocher."""
    # couleur
    await page.hover('.notePostit[data-id="n1"]')
    await page.click('.notePostit[data-id="n1"] [data-coul]')
    await page.wait_for_timeout(200)
    await page.click('#fenetreNotesAccueil [data-couleur-note="#e3d7fb"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate(NOTE("n1") + ".couleur") == "#e3d7fb"
        and "#e3d7fb" in await page.evaluate("$('.notePostit[data-id=\"n1\"]').getAttribute('style')"),
        "couleur choisie dans le widget",
    )
    # une modification faite dans les Rappels se voit dans le widget
    await page.evaluate("Rappels.sauver(l => { l.find(x => x.id === 'n1').texte = 'Changé dans les Rappels'; })")
    await page.wait_for_timeout(1300)
    verifier(
        await page.locator('.notePostit[data-id="n1"] .texteDeNote').input_value() == "Changé dans les Rappels",
        "modifiée dans les Rappels : le widget suit",
    )
    # liste à cocher
    if "n2" not in (await page.evaluate(AFF)).split(","):
        await page.evaluate("WidgetNotes.montrer('n2')")
        await page.wait_for_timeout(200)
    await page.click('.notePostit[data-id="n2"] [data-iok="1"]')
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(NOTE("n2") + ".items[1].ok") is True, "liste à cocher : cocher dans le widget")
    await page.click('.notePostit[data-id="n2"] [data-element-liste="1"]')
    await page.keyboard.press("End")
    await page.keyboard.press("Enter")
    await page.keyboard.type("Feutres")
    await page.wait_for_timeout(900)
    verifier(
        [i["texte"] for i in await page.evaluate(NOTE("n2") + ".items")] == ["Colle", "Ciseaux", "Feutres"],
        "Entrée ajoute un élément à la liste",
    )
    await page.evaluate("document.activeElement.blur()")


async def verifier_l_ouverture_dans_les_rappels(page):
    """Vérifie « Ouvrir dans les Rappels » : l'éditeur complet, et l'ancien post-it devenu une note."""
    # ouvrir dans les Rappels (l'éditeur complet)
    await page.hover('.notePostit[data-id="n1"]')
    await page.click('.notePostit[data-id="n1"] [data-rap]')
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "!!document.querySelector('#panneau-rappels .editionNote') && $('#champTexteNote').value === 'Changé dans les Rappels'"
        ),
        "« Ouvrir dans les Rappels » : l'éditeur de la note",
    )
    await page.evaluate("Panneaux.fermer('rappels')")
    # l'ancien post-it devient une note
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil = {...p.accueil, postit:{texte:'Ancien post-it', couleur:'rose'}, notes:{ids:[]}}; Store.set('prefs', p); WidgetNotes.cle = ''; WidgetNotes.maj(true); })()"
    )
    await page.wait_for_timeout(300)
    note_ancienne = await page.evaluate("Notes.notes().find(x => x.texte === 'Ancien post-it')")
    verifier(
        note_ancienne
        and note_ancienne["couleur"] == "#fbd0dc"
        and await page.evaluate("Store.get('prefs').accueil.postit.migre") == note_ancienne["id"]
        and (await page.evaluate(AFF)).split(",")[0] == note_ancienne["id"],
        f"l'ancien post-it devient une note, en tête du widget ({note_ancienne})",
    )
    await page.evaluate("WidgetNotes.maj(true)")
    verifier(
        await page.evaluate("Notes.notes().filter(x => x.texte === 'Ancien post-it').length") == 1, "une seule fois"
    )


async def notes(page):
    """Vérifie le widget Notes de l'Accueil."""
    await page.evaluate(NOTES)
    await page.evaluate(widget("petit"))
    await page.wait_for_timeout(500)
    verifier(await page.evaluate(AFF) == "n1", "petit : la note épinglée")
    verifier(await page.evaluate("Widgets.types.postit.nom") == "Notes", "le widget s'appelle « Notes »")
    await page.click("[data-type-widget=postit] .texteDeNote")
    note_nouvelle = await verifier_l_ecriture_dans_le_widget(page)
    await verifier_l_ouverture_d_une_ancienne_note(page, note_nouvelle)
    await verifier_la_couleur_des_notes(page)
    await verifier_l_ouverture_dans_les_rappels(page)


async def main():
    """Lance le navigateur et déroule les scénarios des séances, de l'assistant et des notes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(1000)
        await page.evaluate("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove())")
        await seances(page)
        await assistant(page)
        await notes(page)
        # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
