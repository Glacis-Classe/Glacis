"""Droite graduée et Tableau des nombres « vivants » (17 novembre 2026, outils vivants), à la souris, animé puis en
mouvements réduits. Droite : pion glissé le long de la droite (se cale sur la graduation la plus proche, nombre dans sa bulle,
bulle cachée), clic qui le fait sauter, bonds au doigt (aperçu en direct, arc tracé, pion qui saute) et par deux clics,
étiquettes (juste : calée ; faux : graduation secouée et retour à la réserve ; vague à la fin), nombre mystère à étiquettes.
Tableau des nombres : puzzle (juste, faux, mystère, vague), croix (case voilée, promenée, calée, soulevée, clic sur une case,
coin, « ne voir que la croix »). Mouvements réduits : même résultat, rien n'est animé."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, vaut, verifier, centre, ctr, glisser_points

ADRESSE = url()


async def glisser(page, depart, arrivee, pas=12, avant_lacher=None):
    await glisser_points(page, depart, arrivee, pas, avant_lacher)


# animation « ajoutée » (secousse, aimantation) sur l'élément visé
# Durcissement du 21 novembre 2026 : on ne regarde plus, 40 ms après un geste, si une animation est « encore en cours »
# (sur une machine chargée, le regard arrivait après sa fin) : le témoin (tests/temoin.js) dit si elle a été LANCÉE
# depuis le dernier geste (appui de souris ou de touche), sur l'élément ou dans ses descendants.
ADD = "(s => __temoin.vu(s, 'geste', a => a.composite === 'add'))"  # un ressort : il s'ajoute à la transformation
ANIM = "(s => __temoin.vu(s, 'geste'))"


async def controler_graduations_de_la_droite(reduit, page):
    """La droite graduée : les graduations et le pion glissé jusqu'au bout."""
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")
    anime = not reduit
    # ======================= Droite graduée =======================
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.droite = {debut:0, pas:1, graduations:20, nombres:'tous', mode:'nombres'}; Store.set('prefs', p); Droite.vider(); Droite.pile = []; Droite.ouvrir(); })()"
    )
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#panneau-droite [data-outil-mode]')].map(b => b.dataset.outilMode).join()"
        )
        == "nombres,points,bonds,zoom,pion,etiq",
        "six modes, les quatre anciens gardés",
    )

    async def x_graduation(i):
        return centre(
            await page.locator(f".droiteGraduation[data-graduation='{i}'] .traitGraduation").first.bounding_box()
        )

    # --- le pion ---
    await page.click('[data-outil-mode="pion"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate(
            "Droite.pion === 0 && !!document.querySelector('.droitePionGroupe') && document.querySelector('.droiteBulleTexte').textContent === '0'"
        ),
        "le pion est sur 0, sa bulle écrit 0",
    )
    centre_pion_depart = await ctr(page, ".droitePionZoneDeClic")
    graduation_7 = await x_graduation(7)
    graduation_8 = await x_graduation(8)
    pas = graduation_8[0] - graduation_7[0]
    await glisser(page, centre_pion_depart, (graduation_7[0] + pas * 0.3, centre_pion_depart[1]), 14)
    resultat = await page.evaluate(f"({ADD})('.droitePionGroupe')")
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate("Droite.pion") == 7
        and await page.evaluate("document.querySelector('.droiteBulleTexte').textContent") == "7",
        "le pion glissé près de 7 se cale sur 7, bulle « 7 »",
    )
    verifier(resultat == anime, f"il se cale en dépassant un peu (aimanter, animé seulement) {resultat}")
    verifier(
        await page.evaluate("Droite.geste === null && !document.querySelector('.droiteViseeCercle')"),
        "geste terminé, halo retiré",
    )
    return x_graduation, anime


