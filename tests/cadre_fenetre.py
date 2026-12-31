"""Cadre de la fenêtre de l'application Windows (coeur/cadre-fenetre.js, 17 novembre 2026), simulé dans Chromium :
faux window.__TAURI__ (dossier et fenêtre). Coquille sans barre de titre (isDecorated faux) : trois pastilles au bout de
la barre de menus, déjà là sur l'écran « Commencer » ; Réduire, Agrandir / Restaurer (icône et nom qui suivent l'état),
Fermer ; la barre de menus déplace la fenêtre à la souris là où il n'y a rien à cliquer, jamais depuis un onglet, un
bouton ou la date, jamais au doigt ; double-clic : agrandir ; avant « Commencer », la bande du haut déplace la fenêtre ;
plein écran : plus de pastilles ; la barre garde sa place (rien sous les pastilles). Coquille d'avant (barre de titre
de Windows) et navigateur : aucune pastille. Édition Classe seulement (l'application est construite avec elle)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

FAUX_TAURI = r"""
(() => {
  const DECO = %s;
  window.__fen = [];
  const etat = {max:true, plein:false};
  const note = x => window.__fen.push(x);
  const fs = {"C:/Drive/Glacis":{d:1}, "C:/Drive/Glacis/reglages":{d:1}};
  window.__etatFen = etat;
  window.__TAURI__ = {
    core:{invoke: async (cmd, a, o) => {
      switch (cmd){
        case "dossier_retenu": return "C:/Drive/Glacis";
        case "infos": { const e = fs[a.chemin]; return e ? {dossier:!!e.d, taille:0, modif:1730000000000} : null; }
        case "lister": return Object.keys(fs).filter(k => k.startsWith(a.chemin + "/") && !k.slice(a.chemin.length + 1).includes("/")).map(k => ({nom:k.slice(a.chemin.length + 1), dossier:!!fs[k].d}));
        case "lire": throw "fichier introuvable";
        case "ecrire": fs[decodeURIComponent(o.headers.chemin)] = {f:1}; return null;
        case "creer_dossier": fs[a.chemin] = {d:1}; return null;
        case "plein_ecran": { const avant = etat.plein; etat.plein = a.etat ?? !avant; dispatchEvent(new Event("resize")); return avant; }
        default: return null;
      }}},
    window:{getCurrentWindow: () => ({
      isDecorated: async () => DECO,
      isMaximized: async () => etat.max,
      isFullscreen: async () => etat.plein,
      minimize: async () => note("reduire"),
      toggleMaximize: async () => { note("agrandir"); etat.max = !etat.max; dispatchEvent(new Event("resize")); },
      close: async () => note("fermer"),
      startDragging: async () => note("deplacer"),
    })},
  };
})();
"""


async def page(navigateur, deco):
    """Ouvre la page de l'appli (application Windows simulée, avec ou sans décoration) ; rend le contexte, la page et les erreurs."""
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    await contexte.add_init_script(FAUX_TAURI % ("true" if deco else "false"))
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    await onglet.goto(url() + "?t=2026-11-05T10:20")
    await onglet.wait_for_function("document.querySelector('#btnStart')?.onclick !== null")
    await onglet.wait_for_timeout(500)
    return contexte, onglet, erreurs


