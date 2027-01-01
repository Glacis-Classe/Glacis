"""Tableaux › Numération, plusieurs nombres dans le même tableau : « + » (barre d'options, ou première ligne libre du tableau,
dont le nombre déjà écrit est repris) ajoute un deuxième puis un troisième nombre, trois au plus, chacun à sa couleur, tous sur
le même fond ; un élément déposé sur la ligne d'un nombre prend sa couleur au-dessus d'elle et lui appartient au lâcher (refusé
si le nombre dépasse le plus grand du niveau), posé ailleurs il ne change rien ; ↶ le ramène ; le nombre réglé par la bande, le
clavier et les boutons est celui qu'on a choisi ; « Séparer » donne à chacun son couloir, et une dizaine y passe d'un couloir à
l'autre ; « Additionner », gris avec un seul nombre, entoure des éléments et les met dans le troisième, en une ou plusieurs
fois, sans trace ni copie, chacun avec sa couleur ; « 3 | 12 » s'écrit jusqu'au paquet, puis « 4 | 2 », et un seul ↶ rend tout ;
douze unités restent douze quand la place, le zoom, la vue ou la forme changent ; forme propre à chaque nombre, choisie avant de
l'ajouter ou changée après, sans rien perdre ; « Masquer », « Mystère », corbeille, séance enregistrée et rouverte, séances d'une
version passée ; retour à un seul nombre : l'écran et les réglages d'avant."""

import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
from commun import centre, glisser_points, jusqua, lancer, url, vaut, verifier

NOMBRES = "Tableau.nombres()"
SEANCES_ANCIENNES = Path(__file__).parent / "fichiers" / "numeration-seances-de-la-6.2-beta-4.json"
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
# ce qui est posé, rang par rang, nombre après nombre : [[2, 7], [1, 5]] ; les couleurs gardées par chaque élément
POSES = """Tableau.nombres().map((_, place) => ['d', 'u'].map(rang =>
  Manip.elementsDuNombre(place).filter(bloc => bloc.rang === rang).length))"""
# ce que disent les boutons « − » et « + » de chaque rang, et les cases de la bande marquées
COMPTEURS = "['d', 'u'].map(rang => document.querySelector('#toR-' + rang).textContent)"
CASES_MARQUEES = "[...document.querySelectorAll('.bandeNombreTrouve')].map(c => +c.dataset.nombreCase)"
SOMME_A_12 = [[0, 0], [0, 0], [3, 12]]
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
    verifier(await page.locator("#boutonSeparerNombres").count() == 0, "un seul nombre : rien à séparer")
    for colonne, chiffre in enumerate("25"):
        await page.locator(".ligneNumeration").nth(1).locator("input").nth(colonne).fill(chiffre)
    await page.click(".ajoutSurLaLigne")
    verifier(await vaut(page, NOMBRES, [47, 25]) == [47, 25], "le nombre écrit dans la ligne libre est repris")
    verifier(await vaut(page, LIGNES, ["47", "25"]) == ["47", "25"], "une ligne par nombre, rien de plus")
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


async def verifier_la_separation(page):
    """« Séparer » : un couloir par nombre, en face de sa ligne ; un appui dans un couloir choisit son nombre."""
    await page.evaluate("Tableau.poserNombres([47, 25])")
    await page.click("#boutonSeparerNombres")
    verifier(await jusqua(page, "document.querySelectorAll('.couloirDuNombre').length === 2"), "un couloir par nombre")
    enfonce = await page.get_attribute("#boutonSeparerNombres", "aria-pressed")
    verifier(enfonce == "true", f"le bouton se voit enfoncé : {enfonce}")
    ecarts = await page.evaluate("""[0, 1].map(place => {
      const couloir = document.querySelectorAll('.couloirDuNombre')[place].getBoundingClientRect(),
        ligne = document.querySelectorAll('.ligneNumeration')[place].getBoundingClientRect();
      return Math.round(Math.max(Math.abs(couloir.top - ligne.top), Math.abs(couloir.bottom - ligne.bottom))); })""")
    verifier(max(ecarts) <= 2, f"chaque couloir en face de sa ligne : écarts {ecarts} px")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "chaque élément dans son couloir, aucun sur un autre")
    await page.mouse.click(*centre(await page.locator(".legendeDuCouloir").nth(1).bounding_box()))
    verifier(await vaut(page, "Tableau.nombreActif()", 1) == 1, "un appui dans un couloir choisit son nombre")


