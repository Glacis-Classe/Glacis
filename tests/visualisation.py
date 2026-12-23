"""Visualisation (consignes, PDF, Word, site joints dans Préparer › Le jour), pages enregistrées des tableaux, plusieurs opérations, Google dans les sites."""

import asyncio, base64, pathlib
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, ecrire_dans_le_dialogue
from lignes import pdf_minimal

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'lecture',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:30',titre:'Maths',type:'maths',icone:'nombres'}]"""
ECRIRE = """async ([chemin, b64]) => { const parts = chemin.split('/'), nom = parts.pop(); let d = await navigator.storage.getDirectory();
  for (const p of parts) d = await d.getDirectoryHandle(p, {create:true}); const w = await (await d.getFileHandle(nom, {create:true})).createWritable();
  await w.write(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); await w.close(); }"""


async def controler_joindre_des_documents(docx, pdf, page):
    """Préparer › Le jour : joindre des consignes, un PDF, un Word, un site."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(600)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']})"
    )
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}})"
    )
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")

    # ---- Préparer › Le jour : joindre des consignes (fenêtre), un PDF, un Word, un site
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 5))")
    await page.wait_for_timeout(600)
    await page.click('#apresClassePreparation .ligneJour[data-rang-ligne="1"] [data-ressource-joindre="consignes"]')
    await page.wait_for_timeout(200)
    await ecrire_dans_le_dialogue(page, "Lis le texte.\nEntoure les mots avec « ou ».\nColorie l'image.")
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    await page.evaluate(ECRIRE, ["documents/journee/fiche.pdf", pdf])
    await page.evaluate(ECRIRE, ["documents/journee/texte.docx", docx])
    await page.evaluate("""(() => { const d = new Date(2026, 10, 5), plan = structuredClone(planComplet(d));
      plan[1].ressources.push({type:'doc', nom:'fiche.pdf', chemin:'documents/journee/fiche.pdf'}, {type:'doc', nom:'texte.docx', chemin:'documents/journee/texte.docx'}, {type:'site', url:'https://www.google.fr/', nom:'Google'});
      Apres.enregistrerPlan(d, plan, true); })()""")
    await page.wait_for_timeout(500)
    verifier(
        await page.locator('#apresClassePreparation .ligneJour[data-rang-ligne="1"] .ressourcePastille').count() == 4,
        "quatre ressources jointes à la Lecture",
    )


async def controler_documents_en_fenetres(page):
    """La Journée : consignes et documents joints s'ouvrent en fenêtres flottantes."""
    # ---- la Journée : consignes et documents joints s'ouvrent en fenêtres flottantes (plus d'onglet Visualisation)
    await page.evaluate("montrerJournee()")
    await page.wait_for_timeout(500)
    verifier(
        await page.locator("#ressourcesMaintenant .nowRess .boutonRessourceMaintenant").count() == 4,
        "boutons dans la carte de l'activité en cours",
    )
    await page.click("#ressourcesMaintenant .nowRess .boutonRessourceMaintenant[data-type-ressource=consignes]")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        "[vue, document.querySelectorAll('.panel.mini[id^=panneau-doc-] .fenetreDocumentConsigne .etapesAutonomie li').length, document.querySelector('#boutonVisualisationLateral:not(.hidden)') === null]"
    )
    verifier(resultat == ["journee", 3, True], f"consignes en fenêtre : {resultat}")
    await page.evaluate(
        "document.querySelector('#ressourcesMaintenant .nowRess .boutonRessourceMaintenant[data-numero-ressource=\"1\"]').click()"
    )
    await page.wait_for_timeout(1500)
    verifier(await page.locator(".panel.mini .fenetreDocumentPdf canvas").count() >= 1, "PDF affiché en fenêtre")
    await page.evaluate(
        "document.querySelector('#ressourcesMaintenant .nowRess .boutonRessourceMaintenant[data-numero-ressource=\"2\"]').click()"
    )
    await page.wait_for_timeout(900)
    texte = await page.evaluate("document.querySelector('.panel.mini .visualisationWord')?.textContent || ''")
    verifier(len(texte.strip()) > 20, f"Word affiché : {texte[:80]!r}")
    verifier(
        await page.locator(".panel.mini[id^=panneau-doc-]").count() == 3
        and await page.locator(".panel.mini[id^=panneau-doc-] .panneauEntete button[title^=Agrandir]").count() == 0,
        "trois fenêtres de documents, sans bouton vert",
    )
    await page.screenshot(path="visualisation.png")


