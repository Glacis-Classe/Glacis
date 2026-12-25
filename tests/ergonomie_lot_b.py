"""Audit d'ergonomie, suite du style « verre » : fenêtres en verre dense (même recette que
l'assistant ; opaques en mode léger et en projection contrastée) ; deux gabarits de boutons de fenêtre (agrandir + fermer,
réduire + fermer) et action propre à gauche du titre ; texte de la barre de menus (foncé, clair sur un thème sombre, voile
si besoin) ; nom des tuiles du dock épinglé (seulement s'il tient en hauteur) ; anneau de focus unique ; étiquette de survol
des boutons-pictogrammes (title mis de côté puis rendu, suivi d'un changement de title) ; plus de lecteur audio ; activités
passées moins estompées. Deux tailles et édition remplaçant. Les cibles de la barre sont dans refonte_navigation."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

PACK = {
    "format": "ma-classe-themes",
    "nom": "Essai lot B",
    "themes": {
        "nuit": {
            "nom": "Nuit",
            "bg": "#1d3d52",
            "accent": "#1f4a62",
            "soft": "#e6eef2",
            "motif": "#9fb6c4",
            "style": {"entete": "#17384c", "texteEntete": "#ffffff", "barre": "#16344a"},
        },
        "sombre": {
            "nom": "Sombre",
            "bg": "#27324a",
            "accent": "#f0b429",
            "soft": "#3a4866",
            "motif": "#101726",
        },  # accent clair en haut à droite : voile,
        "foret": {"nom": "Forêt", "bg": "#dfeee0", "accent": "#1f6b3c", "soft": "#cfe6d4", "motif": "#1f6b3c"},
    },
}


async def page(navigateur, largeur, hauteur, remp=False):
    """Ouvre la page à la taille voulue et rend l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await onglet.goto((url("Glacis - Remplaçant.html", "remplacant") if remp else url()) + "?demo&t=2026-11-05T09:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await onglet.wait_for_timeout(600)
    if await onglet.locator("#btnStart").is_visible():  # le mode démonstration démarre parfois tout seul
        await onglet.click("#btnStart")
    await onglet.wait_for_function("typeof demarre !== 'undefined' && demarre")
    await onglet.wait_for_timeout(700)
    await onglet.evaluate(
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle,.toast').forEach(e => e.remove()); Panneaux.fermer('remp'); try { localStorage.removeItem(Navigation.CLE); } catch {} Navigation.appliquer(); afficherVue('journee'); document.activeElement?.blur()"
    )
    await onglet.wait_for_timeout(300)
    return onglet, errs


FERMER = "[...document.querySelectorAll('.panel[id^=panneau-]')].forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }), 0"
ALPHA = "(s => { const m = getComputedStyle(document.querySelector(s)).backgroundColor.match(/[\\d.]+/g); return m.length > 3 ? +m[3] : 1; })"


async def verifier_les_fenetres_en_verre_dense(evaluer, onglet, etiquette):
    """Vérifie les fenêtres en verre dense (même recette que l'assistant), opaques en mode léger."""
    # ---------- fenêtres : verre dense, même recette que l'assistant ; opaques en mode léger et en projection ----------
    await evaluer("document.querySelector('#side [data-act=reglages]').click()")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        f"[{ALPHA}('#panneau-reglages'), getComputedStyle(document.querySelector('#panneau-reglages')).backdropFilter, getComputedStyle(document.body).getPropertyValue('--vr-flou').trim(), getComputedStyle(document.querySelector('#panneau-reglages .small')).color]"
    )
    verifier(
        resultat[0] >= 0.8 and resultat[1] == resultat[2] and resultat[3] == "rgb(89, 101, 117)",
        f"{etiquette} fenêtre en verre dense, flou commun, texte d'aide foncé : {resultat}",
    )
    await evaluer("Assistant.ouvrir()")
    await onglet.wait_for_timeout(500)
    alpha_volet = await evaluer(f"{ALPHA}('.assistantVolet')")
    verifier(
        abs(alpha_volet - resultat[0]) < 0.01,
        f"{etiquette} l'assistant et les fenêtres ont la même densité : {alpha_volet} / {resultat[0]}",
    )
    await evaluer("Assistant.fermer?.(); document.body.classList.add('leger')")
    resultat = await evaluer(
        f"[{ALPHA}('#panneau-reglages'), getComputedStyle(document.querySelector('#panneau-reglages')).backdropFilter]"
    )
    verifier(resultat == [1, "none"], f"{etiquette} mode léger : fenêtre opaque, sans flou : {resultat}")
    await evaluer("document.body.classList.remove('leger'); document.body.classList.add('projectionContrastee')")
    resultat = await evaluer(
        f"[{ALPHA}('#panneau-reglages'), getComputedStyle(document.querySelector('#panneau-reglages')).backdropFilter]"
    )
    verifier(resultat == [1, "none"], f"{etiquette} projection contrastée : fenêtre opaque, sans flou : {resultat}")
    await evaluer("document.body.classList.remove('projectionContrastee')")