async def verifier_d_un_couloir_a_l_autre(page, couleurs):
    """Séparés, une dizaine glissée dans l'autre couloir change de nombre ; un paquet ne mêle pas deux couloirs."""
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
    refuse = await jusqua(page, f"({annonce}).includes('Additionner')", 4000)
    verifier(refuse, "un paquet de deux couloirs : refusé, avec un conseil")
    verifier(await page.evaluate(PIECES) == 18, "… et rien ne change")
    await page.click("#boutonSeparerNombres")
    verifier(await jusqua(page, "!document.querySelector('.couloirDuNombre')"), "un second clic rend le fond commun")


async def verifier_le_bouton_gris(page):
    """Un seul nombre : « Additionner » est gris, et dit ce qui lui manque au survol comme au toucher, sans rien faire."""
    await page.evaluate("Tableau.poserNombre(27)")
    gris = page.locator("#acAdditionner[aria-disabled=true]")
    verifier(await gris.count() == 1, "« Additionner » se voit, gris")
    verifier("+ Nombre" in await gris.get_attribute("title"), "au survol, ce qui lui manque")
    await cliquer_dock(page, "acAdditionner")
    dit = "[...document.querySelectorAll('.toast')].some(message => message.textContent.includes('ajoutez un deuxième nombre'))"
    verifier(await jusqua(page, dit, 4000), "au toucher aussi")
    verifier(await page.evaluate("Manip.mode") is None, "l'outil n'est pas pris")
    await page.evaluate("Tableau.ajouterNombre(15)")
    verifier(await jusqua(page, "!document.querySelector('#acAdditionner[aria-disabled]')"), "deux nombres : il sert")


async def entourer(page, condition):
    """Entoure d'un rectangle, à la souris, les éléments qui répondent à cette condition (sur « bloc »)."""
    boite = await page.evaluate(f"""(() => {{
      const cadres = Manip.etat().items.filter(bloc => {condition}).map(bloc =>
        document.querySelector(`.pieceManipulable[data-id="${{bloc.id}}"]`).getBoundingClientRect());
      return [Math.min(...cadres.map(c => c.left)) - 6, Math.min(...cadres.map(c => c.top)) - 6,
        Math.max(...cadres.map(c => c.right)) + 6, Math.max(...cadres.map(c => c.bottom)) + 6]; }})()""")
    await glisser_points(page, boite[:2], boite[2:], 8)


