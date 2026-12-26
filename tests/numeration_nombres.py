"""Tableaux › Numération, plusieurs nombres dans le même tableau : « + » (barre d'options, ou première ligne libre du tableau,
dont le nombre déjà écrit est repris) ajoute un deuxième puis un troisième nombre, trois au plus, chacun à sa couleur, tous sur
le même fond, sans addition écrite tant qu'on ne la demande pas ; un élément déposé sur la ligne d'un nombre prend sa couleur au-dessus d'elle et lui appartient au lâcher (refusé
si le nombre dépasse le plus grand du niveau), posé ailleurs il ne change rien ; ↶ le ramène ; le nombre réglé par la bande, le
clavier et les boutons est celui qu'on a choisi ; « Comparer » donne à chacun son couloir, cache le signe jusqu'au clic, puis
l'explique, et une dizaine y passe d'un couloir à l'autre ; « Réunir » rapproche seulement les éléments sélectionnés, ou tous
sans sélection, sans changer les nombres ; « Additionner » écrit l'addition : « Faire un paquet » de dix unités de deux couleurs,
retenue dite dans la phrase, somme cachée puis montrée dans le tableau, paquet mêlé donné à un nombre, cassé, retiré ; forme
propre à chaque nombre, choisie avant de l'ajouter ou changée après, réunis ou en paquets, sans rien perdre ; « Masquer », « Mystère », corbeille, séance enregistrée et rouverte ; retour à un seul nombre : l'écran et les réglages
d'avant."""

import asyncio, json
from playwright.async_api import async_playwright
from commun import centre, glisser_points, jusqua, lancer, url, vaut, verifier

NOMBRES = "Tableau.nombres()"
PIECES = "document.querySelectorAll('#surfaceDuTableau .pieceManipulable').length"
# le dessin d'un élément contient-il cette couleur ? (id, couleur)
A_LA_COULEUR = """([id, couleur]) => document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`)
  ?.innerHTML.toLowerCase().includes(couleur.toLowerCase())"""
# les identifiants des éléments d'un rang d'un nombre ([rang, place])
ELEMENTS = "([rang, place]) => Manip.elementsDuNombre(place).filter(bloc => bloc.rang === rang).map(bloc => bloc.id)"
# la couleur de chaque nombre, telle que sa pastille la porte
COULEURS = (
    "[...document.querySelectorAll('[data-choisir-nombre]')].map(p => p.style.getPropertyValue('--couleur-du-nombre'))"
)
# dix unités posées, de plusieurs nombres ; la dizaine qu'elles forment
DIX_UNITES = "Manip.etat().items.filter(b => b.rang === 'u').slice(0, 10)"
MELEE = "Manip.etat().items.find(b => b.provenance)"
ZONE = "document.querySelector('#surfaceDuTableau .tableauNumerationZone')"
# la réponse du bandeau, telle qu'elle est écrite
REPONSE = "document.querySelector('.reponseDuBandeau')?.textContent.replace(/\\s+/g, ' ').trim()"
PHRASE = "document.querySelector('.phraseDuBandeau')?.textContent.trim()"
# les lignes du tableau, chiffres collés (« 47 »), vides comprises
LIGNES = """[...document.querySelectorAll('#surfaceDuTableau .ligneNumeration')]
  .map(ligne => [...ligne.querySelectorAll('input')].map(champ => champ.value).join(''))"""
# ce qui dépasse : éléments hors du fond commun (ou de leur couloir), ou deux éléments l'un sur l'autre
DEBORDEMENTS = """(() => {
  const couloirs = [...document.querySelectorAll('.couloirDuNombre')],
    fond = document.querySelector('#surfaceDuTableau .tableauNumerationZone');
  const poses = Manip.etat().items.map(bloc => ({ cadre: (couloirs[Manip.placeDuNombre(bloc)] || fond).getBoundingClientRect(),
    rect: document.querySelector(`.pieceManipulable[data-id="${bloc.id}"]`).getBoundingClientRect() }));
  const dehors = poses.filter(({ cadre: c, rect }) =>
    rect.left < c.left - 1 || rect.right > c.right + 1 || rect.top < c.top - 1 || rect.bottom > c.bottom + 1);
  const dessus = poses.filter((un, i) => poses.some((autre, j) => j > i
    && Math.min(un.rect.right, autre.rect.right) - Math.max(un.rect.left, autre.rect.left) > 1
    && Math.min(un.rect.bottom, autre.rect.bottom) - Math.max(un.rect.top, autre.rect.top) > 1));
  return [dehors.length, dessus.length];
})()"""


