#!/usr/bin/env python3
"""Contrôles de l'appli « Échecs » dans Chromium (Playwright).

    python3 _sources/echecs/tests/essai.py [dossier_des_captures]

1. page seule (file://) à 1920×1080 et 1366×768 : mise en page, partie, robot, situations, règles, composer,
   garder/supprimer une situation, annuler, flèches, enregistrement dans le navigateur après rechargement ;
2. faux pont `window.MaClasse` : lecture puis écriture de echecs.json ;
3. cadre protégé ouvert depuis une adresse blob: (comme Glacis dans un navigateur) : pas d'erreur, robot ;
4. écran étroit : échiquier au-dessus du panneau, pas de défilement horizontal.
Échoue (code 1) à la première erreur JavaScript ou au premier contrôle faux.
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

APPLI = pathlib.Path(__file__).resolve().parents[3] / "echecs" / "index.html"
URL = APPLI.as_uri()
CAPTURES = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
erreurs = []


def idx(n):
    return (8 - int(n[1])) * 8 + "abcdefgh".index(n[0])


def verifier(cond, message):
    if not cond:
        raise SystemExit(f"ÉCHEC : {message}" + (f"\nerreurs JS : {erreurs}" if erreurs else ""))
    print("ok :", message)


def page_neuve(nav, largeur=1920, hauteur=1080, script=None):
    ctx = nav.new_context(viewport={"width": largeur, "height": hauteur})
    if script:
        ctx.add_init_script(script)
    p = ctx.new_page()
    p.on("pageerror", lambda e: erreurs.append(str(e)))
    p.on("console", lambda m: m.type == "error" and "pont.js" not in m.text and "ERR_FILE_NOT_FOUND" not in m.text and erreurs.append(m.text))
    return ctx, p


def case(p, n):
    return p.locator(f'#zoneEchiquier .caseEchiquier[data-case="{idx(n)}"]')


def jouer(p, de, a):
    case(p, de).click()
    case(p, a).click()


def sans(p):
    return p.evaluate("Echecs.hist.map(h => h.san)")


def capture(p, nom):
    if CAPTURES:
        CAPTURES.mkdir(parents=True, exist_ok=True)
        p.screenshot(path=str(CAPTURES / nom))


def mise_en_page(p, largeur):
    m = p.evaluate("""() => { const t = document.querySelector('.canevasEntete').getBoundingClientRect(), l = document.querySelector('.canevasLigneOptions').getBoundingClientRect(), b = {height:l.bottom - t.top}, e = document.querySelector('#zoneEchiquier').getBoundingClientRect(),
        s = document.querySelector('#zonePanneauLateral').getBoundingClientRect();
        return {barre: b.height, plat: e.width, bas: Math.max(e.bottom, s.bottom), hauteur: innerHeight, deborde: document.documentElement.scrollWidth > innerWidth,
                lignes: Math.round(b.height / 52)}; }""")
    verifier(not m["deborde"], f"{largeur} px : pas de défilement horizontal")
    verifier(m["barre"] < 120, f"{largeur} px : en-tête et ligne d'options sur deux lignes au plus ({m['barre']:.0f} px)")
    verifier(m["bas"] <= m["hauteur"] + 1, f"{largeur} px : échiquier et panneau tiennent dans la hauteur")
    verifier(m["plat"] >= 360, f"{largeur} px : échiquier de {m['plat']:.0f} px")


with sync_playwright() as pw:
    nav = pw.chromium.launch()

    # ---------- 1. page seule ----------
    ctx, p = page_neuve(nav)
    p.goto(URL)
    p.wait_for_selector("#zoneEchiquier .caseEchiquier")
    verifier(p.evaluate("document.body.dataset.enregistrement") == "navigateur", "hors de Glacis : enregistrement dans le navigateur")
    verifier(p.locator("#zoneEchiquier .caseEchiquier").count() == 64 and p.locator("#zoneEchiquier .pieceEchecs").count() == 32, "64 cases, 32 pièces")
    verifier(p.evaluate("getComputedStyle(document.body).fontFamily").startswith('"Glacis Lecture"'), "police Glacis Lecture")
    p.wait_for_function("""document.fonts.check('1rem "Glacis Lecture"')""")
    mise_en_page(p, 1920)
    capture(p, "echecs-1920-depart.png")
    jouer(p, "e2", "e4"); jouer(p, "e7", "e5"); jouer(p, "g1", "f3")
    verifier(sans(p) == ["e4", "e5", "Cf3"], "coups joués et notés en français (e4 e5 Cf3)")
    verifier("Aux <b>Noirs</b>" in p.inner_html("#zonePanneauLateral"), "trait aux Noirs affiché")
    p.keyboard.press("ArrowLeft")
    verifier(sans(p) == ["e4", "e5"], "flèche ← : dernier coup annulé")
    # coup illégal refusé
    jouer(p, "e1", "e3")
    verifier(sans(p) == ["e4", "e5"], "coup impossible refusé")
    # glisser-déposer
    a, b = case(p, "g1").bounding_box(), case(p, "f3").bounding_box()
    p.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2); p.mouse.down()
    p.mouse.move(b["x"] + 10, b["y"] + 10, steps=6); p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=4); p.mouse.up()
    verifier(sans(p)[-1] == "Cf3", "glisser-déposer d'une pièce")
    # flèche au clic droit, puis effacement
    a, b = case(p, "d2").bounding_box(), case(p, "d4").bounding_box()
    p.mouse.move(a["x"] + 20, a["y"] + 20); p.mouse.down(button="right"); p.mouse.move(b["x"] + 20, b["y"] + 20, steps=4); p.mouse.up(button="right")
    verifier(p.locator(".flechesEchiquier line").count() == 1 and p.locator("#boutonEffacerMarques").is_visible(), "flèche tracée au clic droit, bouton « ✕ Flèches » visible")
    p.click("#boutonEffacerMarques")
    verifier(p.locator(".flechesEchiquier line").count() == 0 and not p.locator("#boutonEffacerMarques").is_visible(), "flèches effacées")
    # options d'affichage
    case(p, "b8").click()
    verifier(p.locator("#zoneEchiquier .coupPossible").count() == 2, "coups possibles du cavalier noir affichés")
    p.click("label.canevasPastille:has(#caseControlees)")
    verifier(p.locator("#zoneEchiquier .caseEchiquier.ctrl").count() == 3, "cases contrôlées par le cavalier")
    p.click("label.canevasPastille:has(#caseControlees)")
    p.click("label.canevasPastille:has(#caseCoordonnees)")
    verifier(p.locator(".coordonnee").count() == 0, "coordonnées masquées")
    p.click("label.canevasPastille:has(#caseCoordonnees)")
    p.click("#boutonRetourner")
    verifier(p.evaluate("Echecs.prefs().sens") == "b" and p.locator("#zoneEchiquier .caseEchiquier").first.get_attribute("data-case") == "63", "échiquier retourné")
    p.click("#boutonRetourner")
    # rechargement : partie et réglages gardés
    p.wait_for_timeout(500)
    p.reload(); p.wait_for_selector("#zoneEchiquier .caseEchiquier")
    verifier(sans(p) == ["e4", "e5", "Cf3"], "après rechargement : partie retrouvée (navigateur)")
    # robot
    p.click("[data-bot='1']")
    p.select_option("#choixNiveauRobot", "3")
    p.wait_for_function("Echecs.hist.length === 4 && !Echecs.reflexion", timeout=15000)   # le robot joue les Noirs : à lui
    verifier(True, f"le robot (niveau 3) joue les Noirs : {sans(p)[-1]}")
    jouer(p, "f1", "c4") if p.evaluate(f"Echecs.etat.plateau[{idx('f1')}] === 'B' && !Echecs.etat.plateau[{idx('c4')}] && !Echecs.etat.plateau[{idx('e2')}]") else jouer(p, "d2", "d3")
    p.wait_for_function("Echecs.hist.length === 6 && !Echecs.reflexion", timeout=15000)
    verifier(len(sans(p)) == 6, f"le robot a répondu : {sans(p)[-1]}")
    p.keyboard.press("ArrowLeft")
    verifier(len(sans(p)) == 4, "annuler contre le robot : son coup et le nôtre")
    p.click("[data-bot='0']")
    # situation à étoiles
    p.select_option("#choixSituation", "tour")
    verifier("0 / 5 étoiles" in p.inner_text("#zonePanneauLateral"), "situation « La tour ramasse les étoiles » : 0 / 5")
    for de, a in [("a1", "a6"), ("a6", "d6"), ("d6", "d2"), ("d2", "h2"), ("h2", "h8")]:
        jouer(p, de, a)
    verifier("Toutes les étoiles sont ramassées en" in p.inner_text("#zonePanneauLateral"), "les 5 étoiles ramassées : message de fin")
    capture(p, "echecs-1920-etoiles.png")
    # règles
    p.click('[data-canevas="reglages"]')
    p.wait_for_selector("dialog.fenetreDialogue[open]")
    capture(p, "echecs-1920-regles.png")
    p.check("#regleTourParTour"); p.select_option("#reglePromotion", "dame")
    p.click("dialog [data-valider]")
    verifier(p.evaluate("Echecs.reglesActives().tour && Echecs.reglesActives().promo === 'dame'"), "règles appliquées (chacun son tour, promotion en dame)")
    p.click('[data-canevas="reglages"]'); p.keyboard.press("Escape")
    verifier(p.locator("dialog").count() == 0, "Échap ferme la fenêtre des règles")
    # composer, garder, jouer, supprimer
    p.click("[data-canevas-mode='placer']")
    p.click("#boutonViderPlateau")
    for o, n in [("K", "e1"), ("k", "e8"), ("Q", "d1")]:
        p.click(f"[data-outil='{o}']"); case(p, n).click()
    p.click("[data-outil='P']"); case(p, "a8").click()
    verifier(p.locator(".messageBref.alerte").count() == 1, "pion sur la dernière rangée refusé, avec un message")
    capture(p, "echecs-1920-composer.png")
    p.click("#boutonGarderSituation")
    p.fill("#texteDialogue", "Dame et roi")
    p.keyboard.press("Enter")
    verifier(p.locator("#choixSituation optgroup[label='Vos situations'] option").count() == 1, "situation gardée dans « Vos situations »")
    p.click("#boutonJouerSituation")
    verifier(p.evaluate("Echecs.prefs().mode") == "jouer" and "Situation composée" in p.inner_text("#zonePanneauLateral"), "composer → jouer la situation")
    p.select_option("#choixSituation", p.evaluate("Echecs.prefs().perso[0].id"))
    verifier(p.locator("#zoneEchiquier .pieceEchecs").count() == 3 and p.locator("#boutonRetirer").is_visible(), "situation personnelle rechargée, corbeille visible")
    p.click("#boutonRetirer"); p.click("dialog [data-valider]")
    verifier(p.evaluate("Echecs.prefs().perso.length") == 0 and p.evaluate("Echecs.prefs().situation") == "depart", "situation supprimée, retour à la partie complète")
    # 1366 × 768
    p.set_viewport_size({"width": 1366, "height": 768}); p.wait_for_timeout(250)
    mise_en_page(p, 1366)
    capture(p, "echecs-1366.png")
    ctx.close()

    # ---------- 2. faux pont ----------
    faux = """window.__ecrit = {"echecs.json": JSON.stringify({situation: "cavalier", mode: "jouer", coups: true, controle: false, coord: true, sens: "w", perso: [], partie: null})};
      window.MaClasse = {pret: Promise.resolve(true),
        lireJSON: async (c, d) => window.__ecrit[c] ? JSON.parse(window.__ecrit[c]) : d,
        ecrireJSON: async (c, v) => { window.__ecrit[c] = JSON.stringify(v); return true; },
        ecrire: async (c, v) => { window.__ecrit[c] = v; return true; }, lire: async c => window.__ecrit[c] ?? null};"""
    ctx, p = page_neuve(nav, script=faux)
    p.goto(URL); p.wait_for_selector("#zoneEchiquier .caseEchiquier")
    verifier(p.evaluate("document.body.dataset.enregistrement") == "classe", "avec le pont : enregistrement dans le dossier de la classe")
    verifier("Le cavalier ramasse les étoiles" in p.inner_text("#zonePanneauLateral"), "réglages lus dans echecs.json (situation du cavalier)")
    jouer(p, "b1", "c3")
    p.wait_for_timeout(600)
    ecrit = json.loads(p.evaluate("window.__ecrit['echecs.json']"))
    verifier(ecrit["partie"]["sans"] == ["Cc3"] and "1 / 5 étoiles" in p.inner_text("#zonePanneauLateral"), "coup écrit dans echecs.json par le pont")
    ctx.close()

    # ---------- 3. cadre protégé, adresse blob: ----------
    ctx, p = page_neuve(nav)
    p.goto("about:blank")
    html = APPLI.read_text(encoding="utf-8")
    p.evaluate("""html => { const f = document.createElement('iframe'); f.style.cssText = 'width:1500px;height:900px;border:0';
        f.sandbox = 'allow-scripts allow-forms allow-modals allow-popups allow-downloads allow-pointer-lock';
        f.src = URL.createObjectURL(new Blob([html], {type: 'text/html'})); document.body.append(f); }""", html)
    cadre = p.frame_locator("iframe")
    cadre.locator("#zoneEchiquier .caseEchiquier").first.wait_for()
    cadre.locator("[data-bot='1']").click()
    cadre.locator(f'#zoneEchiquier .caseEchiquier[data-case="{idx("e2")}"]').click(); cadre.locator(f'#zoneEchiquier .caseEchiquier[data-case="{idx("e4")}"]').click()
    cadre.locator(".listeCoups span:nth-child(3):not(:empty)").wait_for(timeout=15000)
    verifier(True, "cadre protégé (blob:) : partie et réponse du robot, sans enregistrement possible")
    ctx.close()

    # ---------- 4. écran étroit ----------
    ctx, p = page_neuve(nav, 820, 1100)
    p.goto(URL); p.wait_for_selector("#zoneEchiquier .caseEchiquier")
    m = p.evaluate("""() => { const e = document.querySelector('#zoneEchiquier').getBoundingClientRect(), s = document.querySelector('#zonePanneauLateral').getBoundingClientRect();
        return {dessous: s.top >= e.bottom, deborde: document.documentElement.scrollWidth > innerWidth, plat: e.width}; }""")
    verifier(m["dessous"] and not m["deborde"] and m["plat"] >= 600, f"écran étroit : panneau sous l'échiquier ({m['plat']:.0f} px), pas de défilement horizontal")
    capture(p, "echecs-820.png")
    ctx.close()
    nav.close()

verifier(not erreurs, "aucune erreur JavaScript")
print("erreurs: aucune")