async def verifier_les_boutons_de_fenetre(evaluer, onglet, etiquette):
    """Vérifie les deux gabarits de boutons de fenêtre et l'action propre à gauche du titre."""
    # ---------- boutons de fenêtre : deux gabarits, action propre à gauche du titre ----------
    BOUTONS = """id => { const p = document.querySelector('#panneau-' + id); if (!p) return null; const h = p.querySelector('.panneauEntete'), pt = h.querySelector('.titreDuPanneau');
      const k = x => x.matches('[title="Fermer"]') ? 'fermer' : x.matches('[title^="Agrandir"]') ? 'agrandir' : x.classList.contains('boutonReduirePanneau') ? 'reduire' : x.classList.contains('boutonEnTetePanneau') ? 'action' : x.classList.contains('panneauAide') ? 'aide' : x.classList.contains('boutonReglagesPanneau') ? 'reglages' : '?';
      const bs = [...h.children].filter(x => x.tagName === 'BUTTON'); return [bs.filter(x => x.getBoundingClientRect().left > pt.getBoundingClientRect().left).map(k), bs.filter(x => x.getBoundingClientRect().right <= pt.getBoundingClientRect().left + 1).map(k)]; }"""
    for id, ouvrir in [
        ("reglages", None),
        ("outils", "Outils.ouvrir()"),
        ("rappels", "document.querySelector('#chipRappel').click()"),
        ("cantine", "Cantine.ouvrir?.() ?? document.querySelector('#chipCantine').click()"),
        ("documents", "Docs.ouvrirPanneau()"),
        ("tirage", "Tirage.ouvrir()"),
    ]:
        if ouvrir:
            await evaluer(FERMER)
            await evaluer(ouvrir + ", 0")
            await onglet.wait_for_timeout(600)
        resultat = await evaluer(BOUTONS, id)
        # la boîte à outils est un tiroir (20 novembre 2026) : ni agrandi ni déplacé, seulement fermé
        verifier(
            resultat
            == (
                [["fermer"], ["action", "action"]]
                if id == "outils"
                else (
                    [["agrandir", "fermer", "aide"], ["reglages"]]
                    if id == "tirage"
                    else (
                        [["agrandir", "fermer", "aide"], []]
                        if id in ("reglages", "cantine")
                        else [["agrandir", "fermer"], []]
                    )
                )
            ),
            f"{etiquette} {id} : agrandir puis fermer à droite (tiroir de la boîte à outils : fermer seul ; Élèves, Réglages et Cantine : le « ? » en plus, et l'écrou ⚙ masqué en mode Tirage, lots H1 et H2), actions à gauche (boîte à outils : choisir, garder ouverte) : {resultat}",
        )
    await evaluer(FERMER)
    await evaluer("OUTILS.find(o => o.id === 'horloge').ouvrir(), 0")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(BOUTONS, "horloge")
    return resultat