async def verifier_l_addition(page):
    """On entoure, en deux fois : les éléments rejoignent le 3e nombre avec leur couleur, sans copie ; un ↶ par geste."""
    await page.evaluate("Tableau.regler(x => { x.maths.additionForme = 'rect'; })")
    couleurs = await page.evaluate(COULEURS)
    dizaine, unite = [(await page.evaluate(ELEMENTS, [rang, 1]))[0] for rang in "du"]
    avant = await page.evaluate("JSON.stringify(Tableau.prefs().maths.manip)")
    await cliquer_dock(page, "acAdditionner")
    verifier(await page.locator(".paletteDeManipulation [data-forme-paquet]").count() == 3, "trois façons d'entourer")
    verifier(await page.evaluate(NOMBRES) == [27, 15], "l'outil pris, rien n'est encore parti")
    await glisser_points(
        page,
        *await page.evaluate(f"""(() => {{ const c = {ZONE}.getBoundingClientRect();
      return [[c.right - 90, c.bottom - 40], [c.right - 30, c.bottom - 15]]; }})()"""),
        4,
    )
    verifier(await page.evaluate(NOMBRES) == [27, 15], "rien d'entouré : rien ne bouge")
    await entourer(page, "bloc.rang === 'd'")
    verifier(await vaut(page, NOMBRES, [7, 5, 30]) == [7, 5, 30], "les trois dizaines forment un troisième nombre")
    verifier(await page.locator(".couloirDuNombre").count() == 3, "chacun a sa bande")
    verifier(await page.evaluate("Manip.mode") is None, "après le geste, on revient au déplacement")
    await cliquer_dock(page, "acAdditionner")
    await entourer(page, "bloc.rang === 'u'")
    verifier(await vaut(page, NOMBRES, [0, 0, 42]) == [0, 0, 42], "puis les unités le rejoignent")
    verifier(await page.evaluate(PIECES) == 15, "aucun élément créé, aucune trace")
    verifier(await page.evaluate(POSES) == SOMME_A_12, "douze unités : l'échange reste à faire")
    verifier(await vaut(page, LIGNES, ["0", "0", "312"]) == ["0", "0", "312"], "le tableau écrit 3 | 12")
    verifier(await page.evaluate(COMPTEURS) == ["3", "12"], "les boutons aussi")
    verifier(42 not in await page.evaluate(CASES_MARQUEES), "la bande ne donne pas encore la réponse")
    legende = await page.locator(".legendeDuCouloir").nth(2).inner_text()
    verifier(legende.strip() == "3 dizaines et 12 unités", f"la légende dit la collection : {legende}")
    for identifiant in (dizaine, unite):
        verifier(await page.evaluate(A_LA_COULEUR, [identifiant, couleurs[1]]), "chacun garde sa couleur")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "rien ne se recouvre")
    await page.click("#tbAnnuler")
    verifier(await vaut(page, NOMBRES, [7, 5, 30]) == [7, 5, 30], "↶ rend les unités")
    await page.click("#tbAnnuler")
    verifier(await vaut(page, NOMBRES, [27, 15]) == [27, 15], "un second ↶ rend les dizaines et retire le 3e nombre")
    verifier(await vaut(page, "document.querySelectorAll('.couloirDuNombre').length", 0) == 0, "… et le fond commun")
    verifier(await page.evaluate("JSON.stringify(Tableau.prefs().maths.manip)") == avant, "chaque élément à sa place")


async def verifier_le_paquet_de_la_somme(page):
    """La sélection s'additionne d'un clic ; le paquet mêle les couleurs, « Casser » les rend ; un nombre trop grand est refusé."""
    couleurs = await page.evaluate(COULEURS)
    await page.evaluate("Manip.choisis = new Set(Manip.etat().items.map(bloc => bloc.id)); 0")
    await cliquer_dock(page, "acAdditionner")
    verifier(await vaut(page, NOMBRES, [0, 0, 42]) == [0, 0, 42], "toute la sélection, sans rien entourer")
    gardees = "JSON.stringify(Manip.etat().items.filter(b => b.rang === 'u').map(b => b.couleur).sort())"
    avant = await page.evaluate(gardees)
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    verifier(await vaut(page, LIGNES, ["0", "0", "42"]) == ["0", "0", "42"], "le paquet fait, 4 | 2")
    verifier(
        await vaut(page, CASES_MARQUEES, [42]) == [42], f"la bande montre 42 : {await page.evaluate(CASES_MARQUEES)}"
    )
    formee = await page.evaluate("Manip.etat().items.filter(bloc => bloc.rang === 'd').at(-1).id")
    for couleur in couleurs:
        verifier(await page.evaluate(A_LA_COULEUR, [formee, couleur]), f"la dizaine formée porte la couleur {couleur}")
    await page.evaluate(f"Manip.casser(Manip.etat().items.filter(bloc => bloc.rang === 'd').at(-1), {ZONE}); 0")
    verifier(await vaut(page, POSES, SOMME_A_12) == SOMME_A_12, "« Casser » rend les douze unités")
    verifier(await page.evaluate(gardees) == avant, "… chacune à sa couleur")
    await page.evaluate("Tableau.poserNombres([60, 30, 42])")
    avant = await page.evaluate("JSON.stringify(Manip.etat().items)")
    await page.evaluate("Manip.choisis = new Set(Manip.elementsDuNombre(0).map(bloc => bloc.id)); 0")
    await page.evaluate("Manip.choisis.add(Manip.elementsDuNombre(1)[0].id); 0")
    await cliquer_dock(page, "acAdditionner")
    verifier(await vaut(page, NOMBRES, [60, 30, 42]) == [60, 30, 42], "112 au CP : refusé")
    verifier(await page.evaluate("JSON.stringify(Manip.etat().items)") == avant, "… aucun élément n'a bougé")