async def ouvrir(navigateur, largeur=1366, hauteur=768):
    """Ouvre la Numération au CP avec 47, et rend l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda erreur: erreurs.append(str(erreur)))
    page.on("console", lambda ligne: erreurs.append("Console : " + ligne.text) if ligne.type == "error" else None)
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await jusqua(page, "vue === 'journee'")
    await page.evaluate("Tableau.regler(x => { x.type = 'maths'; }); Tableau.ouvrir(); Tableau.poserNombre(47); 0")
    await jusqua(page, f"{PIECES} === 11")
    return page, erreurs


async def cliquer_dock(page, identifiant):
    """Touche un outil du dock, qu'il soit déplié ou non."""
    await page.evaluate("(id) => document.getElementById(id).click()", identifiant)


async def element_au_centre(page, identifiant):
    """Le centre de l'élément posé qui porte cet identifiant."""
    return centre(await page.locator(f'.pieceManipulable[data-id="{identifiant}"]').bounding_box())


async def verifier_l_ajout(page):
    """Un nombre écrit dans la première ligne libre devient le deuxième ; même fond pour tous, une couleur et une ligne chacun."""
    avant = await page.evaluate("JSON.stringify(Tableau.prefs().maths)")
    verifier("nombre" not in avant.lower(), f"avec un seul nombre, aucun réglage de plus : {avant}")
    verifier(await page.locator("#acReunir").count() == 0, "un seul nombre : rien à réunir")
    for colonne, chiffre in enumerate("25"):
        await page.locator(".ligneNumeration").nth(1).locator("input").nth(colonne).fill(chiffre)
    await page.click(".ajoutSurLaLigne")
    verifier(await vaut(page, NOMBRES, [47, 25]) == [47, 25], "le nombre écrit dans la ligne libre est repris")
    verifier(await vaut(page, LIGNES, ["47", "25"]) == ["47", "25"], "une ligne par nombre, rien de plus")
    ecrit = await page.evaluate(
        "document.querySelector('.bandeauDesNombres').innerText.split('\\n').map(t => t.trim())"
    )
    verifier([mot for mot in ecrit if mot] == ["Additionner", "Comparer"], f"aucune addition écrite : {ecrit}")
    await jusqua(page, f"{PIECES} === 18")
    verifier(await page.locator(".couloirDuNombre").count() == 0, "les nombres partagent le même fond")
    couleurs = await page.evaluate(COULEURS)
    verifier(len(set(couleurs)) == 2, f"une couleur par nombre : {couleurs}")
    for place in (0, 1):
        for identifiant in await page.evaluate(ELEMENTS, ["d", place]):
            juste = await page.evaluate(A_LA_COULEUR, [identifiant, couleurs[place]])
            verifier(juste, f"une dizaine du nombre {place + 1} à sa couleur {couleurs[place]}")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "chaque élément sur le fond, aucun sur un autre")
    return couleurs


