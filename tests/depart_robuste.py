"""Démarrage qui ne reste jamais bloqué (20 novembre 2026 : « Commencer » sans effet sur tablette et téléphone, cause non
reproduite ; demarrage/demarrage.js, Depart, et sentinelle de src/index.html). Profil de tablette tactile :
- les boutons de l'accueil sont branchés tout de suite ; un appui au doigt dont le clic n'arrive pas démarre quand même ;
- un bouton couvert par un autre élément reçoit quand même l'appui tombé sur lui (noté au journal des erreurs) ;
- un stockage du navigateur qui ne répond jamais (IndexedDB muet) ne retient pas l'accueil : « Commencer » démarre ;
- une erreur pendant la préparation est dite sous les boutons, et l'on démarre quand même ;
- un programme qui ne se charge pas (script coupé, ou changé et refusé par la politique de contenu de la page) :
  l'accueil le dit au lieu de rester muet ;
- démarrage ordinaire : aucun message, la note habituelle, l'écran d'accueil s'efface ;
- sentinelle placée juste après l'écran d'accueil : sans JavaScript, le texte écrit d'avance dit d'ouvrir le fichier
  ailleurs ; programme qui tarde : « Chargement de Glacis… » puis les secondes ; fichier arrivé coupé : l'accueil le dit.
"""

import asyncio, http.server, sys, threading
from playwright.async_api import async_playwright
from commun import url, lancer, RACINE, jusqua, verifier

sys.path.insert(0, str(RACINE / "build"))
from politique_page import empreintes  # noqa: E402


async def page(playwright, navigateur, init=None):
    """Ouvre Glacis comme sur une tablette (iPad en paysage) et rend le contexte, l'onglet et la liste des erreurs."""
    appareil = dict(playwright.devices["iPad Pro 11 landscape"])
    appareil.pop("default_browser_type", None)
    ctx = await navigateur.new_context(**appareil, locale="fr-FR")
    onglet = await ctx.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    if init:
        await onglet.add_init_script(init)
    await onglet.goto(url() + "?t=2026-11-17T09:40")
    return onglet, errs


async def parti(onglet):
    return await onglet.evaluate(
        "[demarre, getComputedStyle(document.querySelector('#start')).display, !!window.__depart.fini]"
    )