async def controler_pion_trop_loin(x_graduation, page, anime):
    """Glissé trop loin, le pion est calé sur la dernière graduation."""
    # glissé jusqu'au bout de la droite : il ne dépasse pas la dernière graduation
    centre_pion = await ctr(page, ".droitePionZoneDeClic")
    g20 = await x_graduation(20)
    await glisser(page, centre_pion, (g20[0] + 200, centre_pion[1]), 10)
    await page.wait_for_timeout(80)
    verifier(await page.evaluate("Droite.pion") == 20, "glissé trop loin : calé sur la dernière graduation")
    await page.click("#droiteVoirPion")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("getComputedStyle(document.querySelector('.droiteBulle')).display") == "none",
        "« Nombre du pion » : bulle cachée",
    )
    await page.click("#droiteVoirPion")
    await page.wait_for_timeout(100)
    await page.mouse.click(*(await x_graduation(12)))
    await page.wait_for_timeout(40)
    verifier(await page.evaluate("Droite.pion") == 12, "clic sur une graduation : le pion y saute")
    verifier(await page.evaluate(f"({ANIM})('.droitePionGroupe')") == anime, "le saut est animé (animé seulement)")
    await page.wait_for_timeout(900)
    # durcissement du 22 novembre 2026 : la bulle se met à jour à la fin du saut (onfinish), plus tard sur une machine chargée
    resultat = await vaut(page, "document.querySelector('.droiteBulleTexte').textContent", "12")
    verifier(resultat == "12", f"bulle « 12 » à l'arrivée : {resultat!r}")


async def controler_bonds_au_doigt(x_graduation, page, anime):
    """Les bonds au doigt : pas de pion avant le premier départ, aperçu du bond en direct."""
    # --- bonds au doigt ---
    await page.click('[data-outil-mode="bonds"]')
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Droite.depart === null && !document.querySelector('.droitePionGroupe')"),
        "mode Bonds : pas de pion avant le premier départ",
    )

    async def apercu():
        texte = await page.evaluate("document.querySelector('text.droiteApercu')?.textContent")
        verifier(texte == "+5", f"aperçu du bond en direct : {texte}")

    await glisser(page, await x_graduation(3), await x_graduation(8), 14, apercu)
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate("JSON.stringify(Droite.bonds)") == '[{"de":3,"arrivee":8}]'
        and await page.evaluate("Droite.depart") == 8,
        "glisser de 3 à 8 : un bond, le pion repart de 8",
    )
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#droiteBase .droiteBondTexte')].map(t => t.textContent).join()"
        )
        == "+5"
        and not await page.evaluate("!!document.querySelector('.droiteApercu')"),
        "valeur +5 écrite au-dessus de l'arc, aperçu retiré",
    )
    verifier(
        await page.evaluate(f"({ANIM})('.droitePionGroupe') && ({ANIM})('#droiteBase .droiteBondCourbe')") == anime,
        "le pion saute le long de l'arc qui se dessine (animé seulement)",
    )
    await page.wait_for_timeout(1000)
    await page.mouse.click(*(await x_graduation(2)))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#droiteBase .droiteBondTexte')].map(t => t.textContent).join()"
        )
        == "+5,−6"
        and await page.evaluate("Droite.depart") == 2,
        "les deux clics font toujours un bond : −6",
    )
    await page.wait_for_timeout(900)
    g10 = await x_graduation(10)
    await glisser(page, g10, (g10[0] + 60, g10[1]), 6, lambda: page.mouse.move(*g10, steps=6))
    await page.wait_for_timeout(100)
    verifier(await page.evaluate("Droite.bonds.length") == 2, "glisser et lâcher sur la même graduation : pas de bond")


