"""Les métiers en images :
dix-huit images dessinées en code, un contraste d'au moins 3 entre l'objet et son fond, le distributeur sans main ;
les six pictogrammes des métiers du départ montrent d'office leur image, un autre pictogramme garde son dessin au trait ;
le widget Métiers (taille moyenne : image et prénoms, nom au survol ; grande : image, nom et prénoms), le panneau des
métiers et la palette de l'éditeur (dix-huit images, puis les pictogrammes restants) ; choisir une image l'enregistre.
Prénoms fictifs."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ELEVES = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaby", "Hugo", "Inès", "Jules"]
PREPARER = (
    """(() => { Store.set('eleves', {liste:%s, horsTirage:[], niveaux:['CP']});
  const m = structuredClone(Metiers.data());
  m.postes = [{id:'distrib', nom:'Distributeurs', nombre:2, icone:'distrib'}, {id:'effaceur', nom:'Effaceur du tableau', nombre:1, icone:'gomme'},
    {id:'meteo', nom:'Météo', nombre:1, icone:'metier-meteo'}, {id:'etoile', nom:'Étoile du jour', nombre:1, icone:'etoile'}];
  m.exclus = []; m.semaines = {}; Store.set('metiers', m); Metiers.attribuer();
  const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'metiers',x:1,y:1,taille:'moyen'}]}; Store.set('prefs', p);
  Widgets.dessiner(); })(), 0"""
    % ELEVES
)
CONTRASTES = """(() => { const lum = c => { const v = [1,3,5].map(i => parseInt(c.slice(i, i+2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126*v[0] + .7152*v[1] + .0722*v[2]; };
  const rapport = (a, b) => { const l = [lum(a), lum(b)]; return (Math.max(...l) + .05) / (Math.min(...l) + .05); };
  return Object.entries(METIERS_ILLUSTRES).map(([id, m]) => [id, Math.min(rapport(m.objet, m.fond[0]), rapport(m.objet, m.fond[1]))]); })()"""


async def les_dix_huit_images(page):
    """Dix-huit images, chacune avec un nom, un fond en dégradé, un dessin et un objet assez contrasté."""
    identifiants = await page.evaluate("Object.keys(METIERS_ILLUSTRES)")
    verifier(len(identifiants) == 18, f"dix-huit images ({len(identifiants)})")
    verifier(
        await page.evaluate(
            "Object.values(METIERS_ILLUSTRES).every(m => m.nom && m.fond.length === 2 && m.dessin.startsWith('<') && m.objet)"
        ),
        "chaque image a son nom, son fond, son objet et son dessin",
    )
    faibles = [(i, round(reponse, 1)) for i, reponse in await page.evaluate(CONTRASTES) if reponse < 3]
    verifier(not faibles, f"contraste de l'objet d'au moins 3 en haut et en bas du fond : trop faibles {faibles}")


async def correspondances(page):
    """Les six pictogrammes du départ ont leur image ; un autre pictogramme reste un pictogramme."""
    reponse = await page.evaluate(
        """(() => ({ gomme: String(iconeDuMetier('gomme')).includes('outIllu'), calendrier: String(iconeDuMetier('calendrier')).includes('outIllu'),
          meteo: String(iconeDuMetier('metier-meteo')).includes('outIllu'), etoile: String(iconeDuMetier('etoile')).includes('outIllu'),
          inconnue: String(iconeDuMetier('metier-inexistante')).includes('outIllu') }))()"""
    )
    verifier(
        reponse == {"gomme": True, "calendrier": True, "meteo": True, "etoile": False, "inconnue": False},
        f"images d'office pour les six métiers du départ, pictogramme gardé sinon ({reponse})",
    )


async def widget(page):
    """Taille moyenne : images et prénoms, nom au survol ; grande : le nom du métier s'affiche aussi."""
    # taille moyenne : quatre cartes, trois images et un pictogramme, les prénoms sans le nom du métier
    verifier(await page.locator("[data-type-widget=metiers] .carteMetier").count() == 4, "widget : quatre métiers")
    verifier(
        await page.locator("[data-type-widget=metiers] .imageMetier .outIllu").count() == 3,
        "widget : trois images (le 4e garde son pictogramme)",
    )
    verifier(
        await page.locator("[data-type-widget=metiers] .iconeMetier:not(.imageMetier) svg.iconeSvg").count() == 1,
        "widget : le pictogramme de l'étoile",
    )
    titres = await page.evaluate(
        "[...document.querySelectorAll('[data-type-widget=metiers] .carteMetier')].map(c => c.title)"
    )
    verifier(
        titres == ["Distributeurs", "Effaceur du tableau", "Météo", "Étoile du jour"],
        f"widget moyen : nom au survol ({titres})",
    )
    nom_visible = await page.evaluate(
        "document.querySelector('[data-type-widget=metiers] .texteMetier b').getBoundingClientRect().width"
    )
    verifier(nom_visible <= 1, f"widget moyen : le nom n'est pas affiché ({nom_visible})")
    prenoms = await page.evaluate(
        "document.querySelector('[data-type-widget=metiers] .texteMetier span').textContent.trim().length"
    )
    verifier(prenoms > 0, "widget moyen : les prénoms sont affichés")
    # grande taille : le nom du métier et une grande image, sans rien faire défiler
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil.widgets[0].taille = 'grand'; Store.set('prefs', p); Widgets.dessiner(); })(), 0"
    )
    await page.wait_for_timeout(300)
    nom_visible = await page.evaluate(
        "document.querySelector('[data-type-widget=metiers] .texteMetier b').getBoundingClientRect().width"
    )
    verifier(nom_visible > 20, f"widget grand : le nom du métier est affiché ({nom_visible})")
    grande = await page.evaluate(
        "document.querySelector('[data-type-widget=metiers] .imageMetier').getBoundingClientRect().width"
    )
    verifier(grande > 60, f"widget grand : grande image ({grande})")
    depasse = await page.evaluate(
        "(() => { const g = document.querySelector('[data-type-widget=metiers] .grilleMetiers'); return g.scrollHeight > g.clientHeight + 2; })()"
    )
    verifier(not depasse, "widget grand : rien ne défile")


