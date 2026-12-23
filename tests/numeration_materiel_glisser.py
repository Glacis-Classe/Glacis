"""Tableau de numération, mode Matériel « vivant » (17 novembre 2026, outils « vivants ») : réserve de blocs
(cube, barre, plaque, gros cube) à glisser dans les colonnes, chute avec rebond et accueil de la colonne, refus (la colonne
se secoue, message, le bloc revient), casse vers le rang juste inférieur (animation « 1 font 10 »), bloc retiré hors du
tableau ou rendu à la réserve, 10ᵉ bloc signalé sans groupement automatique, colonne pleine, clics et boutons conservés ;
animé, puis en mouvements réduits (tout se fait d'un coup, sans copie en vol)."""

import asyncio
from types import SimpleNamespace
from playwright.async_api import async_playwright
from commun import url, lancer, verifier, ctr, glisser_points, passer_le_temps

ADRESSE = url()


# Lectures de la page, écrites en JavaScript : l'état du matériel, les messages affichés, les témoins des animations.
ETAT = "Numeration.compteurs.join(',')"
TOASTS = "[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')"
# Durcissement du 21 novembre 2026 : une secousse, une chute ou un signal se constatent par le témoin des animations
# (tests/temoin.js : « lancée depuis le dernier geste ? ») et non plus en regardant, 60 ms après, si elle est
# « encore en cours » : sur une machine chargée, le regard arrivait après la fin du mouvement.
SEC = "(s => __temoin.vu(s, 'geste', a => a.composite === 'add'))"
CHUTES = "__temoin.depuis('geste').filter(a => a.el.classList.contains('numerationChute'))"  # animations de la copie qui vole
# tant que la copie vole, le vrai bloc attend, invisible ; ensuite il se montre : les deux vont ensemble
ATTEND = "((i, b) => { const g = document.querySelector(`.numerationPile td[data-colonne-pile=\"${i}\"] g[data-bloc-numero=\"${b}\"]`); return !!document.querySelector('.numerationChute') === (g.style.opacity === '0'); })"


async def glisser(page, depart, arrivee, pas=4):
    await glisser_points(page, depart, arrivee, pas)


