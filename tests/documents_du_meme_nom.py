"""Deux documents différents du même nom restent lisibles tous les deux : joints à une activité (Préparer › Le jour), importés
dans le panneau Documents, cahiers journaux Word importés dans Préparer et dans « Modifier la journée ». Le second prend le
nom « … (2) », et le bandeau le dit ; le même fichier n'est pas recopié. Dans un dossier lent, deux documents joints coup
sur coup restent tous les deux ; un document effacé, joint de nouveau, reprend son nom si c'est le même ; un cahier
illisible n'arrête pas la lecture des autres."""

import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, verifier
from pdf_fixtures import pdf_pages

TYPE = """[{debut:'08:30',fin:'09:00',titre:'Rituels',type:'rituel',icone:'etoile'},{debut:'09:00',fin:'10:00',titre:'Lecture',type:'francais',icone:'livre'},
  {debut:'10:15',fin:'11:00',titre:'Maths',type:'maths',icone:'nombres'}]"""
PDF, WORD = "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
CAHIER = "Cahier journal - semaine du 9 novembre 2026.docx"
# chaque fichier d'un sous-dossier, avec son contenu en base 64
CONTENU = """async chemin => { const dossier = await Store.sousDossier(chemin, true), fichiers = {};
  for await (const [nom, entree] of dossier.entries()) if (entree.kind === 'file') fichiers[nom] = btoa(Array.from(
    new Uint8Array(await (await entree.getFile()).arrayBuffer()), octet => String.fromCharCode(octet)).join(''));
  return fichiers; }"""
# un cahier journal Word où la séance de lecture du lundi 9 novembre est celle-ci
FAIRE_UN_CAHIER = """async seance => { const lundi = new Date(2026, 10, 9), avant = structuredClone(Store.get('cj')), plan = structuredClone(planComplet(lundi));
  plan[1].contenu = seance; CahierJournal.enregistrerPlan(lundi, plan, true);
  const octets = new Uint8Array(await CahierJournalWord.document(lundi).arrayBuffer()); Store.set('cj', avant);
  return btoa(Array.from(octets, octet => String.fromCharCode(octet)).join('')); }"""
VENDREDI = "planComplet(new Date(2026, 10, 13))"
SEANCE_DU_LUNDI = "planComplet(new Date(2026, 10, 9))[1].contenu"
BANDEAUX = "[...document.querySelectorAll('.toast')].map(bandeau => bandeau.textContent).join(' ')"


def fichier(nom, contenu, sorte=PDF):
    """Un fichier à donner au sélecteur du navigateur."""
    return {"name": nom, "mimeType": sorte, "buffer": contenu}


async def choisir(page, bouton, *fichiers):
    """Touche un bouton qui ouvre le sélecteur de fichiers, y choisit ces fichiers et attend qu'ils soient rangés."""
    await page.evaluate("document.querySelectorAll('.toast').forEach(bandeau => bandeau.remove())")
    async with page.expect_file_chooser() as choix:
        await page.locator(bouton).first.click()
    await (await choix.value).set_files(list(fichiers))
    await page.wait_for_timeout(700)