async def verifier_que_ranger_n_echange_pas(page):
    """Douze unités restent douze unités, avec leurs couleurs, quand la place, le zoom, la vue ou la forme changent."""
    await page.evaluate("Tableau.retirerNombre(2); Tableau.poserNombres([27, 15])")
    await page.evaluate("Manip.choisis = new Set(Manip.etat().items.map(bloc => bloc.id)); 0")
    await cliquer_dock(page, "acAdditionner")
    await jusqua(page, "document.querySelectorAll('.couloirDuNombre').length === 3")
    contenu = "JSON.stringify(Manip.etat().items.map(b => [b.id, b.rang, b.couleur, b.couleurs]).sort())"
    avant = await page.evaluate(contenu)
    etroit = {"width": 900, "height": 768}
    gestes = (
        ("le dock épinglé", "document.querySelector('#tableauEpingle').click()"),
        ("le dock relâché", "document.querySelector('#tableauEpingle').click()"),
        ("le zoom", "Manip.zoomer(1)"),
        ("le zoom rendu", "Manip.zoomer(0)"),
        ("le fond commun", "Tableau.separerLesNombres()"),
        ("les bandes revenues", "Tableau.separerLesNombres()"),
        ("le 1er nombre retiré", "Tableau.retirerNombre(0)"),
        ("un nombre ajouté", "Tableau.ajouterNombre(8)"),
    )
    for nom, geste in gestes:
        await page.evaluate(f"{geste}; 0")
        await page.wait_for_timeout(120)
        du_depart = f"JSON.stringify({contenu[15:-1]}.filter(([id]) => {avant!r}.includes(id)))"
        verifier(await vaut(page, du_depart, avant) == avant, f"{nom} : les mêmes éléments, douze unités comprises")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{nom} : rien ne se recouvre")
    await page.evaluate("Manip.choisis = new Set([Manip.etat().items[0].id]); 0")
    for taille in (etroit, {"width": 1366, "height": 768}):
        await page.set_viewport_size(taille)
        await page.evaluate("Tableau.redessinerEnPlace(); 0")
        await page.wait_for_timeout(200)
        verifier(await vaut(page, du_depart, avant) == avant, f"{taille['width']} px de large : douze unités encore")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{taille['width']} px de large : rien ne se recouvre")
        verifier(await page.evaluate("Manip.choisis.size") == 1, "ce qui est sélectionné le reste")


CASES_DE_LA_SOMME = ".ligneNumeration >> nth=2 >> input >> nth={}"


