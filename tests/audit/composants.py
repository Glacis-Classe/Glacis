"""Mesure d'audit, hors suite (voir LISEZ-MOI.md de ce dossier) : compte les variantes de champs, de boutons, d'onglets et de
boutons de fenêtre réellement affichées, pour mesurer l'homogénéité de l'interface avant et après un lot.
Usage : CHROME=… python3 tests/audit/composants.py PAGE_ABSOLUE. Ne valide rien."""

import asyncio, sys, collections
from playwright.async_api import async_playwright
import os

CHEMIN_CHROMIUM = os.environ.get("CHROME")  # chemin de Chromium, comme pour les tests (tests/LISEZ-MOI.md)


async def main(html):
    """Relève les champs, boutons, onglets et boutons de fenêtre affichés dans chaque écran et affiche leurs variantes comptées."""
    async with async_playwright() as playwright:
        navigateur = await playwright.chromium.launch(executable_path=CHEMIN_CHROMIUM)
        contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
        page = await contexte.new_page()
        await page.goto("file://" + html + "?demo&t=2026-11-05T09:20")
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.wait_for_timeout(1500)
        if await page.locator("#btnStart").is_visible():
            await page.click("#btnStart")
            await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(800)
        page_evaluer = page.evaluate
        SIG = """(() => { const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert]');
          const champs = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=hidden]), select, textarea')].filter(vis).map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [Math.round(r.height), s.borderTopLeftRadius, s.borderTopWidth + ' ' + s.borderTopStyle, s.fontSize].join(' | '); });
          const coches = [...document.querySelectorAll('input[type=checkbox], input[type=radio]')].filter(vis).length;
          const btns = [...document.querySelectorAll('button')].filter(vis).filter(e => e.textContent.trim().length > 1).map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [Math.round(r.height), s.borderTopLeftRadius, s.fontSize].join(' | '); });
          return {champs, coches, btns}; })()"""
        etats = (
            [
                ("accueil", "afficherVue('journee')"),
                ("tab-lignes", "afficherVue('tab'); Tableau.regler(x => x.type = 'lignes'); Tableau.rendre()"),
                ("tab-ops", "Tableau.regler(x => x.type = 'ops'); Tableau.rendre()"),
                ("rit", "afficherVue('rit')"),
                ("prep-jour", "Preparer.ouvrir('jour')"),
                ("prep-edt", "Preparer.ouvrir('type')"),
            ]
            + [
                (f"prep-{k}", f"Preparer.ouvrir('{k}')")
                for k in [
                    "ecriture",
                    "graphisme",
                    "conjugaison",
                    "horloges",
                    "cartes",
                    "compteurs",
                    "plan",
                    "structure",
                ]
            ]
            + [("res", "afficherVue('res')")]
        )
        tout = collections.Counter()
        toutB = collections.Counter()
        par = {}
        coches = {}
        for n, script in etats:
            await page_evaluer(script)
            await page.wait_for_timeout(450)
            releve = await page_evaluer(SIG)
            par[n] = len(set(releve["champs"]))
            coches[n] = releve["coches"]
            for x in releve["champs"]:
                tout[x] += 1
            for x in releve["btns"]:
                toutB[x] += 1
        await page_evaluer("afficherVue('journee'); Navigation.ouvrir()")
        await page.click('#side [data-act="reglages"]')
        await page.wait_for_timeout(700)
        for rub in await page_evaluer("RubriquesReglages.LISTE.map(r => r.id)"):
            await page_evaluer(f"RubriquesReglages.montrer(null, '{rub}')")
            await page.wait_for_timeout(200)
            releve = await page_evaluer(SIG)
            for x in releve["champs"]:
                tout[x] += 1
            for x in releve["btns"]:
                toutB[x] += 1
            coches["reglages-" + rub] = releve["coches"]
        print("signatures de champs distinctes:", len(tout))
        print("par écran:", par)
        for k, valeur in tout.most_common(40):
            print(valeur, k)
        print("cases à cocher natives:", {k: valeur for k, valeur in coches.items() if valeur})
        print("signatures de boutons à texte distinctes:", len(toutB))
        for k, valeur in toutB.most_common(14):
            print(valeur, k)
        hauteurs = collections.Counter()
        for k, valeur in toutB.items():
            hauteurs[k.split(" | ")[0]] += valeur
        print("hauteurs de boutons:", sorted(hauteurs.items(), key=lambda x: int(x[0])))
        # onglets : cinq écrans
        await page_evaluer("Panneaux.fermer('reglages')")
        ong = {}

        async def mesurer_onglet(nom, sel):
            """Relève l'aspect (hauteur, police, rayon, couleurs) de l'onglet actif repéré par le sélecteur, sous le nom de l'écran."""
            ong[nom] = await page_evaluer(
                """sel => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect(), p = getComputedStyle(e.parentElement); return {h:Math.round(r.height), fs:s.fontSize, fw:s.fontWeight, rayon:s.borderTopLeftRadius, fond:s.backgroundColor, piste:p.backgroundColor, couleur:s.color}; }""",
                sel,
            )

        await page_evaluer("afficherVue('tab')")
        await page.wait_for_timeout(400)
        await mesurer_onglet("Tableaux (barre)", "#top .ongletSegmente.on")
        await page_evaluer("Preparer.ouvrir('jour')")
        await page.wait_for_timeout(400)
        await mesurer_onglet("Préparer outils", "#vuePreparer .ongletSegmente.on")
        await mesurer_onglet("Préparer sous-onglets", "#vuePreparer [data-onglet-journee].on")
        await page_evaluer("afficherVue('res')")
        await page.wait_for_timeout(400)
        await mesurer_onglet("Résultats", "#vueResultats button.on")
        await page_evaluer("afficherVue('journee'); Navigation.ouvrir()")
        await page.click('#side [data-act="tirage"]')
        await page.wait_for_timeout(600)
        await mesurer_onglet("Élèves", "#panneau-tirage button.on")
        await page_evaluer("Panneaux.fermer('tirage')")
        await page.click("#chipRappel")
        await page.wait_for_timeout(600)
        await mesurer_onglet("Rappels", "#panneau-rappels button.on, #panneau-rappels .on")
        await page_evaluer("Navigation.ouvrir()")
        await page.click('#side [data-act="reglages"]')
        await page.wait_for_timeout(600)
        await mesurer_onglet("Réglages", "#panneau-reglages .reglagesNavigation .on")
        for k, valeur in ong.items():
            print("ONGLET", k, valeur)
        # boutons des fenêtres
        fen = {}
        for nom, ouvrir in [
            ("outils", "Outils.ouvrir()"),
            ("tirage", "document.querySelector('#side [data-act=tirage]').click()"),
            ("appel", "document.querySelector('#chipPresents').click()"),
            ("cantine", "document.querySelector('#chipCantine').click()"),
            ("rappels", "document.querySelector('#chipRappel').click()"),
            ("documents", "document.querySelector('#chipDocs').click()"),
            ("reglages", "document.querySelector('#side [data-act=reglages]').click()"),
            ("minuteur", "OUTILS.find(o => o.id === 'minuteur').ouvrir()"),
            ("calendrier", "OUTILS.find(o => o.id === 'calendrier').ouvrir()"),
            ("numeration", "OUTILS.find(o => o.id === 'numeration').ouvrir()"),
        ]:
            await page_evaluer(
                "[...document.querySelectorAll('[id^=panneau-]')].forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }); 0"
            )
            await page.wait_for_timeout(250)
            await page_evaluer(ouvrir + ", 0")
            await page.wait_for_timeout(700)
            fen[nom] = await page_evaluer(
                """(() => { const p = [...document.querySelectorAll('[id^=panneau-]')].at(-1); if (!p) return null; const h = p.querySelector('.panneauEntete, .fnTete, header') || p; const s = getComputedStyle(p);
              return {id:p.id, titre:(p.querySelector('.panneauEntete .titreDuPanneau, .panneauEntete h2, .panneauEntete b, .ptitre')?.textContent || '').trim().slice(0, 20), boutons:[...h.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => (b.title || b.getAttribute('aria-label') || b.textContent).trim().slice(0, 14) + ':' + getComputedStyle(b).backgroundColor.replace(/\\s/g, '')).slice(0, 5), fond:s.backgroundColor, flou:s.backdropFilter, rayon:s.borderTopLeftRadius}; })()"""
            )
        for k, valeur in fen.items():
            print("FEN", k, valeur)
        print(
            "barre:",
            await page_evaluer(
                "[...document.querySelectorAll('#top button')].filter(e => e.getClientRects().length).map(e => e.id + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).join(' ')"
            ),
        )
        await navigateur.close()


asyncio.run(main(sys.argv[1]))