async def controler_depart_du_materiel(page):
    """Mise en route du matériel de numération ; rend les petits gestes communs aux étapes (attendre le calme, vider
    les messages, poser un état, trouver une colonne, la réserve ou un bloc), rangés dans un seul objet « gestes »."""
    await page.click("#btnStart")
    await page.wait_for_timeout(800)

    async def calme():
        """Attend la fin des mouvements en vol (chute, retour, casse), jusqu'à 3 secondes."""
        # fin des mouvements en vol (chute, retour, casse), jusqu'à 3 s ; puis une courte pause
        try:
            await page.wait_for_function(
                "!document.querySelector('.numerationChute, .numerationCopieVolante')", timeout=30000
            )
        except Exception:
            pass
        await page.wait_for_timeout(60)

    async def toasts_vides():
        await page.evaluate("document.querySelectorAll('.toast').forEach(t => t.remove())")

    async def poser_etat(etat):
        await page.evaluate(f"Numeration.compteurs = {etat}; Numeration.rendreMateriel()")
        await page.wait_for_timeout(120)

    async def fin_vols():
        """Attend la fin des blocs en vol, sans échouer si la page reste agitée."""
        try:
            await page.wait_for_function("!document.querySelector('.numerationCopieVolante')", timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(120)

    async def tout_visible():
        return await page.evaluate(
            "[...document.querySelectorAll('.numerationPile g[data-bloc-numero]')].every(g => getComputedStyle(g).opacity === '1') && !document.querySelector('.numerationChute, .numerationCopieVolante')"
        )

    async def reserve(resultat):
        return await ctr(page, f".numerationPileReserve[data-rang-pile='{resultat}']")

    async def colonne(i):
        return await ctr(page, f".numerationPile td[data-colonne-pile='{i}']")

    async def bloc(i, k=0):
        return await ctr(page, f".numerationPile td[data-colonne-pile='{i}'] g[data-bloc-numero='{k}']")

    await toasts_vides()
    return SimpleNamespace(
        calme=calme,
        toasts_vides=toasts_vides,
        poser_etat=poser_etat,
        fin_vols=fin_vols,
        tout_visible=tout_visible,
        reserve=reserve,
        colonne=colonne,
        bloc=bloc,
    )


async def controler_reserve(gestes, reduit, page):
    """La réserve : prendre un bloc et le poser."""
    # ---------- la réserve ----------
    await page.evaluate("Numeration.regler(q => { q.niveau = 'CP'; q.mode = 'materiel'; }); Numeration.ouvrir()")
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('.numerationPileReserve')].map(p => p.dataset.rangPile + ':' + p.querySelector('span').textContent)"
    )
    verifier(resultat == ["1:barre", "0:cube"], f"CP, deux colonnes : la réserve a une barre et un cube {resultat}")
    await page.evaluate(
        "Numeration.regler(q => { q.niveau = 'CE1'; q.mode = 'materiel'; q.ent = {...q.ent, CE1:4}; }); Numeration.construire()"
    )
    await page.wait_for_timeout(500)
    resultat = await page.evaluate(
        "[...document.querySelectorAll('.numerationPileReserve')].map(p => p.dataset.rangPile + ':' + p.querySelector('span').textContent + ':' + p.querySelector('small').textContent.replace(/\\s/g, ''))"
    )
    verifier(
        resultat == ["3:gros cube:vaut1000", "2:plaque:vaut100", "1:barre:vaut10", "0:cube:vaut1"],
        f"quatre colonnes : gros cube, plaque, barre, cube, avec leur valeur {resultat}",
    )
    resultat = await page.evaluate(
        """(() => { const p = document.querySelector('#panneau-numeration').getBoundingClientRect(), s = document.querySelector('.numerationReserve').getBoundingClientRect(), t = document.querySelector('.numerationMateriel .numerationTableau').getBoundingClientRect();
      const bd = document.querySelector('#panneau-numeration .panneauCorps'); return [s.left >= p.left && s.right <= p.right && s.bottom <= p.bottom && s.top >= t.bottom - 1, bd.scrollHeight <= bd.clientHeight + 1]; })()"""
    )
    verifier(resultat == [True, True], f"la réserve est sous le tableau, dans la fenêtre, sans défilement {resultat}")
    await page.screenshot(path=f"numeration-materiel-repos{'-reduit' if reduit else ''}.png")
    # ---------- une pile de la réserve glissée dans la bonne colonne : il tombe, la colonne l'accueille ----------
    await glisser(page, await gestes.reserve(0), await gestes.colonne(3))
    await page.wait_for_timeout(60)
    verifier(await page.evaluate(ETAT) == "0,0,0,1", f"cube glissé dans les unités {await page.evaluate(ETAT)}")
    if not reduit:
        resultat = await page.evaluate(
            f"""[new Set({CHUTES}.map(a => a.el)).size, {ATTEND}(3, 0), {CHUTES}.length, __temoin.depuis('geste', '.numerationPile td[data-colonne-pile="3"]').filter(a => !a.el.matches('g, g *')).length]"""
        )
        verifier(
            resultat == [1, True, 1, 1],
            f"la copie du cube tombe, le vrai bloc attend, la colonne ondule (accueil) {resultat}",
        )
    else:
        verifier(
            await page.evaluate(f"{CHUTES}.length") == 0
            and not await page.evaluate("__temoin.vu('.numerationPile td[data-colonne-pile=\"3\"]', 'geste')"),
            "mouvements réduits : ni chute ni accueil",
        )
    await gestes.calme()
    verifier(await gestes.tout_visible(), "à l'arrivée : copie retirée, bloc visible")
    for rang, nombre_attendu in ((1, 2), (2, 1), (3, 0)):
        await glisser(page, await gestes.reserve(rang), await gestes.colonne(nombre_attendu))
        await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "1,1,1,1", f"un bloc de chaque rang dans sa colonne {await page.evaluate(ETAT)}"
    )
    resultat = await page.evaluate(
        "String(Numeration.phraseMatHtml()).replace(/<[^>]+>/g, '').replace(/\\s+/g, ' ').trim()"
    )
    verifier(
        resultat.startswith("Il y a 1 millier, 1 centaine, 1 dizaine et 1 unité"), f"phrase de description {resultat}"
    )


