"""Assistant : classe de démonstration (cadre isolé, données fictives, rien d'écrit dans la vraie classe) et étapes
interactives des tutoriels (« À vous », « Fais-le pour moi », « Essayer en démonstration »)."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES

# tout ce que la vraie page possède : données de la classe, clés du navigateur, fichiers du dossier relié
EMPREINTE = """(async () => {
  await Store.vider();
  const lire = async (d, p) => { let o = {}; for await (const [n, e] of d.entries()){ if (n === ".verrou.json") continue; if (e.kind === "file") o[p + n] = await (await e.getFile()).text(); else Object.assign(o, await lire(e, p + n + "/")); } return o; };
  const cles = {}; for (const k of Object.keys(localStorage).sort()) cles[k] = localStorage.getItem(k);
  const fichiers = await lire(Store.dir, "");
  // Durcissement du 21 novembre 2026 : la vraie classe signale d'elle-même sa présence toutes les minutes (heure « maj »
  // de reglages/poste-actif.json et de reglages/postes/<poste>.json). Sur une machine chargée, la démonstration dure
  // plus d'une minute et cette heure changeait entre les deux relevés : on compare ces fichiers sans leur heure.
  for (const k of Object.keys(fichiers)) if (/^reglages\/(poste-actif\.json|postes\/[^/]+\.json)$/.test(k)){ try { const v = JSON.parse(fichiers[k]); delete v.maj; fichiers[k] = JSON.stringify(v); } catch (e) {} }
  return JSON.stringify({donnees:Object.fromEntries(CLES().map(k => [k, Store.get(k)])), cles, fichiers});
})()"""
BULLE = """JSON.stringify({i:Tour.i, guide:Tour.guide, essai:document.querySelector('#tourBulle')?.dataset.essai || null,
  consigne:!!document.querySelector('#tourEssai'), fait:!!document.querySelector('#tourBulle .tourFait:not([hidden])'),
  perce:!!document.querySelector('#tourFond')?.style.clipPath, boutons:[...document.querySelectorAll('#tourBulle [data-bouton-visite]')].map(b => b.dataset.boutonVisite).join(' '),
  dedans:(r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1)(document.querySelector('#tourBulle').getBoundingClientRect())})"""


async def bulle(classe_fictive):
    return json.loads(await classe_fictive.evaluate(BULLE))


async def suivant(classe_fictive):
    await classe_fictive.locator('#tourBulle [data-bouton-visite="suivant"]').click()
    await classe_fictive.wait_for_timeout(700)


async def attendre_le_ruban(classe_fictive):
    """Le ruban est de nouveau disponible : la classe est au moment demandé et tout est redessiné."""
    await classe_fictive.wait_for_function("!document.querySelector('#demoRuban').inert")
    await classe_fictive.wait_for_timeout(1200)  # le tour d'horloge qui suit (nouveau jour)


async def cadre(page, moment=""):
    """Le cadre de démonstration, une fois sa classe fictive démarrée."""
    await page.wait_for_function("[...document.querySelectorAll('#demoCadre')].length === 1")
    for _ in range(80):
        cadre_demo = next((x for x in page.frames if "classe-demo" in x.url and moment in x.url), None)
        if cadre_demo:
            try:
                if await cadre_demo.evaluate(
                    "typeof demarre !== 'undefined' && demarre && !!document.querySelector('#demoRuban')"
                ):
                    return cadre_demo
            except Exception:
                pass
        await page.wait_for_timeout(150)
    raise AssertionError("classe de démonstration non démarrée")


async def ouvrir_la_classe_et_son_empreinte(navigateur, largeur, hauteur):
    """Ouvre la vraie classe et en garde l'empreinte pour la comparer à la fin."""
    ctx = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await ctx.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on(
        "console",
        lambda message: (
            erreurs.append("Console : " + message.text)
            if message.type == "error" and "Failed to load resource" not in message.text
            else None
        ),
    )
    await page.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await page.goto(url() + "?t=2026-11-12T09:20")
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.evaluate(
        """(async () => { const d = await navigator.storage.getDirectory(); for await (const n of d.keys()) await d.removeEntry(n, {recursive:true});
              await Dossier.brancher(d); Store.set('eleves', {liste:['Inès','Jules','Karim'], horsTirage:[]}); await demarrer(); })()"""
    )
    await page.wait_for_timeout(900)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(x => x.remove())")
    assert not await page.evaluate("DEMO") and await page.evaluate("PREFIXE_DES_CLES") == "glacis"
    # la vraie page finit d'abord son propre travail de fond (archives du cahier journal, cinq secondes après le branchement du dossier)
    await page.wait_for_function("Object.keys(Store.get('cj').archives || {}).length >= 4", timeout=20000)
    avant = None
    for _ in range(20):
        await page.wait_for_timeout(1200)
        e = await page.evaluate(EMPREINTE)
        if e == avant:
            break
        avant = e
    else:
        raise AssertionError("la vraie page ne se stabilise pas")
    return ctx, page, erreurs, avant, e


