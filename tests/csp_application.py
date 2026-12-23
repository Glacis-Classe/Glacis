"""Politique de contenu (CSP) de l'application Windows (audit de sécurité) : la page servie
avec la politique de tauri/src-tauri/tauri.conf.json, empreintes des scripts comprises, comme Tauri l'applique
(tests/csp_serveur.py). Classe, 1366 × 768 :
- tout ce qui charge du code ou des ressources marche sans aucune violation : démarrage, dossier, PDF (pdf.js et son
  fil à part), Word avec image, image d'un document, tableau avec image de la banque et billets, Numération, Accueil
  avec carte, œuvre et Ce jour-là, Explorer, classe de démonstration dans son cadre, impression A4 ;
- une injection de HTML avec un attribut d'événement (<img onerror>) n'exécute RIEN : la politique la bloque ;
- une requête vers un site inconnu est bloquée (connect-src), le site des mises à jour reste joignable."""

import asyncio, base64, io, zipfile
from playwright.async_api import async_playwright
from commun import lancer
from csp_serveur import ServeurCsp
from pdf_fixtures import pdf_pages

VIOLATIONS = """(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e =>
  window.__csp.push(e.effectiveDirective + ' ' + (e.blockedURI || '').slice(0, 40) + ' ' + (e.sourceFile || '').slice(-30) + ':' + e.lineNumber)); })()"""
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)
XMLNS_W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


async def attendre(page, expr, timeout=10000):
    """wait_for_function évalue une chaîne avec eval, que la politique interdit (comme dans l'application) : on interroge."""
    for _ in range(timeout // 100):
        if await page.evaluate(expr):
            return
        await asyncio.sleep(0.1)
    raise AssertionError("délai dépassé : " + expr[:90])


def docx_avec_image():
    """Fabrique un petit fichier Word avec une image et le rend encodé en base64."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w") as archive:
        archive.writestr(
            "word/document.xml",
            f'<?xml version="1.0"?><w:document {XMLNS_W} xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'
            '<w:p><w:r><w:rPr><w:color w:val="C00000"/></w:rPr><w:t>Le loup</w:t></w:r></w:p>'
            '<w:p><w:r><w:drawing><wp:inline><wp:extent cx="952500" cy="952500"/><a:graphic><a:graphicData><a:blip r:embed="rId9"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
            "</w:body></w:document>",
        )
        archive.writestr(
            "word/_rels/document.xml.rels",
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/i.png"/></Relationships>',
        )
        archive.writestr("word/media/i.png", PNG)
    return base64.b64encode(tampon.getvalue()).decode()


async def verifier_le_demarrage_et_les_dossiers(page, erreurs, base):
    """Vérifie que le démarrage, le dossier et les documents marchent sans violation de la politique de contenu."""
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(base + "/Glacis.html?t=2026-11-13T10:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")
    await page.evaluate("async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }")
    await page.wait_for_timeout(600)
    assert await page.evaluate("!!Store.dir"), "dossier"

    # ----- PDF : pdf.js (script recréé depuis son texte, autorisé par son empreinte) et son fil à part (blob:)
    pdf = base64.b64encode(pdf_pages(2)).decode()
    await page.evaluate(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'deux.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})}); }""",
        pdf,
    )
    try:
        await attendre(
            page,
            "Object.values(FenDoc.fenetres).some(f => f.documentOuvert.nom === 'deux.pdf' && f.panneau.querySelector('.fenetreDocumentPage')?.textContent === '1 / 2' && !!f.panneau.querySelector('canvas'))",
            15000,
        )
    except AssertionError:
        print(
            "ÉTAT",
            await page.evaluate(
                "JSON.stringify({csp:window.__csp, lib:!!window.pdfjsLib, fen:Object.values(FenDoc.fenetres).map(f => [f.documentOuvert.nom, f.nb, f.panneau.textContent.slice(0, 120)])})"
            ),
        )
        raise
    assert await page.evaluate("!!window.pdfjsLib && !!pdfjsLib.GlobalWorkerOptions.workerPort"), "pdf.js et son fil"


