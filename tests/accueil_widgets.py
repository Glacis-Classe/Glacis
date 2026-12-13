"""Accueil à widgets : grille 4 × 4 et disposition de départ (En ce moment, Ensuite, Journée), plus de barre du bas,
pastille « en ce moment → ensuite » à gauche de l'heure hors de l'Accueil, mode « Modifier l'accueil » (tailles, ajout, retrait,
glisser, refus faute de place, Échap, disposition de départ), disposition gardée après rechargement, titre long d'un jour sans
classe lisible, 1366 × 768, édition remplaçant sans modification ; puis les widgets Raccourcis (sites, ouverture), Notes, l'ancien Post-it (écrit,
couleur, gardé, lecture seule en remplacement), Minuteur (durée, marche, pause, fin de l'activité, sans fenêtre),
Tirage au sort (équitable, sans absent ni élève hors tirage), Métiers (absent barré), Rappels (alarme qui sonne en rouge).
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, decompte, verifier

DISPO = "Widgets.disposition().map(p => `${p.type}:${p.x},${p.y},${p.taille}`).join(' ')"
# chaque widget dans la grille, sans chevauchement (rectangles à l'écran)
RANGES = """(() => { const g = $('#wgGrille').getBoundingClientRect(), r = [...document.querySelectorAll('#wgGrille > .widgetDeGrille')].map(w => w.getBoundingClientRect());
  const dedans = r.every(x => x.left >= g.left - 1 && x.top >= g.top - 1 && x.right <= g.right + 1 && x.bottom <= g.bottom + 1);
  const croise = r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
  return dedans && !croise && g.bottom <= innerHeight; })()"""
# le titre de la liste du jour et ses boutons ne se recouvrent pas, le titre n'est pas coupé
ENTETE = """(() => { const t = $('#friseTitre'), b = $('#friseJournee .friseB'), f = $('#friseJournee').getBoundingClientRect(), rt = t.getBoundingClientRect(), rb = b.getBoundingClientRect();
  const croise = rt.left < rb.right && rb.left < rt.right && rt.top < rb.bottom && rb.top < rt.bottom;
  return !croise && t.scrollWidth <= t.clientWidth + 1 && rt.right <= f.right + 1; })()"""


async def page(navigateur, largeur, h, instant, edition=("Glacis.html", "")):
    """Ouvre l'accueil à la date et à l'heure données, dans une fenêtre de la taille voulue, et rend le contexte, l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": h})
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    onglet.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await onglet.goto(url(*edition) + "?t=" + instant)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    return contexte, onglet, errs