async def verifier_le_depot_sur_une_ligne(page, couleurs):
    """Une dizaine du 2e nombre déposée sur la ligne du 1er en prend la couleur en chemin ; les nombres suivent au lâcher ; ↶."""
    dizaine = (await page.evaluate(ELEMENTS, ["d", 1]))[0]
    depart = await element_au_centre(page, dizaine)
    await glisser_points(page, depart, (depart[0] + 400, depart[1] - 30), 6)
    verifier(await page.evaluate(NOMBRES) == [47, 25], "posée ailleurs sur le fond, elle reste à son nombre")
    verifier(await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[1]]), "… et garde sa couleur")
    ligne = centre(await page.locator(".tableauNumerationNombre").first.bounding_box())

    async def en_chemin():
        """Avant de lâcher : la couleur a déjà changé, la ligne est marquée, les nombres pas encore."""
        verifier(await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[0]]), "la couleur du 1er, au-dessus de sa ligne")
        verifier(not await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[1]]), "plus la couleur du 2e")
        verifier(await page.locator(".ligneVisee").count() == 1, "la ligne visée se voit")
        verifier(await page.evaluate(NOMBRES) == [47, 25], "les nombres attendent le lâcher")

    await glisser_points(page, await element_au_centre(page, dizaine), ligne, 8, en_chemin)
    verifier(await vaut(page, NOMBRES, [57, 15]) == [57, 15], "au lâcher, 57 et 15")
    verifier(await vaut(page, LIGNES, ["57", "15"]) == ["57", "15"], "le tableau suit")
    verifier(await page.locator(".ligneVisee").count() == 0, "plus de ligne marquée")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "la dizaine rejoint le 1er sans rien recouvrir")
    verifier(await page.evaluate("Tableau.nombreActif()") == 0, "le nombre qui la reçoit devient celui qu'on règle")
    await jusqua(page, "!document.querySelector('#tbAnnuler').disabled")
    await page.click("#tbAnnuler")
    verifier(await vaut(page, NOMBRES, [47, 25]) == [47, 25], "↶ ramène la dizaine")
    verifier(await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[1]]), "… et sa couleur")
    # au CP, 109 au plus : une dizaine de trop revient d'où elle vient
    await page.evaluate("Tableau.poserNombres([105, 25])")
    dizaine = (await page.evaluate(ELEMENTS, ["d", 1]))[0]
    await glisser_points(page, await element_au_centre(page, dizaine), ligne, 8)
    verifier(await vaut(page, NOMBRES, [105, 25]) == [105, 25], "un nombre trop grand pour le niveau est refusé")
    verifier(await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[1]]), "la dizaine refusée garde sa couleur")


async def verifier_le_nombre_actif(page):
    """La bande, le clavier et les boutons règlent le nombre qu'on a choisi ; la bande montre les deux nombres."""
    await page.evaluate("Tableau.poserNombres([47, 25])")
    await page.click("[data-choisir-nombre='1']")
    await page.keyboard.press("ArrowUp")
    verifier(await vaut(page, NOMBRES, [47, 35]) == [47, 35], "↑ : une dizaine de plus au nombre choisi")
    await page.click("[data-choisir-nombre='0']")
    await page.click("[data-rang-numeration=u][data-pas='-1']")
    verifier(await vaut(page, NOMBRES, [46, 35]) == [46, 35], "le bouton « − » règle l'autre, choisi par sa pastille")
    trouves = "[...document.querySelectorAll('.bandeNombreTrouve')].map(c => +c.dataset.nombreCase)"
    verifier(await vaut(page, trouves, [35, 46]) == [35, 46], "la bande marque la case de chacun")
    await page.click(".bandeNumeriqueCase[data-nombre-case='30']")
    verifier(await vaut(page, NOMBRES, [30, 35]) == [30, 35], "un clic sur la bande règle le nombre choisi")


