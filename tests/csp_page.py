"""Politique de contenu de la page (balise <meta> de src/index.html, écrite par build/politique_page.py) : la page ouverte
depuis le disque (file://), comme la page HTML téléchargée, sans serveur ni application autour d'elle, 1366 × 768 :
- un script venu d'ailleurs ne s'exécute pas, quelle que soit la façon de le glisser dans la page ;
- rien ne part vers un site inconnu, ni requête ni image (un petit serveur compte ce qu'il reçoit) ;
- le site des mises à jour et les adresses « data: » et « blob: » restent joignables ;
- ce que Glacis exécute marche sans aucune violation : un PDF (pdf.js et son fil à part), chaque appli intégrée, la
  classe de démonstration dans son cadre, l'impression ;
- tout ce que permettent l'application et le site est permis ici aussi : leurs politiques s'ajoutent à celle-ci, et un
  oubli y bloquerait un écran ;
- la construction refuse une page dont sa propre politique bloquerait un script.
Joué aussi sous WebKit, le moteur de Safari et de l'iPad (docs/TESTS.md § 1 decies)."""

import asyncio, base64, http.server, json, re, sys, threading
from playwright.async_api import async_playwright
from commun import RACINE, jusqua, lancer, url, verifier
from pdf_fixtures import pdf_pages

sys.path.insert(0, str(RACINE / "build"))
from politique_page import scripts_autorises  # noqa: E402

VIOLATIONS = """(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', evenement =>
  window.__csp.push(evenement.effectiveDirective + ' ' + (evenement.blockedURI || '').slice(0, 40))); })()"""

# Les façons d'exécuter un script glissé dans un texte affiché : chacune laisserait son nom dans window.__piege.
PIEGES = """() => { window.__piege = [];
  document.body.insertAdjacentHTML('beforeend', `<div id="pieges"><img src="data:," onerror="__piege.push('image')">
    <svg onload="__piege.push('dessin')"></svg><iframe srcdoc="<script>parent.__piege.push('cadre')</scr` + `ipt>"></iframe>
    <a href="javascript:__piege.push('lien')">lien</a></div>`);
  document.querySelector('#pieges a').click();
  const balise = document.createElement('script');
  balise.textContent = "__piege.push('balise')";
  document.head.append(balise);
}"""


class ServeurTemoin:
    """Un site inconnu de Glacis, sur cet ordinateur : il retient chaque adresse demandée."""

    def __enter__(self):
        """Démarre le serveur sur un port libre ; « adresse » est la sienne, « recues » ce qu'on lui a demandé."""
        recues = self.recues = []

        class Reponse(http.server.BaseHTTPRequestHandler):
            def log_message(self, *arguments):
                pass

            def do_GET(self):
                """Note l'adresse demandée et répond, lisible de partout."""
                recues.append(self.path)
                self.send_response(200)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()

        self.serveur = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Reponse)
        threading.Thread(target=self.serveur.serve_forever, daemon=True).start()
        self.adresse = f"http://127.0.0.1:{self.serveur.server_address[1]}"
        return self

    def __exit__(self, *arguments):
        self.serveur.shutdown()
        self.serveur.server_close()


async def joindre(page, adresse):
    """Essaie de joindre une adresse par fetch et rend « ok » ou « refusé »."""
    return await page.evaluate(
        "async adresse => { try { await fetch(adresse); return 'ok'; } catch { return 'refusé'; } }", adresse
    )


def directives(politique):
    """Une politique écrite en texte, rangée : { directive: ensemble de ses sources }."""
    morceaux = [morceau.split() for morceau in politique.split(";") if morceau.strip()]
    return {nom: set(sources) for nom, *sources in morceaux}