async def verifier_word_avec_image(page):
    """Vérifie un document Word avec image, une image seule, puis les images des tableaux (banque, billets)."""
    # ----- Word avec image, image seule
    await page.evaluate(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'loup.docx', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])}); }""",
        docx_avec_image(),
    )
    await attendre(
        page,
        "Object.values(FenDoc.fenetres).some(f => f.documentOuvert.nom === 'loup.docx' && f.panneau.querySelector('img')?.complete && f.panneau.querySelector('img').naturalWidth > 0)",
        10000,
    )
    await page.evaluate(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'point.png', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'image/png'})}); }""",
        base64.b64encode(PNG).decode(),
    )
    await attendre(
        page,
        "Object.values(FenDoc.fenetres).some(f => f.documentOuvert.nom === 'point.png' && f.panneau.querySelector('img')?.naturalWidth > 0)",
        10000,
    )
    await page.evaluate("Object.keys(FenDoc.fenetres).forEach(id => Panneaux.fermer(id)); 0")
    await page.wait_for_timeout(300)

    # ----- tableaux : image de la banque (SVG intégré), billets de la Numération
    await page.evaluate(
        "afficherVue('tab'); Tableau.regler(t => t.type = 'blanc'); Tableau.rendre(); BanqueImages.ajouter(BANQUE_CP[0]); 0"
    )
    await page.wait_for_timeout(600)
    assert await page.evaluate(
        "(() => { const i = document.querySelector('#surfaceDuTableau .tableauBlancElement img'); return !!i && i.complete && i.naturalWidth > 0; })()"
    ), "image de la banque"
    await page.evaluate("Tableau.regler(t => t.type = 'maths'); Tableau.rendre(); 0")
    await page.wait_for_timeout(600)


async def verifier_les_applis_integrees(page):
    """Chaque appli intégrée s'ouvre et ses scripts s'exécutent : elle déclare sa barre par le pont. Dans un cadre
    « blob: » (navigateur, ou application sans dossier connecté), ses scripts ne passent que par leurs empreintes
    (build/empreintes_applis.py) : sans elles, l'appli restait blanche (18 décembre 2026)."""
    ouvertes = await page.evaluate(
        """async () => { const out = [];
              for (const appli of Applis.integrees()) {
                await Applis.lancer(appli);
                for (let essai = 0; essai < 40 && !Applis.scene?.barre; essai++) await new Promise(fin => setTimeout(fin, 100));
                out.push(appli.id + (Applis.scene?.barre ? '' : ' : rien déclaré'));
                Applis.quitterScene(false, appli.id);
              }
              return out; }"""
    )
    assert ouvertes and all(" : " not in x for x in ouvertes), f"applis intégrées sous la politique : {ouvertes}"


