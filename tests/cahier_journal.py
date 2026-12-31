"""Cahier journal au format Word : la semaine du 2 novembre 2026 est écrite dans le dossier, relue sans que rien ne change, puis
rendue par LibreOffice, changée à la main (tests/fichiers/cahier-journal-libreoffice.docx : une colonne ajoutée, des cases
fusionnées, une heure effacée, une ligne retirée, une autre ajoutée), après un changement dans Glacis : tout y est, un seul
bandeau dit ce qui a été gardé. Quatre cahiers écrits dans Word, sans Glacis, donnent leurs activités. Un seul bouton d'export
dans Préparer."""

import asyncio, base64, json
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, FICHIERS

EDT = json.load(open(FICHIERS / "edt-exemple.json"))
CAHIER = "Cahier journal - semaine du 2 novembre 2026.docx"
# ouvre un fichier (base 64) comme le ferait un import, et rend chaque jour en une ligne par activité
LIRE = """async ([octets, nom]) => { const contenu = Uint8Array.from(atob(octets), lettre => lettre.charCodeAt(0)),
  { jours, remarques } = reprendreLeCahier(await ouvrirLeCahier(new Blob([contenu]), nom), { toutSuivre: true });
  return [remarques, Object.fromEntries(Object.entries(jours).map(([jour, { plan }]) => [jour, plan.map(
    ({ debut, fin, titre, contenu = '', materiel = '', diff = '' }) => [debut + '-' + fin, titre, contenu, materiel, diff].join(' | '))]))]; }"""
# dépose un fichier (base 64) dans le dossier « cahier-journal », comme un autre logiciel, puis le laisse relire
DEPOSER = """async ([octets, nom]) => { document.querySelectorAll('.toast').forEach(bandeau => bandeau.remove());
  const dossier = await Store.sousDossier(['cahier-journal'], true), ecriture = await (await dossier.getFileHandle(nom, { create: true })).createWritable();
  await ecriture.write(Uint8Array.from(atob(octets), lettre => lettre.charCodeAt(0))); await ecriture.close(); await CahierJournal.scanner(); }"""
BANDEAUX = "[...document.querySelectorAll('.toast')].map(bandeau => bandeau.textContent)"


def en_base64(nom):
    """Un fichier d'exemple, prêt à passer à la page."""
    return base64.b64encode((FICHIERS / nom).read_bytes()).decode()


async def preparer_la_classe(page):
    """Un dossier vide et l'emploi du temps d'exemple."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("(async () => Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_timeout(600)
    await page.evaluate(
        """jours => { Store.set('edt', { ...Store.get('edt'), source: 'app', variantes: [], jours }); Store.set('cj', { jours: {} });
      assurerIdsCreneaux(); }""",
        EDT["jours"],
    )


async def remplir(page, jour, titre, champs):
    """Remplit une activité de la semaine dans Préparer."""
    await page.evaluate(
        """([jour, titre, champs]) => { const date = new Date(2026, 10, jour), plan = structuredClone(planComplet(date));
      Object.assign(plan.find(activite => activite.titre === titre), champs); CahierJournal.enregistrerPlan(date, plan, true); }""",
        [jour, titre, champs],
    )


async def activites(page, jour):
    """Les activités d'un jour de novembre 2026, par titre (la première de ce titre)."""
    plan = await page.evaluate("jour => planComplet(new Date(2026, 10, jour))", jour)
    return {activite["titre"]: activite for activite in reversed(plan)}


async def relire_sans_changement(page):
    """Le cahier que Glacis vient d'écrire, recopié : rien ne bouge, même un texte changé depuis dans Glacis."""
    await page.evaluate("CahierJournalWord.ecrire(new Date(2026, 10, 2))")
    octets = await page.evaluate(
        """async nom => { const fichier = await (await (await Store.sousDossier(['cahier-journal'])).getFileHandle(nom)).getFile();
      return btoa(Array.from(new Uint8Array(await fichier.arrayBuffer()), octet => String.fromCharCode(octet)).join('')); }""",
        CAHIER,
    )
    await remplir(page, 2, "Calcul mental", {"contenu": "Les doubles"})
    await remplir(page, 2, "Lecture", {"diff": "Groupe de besoin"})
    avant = await page.evaluate("Store.get('cj').jours")
    await page.wait_for_timeout(20)
    await page.evaluate(DEPOSER, [octets, CAHIER])
    verifier(await page.evaluate("Store.get('cj').jours") == avant, "cahier recopié : les journées n'ont pas bougé")
    verifier(await page.evaluate(BANDEAUX) == [], "cahier recopié : rien n'est dit")