def politiques_voisines():
    """La politique de l'application (tauri.conf.json) et celle du site (site/_headers, bloc __GLACIS__)."""
    configuration = json.loads((RACINE / "tauri/src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
    application = {nom: set(sources.split()) for nom, sources in configuration["app"]["security"]["csp"].items()}
    entetes = (RACINE / "site/_headers").read_text(encoding="utf-8")
    site = re.search(r"^__GLACIS__\n\s+Content-Security-Policy: (.+)$", entetes, re.M).group(1)
    return {"application": application, "site": directives(site)}


def verifier_les_voisines(politique):
    """Chaque source permise par l'application ou le site l'est par la page (les scripts : seulement par empreinte)."""
    de_la_page = directives(politique)
    verifier("script-src" in de_la_page, f"script-src absent : {politique[:200]}")
    verifier(
        all(source.startswith("'sha256-") for source in de_la_page.get("script-src", ["absent"])),
        "script-src : des empreintes seulement",
    )
    for nom, voisine in politiques_voisines().items():
        for directive, sources in voisine.items():
            if directive in ("script-src", "frame-ancestors"):  # frame-ancestors : sans effet dans une balise <meta>
                continue
            manque = sources - de_la_page.get(directive, set())
            verifier(not manque, f"{directive} : permis par {nom}, refusé par la page : {sorted(manque)}")


def verifier_la_construction():
    """La construction s'arrête sur un attribut d'évènement ou un script lié : la politique les bloquerait à l'ouverture."""
    verifier("'sha256-" in scripts_autorises("<script>let nombre = 1;</script>"), "script de la page : son empreinte")
    for page in ('<button onclick="ouvrir()">Ouvrir</button>', '<script src="autre.js"></script>'):
        try:
            scripts_autorises(page)
        except SystemExit:
            continue
        verifier(False, f"page acceptée à la construction, bloquée à l'ouverture : {page}")


async def verifier_les_pieges(page):
    """Aucun script venu d'ailleurs ne s'exécute ; aucune requête ni image ne part vers un site inconnu."""
    await page.evaluate(PIEGES)
    with ServeurTemoin() as inconnu:
        verifier(await joindre(page, inconnu.adresse + "/requete") == "refusé", "site inconnu : refusé")
        await page.evaluate(
            """adresse => document.querySelector('#pieges').insertAdjacentHTML('beforeend',
              `<img src="${adresse}/image"><p style="background:url(${adresse}/fond)">fond</p>`)""",
            inconnu.adresse,
        )
        await page.wait_for_timeout(800)
        verifier(not inconnu.recues, f"demandes parties vers un site inconnu : {inconnu.recues}")
    executes = await page.evaluate("window.__piege")
    verifier(executes == [], f"scripts exécutés malgré la politique : {executes}")
    verifier(
        any(violation.startswith("script-src") for violation in await page.evaluate("window.__csp")),
        "violation script-src notée",
    )
    await page.evaluate("document.querySelector('#pieges').remove(); window.__csp = []")


async def verifier_les_adresses_permises(page):
    """Le site des mises à jour est joignable ; les adresses « data: » et « blob: » restent lisibles."""
    verifier(await joindre(page, "https://glacis-classe.fr/versions.json") == "ok", "site des mises à jour joignable")
    verifier(await joindre(page, "data:text/plain,bonjour") == "ok", "adresse data: lisible")
    texte_lu = await page.evaluate(
        "async () => (await (await fetch(URL.createObjectURL(new Blob(['bonjour'])))).text())"
    )
    verifier(texte_lu == "bonjour", f"adresse blob: lisible : {texte_lu}")


async def verifier_le_pdf(page):
    """Un PDF s'ouvre : pdf.js, exécuté depuis son texte, et son fil à part."""
    pdf = base64.b64encode(pdf_pages(2)).decode()
    await page.evaluate(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'deux.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})}); }""",
        pdf,
    )
    verifier(
        await jusqua(
            page,
            "Object.values(FenDoc.fenetres).some(f => f.documentOuvert.nom === 'deux.pdf' && !!f.panneau.querySelector('canvas'))",
        ),
        "PDF affiché",
    )
    verifier(await page.evaluate("!!pdfjsLib.GlobalWorkerOptions.workerPort"), "pdf.js a son fil à part")


async def verifier_les_applis(page):
    """Chaque appli intégrée s'ouvre et ses scripts s'exécutent : elle déclare sa barre par le pont."""
    muettes = await page.evaluate(
        """async () => { const muettes = [];
          for (const appli of Applis.integrees()) {
            await Applis.lancer(appli);
            for (let essai = 0; essai < 100 && !Applis.scene?.barre; essai++) await new Promise(fin => setTimeout(fin, 100));
            if (!Applis.scene?.barre) muettes.push(appli.id);
            Applis.quitterScene(false, appli.id);
          }
          return muettes; }"""
    )
    verifier(muettes == [], f"applis intégrées restées blanches : {muettes}")
    verifier(await page.evaluate("Applis.integrees().length") >= 4, "les applis intégrées sont là")


async def verifier_la_demonstration_et_l_impression(page):
    """La classe de démonstration démarre dans son cadre ; une fiche se prépare à l'impression."""
    await page.evaluate(
        "window.__sansImpression = true; A4.imprimerFiche('Essai', ['<div class=\"page\"><p>Bonjour</p></div>']); 0"
    )
    await page.evaluate("Demonstration.ouvrir(); 0")
    cadre = None
    for _ in range(120):
        cadre = next((autre for autre in page.frames if "classe-demo" in autre.url), None)
        if cadre and await jusqua(cadre, "typeof demarre !== 'undefined' && demarre", 20000):
            break
        await asyncio.sleep(0.25)
    verifier(cadre is not None, "classe de démonstration : son cadre s'ouvre")
    if cadre:
        verifier(await cadre.evaluate("typeof demarre !== 'undefined' && demarre"), "classe de démonstration démarrée")
    await page.evaluate("Demonstration.fermer(); 0")


async def main():
    """Ouvre la page depuis le disque et vérifie ce que sa politique laisse passer ou bloque."""
    verifier_la_construction()
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page = await (await navigateur.new_context(viewport={"width": 1366, "height": 768})).new_page()
        erreurs = []
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.add_init_script(VIOLATIONS)
        await page.goto(url() + "?t=2026-11-13T10:20")
        verifier_les_voisines(
            await page.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''")
        )
        await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
        await page.click("#btnStart")
        await page.locator("#start").wait_for(state="hidden")
        await page.wait_for_timeout(600)
        await verifier_les_adresses_permises(page)
        await verifier_le_pdf(page)
        await verifier_les_applis(page)
        await verifier_la_demonstration_et_l_impression(page)
        violations = await page.evaluate("window.__csp")
        verifier(violations == [], f"Glacis au travail : aucune violation : {violations}")
        await verifier_les_pieges(page)
        verifier(not erreurs, f"erreurs JS : {erreurs}")
        print("erreurs:", erreurs or "aucune")
        await navigateur.close()


asyncio.run(main())