async def verifier_accueil_ordinaire(playwright):
    """Ouvre l'accueil ordinaire : la note habituelle, aucun message de problème."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    # ---------- ordinaire, au doigt ----------
    onglet, errs = await page(playwright, navigateur)
    await onglet.wait_for_timeout(1500)
    note = await onglet.evaluate(
        "[document.querySelector('#startNote').textContent.slice(0, 22), document.querySelector('#startNote').classList.contains('demarrageProbleme'), __depart.pret, __depart.erreurs.length]"
    )
    verifier(
        note == ["Ce navigateur ne peut ", False, True, 0] or note[1:] == [False, True, 0],
        f"accueil ordinaire : la note habituelle, aucun message de problème : {note}",
    )
    await onglet.locator("#btnStart").tap()
    await onglet.wait_for_timeout(1500)
    verifier(await parti(onglet) == [True, "none", True], f"démarrage ordinaire au doigt : {await parti(onglet)}")
    verifier(not errs, f"aucune erreur : {errs}")
    await onglet.context.close()
    # ---------- l'appui au doigt n'est pas suivi de son clic ----------
    onglet, errs = await page(
        playwright,
        navigateur,
        "addEventListener('click', ev => { if (ev.isTrusted && ev.target.closest?.('#btnStart')){ ev.stopImmediatePropagation(); ev.preventDefault(); } }, true)",
    )
    await onglet.wait_for_timeout(1500)
    # Durcissement du 21 novembre 2026 : « rien dans le premier quart de seconde » se mesure dans la page (du relâchement
    # du doigt au démarrage), plus en regardant après une pause de 250 ms : sur une machine chargée, le regard arrivait
    # après le démarrage de secours (380 ms).
    await onglet.evaluate(
        """addEventListener('pointerup', () => { window.__appui = performance.now();
      const voir = () => { if (demarre) window.__parti = performance.now(); else requestAnimationFrame(voir); }; voir(); }, {capture:true, once:true}), 0"""
    )
    await onglet.locator("#btnStart").tap()
    verifier(await jusqua(onglet, "window.__parti > 0", 20000), "appui au doigt sans clic : Glacis finit par démarrer")
    attente = await onglet.evaluate("__parti - __appui")
    verifier(attente >= 250, f"clic retenu : rien dans le premier quart de seconde ({attente:.0f} ms)")
    await onglet.wait_for_timeout(1700)
    verifier(
        await parti(onglet) == [True, "none", True],
        f"appui au doigt sans clic : Glacis démarre quand même : {await parti(onglet)}",
    )
    await onglet.context.close()
    return navigateur, onglet, errs


async def verifier_bouton_couvert(playwright, navigateur, onglet):
    """Vérifie que Glacis démarre quand quelque chose couvre le bouton, et qu'un appui à côté ne démarre rien."""
    # ---------- quelque chose couvre le bouton ----------
    onglet, errs = await page(playwright, navigateur)
    await onglet.wait_for_timeout(1500)
    await onglet.evaluate(
        "document.body.insertAdjacentHTML('beforeend', '<div id=\"voileEssai\" style=\"position:fixed;inset:0;z-index:99999\"></div>'), 0"
    )
    boite = await onglet.locator("#btnStart").bounding_box()
    await onglet.touchscreen.tap(boite["x"] + 10, boite["y"] + boite["height"] + 60)
    await onglet.wait_for_timeout(500)
    verifier(await onglet.evaluate("demarre") is False, "un appui à côté du bouton ne démarre rien")
    await onglet.touchscreen.tap(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
    await onglet.wait_for_timeout(1600)
    verifier(
        await parti(onglet) == [True, "none", True],
        f"bouton couvert par un autre élément : l'appui démarre quand même : {await parti(onglet)}",
    )
    verifier(
        await onglet.evaluate(
            "JournalErreurs.liste().some(x => x.endroit === 'accueil' && /couvert par #voileEssai/.test(x.message))"
        ),
        "ce qui couvrait le bouton est noté au journal",
    )
    await onglet.context.close()
    # ---------- appui commencé sur un bouton, relâché sur un autre : geste abandonné ----------
    onglet, errs = await page(playwright, navigateur)
    await onglet.wait_for_timeout(1500)
    for selecteur, geste in [("#btnStart", onglet.mouse.down), ("#btnStartRemp", onglet.mouse.up)]:
        boite = await onglet.locator(selecteur).bounding_box()
        await onglet.mouse.move(boite["x"] + boite["width"] / 2, boite["y"] + boite["height"] / 2)
        await geste()
    await onglet.wait_for_timeout(800)
    verifier(await onglet.evaluate("demarre") is False, "un appui qui change de bouton n'en lance aucun")
    await onglet.context.close()
    # ---------- IndexedDB ne répond jamais ----------
    onglet, errs = await page(
        playwright,
        navigateur,
        "Object.defineProperty(window, 'indexedDB', {value:{open(){ return {}; }}, configurable:true})",
    )
    await onglet.wait_for_timeout(600)
    await onglet.locator("#btnStart").tap()
    await onglet.wait_for_timeout(600)
    verifier((await parti(onglet))[1] != "none", "stockage muet : on attend d'abord la préparation")
    await onglet.wait_for_timeout(5600)
    verifier(
        await parti(onglet) == [True, "none", True],
        f"stockage muet : Glacis démarre après le délai : {await parti(onglet)}",
    )
    await onglet.context.close()
    return onglet, errs


async def verifier_erreur_de_preparation(playwright, navigateur):
    """Vérifie qu'une erreur pendant la préparation est dite sous les boutons et que Glacis démarre quand même."""
    # ---------- une erreur pendant la préparation ----------
    onglet, errs = await page(playwright, navigateur)
    await onglet.wait_for_timeout(1200)
    await onglet.evaluate("Depart.etape('essai', () => { throw new Error('panne simulée'); }), 0")
    resultat = await onglet.evaluate(
        "[document.querySelector('#startNote').textContent, document.querySelector('#startNote').classList.contains('demarrageProbleme')]"
    )
    verifier(
        "panne simulée" in resultat[0] and "(essai)" in resultat[0] and resultat[1],
        f"erreur d'une étape dite sous les boutons : {resultat}",
    )
    await onglet.locator("#btnStart").tap()
    await onglet.wait_for_timeout(1500)
    verifier(
        await parti(onglet) == [True, "none", True],
        f"après une erreur d'étape : Glacis démarre quand même : {await parti(onglet)}",
    )
    verifier(
        await onglet.evaluate("JournalErreurs.liste().some(x => /démarrage : essai/.test(x.endroit || ''))"),
        "erreur notée au journal",
    )
    await onglet.context.close()


async def verifier_programme_casse(navigateur):
    """Vérifie que l'accueil dit qu'un programme cassé, ou refusé par la politique de contenu, n'a pas démarré."""
    # ---------- le programme ne se charge pas : écrit dans une langue que le navigateur ne lit pas, puis changé ----------
    # Cassé mais connu de la politique de contenu (son empreinte est refaite) : le navigateur dit l'erreur, l'accueil la montre.
    resultat = await note_de_la_page_cassee(navigateur, empreinte_refaite=True, attente=800)
    verifier(
        resultat[1] is False
        and resultat[2] == "undefined"
        and "Un problème gêne le démarrage de Glacis" in resultat[0]
        and "notez ce message" in resultat[0],
        f"programme coupé : l'accueil le dit : {resultat}",
    )
    # Changé après la construction : la politique de contenu le refuse sans erreur ; l'accueil ne reste pas muet pour autant.
    resultat = await note_de_la_page_cassee(navigateur, empreinte_refaite=False, attente=2500)
    verifier(
        resultat[1:] == [False, "undefined"] and "n'a pas démarré sur cet appareil" in resultat[0],
        f"programme refusé par la politique : l'accueil le dit : {resultat}",
    )


def page_cassee(empreinte_refaite):
    """La page dont le programme est abîmé en son milieu ; avec empreinte_refaite, sa politique de contenu l'admet."""
    brut = (RACINE / "dist" / "Glacis.html").read_text(encoding="utf8")
    debut = brut.rindex("<script>", 0, brut.index("// tout le script en mode strict")) + len("<script>")
    fin = brut.index("</script>", debut)
    programme, casse = brut[debut:fin], brut[debut : (debut + fin) // 2] + "const Applis = {{{ ;"
    page = brut[:debut] + casse + "</script><i id=finPage hidden></i></body></html>"
    if not empreinte_refaite:
        return page
    connue, refaite = empreintes([programme, casse])
    assert page.count(connue) == 1, "l'empreinte du programme est dans la politique de contenu de la page"
    return page.replace(connue, refaite)


async def note_de_la_page_cassee(navigateur, empreinte_refaite, attente):
    """Ouvre la page abîmée (page_cassee) ; rend, après « attente » ms, la note de l'accueil et si le programme a démarré."""
    casse = page_cassee(empreinte_refaite).encode()

    class PageCassee(http.server.BaseHTTPRequestHandler):
        def log_message(self, *arguments):
            pass

        def do_GET(self):
            """Sert une page que le serveur de test a volontairement abîmée."""
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(casse)))
            self.end_headers()
            self.wfile.write(casse)

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), PageCassee)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    ctx = await navigateur.new_context(viewport={"width": 1180, "height": 820})
    onglet = await ctx.new_page()
    await onglet.goto(f"http://127.0.0.1:{srv.server_address[1]}/Glacis.html")
    await onglet.wait_for_timeout(attente)
    resultat = await onglet.evaluate(
        "[document.querySelector('#startNote').textContent, __depart.pret, typeof demarrer]"
    )
    srv.shutdown()
    await ctx.close()
    return resultat