async def controler_pastilles_sur_commencer(onglet):
    """Sur l'écran « Commencer », les pastilles sont au-dessus de l'accueil et la bande du haut déplace la fenêtre."""
    resultat = await onglet.evaluate(
        "[CadreFenetre.actif, document.documentElement.classList.contains('sansCadre'), document.querySelectorAll('#cadreFenetreBoutons [data-action-cadre]').length]"
    )
    assert resultat == [True, True, 3], f"pastilles : {resultat}"
    # sur l'écran « Commencer » : visibles, au-dessus de l'accueil, et la bande du haut déplace la fenêtre
    vis = await onglet.evaluate(
        """(() => { const r = document.querySelector('#cadreFenetreBoutons [data-action-cadre=fermer]').getBoundingClientRect();
              return [r.width > 10, document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[data-action-cadre]')?.dataset.actionCadre, Math.round(innerWidth - r.right) < 30]; })()"""
    )
    assert vis == [True, "fermer", True], f"pastilles sur l'écran Commencer : {vis}"
    await onglet.mouse.move(300, 8)
    await onglet.mouse.down()
    await onglet.mouse.up()
    assert await onglet.evaluate("__fen") == ["deplacer"], (
        f"bande du haut avant Commencer : {await onglet.evaluate('__fen')}"
    )
    await onglet.mouse.move(683, 384)
    await onglet.mouse.down()
    await onglet.mouse.up()
    assert await onglet.evaluate("__fen") == ["deplacer"], "le milieu de l'écran Commencer ne déplace pas la fenêtre"
    await onglet.evaluate("__fen.length = 0")
    await onglet.click("#btnStart")
    await onglet.locator("#start").wait_for(state="hidden")
    await onglet.wait_for_timeout(1000)
    await onglet.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    # agrandie au départ : « Restaurer »
    resultat = await onglet.evaluate(
        "[document.documentElement.classList.contains('fenetreAgrandie'), document.querySelector('#cadreFenetreBoutons [data-action-cadre=agrandir]').title, getComputedStyle(document.querySelector('#cadreFenetreBoutons .cadreIconeRestaurer')).display]"
    )
    assert resultat == [True, "Restaurer", "block"], f"fenêtre agrandie : {resultat}"
    # chaque pastille a sa couleur, la même que dans les fenêtres de Glacis
    couleurs = await onglet.evaluate(
        """[...document.querySelectorAll('#cadreFenetreBoutons [data-action-cadre]')].map(bouton => {
          const temoin = document.body.appendChild(document.createElement('i')), nom = bouton.dataset.actionCadre;
          temoin.style.background = `var(--rf-${nom})`;
          const pareilles = getComputedStyle(bouton).backgroundColor === getComputedStyle(temoin).backgroundColor;
          temoin.remove();
          return [nom, pareilles];
        })"""
    )
    assert couleurs == [["reduire", True], ["agrandir", True], ["fermer", True]], f"couleurs : {couleurs}"
    # les trois pastilles
    for commande in ("reduire", "agrandir", "fermer"):
        await onglet.click(f"#cadreFenetreBoutons [data-action-cadre={commande}]")
    await onglet.wait_for_timeout(100)
    assert await onglet.evaluate("__fen") == [
        "reduire",
        "agrandir",
        "fermer",
    ], f"pastilles : {await onglet.evaluate('__fen')}"
    resultat = await onglet.evaluate(
        "[document.documentElement.classList.contains('fenetreAgrandie'), document.querySelector('#cadreFenetreBoutons [data-action-cadre=agrandir]').title]"
    )
    assert resultat == [False, "Agrandir"], f"après Restaurer : {resultat}"


async def controler_poignee_de_la_barre(onglet):
    """La barre laisse la place aux pastilles ; sa poignée déplace la fenêtre à un endroit libre, jamais sur un bouton, la date ou un onglet."""
    # rien de la barre sous les pastilles : la barre leur laisse la place
    resultat = await onglet.evaluate(
        """(() => { const g = document.querySelector('#cadreFenetreBoutons').getBoundingClientRect().left;
              return [...document.querySelectorAll('#top > *')].filter(x => x.offsetWidth && getComputedStyle(x).visibility !== 'hidden').every(x => x.getBoundingClientRect().right <= g + 1); })()"""
    )
    assert resultat is True, "un élément de la barre passe sous les pastilles"
    # poignée : la barre à un endroit libre déplace ; un bouton, la date, un onglet, jamais ; double-clic : agrandir
    await onglet.evaluate("__fen.length = 0")
    libre = await onglet.evaluate(
        """(() => { const t = document.querySelector('#top').getBoundingClientRect(), g = document.querySelector('#barreGauche').getBoundingClientRect();
              return [Math.round(g.right - 20), Math.round(t.top + t.height / 2)]; })()"""
    )
    cible = await onglet.evaluate(
        f"document.elementFromPoint({libre[0]}, {libre[1]})?.id || document.elementFromPoint({libre[0]}, {libre[1]})?.className"
    )
    await onglet.mouse.move(*libre)
    await onglet.mouse.down()
    await onglet.mouse.up()
    assert await onglet.evaluate("__fen") == ["deplacer"], f"barre libre ({cible}) : {await onglet.evaluate('__fen')}"
    await onglet.mouse.dblclick(*libre)
    assert (await onglet.evaluate("__fen"))[-1] == "agrandir", f"double-clic : {await onglet.evaluate('__fen')}"
    await onglet.evaluate("__fen.length = 0")
    for sel in ("#chipDocs", "#date", "#chipRappel"):
        await onglet.click(sel)
        await onglet.keyboard.press("Escape")
        await onglet.wait_for_timeout(150)
    await onglet.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    assert await onglet.evaluate("__fen") == [], (
        f"un bouton de la barre a déplacé la fenêtre : {await onglet.evaluate('__fen')}"
    )
    await onglet.evaluate(
        "vue !== 'tab' && document.querySelector('[data-valeur-option=tab], [data-vue=tab]')?.click()"
    )
    await onglet.evaluate("typeof montrerVue === 'function' && montrerVue('tab')")
    await onglet.wait_for_timeout(500)
    ong = onglet.locator("#top .rangeeDeBarre .ongletSegmente").first
    if await ong.count():
        await ong.click()
        await onglet.wait_for_timeout(150)
        assert await onglet.evaluate("__fen") == [], "un onglet de la barre a déplacé la fenêtre"
    # au doigt : jamais
    await onglet.evaluate(
        """(() => { const g = document.querySelector('#barreGauche').getBoundingClientRect(), t = document.querySelector('#top');
              const o = {bubbles:true, button:0, clientX:g.right - 20, clientY:10};
              t.dispatchEvent(new PointerEvent('pointerdown', {...o, pointerType:'touch'})); t.dispatchEvent(new MouseEvent('mousedown', {...o, detail:1})); })()"""
    )
    assert await onglet.evaluate("__fen") == [], "le doigt a déplacé la fenêtre"


