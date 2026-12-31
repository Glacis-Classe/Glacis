"""Sécurité : attente après des codes de protection faux, fiches de l'Atelier contrôlées avant d'entrer dans la page.

- Code de protection : après 3 codes faux de suite, fenêtre annulée ou page rechargée entre eux ou non, il faut attendre
  30 s avant de réessayer, puis 1 min, 2 min… (15 min au plus) ;
  pendant l'attente, aucun clavier n'est proposé ; l'attente est gardée dans le navigateur (elle tient au rechargement) ;
  le bon code l'efface ; le message d'échec ne dit plus comment retirer le code (la marche à suivre est dans Réglages).
- Atelier : une fiche relue (atelier/fiches.json, brouillon) est contrôlée avant d'aller dans la page : identifiant
  d'élément sûr, nombres seulement là où le HTML attend un nombre, couleur reconnue, image copiée dans la fiche (aucune
  adresse vers un autre site), type inconnu retiré, format inconnu remplacé par A5. Les fiches de la banque passent ce
  contrôle sans le moindre changement.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# Une fiche « piégée », comme pourrait l'être un fichier modifié à la main ou venu d'ailleurs.
FICHE_PIEGEE = """({
  nom: 'Piégée', format: 'zz',
  pages: [{ elements: [
    { id: 'e1" onmouseover="alert(1)', type: 'texte', x: '10mm"><img src=x onerror=alert(2)>', y: 5, w: 80, h: 8,
      texte: 'Bonjour', taille: 13, interligne: 1.25, couleur: 'red;background:url(//pirate.example/x)', numero: 0 },
    { id: 'e2', type: 'image', x: 0, y: 20, w: 60, h: 40, src: 'https://pirate.example/x.png', ratio: 1.5 },
    { id: 'e3', type: 'script', x: 0, y: 0 },
    { id: 'e4', type: 'droite', x: 0, y: 70, w: 128, h: 16, de: '0,5', jusqua: 10, pas: 1, etiq: 1, vides: '' },
  ] }],
})"""


async def taper(page, code):
    """Tape le code sur le clavier affiché, puis attend que ce clavier-là se ferme (le suivant est neuf)."""
    await page.locator(".codeSecretPave").wait_for()
    clavier = await page.query_selector(".codeSecretPave")
    for chiffre in code:
        await (await clavier.query_selector(f'[data-touche="{chiffre}"]')).click()
    await page.wait_for_function("el => !el.isConnected", arg=clavier)


async def toasts(page):
    """Le texte des avis affichés."""
    return " | ".join(await page.locator(".toast").all_inner_texts())


async def ouvrir_glacis(page):
    """Passe l'écran d'accueil."""
    await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await page.click("#btnStart")
    await page.wait_for_function("!document.querySelector('#start').offsetParent")


async def verifier_code(page):
    """F3 : attente après 3 codes faux, gardée au rechargement, effacée par le bon code, doublée à chaque série."""
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    await page.evaluate("window.reponse = 'attente'; Code.demander('Essai').then(r => window.reponse = r), 0")
    for _ in range(3):
        await taper(page, "0000")
    await page.wait_for_function("window.reponse === false")
    message = await toasts(page)
    verifier("Nouvel essai possible dans 30 s" in message, f"attente annoncée : {message}")
    verifier("codeHash" not in message and "preferences.json" not in message, f"méthode retirée : {message}")
    verifier("Réglages › Code de protection" in message, f"où trouver la marche à suivre : {message}")
    garde = await page.evaluate("JSON.parse(localStorage.getItem(PREFIXE_DES_CLES + '-code-attente'))")
    verifier(garde and garde["series"] == 1, f"attente gardée dans le navigateur : {garde}")

    # pendant l'attente : refus immédiat, sans clavier
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    refus = await page.evaluate("Code.demander('Essai')")
    verifier(refus is False, "refus pendant l'attente")
    verifier(await page.locator(".codeSecretPave").count() == 0, "aucun clavier pendant l'attente")
    verifier("Trop de codes faux. Réessayez dans" in await toasts(page), "message d'attente")

    # l'attente tient au rechargement de la page
    await page.reload()
    await ouvrir_glacis(page)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    verifier(await page.evaluate("Code.demander('Essai')") is False, "attente gardée après rechargement")
    verifier(await page.locator(".codeSecretPave").count() == 0, "aucun clavier après rechargement")

    # attente finie : le bon code passe et efface l'attente
    reste = await page.evaluate(
        "(JSON.parse(localStorage.getItem(PREFIXE_DES_CLES + '-code-attente')).jusqua - Date.now()) / 1000"
    )
    await page.clock.fast_forward(int((reste + 1) * 1000))
    await page.evaluate("window.reponse = 'attente'; Code.demander('Essai').then(r => window.reponse = r), 0")
    await taper(page, "1234")
    await page.wait_for_function("window.reponse === true")
    verifier(await page.evaluate("localStorage.getItem(PREFIXE_DES_CLES + '-code-attente')") is None, "attente effacée")

    # l'attente double à chaque série (2e série : 1 min), jusqu'à 15 min (7e série et suivantes)
    for series_avant, attendue in ((1, 60), (6, 900), (9, 900)):
        await page.evaluate(
            f"Code.verrouiller(false); localStorage.setItem(PREFIXE_DES_CLES + '-code-attente', JSON.stringify({{ series: {series_avant}, jusqua: 0 }}))"
        )
        await page.evaluate("window.reponse = 'attente'; Code.demander('Essai').then(r => window.reponse = r), 0")
        for _ in range(3):
            await taper(page, "0000")
        await page.wait_for_function("window.reponse === false")
        duree = await page.evaluate(
            "Math.round((JSON.parse(localStorage.getItem(PREFIXE_DES_CLES + '-code-attente')).jusqua - Date.now()) / 1000)"
        )
        verifier(duree == attendue, f"attente après la série {series_avant + 1} : {duree} s au lieu de {attendue}")
    await page.evaluate("localStorage.removeItem(PREFIXE_DES_CLES + '-code-attente')")
    print("code de protection : attente après 3 codes faux, gardée, doublée, effacée par le bon code", flush=True)


async def un_code_faux_puis_annuler(page):
    """Demande le code, en tape un faux, puis annule la fenêtre."""
    await page.evaluate("Code.demander('Essai'), 0")
    await taper(page, "0000")
    await page.locator(".fenetreDialogue [data-annuler]").click()
    await page.wait_for_function("!document.querySelector('.codeSecretPave')")


async def verifier_le_compte(page):
    """Trois codes faux de suite donnent l'attente, même si la fenêtre a été annulée ou la page rechargée entre eux ; une
    seule erreur n'en donne pas, et le bon code remet le compte à zéro."""
    attente = "AttenteCode.restante()"
    await page.evaluate("Code.verrouiller(false); document.querySelectorAll('.toast').forEach(t => t.remove())")
    await un_code_faux_puis_annuler(page)
    verifier(await page.evaluate(attente) == 0, "une seule erreur ne fait pas attendre")
    await page.evaluate("Code.demander('Essai'), 0")
    await taper(page, "1234")
    await page.wait_for_function("Code.ouvert")
    await page.evaluate("Code.verrouiller(false)")
    await un_code_faux_puis_annuler(page)
    await un_code_faux_puis_annuler(page)
    verifier(await page.evaluate(attente) == 0, "le bon code a remis le compte à zéro")
    await page.reload()
    await ouvrir_glacis(page)
    await page.evaluate("window.reponse = 'attente'; Code.demander('Essai').then(r => window.reponse = r), 0")
    await taper(page, "0000")
    await page.wait_for_function("window.reponse === false")
    verifier(25 < await page.evaluate(attente) <= 30, "le troisième code faux fait attendre 30 s")
    await page.evaluate("AttenteCode.effacer()")
    print("code de protection : le compte tient à l'annulation et au rechargement", flush=True)


