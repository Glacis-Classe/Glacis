"""Audit des outils, contenus (12 novembre 2026) : vérifie ce que les outils écrivent ou calculent, sans rien modifier.

Nombres en lettres (0 à 999 comparés à une référence, en orthographe traditionnelle et rectifiée ; au-delà de 999),
phrases de l'horloge, tirages de la présentation CP, mots du thermomètre et enregistrements pendant un glisser, zoom de la
droite graduée, conversions, fractions, monnaie, message de la balance, tableau des nombres, touche Espace, minuteur.
Imprime un JSON ; base possible du scénario `outils` (voir docs/AUDIT_OUTILS.md).

    CHROME=… python3 tests/audit/outils_contenus.py "$PWD/dist/Glacis.html"
"""

import asyncio, os, sys, json
from pathlib import Path
from playwright.async_api import async_playwright

CHEMIN_CHROMIUM = os.environ.get("CHROME")
VITRINE = (Path(__file__).resolve().parents[1] / "vitrine.js").read_text(encoding="utf-8")
html = sys.argv[1]

# Référence : orthographe traditionnelle (celle du code) et orthographe rectifiée de 1990 (celle du B.O. 2024)
NOMS_UNITES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split()
NOMS_DIZAINES = {2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante"}


def ref(n, rect=False):
    """Le nombre n écrit en lettres, d'après la référence du test : orthographe traditionnelle, ou rectifiée si « rect » est vrai."""
    j = "-" if rect else " "
    if n < 17:
        return NOMS_UNITES[n]
    if n < 20:
        return "dix-" + NOMS_UNITES[n - 10]
    if n < 70:
        dizaines, unites = divmod(n, 10)
        if unites == 0:
            return NOMS_DIZAINES[dizaines]
        if unites == 1:
            return NOMS_DIZAINES[dizaines] + (f"-et-un" if rect else " et un")
        return NOMS_DIZAINES[dizaines] + "-" + NOMS_UNITES[unites]
    if n < 80:
        if n == 71:
            return "soixante-et-onze" if rect else "soixante et onze"
        return "soixante-" + ref(n - 60, rect)
    if n < 100:
        if n == 80:
            return "quatre-vingts"
        return "quatre-vingt-" + ref(n - 80, rect)
    centaines, reste = divmod(n, 100)
    tete = "cent" if centaines == 1 else NOMS_UNITES[centaines] + j + "cent" + ("" if reste else "s")
    return tete + (j + ref(reste, rect) if reste else "")


async def main():
    """Compare ce qu'écrivent et calculent les outils à la référence (nombres en lettres, heures, thermomètre, droite, conversions…) et imprime le JSON."""
    async with async_playwright() as playwright:
        navigateur = await playwright.chromium.launch(
            executable_path=CHEMIN_CHROMIUM, args=["--allow-file-access-from-files"]
        )
        contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
        # les noms de la vitrine (enLettres, Chrono…) lisibles tels quels, comme dans les scénarios (tests/commun.py)
        await contexte.add_init_script(VITRINE)
        page = await contexte.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await page.goto("file://" + html + "?demo&t=2026-11-05T09:20")
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.wait_for_timeout(1500)
        if await page.locator("#btnStart").is_visible():
            await page.click("#btnStart")
            await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(800)
        page_evaluer = page.evaluate
        resultats = {}
        # 1. nombres en lettres 0..999
        code = await page_evaluer("Array.from({length:1000}, (_, n) => enLettres(n))")
        resultats["enLettres_ecarts_traditionnelle"] = [(n, code[n], ref(n)) for n in range(1000) if code[n] != ref(n)][
            :10
        ]
        resultats["enLettres_ecarts_rectifiee_nb"] = sum(1 for n in range(1000) if code[n] != ref(n, True))
        resultats["enLettres_ecarts_rectifiee_ex"] = [
            (n, code[n], ref(n, True)) for n in (21, 31, 71, 101, 135, 200, 635, 999)
        ]
        resultats["enLettres_1000_et_plus"] = await page_evaluer(
            "[1000, 1500, 2026].map(n => n + ' → ' + enLettres(n))"
        )
        resultats["nombreEnLettres"] = await page_evaluer(
            "[1000, 1080, 80000, 180000, 200000, 201000, 1000000, 2000000, 80000000, 200000000, 1000000000, 1234567].map(n => n + ' → ' + nombreEnLettres(n))"
        )
        # 2. heures
        resultats["heures_suspectes"] = await page_evaluer(
            """(() => { const out = []; const p = Store.get('prefs'); p.horloge = {...(p.horloge||{}), pres:'ce1'}; Store.set('prefs', p);
          for (let h = 0; h < 24; h++) for (const m of [0, 15, 30, 40, 45]) { const e = Horloge.ecrit(h, m).mots; if (/(midi|minuit) moins.*(du matin|du soir|de l'après-midi)/.test(e)) out.push(h + ':' + m + ' → ' + e); }
          return out; })()"""
        )
        resultats["heures_exemples"] = await page_evaluer(
            "[[0,0],[0,30],[1,0],[11,45],[12,30],[13,0],[21,5],[23,45]].map(([h,m]) => h + ':' + m + ' → ' + heureEnLettres(h,m) + ' | 24 h : ' + h24EnLettres(h,m))"
        )
        resultats["horloge_cp"] = await page_evaluer(
            """(() => { const p = Store.get('prefs'); p.horloge = {...(p.horloge||{}), pres:'cp', quarts:false}; Store.set('prefs', p);
          let sup12 = 0, nonEntieres = 0; const N = 400; for (let i = 0; i < N; i++){ Horloge.hasard(); if (Horloge.h > 12) sup12++; if (Horloge.minute) nonEntieres++; }
          return {preset:PRES_HORLOGE.cp.nom, pas:Horloge.pas(), tirages:N, heures_sup_12:sup12, heures_non_entieres:nonEntieres}; })()"""
        )
        # 3. thermomètre
        resultats["thermo_mots"] = await page_evaluer(
            "[0, 1, 1.5, 2, -1, -0.5, 37.5, 100].map(v => v + ' → ' + Thermometre.mots(v))"
        )
        resultats["thermo_ecritures_pendant_glisser"] = await page_evaluer(
            """(async () => { Thermometre.ouvrir(); await new Promise(r => setTimeout(r, 300));
          let n = 0; const s0 = Store.set; Store.set = function(k, v){ if (k === 'prefs') n++; return s0.call(this, k, v); };
          const s = document.querySelector('#thermometreDessinSvg'), r = s.getBoundingClientRect(), x = r.left + r.width * .45;
          const ev = (t, y) => s.dispatchEvent(new PointerEvent(t, {clientX:x, clientY:y, bubbles:true, pointerId:1}));
          ev('pointerdown', r.top + r.height * .8); for (let i = 0; i <= 60; i++) ev('pointermove', r.top + r.height * (.8 - i * .01)); ev('pointerup', r.top + r.height * .2);
          Store.set = s0; Panneaux.fermer('thermometre'); return {mouvements:61, ecritures_prefs:n}; })()"""
        )
        # 4. droite graduée : zoom depuis un pas absent de la liste
        resultats["droite_zoom"] = await page_evaluer(
            """(async () => { const p = Store.get('prefs'); p.droite = {debut:0, pas:25, nb:20, nombres:'tous', mode:'zoom'}; Store.set('prefs', p);
          Droite.pile = []; Droite.ouvrir(); await new Promise(r => setTimeout(r, 300)); Droite.clic(2); await new Promise(r => setTimeout(r, 200));
          const a = {pas_reel:Droite.prefs().pas, pas_affiche:document.querySelector('#droitePas').selectedOptions[0]?.textContent};
          const t0 = document.querySelectorAll('.toast').length; Droite.regler(x => x.mode = 'zoom'); Droite.clic(1); await new Promise(r => setTimeout(r, 200));
          a.second_zoom = Droite.prefs().pas; a.toast = [...document.querySelectorAll('.toast')].slice(t0).map(t => t.textContent.trim()).join(' / ');
          Droite.pile = []; const q2 = Store.get('prefs'); q2.droite = {debut:0, pas:1, nb:20, nombres:'tous', mode:'nombres'}; Store.set('prefs', q2); Panneaux.fermer('droite'); return a; })()"""
        )
        # 5. conversion
        resultats["conversion"] = await page_evaluer(
            """(async () => { const out = []; const essai = async (fam, nb, de, vers) => {
            const p = Store.get('prefs'); p.conversion = {fam}; Store.set('prefs', p); Conversion.lignes = null; Conversion.rangDepartChoisi = Conversion.rangArriveeChoisi = null;
            if (!document.querySelector('#p-conversion')) Conversion.ouvrir(); else Conversion.construire(); await new Promise(r => setTimeout(r, 150));
            const u = Conversion.unites().map(x => x.n), b = Conversion.corps; Conversion.vider(); Conversion.rendreTab();
            b.querySelector('#conversionNombre').value = nb; b.querySelector('#conversionUniteDepart').value = u.indexOf(de); b.querySelector('#conversionUniteArrivee').value = u.indexOf(vers); Conversion.derniereRangee = null; Conversion.convertir();
            out.push(b.querySelector('#conversionResultat').textContent.trim()); };
          await essai('long', '3,25', 'm', 'cm'); await essai('long', '3,25', 'm', 'km'); await essai('masse', '1,5', 'kg', 'g'); await essai('masse', '2', 't', 'kg');
          await essai('cont', '75', 'cL', 'L'); await essai('tout', '4', 'kg', 'g'); await essai('tout', '4', 'kg', 'm');
          Panneaux.fermer('conversion'); return out; })()"""
        )
        # 6. fractions
        resultats["fractions"] = await page_evaluer(
            "[[1,2],[3,2],[1,3],[3,4],[0,4],[5,6],[7,10],[35,100],[1250,1000]].map(([n,d]) => n + '/' + d + ' → ' + fractionLettres(n,d))"
        )
        # 7. monnaie
        resultats["monnaie"] = await page_evaluer(
            """(() => { const p = Store.get('prefs'); p.monnaie = {centimes:false, total:true}; Store.set('prefs', p);
          const out = {}; out.pieces_sans_centimes = Monnaie.dispo().map(x => Monnaie.nomV(x.v));
          out.decompositions = [48, 56, 99, 2].map(e => e + ' € → ' + Monnaie.decomposer(e * 100).map(v => Monnaie.nomV(v)).join(' + '));
          const prix = new Set(); for (let i = 0; i < 300; i++){ Monnaie.prefs().centimes = false; const v = (2 + Math.floor(Math.random() * 49)); prix.add(v); }
          out.prix_sans_centimes = 'de 2 € à 50 € (code : (2 + hasard × 49) × 100)';
          return out; })()"""
        )
        # 8. balance : message en mode « égalités »
        resultats["balance"] = await page_evaluer(
            """(async () => { const p = Store.get('prefs'); p.balance = {mode:'nombres', totaux:true}; Store.set('prefs', p); Balance.g = []; Balance.d = []; Balance.ouvrir(); await new Promise(r => setTimeout(r, 200));
          Balance.cote = 'g'; Balance.poser({t:'n', v:5, lab:'5'}); Balance.cote = 'd'; Balance.poser({t:'n', v:2, lab:'2'}); Balance.poser({t:'n', v:2, lab:'2'}); Balance.poser({t:'n', v:1, lab:'1'});
          const m = document.querySelector('#balMsg').textContent; Panneaux.fermer('balance'); const q2 = Store.get('prefs'); q2.balance = {mode:'masses', totaux:true}; Store.set('prefs', q2); return m; })()"""
        )
        # 9. tableau des nombres : dès 1, jusqu'à 99
        resultats["tabnombres"] = await page_evaluer(
            """(() => { const p = Store.get('prefs'); p.tabNombres = {max:99, debut:1}; Store.set('prefs', p); const L = TabNombres.lignes(); const der = L.at(-1);
          const r = {derniere_ligne:der.map(x => x ?? '·').join(' '), contient_100:TabNombres.nombres().includes(100)}; p.tabNombres = {max:99, debut:0}; Store.set('prefs', p); return r; })()"""
        )
        # 10. espace : chronomètre et flash de la table de multiplication ouverts ensemble
        await page_evaluer("Chrono.raz(); Chrono.ouvrir(); TableMult.ouvrir(), 0")
        await page.wait_for_timeout(300)
        await page_evaluer("TableMult.flash(), 0")
        await page.wait_for_timeout(100)
        await page.mouse.click(5, 300)
        await page.keyboard.press(" ")
        await page.wait_for_timeout(200)
        resultats["espace_chrono_et_flash"] = await page_evaluer(
            "({chrono_demarre:Chrono.marche, flash_reponse_montree:TableMult.montre})"
        )
        await page_evaluer(
            "Chrono.raz(); TableMult.question = null; Panneaux.fermer('chrono'); Panneaux.fermer('multiplication'), 0"
        )
        # 11. minuteur : durée minimale
        resultats["minuteur_min"] = await page_evaluer(
            "(() => { Minuteur.regler(30000); const r = Minuteur.total; Minuteur.regler(5*60000); return r + ' ms pour 30 s demandées'; })()"
        )
        resultats["erreurs"] = errs
        print(json.dumps(resultats, ensure_ascii=False, indent=1))
        await navigateur.close()


asyncio.run(main())
