"""Documents cités par le cahier journal : la ligne « Documents : S12, Lect - Rév B D G » du matériel d'une activité
(cahier journal Word préparé) retrouve les fichiers du dossier « documents » par leur nom exact (PDF, Word, image, dans
un sous-dossier) ; ils deviennent cliquables dans le widget « Journée » de l'Accueil (bouton des pièces jointes au bout
de la ligne) et dans « En ce moment » ; un document déjà joint à l'activité n'est pas montré deux fois ; un nom absent
du dossier ne donne rien. Un document nommé d'un seul mot courant (« Problèmes ») ne se relie que s'il est cité comme un
document."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, verifier
from pdf_fixtures import pdf_pages

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'francais',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'}]"""

# les fichiers posés dans le dossier de test : chemin sous documents/
FICHIERS = [
    "Maths - P2/S12.pdf",
    "Maths - P2/S12 bis.pdf",
    "Lecture/Lect - Rév B D G.pdf",
    "QLM/Guide QLM.docx",
    "Maths - P2/Problèmes.pdf",
]

ECRIRE = """async ([chemin, contenu]) => { const morceaux = ('documents/' + chemin).split('/'), nom = morceaux.pop();
  let dossier = await navigator.storage.getDirectory(); for (const m of morceaux) dossier = await dossier.getDirectoryHandle(m, {create: true});
  const w = await (await dossier.getFileHandle(nom, {create: true})).createWritable();
  await w.write(Uint8Array.from(atob(contenu), c => c.charCodeAt(0))); await w.close(); }"""

PIECES = "[...document.querySelectorAll('#rows .celluleDeLaJournee')].map(ligne => [ligne.textContent.includes('Lecture') ? 'Lecture' : ligne.textContent.includes('Maths') ? 'Maths' : '', +(ligne.querySelector('.boutonPiecesJointes b')?.textContent || 0)]).filter(x => x[0])"


async def preparer_la_classe(page):
    """Dossier de test vide, emploi du temps simple, fichiers posés dans documents/, puis le jour préparé avec ses lignes « Documents : … »."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); })()"
    )
    pdf = base64.b64encode(pdf_pages(1)).decode()
    for chemin in FICHIERS:
        await page.evaluate(ECRIRE, [chemin, pdf])
    await page.evaluate("(async () => Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_timeout(600)
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}})"
    )
    await page.evaluate("Docs.indexer()")
    await page.evaluate("""(() => { const d = maintenant(), l = structuredClone(planComplet(d));
      l[1].contenu = 'Révisions b, d, g'; l[1].materiel = 'Ardoises\\nDocuments : Lect - Rév B D G, Guide QLM (capture à ajouter)\\n🧰 Outils Glacis : Tirage au sort';
      l[3].contenu = 'S12 : comparer des nombres, puis résoudre des problèmes'; l[3].materiel = 'Fichier p. 50\\nDocuments : S12.pdf, Fiche introuvable';
      Apres.enregistrerPlan(d, l, true); afficherVue('journee'); })()""")
    await page.wait_for_timeout(500)


async def controler_les_documents_cites(page):
    """Noms exacts retrouvés ; boutons des pièces jointes dans la journée et dans « En ce moment » ; ouverture en fenêtre."""
    lies = await page.evaluate("planComplet(maintenant()).map(c => documentsLies(c).map(d => d.chemin))")
    verifier(
        lies[1] == ["Lecture/Lect - Rév B D G.pdf", "QLM/Guide QLM.docx"],
        f"Lecture : les deux documents cités, Word compris : {lies[1]}",
    )
    verifier(
        lies[3] == ["Maths - P2/S12.pdf"], f"Maths : S12 seul (pas « S12 bis », rien pour l'introuvable) : {lies[3]}"
    )
    verifier(
        await page.evaluate(PIECES) == [["Lecture", 2], ["Maths", 1]],
        f"boutons des pièces jointes de la journée : {await page.evaluate(PIECES)}",
    )
    cite = await page.evaluate(
        "documentsLies({materiel: 'Cahier, « Problèmes »', contenu: 'Résoudre des problèmes'}).map(d => d.chemin)"
    )
    verifier(cite == ["Maths - P2/Problèmes.pdf"], f"« Problèmes » cité entre guillemets : {cite}")
    # « En ce moment » (9 h 20 : Lecture) : un bouton par document cité
    boutons = await page.evaluate(
        "[...document.querySelectorAll('#ressourcesMaintenant .boutonDocumentCreneau')].map(b => b.textContent.trim())"
    )
    verifier(boutons == ["Lect - Rév B D G", "Guide QLM"], f"« En ce moment » : {boutons}")
    # le bouton au bout de la ligne Maths : la liste, puis le document ouvert en fenêtre
    await page.locator("#rows .celluleDeLaJournee", has_text="Maths").locator(".boutonPiecesJointes").click()
    await page.wait_for_timeout(300)
    choix = await page.evaluate(
        "[...document.querySelectorAll('#listePiecesJointes .ligneDeMenu b')].map(b => b.textContent)"
    )
    verifier(choix == ["S12"], f"liste des pièces jointes de Maths : {choix}")
    await page.click("#listePiecesJointes .ligneDeMenu")
    await page.wait_for_timeout(1500)
    ouvert = await page.evaluate(
        "[...document.querySelectorAll('.fenetreDocumentCorps')].some(c => c.closest('.panel, [id]')?.textContent.includes('S12'))"
    )
    verifier(ouvert, "S12 ouvert dans une fenêtre de document")
    introuvable = await page.evaluate(
        "[...document.querySelectorAll('.documentMessage')].some(m => m.textContent.includes('introuvable'))"
    )
    verifier(not introuvable, "le document cité est lu dans le dossier de la classe")


async def controler_sans_doublon(page):
    """Un document cité ET déjà joint à l'activité n'apparaît qu'une fois."""
    await page.evaluate("""(() => { const d = maintenant(), l = structuredClone(planComplet(d));
      l[3].ressources = [{type:'doc', nom:'S12.pdf', chemin:'documents/Maths - P2/S12.pdf'}];
      Apres.enregistrerPlan(d, l, true); afficherVue('journee'); })()""")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate(PIECES) == [["Lecture", 2], ["Maths", 1]], f"pas de doublon : {await page.evaluate(PIECES)}"
    )


async def main():
    """Lance le navigateur et vérifie les documents cités par le cahier journal."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        page = await (await navigateur.new_context(viewport={"width": 1600, "height": 1000})).new_page()
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T09:20")
        await preparer_la_classe(page)
        await controler_les_documents_cites(page)
        await controler_sans_doublon(page)
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