async def verifier_que_la_saisie_n_echange_pas(page):
    """« 3 | 12 » se règle au clavier et dans les cases rang par rang ; l'échange reste à faire, même une fois les nombres
    vides retirés."""
    await page.evaluate("Tableau.poserNombres([27, 15, 0])")
    await jusqua(page, f"{PIECES} === 15")
    await page.evaluate("Manip.additionner(Manip.etat().items); 0")
    await page.keyboard.press("5")
    verifier(await vaut(page, LIGNES, ["0", "0", "512"]) == ["0", "0", "512"], "la touche 5 pose cinq dizaines")
    verifier(await page.evaluate(POSES) == [[0, 0], [0, 0], [5, 12]], "… et laisse les douze unités")
    teintes = "JSON.stringify(Manip.etat().items.filter(bloc => bloc.rang === 'u').map(bloc => bloc.couleur))"
    avant = await page.evaluate(teintes)
    await page.fill(CASES_DE_LA_SOMME.format(0), "3")
    await page.click(CASES_DE_LA_SOMME.format(1))
    await page.keyboard.type("12")
    await page.keyboard.press("Enter")
    verifier(await vaut(page, LIGNES, ["0", "0", "312"]) == ["0", "0", "312"], "retaper 12 unités en pose douze")
    verifier(await page.evaluate(POSES) == SOMME_A_12, "… sur le tapis aussi")
    verifier(await page.evaluate(teintes) == avant, "… les mêmes, avec leurs couleurs")
    await page.evaluate("Tableau.retirerNombre(0)")
    verifier(await vaut(page, LIGNES, ["0", "312"]) == ["0", "312"], "un nombre vide retiré : toujours 3 | 12")
    verifier(42 not in await page.evaluate(CASES_MARQUEES), "… et rien sur la bande")


async def verifier_les_identifiants(page):
    """Un paquet de deux nombres défait par « Séparer » : chaque unité a son identifiant, « − » n'en retire qu'une."""
    await page.evaluate("Tableau.choisirNombre(0); Manip.choisir(null, true); 0")
    await page.evaluate("while (Tableau.plusieursNombres()) Tableau.retirerNombre(1); Tableau.poserNombre(47); 0")
    await page.evaluate("Tableau.ajouterNombre(25); 0")
    await jusqua(page, f"{PIECES} === 18")
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    await page.evaluate("Tableau.pasRang('u', 1); 0")
    await page.evaluate("Tableau.separerLesNombres(); 0")
    uniques = "new Set(Manip.etat().items.map(bloc => bloc.id)).size === Manip.etat().items.length"
    verifier(await jusqua(page, uniques), "aucun identifiant en double")
    verifier(await vaut(page, NOMBRES, [47, 26]) == [47, 26], "47 et 26")
    await page.evaluate("Tableau.pasRang('u', -1); 0")
    verifier(await vaut(page, NOMBRES, [47, 25]) == [47, 25], "« − » retire une seule unité")
    await cliquer_dock(page, "acAdditionner")
    await page.evaluate("Tableau.retirerNombre(1); 0")
    verifier(await vaut(page, "Manip.mode", None) is None, "un seul nombre : l'outil se repose")
    verifier(await page.locator(".paletteDeManipulation").count() == 0, "… et sa palette se ferme")
    await page.evaluate("Manip.additionner(Manip.etat().items); 0")
    verifier(await page.evaluate(NOMBRES) == [47], "… et n'additionne rien")


async def verifier_un_paquet_mele_puis_casse(page):
    """Une dizaine de 7 et 3 unités, puis une dizaine du 2e cassée : sa ligne écrit ce qu'il a, sa part du paquet comprise."""
    await page.evaluate("Tableau.poserNombre(47); Tableau.ajouterNombre(29); 0")
    await jusqua(page, f"{PIECES} === 22")
    await page.evaluate(f"Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0")
    await page.evaluate(f"Manip.casser(Manip.elementsDuNombre(1).find(bloc => bloc.rang === 'd'), {ZONE}); 0")
    verifier(await vaut(page, LIGNES, ["47", "119"]) == ["47", "119"], "1 | 19, l'échange n'est pas fait")
    await page.keyboard.press("2")
    verifier(await vaut(page, LIGNES, ["47", "219"]) == ["47", "219"], "la touche 2 ne change que les dizaines")
    verifier(await page.evaluate(NOMBRES) == [47, 39], "… 2 dizaines et 19 unités")