async def verifier_la_comparaison(page):
    """Un couloir par nombre ; le signe reste caché jusqu'au clic, puis s'explique, et se cache dès qu'un nombre change."""
    await page.evaluate("Tableau.poserNombres([47, 25])")
    await page.click("[data-comparer-les-nombres]")
    verifier(await jusqua(page, "document.querySelectorAll('.couloirDuNombre').length === 2"), "un couloir par nombre")
    ecarts = await page.evaluate("""[0, 1].map(place => {
      const couloir = document.querySelectorAll('.couloirDuNombre')[place].getBoundingClientRect(),
        ligne = document.querySelectorAll('.ligneNumeration')[place].getBoundingClientRect();
      return Math.round(Math.max(Math.abs(couloir.top - ligne.top), Math.abs(couloir.bottom - ligne.bottom))); })""")
    verifier(max(ecarts) <= 2, f"chaque couloir en face de sa ligne : écarts {ecarts} px")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "chaque élément dans son couloir, aucun sur un autre")
    await page.mouse.click(*centre(await page.locator(".legendeDuCouloir").nth(1).bounding_box()))
    verifier(await vaut(page, "Tableau.nombreActif()", 1) == 1, "un appui dans un couloir choisit son nombre")
    verifier(await vaut(page, REPONSE, "?") == "?", "le signe est caché")
    verifier(await page.evaluate(PHRASE) == "", "la phrase aussi")
    await page.click("[data-montrer-la-reponse]")
    verifier(await vaut(page, REPONSE, ">") == ">", "47 > 25")
    phrase = await page.evaluate(PHRASE)
    verifier(phrase == "4 dizaines, c'est plus que 2 dizaines.", f"la phrase dit pourquoi : {phrase}")
    allumees = await page.evaluate("[...document.querySelectorAll('.colonneAllumee')].map(c => c.dataset.rangChamp)")
    verifier(allumees == ["d", "d"], f"la colonne qui décide se voit : {allumees}")
    await page.evaluate("Tableau.poserNombres([47, 48])")
    verifier(await vaut(page, REPONSE, "?") == "?", "un nombre change : le signe se cache")
    verifier(await page.evaluate("document.querySelectorAll('.colonneAllumee').length") == 0, "la colonne s'éteint")


async def verifier_d_un_couloir_a_l_autre(page, couleurs):
    """Pendant la comparaison, une dizaine glissée dans l'autre couloir change de nombre ; un paquet ne mêle pas deux couloirs."""
    await page.evaluate("Tableau.poserNombres([47, 25])")
    dizaine = (await page.evaluate(ELEMENTS, ["d", 1]))[0]
    depart = await element_au_centre(page, dizaine)
    couloir = await page.locator(".couloirDuNombre").first.bounding_box()
    await glisser_points(page, depart, (depart[0] + 330, couloir["y"] + couloir["height"] - 40), 8)
    verifier(await vaut(page, NOMBRES, [57, 15]) == [57, 15], "au lâcher, 57 et 15")
    verifier(await page.evaluate(A_LA_COULEUR, [dizaine, couleurs[0]]), "… et la couleur du 1er")
    await page.evaluate("Tableau.poserNombres([47, 25])")
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    annonce = "document.querySelector('.manipulationAnnonce')?.textContent || ''"
    refuse = await jusqua(page, f"({annonce}).includes('Réunir')", 4000)
    verifier(refuse, "un paquet de deux couloirs : refusé, avec un conseil")
    verifier(await page.evaluate(PIECES) == 18, "… et rien ne change")
    await page.click("[data-comparer-les-nombres]")
    verifier(await jusqua(page, "!document.querySelector('.couloirDuNombre')"), "un second clic rend le fond commun")


async def verifier_la_selection_reunie(page):
    """« Réunir » avec des éléments sélectionnés ne rapproche que ceux-là ; « Faire un paquet » suit aussitôt."""
    places = "JSON.stringify(Manip.etat().items.filter(b => b.rang === 'd').map(b => [b.id, b.x, b.y]))"
    avant = await page.evaluate(places)
    await page.evaluate("Manip.choisis = new Set(Manip.etat().items.filter(b => b.rang === 'u').map(b => b.id)); 0")
    await cliquer_dock(page, "acReunir")
    etendue = """(() => { const r = Manip.etat().items.filter(b => b.rang === 'u')
      .map(b => document.querySelector(`.pieceManipulable[data-id="${b.id}"]`).getBoundingClientRect());
      const cote = Manip.caseZ(document.querySelector('#surfaceDuTableau .tableauNumerationZone'));
      return Math.round((Math.max(...r.map(c => c.bottom)) - Math.min(...r.map(c => c.top))) / cote); })()"""
    verifier(await vaut(page, etendue, 4) == 4, "les douze unités se rapprochent, en lignes de cinq")
    verifier(await page.evaluate(places) == avant, "les dizaines n'ont pas bougé")
    verifier(await page.evaluate("Manip.choisis.size") == 12, "les unités restent sélectionnées")
    verifier(await page.evaluate("Tableau.nombresReunis()") is False, "le reste n'est pas réuni")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "rien ne se recouvre")
    await page.evaluate("Manip.viderSel(); 0")


