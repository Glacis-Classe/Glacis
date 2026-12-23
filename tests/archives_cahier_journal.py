"""Archives du cahier journal : un fichier Word par journée de la semaine précédente, automatique, sans écraser ; bouton « Archiver en Word » ; Word valide avec le bilan."""

import asyncio, base64, io, zipfile
from xml.dom import minidom
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'francais',icone:'livre'},
  {debut:'10:00',fin:'10:15',titre:'Récréation',type:'pause',icone:'balle'},{debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'}]"""
LISTE = """(async () => { const d = await Store.sousDossier(['cahier-journal','archives','2026-2027'], false).catch(() => null); if (!d) return []; const l = []; for await (const [n] of d.entries()) l.push(n); return l.sort(); })()"""


async def archiver_la_semaine_precedente(page):
    """L'archivage automatique crée un Word par journée de la semaine précédente, sans rien écraser."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); })()"
    )
    await page.evaluate("ArchivesCJ._encours = true")  # l'archivage automatique est lancé à la main plus bas
    await page.evaluate("(async () => Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_timeout(600)
    await page.evaluate("ArchivesCJ._encours = false")
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']})"
    )
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}})"
    )
    # lundi 2 novembre : une journée préparée et son bilan
    await page.evaluate(
        """(() => { const d = new Date(2026, 10, 2), l = structuredClone(planComplet(d)); l[1].contenu = 'Son [ou] : lecture de syllabes'; l[1].materiel = 'Fichier p. 12'; Apres.enregistrerPlan(d, l, true);
      Store.set('jour:2026-11-02', {date:'2026-11-02', absents:['Bruno'], deroule:{i:4, journal:[{i:0, titre:'Rituels', statut:'fait'}, {i:1, titre:'Lecture', statut:'partiel', note:'Reprendre les syllabes inversées'}, {i:3, titre:'Maths', statut:'nonfait'}]}}); })()"""
    )
    await page.wait_for_timeout(300)
    n = await page.evaluate("ArchivesCJ.auto()")
    fichiers = await page.evaluate(LISTE)
    verifier(
        n == 4
        and fichiers
        == [
            "2026-11-02 - Lundi 2 novembre 2026.docx",
            "2026-11-03 - Mardi 3 novembre 2026.docx",
            "2026-11-05 - Jeudi 5 novembre 2026.docx",
            "2026-11-06 - Vendredi 6 novembre 2026.docx",
        ],
        f"un Word par jour de la semaine précédente : {n} {fichiers}",
    )
    verifier(await page.evaluate("Object.keys(Store.get('cj').archives || {}).length") == 4, "archives notées")
    # le fichier : un vrai .docx, avec le cahier journal et le bilan
    b64 = await page.evaluate(
        """(async () => { const d = await Store.sousDossier(['cahier-journal','archives','2026-2027'], false), f = await (await d.getFileHandle('2026-11-02 - Lundi 2 novembre 2026.docx')).getFile(), u = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); })()"""
    )
    archive_zip = zipfile.ZipFile(io.BytesIO(base64.b64decode(b64)))
    verifier(archive_zip.testzip() is None and "word/document.xml" in archive_zip.namelist(), "archive zip valide")
    xml = archive_zip.read("word/document.xml").decode("utf-8")
    minidom.parseString(xml)
    return xml


async def controler_le_word_archive(page, xml):
    """Le fichier archivé est un vrai Word : cahier journal, bilan, aucun prénom d'élève ; relancé, rien n'est écrasé."""
    for texte in [
        "Lundi 2 novembre 2026",
        "Son [ou] : lecture de syllabes",
        "Fichier p. 12",
        "Bilan de la journée",
        "1 activité faite sur 3 · 1 en partie · 1 pas faite",
        "½ Faite en partie",
        "Reprendre les syllabes inversées",
        "1 absent",
    ]:
        verifier(texte in xml, f"contenu du Word : « {texte} »")
    verifier("Bruno" not in xml, "aucun prénom d'élève dans l'archive (seulement le nombre d'absents)")
    # relancé : rien de plus, rien d'écrasé
    await page.evaluate(
        "(async () => { const d = await Store.sousDossier(['cahier-journal','archives','2026-2027'], false), w = await (await d.getFileHandle('2026-11-03 - Mardi 3 novembre 2026.docx')).createWritable(); await w.write('modifié à la main'); await w.close(); })()"
    )
    await page.evaluate(
        "(() => { const c = structuredClone(Store.get('cj')); delete c.archives['2026-11-03']; Store.set('cj', c); })()"
    )
    n = await page.evaluate("ArchivesCJ.auto()")
    texte = await page.evaluate(
        "(async () => { const d = await Store.sousDossier(['cahier-journal','archives','2026-2027'], false); return (await (await d.getFileHandle('2026-11-03 - Mardi 3 novembre 2026.docx')).getFile()).text(); })()"
    )
    verifier(n == 0 and texte == "modifié à la main", f"un fichier déjà là n'est pas remplacé automatiquement : {n}")
    # les archives ne sont pas relues comme des cahiers journaux à importer
    await page.evaluate("CahierJournal.scanner()")
    await page.wait_for_timeout(300)
    verifier(
        not any(
            "archives" in k or k.startswith("2026-11")
            for k in (await page.evaluate("Object.keys(Store.get('cj').imports || {})"))
        ),
        "archives ignorées par l'import",
    )
    # bouton de la semaine : refaire, avec confirmation
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 2))")
    await page.wait_for_timeout(500)
    verifier(await page.locator("#preparerArchives").count() == 1, "bouton « Archiver en Word » sur une semaine passée")
    await page.click("#preparerArchives")
    await page.wait_for_timeout(300)
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(1200)
    texte = await page.evaluate(
        "(async () => { const d = await Store.sousDossier(['cahier-journal','archives','2026-2027'], false); return (await (await d.getFileHandle('2026-11-03 - Mardi 3 novembre 2026.docx')).getFile()).size; })()"
    )
    verifier(texte > 2000, f"le bouton refait l'archive : {texte} octets")
    await page.evaluate("Preparer.ouvrir('semaine', new Date(2026, 10, 16))")
    await page.wait_for_timeout(400)
    verifier(await page.locator("#preparerArchives").count() == 0, "pas de bouton sur une semaine à venir")


async def controler_bouton_archiver_en_word(navigateur, errs, page):
    """Le bouton « Archiver en Word » d'une semaine passée, avec confirmation, et le rattrapage des semaines oubliées."""
    # semaines oubliées : rattrapées seulement si l'archivage existait déjà
    pg2 = page  # même navigateur, même dossier, deux semaines plus tard
    await pg2.goto(url() + "?t=2026-11-24T08:00")
    await pg2.click("#btnStart")
    await pg2.wait_for_timeout(700)
    await pg2.evaluate("ArchivesCJ._encours = true")
    await pg2.evaluate("(async () => Dossier.brancher(await navigator.storage.getDirectory()))()")
    await pg2.wait_for_timeout(600)
    await pg2.evaluate("ArchivesCJ._encours = false")
    n = await pg2.evaluate("ArchivesCJ.auto()")
    fichiers = await pg2.evaluate(LISTE)
    verifier(
        n == 8
        and "2026-11-09 - Lundi 9 novembre 2026.docx" in fichiers
        and "2026-11-20 - Vendredi 20 novembre 2026.docx" in fichiers,
        f"deux semaines rattrapées : {n} {len(fichiers)}",
    )
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et vérifie l'archivage du cahier journal en Word, automatique et par bouton."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(url() + "?t=2026-11-10T08:00")
        xml = await archiver_la_semaine_precedente(page)
        await controler_le_word_archive(page, xml)
        await controler_bouton_archiver_en_word(navigateur, errs, page)


asyncio.run(main())