async def verifier_les_grandes_sommes(page):
    """Au CE1, dix-sept dizaines tiennent, séparées ou sur le même fond ; un millier formé reste un millier."""
    await page.evaluate("Tableau.choisirNiveau('c'); Tableau.poserNombres([199, 89]); 0")
    await page.wait_for_timeout(150)
    await page.evaluate("Manip.additionner(Manip.etat().items); 0")
    verifier(await vaut(page, LIGNES, ["0", "0", "11718"]) == ["0", "0", "11718"], "1 | 17 | 18")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "séparés : rien ne se recouvre")
    await page.evaluate("Tableau.separerLesNombres(); 0")
    await page.wait_for_timeout(150)
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "sur le même fond non plus")
    await page.evaluate("Tableau.separerLesNombres(); Tableau.poserNombres([605, 408, 0]); 0")
    await page.wait_for_timeout(150)
    await page.evaluate("Manip.additionner(Manip.etat().items); 0")
    centaines = "Manip.etat().items.filter(bloc => bloc.rang === 'c')"
    await page.evaluate(f"Manip.paquetDe({centaines}, null, {ZONE}, true); 0")
    verifier(await vaut(page, LIGNES, ["0", "0", "10013"]) == ["0", "0", "10013"], "10 | 0 | 13, avec un millier")
    await page.evaluate("Tableau.poserChiffre('d', 2); 0")
    rangs = "Manip.comptes().map(compte => compte.combien)"
    verifier(await vaut(page, rangs, [1, 0, 2, 13]) == [1, 0, 2, 13], "deux dizaines de plus, le millier reste entier")
    await page.evaluate("Tableau.choisirNiveau('d'); 0")


async def verifier_les_paquets_de_deux_nombres(page):
    """Une dizaine de 7 unités du 1er et 3 du 2e : séparés, chacun reprend les siennes ; entourée, elle rejoint la somme
    entière, à ses deux couleurs ; un nombre retiré emporte sa part, pas celle de l'autre."""
    mele = f"Tableau.poserNombres([47, 25]); Manip.paquetDe({DIX_UNITES}, null, {ZONE}, true); 0"
    deux = "while (Tableau.nombres().length > 2) Tableau.retirerNombre(2); if (Tableau.enCouloirs()) Tableau.separerLesNombres(); 0"
    await page.evaluate(deux)
    await page.evaluate(mele)
    await page.evaluate("Tableau.separerLesNombres(); 0")
    verifier(await vaut(page, POSES, [[4, 7], [2, 5]]) == [[4, 7], [2, 5]], "séparés, chacun reprend sa part")
    await page.evaluate("Tableau.separerLesNombres(); 0")
    await page.evaluate(mele)
    await page.evaluate(f"Manip.additionner([{MELEE}]); 0")
    verifier(await vaut(page, NOMBRES, [40, 22, 10]) == [40, 22, 10], "la dizaine entière rejoint la somme")
    for couleur in (await page.evaluate(COULEURS))[:2]:
        identifiant = await page.evaluate("Manip.elementsDuNombre(2)[0].id")
        verifier(await page.evaluate(A_LA_COULEUR, [identifiant, couleur]), f"… avec sa couleur {couleur}")
    await page.evaluate(deux)
    await page.evaluate(mele)
    await page.evaluate("Tableau.retirerNombre(0); 0")
    verifier(await vaut(page, NOMBRES, [25]) == [25], "le 1er s'en va")
    verifier(await vaut(page, POSES, [[2, 5]]) == [[2, 5]], "… avec sa part de la dizaine, pas celle du 2e")
    await page.evaluate("Tableau.poserNombre(47); Tableau.ajouterNombre(25); 0")