async def verifier_l_horloge_dans_le_gabarit(resultat, etiquette, evaluer, onglet):
    """Vérifie que l'horloge est dans le gabarit, avec l'écrou des réglages et le « ? »."""
    # l'horloge est dans le gabarit (l'écrou ⚙ des réglages et le « ? » s'ajoutent aux pastilles)
    verifier(
        resultat == [["reduire", "fermer", "reglages", "aide"], []],
        f"{etiquette} fenêtre d'outil : réduire puis fermer, avec l'écrou et le « ? » du gabarit : {resultat}",
    )
    await evaluer(FERMER)
    await evaluer("document.querySelector('#chipRappel').click()")
    await onglet.wait_for_timeout(500)
    await onglet.click('#panneau-rappels .panneauEntete button[title^="Agrandir"]')
    await onglet.wait_for_timeout(300)
    resultat = await evaluer(
        "(() => { const p = document.querySelector('#panneau-rappels'), r = p.getBoundingClientRect(); return [p.classList.contains('grand'), r.width > innerWidth * .7, r.right <= innerWidth]; })()"
    )
    verifier(resultat == [True, True, True], f"{etiquette} Rappels s'agrandit : {resultat}")
    await evaluer(FERMER)

    # ---------- barre de menus : nom de l'écran en texte principal ; activités passées lisibles ; icône du lecteur audio ----------
    resultat = await evaluer(
        "[getComputedStyle(document.querySelector('#barreTitre span')).color, document.body.classList.contains('barreTexteClair'), document.body.classList.contains('barreVoile'), getComputedStyle(document.querySelector('#rows .terminee .titreDActivite')).color]"
    )
    verifier(
        resultat == ["rgb(32, 43, 55)", False, False, "rgb(89, 101, 117)"],
        f"{etiquette} thème d'origine : texte foncé, ni clair ni voile ; activité passée en gris, sans transparence : {resultat}",
    )
    resultat = await evaluer(
        "[!!document.querySelector('#audioChoisir'), document.querySelector('#chipDocs svg').innerHTML.length > 20]"
    )
    verifier(resultat == [False, True], f"{etiquette} plus de lecteur audio (retiré le 15 novembre 2026) : {resultat}")


async def verifier_le_dock(evaluer, etiquette, onglet, largeur, hauteur):
    """Vérifie le dock : tuiles seules, ou nom sous chaque tuile quand il est épinglé."""
    # ---------- dock : tuiles seules ; épinglé : le nom sous chaque tuile, sans recouvrir l'écran ----------
    resultat = await evaluer(
        "[document.body.classList.contains('navNoms'), getComputedStyle(document.querySelector('#side .boutonLateral')).fontSize]"
    )
    verifier(resultat == [False, "0px"], f"{etiquette} dock non épinglé : tuiles seules : {resultat}")
    await evaluer("Navigation.basculerEpingle()")
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        """(() => { const s = document.querySelector('#side').getBoundingClientRect(), v = document.querySelector('#vueJournee').getBoundingClientRect(), b = document.querySelector('#side .boutonLateral[data-act=preparer]');
      return [document.body.classList.contains('navNoms'), parseFloat(getComputedStyle(b).fontSize) >= 12, b.innerText.trim(), s.top >= document.querySelector('#top').offsetHeight - 1 && s.bottom <= innerHeight, s.right <= innerWidth, v.right <= s.left + 1,
        getComputedStyle(b, '::before').content]; })()"""
    )
    verifier(
        resultat == [True, True, "Préparer", True, True, True, '"Touche " attr(data-touche)']
        or resultat[:6] == [True, True, "Préparer", True, True, True]
        and "Touche" in resultat[6],
        f"{etiquette} dock épinglé : noms lisibles, dans l'écran, sans recouvrir la page : {resultat}",
    )
    await onglet.set_viewport_size({"width": largeur, "height": 330})
    await onglet.wait_for_timeout(
        300
    )  # 430 avant le 20 novembre 2026 : le dock a deux tuiles de moins (plus de « derniers ouverts »)
    verifier(
        await evaluer("!document.body.classList.contains('navNoms')"),
        f"{etiquette} écran trop bas : le dock garde ses tuiles seules",
    )
    await onglet.set_viewport_size({"width": largeur, "height": hauteur})
    await onglet.wait_for_timeout(300)
    verifier(
        await evaluer("document.body.classList.contains('navNoms')"),
        f"{etiquette} retour à la bonne hauteur : les noms reviennent",
    )
    await evaluer("Navigation.basculerEpingle()")
    await onglet.wait_for_timeout(300)