async def controler_etiquettes_de_la_droite(x_graduation, page, anime):
    """Les étiquettes de la droite : aucune tant que rien n'est caché."""
    # --- étiquettes ---
    await page.click('[data-outil-mode="etiq"]')
    await page.click("#droiteEffacer")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("document.querySelector('#droiteReserve').hidden"),
        "pas d'étiquette tant que rien n'est caché",
    )
    await page.mouse.click(*(await x_graduation(4)))
    await page.mouse.click(*(await x_graduation(9)))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelectorAll('#droiteReserve .droiteEtiquette').length") == 2
        and await page.evaluate("!document.querySelector('#droiteReserve').hidden"),
        "deux nombres cachés : deux étiquettes dans la réserve",
    )
    verifier(
        sorted(
            await page.evaluate(
                "[...document.querySelectorAll('#droiteReserve .droiteEtiquette')].map(t => t.textContent)"
            )
        )
        == ["4", "9"],
        "les étiquettes portent les nombres cachés",
    )
    et4 = '#droiteReserve .droiteEtiquette[data-nombre-etiquette="4"]'
    await glisser(page, await ctr(page, et4), await x_graduation(9), 12)
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("Droite.bascules.get(9)") is False
        and await page.evaluate("document.querySelectorAll('#droiteReserve .droiteEtiquette').length") == 2,
        "le 4 sur la graduation 9 : refusé, étiquette toujours dans la réserve",
    )
    verifier(
        await page.evaluate(f"({ADD})('.droiteGraduation[data-graduation=\"9\"]')") == anime
        and await page.evaluate(f"({ADD})('#droiteReserve .droiteEtiquette[data-nombre-etiquette=\"4\"]')") == anime,
        "refus : la graduation se secoue, l'étiquette revient en ressort (animé seulement)",
    )
    verifier(
        await page.evaluate("!document.querySelector('#droiteReserve .droiteEtiquette.tenuEnMain')"),
        "l'étiquette est de nouveau visible",
    )
    await page.wait_for_timeout(600)
    await glisser(page, await ctr(page, et4), await x_graduation(4), 12)
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("Droite.bascules.get(4)") is True
        and await page.evaluate(
            "document.querySelector('.droiteGraduation[data-graduation=\"4\"] .droiteNombre')?.textContent"
        )
        == "4",
        "le 4 sur la graduation 4 : le nombre apparaît",
    )


async def controler_etiquettes_posees(x_graduation, page, anime):
    """Une étiquette posée se cale ; une fois toutes posées, la réserve est rangée."""
    verifier(
        await page.evaluate(f"({ADD})('.droiteGraduation[data-graduation=\"4\"] .droiteNombre')") == anime,
        "il se cale (aimanter, animé seulement)",
    )
    verifier(
        sorted(
            await page.evaluate(
                "[...document.querySelectorAll('#droiteReserve .droiteEtiquette')].map(t => t.textContent)"
            )
        )
        == ["9"],
        "il reste l'étiquette 9",
    )
    await page.wait_for_timeout(600)
    await glisser(
        page, await ctr(page, '#droiteReserve .droiteEtiquette[data-nombre-etiquette="9"]'), await x_graduation(9), 12
    )
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("document.querySelector('#droiteReserve').hidden && Droite.tuiles.length === 0"),
        "toutes posées : réserve rangée",
    )
    verifier(
        await page.evaluate(f"({ANIM})('.droiteGraduation .droiteNombre')") == anime,
        "une petite vague sur les nombres (animé seulement)",
    )
    await page.wait_for_timeout(1500)
    await page.click("#drH")
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelectorAll('#droiteReserve .droiteEtiquette').length") == 5,
        "« Cacher 5 nombres » : cinq étiquettes",
    )