async def verifier_ouverture_de_la_demonstration(largeur, page, e):
    """Vérifie que le bouton de l'onglet Apprendre ouvre la classe de démonstration dans un cadre et que l'assistant se range."""
    # Le bouton de l'onglet Apprendre ouvre la classe de démonstration dans un cadre ; l'assistant se range.
    await page.evaluate("(Assistant.ouvrir(), Assistant.choisirOnglet('apprendre'), 0)")
    await page.locator("#assistantDemonstrationBouton").wait_for(state="visible")
    assert await page.locator("#panneau-assistant").evaluate(
        "e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().bottom <= innerHeight"
    )
    await page.locator("#assistantDemonstrationBouton").click()
    classe_fictive = await cadre(page)
    assert await page.locator("#panneau-assistant").count() == 0
    e = json.loads(
        await classe_fictive.evaluate(
            """JSON.stringify({DEMO, PREFIXE_DES_CLES, EDITION, dir:Store.dir instanceof DossierMemoire ? "DossierMemoire" : Store.dir.constructor.name, eleves:eleves().length, jour:texteDeLaDate(maintenant()), h:maintenant().getHours() * 60 + maintenant().getMinutes(),
              bureau:AppliBureau.actif, classe:nomClasse(), alerte:document.querySelectorAll('.toast.warn, .toast.err').length, debut:!document.querySelector('#start:not(.hidden)')})"""
        )
    )
    assert e == {
        "DEMO": True,
        "PREFIXE_DES_CLES": "gldemo",
        "EDITION": "classe",
        "dir": "DossierMemoire",
        "eleves": 24,
        "jour": "2026-11-09",
        "h": 640,
        "bureau": False,
        "classe": "CP, école des Quatre-Vents",
        "alerte": 0,
        "debut": True,
    }, e
    assert "rien n’est enregistré" in await classe_fictive.locator("#demoRuban").inner_text()
    assert await classe_fictive.locator("#demoRuban").evaluate(
        "e => (r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(e.getBoundingClientRect())"
    )
    assert (
        await classe_fictive.locator("#assistantDemonstrationBouton").count() == 0
    )  # pas de démonstration dans la démonstration
    assert not await classe_fictive.evaluate("Dossier.choisir()")  # jamais le vrai dossier dans la classe fictive
    cartes = await classe_fictive.evaluate(
        "(async () => Assistant.conseils(await Assistant.contexte(true)).map(x => x.regle))()"
    )
    assert cartes[:2] == ["appel", "metiers"], cartes
    await page.screenshot(path=str(SORTIES / f"assistant-demonstration-{largeur}.png"))
    return e, classe_fictive


async def verifier_appel_dans_la_demonstration(largeur, page, e, classe_fictive):
    """Vérifie l'appel : le clic réel dans la zone percée, puis « Fais-le pour moi »."""
    # Appel : le clic réel dans la zone percée, puis « Fais-le pour moi ».
    await classe_fictive.evaluate("AideAssistant.lancer('appel'), 0")
    await classe_fictive.wait_for_function("Tour.actif && Tour.i === 0 && !!document.querySelector('#tourBulle h3')")
    await classe_fictive.wait_for_timeout(700)
    e = await bulle(classe_fictive)
    assert e["guide"] == "appel" and not e["consigne"] and not e["perce"] and e["boutons"] == "quitter suivant", e
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'attente'")
    e = await bulle(classe_fictive)
    assert e["consigne"] and e["perce"] and not e["fait"] and "faire" in e["boutons"] and e["dedans"], e
    assert (
        "Le tutoriel ne" not in await classe_fictive.locator("#tourBulle").inner_text()
    )  # la phrase « ne marque personne » ne vaut plus ici
    await classe_fictive.locator("#appelNoms .tag:not(.absent)").first.click()  # le voile laisse passer ce clic
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'fait'")
    e = await bulle(classe_fictive)
    assert e["fait"] and "faire" not in e["boutons"], e
    assert await classe_fictive.evaluate("appelDe(jour()).matin.absents.length") == 2
    await page.screenshot(path=str(SORTIES / f"assistant-demonstration-essai-{largeur}.png"))
    assert await classe_fictive.evaluate(
        "(() => { const r = document.querySelector('#tourBulle [data-bouton-visite=quitter]').getBoundingClientRect(); return document.elementFromPoint(r.left + 5, r.top + 5).closest('#tourBulle') !== null; })()"
    )
    # hors de la zone, le voile arrête toujours les clics
    hors = await classe_fictive.evaluate(
        "(() => { const r = document.querySelector('#appelValider').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e?.id || e?.className; })()"
    )
    assert hors == "tourFond", hors
    await suivant(classe_fictive)
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'attente'")
    await classe_fictive.locator('#tourBulle [data-bouton-visite="faire"]').click()
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'fait'")
    assert await classe_fictive.evaluate("!!appelDe(jour()).matin.valide")
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("!Tour.actif")
    return e


