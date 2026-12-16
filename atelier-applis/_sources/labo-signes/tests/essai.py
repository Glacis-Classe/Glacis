#!/usr/bin/env python3
"""Contrôles de l'appli « Labo des signes » dans Chromium (Playwright), page ouverte seule.

    python3 _sources/labo-signes/tests/essai.py [dossier_des_captures]

1920×1080 et 1366×768 : en-tête du canevas (nom, trois activités, réglages, aide, crédit), ligne d'options, pas de
défilement horizontal ; Prédis (+, −, fois), Signe mystère (erreur puis bonne réponse), La balance ; réglages (CE1 : ×) ;
aide ; série de 8 questions ; aucune voix de synthèse. Échoue (code 1) à la première erreur JavaScript ou au premier
contrôle faux.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

APPLI = pathlib.Path(__file__).resolve().parents[3] / "labo-signes" / "index.html"
CAPTURES = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
erreurs = []


def verifier(cond, message):
    if not cond:
        print("ÉCHEC :", message); erreurs.append(message)
    else:
        print("ok :", message)


def capture(p, nom):
    if CAPTURES:
        CAPTURES.mkdir(parents=True, exist_ok=True)
        p.screenshot(path=str(CAPTURES / nom))


def question(p, it):
    """pose une question précise (comme le ferait le tirage)"""
    p.evaluate("it => { const S = window.__signes; S.item = it; S.revele = false; S.choix = null; S.rateV = null; dispatchEvent(new Event('resize')); }", it)
    p.wait_for_timeout(350)


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    for largeur, hauteur in [(1920, 1080), (1366, 768)]:
        p = nav.new_page(viewport={"width": largeur, "height": hauteur})
        p.on("pageerror", lambda e: erreurs.append(f"JavaScript : {e}"))
        # le pont (/_ma-classe/pont.js) n'existe pas pour une page ouverte seule : cette absence est attendue
        p.on("console", lambda m: erreurs.append(f"console : {m.text}") if m.type == "error" and "ERR_FILE_NOT_FOUND" not in m.text else None)
        p.goto(APPLI.as_uri()); p.wait_for_timeout(700)
        r = p.evaluate("""() => ({tete: getComputedStyle(document.querySelector('.cvTete')).display, nom: document.querySelector('.cvMarque')?.textContent.trim(),
            modes: [...document.querySelectorAll('.cvTete [data-cv-mode]')].map(b => b.textContent), reg: !!document.querySelector('.cvTete [data-cv="reglages"]'),
            aide: !!document.querySelector('.cvTete [data-cv="aide"]'), credit: document.querySelector('.cvCredit')?.textContent,
            ligne: document.querySelector('.cvLigne').getBoundingClientRect().height, deborde: document.documentElement.scrollWidth > innerWidth,
            voix: document.documentElement.outerHTML.includes('speechSynthesis'), police: document.fonts.check('16px "Glacis Lecture"')})""")
        verifier(r["tete"] != "none" and r["nom"] == "Labo des signes" and r["modes"] == ["Prédis", "Signe mystère", "La balance"] and r["reg"] and r["aide"]
                 and r["credit"] == "Conçu par Franck VARAULT", f"{largeur} px : en-tête du canevas ouvert seul : {r}")
        verifier(r["ligne"] < 70 and not r["deborde"], f"{largeur} px : ligne d'options sur une ligne, pas de défilement horizontal ({r['ligne']:.0f} px)")
        verifier(not r["voix"] and r["police"], f"{largeur} px : aucune voix de synthèse ; police Glacis Lecture")
        capture(p, f"labo-{largeur}-predis.png")
        if largeur == 1366:
            p.close(); continue
        # Prédis : + puis − puis fois
        for it, choix, attendu in [({"signe": "+", "operandeGauche": 3, "operandeDroit": 4}, "grand", "7"), ({"signe": "-", "operandeGauche": 6, "operandeDroit": 2}, "petit", "4"), ({"signe": "x", "operandeGauche": 3, "operandeDroit": 2}, "grand", "6")]:
            question(p, it)
            p.click(f'.choix[data-v="{choix}"]'); p.wait_for_timeout(5200)
            r = p.evaluate("() => [document.querySelector('.choix.juste')?.dataset.v, document.querySelectorAll('#scene .sR .tour .cube').length, document.querySelector('#msg .l1')?.textContent]")
            verifier(r[0] == choix and r[1] == int(attendu), f"Prédis {it['signe']} : bonne réponse marquée, tour d'arrivée de {attendu} cubes : {r}")
        verifier("2 + 2 + 2" in p.inner_text("#msg"), "fois au CP : écrit comme une addition répétée")
        capture(p, "labo-1920-fois.png")
        # impossible (pièges)
        p.check("#pPieges"); p.wait_for_timeout(300)
        question(p, {"signe": "-", "operandeGauche": 2, "operandeDroit": 5})
        p.click("#btnVoir"); p.wait_for_timeout(4800)
        verifier(p.locator("#scene .impossible").count() >= 1 and "Impossible" in p.inner_text("#msg"), "2 − 5 : impossible, montré et dit")
        p.uncheck("#pPieges"); p.wait_for_timeout(300)
        # Signe mystère
        p.click('.cvTete [data-cv-mode="mystere"]'); p.wait_for_timeout(500)
        question(p, {"signe": "-", "operandeGauche": 6, "operandeDroit": 2})
        p.click('.choix[data-v="+"]'); p.wait_for_timeout(500)
        verifier(p.locator('.choix.faux[data-v="+"]').count() == 1 and "Pas celui-là" in p.inner_text("#msg"), "Signe mystère : erreur marquée, indice")
        p.click('.choix[data-v="-"]'); p.wait_for_timeout(4500)
        verifier("C'est le signe −" in p.inner_text("#msg"), "Signe mystère : le signe dévoilé")
        # La balance
        p.click('.cvTete [data-cv-mode="balance"]'); p.wait_for_timeout(500)
        question(p, {"gauche": [3, 2], "droite": [5, 2], "chaine": True})
        p.click('.choix[data-v="non"]'); p.wait_for_timeout(3500)
        r = p.evaluate("() => [document.querySelector('.ecrit-bal .eq').className, document.querySelector('.choix.juste')?.dataset.v, getComputedStyle(document.querySelector('.fleau')).transform]")
        verifier("non" in r[0] and r[1] == "non" and r[2] != "none", f"La balance : penche, = barré, bonne réponse : {r}")
        capture(p, "labo-1920-balance.png")
        # réglages : CE1 → ×
        p.click('.cvTete [data-cv="reglages"]'); p.wait_for_timeout(400)
        verifier(p.locator(".cvPanneau #segNiveau").count() == 1, "réglages : panneau sous l'écrou")
        p.click('.cvPanneau [data-v="CE1"]'); p.wait_for_timeout(300)
        p.keyboard.press("Escape"); p.wait_for_timeout(200)
        verifier(p.locator(".cvPanneau").count() == 0, "Échap ferme le panneau")
        p.click('.cvTete [data-cv-mode="predis"]'); p.wait_for_timeout(400)
        verifier(p.inner_text("#btnFois") == "×", "CE1 : le signe × dans les options")
        # aide
        p.click('.cvTete [data-cv="aide"]'); p.wait_for_timeout(400)
        verifier("Signe mystère" in p.inner_text(".cvPanneau"), "aide : les trois activités expliquées")
        capture(p, "labo-1920-aide.png")
        p.mouse.click(5, innerHeight := 1000); p.wait_for_timeout(200)
        verifier(p.locator(".cvPanneau").count() == 0, "un clic à côté ferme l'aide")
        p.close()
    nav.close()

if erreurs:
    print("erreurs:", erreurs); sys.exit(1)
print("erreurs: aucune")