async def controler_mystere_de_la_droite(x_graduation, page):
    """Nombre mystère : l'étiquette juste parmi des voisines."""
    # nombre mystère : l'étiquette juste parmi des voisines
    await page.click("#droiteEffacer")
    await page.wait_for_timeout(100)
    await page.click('[data-outil-mode="nombres"]')
    await page.click("#droiteLancerMystere")
    await page.wait_for_timeout(200)
    mystere = await page.evaluate("Droite.mystere")
    n = await page.evaluate("document.querySelectorAll('#droiteReserve .droiteEtiquette').length")
    verifier(
        await page.evaluate("!document.querySelector('#droiteReserve').hidden") and 2 <= n <= 4,
        f"nombre mystère : la réserve propose son étiquette et des voisines ({n})",
    )
    verifier(
        await page.evaluate("Droite.leurres.every(v => v !== Droite.valeur(Droite.mystere))"),
        "aucun leurre n'est le bon nombre",
    )
    faux = await page.evaluate(
        "[...document.querySelectorAll('#droiteReserve .droiteEtiquette')].map(t => +t.dataset.nombreEtiquette).find(v => v !== Droite.valeur(Droite.mystere))"
    )
    await glisser(
        page,
        await ctr(page, f'#droiteReserve .droiteEtiquette[data-nombre-etiquette="{faux}"]'),
        await x_graduation(mystere),
        12,
    )
    await page.wait_for_timeout(60)
    verifier(await page.evaluate("!Droite.bascules.get(Droite.mystere)"), "une voisine sur le « ? » : refusée")
    await page.wait_for_timeout(600)
    await glisser(
        page,
        await ctr(page, f'#droiteReserve .droiteEtiquette[data-nombre-etiquette="{mystere}"]'),
        await x_graduation(mystere),
        12,
    )
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate("Droite.bascules.get(Droite.mystere) === true")
        and await page.evaluate("document.querySelector('#droiteReserve').hidden"),
        "la bonne étiquette sur le « ? » : le nombre est trouvé, réserve rangée",
    )
    await page.wait_for_timeout(1200)
    await page.evaluate("Panneaux.fermer('droite')")


async def controler_puzzle_du_tableau_des_nombres(page, anime):
    """Le tableau des nombres : pas d'étiquette si rien n'est caché."""
    # ======================= Tableau des nombres =======================
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.tabNombres = {max:99, debut:0}; Store.set('prefs', p); TabNombres.caches.clear(); TabNombres.couleurs.clear(); TabNombres.mystere = null; TabNombres.tuiles = []; TabNombres.mode = 'cacher'; TabNombres.croix = null; TabNombres.croixVoir = false; TabNombres.croixLevee = false; TabNombres.ouvrir(); })()"
    )
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#panneau-tabnombres [data-mode]')].map(b => b.dataset.mode).join()"
        )
        == "cacher,colorier,puzzle,croix",
        "quatre modes, cacher et colorier gardés",
    )
    # le nom de la fenêtre ne reprend pas les chiffres dessinés dans son icône (pastille « 012101112…Tab… »)
    verifier(
        await page.evaluate("document.getElementById('panneau-tabnombres').dataset.nom") == "Tableau des nombres",
        "la fenêtre s'appelle « Tableau des nombres », sans les chiffres de son icône",
    )

    async def cel(n):
        return centre(await page.locator(f"#tableauNombresGrille [data-nombre-case='{n}']").first.bounding_box())

    await page.click('#panneau-tabnombres [data-mode="puzzle"]')
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("document.querySelector('#tableauNombresReserve').hidden"),
        "puzzle : pas d'étiquette si rien n'est caché",
    )
    for n in (23, 47, 70):
        await page.mouse.click(*(await cel(n)))
    await page.wait_for_timeout(100)
    verifier(
        sorted(
            await page.evaluate(
                "[...document.querySelectorAll('#tableauNombresReserve .tableauNombresEtiquette')].map(t => +t.textContent)"
            )
        )
        == [23, 47, 70],
        "trois nombres cachés : trois étiquettes mélangées dans la réserve",
    )
    await glisser(
        page,
        await ctr(page, '#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="23"]'),
        await cel(47),
        12,
    )
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("[...TabNombres.caches].sort().join()") == "23,47,70"
        and await page.evaluate("document.querySelectorAll('#tableauNombresReserve .tableauNombresEtiquette').length")
        == 3,
        "le 23 sur la case 47 : refusé, les trois étiquettes sont toujours là",
    )
    verifier(
        await page.evaluate(f"({ADD})('#tableauNombresGrille [data-nombre-case=\"47\"]')") == anime
        and await page.evaluate(
            f"({ADD})('#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette=\"23\"]')"
        )
        == anime,
        "refus : la case se secoue, l'étiquette revient en ressort (animé seulement)",
    )
    await page.wait_for_timeout(600)
    await glisser(
        page,
        await ctr(page, '#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="23"]'),
        await cel(31),
        12,
    )
    await page.wait_for_timeout(40)
    verifier(await page.evaluate("TabNombres.caches.size") == 3, "lâchée sur une case visible : refusée")
    await page.wait_for_timeout(600)
    await glisser(
        page,
        await ctr(page, '#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="23"]'),
        (lambda point: (point[0] + 10, point[1] - 8))(await cel(23)),
        12,
    )
    return cel