async def verifier_la_pastille_en_ce_moment(onglet):
    """Vérifie la pastille « en ce moment → ensuite » : cachée sur l'Accueil, visible ailleurs pendant la classe, à gauche de l'heure."""
    # pastille : cachée sur l'Accueil (le widget « En ce moment » y est), visible ailleurs pendant la classe, à gauche de l'heure
    verifier(not await onglet.locator("#pastilleJour").is_visible(), "pas de pastille sur l'Accueil")
    await onglet.evaluate("afficherVue('rit')")
    await onglet.wait_for_timeout(1300)
    titre = await onglet.evaluate("etatJournee().sl[etatJournee().i].titre")
    verifier(await onglet.locator("#pastilleJour").is_visible(), "pastille visible hors de l'Accueil pendant la classe")
    verifier(
        titre in await onglet.locator("#pastilleJour").inner_text(), f"la pastille nomme l'activité en cours ({titre})"
    )
    verifier(
        await onglet.evaluate(
            "$('#pastilleJour').getBoundingClientRect().right <= $('#horlogeBandeau').getBoundingClientRect().left + 1"
        ),
        "pastille à gauche de l'heure",
    )
    await onglet.click("#pastilleJour")
    await onglet.wait_for_timeout(500)
    verifier(await onglet.evaluate("vue") == "journee", "un clic sur la pastille ramène à l'Accueil")
    # modifier l'accueil
    await onglet.click("#wgModifier")
    await onglet.wait_for_timeout(400)
    verifier(
        await onglet.locator("#wgGrille .wgVoile").count() == 3 and await onglet.locator("#wgBarre").is_visible(),
        "mode Modifier : voiles et barre",
    )
    await onglet.click('.wg-maintenant .wgTailles [data-taille="moyen"]')
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.evaluate("Store.get('prefs').accueil.widgets.find(w => w.type === 'maintenant').taille")
        == "moyen",
        "taille enregistrée dans prefs.accueil",
    )
    await onglet.click("#wgAjouter")
    await onglet.wait_for_timeout(600)
    nb_widgets, nb_groupes = await onglet.evaluate(
        "[Widgets.ordre.length, new Set(Widgets.ordre.map(t => Widgets.types[t].groupe)).size]"
    )
    verifier(
        nb_widgets >= 16
        and await onglet.locator("#p-widgets .elementGalerieWidgets").count() == nb_widgets
        and await onglet.locator("#p-widgets .wgGalT").count() == nb_groupes,
        f"la fenêtre propose les {nb_widgets} widgets, en {nb_groupes} groupes",
    )
    await onglet.click('#p-widgets [data-ajout="horloge"]')
    await onglet.wait_for_timeout(400)
    await onglet.click('#p-widgets [data-ajout="date"]')
    await onglet.wait_for_timeout(400)
    verifier(
        await onglet.evaluate(DISPO)
        == "maintenant:1,1,moyen journee:3,1,grand horloge:1,3,petit date:2,3,petit ensuite:1,4,moyen",
        f"ajouts à la première place libre : {await onglet.evaluate(DISPO)}",
    )
    verifier(
        await onglet.locator('#p-widgets [data-ajout="horloge"], #p-widgets [data-ajout="date"]').count() == 0
        and await onglet.locator('#p-widgets [data-type-galerie="horloge"] .wgGLa').count() == 1,
        "horloge et date : « Sur l'accueil »",
    )
    await onglet.click('#p-widgets [data-ajout="minuteur"]')
    await onglet.wait_for_timeout(300)
    verifier(
        "plus de place" in (await onglet.locator("#p-widgets .wgGalMsg").inner_text()).lower(),
        "grille pleine : message dans la fenêtre",
    )
    verifier(
        await onglet.locator(".wg-horloge .aiguilleHeures").count() == 1
        and await onglet.locator(".wg-horloge .aiguilleMinutes").count() == 1,
        "horloge : deux aiguilles",
    )
    verifier("Jeudi" in await onglet.locator(".wg-date").inner_text(), "date : le jour de la semaine")
    await onglet.evaluate("Panneaux.fermer('widgets')")


async def verifier_le_refus_faute_de_place(onglet):
    """Vérifie que, faute de place, agrandir « En ce moment » est refusé et que rien ne bouge."""
    # plus de place : agrandir « En ce moment » est refusé, rien ne bouge
    avant = await onglet.evaluate(DISPO)
    await onglet.click('.wg-maintenant .wgTailles [data-taille="grand"]')
    await onglet.wait_for_timeout(300)
    verifier(await onglet.evaluate(DISPO) == avant, "agrandissement refusé faute de place")
    verifier(await onglet.locator(".wg-maintenant .wgMsg.on").count() == 1, "message « Pas assez de place »")
    # glisser l'horloge sur la date : les deux échangent leur place
    boite = await onglet.locator(".wg-horloge .wgVoile").bounding_box()
    dx = (await onglet.locator(".wg-date").bounding_box())["x"] - boite["x"]
    depart_x, depart_y = boite["x"] + boite["width"] / 2, boite["y"] + 20
    await onglet.mouse.move(depart_x, depart_y)
    await onglet.mouse.down()
    for k in range(1, 11):
        await onglet.mouse.move(depart_x + dx * k / 10, depart_y)
        await onglet.wait_for_timeout(15)
    verifier(
        await onglet.locator("#wgGrille .wgFantome").count() == 1, "case d'arrivée en pointillés pendant le glisser"
    )
    await onglet.mouse.up()
    await onglet.wait_for_timeout(500)
    verifier(
        "horloge:2,3,petit" in await onglet.evaluate(DISPO) and "date:1,3,petit" in await onglet.evaluate(DISPO),
        f"glisser : échange de places ({await onglet.evaluate(DISPO)})",
    )
    # au clavier : flèche gauche sur l'horloge, elle reprend sa place, la date la sienne ; le voile garde le focus
    await onglet.focus(".wg-horloge .wgVoile")
    await onglet.keyboard.press("ArrowLeft")
    await onglet.wait_for_timeout(400)
    verifier(
        "horloge:1,3,petit" in await onglet.evaluate(DISPO) and "date:2,3,petit" in await onglet.evaluate(DISPO),
        f"flèches du clavier ({await onglet.evaluate(DISPO)})",
    )
    verifier(
        await onglet.evaluate("document.activeElement?.closest('.widgetDeGrille')?.dataset.typeWidget") == "horloge",
        "le widget déplacé au clavier garde le focus",
    )