async def verifier_sans_javascript(navigateur):
    """Vérifie que sans JavaScript le texte écrit d'avance dit quoi faire."""
    # ---------- sans JavaScript (aperçu de fichier qui le coupe) : le texte écrit d'avance dit quoi faire ----------
    ctx = await navigateur.new_context(viewport={"width": 1180, "height": 820}, java_script_enabled=False)
    onglet = await ctx.new_page()
    await onglet.goto(url())
    await onglet.wait_for_timeout(800)
    resultat = await onglet.inner_text("#startNote")
    verifier(
        "ne peut pas démarrer dans cet aperçu" in resultat
        and "glacis-classe.fr" in resultat
        and await onglet.locator("#startNote").is_visible(),
        f"sans JavaScript : le message écrit d'avance est visible : {resultat}",
    )
    await ctx.close()
    # ---------- programme lent à arriver : « Chargement de Glacis… », puis les secondes ----------
    brut2 = (RACINE / "dist" / "Glacis.html").read_bytes()
    k = brut2.index(b'<script type="application/json" id="donneesGeographiques">')  # avant le programme

    class Lent(http.server.BaseHTTPRequestHandler):
        def log_message(self, *arguments):
            pass

        def do_GET(self):
            """Sert la page lentement : le début arrive, puis une pause, puis la fin."""
            import time

            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(brut2)))
            self.end_headers()
            self.wfile.write(brut2[:k])
            self.wfile.flush()
            time.sleep(5)
            self.wfile.write(brut2[k:])

    srv2 = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Lent)
    threading.Thread(target=srv2.serve_forever, daemon=True).start()
    ctx = await navigateur.new_context(viewport={"width": 1180, "height": 820})
    onglet = await ctx.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    return onglet, errs, ctx, brut2, k, srv2