async def controler_etiquettes_du_tableau(cel, page, anime):
    """Les étiquettes du tableau se calent et la case ondule ; tout replacé, la réserve est rangée."""
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("[...TabNombres.caches].sort().join()") == "47,70"
        and await page.evaluate("document.querySelector('#tableauNombresGrille [data-nombre-case=\"23\"]').textContent")
        == "23",
        "le 23 sur la case 23 : il est à sa place",
    )
    # la case 23 doit onduler et l'étiquette se caler (témoins des animations)
    C23 = "[...document.querySelectorAll('#tableauNombresGrille .tableauNombresCase')].find(e => e.dataset.nombreCase === '23')"
    ONDE = f"__temoin.vu({C23}, 'geste', a => a.props.includes('boxShadow'))"
    ADD23 = f"__temoin.vu({C23}, 'geste', a => a.composite === 'add')"
    verifier(
        await page.evaluate(ADD23) == anime and await page.evaluate(ONDE) == anime,
        "il se cale et la case ondule (animé seulement)",
    )
    # on replace les deux autres étiquettes : la réserve vide doit se ranger
    await page.wait_for_timeout(700)
    await glisser(
        page,
        await ctr(page, '#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="47"]'),
        await cel(47),
        12,
    )
    await page.wait_for_timeout(700)
    await glisser(
        page,
        await ctr(page, '#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="70"]'),
        await cel(70),
        12,
    )
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("TabNombres.caches.size === 0 && document.querySelector('#tableauNombresReserve').hidden"),
        "tout replacé : réserve rangée",
    )
    verifier(
        await page.evaluate(
            "__temoin.elements('#tableauNombresGrille .tableauNombresCase[data-nombre-case]', 'geste', a => a.delai > 0)"
        )
        == (99 if anime else 0),
        "une seule vague sur les cent cases (animé seulement)",
    )
    await page.wait_for_timeout(1700)


async def controler_mystere_du_tableau(cel, page):
    """Nombre mystère du tableau : son étiquette parmi ses voisins (plus ou moins 1 et 10)."""
    # nombre mystère : son étiquette parmi ses voisins (± 1, ± 10)
    await page.click("#tableauNombresMystere")
    await page.wait_for_timeout(150)
    mystere = await page.evaluate("TabNombres.mystere")
    etiquettes_restantes = sorted(
        await page.evaluate(
            "[...document.querySelectorAll('#tableauNombresReserve .tableauNombresEtiquette')].map(t => +t.textContent)"
        )
    )
    verifier(
        mystere in etiquettes_restantes
        and len(etiquettes_restantes) >= 3
        and all(x in (mystere, mystere - 10, mystere - 1, mystere + 1, mystere + 10) for x in etiquettes_restantes),
        f"mystère {mystere} : étiquettes {etiquettes_restantes}",
    )
    await glisser(
        page,
        await ctr(page, f'#tableauNombresReserve .tableauNombresEtiquette[data-nombre-etiquette="{mystere}"]'),
        await cel(mystere),
        12,
    )
    await page.wait_for_timeout(40)
    verifier(
        await page.evaluate("TabNombres.mystere") is None
        and await page.evaluate("document.querySelector('#tableauNombresReserve').hidden"),
        "le bon nombre sur le « ? » : trouvé, réserve rangée",
    )
    await page.wait_for_timeout(1700)
    # anciens modes : un clic cache, « tout cacher » donne cent étiquettes (réserve défilante)
    await page.click('#panneau-tabnombres [data-mode="cacher"]')
    await page.mouse.click(*(await cel(55)))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("TabNombres.caches.has(55) && document.querySelector('#tableauNombresReserve').hidden"),
        "mode Cacher : un clic cache, pas de réserve",
    )
    await page.click("#tableauNombresToutCacher")
    await page.click('#panneau-tabnombres [data-mode="puzzle"]')
    await page.wait_for_timeout(150)
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresReserve .tableauNombresEtiquette').length")
        == 100
        and await page.evaluate("document.querySelector('#tableauNombresReserve').getBoundingClientRect().height")
        < 110,
        "tout caché : 100 étiquettes dans une réserve qui défile",
    )
    await page.click("#tableauNombresToutMontrer")