async def verifier_l_addition(page, couleurs):
    """L'addition s'écrit à la demande ; réunis, dix unités de deux couleurs font une dizaine ; la somme se montre au clic."""
    await cliquer_dock(page, "acReunir")
    verifier(await vaut(page, LIGNES, ["47", "25"]) == ["47", "25"], "réunir n'écrit pas l'addition")
    places = "JSON.stringify(Manip.etat().items)"
    avant = await page.evaluate(places)
    await page.click("[data-additionner-les-nombres]")
    verifier(await vaut(page, LIGNES, ["47", "25", ""]) == ["47", "25", ""], "« Additionner » : une ligne au résultat")
    verifier(await page.evaluate(places) == avant, "… sans déplacer un seul élément")
    verifier(await vaut(page, PHRASE, "6 dizaines et 12 unités") == "6 dizaines et 12 unités", "la collection en mots")
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    verifier(
        await vaut(page, PHRASE, "7 dizaines et 2 unités") == "7 dizaines et 2 unités", "dix unités font une dizaine"
    )
    verifier(await page.evaluate(NOMBRES) == [47, 25], "le paquet ne change pas les nombres")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "la nouvelle dizaine rejoint les autres")
    provenance = await page.evaluate(f"{MELEE}.provenance")
    verifier(sorted(provenance) == [0] * 7 + [1] * 3, f"elle garde à qui est chaque unité : {provenance}")
    for couleur in couleurs:
        des_deux = await page.evaluate(A_LA_COULEUR, [await page.evaluate(f"{MELEE}.id"), couleur])
        verifier(des_deux, f"la dizaine de deux nombres porte la couleur {couleur}")
    await page.click("[data-montrer-la-reponse]")
    verifier(await vaut(page, REPONSE, "72") == "72", "la somme, au clic")
    verifier(await vaut(page, LIGNES, ["47", "25", "72"]) == ["47", "25", "72"], "… dans le tableau aussi")
    await page.evaluate(f"Manip.casser({MELEE}, {ZONE}); 0")
    verifier(await vaut(page, PHRASE, "6 dizaines et 12 unités") == "6 dizaines et 12 unités", "« Casser » la défait")
    # la dizaine mêlée donnée au 1er : ce qui venait du 2e lui revient
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    ligne = centre(await page.locator(".tableauNumerationNombre").first.bounding_box())
    await glisser_points(page, await element_au_centre(page, await page.evaluate(f"{MELEE}.id")), ligne, 8)
    verifier(await vaut(page, NOMBRES, [50, 22]) == [50, 22], "47 et 25 deviennent 50 et 22")
    await page.evaluate("Manip.choisis = new Set([Manip.etat().items.find(b => b.rang === 'd').id]); 0")
    await page.keyboard.press("Delete")
    verifier(await vaut(page, NOMBRES, [40, 22]) == [40, 22], "Suppr retire une dizaine, le nombre suit")
    await cliquer_dock(page, "acReunir")
    verifier(await page.evaluate("Tableau.nombresReunis()") is False, "un second clic sépare les nombres")
    rendus = await page.evaluate("[0, 1].map(place => Manip.totalDuNombre(place))")
    verifier(rendus == [40, 22], f"chacun retrouve ses éléments : {rendus}")