async def preparer_la_classe(page):
    """Un dossier de test vide et un emploi du temps de trois activités."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("(async () => Dossier.brancher(await navigator.storage.getDirectory()))()")
    await page.wait_for_timeout(600)
    await page.evaluate(
        f"Store.set('edt', {{...Store.get('edt'), source:'app', variantes:[], jours:Object.fromEntries(['lundi','mardi','jeudi','vendredi'].map(j => [j, {TYPE}]))}}); Store.set('cj', {{jours:{{}}}})"
    )


async def joindre_a_deux_activites(page):
    """Lundi et mardi, deux « scan.pdf » différents : chaque activité ouvre toujours le sien."""
    premier, second = pdf_pages(1), pdf_pages(2)
    joindre = "#apresClassePreparation [data-rang-ligne='1'] [data-ressource-joindre='doc']"
    joints = "[9, 10, 12].map(jour => (planComplet(new Date(2026, 10, jour))[1].ressources || []).map(({nom, chemin}) => [nom, chemin]))"
    for jour, contenu in ((9, premier), (10, second), (12, premier)):
        await page.evaluate(f"Preparer.ouvrir('jour', new Date(2026, 10, {jour}))")
        await page.wait_for_timeout(500)
        await choisir(page, joindre, fichier("scan.pdf", contenu))
        if jour == 10:
            bandeaux = await page.evaluate(BANDEAUX)
            verifier("« scan (2).pdf »" in bandeaux, f"joindre : le nouveau nom est dit : {bandeaux}")
    noms = await page.evaluate(joints)
    attendu = [[[nom, f"documents/journee/{nom}"]] for nom in ("scan.pdf", "scan (2).pdf", "scan.pdf")]
    verifier(noms == attendu, f"joindre : chaque activité désigne son document : {noms}")
    ranges = await page.evaluate(CONTENU, ["documents", "journee"])
    verifier(
        {nom: base64.b64decode(contenu) for nom, contenu in ranges.items()}
        == {"scan.pdf": premier, "scan (2).pdf": second},
        f"joindre : les deux documents sont là, le troisième n'est pas recopié : {list(ranges)}",
    )
    # sur un autre poste, « scan (3).pdf » n'est pas encore arrivé ; une activité le désigne : son nom n'est pas repris
    await page.evaluate("""() => { const jour = new Date(2026, 10, 13), plan = structuredClone(planComplet(jour));
      plan[1].ressources = [{type:'doc', nom:'scan (3).pdf', chemin:'documents/journee/scan (3).pdf'}]; CahierJournal.enregistrerPlan(jour, plan, true);
      Preparer.ouvrir('jour', jour); }""")
    await page.wait_for_timeout(500)
    await choisir(page, joindre, fichier("scan.pdf", pdf_pages(3)))
    noms = await page.evaluate("planComplet(new Date(2026, 10, 13))[1].ressources.map(({nom}) => nom)")
    verifier(noms == ["scan (3).pdf", "scan (4).pdf"], f"joindre : un document attendu garde son nom : {noms}")


async def importer_dans_documents(page):
    """Le panneau Documents : le second « fiche.pdf » s'ajoute, un fichier déjà là n'est pas recopié."""
    await page.keyboard.press("d")
    await page.wait_for_timeout(600)
    premier, second = pdf_pages(1), pdf_pages(2)
    await choisir(page, "#documentsImporter", fichier("fiche.pdf", premier))
    await choisir(page, "#documentsImporter", fichier("fiche.pdf", second), fichier("autre.pdf", premier))
    bandeaux = await page.evaluate(BANDEAUX)
    verifier("« fiche (2).pdf »" in bandeaux, f"Documents : le nouveau nom est dit : {bandeaux}")
    await choisir(page, "#documentsImporter", fichier("fiche.pdf", second))
    ranges = await page.evaluate(CONTENU, ["documents"])
    verifier(
        {nom: base64.b64decode(contenu) for nom, contenu in ranges.items()}
        == {"fiche.pdf": premier, "fiche (2).pdf": second, "autre.pdf": premier},
        f"Documents : rien n'est remplacé ni recopié : {sorted(ranges)}",
    )
    await page.evaluate("Panneaux.fermer('documents')")


async def importer_des_cahiers(page):
    """Deux cahiers journaux Word du même nom, importés par les deux boutons ; puis tout le dossier relu, comme sur un autre
    poste : c'est le dernier cahier qui reste."""
    cahiers = [base64.b64decode(await page.evaluate(FAIRE_UN_CAHIER, seance)) for seance in ("Le son ou", "Le son on")]
    await page.evaluate("Preparer.ouvrir('jour', new Date(2026, 10, 9))")
    await page.wait_for_timeout(500)
    await choisir(page, "#journeeImportBouton", fichier(CAHIER, cahiers[0], WORD))
    await page.evaluate("EditeurPlan.ouvrir(new Date(2026, 10, 9))")
    await page.wait_for_timeout(400)
    await choisir(page, "#boutonImporterCahierJournal", fichier(CAHIER, cahiers[1], WORD))
    second = CAHIER.replace(".docx", " (2).docx")
    ranges = await page.evaluate(CONTENU, ["cahier-journal"])
    lus = {nom: base64.b64decode(contenu) for nom, contenu in ranges.items() if nom.endswith(".docx")}
    verifier(lus == {CAHIER: cahiers[0], second: cahiers[1]}, f"cahiers journaux : les deux restent : {list(lus)}")
    bandeaux = await page.evaluate(BANDEAUX)
    verifier(second in bandeaux, f"cahiers journaux : le nouveau nom est dit : {bandeaux}")
    notes = await page.evaluate("Object.keys(Store.get('cj').imports)")
    verifier(sorted(notes) == sorted([CAHIER, second]), f"cahiers journaux : les deux sont notés comme lus : {notes}")
    verifier(await page.evaluate(SEANCE_DU_LUNDI) == "Le son on", "cahiers journaux : le dernier importé est suivi")
    await page.evaluate("Store.set('cj', {...Store.get('cj'), imports: {}}); CahierJournal.scanner()")
    await page.wait_for_timeout(800)
    verifier(
        await page.evaluate(SEANCE_DU_LUNDI) == "Le son on", "dossier relu en entier : le dernier cahier l'emporte"
    )


async def joindre_dans_un_dossier_lent(page):
    """Vendredi 13 : deux documents joints coup sur coup dans un dossier lent."""
    await page.evaluate("""() => { Panneaux.fermer('plan'); const jour = new Date(2026, 10, 13), plan = structuredClone(planComplet(jour));
      delete plan[1].ressources; CahierJournal.enregistrerPlan(jour, plan, true); Preparer.ouvrir('jour', jour); }""")
    await page.wait_for_timeout(700)
    await page.evaluate("""() => { const vite = Store.sousDossier; Store.sousDossier = async (...demande) => {
      await new Promise(suite => setTimeout(suite, 1200)); return vite.apply(Store, demande); };
      window.rendreLeDossierVite = () => { Store.sousDossier = vite; }; }""")
    for rang, nom, contenu in ((1, "page.pdf", pdf_pages(1)), (2, "calculs.pdf", pdf_pages(2))):
        async with page.expect_file_chooser() as choix:
            await page.locator(
                f"#apresClassePreparation [data-rang-ligne='{rang}'] [data-ressource-joindre='doc']"
            ).first.click()
        await (await choix.value).set_files([fichier(nom, contenu)])
    await page.wait_for_timeout(3500)
    await page.evaluate("rendreLeDossierVite()")
    joints = await page.evaluate(f"{VENDREDI}.map(({{ressources}}) => (ressources || []).map(({{nom}}) => nom))")
    verifier(joints == [[], ["page.pdf"], ["calculs.pdf"]], f"dossier lent : chaque activité a son document : {joints}")


