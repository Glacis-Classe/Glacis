"""Mesure d'audit, hors suite (voir LISEZ-MOI.md de ce dossier) : ouvre une page construite en mode démonstration, capture
une série d'états (Accueil, tableaux, rituels, Préparer, Résultats, outils, fenêtres, Réglages, thèmes, mode léger,
projection contrastée) et relève pour chacun les cibles trop petites et les débordements (METRICS).
Usage : CHROME=… python3 tests/audit/capture.py PAGE_ABSOLUE DOSSIER_SORTIE LARGEUR HAUTEUR [ETATS,…]. Ne valide rien.
"""

import asyncio, sys, json, os
from playwright.async_api import async_playwright

CHEMIN_CHROMIUM = os.environ.get("CHROME")  # chemin de Chromium, comme pour les tests (tests/LISEZ-MOI.md)
html, out, LARGEUR, HAUTEUR = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
SEUL = sys.argv[5].split(",") if len(sys.argv) > 5 else None
os.makedirs(out, exist_ok=True)
METRICS = r"""
(() => {
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .05) return false;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false; if (e.closest('[inert],.hidden')) return false; return true; };
  const top = e => { const r = e.getBoundingClientRect(); const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)); const t = document.elementFromPoint(x, y); return t && (e.contains(t) || t.contains(e)); };
  const nom = e => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + '«' + (e.getAttribute('aria-label') || e.title || e.textContent || '').trim().slice(0, 22) + '»';
  const cl = [...document.querySelectorAll('button, a[href], [role=button], input:not([type=hidden]), select, summary, [data-act], label.pastille')].filter(e => vis(e) && top(e));
  const petits = cl.filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 32; });
  const moyens = cl.filter(e => { const r = e.getBoundingClientRect(); const m = Math.min(r.width, r.height); return m >= 32 && m < 44; });
  const sansNom = cl.filter(e => e.matches('button,[role=button]') && !(e.getAttribute('aria-label') || e.title || e.textContent.trim() || e.getAttribute('aria-labelledby')));
  const emo = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{1F000}-\u{1F2FF}\u{25A0}-\u{25FF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}]/u;
  const emojis = cl.filter(e => e.matches('button,[role=button],summary') && emo.test(e.textContent));
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const tailles = {}; const minus = []; let n;
  while ((n = tw.nextNode())){ const t = n.textContent.trim(); if (!t) continue; const p = n.parentElement; if (!p || !vis(p) || p.closest('svg,script,style')) continue; const fs = Math.round(parseFloat(getComputedStyle(p).fontSize) * 10) / 10;
    tailles[fs] = (tailles[fs] || 0) + 1; if (fs < 13 && top(p)) minus.push(fs + 'px ' + nom(p)); }
  const deb = [...document.querySelectorAll('body *')].filter(e => { if (!vis(e) || e.closest('svg')) return false; const r = e.getBoundingClientRect(); return (r.right > innerWidth + 2 || r.left < -2) && r.width < innerWidth * 1.5 && !e.closest('.calqueDecor,#decoFond,[class*=deco]') && getComputedStyle(e).position !== 'fixed' ; }).slice(0, 8);
  const tronq = cl.filter(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && e.textContent.trim());
  const rayons = {}, ombres = new Set(), polices = new Set();
  [...document.querySelectorAll('body *')].filter(vis).forEach(e => { const s = getComputedStyle(e); if (s.borderTopLeftRadius !== '0px') rayons[s.borderTopLeftRadius] = (rayons[s.borderTopLeftRadius] || 0) + 1; if (s.boxShadow !== 'none') ombres.add(s.boxShadow); polices.add(s.fontFamily.split(',')[0]); });
  const scrollH = document.documentElement.scrollWidth > innerWidth + 1;
  return {cliquables: cl.length, petits: petits.map(nom).slice(0, 25), nPetits: petits.length, nMoyens: moyens.length, moyens: moyens.map(nom).slice(0, 12), sansNom: sansNom.map(nom).slice(0, 10), emojis: emojis.map(nom).slice(0, 20), nEmojis: emojis.length,
    tailles, minus: minus.slice(0, 15), nMinus: minus.length, deborde: deb.map(nom), tronques: tronq.map(nom).slice(0, 10), nRayons: Object.keys(rayons).length, rayons, nOmbres: ombres.size, polices: [...polices], scrollH};
})()
"""