async def verifier_retirer_puis_remettre(onglet):
    """Vérifie qu'un widget retiré attend dans la réserve, puis qu'on peut le remettre."""
    # retirer, puis remettre
    await onglet.click(".wg-ensuite .wgRetirer")
    await onglet.wait_for_timeout(500)
    verifier(
        not await onglet.evaluate("Widgets.present('ensuite')")
        and await onglet.evaluate("!!$('#wgReserve #carteSuivante')"),
        "widget retiré : sa carte attend dans la réserve",
    )
    verifier(await onglet.evaluate("Widgets.ajouter('ensuite')"), "widget remis")
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(300)
    verifier(
        not await onglet.evaluate("Widgets.edition") and await onglet.locator("#wgGrille .wgVoile").count() == 0,
        "Échap termine la modification",
    )
    verifier(await onglet.evaluate(RANGES), "après les changements : widgets rangés")
    # sans « En ce moment » sur l'Accueil, la pastille y apparaît
    await onglet.evaluate("Widgets.modifier(true)")
    await onglet.click(".wg-maintenant .wgRetirer")
    try:
        await onglet.locator("#pastilleJour").wait_for(
            state="visible", timeout=5000
        )  # au tic suivant ; plus lent quand la suite complète charge la machine
    except Exception:
        pass
    verifier(
        await onglet.locator("#pastilleJour").is_visible(),
        "sans le widget « En ce moment », la pastille est sur l'Accueil",
    )
    await onglet.evaluate("Widgets.modifier(false)")


async def verifier_la_disposition_gardee(onglet, errs, contexte):
    """Vérifie que la disposition est gardée après un rechargement de la page."""
    # la disposition est gardée au rechargement
    garde = await onglet.evaluate(DISPO)
    await onglet.reload()
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    verifier(
        await onglet.evaluate(DISPO) == garde, f"disposition gardée au rechargement ({await onglet.evaluate(DISPO)})"
    )
    verifier(
        await onglet.evaluate("Widgets.present('horloge') && Widgets.present('date')"),
        "horloge et date redessinées au démarrage",
    )
    await onglet.evaluate("Widgets.modifier(true)")
    await onglet.click("#wgDefaut")
    await onglet.wait_for_timeout(500)
    verifier(
        await onglet.evaluate("Store.get('prefs').accueil?.widgets") is None
        and await onglet.evaluate(DISPO) == "maintenant:1,1,grand journee:3,1,grand ensuite:1,4,moyen",
        "disposition de départ",
    )
    await onglet.click("#wgFini")
    await onglet.wait_for_timeout(300)
    await onglet.evaluate("afficherVue('rit'); document.body.classList.add('focus')")
    await onglet.wait_for_timeout(1300)
    verifier(
        not await onglet.locator("#pastilleJour").is_visible(),
        "pas de pastille en plein écran de travail (bord à bord)",
    )
    verifier(not errs, errs)
    print("classe :", errs or "aucune")
    await contexte.close()


async def classe(navigateur):
    """Scénario de l'Accueil à widgets en 1920 × 1080 : disposition de départ, pastille, modification, retrait, rechargement."""
    contexte, onglet, errs = await page(navigateur, 1920, 1080, "2026-11-05T10:20")
    verifier(await onglet.locator("#bottom").count() == 0, "plus de barre du bas")
    verifier(
        (await onglet.locator('#side [data-act="journee"]').inner_text()).strip() == "Accueil",
        "la navigation dit « Accueil »",
    )
    verifier(
        await onglet.evaluate(DISPO) == "maintenant:1,1,grand journee:3,1,grand ensuite:1,4,moyen",
        f"disposition de départ : {await onglet.evaluate(DISPO)}",
    )
    verifier(
        await onglet.evaluate(
            "['now','carteSuivante','friseJournee'].every(id => $('#' + id).closest('.widgetDeGrille'))"
        ),
        "les trois cartes de la journée sont dans leurs widgets",
    )
    verifier(await onglet.evaluate(RANGES), "widgets rangés dans la grille, sans chevauchement")
    verifier(await onglet.evaluate(ENTETE), "titre de la journée et boutons côte à côte, sans recouvrement")
    await verifier_la_pastille_en_ce_moment(onglet)
    await verifier_le_refus_faute_de_place(onglet)
    await verifier_retirer_puis_remettre(onglet)
    await verifier_la_disposition_gardee(onglet, errs, contexte)