async def verifier_trois_nombres(page):
    """Le troisième est le dernier ; représentations, zoom, niveaux : rien ne se recouvre."""
    await page.click("#boutonAjouterNombre")
    await jusqua(page, "Tableau.nombres().length === 3")
    verifier(await page.locator("#boutonAjouterNombre").count() == 0, "trois nombres au plus")
    await page.keyboard.press("3")
    await page.evaluate("Tableau.poserNombres([47, 25, 38])")
    verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], "trois nombres sur le même fond : rien ne se recouvre")
    await page.click("#boutonSeparerNombres")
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
    """La forme du 2e nombre se choisit avant de l'ajouter ; elle change ensuite avec des éléments déplacés et en
    paquet, sans en perdre un seul ; ↶ rend la forme d'avant ; une forme choisie pour tous s'applique à tous."""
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
    avant = await page.evaluate(contenu)
    for place, forme in ((0, "buchettes"), (1, "perles"), (0, "monnaie"), (1, "barre")):
        await page.click(choisir.format(place))
        await page.click(f".dizainesAspect [data-representation={forme}]")
        verifier(forme in await page.evaluate(formes), f"nombre {place + 1} en {forme}")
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
    """Trois nombres aux représentations différentes : zoom, niveaux, couloirs, fond commun."""
    for zoom in ("Manip.zoomer(1)", "Manip.zoomer(1)", "Manip.zoomer(0)"):
        await page.evaluate(f"{zoom}; 0")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{zoom} : rien ne se recouvre")
    for rang, nombres in (("c", [347, 285, 316]), ("m", [3472, 2853, 1316]), ("d", [47, 25, 38])):
        await page.evaluate(f"Tableau.choisirNiveau('{rang}'); Tableau.poserNombres({nombres}); 0")
        await jusqua(page, f"{PIECES} === {sum(int(chiffre) for n in nombres for chiffre in str(n))}")
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{nombres} : rien ne se recouvre")
    for vue in ("fond commun", "séparés"):
        await page.click("#boutonSeparerNombres")
        await page.wait_for_timeout(120)
        verifier(await page.evaluate(DEBORDEMENTS) == [0, 0], f"{vue} : rien ne se recouvre")


async def verifier_masquer_seance_et_retour(page):
    """Masquer, Mystère, corbeille, séance rouverte ; retirer des nombres jusqu'à un seul rend le tableau d'avant."""
    await page.click("#acCache")
    caches = "getComputedStyle(document.querySelector('.legendeDuCouloir')).visibility === 'hidden'"
    verifier(await jusqua(page, caches), "« Masquer » cache les nombres")
    await page.click("#acMyst")
    verifier(
        await jusqua(page, "Tableau.nombres().every(n => n >= 11 && n <= 99)"), "« Mystère » tire les trois nombres"
    )
    await page.click("#acCache")
    await page.evaluate("Tableau.poserNombres([47, 25, 38]); 0")
    seance = json.dumps({"type": "maths", "prefs": await page.evaluate("Tableau.prefs()")})
    await page.click("[data-retirer-nombre]")
    verifier(await vaut(page, NOMBRES, [47, 38]) == [47, 38], "la croix retire le nombre choisi")
    await page.click("#tbVider")
    verifier(await vaut(page, NOMBRES, [0, 0]) == [0, 0], "la corbeille vide tous les nombres")
    await page.evaluate("(texte) => { Tableau.restaurer(JSON.parse(texte)); }", seance)
    verifier(await vaut(page, NOMBRES, [47, 25, 38]) == [47, 25, 38], "la séance rouverte rend les trois nombres")
    verifier(await page.locator(".couloirDuNombre").count() == 3, "… et leurs bandes")
    for reste in (2, 1):
        await page.click("[data-retirer-nombre]")
        await jusqua(page, f"Tableau.nombres().length === {reste}")
    lignes = await vaut(page, "document.querySelectorAll('.ligneNumeration').length", 3)
    verifier(lignes == 3, f"un seul nombre : sa ligne et deux lignes libres ({lignes})")
    verifier(await page.locator("#boutonSeparerNombres, .couloirDuNombre").count() == 0, "ni bouton, ni couloir")
    restes = await page.evaluate("Object.keys(Tableau.prefs().maths).filter(cle => /EnPlus|Actif|actionDes/.test(cle))")
    verifier(restes == [], f"aucun réglage de plus : {restes}")