async def verifier_chargement_lent(onglet, errs, ctx, srv2):
    """Vérifie les messages de la note d'accueil au fil d'un chargement lent."""
    # Durcissement du 21 novembre 2026 : les messages de la note d'accueil sont relevés dans la page, au fil du chargement
    # (les 5 s que le serveur fait attendre), plus en la lisant à 1,2 s puis à 3,8 s : sur une machine chargée, la
    # lecture tombait à côté (déjà les secondes, ou déjà le programme arrivé).
    await onglet.add_init_script(
        """window.__notes = []; new MutationObserver(() => { const n = document.querySelector('#startNote'); if (!n) return;
      const t = n.textContent.trim(); if (t !== __notes.at(-1)) __notes.push(t); }).observe(document, {subtree:true, childList:true, characterData:true})"""
    )
    await onglet.goto(f"http://127.0.0.1:{srv2.server_address[1]}/Glacis.html", wait_until="commit")
    verifier(
        await jusqua(onglet, "document.readyState === 'complete' && window.__depart?.pret", 60000),
        "le programme finit par arriver",
    )
    notes = await onglet.evaluate("__notes")
    rang_chargement = notes.index("Chargement de Glacis…") if "Chargement de Glacis…" in notes else -1
    verifier(
        rang_chargement >= 0
        and any(n.startswith("Chargement de Glacis… (") and n.endswith(" s)") for n in notes[rang_chargement + 1 :]),
        f"programme qui tarde : « Chargement de Glacis… » puis les secondes : {notes}",
    )
    await onglet.wait_for_timeout(500)
    etat_depart = await onglet.evaluate(
        "[__depart.pret, document.querySelector('#startNote').classList.contains('demarrageProbleme'), !!document.querySelector('#finPage')]"
    )
    verifier(
        etat_depart == [True, False, True],
        f"le programme arrivé, le message de chargement cède la place : {etat_depart}",
    )
    verifier(not errs, f"aucune erreur : {errs}")
    srv2.shutdown()
    await ctx.close()


async def verifier_fichier_coupe(navigateur, brut2, k):
    """Vérifie le message quand le fichier arrive coupé, sans la fin ni le programme."""
    # ---------- fichier arrivé coupé (sans la fin ni le programme) ----------
    coupe = brut2[: k + 100000]  # au milieu des données des cartes : ni programme ni fin

    class Coupe(http.server.BaseHTTPRequestHandler):
        def log_message(self, *arguments):
            pass

        def do_GET(self):
            """Sert une page arrivée coupée, sans sa fin ni le programme."""
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(coupe)))
            self.end_headers()
            self.wfile.write(coupe)

    srv3 = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Coupe)
    threading.Thread(target=srv3.serve_forever, daemon=True).start()
    ctx = await navigateur.new_context(viewport={"width": 1180, "height": 820})
    onglet = await ctx.new_page()
    await onglet.goto(f"http://127.0.0.1:{srv3.server_address[1]}/Glacis.html")
    await onglet.wait_for_timeout(2500)
    resultat = await onglet.inner_text("#startNote")
    verifier(
        "n'est arrivé qu'en partie" in resultat and "glacis-classe.fr" in resultat,
        f"fichier coupé : l'accueil le dit : {resultat}",
    )
    srv3.shutdown()
    await ctx.close()
    print("erreurs: aucune")
    await navigateur.close()


async def main():
    """Vérifie le départ de Glacis quand tout se passe mal : bouton couvert, erreur de préparation, JavaScript coupé, chargement lent, fichier coupé."""
    async with async_playwright() as playwright:
        navigateur, onglet, errs = await verifier_accueil_ordinaire(playwright)
        onglet, errs = await verifier_bouton_couvert(playwright, navigateur, onglet)
        await verifier_erreur_de_preparation(playwright, navigateur)
        await verifier_programme_casse(navigateur)
        onglet, errs, ctx, brut2, k, srv2 = await verifier_sans_javascript(navigateur)
        await verifier_chargement_lent(onglet, errs, ctx, srv2)
        await verifier_fichier_coupe(navigateur, brut2, k)


asyncio.run(main())