async def jour_sans_classe(navigateur):
    """Scénario d'un jour sans classe (11 novembre) : le titre reste lisible et il n'y a pas de pastille."""
    contexte, onglet, errs = await page(navigateur, 1920, 1080, "2026-11-11T09:10")  # 11 novembre : férié
    verifier(
        await onglet.evaluate(ENTETE),
        "jour sans classe : le titre « Prochain jour de classe » n'est plus caché par les boutons",
    )
    await onglet.evaluate("afficherVue('rit')")
    await onglet.wait_for_timeout(1300)
    verifier(not await onglet.locator("#pastilleJour").is_visible(), "pas de pastille en dehors des heures de classe")
    verifier(not errs, errs)
    await contexte.close()


async def petit_ecran(navigateur):
    """Scénario de l'Accueil en 1366 × 768 : widgets rangés, titre et boutons lisibles, petites tailles."""
    contexte, onglet, errs = await page(navigateur, 1366, 768, "2026-11-05T10:20")
    verifier(await onglet.evaluate(RANGES), "1366 : widgets rangés")
    verifier(await onglet.evaluate(ENTETE), "1366 : titre de la journée et boutons")
    await onglet.evaluate(
        """(() => { const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'maintenant',x:1,y:1,taille:'petit'},{type:'ensuite',x:3,y:1,taille:'petit'},
    {type:'date',x:1,y:2,taille:'moyen'},{type:'horloge',x:3,y:2,taille:'grand'},{type:'journee',x:1,y:3,taille:'moyen'}]}; Store.set('prefs', p); Widgets.dessiner(); })()"""
    )
    await onglet.wait_for_timeout(500)
    verifier(await onglet.evaluate(RANGES), "1366, petites tailles : widgets rangés")
    verifier(
        await onglet.evaluate(
            "(() => { const w = $('.wg-maintenant').getBoundingClientRect(), t = $('#nowTitre').getBoundingClientRect(), p = $('#nowProg').getBoundingClientRect(); return t.bottom <= w.bottom && p.bottom <= w.bottom + 1; })()"
        ),
        "« En ce moment » petit : titre et barre de temps dans le widget",
    )
    verifier(
        await onglet.evaluate(
            "(() => { const r = $('#rows'), c = $('#rows .row.cours').getBoundingClientRect(), z = r.getBoundingClientRect(); return r.scrollHeight > r.clientHeight && c.top >= z.top && c.bottom <= z.bottom; })()"
        ),
        "Journée moyenne : la liste défile, l'activité en cours est visible",
    )
    verifier(not errs, errs)
    await contexte.close()


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git

# 2e lot : Raccourcis, Post-it, Minuteur, Tirage au sort, Métiers, Rappels (élèves et sites fictifs)
LOT2 = """(() => { Store.set('eleves', {liste:['Alice','Bruno','Chloé','David','Emma','Farid','Gaby','Hugo','Inès','Jules','Kim','Lou','Malo','Nina'], horsTirage:['Nina'], niveaux:['CP']});
  const j = structuredClone(jour()); j.absents = ['Bruno']; Store.set(Store.cleJour(), j);
  const p = Store.get('prefs'); p.liens = [{nom:'Solaire', url:'https://solaire.example/', barre:true, couleur:'#f2a516', lettres:'So'}, {nom:'Lalilo', url:'https://lalilo.example/', barre:true, icone:'livre'}];
  p.accueil = {version:1, widgets:[{type:'maintenant',x:1,y:1,taille:'petit'}, {type:'rappels',x:3,y:1,taille:'moyen'}, {type:'metiers',x:1,y:2,taille:'moyen'}, {type:'raccourcis',x:3,y:2,taille:'moyen'},
    {type:'minuteur',x:1,y:3,taille:'moyen'}, {type:'postit',x:3,y:3,taille:'moyen'}, {type:'tirage',x:1,y:4,taille:'moyen'}, {type:'ensuite',x:3,y:4,taille:'moyen'}]};
  Store.set('prefs', p);
  Store.set('rappels', {liste:[{id:'a1', type:'alarme', texte:'Sortie bibliothèque', heure:'10:00', quand:'date', date:texteDeLaDate(maintenant())}, {id:'n1', type:'note', titre:'Rendre les cahiers', quand:'date', date:texteDeLaDate(maintenant())}]});
  Widgets.dessiner(); return Widgets.disposition().map(w => w.type).join(' '); })()"""


