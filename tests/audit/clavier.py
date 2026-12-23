"""Mesure d'audit, hors suite (voir LISEZ-MOI.md de ce dossier) : parcourt la page au clavier en mode démonstration et relève
l'ordre de tabulation, l'anneau de focus, les raccourcis et la touche Échap.
Usage : CHROME=… python3 tests/audit/clavier.py PAGE_ABSOLUE. Ne valide rien."""

import asyncio, sys, json
from playwright.async_api import async_playwright
import os

CHEMIN_CHROMIUM = os.environ.get("CHROME")  # chemin de Chromium, comme pour les tests (tests/LISEZ-MOI.md)


async def main(html):
    """Parcourt l'accueil, le tableau et Préparer à la touche Tab, essaie les raccourcis puis Échap, et affiche le relevé."""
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
        FOC = """(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect();
          return {el:(e.id ? '#' + e.id : e.className?.toString().slice(0, 20)) + '«' + (e.getAttribute('aria-label') || e.title || e.textContent || '').trim().slice(0, 18) + '»', outline:s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? s.outlineWidth + ' ' + s.outlineColor : '', ombre:s.boxShadow !== 'none', visible:r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, zone:e.closest('#top') ? 'barre' : e.closest('#side') ? 'nav' : e.closest('[id^=panneau-]') ? 'fenêtre' : e.closest('.view') ? 'écran' : 'autre'}; })()"""
        out = {}
        for vue, script in [
            ("accueil", "afficherVue('journee')"),
            ("tableau", "afficherVue('tab')"),
            ("preparer", "Preparer.ouvrir('type')"),
        ]:
            await page_evaluer(script)
            await page.wait_for_timeout(400)
            await page_evaluer("document.activeElement?.blur()")
            seq = []
            for i in range(14):
                await page.keyboard.press("Tab")
                await page.wait_for_timeout(40)
                seq.append(await page_evaluer(FOC))
            out[vue] = {
                "ordre": [(releve["zone"] + ":" + releve["el"]) if releve else None for releve in seq],
                "sansAnneau": [releve["el"] for releve in seq if releve and not releve["outline"]],
                "couleurs": sorted({releve["outline"] for releve in seq if releve and releve["outline"]}),
            }
        # raccourcis : une lettre depuis l'accueil, puis depuis le tableau
        res = {}
        for k, test in [
            ("b", "vue"),
            ("r", "vue"),
            ("j", "vue"),
            ("o", "!!document.querySelector('#panneau-outils')"),
            ("t", "!!document.querySelector('#panneau-tirage')"),
            ("m", "!!document.querySelector('#panneau-minuteur')"),
            ("d", "!!document.querySelector('#panneau-documents')"),
            ("c", "vue + '/' + !!document.querySelector('#panneau-calendrier, #panneau-cal')"),
        ]:
            await page_evaluer("document.activeElement?.blur()")
            await page.keyboard.press(k)
            await page.wait_for_timeout(450)
            res[k] = await page_evaluer(test)
        out["raccourcis"] = res
        # Échap ferme-t-il les fenêtres ouvertes ?
        fenetres_avant = await page_evaluer("document.querySelectorAll('[id^=panneau-]').length")
        for i in range(6):
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(250)
        out["echap"] = [
            fenetres_avant,
            await page_evaluer("document.querySelectorAll('[id^=panneau-]').length"),
            await page_evaluer("[...document.querySelectorAll('[id^=panneau-]')].map(p => p.id)"),
        ]
        print(json.dumps(out, ensure_ascii=False, indent=0))
        await navigateur.close()


asyncio.run(main(sys.argv[1]))
