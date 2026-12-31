"""Ce qui s'affiche se lit en entier : la languette « Outils » passe sous les fenêtres ; le texte d'une liste s'arrête avant sa
flèche ; le message des cartes flash garde une marge ; un événement du calendrier trop long finit par « … », et s'écrit en
entier dans « À venir » ; dans « La semaine », ni le trombone ni la coche ne couvre l'heure ; « dizaines » ne touche ni ses
boutons ni son cadre ; la lèvre du dock n'a pas de bulle devant « Pointeur ». À 1366 × 768, le calendrier et la semaine aussi
à 1920 × 1080."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

JOUR = "2026-11-05"
SORTIE = "Sortie au théâtre avec les correspondants, départ en car à 13 h 15"
# le bord droit et le bord gauche du texte d'un élément, tels qu'ils s'affichent
TEXTE = "(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); })"


async def nouvelle_page(navigateur, erreurs, taille=(1366, 768)):
    """Une page neuve, passée l'écran « Commencer », avec une petite classe inventée."""
    contexte = await navigateur.new_context(viewport={"width": taille[0], "height": taille[1]}, reduced_motion="reduce")
    page = await contexte.new_page()
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)[:300]))
    await page.goto(f"{url()}?t={JOUR}T10:20")
    await page.wait_for_function("!!document.querySelector('#btnStart')?.onclick")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.evaluate("Store.set('eleves', {...Store.get('eleves'), liste: ['Alice', 'Bruno', 'Chloé', 'David']})")
    return page


async def verifier_la_languette(navigateur, erreurs):
    """Boîte à outils ouverte puis « Tirer au sort » contre le bord gauche : la fenêtre couvre la languette, pas l'inverse."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Outils.ouvrir()")
    await page.wait_for_timeout(400)
    await page.evaluate("Tirage.ouvrir()")
    devant = await page.evaluate(
        """async () => {
          const fenetre = document.querySelector('#panneau-tirage'), noms = [];
          Object.assign(fenetre.style, { left: '0px', top: '60px' });
          await new Promise(requestAnimationFrame);
          for (const languette of document.querySelectorAll('#boiteOutilsPoignee, #assistantPoignee')) {
            const { left, right, top, bottom } = languette.getBoundingClientRect();
            const point = document.elementFromPoint((Math.max(left, 0) + right) / 2, (top + bottom) / 2);
            noms.push([languette.id, fenetre.contains(point)]);
          }
          return noms;
        }"""
    )
    verifier(len(devant) == 2 and all(couverte for _, couverte in devant), f"la fenêtre est devant : {devant}")
    await page.context.close()


async def verifier_les_listes(navigateur, erreurs):
    """Toute liste à flèche dessinée réserve la place de cette flèche, dans chaque écran de Préparer, la classe, les Réglages et l'Atelier."""
    page = await nouvelle_page(navigateur, erreurs)
    vues, serrees = 0, []
    ecrans = ["graphisme", "ecriture", "cartes", "plan", "structure", "conjugaison", "compteurs", "horloges", "semaine"]
    ouvertures = [(ecran, f"Preparer.ouvrir('{ecran}')") for ecran in ecrans]
    ouvertures += [
        ("classe", "Crochets.annoncer('classe:ouvrir')"),
        ("réglages", "ouvrirReglages()"),
        ("atelier", "afficherVue('atelier')"),
    ]
    for ecran, ouverture in ouvertures:
        await page.evaluate(ouverture)
        await page.wait_for_timeout(300)
        listes = await page.evaluate(
            """[...document.querySelectorAll('select')].map(liste => [liste, getComputedStyle(liste)])
              .filter(([liste, style]) => liste.getClientRects().length && style.appearance === 'none')
              .map(([liste, style]) => [liste.id || liste.className || liste.parentElement.className,
                parseFloat(style.paddingRight), style.backgroundImage !== 'none'])"""
        )
        vues += len(listes)
        serrees += [(ecran, nom, place, fleche) for nom, place, fleche in listes if place < 20 or not fleche]
    verifier(vues >= 30, f"les listes sont bien là : {vues}")
    verifier(
        not serrees, f"{len(serrees)} listes sur {vues} sans place pour leur flèche, ou sans flèche : {serrees[:6]}"
    )
    await page.context.close()