async def verifier_trois_nombres(page):
    """Le troisième est le dernier ; ordre du plus petit au plus grand ; représentations, zoom, niveaux : rien ne se recouvre."""
    await page.click("#boutonAjouterNombre")
    await jusqua(page, "Tableau.nombres().length === 3")
    verifier(await page.locator("#boutonAjouterNombre").count() == 0, "trois nombres au plus")
    await page.keyboard.press("3")
    await page.evaluate("Tableau.poserNombres([47, 25, 38])")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "trois nombres sur le même fond : rien ne se recouvre")
    await page.click("[data-comparer-les-nombres]")
    await page.click("[data-montrer-la-reponse]")
    verifier(await vaut(page, REPONSE, "25<38<47") == "25<38<47", "du plus petit au plus grand")
    await page.click("#boutonAspectNumeration")
    await page.click("[data-formes-differentes]")
    representations = (
        "new Set(document.querySelectorAll('.pieceManipulable[data-rang-piece=d]').values().map(p => p.innerHTML)).size"
    )
    verifier(await vaut(page, representations, 3) == 3, "une forme par nombre, en un clic")
    await page.click("[data-aspect-pour='0']")
    await page.click("[data-choisir-nombre='1']")
    suit = "document.querySelector('[data-aspect-pour=\"1\"]').classList.contains('on')"
    verifier(await jusqua(page, suit), "le panneau règle le nombre choisi")
    await page.click(".dizainesAspect [data-representation=perles]")
    verifier(
        await vaut(page, "Tableau.prefs().maths.stylesDesNombres[1].repr", "perles") == "perles", "sa représentation"
    )
    await page.click(".dizainesAspect [data-rangee-couleurs=nombre-1] [data-teinte='#d1497b']")
    verifier(await vaut(page, f"{COULEURS}[1]", "#d1497b") == "#d1497b", "sa couleur")
    await page.evaluate("Panneaux.fermer('aspect'); 0")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "trois représentations : rien ne se recouvre")


async def verifier_les_formes(page):
    """La forme du 2e nombre se choisit avant de l'ajouter ; elle change ensuite avec des éléments déplacés, en paquet et
    réunis, sans en perdre un seul ; ↶ rend la forme d'avant ; une forme choisie pour tous s'applique à tous."""
    choisir = "[data-aspect-pour='{}']"
    formes = "Manip.etat().items.map(bloc => Manip.styleDe(bloc).repr).filter((f, i, l) => l.indexOf(f) === i).sort()"
    contenu = "JSON.stringify(Manip.etat().items.map(b => [b.id, b.rang, b.nombre, b.provenance]).sort())"
    await page.click("#boutonAspectNumeration")
    await page.click(choisir.format(1))
    await page.click(".dizainesAspect [data-representation=monnaie]")
    await page.evaluate("Tableau.ajouterNombre(25); 0")
    verifier(await vaut(page, formes, ["boite", "monnaie"]) == ["boite", "monnaie"], "ajouté, il a la forme préparée")
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    await jusqua(page, f"{PIECES} === 9")
    for reunis in (False, True):
        if reunis:
            await cliquer_dock(page, "acReunir")
            await jusqua(page, "Tableau.nombresReunis()")
        avant = await page.evaluate(contenu)
        for place, forme in ((0, "buchettes"), (1, "perles"), (0, "monnaie"), (1, "barre")):
            await page.click(choisir.format(place))
            await page.click(f".dizainesAspect [data-representation={forme}]")
            verifier(forme in await page.evaluate(formes), f"nombre {place + 1} en {forme}, réunis {reunis}")
            verifier(await page.evaluate(contenu) == avant, "… avec les mêmes éléments, dizaine mêlée comprise")
            verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "… et rien ne se recouvre")
    await page.click("#tbAnnuler")
    verifier(await vaut(page, formes, ["monnaie", "perles"]) == ["monnaie", "perles"], "↶ rend la forme d'avant")
    await page.click(choisir.format(""))
    await page.click(".dizainesAspect [data-representation=boite]")
    verifier(await vaut(page, formes, ["boite"]) == ["boite"], "« Tous les nombres » : la même forme pour tous")
    await page.evaluate("Panneaux.fermer('aspect'); Tableau.retirerNombre(1); 0")
    await page.evaluate("Tableau.regler(x => { delete x.maths.boitesStyle; }); Tableau.poserNombre(47); 0")