async def controler_reduire_une_fenetre(page):
    """Réduire une fenêtre : pastille en bas de l'écran, gardée en changeant d'onglet ; un clic la rouvre."""
    # réduire une fenêtre : pastille en bas de l'écran, gardée en changeant d'onglet ; un clic la rouvre
    wid = await page.evaluate("document.querySelector('.panel.mini .visualisationWord').closest('.panel').id")
    await page.click(f"#{wid} .boutonReduirePanneau")
    await page.wait_for_timeout(600)
    await page.evaluate("afficherVue('tab')")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        f"[document.querySelectorAll('#fenetresReduites .pastilleFenetre').length, getComputedStyle(document.getElementById('{wid}')).display]"
    )
    verifier(resultat == [1, "none"], f"fenêtre réduite gardée entre les onglets : {resultat}")
    await page.click("#fenetresReduites .pastilleFenetre .pastilleTitre")
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        f"[document.querySelectorAll('#fenetresReduites .pastilleFenetre').length, getComputedStyle(document.getElementById('{wid}')).display]"
    )
    verifier(resultat == [0, "flex"], f"fenêtre rouverte : {resultat}")
    await page.evaluate(
        "document.querySelectorAll('.panel[id^=panneau-doc-]').forEach(p => Panneaux.fermer(cleDuPanneau(p)))"
    )
    await page.wait_for_timeout(300)
    # un site joint s'ouvre dans sa propre fenêtre (la plupart des sites refusent d'être affichés dans une autre page)
    await page.evaluate(
        "window._w = {closed:false, location:{href:'about:blank'}, focus(){}}; window.open = () => window._w; montrerJournee()"
    )
    await page.wait_for_timeout(300)
    await page.click('#ressourcesMaintenant .nowRess .boutonRessourceMaintenant[data-numero-ressource="3"]')
    await page.wait_for_timeout(300)
    resultat = await page.evaluate("[window._w.location.href, vue]")
    verifier(resultat == ["https://www.google.fr/", "journee"], f"site dans sa fenêtre : {resultat}")
    verifier(
        (await page.evaluate("urlCadre('https://www.google.com/search?q=chat')")).endswith("igu=1"),
        "recherche Google intégrable",
    )


async def controler_pages_dans_les_seances(page):
    """Tableaux : pages enregistrées, dans le menu « Séances » de leur tableau."""
    # ---- Tableaux : pages enregistrées, dans le menu « Séances » de leur tableau
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.wait_for_timeout(500)
    await page.evaluate("Tableau.enregistrer(), 0")
    await page.wait_for_timeout(200)
    await page.fill("#nomSeanceEnregistree", "Phrase du jour")
    await page.click('.fenetreDialogue [data-couleur-choix="#d23b3b"]')
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('#tbPgPop .seanceElement')].map(b => b.querySelector('b').textContent + '|' + b.style.getPropertyValue('--pc'))"
    )
    verifier(resultat == ["Phrase du jour|#d23b3b"], f"page enregistrée dans le menu : {resultat}")
    verifier(
        (await page.evaluate("$('#tableauPageMenu .seancesCompte').textContent")) == "1", "compteur du menu Séances"
    )
    await page.evaluate("Tableau.ouvrir('lignes')")
    await page.wait_for_timeout(400)
    # menu « Séances » commun à tous les tableaux depuis le 14 novembre 2026 : la page est rangée sous son tableau
    seances = await page.evaluate(
        "[...document.querySelectorAll('#tbPgPop .seancesGroupe')].map(s => s.querySelector('h4 span').textContent + (s.querySelector('em') ? '*' : '') + ':' + s.querySelectorAll('.seanceElement').length)"
    )
    verifier(seances == ["Tableau blanc:1"], f"depuis un autre tableau, la page apparaît sous le sien : {seances}")
    await page.evaluate("Tableau.ouvrir('blanc')")
    await page.wait_for_timeout(400)
    await page.evaluate(
        "Tableau.regler(x => x.blanc = {elements:[{id:'x', kind:'texte', texte:'modifié', x:.5, y:.5}]})"
    )
    await page.click("#tableauPageMenu")
    await page.wait_for_timeout(300)
    await page.click("#tbPgPop [data-ouvrir-page]")
    await page.wait_for_timeout(600)
    verifier(
        await page.evaluate("(Tableau.prefs().blanc?.elements || []).length") == 0,
        "la page rouvre le tableau tel qu'enregistré",
    )
    await page.evaluate(
        "PagesTab.seancesRetrouvees = false; Store.set('prefs', {...Store.get('prefs'), tableauPages:[]}); PagesTab.rendre()"
    )
    await page.wait_for_timeout(600)
    verifier(
        await page.locator("#tbPgPop .seanceElement").count() == 1,
        "les pages déjà dans Documents › tableaux sont retrouvées",
    )