async def verifier_les_cartes_flash(navigateur, erreurs):
    """Le message d'attente des cartes flash, sur plusieurs lignes, reste centré et loin du cadre."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Rituels.ouvrir('flash')")
    message = page.locator(".messageSansObjectif").first
    await message.wait_for()
    marges = await message.evaluate(
        f"""e => {{ const texte = {TEXTE}(e), cadre = e.parentElement.getBoundingClientRect();
          return [texte.left - cadre.left, cadre.right - texte.right].map(Math.round); }}"""
    )
    verifier(min(marges) >= 24, f"marges du message des cartes flash : {marges}")
    verifier(abs(marges[0] - marges[1]) <= 4, f"message centré : {marges}")
    await page.context.close()


async def verifier_le_calendrier(navigateur, erreurs, taille):
    """Un événement au texte long : coupé par « … » dans la case du jour et au tableau d'aujourd'hui, entier dans « À venir »."""
    page = await nouvelle_page(navigateur, erreurs, taille)
    await page.evaluate(
        f"""(() => {{ const calendrier = structuredClone(Calendrier.data());
          calendrier.jours['{JOUR}'] = {{ tags: [{{ type: 'sortie', texte: '{SORTIE}' }}] }};
          Store.set('cal', calendrier); VueCal.ouvrir(); }})()"""
    )
    await page.wait_for_selector(".calendrierEvenement .calendrierEtiquette")
    etiquettes = await page.evaluate(
        f"""[...document.querySelectorAll('.calendrierEtiquette')].filter(e => e.textContent.includes('théâtre')
              && e.getClientRects().length).map(e => {{
            const texte = e.lastElementChild ?? e, style = getComputedStyle(texte);
            return {{ aVenir: Boolean(e.closest('.calendrierEvenement')), depasse: texte.scrollWidth > texte.clientWidth + 1
              || {TEXTE}(e).right > e.getBoundingClientRect().right + 1,
              points: style.textOverflow === 'ellipsis' && style.display !== 'inline' && !style.display.includes('flex') }};
          }})"""
    )
    a_venir = [etiquette for etiquette in etiquettes if etiquette["aVenir"]]
    verifier(a_venir and not any(e["depasse"] for e in a_venir), f"{taille} « À venir », texte entier : {a_venir}")
    autres = [etiquette for etiquette in etiquettes if not etiquette["aVenir"]]
    verifier(autres and all(e["points"] for e in autres), f"{taille} un texte coupé le montre par « … » : {autres}")
    await page.context.close()


async def verifier_la_semaine(navigateur, erreurs, taille):
    """« La semaine », séances écrites avec un document : le trombone et la coche restent à côté de l'heure."""
    page = await nouvelle_page(navigateur, erreurs, taille)
    await page.evaluate(
        f"""(() => {{ const date = new Date('{JOUR}T10:00'), plan = structuredClone(planComplet(date));
          for (const creneau of plan) Object.assign(creneau,
            {{ contenu: 'Dire la comptine', ressources: [{{ type: 'doc', nom: 'Fiche.pdf', chemin: 'Fiche.pdf' }}] }});
          CahierJournal.enregistrerPlan(date, plan, true); Preparer.ouvrir('semaine'); }})()"""
    )
    await page.wait_for_selector(".grilleCarte.ok .grilleCarteRessources")
    cartes = await page.evaluate(
        f"""[...document.querySelectorAll('.grilleCarte.ok:has(.grilleCarteRessources)')].map(carte => {{
          const horaire = carte.querySelector('.grilleCarteHoraire');
          if (!horaire?.getClientRects().length) return null;
          const heure = {TEXTE}(horaire), cadre = horaire.getBoundingClientRect(),
            trombone = {TEXTE}(carte.querySelector('.grilleCarteRessources')), bord = carte.getBoundingClientRect();
          const droite = Math.min(heure.right, cadre.right), coche = getComputedStyle(carte, '::after');
          const basDeLaCoche = bord.top + parseFloat(coche.top) + parseFloat(coche.fontSize) * 1.2,
            gaucheDeLaCoche = bord.right - parseFloat(coche.right) - parseFloat(coche.width);
          return {{ heure: horaire.textContent,
            sousLeTrombone: droite > trombone.left && trombone.right > heure.left
              && heure.bottom > trombone.top + 2 && trombone.bottom > heure.top + 2,
            sousLaCoche: droite > gaucheDeLaCoche && heure.top + 2 < basDeLaCoche }};
        }}).filter(Boolean)"""
    )
    verifier(len(cartes) >= 3, f"{taille} des cartes avec leur heure : {len(cartes)}")
    couvertes = [carte for carte in cartes if carte["sousLeTrombone"] or carte["sousLaCoche"]]
    verifier(not couvertes, f"{taille} {len(couvertes)} heures couvertes sur {len(cartes)} : {couvertes[:3]}")
    await page.context.close()


async def verifier_la_numeration_au_tableau(navigateur, erreurs):
    """Tableau de numération : le nom de chaque rang a sa place entre « − » et « + », et dans son cadre."""
    page = await nouvelle_page(navigateur, erreurs)
    await page.evaluate("Tableau.ouvrir('maths')")
    await page.wait_for_selector(".tableauNumerationRang")
    rangs = await page.evaluate(
        f"""[...document.querySelectorAll('.tableauNumerationRang')].map(rang => {{
          const nom = rang.querySelector('small'), texte = {TEXTE}(nom), cadre = rang.getBoundingClientRect(),
            [moins, plus] = rang.querySelectorAll('button');
          return [nom.textContent, texte.left - moins.getBoundingClientRect().right, plus.getBoundingClientRect().left - texte.right,
            cadre.bottom - texte.bottom];
        }})"""
    )
    for nom, gauche, droite, dessous in rangs:
        verifier(gauche >= 3 and droite >= 3, f"« {nom} » entre ses boutons : {gauche:.1f} et {droite:.1f} px")
        verifier(dessous >= 2, f"« {nom} » au-dessus de son cadre : {dessous:.1f} px")
    verifier(len(rangs) >= 2, f"les rangs du tableau : {rangs}")
    levre = page.locator("#languetteDuDock")
    verifier(not await levre.get_attribute("title"), "la lèvre du dock n'a pas de bulle : elle couvrait « Pointeur »")
    verifier(await levre.get_attribute("aria-label") == "Afficher les outils du tableau", "la lèvre garde son nom")
    await page.context.close()


async def main():
    """Chaque vérification a sa page ; elles se jouent en même temps."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        verifications = [
            verifier_la_languette(navigateur, erreurs),
            verifier_les_listes(navigateur, erreurs),
            verifier_les_cartes_flash(navigateur, erreurs),
            verifier_la_numeration_au_tableau(navigateur, erreurs),
        ]
        for taille in [(1366, 768), (1920, 1080)]:
            verifications += [
                verifier_le_calendrier(navigateur, erreurs, taille),
                verifier_la_semaine(navigateur, erreurs, taille),
            ]
        await asyncio.gather(*verifications)
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