async def verifier_minuteur_cantine_tirage(e, classe_fictive):
    """Vérifie que le minuteur, la cantine et le tirage réussissent chacun avec « Fais-le pour moi »."""
    # Minuteur, cantine, tirage : chaque geste réussit avec « Fais-le pour moi ».
    for guide, controle in [
        ("outil-minuteur", "!!Minuteur.fin"),
        ("cantine", "!!jour().cantine?.valide"),
        ("eleves-tirage", "(Store.get('tirage').passes || []).length === 1"),
    ]:
        await classe_fictive.evaluate(f"AideAssistant.lancer('{guide}'), 0")
        await classe_fictive.wait_for_function("Tour.actif && !!document.querySelector('#tourBulle h3')")
        await classe_fictive.wait_for_timeout(700)
        essais = 0
        for _ in range(8):
            if not await classe_fictive.evaluate("Tour.actif"):
                break
            e = await bulle(classe_fictive)
            assert e["dedans"], (guide, e)
            if e["essai"] == "attente":
                essais += 1
                await classe_fictive.locator('#tourBulle [data-bouton-visite="faire"]').click()
                await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'fait'")
            await suivant(classe_fictive)
        assert essais == 1 and await classe_fictive.evaluate(controle), (guide, essais)
        await classe_fictive.wait_for_function(
            "!Tirage.enCours"
        )  # fenêtre du tirage refermée en plein tirage : sans erreur
        await classe_fictive.evaluate("Minuteur.arreter(), 0")

    # Les actions de l'assistant : attribuer les métiers d'un clic, puis annuler depuis le journal.
    await classe_fictive.evaluate("AideAssistant.lancer('assistant-actions'), 0")
    await classe_fictive.wait_for_function("Tour.actif && !!document.querySelector('#tourBulle h3')")
    await classe_fictive.wait_for_timeout(700)
    await suivant(classe_fictive)
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'attente'")
    await classe_fictive.locator('#assistantConseils [data-regle-conseil^="metiers"] [data-as-action]').click()
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'fait'")
    assert await classe_fictive.evaluate("!!Metiers.data().semaines[Metiers.semaine()]")
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'attente'")
    await classe_fictive.locator('#tourBulle [data-bouton-visite="faire"]').click()
    await classe_fictive.wait_for_function("document.querySelector('#tourBulle')?.dataset.essai === 'fait'")
    assert not await classe_fictive.evaluate("!!Metiers.data().semaines[Metiers.semaine()]")
    await suivant(classe_fictive)
    await classe_fictive.wait_for_function("!Tour.actif")
    return e


