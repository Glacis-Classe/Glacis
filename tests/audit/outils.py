"""Audit des outils (fenêtre « Outils », outils personnels) : hors de la suite de tests, il MESURE sans rien valider.

Pour chaque outil de la grille : temps d'ouverture (avec ou sans ralentissement du processeur), nœuds créés, erreurs
JavaScript, cibles et textes trop petits dans la fenêtre, débordements, émojis dans les commandes, cases à cocher natives,
minuteries et écouteurs globaux restés actifs après la fermeture. Puis le coût d'un outil qui tourne (minuteur,
chronomètre, horloge en marche) pendant 5 secondes : recalculs de style, mises en page, mutations du DOM.

    CHROME=… python3 tests/audit/outils.py "$PWD/dist/Glacis.html" sorties-outils 1920 1080 [ralentissement]

Mode démonstration (?demo), date fixe, aucune donnée d'élève. Sorties : captures et outils.json dans le dossier donné.
"""

import asyncio, sys, json, os
from playwright.async_api import async_playwright

CHEMIN_CHROMIUM = os.environ.get("CHROME")
html, out, LARGEUR, HAUTEUR = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
RALENTI = float(sys.argv[5]) if len(sys.argv) > 5 else 1
os.makedirs(out, exist_ok=True)

# Instrumentation posée avant le chargement : minuteries actives, boucles d'animation, écouteurs globaux
INIT = r"""
(() => {
  const actifs = new Set(), si = window.setInterval, ci = window.clearInterval;
  window.setInterval = function(f, t, ...a){ const id = si.call(window, f, t, ...a); actifs.add(id); return id; };
  window.clearInterval = function(id){ actifs.delete(id); return ci.call(window, id); };
  let raf = 0; const ra = window.requestAnimationFrame;
  window.requestAnimationFrame = function(f){ raf++; return ra.call(window, f); };
  const ecoute = {document:0, window:0};
  const ad = Document.prototype.addEventListener, rd = Document.prototype.removeEventListener;
  Document.prototype.addEventListener = function(...a){ ecoute.document++; return ad.apply(this, a); };
  Document.prototype.removeEventListener = function(...a){ ecoute.document--; return rd.apply(this, a); };
  const aw = window.addEventListener.bind(window), rw = window.removeEventListener.bind(window);
  window.addEventListener = function(...a){ ecoute.window++; return aw(...a); };
  window.removeEventListener = function(...a){ ecoute.window--; return rw(...a); };
  let mut = 0; new MutationObserver(l => { mut += l.length; }).observe(document, {subtree:true, childList:true, attributes:true, characterData:true});
  window.__audit = { minuteries:() => actifs.size, raf:() => raf, ecoute:() => ({...ecoute}), mutations:() => mut };
})();
"""

MESURES = r"""
(id) => {
  const p = document.getElementById('panneau-' + id); if (!p) return {absent:true};
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && !e.closest('.hidden'); };
  const cl = [...p.querySelectorAll('button, [role=button], input:not([type=hidden]), select, label.caseACocher, .tableauNombresCase, .multiplicationCase, .balanceJeton, .monnaieBoutonPiece')].filter(vis);
  const nom = e => (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : '') + '«' + (e.getAttribute('aria-label') || e.title || e.textContent || e.value || '').trim().slice(0, 24) + '»';
  const m = e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); };
  const petits = cl.filter(e => m(e) < 32), moyens = cl.filter(e => m(e) >= 32 && m(e) < 44);
  const emo = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{25A0}-\u{25FF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}]/u;
  const emojis = cl.filter(e => e.matches('button,[role=button]') && emo.test(e.textContent));
  const sansNom = cl.filter(e => e.matches('button,[role=button]') && !(e.getAttribute('aria-label') || e.title || e.textContent.trim()));
  const tw = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n, minus = 0, mini = 99; const ex = [];
  while ((n = tw.nextNode())){ const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!e || !vis(e) || e.closest('svg')) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize); mini = Math.min(mini, fs); if (fs < 13){ minus++; if (ex.length < 6) ex.push(Math.round(fs) + 'px ' + nom(e)); } }
  const corps = p.querySelector('.panneauCorps') || p, r = p.getBoundingClientRect();
  const deb = [...p.querySelectorAll('*')].filter(e => vis(e) && !e.closest('svg') && (() => { const q = e.getBoundingClientRect(); return q.right > r.right + 2 || q.bottom > r.bottom + 2; })()).length;
  return {
    noeuds: p.querySelectorAll('*').length, cliquables: cl.length, petits: petits.length, exPetits: petits.slice(0, 6).map(nom), moyens: moyens.length,
    emojis: emojis.map(nom), sansNom: sansNom.map(nom), casesNatives: p.querySelectorAll('input[type=checkbox]:not(.pastille *)').length,
    textesMoins13: minus, exTextes: ex, policeMin: Math.round(mini * 10) / 10, defilement: corps.scrollHeight > corps.clientHeight + 2 || corps.scrollWidth > corps.clientWidth + 2,
    hors: deb, taille: [Math.round(r.width), Math.round(r.height)],
  };
}
"""