async def verifier_raccourcis_notes_minuteur(onglet):
    """Vérifie les widgets Raccourcis (les deux sites s'ouvrent) et Notes (l'ancien Post-it)."""
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    resultat = await onglet.evaluate(LOT2)
    await onglet.wait_for_timeout(1300)
    verifier(
        resultat == "maintenant rappels metiers raccourcis minuteur postit tirage ensuite",
        f"disposition du 2e lot ({resultat})",
    )
    verifier(await onglet.evaluate(RANGES), "2e lot : widgets rangés")
    # Raccourcis : les deux sites, un clic les ouvre
    verifier(await onglet.locator(".wg-raccourcis .wgRaccB").count() == 2, "raccourcis : les deux sites")
    await onglet.evaluate(
        "(() => { window.__ouvert = null; Sites.afficher = l => { window.__ouvert = l.nom; }; return 1; })()"
    )  # un site s'ouvre dans Glacis par défaut
    await onglet.click('.wg-raccourcis .wgRaccB[title="Ouvrir Lalilo"]')
    verifier(await onglet.evaluate("window.__ouvert") == "Lalilo", "raccourci : le site s'ouvre")
    verifier(
        await onglet.evaluate("getComputedStyle(document.querySelector('.wg-raccourcis .apSite svg')).fill") == "none",
        "pictogramme de site au trait (pas rempli de noir)",
    )
    # Notes (l'ancien Post-it, 14 novembre 2026) : sans note, une note vide prête à écrire ; elle rejoint Rappels › Notes ; couleur
    await onglet.click(".wg-postit .wgPtTx")
    await onglet.keyboard.type("Piscine : bonnets")
    await onglet.wait_for_timeout(900)
    verifier(
        await onglet.evaluate("Notes.notes().some(x => x.texte === 'Piscine : bonnets')"),
        "note écrite dans le widget, gardée dans Rappels › Notes",
    )
    await onglet.evaluate("document.activeElement.blur()")
    await onglet.hover(".wg-postit .notePostit")
    await onglet.click(".wg-postit [data-coul]")
    await onglet.wait_for_timeout(200)
    await onglet.click('#wgNtPop [data-couleur-note="#cfe6ff"]')
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.evaluate("Notes.notes().find(x => x.texte === 'Piscine : bonnets').couleur") == "#cfe6ff"
        and "#cfe6ff" in await onglet.evaluate("$('.wg-postit .notePostit').getAttribute('style')"),
        "note : couleur",
    )
    verifier(
        len(await onglet.evaluate("Store.get('prefs').accueil.widgets")) == 8,
        "le post-it ne touche pas à la disposition",
    )


async def verifier_le_minuteur(onglet):
    """Vérifie le widget Minuteur : durée, marche, pause, fin de l'activité."""
    # Minuteur
    await onglet.click('.wg-minuteur [data-minutes="3"]')
    await onglet.wait_for_timeout(200)
    verifier((await onglet.locator(".wg-minuteur .wgMinDg").inner_text()) == "3:00", "minuteur : 3 min")
    await onglet.click(".wg-minuteur .wgMinGo")
    await onglet.wait_for_timeout(2300)
    chiffres = await onglet.locator(".wg-minuteur .wgMinDg").inner_text()
    verifier(
        await onglet.evaluate("!!Minuteur.fin") and decompte(chiffres, 180) and chiffres != "3:00",
        f"minuteur lancé depuis le widget ({chiffres})",
    )
    verifier(await onglet.locator("#p-minuteur").count() == 0, "le widget ne force pas la fenêtre du minuteur")
    await onglet.click(".wg-minuteur .wgMinGo")
    await onglet.wait_for_timeout(200)
    verifier(
        not await onglet.evaluate("!!Minuteur.fin")
        and "Reprendre" in await onglet.locator(".wg-minuteur .wgMinGo").inner_text(),
        "minuteur : pause",
    )
    await onglet.click(".wg-minuteur [data-fin]")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate(
            "!!Minuteur.fin && Math.abs(Minuteur.total - Math.round(creneauCourant().reste * 60000)) < 61000"
        ),
        "minuteur : jusqu'à la fin de l'activité",
    )
    await onglet.evaluate("Minuteur.arreter()")