async def verifier_geste_deja_fait(page, e, classe_fictive):
    """Vérifie qu'un geste déjà fait, sans sa zone, redevient une simple explication."""
    # un geste déjà fait : sans sa zone, l'étape redevient une simple explication
    await classe_fictive.evaluate("Metiers.attribuer(), AideAssistant.lancer('assistant-actions'), 0")
    await classe_fictive.wait_for_function("Tour.actif && !!document.querySelector('#tourBulle h3')")
    await classe_fictive.wait_for_timeout(700)
    await suivant(classe_fictive)
    await suivant(classe_fictive)
    await classe_fictive.wait_for_timeout(600)
    e = await bulle(classe_fictive)
    assert e["i"] == 2 and not e["essai"] and not e["perce"] and not e["consigne"], e
    await classe_fictive.evaluate("Tour.fin(), 0")
    assert (
        await classe_fictive.evaluate(
            "(async () => { await Store.vider(); return JSON.parse(await (await (await (await Store.dir.getDirectoryHandle('suivi')).getFileHandle('2026-11-09.json')).getFile()).text()).appel.matin.absents.length; })()"
        )
        == 2
    )  # écrit… en mémoire

    # Vendredi, 16 h 45, sans recharger la page : la classe est finie, le bilan a de quoi faire. Ce que le visiteur a fait
    # lundi reste : ses métiers valent pour toute la semaine.
    await classe_fictive.locator('#demoRuban [data-jour="2026-11-13"]').click()
    await attendre_le_ruban(classe_fictive)
    e = json.loads(
        await classe_fictive.evaluate(
            "(async () => { const c = await Assistant.contexte(true); return JSON.stringify({h:maintenant().getHours(), moment:c.sonde.moment, appel:c.sonde.etat.appel.matin, cartes:Assistant.conseils(c).map(x => x.regle)}); })()"
        )
    )
    assert (
        e["h"] == 16
        and e["moment"] == "apres"
        and e["appel"]["valide"]
        and e["cartes"][:2] == ["reprises", "bilan"]
        and "metiers" not in e["cartes"]
    ), e
    await classe_fictive.evaluate("(Assistant.ouvrir(), Assistant.choisirOnglet('conseils'), 0)")
    deja_faites = await classe_fictive.evaluate("Actions.prefs().journal.length")
    await classe_fictive.locator('#assistantConseils [data-regle-conseil="bilan"] [data-as-action]').click()
    await classe_fictive.wait_for_function(
        f"!Assistant._enCours && Actions.prefs().journal.length === {deja_faites + 1}"
    )
    assert await classe_fictive.evaluate("(async () => (await Assistant.contexte(true)).bilan)()") == 0
    return e, classe_fictive


async def verifier_les_jours_de_la_semaine(classe_fictive):
    """Vérifie les quatre jours du ruban : l'horloge et la journée changent sans recharger la page, le travail du
    visiteur reste quand il avance, et un jour repart à neuf quand le visiteur y revient."""
    etat = """JSON.stringify({jour:texteDeLaDate(maintenant()), heure:maintenant().getHours(),
      choisi:document.querySelector('#demoRuban [aria-pressed=true]')?.dataset.jour, titre:document.querySelector('#vueJournee').innerText,
      temoin:window.__temoinDeLaPage === true})"""
    await classe_fictive.evaluate("(window.__temoinDeLaPage = true, 0)")
    for date, heure, activite in [
        ("2026-11-10", 8, "dizaines et unités"),
        ("2026-11-12", 12, "comparer et ranger"),
        ("2026-11-13", 16, "droits de l'enfant"),
    ]:
        await classe_fictive.locator(f'#demoRuban [data-jour="{date}"]').click()
        await attendre_le_ruban(classe_fictive)
        releve = json.loads(await classe_fictive.evaluate(etat))
        assert releve["jour"] == releve["choisi"] == date and releve["heure"] == heure and releve["temoin"], releve
        assert activite in releve["titre"].replace("\n", " "), (date, releve["titre"][:300])
    absents_du_lundi = "(async () => { await Store.lireCle('jour:2026-11-09'); return Store.get('jour:2026-11-09').appel.matin.absents.length; })()"
    assert await classe_fictive.evaluate(absents_du_lundi) == 2  # l'appel fait par le visiteur
    await classe_fictive.locator('#demoRuban [data-jour="2026-11-09"]').click()
    await attendre_le_ruban(classe_fictive)
    assert await classe_fictive.evaluate("jour().appel?.matin.valide ?? null") is None  # l'appel est de nouveau à faire