async def controler_operations_multiples(navigateur, page, errs):
    """Opérations : jusqu'à quatre, les boutons agissent sur celle qui est choisie."""
    # ---- Opérations : jusqu'à 4, les boutons agissent sur celle qui est choisie
    await page.evaluate("Tableau.ouvrir('ops')")
    await page.wait_for_timeout(500)
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.outils(); })()"
    )
    await page.wait_for_timeout(300)
    await page.click('[data-nbo="3"]')
    await page.wait_for_timeout(500)
    verifier(await page.locator("#surfaceDuTableau .operationPoseePlan").count() == 3, "trois opérations")
    operations = await page.evaluate("OpsTab.liste().map(o => o.premier + o.operation + o.second)")
    verifier(len(set(operations)) == 3, f"opérations différentes : {operations}")
    await page.click('#surfaceDuTableau .operationPoseePlan[data-operation-numero="1"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("OpsTab.indiceChoisi()") == 1
        and await page.locator('#surfaceDuTableau .operationPoseePlan.elementChoisi[data-operation-numero="1"]').count()
        == 1,
        "sélection de la 2e opération",
    )
    await page.click("#acPoS")
    await page.wait_for_timeout(300)
    await page.click("#acPoS")
    await page.wait_for_timeout(300)
    resultat = await page.evaluate("OpsTab.etats.map(e => e.k)")
    verifier(resultat[:3] == [0, 2, 0], f"étapes sur l'opération choisie seulement : {resultat}")
    await page.click("#operationPoseeHasard")
    await page.wait_for_timeout(300)
    nb2 = await page.evaluate("OpsTab.liste().map(o => o.premier + o.operation + o.second)")
    verifier(
        nb2[0] == operations[0] and nb2[2] == operations[2],
        f"« Au hasard » ne change que l'opération choisie : {operations} → {nb2}",
    )
    await page.click('[data-nbo="4"]')
    await page.wait_for_timeout(400)
    verifier(await page.locator("#surfaceDuTableau .operationPoseePlan").count() == 4, "quatre opérations")
    await page.screenshot(path="operations4.png")
    await page.click('[data-nbo="1"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.locator("#surfaceDuTableau .operationPoseePlan").count() == 1
        and await page.locator("#surfaceDuTableau .operationPoseeNumero").count() == 0,
        "retour à une opération",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie les documents joints, les pages enregistrées des tableaux et les opérations multiples."""
    ici = pathlib.Path(__file__).resolve().parent
    docx = base64.b64encode((ici / "fichiers" / "a.docx").read_bytes()).decode()
    pdf = base64.b64encode(pdf_minimal()).decode()
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T09:20")
        await controler_joindre_des_documents(docx, pdf, page)
        await controler_documents_en_fenetres(page)
        await controler_reduire_une_fenetre(page)
        await controler_pages_dans_les_seances(page)
        await controler_operations_multiples(navigateur, page, errs)


asyncio.run(main())