async def controler_colonne_visee(gestes, reduit, page):
    """La colonne visée est entourée pendant le geste ; le bloc suit la souris."""
    # la colonne visée est entourée pendant le geste
    await page.mouse.move(*await gestes.reserve(1))
    await page.mouse.down()
    await page.mouse.move(*await gestes.colonne(2), steps=6)
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('.numerationPile td')].map(td => td.classList.contains('cibleDuGlisser')).join()"
        )
        == "false,false,true,false",
        "colonne visée entourée",
    )
    verifier(await page.evaluate("!!document.querySelector('.manipulerCopieFlottante svg')"), "le bloc suit la souris")
    await page.mouse.up()
    await gestes.calme()
    verifier(
        await page.evaluate("!document.querySelector('.cibleDuGlisser')") and await page.evaluate(ETAT) == "1,1,2,1",
        f"geste fini : colonne plus entourée {await page.evaluate(ETAT)}",
    )
    # ---------- refus : mauvaise colonne ----------
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(0), await gestes.colonne(2))
    await page.wait_for_timeout(60)
    messages = await page.evaluate(TOASTS)
    verifier(
        await page.evaluate(ETAT) == "1,1,2,1" and "Un cube va dans les unités. 10 cubes font 1 barre." in messages,
        f"cube dans les dizaines : refusé, message {messages}",
    )
    resultat = await page.evaluate(f"{SEC}('.numerationPile td[data-colonne-pile=\"2\"]')")
    verifier(resultat == (not reduit), f"la colonne se secoue (animé seulement) {resultat}")
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(2), await gestes.colonne(3))
    await page.wait_for_timeout(60)
    messages = await page.evaluate(TOASTS)
    verifier(
        await page.evaluate(ETAT) == "1,1,2,1"
        and "Une plaque se casse en barres : posez-la dans les dizaines." in messages,
        f"plaque dans les unités : refusée, elle se casse d'abord {messages}",
    )
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(1), await gestes.colonne(0))
    await page.wait_for_timeout(60)
    messages = await page.evaluate(TOASTS)
    verifier(
        await page.evaluate(ETAT) == "1,1,2,1"
        and "Une barre va dans les dizaines." in messages
        and "font 1 plaque" not in messages,
        f"barre dans les milliers : refusée {messages}",
    )
    await gestes.calme()
    return resultat


async def controler_casse(gestes, reduit, page, resultat):
    """La casse : seulement vers le rang juste inférieur."""
    # ---------- casse : seulement vers le rang juste inférieur ----------
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(1), await gestes.colonne(3))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(ETAT) == "1,1,2,11",
        f"barre glissée dans les unités : 10 cubes de plus {await page.evaluate(ETAT)}",
    )
    if not reduit:
        resultat = await page.evaluate(
            "new Set(__temoin.depuis('geste').filter(a => a.el.classList.contains('numerationCopieVolante')).map(a => a.el)).size"
        )
        verifier(resultat == 11, f"« 1 font 10 » : la barre et ses 10 cubes (copies en vol) {resultat}")
    await gestes.fin_vols()
    verifier(await gestes.tout_visible(), "fin de la casse : tout visible, plus aucune copie")
    for rang, nombre_attendu, att in ((2, 2, "1,1,12,11"), (3, 1, "1,11,12,11")):
        await glisser(page, await gestes.reserve(rang), await gestes.colonne(nombre_attendu))
        await page.wait_for_timeout(100)
        await gestes.fin_vols()
        verifier(
            await page.evaluate(ETAT) == att,
            f"bloc de rang {rang} dans le rang juste inférieur : 10 de plus {await page.evaluate(ETAT)}",
        )
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('.numerationEchange [data-groupe-dix]')].map(b => b.classList.contains('prop')).join()"
        )
        == "true,true,true",
        "les trois boutons « 10 font 1 » sont mis en évidence (10 blocs ou plus)",
    )
    # bloc du tableau glissé dans la colonne de droite : il se casse (la quantité reste la même)
    await gestes.poser_etat("[0, 0, 2, 3]")
    await glisser(page, await gestes.bloc(2, 1), await gestes.colonne(3))
    await page.wait_for_timeout(100)
    verifier(
        await page.evaluate(ETAT) == "0,0,1,13",
        f"barre du tableau glissée dans les unités : se casse en 10 cubes {await page.evaluate(ETAT)}",
    )
    await gestes.fin_vols()
    verifier(await gestes.tout_visible(), "fin de la casse d'un bloc du tableau")
    return resultat


