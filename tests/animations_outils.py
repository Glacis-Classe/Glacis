"""Animations des outils harmonisées sur le ressort commun (3 décembre 2026, programme du 2 décembre) :
Physique.rejoindre (un élément rejoint sa place ou la quitte, avec un petit saut et un léger dépassement),
Physique.souder (l'objet formé se tasse puis se détend), Physique.mener (un nombre de 0 à 1 au ressort, pour les dessins
tracés image par image) ; le Triangle des opérations roule et se retourne avec ce ressort et se bloque jamais « en
mouvement » ; avec « réduire les animations », rien ne bouge et tout est posé tout de suite."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, jusqua, verifier

# Les nombres d'une transformation « translate(dx, dy) scale(sx, sy) » : [dx, dy, sx, sy].
NOMBRES = "(texte) => texte.match(/-?\\d+\\.?\\d*/g).map(Number)"
REJOINDRE = (
    """() => {
  const nombres = """
    + NOMBRES
    + """;
  const element = document.createElement('div'); document.body.append(element);
  const vecteur = {dx: 100, dy: 20, sx: .5, sy: .5};
  const vers = Physique.rejoindre(element, vecteur, {retard: 30}), depuis = Physique.rejoindre(element, vecteur, {depuis: true});
  const images = animation => animation.effect.getKeyframes().map(image => nombres(image.transform));
  const aller = images(vers), retour = images(depuis);
  const bilan = {
    nombre: aller.length, debutVers: aller[0], finVers: aller.at(-1), debutDepuis: retour[0], finDepuis: retour.at(-1),
    maxiVers: Math.max(...aller.map(image => image[0])), minDepuis: Math.min(...retour.map(image => image[0])),
    retard: vers.effect.getTiming().delay, remplissage: [vers.effect.getTiming().fill, depuis.effect.getTiming().fill],
  };
  vers.cancel(); depuis.cancel(); element.remove(); return bilan; }"""
)
SOUDER = """() => {
  const nombres = (texte) => texte.match(/-?\\d+\\.?\\d*/g).map(Number);
  const element = document.createElement('div'); document.body.append(element);
  const animation = Physique.souder(element, {opacite: .2});
  const images = animation.effect.getKeyframes();
  const echelles = images.map(image => nombres(image.transform)[0]);
  const bilan = {debut: echelles[0], fin: echelles.at(-1), mini: Math.min(...echelles),
    opaciteDebut: +images[0].opacity, opaciteFin: +images.at(-1).opacity};
  animation.cancel(); element.remove(); return bilan; }"""
MENER = """() => { window.__mener = {images: [], fins: 0};
  Physique.mener({dessiner: avancee => __mener.images.push(avancee), fin: () => { __mener.fins++; }}); }"""
LIRE_MENER = "() => ({fins: __mener.fins, nombre: __mener.images.length, dernier: __mener.images.at(-1), maxi: Math.max(...__mener.images)})"
TRIANGLE = "OUTILS.find(o => o.id === 'triangleOps').ouvrir()"
TUILES_PRETES = "document.querySelectorAll('.triangleTuile').length >= 9"


async def ouvrir(navigateur, reduit):
    """La page d'accueil passée, avec ou sans animations."""
    contexte = await navigateur.new_context(
        viewport={"width": 1400, "height": 860}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    return page, erreurs


async def gestes_animes(page):
    """Les trois gestes communs, avec animations."""
    rejoint = await page.evaluate(REJOINDRE)
    verifier(rejoint["nombre"] >= 8, f"rejoindre : assez d'images pour un ressort ({rejoint['nombre']})")
    verifier(
        rejoint["debutVers"] == [0, 0, 1, 1] or rejoint["debutVers"] == [0, 0, 1, 1.0],
        f"rejoindre : part de sa place ({rejoint['debutVers']})",
    )
    verifier(
        rejoint["finVers"] == [100, 20, 0.5, 0.5], f"rejoindre : arrive à la place indiquée ({rejoint['finVers']})"
    )
    verifier(100.5 < rejoint["maxiVers"] < 115, f"rejoindre : dépasse un peu sa place ({rejoint['maxiVers']})")
    verifier(
        rejoint["debutDepuis"] == [100, 20, 0.5, 0.5], f"depuis : part de la place indiquée ({rejoint['debutDepuis']})"
    )
    verifier(rejoint["finDepuis"] == [0, 0, 1, 1], f"depuis : revient à sa propre place ({rejoint['finDepuis']})")
    verifier(-15 < rejoint["minDepuis"] < -0.5, f"depuis : dépasse un peu sa place ({rejoint['minDepuis']})")
    verifier(rejoint["retard"] == 30, f"rejoindre : le retard est gardé ({rejoint['retard']})")
    verifier(
        rejoint["remplissage"] == ["forwards", "backwards"],
        f"rejoindre : tient sa place d'arrivée ({rejoint['remplissage']})",
    )
    soude = await page.evaluate(SOUDER)
    verifier(1.05 < soude["debut"] <= 1.1, f"souder : part agrandi ({soude['debut']})")
    verifier(soude["fin"] == 1 and soude["mini"] < 1, f"souder : passe sous sa taille puis se pose ({soude})")
    verifier(soude["opaciteDebut"] == 0.2 and soude["opaciteFin"] == 1, f"souder : regagne son opacité ({soude})")
    await page.evaluate(MENER)
    await page.wait_for_timeout(1800)
    mene = await page.evaluate(LIRE_MENER)
    verifier(mene["fins"] == 1, f"mener : fin appelée une seule fois ({mene})")
    verifier(
        mene["dernier"] == 1 and 1 <= mene["maxi"] < 1.05 and mene["nombre"] > 10,
        f"mener : va de 0 à 1 en se calant ({mene})",
    )


async def gestes_reduits(page):
    """Avec « réduire les animations » : rien ne bouge, l'état final est tout de suite posé."""
    nuls = await page.evaluate("""() => { const e = document.createElement('div');
        return [Physique.rejoindre(e, {dx: 1, dy: 1, sx: 1, sy: 1}), Physique.souder(e)].every(a => a === null); }""")
    verifier(nuls, "mouvements réduits : rejoindre et souder ne lancent rien")
    await page.evaluate(MENER)
    mene = await page.evaluate(LIRE_MENER)
    verifier(
        mene["fins"] == 1 and mene["nombre"] == 1 and mene["dernier"] == 1,
        f"mouvements réduits : mener dessine l'état final et finit aussitôt ({mene})",
    )


async def triangle_au_ressort(page):
    """Le triangle roule puis se retourne : il passe « en mouvement », puis se pose ; la case de départ est changée."""
    await page.evaluate(TRIANGLE)
    await jusqua(page, TUILES_PRETES, 30000)
    await page.wait_for_timeout(300)
    avant = await page.evaluate("Manipuler.lireReglages().triangle.rotation")
    await page.click("#trD")
    pendant = await page.evaluate("TriangleOps.anim")
    await jusqua(page, "!TriangleOps.anim", 5000)
    apres = await page.evaluate("Manipuler.lireReglages().triangle.rotation")
    verifier(pendant is True, "rouler : le triangle est « en mouvement » pendant le ressort")
    verifier(apres == (avant + 1) % 3, f"rouler : un tiers de tour enregistré ({avant} → {apres})")
    sol = await page.evaluate("document.querySelector('.triangleSupport').hasAttribute('transform')")
    verifier(not sol, "rouler : le sol redevient fixe")
    miroir = await page.evaluate("Manipuler.lireReglages().triangle.estRetourne")
    await page.click("#trF")
    await jusqua(page, "!TriangleOps.anim", 5000)
    verifier(
        await page.evaluate("Manipuler.lireReglages().triangle.estRetourne") == 1 - miroir,
        "retourner : les deux parties ont échangé leurs places",
    )
    await page.click("#trD")
    await page.click("#trD")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate("TriangleOps.anim"), "un geste en cours n'en lance pas un deuxième")
    await jusqua(page, "!TriangleOps.anim", 5000)


async def main():
    """Les gestes avec animations, avec mouvements réduits, puis le triangle."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir(navigateur, reduit=False)
        await gestes_animes(page)
        await triangle_au_ressort(page)
        verifier(not erreurs, f"animé : aucune erreur ({erreurs})")
        await page.context.close()
        page, erreurs = await ouvrir(navigateur, reduit=True)
        await gestes_reduits(page)
        verifier(not erreurs, f"réduit : aucune erreur ({erreurs})")
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