async def verifier_l_accueil_et_les_cartes(page):
    """Vérifie l'Accueil : carte, œuvre, Ce jour-là, avec leurs images intégrées."""
    # ----- Accueil : carte, œuvre, ce jour-là (cartes et images intégrées)
    await page.evaluate(
        """(() => { const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'cejour',x:1,y:1,taille:'grand'},{type:'carte',x:3,y:1,taille:'grand'},{type:'oeuvre',x:1,y:3,taille:'moyen'}]};
              Store.set('prefs', p); afficherVue('journee'); Widgets.dessiner(); })()"""
    )
    await page.wait_for_timeout(800)
    assert await page.evaluate("!!document.querySelector('[data-type-widget=carte] svg path')"), "carte de l'Accueil"

    # le lecteur audio a été retiré le 15 novembre 2026 (à réimplanter autrement)
    assert await page.evaluate("typeof LecteurAudio === 'undefined' && !document.querySelector('.lecteurAudio')")

    # ----- Explorer, impression A4 (cadre écrit par la page), classe de démonstration
    await page.evaluate("Applis.ouvrir(); 0")
    await page.wait_for_timeout(500)
    await verifier_les_applis_integrees(page)
    await page.evaluate("Applis.fermer(); 0")
    await page.wait_for_timeout(300)
    await page.evaluate(
        "window.__sansImpression = true; A4.imprimerFiche('Essai', ['<div class=\"page\"><p>Bonjour</p></div>']); 0"
    )
    await page.wait_for_timeout(300)
    await page.evaluate("Demonstration.ouvrir(); 0")
    await attendre(page, "[...document.querySelectorAll('#demoCadre')].length === 1")
    cadre = None
    for _ in range(80):
        cadre = next((x for x in page.frames if "classe-demo" in x.url), None)
        if cadre:
            try:
                if await cadre.evaluate("typeof demarre !== 'undefined' && demarre"):
                    break
            except Exception:
                pass
        await page.wait_for_timeout(250)
    assert cadre and await cadre.evaluate("typeof demarre !== 'undefined' && demarre"), (
        "classe de démonstration démarrée sous la politique"
    )
    dans_cadre = await cadre.evaluate("window.__csp || []")
    await page.evaluate("Demonstration.fermer(); 0")
    await page.wait_for_timeout(400)
    return dans_cadre


async def verifier_aucune_violation(page, dans_cadre, serveur, erreurs, navigateur):
    """Vérifie qu'il n'y a eu aucune violation, ni dans la page ni dans le cadre, et que l'injection de HTML est bloquée."""
    # ----- aucune violation jusqu'ici, ni dans la page ni dans le cadre
    violations = await page.evaluate("window.__csp")
    assert violations == [] and dans_cadre == [], f"violations : page {violations}, cadre {dans_cadre}"

    # ----- une injection d'attribut d'événement n'exécute rien ; un site inconnu est injoignable
    await page.evaluate(
        """document.body.insertAdjacentHTML('beforeend', '<img id="piege" src="data:," onerror="window.__piege = 1"><svg onload="window.__piege = 2"></svg>'); 0"""
    )
    await page.wait_for_timeout(500)
    assert await page.evaluate("window.__piege") is None, "injection exécutée malgré la politique"
    reseau = await page.evaluate("""async () => { const out = [];
              for (const u of ['https://exemple.invalid/fuite', 'https://glacis-classe.fr/versions.json'])
                try { await fetch(u); out.push('ok'); } catch (e) { out.push('bloqué'); }
              return out; }""")
    assert reseau == ["bloqué", "ok"], f"réseau : {reseau}"
    violations = await page.evaluate("window.__csp")
    assert (
        any(x.startswith("script-src-attr") for x in violations)
        and any(x.startswith("connect-src") for x in violations)
        and len(violations) <= 4
    ), f"violations attendues : {violations}"
    await page.wait_for_timeout(800)
    rapports = serveur.rapports()
    assert rapports, "rapports du navigateur non reçus"
    assert not erreurs, erreurs
    await navigateur.close()


async def main():
    """Sert la page avec la politique de contenu de l'application, puis déroule les vérifications sans violation."""
    serveur = ServeurCsp()
    with serveur as base:
        async with async_playwright() as playwright:
            navigateur = await lancer(playwright)
            contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            await contexte.add_init_script(VIOLATIONS)
            await contexte.route(
                "https://glacis-classe.fr/**",
                lambda route: route.fulfill(
                    status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="{}"
                ),
            )
            page = await contexte.new_page()
            erreurs = []
            await verifier_le_demarrage_et_les_dossiers(page, erreurs, base)
            await verifier_word_avec_image(page)
            dans_cadre = await verifier_l_accueil_et_les_cartes(page)
            await verifier_aucune_violation(page, dans_cadre, serveur, erreurs, navigateur)
    print(
        "Politique de l'application : PDF, Word, images, tableaux, Accueil, Explorer, impression et démonstration sans violation ;"
        " injection et site inconnu bloqués"
    )
    print("erreurs: aucune")


asyncio.run(main())