async def verifier_atelier(page):
    """F2 : fiche piégée nettoyée, « Mes fiches » contrôlées à la lecture, banque inchangée."""
    resultat = await page.evaluate(f"""() => {{
          const propre = Atelier.fichePropre(structuredClone({FICHE_PIEGEE}));
          const els = propre.pages[0].elements;
          const html = Atelier.pageHtml(propre.pages[0]);
          return {{
            format: propre.format,
            types: els.map(e => e.type),
            ids: els.map(e => e.id),
            x: els[0].x, coul: els[0].couleur, src: els[1].src, de: els[2].de,
            piege: /onerror|onmouseover|pirate\\.example/.test(html),
          }};
        }}""")
    verifier(resultat["format"] == "a5", f"format inconnu remplacé : {resultat}")
    verifier(resultat["types"] == ["texte", "image", "droite"], f"type inconnu retiré : {resultat}")
    verifier(
        all(i and i.startswith("e") and i[1:].isdigit() for i in resultat["ids"]), f"identifiants sûrs : {resultat}"
    )
    verifier(resultat["x"] == 0, f"position piégée remise à zéro : {resultat}")
    verifier(resultat["coul"] != "red;background:url(//pirate.example/x)", f"couleur refusée : {resultat}")
    verifier(resultat["src"] == "", f"image d'un autre site retirée : {resultat}")
    verifier(resultat["de"] == "0,5", f"nombre écrit en texte gardé : {resultat}")
    verifier(not resultat["piege"], "rien de piégé dans le HTML de la page")

    # les fiches enregistrées sont contrôlées à la lecture (miniatures de « Mes fiches » comprises)
    lue = await page.evaluate(f"""() => {{
          Store.set('atelier', {{ ...Store.get('atelier'), fiches: [{FICHE_PIEGEE}] }});
          const f = Atelier.fiches()[0];
          return {{ x: f.pages[0].elements[0].x, meme: Atelier.fiches() === Atelier.fiches(),
                   piege: /onerror|pirate\\.example/.test(Atelier.mini(f.pages[0], f.format, 170)) }};
        }}""")
    verifier(lue["x"] == 0 and lue["meme"] and not lue["piege"], f"Mes fiches contrôlées : {lue}")

    # aucune fiche de la banque n'est changée par le contrôle
    changees = await page.evaluate("""() => Atelier.banque().filter(b => {
          const fiche = { nom: b.id, format: b.fmt, pages: b.fabriquer() };
          return JSON.stringify(Atelier.fichePropre(structuredClone(fiche))) !== JSON.stringify(fiche);
        }).map(b => b.id + ' ' + b.fmt)""")
    verifier(not changees, f"fiches de la banque changées : {changees[:5]}")
    nombre = await page.evaluate("Atelier.banque().length")
    print(f"Atelier : fiche piégée nettoyée ; {nombre} fiches de la banque inchangées", flush=True)


async def main():
    """Ouvre Glacis avec un code défini, puis vérifie le code et l'Atelier."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
            page = await contexte.new_page()
            erreurs = []
            page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
            await page.clock.install()
            await page.goto(url() + "?t=2026-12-03T10:00")
            await page.wait_for_function("document.querySelector('#btnStart').onclick !== null")
            await page.evaluate("""async () => {
              const p = Store.get('prefs'); p.codeHash = await Code.empreinte('1234'); Store.set('prefs', p);
              Code.ouvert = false;
            }""")
            await ouvrir_glacis(page)
            await verifier_code(page)
            await verifier_le_compte(page)
            await verifier_atelier(page)
            verifier(not erreurs, erreurs)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