async def main():
    """Ouvre un à un les outils de la grille (et les outils personnels), mesure chacun, puis le coût d'un outil qui tourne 5 secondes ; écrit outils.json."""
    async with async_playwright() as playwright:
        navigateur = await playwright.chromium.launch(
            executable_path=CHEMIN_CHROMIUM, args=["--allow-file-access-from-files"]
        )
        contexte = await navigateur.new_context(viewport={"width": LARGEUR, "height": HAUTEUR}, reduced_motion="reduce")
        await contexte.add_init_script(INIT)
        page = await contexte.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)[:220]))
        page.on("console", lambda message: message.type == "error" and errs.append("console: " + message.text[:220]))
        await page.goto("file://" + html + "?demo&t=2026-11-05T09:20")
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.wait_for_timeout(1500)
        if await page.locator("#btnStart").is_visible():
            await page.click("#btnStart")
            await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(800)
        cdp = await contexte.new_cdp_session(page)
        await cdp.send("Performance.enable")
        if RALENTI > 1:
            await cdp.send("Emulation.setCPUThrottlingRate", {"rate": RALENTI})
        page_evaluer = page.evaluate
        res = {"ecran": [LARGEUR, HAUTEUR], "ralentissement": RALENTI, "outils": {}, "tourne": {}}
        ids = await page_evaluer("OUTILS.map(o => o.id)")
        perso = await page_evaluer("OutilsPerso.liste().map(o => o.id)")
        res["grille"] = ids
        res["perso"] = perso

        async def fermer_tout():
            """Ferme toutes les fenêtres ouvertes."""
            await page_evaluer(
                """(() => { document.querySelectorAll('.panel[id^="panneau-"], [id^="panneau-"].panel').forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }); })()"""
            )
            await page.wait_for_timeout(250)

        # La grille « Outils » elle-même
        await fermer_tout()
        erreurs_avant = len(errs)
        duree_ms = await page_evaluer(
            """(() => { const t = performance.now(); Outils.ouvrir(); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t)))); })()"""
        )
        await page.wait_for_timeout(300)
        res["outils"]["(grille)"] = {
            "ouverture_ms": round(duree_ms),
            **await page_evaluer(MESURES, "outils"),
            "erreurs": errs[erreurs_avant:],
        }
        await page.screenshot(path=f"{out}/00-grille.png")
        cibles = [("o", i) for i in ids] + [("p", i) for i in perso]
        for genre, i in cibles:
            await fermer_tout()
            avant = await page_evaluer("({m:__audit.minuteries(), e:__audit.ecoute()})")
            erreurs_avant = len(errs)
            script = f"OUTILS.find(o => o.id === '{i}').ouvrir()" if genre == "o" else f"OutilsPerso.ouvrir('{i}')"
            duree_ms = await page_evaluer(
                f"""(() => {{ const t = performance.now(); {script}; return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t)))); }})()"""
            )
            await page.wait_for_timeout(700)
            pid = await page_evaluer(
                """(() => { const l = [...document.querySelectorAll('.panel[id^="panneau-"]')]; const p = l.at(-1); return p ? cleDuPanneau(p) : ''; })()"""
            )
            mes = await page_evaluer(MESURES, pid) if pid else {"absent": True}
            await page.screenshot(path=f"{out}/{genre}-{i}.png")
            await fermer_tout()
            await page.wait_for_timeout(300)
            apres = await page_evaluer("({m:__audit.minuteries(), e:__audit.ecoute()})")
            res["outils"][i] = {
                "fenetre": pid,
                "ouverture_ms": round(duree_ms),
                **mes,
                "erreurs": errs[erreurs_avant:],
                "minuteries_restees": apres["m"] - avant["m"],
                "ecouteurs_document_restes": apres["e"]["document"] - avant["e"]["document"],
                "ecouteurs_window_restes": apres["e"]["window"] - avant["e"]["window"],
            }
            print(
                i,
                res["outils"][i]["ouverture_ms"],
                "ms",
                mes.get("noeuds"),
                "nœuds",
                "erreurs:",
                len(errs) - erreurs_avant,
                flush=True,
            )

        # Coût d'un outil qui tourne : 5 secondes
        async def metriques():
            compteurs = {x["name"]: x["value"] for x in (await cdp.send("Performance.getMetrics"))["metrics"]}
            return {
                k: compteurs.get(k, 0)
                for k in (
                    "RecalcStyleCount",
                    "LayoutCount",
                    "ScriptDuration",
                    "TaskDuration",
                    "JSHeapUsedSize",
                    "Nodes",
                )
            }

        async def tourne(nom, js_debut, js_fin, garder_ouvert=True):
            """Mesure 5 secondes d'un outil qui tourne (recalculs, mises en page, mutations, images), puis l'arrête."""
            await fermer_tout()
            await page_evaluer(js_debut + ", 0")
            if not garder_ouvert:
                await page.wait_for_timeout(300)
                await fermer_tout()
            await page.wait_for_timeout(500)
            compteurs_avant = await metriques()
            mu0 = await page_evaluer("__audit.mutations()")
            images_avant = await page_evaluer("__audit.raf()")
            await page.wait_for_timeout(5000)
            compteurs_apres = await metriques()
            mu1 = await page_evaluer("__audit.mutations()")
            images_apres = await page_evaluer("__audit.raf()")
            await page_evaluer(js_fin + ", 0")
            await fermer_tout()
            res["tourne"][nom] = {
                "recalculs_style_par_s": round(
                    (compteurs_apres["RecalcStyleCount"] - compteurs_avant["RecalcStyleCount"]) / 5, 1
                ),
                "mises_en_page_par_s": round((compteurs_apres["LayoutCount"] - compteurs_avant["LayoutCount"]) / 5, 1),
                "script_ms_par_s": round(
                    (compteurs_apres["ScriptDuration"] - compteurs_avant["ScriptDuration"]) * 1000 / 5, 1
                ),
                "taches_ms_par_s": round(
                    (compteurs_apres["TaskDuration"] - compteurs_avant["TaskDuration"]) * 1000 / 5, 1
                ),
                "mutations_par_s": round((mu1 - mu0) / 5, 1),
                "images_par_s": round((images_apres - images_avant) / 5, 1),
            }
            print("tourne", nom, res["tourne"][nom], flush=True)

        await tourne("repos (rien d'ouvert)", "0", "0")
        await tourne(
            "minuteur, fenêtre ouverte",
            "Minuteur.ouvrir(), Minuteur.regler(10*60000), Minuteur.marcheArret()",
            "Minuteur.arreter()",
        )
        await tourne(
            "minuteur, fenêtre fermée",
            "Minuteur.ouvrir(), Minuteur.regler(10*60000), Minuteur.marcheArret()",
            "Minuteur.arreter()",
            garder_ouvert=False,
        )
        await tourne("chronomètre, fenêtre ouverte", "Chrono.ouvrir(), Chrono.basculer()", "Chrono.raz()")
        await tourne(
            "horloge en marche", "Horloge.ouvrir(), document.querySelector('#hzMar').click()", "Horloge.arreterMarche()"
        )
        res["erreurs_total"] = errs
        json.dump(res, open(f"{out}/outils.json", "w"), ensure_ascii=False, indent=1)
        await navigateur.close()


asyncio.run(main())