async def verifier_l_anneau_de_focus(evaluer, onglet, etiquette, largeur, hauteur):
    """Vérifie qu'il n'y a qu'un seul anneau de focus, et l'étiquette des Documents."""
    # ---------- un seul anneau de focus ----------
    for commande in ["afficherVue('journee')", "Preparer.ouvrir('jour')", "afficherVue('tab')"]:
        await evaluer(commande)
        await onglet.wait_for_timeout(400)
        await evaluer("document.activeElement?.blur()")
        vus = set()
        for i in range(16):
            await onglet.keyboard.press("Tab")
            x = await evaluer(
                "(() => { const e = document.activeElement; if (!e || !e.matches('button,[role=button],a[href],summary')) return null; const s = getComputedStyle(e); return s.outlineWidth + ' ' + s.outlineStyle + ' ' + s.outlineColor; })()"
            )
            if x:
                vus.add(x)
        verifier(vus == {"3px solid rgb(47, 111, 214)"}, f"{etiquette} {commande} : un seul anneau de focus : {vus}")
    await evaluer("afficherVue('journee'); document.activeElement?.blur()")
    await onglet.wait_for_timeout(300)

    # ---------- étiquettes de survol des boutons-pictogrammes ----------
    etiquette_documents = await evaluer("document.querySelector('#chipDocs').title")
    await onglet.hover("#chipDocs")
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        "[document.querySelector('.bulleEtiquette')?.textContent, document.querySelector('#chipDocs').hasAttribute('title'), !!document.querySelector('#chipDocs').getAttribute('aria-label')]"
    )
    verifier(
        resultat == [etiquette_documents, False, True],
        f"{etiquette} étiquette des Documents, title mis de côté : {resultat}",
    )
    await evaluer("document.querySelector('#chipDocs').title = 'Nouveau nom'")
    await onglet.wait_for_timeout(100)
    resultat = await evaluer(
        "[document.querySelector('.bulleEtiquette')?.textContent, document.querySelector('#chipDocs').hasAttribute('title')]"
    )
    verifier(resultat == ["Nouveau nom", False], f"{etiquette} l'étiquette suit un changement de title : {resultat}")
    await onglet.mouse.move(largeur / 2, hauteur / 2)
    await onglet.wait_for_timeout(200)
    resultat = await evaluer("[!!document.querySelector('.bulleEtiquette'), document.querySelector('#chipDocs').title]")
    verifier(
        resultat == [False, "Nouveau nom"], f"{etiquette} à la sortie, plus d'étiquette et le title rendu : {resultat}"
    )
    await evaluer("t => { document.querySelector('#chipDocs').title = t; }", etiquette_documents)
    await onglet.hover("#nowBtns .btn.actionPrincipale")
    await onglet.wait_for_timeout(600)
    verifier(
        not await evaluer("!!document.querySelector('.bulleEtiquette')"),
        f"{etiquette} pas d'étiquette pour un bouton qui a un texte",
    )
    await evaluer("Tirage.ouvrir()")
    await onglet.wait_for_timeout(500)
    await onglet.hover('#panneau-tirage .panneauEntete button[title="Fermer"]')
    await onglet.wait_for_timeout(600)
    resultat = await evaluer(
        "[!!document.querySelector('.bulleEtiquette'), document.querySelector('#panneau-tirage .panneauEntete button[title=\"Fermer\"]') !== null]"
    )
    verifier(resultat == [False, True], f"{etiquette} les pastilles de fenêtre gardent leur title : {resultat}")
    await evaluer(FERMER)
    await onglet.mouse.move(largeur / 2, hauteur / 2)
    await evaluer("document.querySelector('#chipRappel').focus()")
    await onglet.keyboard.press("Tab")
    await onglet.wait_for_timeout(200)
    resultat = await evaluer(
        "[document.activeElement.id, document.querySelector('.bulleEtiquette')?.textContent.length > 3]"
    )
    verifier(resultat[1] is True, f"{etiquette} au clavier, l'étiquette vient avec le focus : {resultat}")
    await evaluer("document.activeElement.blur()")
    await onglet.wait_for_timeout(100)
    verifier(
        not await evaluer("!!document.querySelector('.bulleEtiquette')"), f"{etiquette} l'étiquette part avec le focus"
    )