async def remettre_un_document_efface(page):
    """Le « page.pdf » de vendredi est effacé du dossier ; l'activité l'attend encore : un autre du même nom prend « (2) », le
    même reprend sa place."""
    await page.evaluate("Store.sousDossier(['documents', 'journee']).then(dossier => dossier.removeEntry('page.pdf'))")
    joindre = "#apresClassePreparation [data-rang-ligne='1'] [data-ressource-joindre='doc']"
    desires = f"{VENDREDI}[1].ressources.map(({{chemin}}) => chemin.split('/').pop())"
    await choisir(page, joindre, fichier("Page.PDF", pdf_pages(3)))
    await page.click(".fenetreDialogue [data-autre]")
    await page.wait_for_timeout(700)
    joints = await page.evaluate(desires)
    verifier(
        joints == ["page.pdf", "Page (2).PDF"], f"document attendu, un autre du même nom : les deux liens : {joints}"
    )
    bandeaux = await page.evaluate(BANDEAUX)
    verifier("attend déjà « Page.PDF »" in bandeaux, f"document attendu : la raison est dite : {bandeaux}")
    await choisir(page, joindre, fichier("Page.PDF", pdf_pages(1)))
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(700)
    joints = await page.evaluate(desires)
    verifier(sorted(joints) == ["Page (2).PDF", "page.pdf"], f"le même document, remis : le lien est réparé : {joints}")
    ranges = await page.evaluate(CONTENU, ["documents", "journee"])
    verifier(
        base64.b64decode(ranges.get("page.pdf", "")) == pdf_pages(1), "le même document, remis : il reprend son nom"
    )


async def lire_malgre_un_cahier_illisible(page):
    """Un cahier tenu par un autre logiciel n'empêche pas de lire les autres, déposés dans le même dossier ; plus ancien, il ne
    les remplace pas quand il redevient lisible."""
    octets = await page.evaluate(FAIRE_UN_CAHIER, "Le son oi")
    await page.evaluate(
        """async octets => { const dossier = await Store.sousDossier(['cahier-journal'], true), lire = FileSystemFileHandle.prototype.getFile;
      const contenu = Uint8Array.from(atob(octets), lettre => lettre.charCodeAt(0));
      for (const nom of ['a tenu.docx', 'nouveau.docx', 'z tenu.docx']) { const ecriture = await (await dossier.getFileHandle(nom, {create: true})).createWritable();
        await ecriture.write(contenu); await ecriture.close(); }
      FileSystemFileHandle.prototype.getFile = function () { return this.name.includes('tenu') ? Promise.reject(new Error('tenu')) : lire.call(this); };
      await CahierJournal.scanner(); FileSystemFileHandle.prototype.getFile = lire; }""",
        octets,
    )
    verifier(await page.evaluate(SEANCE_DU_LUNDI) == "Le son oi", "cahier illisible : les autres cahiers sont lus")
    notes = await page.evaluate("Object.keys(Store.get('cj').imports).filter(nom => nom.includes('tenu'))")
    verifier(notes == [], f"cahier illisible : il sera relu plus tard : {notes}")
    ancien = await page.evaluate(FAIRE_UN_CAHIER, "Le son in")
    await page.evaluate(
        """async octets => { const dossier = await Store.sousDossier(['cahier-journal'], true), lire = FileSystemFileHandle.prototype.getFile;
      const contenu = Uint8Array.from(atob(octets), lettre => lettre.charCodeAt(0));
      FileSystemFileHandle.prototype.getFile = async function () { return this.name.includes('tenu')
        ? new File([contenu], this.name, {lastModified: Date.now() - 86400000}) : lire.call(this); };
      await CahierJournal.scanner(); FileSystemFileHandle.prototype.getFile = lire; }""",
        ancien,
    )
    seance = await page.evaluate(SEANCE_DU_LUNDI)
    verifier(seance == "Le son oi", f"cahier ancien redevenu lisible : le plus récent reste : {seance}")


async def main():
    """Joue les quatre endroits où un document entre dans le dossier de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-05T17:20")
        await preparer_la_classe(page)
        await joindre_a_deux_activites(page)
        await importer_dans_documents(page)
        await importer_des_cahiers(page)
        await lire_malgre_un_cahier_illisible(page)
        await joindre_dans_un_dossier_lent(page)
        await remettre_un_document_efface(page)
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