async def controler_plein_ecran(navigateur, erreurs, contexte, onglet):
    """En plein écran, plus de pastilles : la barre reprend sa place."""
    # plein écran : plus de pastilles, la barre reprend sa place
    await onglet.evaluate("AppliBureau.pleinEcran(true)")
    await onglet.wait_for_timeout(200)
    resultat = await onglet.evaluate(
        "[document.documentElement.classList.contains('fenetrePleinEcran'), getComputedStyle(document.querySelector('#cadreFenetreBoutons')).display]"
    )
    assert resultat == [True, "none"], f"plein écran : {resultat}"
    await onglet.evaluate("AppliBureau.pleinEcran(false)")
    await onglet.wait_for_timeout(200)
    assert (
        await onglet.evaluate("getComputedStyle(document.querySelector('#cadreFenetreBoutons')).display") == "flex"
    ), "pastilles revenues après le plein écran"
    # signes au survol
    await onglet.hover("#cadreFenetreBoutons [data-action-cadre=reduire]")
    await onglet.wait_for_timeout(50)
    assert (
        await onglet.evaluate(
            "getComputedStyle(document.querySelector('#cadreFenetreBoutons [data-action-cadre=reduire] svg')).opacity"
        )
        == "1"
    ), "signe des pastilles au survol"
    assert not erreurs, erreurs
    await onglet.screenshot(path="/tmp/cadre_fenetre.png", clip={"x": 766, "y": 0, "width": 600, "height": 60})
    await contexte.close()
    print("cadre de la fenêtre : pastilles, poignée, double-clic, plein écran vérifiés", flush=True)

    # ----- coquille d'avant (barre de titre de Windows) : rien ne change
    contexte, onglet, erreurs = await page(navigateur, True)
    resultat = await onglet.evaluate(
        "[CadreFenetre.actif, document.documentElement.classList.contains('sansCadre'), !!document.querySelector('#cadreFenetreBoutons')]"
    )
    assert resultat == [False, False, False] and not erreurs, f"coquille avec barre de titre : {resultat} {erreurs}"
    await contexte.close()
    # ----- navigateur : rien ne change
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    onglet = await contexte.new_page()
    await onglet.goto(url() + "?t=2026-11-05T10:20")
    await onglet.wait_for_timeout(500)
    resultat = await onglet.evaluate("[CadreFenetre.actif, !!document.querySelector('#cadreFenetreBoutons')]")
    assert resultat == [False, False], f"navigateur : {resultat}"
    await contexte.close()
    print("cadre de la fenêtre : coquille d'avant et navigateur inchangés", flush=True)


async def main():
    """Lance le navigateur et vérifie les boutons du cadre de la fenêtre, avec puis sans décoration d'application (Tauri simulé)."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            # ----- coquille sans barre de titre
            contexte, onglet, erreurs = await page(navigateur, False)
            await controler_pastilles_sur_commencer(onglet)
            await controler_poignee_de_la_barre(onglet)
            await controler_plein_ecran(navigateur, erreurs, contexte, onglet)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