async def verifier_que_rien_ne_se_recouvre(page):
    """Trois nombres aux représentations différentes : zoom, niveaux, couloirs, fond commun, réunis ou non."""
    for zoom in ("Manip.zoomer(1)", "Manip.zoomer(1)", "Manip.zoomer(0)"):
        await page.evaluate(f"{zoom}; 0")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{zoom} : rien ne se recouvre")
    for rang, nombres in (("c", [347, 285, 316]), ("m", [3472, 2853, 1316]), ("d", [47, 25, 38])):
        await page.evaluate(f"Tableau.choisirNiveau('{rang}'); Tableau.poserNombres({nombres}); 0")
        await jusqua(page, f"{PIECES} === {sum(int(chiffre) for n in nombres for chiffre in str(n))}")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{nombres} : rien ne se recouvre")
    await page.click("[data-comparer-les-nombres]")
    for reunis in (False, True):
        if reunis:
            await cliquer_dock(page, "acReunir")
        verifier(await vaut(page, "Tableau.nombresReunis()", reunis) == reunis, f"réunis : {reunis}")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"fond commun, réunis {reunis} : rien ne se recouvre")
    await page.click("[data-comparer-les-nombres]")


async def verifier_masquer_seance_et_retour(page):
    """Masquer, Mystère, corbeille, séance rouverte ; retirer des nombres jusqu'à un seul rend le tableau d'avant."""
    await page.click("#acCache")
    caches = "['.legendeDuCouloir', '.reponseDuBandeau'].every(s => getComputedStyle(document.querySelector(s)).visibility === 'hidden')"
    verifier(await jusqua(page, caches), "« Masquer » cache les nombres et la réponse")
    await page.click("#acMyst")
    verifier(
        await jusqua(page, "Tableau.nombres().every(n => n >= 11 && n <= 99)"), "« Mystère » tire les trois nombres"
    )
    await page.click("#acCache")
    await page.evaluate("Tableau.poserNombres([47, 25, 38]); Tableau.montrerLaReponse(); 0")
    seance = json.dumps({"type": "maths", "prefs": await page.evaluate("Tableau.prefs()")})
    await page.click("[data-retirer-nombre]")
    verifier(await vaut(page, NOMBRES, [47, 38]) == [47, 38], "la croix retire le nombre choisi")
    await page.click("#tbVider")
    verifier(await vaut(page, NOMBRES, [0, 0]) == [0, 0], "la corbeille vide tous les nombres")
    await page.evaluate("(texte) => { Tableau.restaurer(JSON.parse(texte)); }", seance)
    verifier(await vaut(page, NOMBRES, [47, 25, 38]) == [47, 25, 38], "la séance rouverte rend les trois nombres")
    verifier(await vaut(page, REPONSE, "25<38<47") == "25<38<47", "… et ce qu'on en faisait")
    for reste in (2, 1):
        await page.click("[data-retirer-nombre]")
        await jusqua(page, f"Tableau.nombres().length === {reste}")
    lignes = await vaut(page, "document.querySelectorAll('.ligneNumeration').length", 3)
    verifier(lignes == 3, f"un seul nombre : sa ligne et deux lignes libres ({lignes})")
    verifier(await page.locator(".bandeauDesNombres, .couloirDuNombre").count() == 0, "ni bandeau, ni couloir")
    restes = await page.evaluate(
        "Object.keys(Tableau.prefs().maths).filter(cle => /EnPlus|Actif|actionDes|reponse/.test(cle))"
    )
    verifier(restes == [], f"aucun réglage de plus : {restes}")


async def main():
    """Déroule le scénario à la taille d'un ordinateur portable, puis l'ajout et le dépôt à celle d'une tablette."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir(navigateur)
        await verifier_les_formes(page)
        couleurs = await verifier_l_ajout(page)
        await verifier_le_depot_sur_une_ligne(page, couleurs)
        await verifier_le_nombre_actif(page)
        await verifier_la_comparaison(page)
        await verifier_d_un_couloir_a_l_autre(page, couleurs)
        await verifier_la_selection_reunie(page)
        await verifier_l_addition(page, couleurs)
        await verifier_trois_nombres(page)
        await verifier_que_rien_ne_se_recouvre(page)
        await verifier_masquer_seance_et_retour(page)
        tablette, erreurs_tablette = await ouvrir(navigateur, 1180, 820)
        await verifier_le_depot_sur_une_ligne(tablette, await verifier_l_ajout(tablette))
        verifier(not erreurs + erreurs_tablette, f"erreurs JS : {erreurs + erreurs_tablette}")
        print("erreurs:", (erreurs + erreurs_tablette) or "aucune")
        await navigateur.close()


asyncio.run(main())