async def controler_bloc_du_tableau(gestes, reduit, page, resultat):
    """Un bloc du tableau : refus avec retour, même colonne, hors du tableau, réserve."""
    # ---------- bloc du tableau : refus avec retour, même colonne, hors du tableau, réserve ----------
    await gestes.poser_etat("[0, 1, 2, 3]")
    await gestes.toasts_vides()
    await glisser(page, await gestes.bloc(3, 1), await gestes.colonne(2))
    await page.wait_for_timeout(80)
    messages = await page.evaluate(TOASTS)
    verifier(
        await page.evaluate(ETAT) == "0,1,2,3" and "Un cube va dans les unités." in messages,
        f"cube du tableau dans les dizaines : refusé {await page.evaluate(ETAT)} {messages}",
    )
    if not reduit:
        resultat = await page.evaluate(
            f"""[new Set({CHUTES}.map(a => a.el)).size, {ATTEND}(3, 1), {CHUTES}.some(a => a.composite === 'add')]"""
        )
        verifier(
            resultat == [1, True, True],
            f"le cube revient à sa place en s'y calant (aimanter), le vrai bloc attend {resultat}",
        )
    await gestes.calme()
    verifier(await gestes.tout_visible(), "le bloc refusé est revenu, visible")
    await glisser(page, await gestes.bloc(3, 1), await gestes.colonne(2))
    await gestes.calme()
    verifier(
        await page.evaluate(
            "[...document.querySelectorAll('.toast')].filter(x => x.textContent.startsWith('Un cube va dans les unités.')).length"
        )
        == 1,
        "le même refus répété : un seul message, sans empilement",
    )
    await gestes.toasts_vides()
    x_colonne_3, y_colonne_3 = await gestes.colonne(3)
    await glisser(page, await gestes.bloc(3, 0), (x_colonne_3, y_colonne_3 + 20))
    await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "0,1,2,3" and await gestes.tout_visible() and not await page.evaluate(TOASTS),
        "lâché dans sa propre colonne : rien ne change, il se cale, pas de message",
    )
    await glisser(page, await gestes.bloc(2, 0), await ctr(page, "#panneau-numeration .panneauEntete .titreDuPanneau"))
    await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "0,1,1,3", f"bloc glissé hors du tableau : retiré {await page.evaluate(ETAT)}"
    )
    await glisser(page, await gestes.bloc(3, 2), await ctr(page, ".numerationReserve .numerationReserveNom"))
    await gestes.calme()
    verifier(await page.evaluate(ETAT) == "0,1,1,2", f"bloc rendu à la réserve : retiré {await page.evaluate(ETAT)}")
    # un bloc de la réserve lâché hors du tableau : rien
    await glisser(page, await gestes.reserve(0), await ctr(page, "#panneau-numeration .panneauEntete .titreDuPanneau"))
    await gestes.calme()
    verifier(await page.evaluate(ETAT) == "0,1,1,2", "bloc de la réserve lâché hors du tableau : rien n'est ajouté")
    return resultat