async def verifier_tirage_metiers_rappels(onglet):
    """Vérifie le Tirage au sort (équitable), les Métiers (l'absent est barré) et les Rappels."""
    # Tirage au sort : douze tirages, douze élèves différents, ni l'absent ni l'élève hors tirage
    noms = []
    for k in range(12):
        await onglet.click(".wg-tirage .wgTirGo")
        await onglet.wait_for_timeout(60)
        noms.append(await onglet.locator(".wg-tirage .wgTirRes b").first.inner_text())
    verifier(
        len(set(noms)) == 12 and "Bruno" not in noms and "Nina" not in noms,
        f"tirage équitable sans absent ni élève hors tirage ({noms})",
    )
    # Métiers : la semaine attribuée, l'absent barré
    verifier(await onglet.locator(".wg-metiers .wgMetC").count() == 6, "métiers : six métiers")
    barre = await onglet.evaluate("[...document.querySelectorAll('.wg-metiers s')].map(x => x.textContent)")
    occupe = await onglet.evaluate("Object.values(Metiers.data().semaines[Metiers.semaine()]).flat().includes('Bruno')")
    verifier(barre == (["Bruno"] if occupe else []), f"métiers : l'absent est barré ({barre}, {occupe})")
    # Rappels : alarme à venir et note du jour ; à l'heure, l'alarme passe en rouge
    verifier(
        await onglet.locator(".wg-rappels .wgRapL li").count() == 2
        and "Sortie bibliothèque" in await onglet.locator(".wg-rappels").inner_text(),
        "rappels du jour",
    )
    verifier(
        not await onglet.evaluate("$('.wgRap').classList.contains('sonne')"), "rappel à venir : pas encore en rouge"
    )
    # (les notes restent : le widget Notes les montre depuis le 14 novembre 2026)
    await onglet.evaluate(
        "Store.set('rappels', {liste:[{id:'a1', type:'alarme', texte:'Sortie bibliothèque', heure:'9:45', quand:'date', date:texteDeLaDate(maintenant())}, ...Store.get('rappels').liste.filter(x => x.type === 'note')]})"
    )
    await onglet.wait_for_timeout(1300)
    verifier(await onglet.evaluate("$('.wgRap').classList.contains('sonne')"), "rappel qui sonne : en rouge")
    await onglet.evaluate("Sonnerie?.arreter?.()")


async def verifier_la_note_apres_rechargement(onglet, errs, contexte):
    """Vérifie que la note et la disposition sont gardées après un rechargement."""
    # la note reste après rechargement, la disposition aussi
    await onglet.reload()
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(1000)
    verifier(await onglet.locator(".wg-postit .wgPtTx").input_value() == "Piscine : bonnets", "note relue au démarrage")
    # disposition de départ : le post-it garde son texte
    await onglet.evaluate("Widgets.modifier(true)")
    await onglet.click("#wgDefaut")
    await onglet.wait_for_timeout(300)
    verifier(
        await onglet.evaluate("Notes.notes().some(x => x.texte === 'Piscine : bonnets')")
        and not await onglet.evaluate("Widgets.present('postit')"),
        "disposition de départ : la note reste dans les Rappels",
    )
    verifier(not errs, errs)
    print("2e lot :", errs or "aucune")
    await contexte.close()


async def outils_classe(navigateur):
    """Scénario des widgets d'outils de la classe (Raccourcis, Notes, Minuteur, Tirage au sort, Métiers, Rappels) en 1920 × 1080."""
    contexte = await navigateur.new_context(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    onglet.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await onglet.goto(url() + "?t=2026-11-05T09:50")
    await verifier_raccourcis_notes_minuteur(onglet)
    await verifier_le_minuteur(onglet)
    await verifier_tirage_metiers_rappels(onglet)
    await verifier_la_note_apres_rechargement(onglet, errs, contexte)


async def outils_classe_1366(navigateur):
    """Scénario des widgets d'outils de la classe en 1366 × 768 : rangés, minuteur lisible, petites tailles."""
    contexte, onglet, errs = await page(navigateur, 1366, 768, "2026-11-05T09:50")
    await onglet.evaluate(LOT2)
    await onglet.wait_for_timeout(1200)
    verifier(await onglet.evaluate(RANGES), "1366, 2e lot : widgets rangés")
    verifier(
        await onglet.evaluate(
            "(() => { const w = $('.wg-minuteur').getBoundingClientRect(), d = $('.wgMinDisc').getBoundingClientRect(); return d.bottom <= w.bottom + 1 && d.top >= w.top - 1; })()"
        ),
        "1366 : anneau du minuteur dans son widget",
    )
    await onglet.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil.widgets = [{type:'minuteur',x:1,y:1,taille:'petit'}, {type:'tirage',x:2,y:1,taille:'petit'}, {type:'postit',x:3,y:1,taille:'petit'}, {type:'rappels',x:4,y:1,taille:'petit'}, {type:'raccourcis',x:1,y:2,taille:'petit'}, {type:'metiers',x:1,y:3,taille:'grand'}]; Store.set('prefs', p); Widgets.dessiner(); })()"
    )
    await onglet.wait_for_timeout(600)
    verifier(await onglet.evaluate(RANGES), "1366, petites tailles du 2e lot : widgets rangés")
    verifier(
        await onglet.evaluate(
            "(() => { const w = $('.wg-minuteur').getBoundingClientRect(), g = $('.wgMinGo').getBoundingClientRect(); return g.bottom <= w.bottom + 1; })()"
        ),
        "1366 : minuteur petit, bouton dans le widget",
    )
    verifier(not errs, errs)
    await contexte.close()


