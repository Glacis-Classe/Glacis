"""Audit d'ergonomie du 11 novembre 2026, lot A : Échap ferme la fenêtre du dessus, une seule à la fois (pas pendant une
saisie, un dialogue, l'assistant) et rend le focus au bouton qui l'avait ouverte ; raccourcis E (Préparer), S (Résultats),
G (Réglages), touche affichée dans la navigation (data-touche, aria-keyshortcuts) et aide des Réglages en grille ; rubrique
masquée sans raccourci (édition Remplaçant) ; la tête du robot ne recouvre plus Préparer ni Résultats ; trait « maintenant »
de l'emploi du temps derrière les activités ; bouton PDF de chaque bouton d'impression de Préparer repéré par
data-imprimer ; « Rétablir » dans Préparer (bouton, Ctrl+Y, Ctrl+Maj+Z ; un nouveau geste vide la pile). Deux tailles.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


async def page(navigateur, largeur, hauteur, remp=False):
    """Ouvre la page de l'appli à une taille d'écran (édition remplaçant au choix) ; rend la page et les erreurs."""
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
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle,.toast').forEach(e => e.remove()); Panneaux.fermer('remp'); afficherVue('journee'); document.activeElement?.blur()"
    )
    await onglet.wait_for_timeout(300)
    return onglet, errs


async def touche(onglet, k, attente=450):
    await onglet.evaluate("document.activeElement?.blur()")
    await onglet.keyboard.press(k)
    await onglet.wait_for_timeout(attente)


FEN = "[...document.querySelectorAll('.panel[id^=panneau-]:not(.reduit)')].filter(p => p.getClientRects().length).map(p => p.id)"


async def controler_echap_ferme_la_fenetre_du_dessus(largeur, onglet):
    """Échap ferme la fenêtre du dessus, une à la fois."""
    evaluer = onglet.evaluate
    etiquette = f"{largeur} :"

    # ---------- Échap : la fenêtre du dessus, une à la fois ----------
    for k in ["o", "t", "m"]:
        await touche(onglet, k)
    verifier(
        await evaluer(FEN) == ["panneau-outils", "panneau-tirage", "panneau-minuteur"],
        f"{etiquette} trois fenêtres ouvertes au clavier : {await evaluer(FEN)}",
    )
    await touche(onglet, "Escape", 350)
    verifier(
        await evaluer(FEN) == ["panneau-outils", "panneau-tirage"],
        f"{etiquette} Échap ferme le minuteur seul : {await evaluer(FEN)}",
    )
    await evaluer("Panneaux.devant(document.querySelector('#panneau-outils'))")
    await touche(onglet, "Escape", 350)
    resultat = await evaluer(f"[{FEN}, document.activeElement?.dataset.act || document.activeElement?.id]")
    verifier(
        resultat == [["panneau-tirage"], "outils"],
        f"{etiquette} Échap ferme la fenêtre passée devant (boîte à outils) et rend le focus à son bouton de la barre de menus (20 novembre 2026) : {resultat}",
    )
    # une saisie garde Échap pour elle
    await evaluer(
        "const i = document.createElement('input'); i.id = 'temoin'; document.querySelector('#panneau-tirage .panneauCorps').append(i); i.focus()"
    )
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(300)
    verifier(await evaluer(FEN) == ["panneau-tirage"], f"{etiquette} Échap dans une saisie ne ferme pas la fenêtre")
    # un dialogue ouvert : Échap ferme le dialogue, pas la fenêtre
    await evaluer(
        "document.querySelector('#temoin').remove(); Dialogue.ouvrir('<h3>Essai</h3><div class=\"boutonsDialogue\"><button class=\"btn\" data-annuler>OK</button></div>', (d, f) => { d.querySelector('[data-annuler]').onclick = () => f(null); }), 0"
    )
    await onglet.wait_for_timeout(300)
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(400)
    verifier(
        await evaluer(f"[!!document.querySelector('.fondDeDialogue'), {FEN}]") == [False, ["panneau-tirage"]],
        f"{etiquette} Échap ferme le dialogue seulement",
    )
    # l'assistant ouvert : Échap ferme l'assistant, pas la fenêtre
    await evaluer("Assistant.ouvrir()")
    await onglet.wait_for_timeout(500)
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer(f"[!!document.querySelector('#panneau-assistant'), {FEN}]") == [False, ["panneau-tirage"]],
        f"{etiquette} Échap ferme l'assistant seulement",
    )
    await touche(onglet, "Escape", 350)
    verifier(await evaluer(FEN) == [], f"{etiquette} plus aucune fenêtre")
    return evaluer, etiquette


async def controler_echap_et_assistant(onglet, evaluer, etiquette):
    """L'assistant ouvert : Échap ferme l'assistant, pas la fenêtre."""
    # ---------- raccourcis : Préparer, Résultats, Réglages ; la touche dans la navigation ----------
    await touche(onglet, "e", 600)
    verifier(await evaluer("vue") == "prep", f"{etiquette} E ouvre Préparer")
    await touche(onglet, "s", 600)
    verifier(await evaluer("vue") == "res", f"{etiquette} S ouvre Résultats")
    await touche(onglet, "j", 500)
    verifier(await evaluer("vue") == "journee", f"{etiquette} J revient à l'Accueil")
    await touche(onglet, "a", 500)
    verifier(await evaluer("!!document.querySelector('#panneau-outils')"), f"{etiquette} A ouvre toujours les Outils")
    await touche(onglet, "Escape", 300)
    resultat = await evaluer(
        """['journee','rituels','tableau','tirage','preparer','resultats','reglages'].map(a => { const b = document.querySelector(`#side .boutonLateral[data-act="${a}"]`); return b.dataset.touche + b.getAttribute('aria-keyshortcuts'); })"""
    )
    verifier(
        resultat == ["JJ", "RR", "BB", "TT", "EE", "SS", "GG"],
        f"{etiquette} touche de chaque rubrique de la navigation : {resultat}",
    )
    verifier(
        await evaluer("document.querySelector('#chipDocs').title.match(/touche D/g)?.length") == 1,
        f"{etiquette} la touche des Documents n'est pas répétée",
    )
    await touche(onglet, "g", 800)
    await evaluer("RubriquesReglages.montrer(null, 'aide')")
    await onglet.wait_for_timeout(300)
    resultat = await evaluer(
        """(() => { const g = document.querySelector('#panneau-reglages .reglagesTouches'); if (!g) return null; const k = [...g.querySelectorAll('kbd')].map(x => x.textContent);
      return [k.length, k.includes('E'), k.includes('Échap'), g.textContent.includes('Accueil'), !g.textContent.includes('journée'), getComputedStyle(g).display, g.scrollWidth <= g.clientWidth + 1]; })()"""
    )
    # 19 touches : 17 + la touche P du Projecteur et la ligne « Projecteur allumé » (3 décembre 2026)
    verifier(
        resultat == [19, True, True, True, True, "grid", True],
        f"{etiquette} G ouvre les Réglages, aide des raccourcis en grille : {resultat}",
    )
    await evaluer("Panneaux.fermer('reglages')")

    # ---------- la tête du robot ne recouvre plus Préparer ni Résultats ----------
    for vue, script in [("prep", "Preparer.ouvrir('type')"), ("res", "afficherVue('res')")]:
        await evaluer(script)
        await onglet.wait_for_timeout(500)
        resultat = await evaluer(
            f"[Math.round(document.querySelector('#{'vuePreparer' if vue == 'prep' else 'vueResultats'}').getBoundingClientRect().left), Math.round(document.querySelector('#assistantPoignee').getBoundingClientRect().right)]"
        )
        verifier(resultat[0] >= resultat[1], f"{etiquette} {vue} : le cadre commence à droite du robot : {resultat}")
        verifier(
            await evaluer("document.documentElement.scrollWidth <= innerWidth"),
            f"{etiquette} {vue} : pas de défilement horizontal",
        )

    # ---------- trait « maintenant » derrière les activités ----------
    await evaluer("Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        """(() => { const m = document.querySelector('#egType .grilleHeureActuelle'), j = document.querySelector('#egType .grilleColonnesDesJours'); return m && [getComputedStyle(m).zIndex, getComputedStyle(j).zIndex]; })()"""
    )
    verifier(resultat == ["0", "1"], f"{etiquette} trait « maintenant » sous les activités : {resultat}")
    return resultat


async def controler_tete_du_robot(onglet, evaluer, etiquette, resultat):
    """La tête du robot ne recouvre plus Préparer ni Résultats, et le trait « maintenant » est derrière les activités."""
    # ---------- chaque bouton d'impression de Préparer a son bouton PDF ----------
    for k in ["ecriture", "graphisme", "conjugaison", "horloges", "cartes", "compteurs", "plan", "structure"]:
        await evaluer(f"Preparer.ouvrir('{k}')")
        await onglet.wait_for_timeout(450)
        resultat = await evaluer(
            """(() => { const b = [...document.querySelectorAll('#vuePreparer button[data-imprimer]')].filter(x => x.getClientRects().length);
          return [b.length, b.every(x => x.nextElementSibling?.classList.contains('boutonSortiePdf'))]; })()"""
        )
        verifier(
            resultat[0] >= 1 and resultat[1], f"{etiquette} {k} : boutons d'impression et leur bouton PDF : {resultat}"
        )


async def classe(navigateur, largeur, hauteur):
    """Enchaîne les vérifications d'ergonomie pour une taille d'écran et renvoie les erreurs JavaScript."""
    onglet, errs = await page(navigateur, largeur, hauteur)
    evaluer, etiquette = await controler_echap_ferme_la_fenetre_du_dessus(largeur, onglet)
    resultat = await controler_echap_et_assistant(onglet, evaluer, etiquette)
    await controler_tete_du_robot(onglet, evaluer, etiquette, resultat)
    return errs


async def retablir(navigateur):
    """Retirer une activité de l'emploi du temps puis la rétablir : le nombre de cartes revient."""
    onglet, errs = await page(navigateur, 1920, 1080)
    evaluer = onglet.evaluate
    await evaluer(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await onglet.wait_for_timeout(500)
    await evaluer("Code.exiger = async () => true; Annuler.vider(); Preparer.ouvrir('type')")
    await onglet.wait_for_timeout(600)
    script_nombre_cartes = "document.querySelectorAll('#egType .grilleJour[data-jour-semaine=\"lundi\"] .grilleCarte:not(.carteDeFond)').length"
    nombre_avant = await evaluer(script_nombre_cartes)

    async def retirer():
        """Retire la première activité du lundi dans la grille de l'emploi du temps."""
        await onglet.locator(
            '#egType .grilleJour[data-jour-semaine="lundi"] .grilleCarte:not(.carteDeFond)'
        ).first.click()
        await onglet.wait_for_timeout(300)
        await onglet.click("#panneauEdit [data-retirer-creneau]")
        await onglet.wait_for_timeout(500)

    await retirer()
    verifier(
        await evaluer(f"[{script_nombre_cartes}, $('#ppRetablir').disabled]") == [nombre_avant - 1, True],
        "une activité retirée ; rien à rétablir",
    )
    await onglet.click("#ppAnnuler")
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        f"[{script_nombre_cartes}, $('#ppRetablir').disabled, /^Rétablir : /.test($('#ppRetablir').title)]"
    )
    verifier(resultat == [nombre_avant, False, True], f"Annuler la rend ; « Rétablir » s'allume : {resultat}")
    await onglet.click("#ppRetablir")
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer(f"[{script_nombre_cartes}, $('#ppRetablir').disabled, $('#ppAnnuler').disabled]")
        == [nombre_avant - 1, True, False],
        "Rétablir la retire de nouveau, et redevient annulable",
    )
    await evaluer("document.activeElement?.blur()")
    await onglet.keyboard.press("Control+z")
    await onglet.wait_for_timeout(500)
    verifier(await evaluer(script_nombre_cartes) == nombre_avant, "Ctrl+Z annule")
    await onglet.keyboard.press("Control+y")
    await onglet.wait_for_timeout(500)
    verifier(await evaluer(script_nombre_cartes) == nombre_avant - 1, "Ctrl+Y rétablit")
    await onglet.keyboard.press("Control+z")
    await onglet.wait_for_timeout(500)
    await onglet.keyboard.press("Control+Shift+z")
    await onglet.wait_for_timeout(500)
    verifier(await evaluer(script_nombre_cartes) == nombre_avant - 1, "Ctrl+Maj+Z rétablit aussi")
    await onglet.keyboard.press("Control+z")
    await onglet.wait_for_timeout(500)
    await retirer()  # un nouveau geste après un Annuler : plus rien à rétablir
    verifier(
        await evaluer("$('#ppRetablir').disabled && !Annuler.refaire.length"),
        "un nouveau geste vide la pile de « Rétablir »",
    )
    return errs


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur et joue les vérifications d'ergonomie aux deux tailles d'écran."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        for largeur, hauteur in [(1920, 1080), (1366, 768)]:
            errs += await classe(navigateur, largeur, hauteur)
        errs += await retablir(navigateur)
        await navigateur.close()
        print("erreurs:", errs or "aucune")


asyncio.run(main())