async def controler_clics_et_boutons(gestes, page):
    """Les clics et les boutons conservés."""
    # ---------- clics et boutons conservés ----------
    x1, y1 = await gestes.colonne(1)
    await page.mouse.click(x1, y1 + 30)
    await gestes.calme()
    verifier(await page.evaluate(ETAT) == "0,2,1,2", f"clic dans une colonne : un de plus {await page.evaluate(ETAT)}")
    await page.click(".numerationCompteur [data-blocs-a-ajouter='3,1']")
    await gestes.calme()
    verifier(await page.evaluate(ETAT) == "0,2,1,3", "bouton + : un de plus")
    await page.click(".numerationCompteur [data-blocs-a-ajouter='3,-1']")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate(ETAT) == "0,2,1,2", "bouton − : un de moins")
    await page.click(".numerationPileReserve[data-rang-pile='0']")
    await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "0,2,1,3",
        f"clic sur la pile de la réserve : un cube de plus {await page.evaluate(ETAT)}",
    )
    await page.focus(".numerationPileReserve[data-rang-pile='1']")
    await page.keyboard.press("Enter")
    await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "0,2,2,3",
        f"Entrée sur la pile : une barre de plus, une seule {await page.evaluate(ETAT)}",
    )


async def controler_dixieme_bloc(gestes, reduit, page, resultat):
    """Le 10ᵉ bloc : la colonne le signale, « 10 font 1 » est proposé, rien n'est groupé tout seul."""
    # ---------- le 10ᵉ bloc : la colonne le signale, « 10 font 1 » est proposé, rien n'est groupé tout seul ----------
    await gestes.poser_etat("[0, 0, 0, 9]")
    await gestes.toasts_vides()
    verifier(
        await page.evaluate("document.querySelector('.numerationEchange [data-groupe-dix=\"3\"]')") is None,
        "9 cubes : pas de bouton « 10 font 1 »",
    )
    await glisser(page, await gestes.reserve(0), await gestes.colonne(3))
    await page.wait_for_timeout(120)
    proposition = await page.evaluate("document.querySelector('.numerationProposition')?.textContent")
    verifier(
        await page.evaluate(ETAT) == "0,0,0,10" and proposition == "10 cubes font 1 barre : appuyez sur « 10 font 1 ».",
        f"10ᵉ cube : la réserve en parle, rien n'est groupé tout seul {await page.evaluate(ETAT)} {proposition}",
    )
    verifier(
        await page.evaluate(
            "document.querySelector('.numerationEchange [data-groupe-dix=\"3\"]')?.classList.contains('prop')"
        ),
        "le bouton « 10 font 1 » est mis en évidence",
    )
    if not reduit:
        resultat = await page.evaluate(
            """[__temoin.depuis('geste', '.numerationEchange [data-groupe-dix="3"]').length, __temoin.depuis('geste', '.numerationPile td[data-colonne-pile="3"]').length]"""
        )
        verifier(
            resultat[0] == 1 and resultat[1] >= 1,
            f"signal joué une fois : le bouton se gonfle, la colonne s'encadre {resultat}",
        )
    await page.wait_for_timeout(1100)
    verifier(
        await page.evaluate(
            "[document.querySelector('.numerationEchange [data-groupe-dix=\"3\"]').getAnimations().length, document.querySelector('.numerationPile td[data-colonne-pile=\"3\"]').getAnimations().length]"
        )
        == [0, 0],
        "plus aucun mouvement : pas de pulsation perpétuelle",
    )
    await glisser(page, await gestes.reserve(0), await gestes.colonne(3))
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate(ETAT) == "0,0,0,11"
        and not await page.evaluate("__temoin.vu('.numerationEchange [data-groupe-dix=\"3\"]', 'geste')"),
        "le 11ᵉ cube : pas de nouveau signal",
    )
    await gestes.calme()
    await gestes.poser_etat("[9, 0, 0, 0]")
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(3), await gestes.colonne(0))
    await gestes.calme()
    verifier(
        await page.evaluate(ETAT) == "10,0,0,0"
        and await page.evaluate(
            "!document.querySelector('.numerationProposition, .numerationEchange [data-groupe-dix]')"
        ),
        "10 gros cubes : pas de colonne à gauche, donc pas de groupement proposé",
    )
    await gestes.poser_etat("[0, 0, 0, 10]")
    await page.click(".numerationEchange [data-groupe-dix='3']")
    await page.wait_for_timeout(100)