# widgets de tous niveaux : Nombre du jour, Calcul mental (mêmes séries que l'onglet Rituels), Devoirs, J'ai fini, Agenda
NIV = """(() => { const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'nombre',x:1,y:1,taille:'moyen'}, {type:'calcul',x:3,y:1,taille:'moyen'},
  {type:'devoirs',x:1,y:2,taille:'moyen'}, {type:'jaifini',x:3,y:2,taille:'moyen'}, {type:'agenda',x:1,y:3,taille:'moyen'}]}; Store.set('prefs', p);
  Calendrier.modifier(dateDuTexte('2026-11-17'), j => { j.tags = [{type:Calendrier.data().types[0].id, texte:'Sortie bibliothèque'}]; });
  Widgets.dessiner(); return Widgets.disposition().map(w => w.type).join(' '); })()"""


async def verifier_nombre_du_jour_et_calcul(onglet):
    """Vérifie le Nombre du jour (le même que l'onglet Rituels, réponse au clic) et le Calcul mental."""
    # Nombre du jour : le même que l'onglet Rituels, réponse au clic
    n = await onglet.evaluate("nombreALaFrancaise(RitNombre.preparer().n)")
    verifier((await onglet.locator(".wg-nombre .wgNbN").inner_text()) == n, f"nombre du jour = celui des Rituels ({n})")
    verifier("CP" in await onglet.locator(".wg-nombre .wgNiv").inner_text(), "niveau affiché (CP)")
    await onglet.click('.wg-nombre [data-question="0"]')
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator('.wg-nombre [data-question="0"].vu').count() == 1,
        "nombre du jour : réponse révélée au clic",
    )
    # Calcul mental : la série de l'onglet Rituels
    nb_questions = await onglet.evaluate("RitCalcul.preparer().cartes.length")
    verifier(
        await onglet.locator(".wg-calcul .carteQuestion").count() == nb_questions and nb_questions >= 4,
        f"calcul mental : la série des Rituels ({nb_questions})",
    )
    await onglet.click(".wg-calcul .wgCmTout")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator(".wg-calcul .carteQuestion.vu").count() == nb_questions, "calcul mental : tout montrer"
    )
    avant = await onglet.evaluate("RitCalcul.preparer().cartes.map(x => x.question).join()")
    await onglet.click(".wg-calcul .wgCmNouv")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator(".wg-calcul .carteQuestion.vu").count() == 0
        and await onglet.evaluate("RitCalcul.preparer().cartes.map(x => x.question).join()") != avant,
        "calcul mental : nouvelle série, réponses cachées",
    )


async def verifier_le_niveau_cm2_et_les_devoirs(onglet):
    """Vérifie qu'au CM2 le niveau suit les Rituels, puis les Devoirs (prochain jour de classe) et l'Agenda."""
    # au CM2 : le niveau suit les Rituels
    await onglet.evaluate("ritRegler(r => r.niveau = 'CM2'); Widgets.dessiner()")
    await onglet.wait_for_timeout(300)
    verifier(
        "CM2" in await onglet.locator(".wg-nombre .wgNiv").inner_text()
        and (await onglet.locator(".wg-nombre .wgNbN").inner_text())
        == await onglet.evaluate("nombreALaFrancaise(RitNombre.preparer().n)"),
        "CM2 : nombre du jour du niveau",
    )
    await onglet.evaluate("ritRegler(r => r.niveau = 'CP'); Widgets.dessiner()")
    # Devoirs : prochain jour de classe (vendredi 6), puis lundi 9, mardi 10, jeudi 12 (mercredi et 11 novembre sautés)
    jours = []
    for k in range(4):
        jours.append((await onglet.locator(".wg-devoirs .wgDevJ span").inner_text()).strip())
        await onglet.click(".wg-devoirs .wgDevAp")
        await onglet.wait_for_timeout(150)
    verifier(
        jours
        == ["pour vendredi 6 novembre", "pour lundi 9 novembre", "pour mardi 10 novembre", "pour jeudi 12 novembre"],
        f"devoirs : jours de classe ({jours})",
    )
    for k in range(4):
        await onglet.click(".wg-devoirs .wgDevAv")
        await onglet.wait_for_timeout(100)
    await onglet.click(".wg-devoirs .wgLEcrire")
    await onglet.fill(".wg-devoirs .wgEdTx", "Lire la page 12\nApprendre la poésie")
    await onglet.click(".wg-devoirs .wgEdOk")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.evaluate("Store.get('prefs').accueil.devoirs['2026-11-06']")
        == "Lire la page 12\nApprendre la poésie"
        and await onglet.locator(".wg-devoirs .listeWidget li").count() == 2,
        "devoirs enregistrés pour vendredi",
    )


