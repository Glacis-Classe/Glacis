"""Mesure d'audit, hors suite (voir LISEZ-MOI.md de ce dossier) : contraste réel des textes sur les thèmes. La couleur du texte est
comparée aux pixels affichés derrière lui (capture avec le texte rendu transparent) ; rend le minimum, le 5e centile et la
médiane par thème.
Usage : CHROME=… python3 tests/audit/contraste.py PAGE_ABSOLUE ETIQUETTE. Ne valide rien."""

import asyncio, sys, json, io
from playwright.async_api import async_playwright
from PIL import Image
import numpy as np
import os

CHEMIN_CHROMIUM = os.environ.get("CHROME")  # chemin de Chromium, comme pour les tests (tests/LISEZ-MOI.md)
html, tag = sys.argv[1], sys.argv[2]


def lum(couleurs):
    couleurs = couleurs / 255.0
    couleurs = np.where(couleurs <= 0.03928, couleurs / 12.92, ((couleurs + 0.055) / 1.055) ** 2.4)
    return 0.2126 * couleurs[..., 0] + 0.7152 * couleurs[..., 1] + 0.0722 * couleurs[..., 2]


async def main():
    """Mesure le contraste des textes de l'accueil, du tableau, des réglages et des élèves, puis écrit contraste-ÉTIQUETTE.json."""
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

        async def mesurer(sel, nth=0):
            """Rend le contraste réel d'un texte (minimum, 5e centile, médiane) : sa couleur est comparée aux pixels du fond, photographié sans le texte."""
            # le texte visé : sa position, sa couleur, sa taille, et l'opacité cumulée de ses parents
            info = await page_evaluer(
                """([sel, nth]) => { const e = [...document.querySelectorAll(sel)].filter(x => x.getClientRects().length && x.textContent.trim())[nth]; if (!e) return null;
              const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); const s = getComputedStyle(e); let op = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity;
              return {x:b.left, y:b.top, w:b.width, h:b.height, color:s.color, fs:parseFloat(s.fontSize), fw:s.fontWeight, op, txt:e.textContent.trim().slice(0, 40)}; }""",
                [sel, nth],
            )
            if not info or info["w"] < 2 or info["h"] < 2:
                return None
            clip = {
                "x": max(0, info["x"]),
                "y": max(0, info["y"]),
                "width": min(info["w"], 1920 - info["x"]),
                "height": min(info["h"], 1080 - info["y"]),
            }
            if clip["width"] < 2 or clip["height"] < 2:
                return None
            # le texte est rendu transparent (et les icônes cachées) pour photographier seulement le fond qui est derrière
            style_ajoute = await page.add_style_tag(
                content="*{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important} svg{visibility:hidden!important}"
            )
            png = await page.screenshot(clip=clip)
            await style_ajoute.evaluate("e => e.remove()")
            fond = np.asarray(Image.open(io.BytesIO(png)).convert("RGB")).astype(float)
            import re

            nombres_couleur = [float(x) for x in re.findall(r"[\d.]+", info["color"])]
            rgb = np.array(nombres_couleur[:3])
            opacite = (nombres_couleur[3] if len(nombres_couleur) > 3 else 1) * info["op"]
            # la couleur du texte est mélangée au fond selon son opacité
            couleur_texte = rgb * opacite + fond * (1 - opacite)
            luminance_texte, luminance_fond = lum(couleur_texte), lum(fond)
            contraste = (np.maximum(luminance_texte, luminance_fond) + 0.05) / (
                np.minimum(luminance_texte, luminance_fond) + 0.05
            )
            # un grand texte (24 px, ou 18,66 px en gras) n'a besoin que de 3 : 1 de contraste, les autres de 4,5 : 1
            gros = info["fs"] >= 24 or (info["fs"] >= 18.66 and int(info["fw"]) >= 700)
            return {
                "txt": info["txt"],
                "fs": round(info["fs"], 1),
                "min": round(float(contraste.min()), 2),
                "p5": round(float(np.percentile(contraste, 5)), 2),
                "med": round(float(np.median(contraste)), 2),
                "seuil": 3 if gros else 4.5,
            }

        res = {}

        async def serie(nom, sels):
            """Mesure une série de textes (sélecteur, rang) d'un même écran et range les résultats sous le nom de cet écran."""
            for entree in sels:
                sel, nth = entree if isinstance(entree, tuple) else (entree, 0)
                try:
                    mesure = await mesurer(sel, nth)
                except Exception as e:
                    mesure = {"ERR": str(e)[:80]}
                if mesure:
                    res[f"{nom} | {sel}[{nth}]"] = mesure

        async def fermer():
            """Ferme les fenêtres et les menus ouverts."""
            await page_evaluer(
                "[...document.querySelectorAll('[id^=panneau-]')].forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }); document.querySelectorAll('[popover]').forEach(p => { try { p.hidePopover(); } catch {} }); 0"
            )
            await page.wait_for_timeout(300)

        for theme in ["glacis"]:
            await fermer()
            await page_evaluer(
                f"(() => {{ const p = Store.get('prefs'); p.themeAuto = false; p.theme = '{theme}'; Store.set('prefs', p); appliquerTheme(); afficherVue('journee'); }})()"
            )
            await page.wait_for_timeout(500)
            await serie(
                f"{theme} accueil",
                [
                    "#barreTitre",
                    "#bmEcran",
                    "#date",
                    "#horlogeBandeau",
                    "#chipPresents b",
                    ".carteDeWidget .small",
                    "#vueJournee h2",
                    ("#rows .titreDActivite", 0),
                    ("#rows .titreDActivite", 2),
                    ("#rows .precisionDActivite", 0),
                    ("#vueJournee .contenuDeReglages", 0),
                ],
            )
            await page_evaluer("afficherVue('tab'); Tableau.regler(x => x.type = 'lignes'); Tableau.rendre()")
            await page.wait_for_timeout(400)
            await serie(
                f"{theme} tableau",
                [
                    ("#top .ongletSegmente:not(.on) span", 0),
                    "#top .ongletSegmente.on span",
                    ".pastilleJourActivite",
                    ".pastilleJourSuite",
                    ("#vueDesTableaux .libelleReglage", 0),
                ],
            )
            if theme in ("glacis",):
                await page_evaluer("afficherVue('journee'); Navigation.ouvrir()")
                await page.click('#side [data-act="reglages"]')
                await page.wait_for_timeout(800)
                await serie(
                    f"{theme} réglages (fenêtre)",
                    [
                        ("#panneau-reglages .small", 0),
                        ("#panneau-reglages .small", 1),
                        ("#panneau-reglages .small", 2),
                        ("#panneau-reglages h3", 0),
                        ("#panneau-reglages .reglagesNavigation button:not(.on)", 0),
                        ("#panneau-reglages .reglagesNavigation button:not(.on)", 5),
                    ],
                )
                await fermer()
                await page_evaluer("Navigation.ouvrir()")
                await page.click('#side [data-act="tirage"]')
                await page.wait_for_timeout(800)
                await serie(
                    f"{theme} élèves (fenêtre)",
                    [
                        ("#panneau-tirage .small", 0),
                        ("#panneau-tirage button:not(.on):not(.actionPrincipale)", 0),
                        "#panneau-tirage .panneauEntete",
                    ],
                )
        json.dump(res, open(f"contraste-{tag}.json", "w"), ensure_ascii=False, indent=0)
        bad = {k: valeur for k, valeur in res.items() if "p5" in valeur and valeur["p5"] < valeur["seuil"]}
        print(tag, len(res), "mesures ;", len(bad), "sous le seuil (5e centile)")
        await navigateur.close()


asyncio.run(main())