async def panneau_et_editeur(page):
    """Le panneau montre les mêmes images ; la palette de l'éditeur propose dix-huit images puis les pictogrammes restants."""
    await page.evaluate("Tirage.ouvrir('metiers'), 0")
    await page.wait_for_selector(".metiersGrille .metierCarte")
    reponse = await page.evaluate(
        "[...document.querySelectorAll('.metiersGrille .metierCarte')].map(c => c.querySelector('.metierIcone').classList.contains('metiersImage'))"
    )
    verifier(reponse == [True, True, True, False], f"panneau : trois images et un pictogramme ({reponse})")
    await page.evaluate("Metiers.editer(), 0")
    await page.wait_for_selector("#metiersEditionListe .metiersEditionLigne")
    await page.locator("#metiersEditionListe .metiersEditionLigne").nth(3).locator("[data-changer-icone]").click()
    choix = await page.evaluate(
        "[document.querySelectorAll('.metiersEditionPictogrammes .metiersEditionChoixIcone.metiersImage').length, document.querySelectorAll('.metiersEditionPictogrammes .metiersEditionChoixIcone:not(.metiersImage)').length, "
        "[...document.querySelectorAll('.metiersEditionPictogrammes [data-icone-metier]')].some(b => ['distrib','panier','rang','gomme','lettre','calendrier'].includes(b.dataset.iconeMetier))]"
    )
    verifier(
        choix[0] == 18 and choix[1] > 10 and choix[2] is False,
        f"palette : dix-huit images, pictogrammes restants sans les six remplacés ({choix})",
    )
    await page.locator(".metiersEditionPictogrammes [data-icone-metier='metier-plantes']").click()
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "document.querySelectorAll('#metiersEditionListe .metiersEditionLigne')[3].querySelector('.metiersEditionIconeActuelle').classList.contains('metiersImage')"
        ),
        "éditeur : l'image choisie remplace le pictogramme",
    )
    await page.click("[data-ok]")
    await page.wait_for_timeout(400)
    icone = await page.evaluate("Metiers.data().postes[3].icone")
    verifier(icone == "metier-plantes", f"l'image choisie est enregistrée ({icone})")
    # un métier enregistré avec l'ancien pictogramme continue de s'afficher
    ancien = await page.evaluate("Metiers.data().postes[1].icone")
    verifier(ancien == "gomme", f"l'ancien pictogramme est conservé tel quel ({ancien})")


async def main():
    """Ouvre la classe de démonstration à 1366 × 768 et joue les étapes l'une après l'autre."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        page = await contexte.new_page()
        page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove()), 0")
        await page.evaluate(PREPARER)
        await page.wait_for_timeout(400)
        await les_dix_huit_images(page)
        await correspondances(page)
        await widget(page)
        await panneau_et_editeur(page)
        verifier(not erreurs, f"erreurs de page : {erreurs}")
        await navigateur.close()
    print("erreurs: aucune" if not erreurs else f"erreurs: {len(erreurs)}")


asyncio.run(main())