async def verifier_les_anciennes_seances(page):
    """Des séances enregistrées avant « Séparer », telles quelles : nombres comparés, réunis, addition écrite. Chacune
    s'ouvre avec ses nombres et ses éléments, dix unités déjà échangées comprises, et se règle ensuite comme une autre."""
    seances = json.loads(SEANCES_ANCIENNES.read_text(encoding="utf-8"))
    seances["addition écrite"] = {cle: valeur for cle, valeur in seances["reunir"].items() if cle != "actionDesNombres"}
    for nom, maths in seances.items():
        voulus = sorted(element["id"] for element in maths["manip"]["items"])
        couloirs = 2 if nom == "comparer" else 0
        await page.evaluate("(maths) => Tableau.restaurer({ type: 'maths', prefs: { type: 'maths', maths } })", maths)
        verifier(await vaut(page, NOMBRES, [27, 15]) == [27, 15], f"séance « {nom} » : ses deux nombres")
        poses = await vaut(page, "Manip.etat().items.map(b => b.id).sort()", voulus)
        verifier(poses == voulus, f"séance « {nom} » : aucun élément refait ni perdu ({poses})")
        places = await vaut(page, "document.querySelectorAll('.couloirDuNombre').length", couloirs)
        verifier(places == couloirs, f"séance « {nom} » : {places} bandes, {couloirs} voulues")
        await page.click('[data-rang-numeration="u"][data-pas="1"]')
        verifier(await vaut(page, NOMBRES, [27, 16]) == [27, 16], f"séance « {nom} » : le nombre se règle encore")


async def main():
    """Déroule le scénario à la taille d'un ordinateur portable, puis l'ajout et le dépôt à celle d'une tablette."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        page, erreurs = await ouvrir(navigateur)
        await verifier_les_formes(page)
        couleurs = await verifier_l_ajout(page)
        await verifier_le_depot_sur_une_ligne(page, couleurs)
        await verifier_le_nombre_actif(page)
        await verifier_la_separation(page)
        await verifier_d_un_couloir_a_l_autre(page, couleurs)
        await verifier_les_paquets_de_deux_nombres(page)
        await verifier_trois_nombres(page)
        await verifier_que_rien_ne_se_recouvre(page)
        await verifier_masquer_seance_et_retour(page)
        await verifier_les_anciennes_seances(page)
        somme, erreurs_somme = await ouvrir(navigateur)
        await verifier_le_bouton_gris(somme)
        await verifier_l_addition(somme)
        await verifier_le_paquet_de_la_somme(somme)
        await verifier_que_ranger_n_echange_pas(somme)
        await somme.evaluate("while (Tableau.nombres().length < 3) Tableau.ajouterNombre(0); 0")
        await verifier_que_la_saisie_n_echange_pas(somme)
        await verifier_les_identifiants(somme)
        await verifier_un_paquet_mele_puis_casse(somme)
        await verifier_les_grandes_sommes(somme)
        tablette, erreurs_tablette = await ouvrir(navigateur, 1180, 820)
        await verifier_le_depot_sur_une_ligne(tablette, await verifier_l_ajout(tablette))
        verifier(
            not erreurs + erreurs_somme + erreurs_tablette, f"erreurs JS : {erreurs + erreurs_somme + erreurs_tablette}"
        )
        print("erreurs:", (erreurs + erreurs_somme + erreurs_tablette) or "aucune")
        await navigateur.close()


asyncio.run(main())