async def verifier_le_theme_importe(largeur, evaluer, onglet):
    """Vérifie le thème importé : texte clair et voile sur un fond sombre, voile clair si le fond est clair."""
    # ---------- thème importé : texte clair et voile sur un fond sombre ; voile clair si le motif est foncé ----------
    if largeur == 1920:
        lisible = await evaluer(
            "async p => { const f = new File([JSON.stringify(p)], 'lotb.json', {type:'application/json'}); return await Themes.importer([f]); }",
            PACK,
        )
        for theme, att in [
            ("nuit", [True, True, "rgb(255, 255, 255)"]),
            ("sombre", [True, True, "rgb(255, 255, 255)"]),
            ("foret", [False, True, "rgb(32, 43, 55)"]),
        ]:
            await evaluer(f"Themes.choisir('essai-lot-b/{theme}')")
            await onglet.wait_for_timeout(300)
            resultat = await evaluer(
                "[document.body.classList.contains('barreTexteClair'), document.body.classList.contains('barreVoile'), getComputedStyle(document.querySelector('#barreTitre span')).color]"
            )
            verifier(lisible and resultat == att, f"thème {theme} : texte de la barre et voile : {resultat}")
        await evaluer("afficherVue('tab')")
        await onglet.wait_for_timeout(400)
        await evaluer("Themes.choisir('essai-lot-b/nuit')")
        resultat = await evaluer(
            "[getComputedStyle(document.querySelector('#top .ongletSegmente:not(.on)')).color, getComputedStyle(document.querySelector('#top .boutonMenuDeBarre')).color]"
        )
        verifier(
            resultat == ["rgb(255, 255, 255)", "rgb(255, 255, 255)"],
            f"thème sombre : onglets et « Séances » en clair : {resultat}",
        )
        await evaluer("Themes.retirer('essai-lot-b'); Themes.choisir('glacis')")
        await onglet.wait_for_timeout(200)
        verifier(
            await evaluer(
                "!document.body.classList.contains('barreTexteClair') && !document.body.classList.contains('barreVoile')"
            ),
            "retour au thème d'origine : ni clair ni voile",
        )


async def classe(navigateur, largeur, hauteur):
    """Déroule les vérifications d'ergonomie à une taille d'écran donnée et rend les erreurs rencontrées."""
    onglet, errs = await page(navigateur, largeur, hauteur)
    evaluer = onglet.evaluate
    etiquette = f"{largeur} :"

    await verifier_les_fenetres_en_verre_dense(evaluer, onglet, etiquette)
    resultat = await verifier_les_boutons_de_fenetre(evaluer, onglet, etiquette)
    await verifier_l_horloge_dans_le_gabarit(resultat, etiquette, evaluer, onglet)
    await verifier_le_dock(evaluer, etiquette, onglet, largeur, hauteur)
    await verifier_l_anneau_de_focus(evaluer, onglet, etiquette, largeur, hauteur)
    await verifier_le_theme_importe(largeur, evaluer, onglet)
    return errs


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur et vérifie l'ergonomie aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        for largeur, hauteur in [(1920, 1080), (1366, 768)]:
            errs += await classe(navigateur, largeur, hauteur)
        await navigateur.close()
        print("erreurs:", errs or "aucune")


asyncio.run(main())