async def controler_croix_du_tableau(cel, page, anime):
    """La croix : cinq cases sur un nombre, ses cinq nombres cachés."""
    # ---------- la croix ----------
    await page.click('#panneau-tabnombres [data-mode="croix"]')
    await page.wait_for_timeout(250)
    case_de_la_croix = await page.evaluate("TabNombres.croix")
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresCroixZone .tableauNombresCroixBras').length")
        == 5
        and await page.evaluate("document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.voile').length")
        == 5,
        f"croix de 5 cases sur {case_de_la_croix}, ses cinq nombres cachés",
    )
    verifier(
        await page.evaluate("TabNombres.casesCroix().sort((a, b) => a - b).join()")
        == ",".join(
            str(x)
            for x in sorted(
                [
                    case_de_la_croix - 10,
                    case_de_la_croix - 1,
                    case_de_la_croix,
                    case_de_la_croix + 1,
                    case_de_la_croix + 10,
                ]
            )
        ),
        "n au centre, n − 1, n + 1, n − 10, n + 10",
    )
    await glisser(
        page,
        await ctr(page, "#tableauNombresCroixZone .tableauNombresCroixBras.centre"),
        (lambda point: (point[0] + 14, point[1] - 10))(await cel(64)),
        14,
        lambda: page.wait_for_timeout(30),
    )
    await page.wait_for_timeout(30)
    verifier(await page.evaluate("TabNombres.croix") == 64, "croix promenée jusqu'à 64 : calée sur 64")
    verifier(
        await page.evaluate(f"({ADD})('#tableauNombresCroixZone .tableauNombresCroixPlan')") == anime,
        "elle se cale (aimanter, animé seulement)",
    )
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.voile')].map(c => +c.dataset.nombreCase).sort((a, b) => a - b).join()"
        )
        == "54,63,64,65,74",
        "les cinq cases voilées suivent la croix",
    )
    await page.wait_for_timeout(600)
    resultat = await page.evaluate(
        """(() => { const c = document.querySelector('#tableauNombresGrille [data-nombre-case="64"]').getBoundingClientRect(), b = document.querySelector('#tableauNombresCroixZone .tableauNombresCroixBras.centre').getBoundingClientRect();
      return Math.abs(c.left - b.left) < 1.5 && Math.abs(c.top - b.top) < 1.5 && Math.abs(c.width - b.width) < 1.5; })()"""
    )
    verifier(resultat, "la croix est posée exactement sur ses cases")
    await page.mouse.click(*(await ctr(page, "#tableauNombresCroixZone .tableauNombresCroixBras.centre")))
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate(
            "TabNombres.croixLevee && document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.voile').length === 0 && document.querySelectorAll('#tableauNombresCroixZone .tableauNombresCroixBras i').length === 4"
        ),
        "un appui sur la croix la soulève : les nombres et les écarts +1, −1, +10, −10 apparaissent",
    )
    verifier(
        "Au centre 64" in await page.evaluate("document.querySelector('#tableauNombresInformationZone').textContent")
        and "54" in await page.evaluate("document.querySelector('#tableauNombresInformationZone').textContent")
        and "74" in await page.evaluate("document.querySelector('#tableauNombresInformationZone').textContent"),
        "la phrase dit les cinq nombres",
    )
    await page.mouse.click(*(await cel(28)))


