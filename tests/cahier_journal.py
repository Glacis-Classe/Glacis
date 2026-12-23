"""Cahier journal au format Word : exporte la semaine du 2 novembre 2026 (CahierJournalWord.document), la relit avec
lireCahierJournal et affiche le nombre de créneaux relus à côté de celui du planning ; relit aussi quatre cahiers journaux
d'exemple (tests/fichiers) ; affiche s'il n'y a qu'un seul bouton d'export Word dans Préparer et le nom du fichier téléchargé.
Échec s'il y a une erreur de la page (« erreurs: aucune » en dernière ligne)."""

import asyncio, json, base64
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS

ADRESSE = url()
EDT = json.load(open(FICHIERS / "edt-exemple.json"))


async def main():
    """Prépare le cahier journal de la semaine du 2 novembre, l'exporte en Word, le relit et le compare à des fichiers de référence."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (
            await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
        ).new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto(ADRESSE + "?t=2026-10-29T17:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate(
            "e => { const x = structuredClone(Store.get('edt')); x.jours = e.jours; Store.set('edt', x); }", EDT
        )
        # contenu préparé pour lundi 2
        await page.evaluate(
            """() => { const d = new Date(2026,10,2), pl = structuredClone(creneaux(d)); pl[2].contenu = "Son [on] : panneau, piano\\nDictée de syllabes"; pl[2].materiel = "Panneau ON"; pl[2].diff="Groupe de besoin"; CahierJournal.enregistrerJours({[texteDeLaDate(d)]:pl}, "Préparé dans Glacis"); }"""
        )
        b64 = await page.evaluate(
            "async () => { const bl = CahierJournalWord.document(new Date(2026,10,2)); const u = new Uint8Array(await bl.arrayBuffer()); let s=''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }"
        )
        open("export.docx", "wb").write(base64.b64decode(b64))
        resultat = await page.evaluate(
            "async b => { const s = atob(b), u = new Uint8Array(s.length); for (let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return await lireCahierJournal(u.buffer, 'Cahier journal - semaine du 2 novembre 2026.docx'); }",
            b64,
        )
        print("relu:", {k: len(valeur) for k, valeur in resultat.items()})
        print(" lundi[2]:", resultat["2026-11-02"][2])
        print(" lundi[0]:", resultat["2026-11-02"][0])
        ref = await page.evaluate("() => [0,1,3,4].map(k => creneaux(ajouterJours(new Date(2026,10,2),k)).length)")
        print(" attendu:", ref)
        for nom_fichier in ["a.docx", "Cahier journal semaine du 2 novembre 2026.docx", "c.docx", "d.docx"]:
            b64 = base64.b64encode(open(FICHIERS / nom_fichier, "rb").read()).decode()
            resultat = await page.evaluate(
                "async ([b,n]) => { const s = atob(b), u = new Uint8Array(s.length); for (let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); const j = await lireCahierJournal(u.buffer, n); return Object.fromEntries(Object.entries(j).map(([k,v]) => [k, v.map(x => `${x.debut}-${x.fin} ${x.titre} | ${x.contenu||''} | ${x.materiel||''} | ${x.diff||''}`)])); }",
                [b64, nom_fichier],
            )
            print("\n==", nom_fichier)
            print(json.dumps(resultat, ensure_ascii=False, indent=1))
        # bouton Préparer
        await page.evaluate(
            "document.querySelectorAll('.toast').forEach(t=>t.remove()); Preparer.ouvrir('jour', new Date(2026,10,2))"
        )
        await page.wait_for_timeout(400)
        print("export unique:", await page.evaluate("!!$('#preparerWord') && !$('#apresClasseCahierWord')"))
        async with page.expect_download() as attente_telechargement:
            await page.click("#preparerWord")
        telechargement = await attente_telechargement.value
        print("téléchargé:", telechargement.suggested_filename)
        await page.screenshot(path="prep.png")
        print("erreurs:", errs or "aucune")
        await navigateur.close()


asyncio.run(main())