async def verifier_j_ai_fini(onglet, errs, contexte):
    """Vérifie le widget « J'ai fini » : liste de départ, puis liste écrite et gardée."""
    # J'ai fini : liste de départ, puis écrite
    verifier(await onglet.locator(".wg-jaifini .listeWidget li").count() == 4, "J'ai fini : liste de départ")
    await onglet.click(".wg-jaifini .wgLEcrire")
    await onglet.fill(".wg-jaifini .wgEdTx", "Lecture libre\nFichier de calcul\nDessin")
    await onglet.click(".wg-jaifini .wgEdOk")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator(".wg-jaifini .listeWidget li").count() == 3
        and await onglet.evaluate("Store.get('prefs').accueil.jaifini") == "Lecture libre\nFichier de calcul\nDessin",
        "J'ai fini : liste écrite et gardée",
    )
    verifier(
        len(await onglet.evaluate("Store.get('prefs').accueil.widgets")) == 5,
        "ces textes ne touchent pas à la disposition",
    )
    # Agenda : l'événement du calendrier, les jours avant les vacances
    agenda = await onglet.locator(".wg-agenda").inner_text()
    verifier(
        "Sortie bibliothèque" in agenda and "17 nov." in agenda and "avant les vacances" in agenda,
        f"agenda de la classe ({agenda[:120]!r})",
    )
    verifier(not errs, errs)
    print("tous niveaux :", errs or "aucune")
    # 1366, petites tailles
    await onglet.set_viewport_size({"width": 1366, "height": 768})
    await onglet.evaluate(
        """(() => { const p = Store.get('prefs'); p.accueil.widgets = [{type:'nombre',x:1,y:1,taille:'petit'}, {type:'jaifini',x:2,y:1,taille:'petit'},
    {type:'agenda',x:3,y:1,taille:'petit'}, {type:'calcul',x:1,y:2,taille:'grand'}, {type:'devoirs',x:3,y:2,taille:'grand'}, {type:'nombre',x:1,y:4,taille:'moyen'}]; Store.set('prefs', p); Widgets.dessiner(); })()"""
    )
    await onglet.wait_for_timeout(500)
    verifier(await onglet.evaluate(RANGES), "1366 : widgets de tous niveaux rangés")
    await contexte.close()


async def niveaux(navigateur):
    """Scénario des widgets de tous niveaux (Nombre du jour, Calcul mental, Devoirs, J'ai fini, Agenda)."""
    contexte, onglet, errs = await page(navigateur, 1920, 1080, "2026-11-05T09:50")
    resultat = await onglet.evaluate(NIV)
    await onglet.wait_for_timeout(1200)
    verifier(
        resultat == "nombre calcul devoirs jaifini agenda", f"disposition des widgets de tous niveaux ({resultat})"
    )
    verifier(await onglet.evaluate(RANGES), "tous niveaux : widgets rangés")
    await verifier_nombre_du_jour_et_calcul(onglet)
    await verifier_le_niveau_cm2_et_les_devoirs(onglet)
    await verifier_j_ai_fini(onglet, errs, contexte)


async def main():
    """Lance le navigateur et déroule tous les scénarios de l'Accueil à widgets."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await classe(navigateur)
        await jour_sans_classe(navigateur)
        await petit_ecran(navigateur)
        await outils_classe(navigateur)
        await outils_classe_1366(navigateur)
        await niveaux(navigateur)
        print("erreurs: aucune")
        await navigateur.close()


asyncio.run(main())