async def controler_deplacement_de_la_croix(cel, reduit, contexte, page, anime):
    """Un clic sur une case y amène la croix, qui glisse en ressort."""
    await page.wait_for_timeout(100)
    verifier(await page.evaluate("TabNombres.croix") == 28, "un clic sur une case y amène la croix")
    verifier(
        await page.evaluate(f"({ADD})('#tableauNombresCroixZone .tableauNombresCroixPlan')") == anime,
        "elle glisse en ressort (animé seulement)",
    )
    await page.wait_for_timeout(600)
    await page.mouse.click(*(await cel(0)))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("TabNombres.croix") == 11,
        "un clic dans le coin : la croix va au centre possible le plus proche (11)",
    )
    await page.click("#tableauNombresBoutonCroix")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.voile').length") == 95
        and await page.evaluate("!document.querySelector('#tableauNombresLever')"),
        "« Ne voir que la croix » : tout le reste est voilé",
    )
    await page.click(
        "#tableauNombresBoutonCroix"
    )  # le même bouton, rallumé : la croix cache de nouveau ses cinq nombres
    await page.click("#panneau-tabnombres .boutonReglagesPanneau")
    await page.wait_for_timeout(250)
    await page.click('#panneau-tabnombres [data-max="59"]')
    await page.click("#panneau-tabnombres .boutonReglagesPanneau")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("TabNombres.centres().includes(TabNombres.croix) && TabNombres.croix + 10 <= 59"),
        "limite abaissée à 59 : la croix reste dans le tableau",
    )
    await page.click('#panneau-tabnombres [data-mode="colorier"]')
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate("document.querySelectorAll('#tableauNombresCroixZone .tableauNombresCroixBras').length")
        == 0
        and await page.evaluate("document.querySelectorAll('#tableauNombresGrille .tableauNombresCase.voile').length")
        == 0,
        "autre mode : plus de croix ni de case voilée",
    )
    await page.evaluate("Panneaux.fermer('tabnombres')")
    print(f"parcours {'mouvements réduits' if reduit else 'animé'} : fait")
    await contexte.close()


async def parcours(navigateur, reduit):
    """Joue la droite graduée puis le tableau des nombres, animés ou en mouvements réduits ; rend les erreurs JavaScript."""
    contexte = await navigateur.new_context(
        viewport={"width": 1400, "height": 900}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    x_graduation, anime = await controler_graduations_de_la_droite(reduit, page)
    await controler_pion_trop_loin(x_graduation, page, anime)
    await controler_bonds_au_doigt(x_graduation, page, anime)
    await controler_etiquettes_de_la_droite(x_graduation, page, anime)
    await controler_etiquettes_posees(x_graduation, page, anime)
    await controler_mystere_de_la_droite(x_graduation, page)
    cel = await controler_puzzle_du_tableau_des_nombres(page, anime)
    await controler_etiquettes_du_tableau(cel, page, anime)
    await controler_mystere_du_tableau(cel, page)
    await controler_croix_du_tableau(cel, page, anime)
    await controler_deplacement_de_la_croix(cel, reduit, contexte, page, anime)
    return errs


async def main():
    """Lance le navigateur et joue le parcours animé puis le parcours en mouvements réduits."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = await parcours(navigateur, False) + await parcours(navigateur, True)
        await navigateur.close()
    print("erreurs:", errs or "aucune")


asyncio.run(main())