async def relire_depuis_libreoffice(page):
    """Le même cahier, changé et enregistré par LibreOffice, relu tout seul."""
    await page.evaluate(DEPOSER, [en_base64("cahier-journal-libreoffice.docx"), CAHIER])
    lundi, mardi, jeudi, vendredi = [await activites(page, jour) for jour in (2, 3, 5, 6)]
    lecture = {champ: lundi["Lecture"].get(champ) for champ in ("contenu", "materiel", "diff")}
    attendu = {
        "contenu": "Son [on] : panneau, piano\nDictée de syllabes",
        "materiel": "Panneau ON",
        "diff": "Groupe de besoin",
    }
    verifier(lecture == attendu, f"une colonne ajoutée ne décale rien : {lecture}")
    verifier(lundi["Calcul mental"].get("contenu") == "Les doubles", "le texte écrit dans Glacis est resté")
    calcul = [mardi["Calcul mental"].get(champ) for champ in ("debut", "fin", "contenu")]
    verifier(calcul == ["08:45", "09:00", "Flash Maths"], f"une heure effacée est celle de Glacis : {calcul}")
    lecture = [mardi["Lecture"].get(champ) for champ in ("contenu", "materiel", "diff")]
    verifier(lecture == ["Page 12, avec les ardoises", None, "Groupe de besoin"], f"cases fusionnées : {lecture}")
    verifier("Dictée" not in jeudi and jeudi["Chorale"]["debut"] == "16:30", f"lignes du jeudi : {list(jeudi)}")
    verifier(vendredi["Vocabulaire"]["debut"] == "11:15", f"heures fusionnées : {vendredi['Vocabulaire']}")
    bandeaux = await page.evaluate(BANDEAUX)
    verifier(
        len(bandeaux) == 1 and "« Compétences »" in bandeaux[0] and "« Calcul mental »" in bandeaux[0],
        f"un seul bandeau dit la colonne ignorée et l'heure gardée : {bandeaux}",
    )


async def lire_les_cahiers_de_word(page):
    """Quatre cahiers écrits dans Word, chacun à sa façon : colonnes de Glacis, tableau sans titres, titre du jour dans le
    tableau avec d'autres noms de colonnes, tableau sans horaires (il complète l'emploi du temps)."""
    debut = [
        "08:30-08:45 | Accueil et rituels | date |  | ",
        "08:45-09:00 | Calcul mental | Flash maths 7 | ardoises | ",
    ]
    attendus = {
        "a.docx": {"2026-11-02": debut, "2026-11-03": debut},
        "Cahier journal semaine du 2 novembre 2026.docx": {"2026-11-02": debut, "2026-11-05": debut},
        "c.docx": {
            "2026-11-02": [
                "08:45-09:00 | Calcul mental | Flash 8 | ardoises | ",
                "09:00-09:40 | Lecture | son [an] | piano | Groupe de besoin",
            ],
            "2026-11-03": ["08:30-08:45 | Accueil et rituels | date |  | "],
        },
        "d.docx": {
            "2026-11-06": ["08:45-09:00 | Calcul mental | Flash 9 |  | ", "09:00-09:40 | Lecture | son [in] |  | "]
        },
    }
    # deux d'entre eux vident une case remplie dans Glacis : c'est dit, et rien d'autre
    videe = [{"sorte": "remplacee", "jour": "2026-11-02", "quoi": "« Lecture » (différenciation)"}]
    for nom, attendu in attendus.items():
        a_dire = videe if attendu.get("2026-11-02") == debut else []
        remarques, jours = await page.evaluate(LIRE, [en_base64(nom), nom])
        debuts = {jour: lignes[:2] for jour, lignes in jours.items()}
        verifier(debuts == attendu and remarques == a_dire, f"{nom} : {debuts} {remarques}")
        nombres = [len(lignes) for lignes in jours.values()]
        verifier(nombres == {"c.docx": [2, 1], "d.docx": [16]}.get(nom, [3, 3]), f"{nom} : activités lues {nombres}")


async def exporter_depuis_preparer(page):
    """Un seul bouton d'export dans Préparer, qui donne le cahier de la semaine."""
    await page.evaluate("Store.dir = null; Preparer.ouvrir('jour', new Date(2026, 10, 2))")
    await page.wait_for_timeout(400)
    verifier(await page.evaluate("!!$('#preparerWord') && !$('#apresClasseCahierWord')"), "un seul bouton d'export")
    async with page.expect_download() as attente:
        await page.click("#preparerWord")
    verifier((await attente.value).suggested_filename == CAHIER, "le nom du cahier exporté")


async def main():
    """Écrit, relit, compare, puis essaie des cahiers venus d'ailleurs."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (
            await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
        ).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-10-29T17:20")
        await preparer_la_classe(page)
        await remplir(page, 2, "Lecture", {"diff": "Groupe de besoin"})
        await lire_les_cahiers_de_word(page)
        await page.evaluate("CahierJournal.effacerJour(new Date(2026, 10, 2))")
        await relire_sans_changement(page)
        await relire_depuis_libreoffice(page)
        await exporter_depuis_preparer(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