async def controler_colonne_pleine(gestes, reduit, page):
    """Colonne pleine."""
    await gestes.fin_vols()
    verifier(
        await page.evaluate(ETAT) == "0,0,1,0" and await gestes.tout_visible(),
        f"c'est l'élève qui groupe : 10 font 1 {await page.evaluate(ETAT)}",
    )
    # ---------- colonne pleine ----------
    await gestes.poser_etat("[0, 0, 0, 39]")
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(0), await gestes.colonne(3))
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate(ETAT) == "0,0,0,39"
        and "Cette colonne est pleine" in await page.evaluate(TOASTS)
        and await page.evaluate(f"{SEC}('.numerationPile td[data-colonne-pile=\"3\"]')") == (not reduit),
        "colonne pleine : refusée, secouée",
    )
    await gestes.poser_etat("[0, 0, 5, 39]")
    await gestes.toasts_vides()
    await glisser(page, await gestes.reserve(1), await gestes.colonne(3))
    await page.wait_for_timeout(60)
    verifier(
        await page.evaluate(ETAT) == "0,0,5,39" and "Cette colonne est pleine" in await page.evaluate(TOASTS),
        "colonne pleine : la casse est refusée aussi",
    )
    await gestes.calme()
    # ---------- autres boutons du mode ----------
    await page.click("#nmVr")
    await page.wait_for_timeout(200)
    verifier(
        await page.evaluate("Numeration.compteurs.some(x => x > 0)")
        and await page.evaluate("!!document.querySelector('.numerationReserve')"),
        "« En vrac » : la réserve reste affichée",
    )
    await gestes.poser_etat("[0, 12, 3, 14]")
    verifier(
        await page.evaluate("document.querySelector('.numerationProposition')?.textContent")
        == "10 cubes font 1 barre : appuyez sur « 10 font 1 ».",
        "plusieurs colonnes à 10 ou plus : la proposition parle de la plus à droite",
    )
    await page.click("#nmTg")
    try:
        await page.wait_for_function("Numeration.compteurs.join(',') === '1,2,4,4'", timeout=6000)
    except Exception:
        pass
    verifier(
        await page.evaluate(ETAT) == "1,2,4,4",
        f"« Tout grouper » : toujours disponible, groupe de droite à gauche {await page.evaluate(ETAT)}",
    )
    await page.wait_for_timeout(1200)


async def controler_repos(gestes, reduit, nom, contexte, page):
    """Au repos : aucune simulation, aucune copie en vol."""
    # ---------- repos : aucune boucle, aucune copie ----------
    await gestes.fin_vols()
    verifier(
        await passer_le_temps(page)
        and await page.evaluate("Physique._sims.size === 0 && Physique._raf === 0")
        and await gestes.tout_visible(),
        "au repos : aucune simulation, aucune copie en vol",
    )
    await page.screenshot(path=f"numeration-materiel-fin{'-reduit' if reduit else ''}.png")
    print(f"parcours {nom} : fait")
    await contexte.close()


async def parcours(navigateur, reduit):
    """Joue le matériel de numération, animé ou en mouvements réduits ; rend les erreurs JavaScript."""
    nom = "mouvements réduits" if reduit else "animé"
    contexte = await navigateur.new_context(
        viewport={"width": 1400, "height": 860}, reduced_motion="reduce" if reduit else "no-preference"
    )
    page = await contexte.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T10:20")
    # le matériel et ses petits gestes communs, puis les étapes du scénario, dans l'ordre
    gestes = await controler_depart_du_materiel(page)
    await controler_reserve(gestes, reduit, page)
    resultat = await controler_colonne_visee(gestes, reduit, page)
    resultat = await controler_casse(gestes, reduit, page, resultat)
    resultat = await controler_bloc_du_tableau(gestes, reduit, page, resultat)
    await controler_clics_et_boutons(gestes, page)
    await controler_dixieme_bloc(gestes, reduit, page, resultat)
    await controler_colonne_pleine(gestes, reduit, page)
    await controler_repos(gestes, reduit, nom, contexte, page)
    return errs


async def main():
    """Lance le navigateur et joue le parcours animé puis le parcours en mouvements réduits."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        errs = await parcours(navigateur, False) + await parcours(navigateur, True)
        await navigateur.close()
    print("erreurs:", errs or "aucune")


asyncio.run(main())