async def main():
    """Parcourt les états à capturer (ou ceux demandés), relève les mesures de chacun et écrit metrics.json."""
    async with async_playwright() as playwright:
        navigateur = await playwright.chromium.launch(
            executable_path=CHEMIN_CHROMIUM, args=["--allow-file-access-from-files"]
        )
        contexte = await navigateur.new_context(viewport={"width": LARGEUR, "height": HAUTEUR}, reduced_motion="reduce")
        page = await contexte.new_page()
        errs = []
        res = {}
        page.on("pageerror", lambda e: errs.append(str(e)[:200]))
        page.on(
            "console",
            lambda message: (
                message.type in ("error", "warning") and errs.append(message.type + ": " + message.text[:200])
            ),
        )
        await page.goto("file://" + html + "?demo&t=2026-11-05T09:20")
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.wait_for_timeout(1500)
        if await page.locator("#btnStart").is_visible():
            await page.screenshot(path=f"{out}/00-demarrage.png")
            await page.click("#btnStart")
            await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(800)
        page_evaluer = page.evaluate

        async def reset():
            """Ferme les fenêtres, dialogues et menus ouverts pour repartir d'un écran propre."""
            await page_evaluer(
                """(() => { document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove()); try { [...document.querySelectorAll('.panneau,[id^=panneau-]')].forEach(p => { const k = p.id?.replace(/^p-/, ''); if (k) try { Panneaux.fermer(k); } catch {} }); } catch {}
              try { Assistant.fermer?.(); } catch {} try { Applis.ouvert && Applis.fermer(); } catch {} try { Widgets.edition && Widgets.modifier(false); } catch {} document.querySelectorAll('[popover]').forEach(p => { try { p.hidePopover(); } catch {} }); document.activeElement?.blur(); })()"""
            )
            await page.wait_for_timeout(250)

        async def etat(nom, script=None, attente=600, clic=None, garder=False):
            """Prend un état : applique le script, clique si demandé, capture l'écran et relève les mesures (une erreur est notée, pas levée)."""
            if SEUL and not any(nom.startswith(prefixe) for prefixe in SEUL):
                return
            try:
                if not garder:
                    await reset()
                if script:
                    await page_evaluer(script)
                if clic:
                    await page.click(clic, timeout=4000)
                await page.wait_for_timeout(attente)
                await page.screenshot(path=f"{out}/{nom}.png")
                res[nom] = await page_evaluer(METRICS)
            except Exception as e:
                res[nom] = {"ERREUR": str(e)[:300]}

        await etat("01-accueil", "afficherVue('journee')")
        await etat("02-accueil-modifier", "afficherVue('journee'); Widgets.modifier(true)")
        await etat(
            "03-accueil-ajout", "afficherVue('journee'); Widgets.modifier(true); Widgets.ajouter?.()", garder=False
        )
        for type_tableau in ["blanc", "lignes", "maths", "ops", "geometrie", "lecture"]:
            await etat(
                f"10-tab-{type_tableau}",
                f"afficherVue('tab'); Tableau.regler(x => x.type = '{type_tableau}'); Tableau.rendre()",
            )
        await etat(
            "11-tab-nav-ouverte",
            "afficherVue('tab'); Tableau.regler(x => x.type = 'blanc'); Tableau.rendre(); Navigation.ouvrir()",
        )
        await etat(
            "12-tab-seances",
            "afficherVue('tab'); Tableau.regler(x => x.type = 'lignes'); Tableau.rendre()",
            clic="#tableauPageMenu",
        )
        for rituel in ["calcul", "flash", "nombre", "lecture", "mot", "pb"]:
            await etat(f"20-rit-{rituel}", "afficherVue('rit')", clic=f'#top[data-onglet-rituel="{rituel}"]')
        await etat("30-prep-jour", "Preparer.ouvrir('jour')")
        await etat("31-prep-semaine", "Preparer.ouvrir('semaine')")
        await etat("32-prep-edt", "Preparer.ouvrir('type')")
        outs = await page_evaluer("Object.keys(Preparer.OUTILS)")
        for k in outs:
            if k == "journee":
                continue
            await etat(f"33-prep-{k}", f"Preparer.ouvrir('{k}')")
        await etat("40-res-saisie", "afficherVue('res')")
        for i, n in enumerate(["Appréciations", "Bilan"]):
            await etat(f"41-res-{n}", "afficherVue('res')", clic=f'#vueResultats button:has-text("{n}")')
        await etat("50-outils", "afficherVue('journee'); Navigation.ouvrir(); Outils.ouvrir()")
        ids = await page_evaluer("OUTILS.map(o => o.id)")
        for i in ids:
            await etat(
                f"51-outil-{i}", f"afficherVue('journee'); OUTILS.find(o => o.id === '{i}').ouvrir()", attente=900
            )
        await etat("60-eleves", "afficherVue('journee'); Navigation.ouvrir()", clic='#side [data-act="tirage"]')
        await etat("61-appel", "afficherVue('journee')", clic="#chipPresents")
        await etat("62-cantine", "afficherVue('journee')", clic="#chipCantine")
        await etat("63-rappels", "afficherVue('journee')", clic="#chipRappel")
        await etat("64-documents", "afficherVue('journee')", clic="#chipDocs")
        await etat("65-sites", "afficherVue('journee')", clic="#chipSites")
        await etat(
            "66-applis", "afficherVue('journee'); Navigation.ouvrir()", clic='#side [data-act="applis"]', attente=1200
        )
        await etat("67-assistant", "afficherVue('journee'); Assistant.ouvrir()", attente=900)
        await etat(
            "70-reglages",
            "afficherVue('journee'); Navigation.ouvrir()",
            clic='#side [data-act="reglages"]',
            attente=900,
        )
        rubs = await page_evaluer("RubriquesReglages.LISTE.map(r => r.id)")
        for rubrique in rubs:
            await etat(f"71-reglages-{rubrique}", f"RubriquesReglages.montrer(null, '{rubrique}')", garder=True)
        await etat("80-dialogue", "Preparer.ouvrir('jour'); Preparer.choisirOutils(), 0")
        for theme in ["glacis"]:
            await etat(
                f"90-theme-{theme}-accueil",
                f"(() => {{ const p = Store.get('prefs'); p.themeAuto = false; p.theme = '{theme}'; Store.set('prefs', p); appliquerTheme(); afficherVue('journee'); }})()",
            )
            await etat(
                f"91-theme-{theme}-tab", "afficherVue('tab'); Tableau.regler(x => x.type = 'lignes'); Tableau.rendre()"
            )
            await etat(f"92-theme-{theme}-prep", "Preparer.ouvrir('type')")
            await etat(f"93-theme-{theme}-outils", "afficherVue('journee'); Navigation.ouvrir(); Outils.ouvrir()")
        await etat(
            "95-leger-accueil",
            "(() => { const p = Store.get('prefs'); p.theme = 'glacis'; Store.set('prefs', p); appliquerTheme(); document.body.classList.add('leger'); afficherVue('journee'); })()",
        )
        await etat("96-leger-outils", "afficherVue('journee'); Navigation.ouvrir(); Outils.ouvrir()")
        await etat(
            "97-contraste-accueil",
            "document.body.classList.remove('leger'); document.body.classList.add('projectionContrastee'); afficherVue('journee')",
        )
        await etat("98-contraste-tab", "afficherVue('tab'); Tableau.regler(x => x.type = 'lignes'); Tableau.rendre()")
        res["_erreurs"] = errs
        json.dump(res, open(f"{out}/metrics{'-' + SEUL[0] if SEUL else ''}.json", "w"), ensure_ascii=False, indent=1)
        print(
            len(res),
            "états ;",
            sum(1 for valeur in res.values() if isinstance(valeur, dict) and "ERREUR" in valeur),
            "en erreur ;",
            len(errs),
            "messages console",
        )
        await navigateur.close()


asyncio.run(main())