async def verifier_quitter_la_demonstration(ctx, page, erreurs, avant, e, classe_fictive):
    """Vérifie que « Quitter » fait disparaître le cadre et que la vraie classe est inchangée, puis ouvre la démonstration seule dans un onglet."""
    # « Quitter » : le cadre disparaît, rien ne reste, la vraie classe n'a pas bougé d'un octet.
    await classe_fictive.locator("#demoQuitter").click()
    await page.wait_for_function("!document.querySelector('#demoFond')")
    assert await page.evaluate("document.activeElement.id") == "assistantPoignee"
    assert await page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('gldemo')).length") == 0
    apres = await page.evaluate(EMPREINTE)
    if apres != avant:
        ancienne_classe, nouvelle_classe = json.loads(avant), json.loads(apres)
        raise AssertionError(
            "la vraie classe a changé : "
            + "; ".join(
                f"{groupe}/{k}: {str(ancienne_classe[groupe].get(k))[:300]} -> {str(nouvelle_classe[groupe].get(k))[:300]}"
                for groupe in ancienne_classe
                for k in sorted(set(ancienne_classe[groupe]) | set(nouvelle_classe[groupe]))
                if ancienne_classe[groupe].get(k) != nouvelle_classe[groupe].get(k)
            )
        )
    assert (
        await page.evaluate("texteDeLaDate(maintenant())") == "2026-11-12"
        and await page.evaluate("eleves().join()") == "Inès,Jules,Karim"
    )

    # Dans la vraie classe, l'étape reste une démonstration visuelle et propose « Essayer en démonstration ».
    await page.evaluate("AideAssistant.lancer('outil-minuteur'), 0")
    await page.wait_for_function("Tour.actif && !!document.querySelector('#tourBulle h3')")
    await page.wait_for_timeout(700)
    await suivant(page)
    e = await bulle(page)
    assert (
        e["boutons"] == "quitter demonstration precedent suivant"
        and not e["perce"]
        and not e["consigne"]
        and not e["essai"]
        and e["dedans"]
    ), e
    assert "Ce tutoriel ne démarre pas le minuteur" in await page.locator("#tourBulle").inner_text()
    assert "classe de démonstration" in await page.locator("#tourBulle .tourLecture").inner_text()
    assert not await page.evaluate("!!Minuteur.fin")
    await page.locator('#tourBulle [data-bouton-visite="demonstration"]').click()
    classe_fictive = await cadre(page, "tuto=outil-minuteur")
    await classe_fictive.wait_for_function("Tour.actif && Tour.guide === 'outil-minuteur'")
    assert not await page.evaluate("Tour.actif")
    await classe_fictive.locator("#demoQuitter").click()
    await page.wait_for_function("!document.querySelector('#demoFond')")
    assert await page.evaluate(EMPREINTE) == avant
    await page.evaluate("(Assistant.ouvrir(), Assistant.choisirOnglet('apprendre'), 0)")
    await page.locator("#assistantRecherche").fill("appel")
    assert "à essayer en démonstration" in await page.locator("[data-as-guide=appel]").inner_text()
    assert not erreurs, erreurs
    await ctx.close()
    return e


async def main():
    """Joue la démonstration de l'assistant dans sa classe fictive, puis vérifie que la vraie classe n'a pas bougé d'un octet."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for largeur, hauteur in [(1366, 768), (1024, 768)]:
            ctx, page, erreurs, avant, e = await ouvrir_la_classe_et_son_empreinte(navigateur, largeur, hauteur)

            e, classe_fictive = await verifier_ouverture_de_la_demonstration(largeur, page, e)

            e = await verifier_appel_dans_la_demonstration(largeur, page, e, classe_fictive)

            e = await verifier_minuteur_cantine_tirage(e, classe_fictive)
            e, classe_fictive = await verifier_geste_deja_fait(page, e, classe_fictive)
            await verifier_les_jours_de_la_semaine(classe_fictive)

            e = await verifier_quitter_la_demonstration(ctx, page, erreurs, avant, e, classe_fictive)

        # Ouverte seule dans un onglet, la démonstration fonctionne et « Quitter » revient à la page ordinaire.
        ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        page = await ctx.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url() + "?classe-demo")
        await page.wait_for_function(
            "typeof demarre !== 'undefined' && demarre && !!document.querySelector('#demoRuban')"
        )
        assert await page.evaluate("eleves().length") == 24
        await page.evaluate("(Assistant.ouvrir(), Assistant.choisirOnglet('apprendre'), 0)")
        await page.locator("#assistantRecherche").fill("appel")
        assert "à essayer ici" in await page.locator("[data-as-guide=appel]").inner_text()
        await page.locator("#demoQuitter").click()
        await page.wait_for_function("!location.search && typeof DEMO !== 'undefined' && !DEMO")
        assert await page.evaluate("PREFIXE_DES_CLES") == "glacis"
        assert not erreurs, erreurs
        await ctx.close()

        # « &depart » (films de la page de présentation) : l'écran d'accueil reste affiché jusqu'à « Commencer ».
        ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        page = await ctx.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url() + "?classe-demo&depart")
        await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
        await page.wait_for_timeout(1500)
        assert await page.evaluate(
            "!demarre && !document.querySelector('#demoRuban') && !document.querySelector('#start').classList.contains('hidden')"
        )
        assert "Classe de démonstration" in await page.locator("#startNote").inner_text()
        await page.locator("#btnStart").click()
        await page.wait_for_function(
            "demarre && !!document.querySelector('#demoRuban') && document.querySelector('#start').classList.contains('hidden')"
        )
        assert await page.evaluate("eleves().length") == 24 and await page.evaluate("PREFIXE_DES_CLES") == "gldemo"
        assert not erreurs, erreurs
        await ctx.close()

        # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
