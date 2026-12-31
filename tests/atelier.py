"""Atelier (20 novembre 2026) : composer une fiche d'exercices à taille réelle, dans Glacis.
- la fonction est dans le dock, au-dessus de Préparer (épinglée au départ ; ajoutée une fois aux épinglés déjà choisis ;
  retirée ensuite, elle le reste) ; absente de l'édition Remplaçant ; nom « Atelier » dans la barre de menus ;
- fiche de départ (copie de la banque), grille activée, calage au demi-carreau, grille coupée ;
- icône aimantée à une consigne : elle la suit, se détache glissée loin, s'aimante à une autre ;
- lignage : toucher une ligne du lignage sélectionné pour y écrire, Entrée passe à la suivante ; style d'une seule ligne ;
- glisser depuis la palette ; image choisie dans un fichier, collée, déposée ; proportions gardées ;
- plusieurs pages (ajouter, dupliquer, déplacer, vignettes) ; A5 ↔ A4 ;
- impression : en A5, « en double », « à la suite », « 1 par feuille » ; pages imprimées sans grille ni cadre de sélection ;
- banque (21 novembre 2026) : chaque thème rangé (niveau GS à CM2, domaine de l'emploi du temps, partie) et présent en A5 et
  en A4 ; aucune fiche ne sort de sa zone utile ni n'a d'objets qui se chevauchent (dessinées à leur vraie taille) ; cases
  vides sur leur droite ou dans leur tableau, balances justes ; trois thèmes au moins par niveau en français et en maths ;
  fenêtre Fiches : filtres niveau, domaine, format, groupes par partie, recherche ; en ouvrir une, c'est une copie qui
  garde son rangement et sa note ;
- interligne d'un texte réglable (simple, 1,5, double, très large) ;
- ruban (21 novembre 2026) : le texte écrit est gardé à chaque frappe (un réglage changé pendant l'écriture ne remet plus
  l'ancien texte), quelques lettres d'un mot en gras, en couleur, en italique (Ctrl + I), tout le texte centré, en gras, en
  cursive ; tableau : la colonne de la case touchée colorée et alignée, ligne insérée ; opération : une case colorée ; un
  nombre tapé dans le volet de droite est gardé quand on touche le ruban ;
- objets du lot C (21 novembre 2026) : opération posée (+ − × ÷, virgules alignées, produits partiels, potence,
  résultat sur demande, taille des cases), tableau (écrire dans une case sur la page, Entrée passe à la suivante ;
  contenu d'un coup), zone de réponse (lignes ou cases), schéma en barres (longueurs proportionnelles, comparaison) ;
- objets du lot D (21 novembre 2026) : matériel (base dix, cadres de dix, jetons), horloge (case de l'heure, sans aiguilles),
  monnaie (« 3 × 1 € »), fraction (bande, disque, droite), droite graduée au dixième, polygones aux sommets nommés,
  quadrillage de points avec axe de symétrie ; redimensionner la fenêtre ne note aucun avis « ResizeObserver » ;
- objets du lot E (21 novembre 2026) : dessin de l'imagier (mot dessous, version à colorier), relier (dessins et points),
  étiquettes à découper, frise (étapes, dates, case vide), graphique (barre à dessiner), cases sons ; recherche et choix
  d'un dessin dans le volet ; taille du texte d'un objet réglée au ruban ;
- Mes fiches : enregistrer (fichier « atelier/fiches.json » du dossier de la classe), modifier, question avant de quitter
  une fiche modifiée, rouvrir, dupliquer, supprimer ; la fiche en cours revient après rechargement ; rangement par niveau
  et domaine (réglages de la fiche, carte), « À classer » sans domaine, filtres ;
- boîte à outils : sa languette « Outils » accrochée au bord gauche, juste sous l'ampoule, aussi large qu'elle, avec son logo ;
- le bouton « Imprimer » des Tableaux a la taille du bouton d'enregistrement voisin."""

# couvre: atelier/banque-maths.js atelier/banque-francais.js atelier/banque-sciences.js atelier/banque-histoire.js atelier/banque-langues.js
# (fiches construites au chargement de Glacis : la carte les range dans « démarrage » ; le bloc « banque » les vérifie toutes)
import asyncio, base64, struct, zlib
from playwright.async_api import async_playwright
from commun import url, lancer, verifier


def png(w, h, rvb):
    """une petite image PNG unie, fabriquée ici"""
    ligne = b"\x00" + bytes(rvb) * w
    brut = zlib.compress(ligne * h)
    bloc = lambda type_bloc, donnees: (
        struct.pack(">I", len(donnees))
        + type_bloc
        + donnees
        + struct.pack(">I", zlib.crc32(type_bloc + donnees) & 0xFFFFFFFF)
    )
    return (
        b"\x89PNG\r\n\x1a\n"
        + bloc(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + bloc(b"IDAT", brut)
        + bloc(b"IEND", b"")
    )


async def controler_atelier_dans_le_dock(page):
    """L'Atelier est dans le dock, au-dessus de Préparer, et s'ouvre sur sa fiche de départ."""
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    evaluer = page.evaluate
    await evaluer("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await page.wait_for_timeout(500)
    # ---------- dock ----------
    noms = await evaluer(
        "[...document.querySelectorAll('#side .boutonLateral')].filter(b => b.getClientRects().length).map(b => b.dataset.nom || b.title || b.dataset.act)"
    )
    verifier(
        noms[noms.index("Élèves") : noms.index("Résultats") + 1] == ["Élèves", "Atelier", "Préparer", "Résultats"],
        f"l'Atelier est dans le dock, au-dessus de Préparer : {noms}",
    )
    verifier(
        await evaluer("!!document.querySelector('#side [data-act=\"atelier\"] .outIllu svg')"),
        "l'Atelier a son icône illustrée",
    )
    await evaluer(
        "(() => { const p = Store.get('prefs'); p.dock = {epingles:['f:tirage', 'f:preparer']}; Store.set('prefs', p); Lanceur.rendre(); })(), 0"
    )
    verifier(
        await evaluer("Lanceur.epingles()") == ["f:tirage", "f:atelier", "f:preparer"],
        f"épinglés déjà choisis : l'Atelier s'y ajoute une fois, avant Préparer : {await evaluer('Lanceur.epingles()')}",
    )
    await evaluer("Lanceur.basculerEpingle('f:atelier'), 0")
    verifier(
        await evaluer("[Lanceur.epingles(), Store.get('prefs').dock.atelier]") == [["f:tirage", "f:preparer"], 1],
        "retiré du dock, il le reste",
    )
    await evaluer("Lanceur.basculerEpingle('f:atelier'), 0")
    # ---------- ouverture ----------
    await page.click('#side [data-act="atelier"]')
    await page.wait_for_timeout(1300)
    resultat = await evaluer(
        "[vue, document.querySelector('#bmEcran').textContent, Atelier.etat().doc.nom, Atelier.etat().doc.id, Atelier.etat().doc.grille, document.querySelectorAll('#atelierPageEnCours .atelierElement').length > 10, document.querySelector('#atelierEtatTexte').textContent, document.querySelector('#side [data-act=\"atelier\"]').classList.contains('on')]"
    )
    verifier(
        resultat == ["atelier", "Atelier", "Les nombres jusqu'à 20", None, True, True, "pas encore enregistrée", True],
        f"écran de l'Atelier, fiche de départ : {resultat}",
    )
    executer = lambda script: evaluer(
        "(() => { const d = Atelier.etat().doc, P = d.pages[Atelier.etat().pageCourante], s = Atelier.socle(); "
        + script
        + " })()"
    )
    return evaluer, executer


async def controler_icone_aimantee(page, executer):
    """Une icône aimantée à une consigne la suit, se détache glissée loin et s'aimante à une autre."""
    # ---------- icône aimantée ----------
    resultat = await executer(
        "const c = P.elements.find(e => e.type === 'consigne'), i = P.elements.find(e => e.attache === c.id); return [c.id, i.id, i.x, c.x]"
    )
    cid, iid = resultat[0], resultat[1]
    verifier(abs(resultat[3] - resultat[2] - 8) < 0.01, f"icône calée à gauche de sa consigne : {resultat}")
    y_depart = await executer(f"return Atelier.element('{cid}').y")
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{cid}"]').bounding_box()
    await page.mouse.move(boite["x"] + 60, boite["y"] + 5)
    await page.mouse.down()
    await page.mouse.move(boite["x"] + 60, boite["y"] + 30, steps=4)
    await page.mouse.up()
    await page.wait_for_timeout(150)
    resultat_apres_glisse = await executer(
        f"const c = Atelier.element('{cid}'), i = Atelier.element('{iid}'); return [c.y > {y_depart}, Math.abs(i.y - c.y) < 1, (c.x - s.x) % 4, (c.y - s.y) % 4]"
    )
    verifier(
        resultat_apres_glisse == [True, True, 0, 0],
        f"la consigne glissée emmène son icône, calée sur la grille : {resultat_apres_glisse}",
    )
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{iid}"]').bounding_box()
    await page.mouse.move(boite["x"] + 4, boite["y"] + 4)
    await page.mouse.down()
    await page.mouse.move(boite["x"] + 150, boite["y"] + 110, steps=5)
    await page.mouse.up()
    await page.wait_for_timeout(150)
    verifier(await executer(f"return !Atelier.element('{iid}').attache"), "icône glissée loin : détachée")
    id_autre_consigne = await executer(
        "return P.elements.filter(e => e.type === 'consigne').find(c => !P.elements.some(i => i.attache === c.id) && c.id !== '"
        + cid
        + "')?.id || P.elements.filter(e => e.type === 'consigne')[1].id"
    )
    boite_autre_consigne = await page.locator(
        f'#atelierPageEnCours .atelierElement[data-id="{id_autre_consigne}"]'
    ).bounding_box()
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{iid}"]').bounding_box()
    await page.mouse.move(boite["x"] + 4, boite["y"] + 4)
    await page.mouse.down()
    await page.mouse.move(boite_autre_consigne["x"] - 22, boite_autre_consigne["y"] + 14, steps=5)
    await page.wait_for_timeout(100)
    verifier(
        await page.locator("#atelierPageEnCours .atelierElement.aimant").count() == 1,
        "consigne visée mise en évidence pendant le glisser",
    )
    await page.mouse.up()
    await page.wait_for_timeout(150)
    verifier(
        await executer(f"return Atelier.element('{iid}').attache") == id_autre_consigne,
        "icône aimantée à l'autre consigne",
    )


async def controler_ecriture_du_texte(page, evaluer, executer):
    """Texte : deux appuis pour écrire, les touches restent dans le texte et ne lancent aucun raccourci."""
    # ---------- texte : deux appuis pour écrire, les touches restent dans le texte ----------
    tid = await executer("return P.elements.find(e => e.type === 'texte' && e.gras).id")
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{tid}"]').bounding_box()
    await page.mouse.click(boite["x"] + 30, boite["y"] + 6)
    await page.wait_for_timeout(150)
    await page.mouse.click(boite["x"] + 30, boite["y"] + 6)
    await page.wait_for_timeout(200)
    await page.keyboard.type("Nombres et rb")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(200)
    resultat = await evaluer(f"[vue, Atelier.element('{tid}').texte]")
    verifier(
        resultat == ["atelier", "Nombres et rb"],
        f"texte réécrit sur la page, sans déclencher de raccourci (R, B) : {resultat}",
    )
    # ---------- lignage : une écriture par ligne ----------
    sid = await executer("return P.elements.find(e => e.type === 'seyes').id")
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{sid}"]').bounding_box()
    h = boite["height"] / 4
    await page.mouse.click(boite["x"] + 150, boite["y"] + h * 1.5)
    await page.wait_for_timeout(150)
    await page.mouse.click(boite["x"] + 150, boite["y"] + h * 1.5)
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#atelierPageEnCours .atelierSaisieLibre").count() == 1,
        "champ d'écriture sur la ligne touchée",
    )
    await page.keyboard.type("dix")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(200)
    await page.keyboard.type(" onze")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(200)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(100)
    resultat = await executer(f"return Atelier.element('{sid}').lignes.map(l => l.texte)")
    verifier(
        resultat[1] == "dix" and resultat[2].endswith(" onze"),
        f"lignes écrites, Entrée passe à la ligne suivante : {resultat}",
    )
    verifier(await evaluer("vue") == "atelier", "taper sur une ligne ne déclenche aucun raccourci de Glacis")
    await executer(f"Atelier.choisir('{sid}')")
    await page.wait_for_timeout(150)
    verifier(
        await page.locator("#atelierProprietes [data-ligne-numero]").count() == 4,
        "une ligne de réglage par ligne d'écriture",
    )
    await page.select_option('#atelierProprietes [data-liste-atelier="1"]', "plein")
    await page.wait_for_timeout(150)
    return tid, sid


async def controler_palette_et_grille(page, evaluer, executer, sid):
    """La palette et la grille : une figure glissée est posée sur la grille."""
    verifier(await executer(f"return Atelier.element('{sid}').lignes[1].style") == "plein", "style d'une seule ligne")
    # ---------- palette, grille ----------
    boite_figure = await page.locator('#atelierBoiteZone [data-type-element="figure"]').bounding_box()
    boite_page = await page.locator("#atelierPageEnCours").bounding_box()
    nombre_avant = await executer("return P.elements.length")
    await page.mouse.move(boite_figure["x"] + 20, boite_figure["y"] + 20)
    await page.mouse.down()
    await page.mouse.move(
        boite_page["x"] + boite_page["width"] * 0.6, boite_page["y"] + boite_page["height"] * 0.5, steps=6
    )
    await page.mouse.up()
    await page.wait_for_timeout(200)
    resultat = await executer(
        "const e = Atelier.element(Atelier.etat().elementChoisi); return [P.elements.length, e.type, (e.x - s.x) % 4, (e.y - s.y) % 4]"
    )
    verifier(
        resultat == [nombre_avant + 1, "figure", 0, 0],
        f"figure glissée depuis la palette, posée sur la grille : {resultat}",
    )
    await page.click("#atelierGrilleBouton")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer(
            "!Atelier.etat().doc.grille && !document.querySelector('#atelierPageEnCours').classList.contains('grille')"
        ),
        "grille coupée",
    )
    await page.click("#atelierGrilleBouton")


async def controler_images(page, evaluer, executer):
    """Les images : choisies dans un fichier, collées ou déposées, avec leurs proportions gardées."""
    # ---------- images : fichier, coller, déposer ----------
    nombre_avant = await executer("return P.elements.length")
    async with page.expect_file_chooser() as choix_fichier:
        await page.click('#atelierBoiteZone [data-type-element="image"]')
    await (await choix_fichier.value).set_files(
        {"name": "photo.png", "mimeType": "image/png", "buffer": png(300, 200, (217, 96, 31))}
    )
    await page.wait_for_timeout(600)
    resultat = await executer(
        "const e = Atelier.element(Atelier.etat().elementChoisi); return [P.elements.length, e.type, e.src.slice(0, 22), Math.round(e.w / e.h * 100) / 100, e.w <= s.W / 2]"
    )
    verifier(
        resultat == [nombre_avant + 1, "image", "data:image/png;base64,", 1.5, True],
        f"image choisie dans un fichier : {resultat}",
    )
    boite = await page.locator("#atelierPageEnCours .atelierPoignee").bounding_box()
    await page.mouse.move(boite["x"] + 3, boite["y"] + 3)
    await page.mouse.down()
    await page.mouse.move(boite["x"] - 40, boite["y"] + 25, steps=4)
    await page.mouse.up()
    await page.wait_for_timeout(200)
    verifier(
        await executer(
            "const e = Atelier.element(Atelier.etat().elementChoisi); return Math.round(e.w / e.h * 100) / 100"
        )
        == 1.5,
        "proportions gardées en changeant la taille",
    )
    b64 = base64.b64encode(png(120, 120, (42, 143, 81))).decode()
    await evaluer(
        """b64 => { const o = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new File([o], 'x.png', {type:'image/png'}), dt = new DataTransfer(); dt.items.add(f);
      document.dispatchEvent(new ClipboardEvent('paste', {clipboardData:dt, bubbles:true, cancelable:true})); }""",
        b64,
    )
    await page.wait_for_timeout(600)
    resultat = await executer("const e = Atelier.element(Atelier.etat().elementChoisi); return [e.type, e.ratio]")
    verifier(resultat == ["image", 1], f"image collée : {resultat}")
    await evaluer(
        """b64 => { const o = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new File([o], 'x.png', {type:'image/png'}), dt = new DataTransfer(); dt.items.add(f);
      const r = document.querySelector('#atelierPageEnCours').getBoundingClientRect(), sc = document.querySelector('#atelierSceneZone'), o2 = {dataTransfer:dt, bubbles:true, cancelable:true, clientX:r.left + r.width * .7, clientY:r.top + r.height * .3};
      sc.dispatchEvent(new DragEvent('dragover', o2)); window.__depot = sc.classList.contains('depot'); sc.dispatchEvent(new DragEvent('drop', o2)); }""",
        b64,
    )
    await page.wait_for_timeout(600)
    resultat = await executer(
        "const e = Atelier.element(Atelier.etat().elementChoisi), f = Atelier.FORMATS[d.format]; return [window.__depot, e.type, Math.abs(e.x + e.w / 2 - f.w * .7) < 6, Math.abs(e.y + e.h / 2 - f.h * .3) < 6, P.elements.filter(x => x.type === 'image').length]"
    )
    verifier(resultat == [True, "image", True, True, 3], f"image déposée à l'endroit du dépôt : {resultat}")
    return resultat


async def controler_pages(page, evaluer, resultat, executer):
    """Les pages : ajouter, dupliquer, déplacer, vignettes ; A5 et A4 ; choix d'impression."""
    # ---------- pages ----------
    await page.click("#atelierPageAjouter")
    await page.wait_for_timeout(200)
    verifier(
        await executer("return [d.pages.length, Atelier.etat().pageCourante, P.elements.length]") == [2, 1, 0],
        "nouvelle page vide, affichée",
    )
    await page.click('#atelierBoiteZone [data-type-element="droite"]')
    await page.click("#atelierPageDupliquer")
    await page.wait_for_timeout(200)
    verifier(
        await executer("return [d.pages.length, Atelier.etat().pageCourante, P.elements.length]") == [3, 2, 1],
        "page dupliquée",
    )
    await page.click("#atelierPageAvancer")
    await page.wait_for_timeout(150)
    verifier(await evaluer("Atelier.etat().pageCourante") == 1, "page avancée")
    await page.click('#atelierVignettesZone [data-page-numero="0"]')
    await page.wait_for_timeout(150)
    verifier(await evaluer("Atelier.etat().pageCourante") == 0, "retour à la page 1 par sa vignette")
    # ---------- impression ----------
    await page.click("#atelierImprimer")
    await page.wait_for_timeout(300)
    verifier(
        await page.locator(".fenetreDialogue input[name=atMode]").count() == 3,
        "trois choix d'impression en A5 à plusieurs pages",
    )
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    await evaluer("window.__sansImpression = true, 0")
    for mode, attendu in (("double", 3), ("suite", 2), ("simple", 3)):
        nombre_pages = await evaluer(f"Atelier.imprimer('{mode}', 'tout')")
        await page.wait_for_timeout(150)
        await page.emulate_media(media="print")
        pdf = await page.pdf(prefer_css_page_size=True, print_background=True)
        pages = pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages")
        resultat = await evaluer(
            "[getComputedStyle(document.querySelector('#atelierImpression .atelierPage')).backgroundImage, document.querySelectorAll('#atelierImpression .elementChoisi, #atelierImpression .atelierPoignee').length, getComputedStyle(document.querySelector('#app')).display]"
        )
        await page.emulate_media(media="screen")
        await evaluer("document.documentElement.classList.remove('impressionAtelier'), 0")
        verifier(
            nombre_pages == attendu and pages == attendu and resultat == ["none", 0, "none"],
            f"impression « {mode} » : {nombre_pages} feuilles annoncées, {pages} dans le PDF, sans grille ni sélection, l'application masquée : {resultat}",
        )


async def controler_operation_posee(page, evaluer):
    """Objets : l'opération posée, avec ses cases et sa taille de case."""
    # ---------- objets : opération posée, tableau, zone de réponse, schéma en barres ----------
    resultat = await evaluer(
        """(() => { const P = Atelier.poseOp, rang = (g, rangee) => g.C.filter(x => x.rangee === rangee).sort((a, b) => a.colonne - b.colonne).map(x => x.chiffre).join('');
      const a = P({operation:'+', premier:'46', second:'37', ret:true, avecResultat:true}), s = P({operation:'−', premier:'45,2', second:'18,75', ret:false, avecResultat:true}), m = P({operation:'×', premier:'127', second:'34', ret:false, avecResultat:true}), d = P({operation:'÷', premier:'438', second:'6', ret:false, avecResultat:true});
      return [a.colonnes, rang(a, 3), rang(s, 2), s.V.map(v => v.rangee).join(), rang(m, 2), rang(m, 3), rang(m, 4), rang(d, 0), rang(d, 1), d.rangees]; })()"""
    )
    verifier(
        resultat == [4, "83", "2645", "0,1,2", "508", "3810", "4318", "4386", "73", 5],
        f"opérations posées : cases, virgules alignées, produits partiels décalés, potence : {resultat}",
    )
    e = await evaluer("Atelier.inserer('operation', {operation:'+', premier:'46', second:'37'}).id")
    resultat = await evaluer(
        f"(() => {{ const x = Atelier.element('{e}'); return [x.w, Math.round(x.h * 10) / 10, x.colonnes] }})()"
    )
    verifier(
        resultat == [24, 21.3, 4], f"opération posée : taille suivie des cases (6 mm, ligne des retenues) : {resultat}"
    )
    await page.select_option('#atelierProprietes [data-cle-propriete="tailleCase"]', "8")
    await page.wait_for_timeout(150)
    await page.fill('#atelierProprietes [data-cle-propriete="premier"]', "1246")
    await page.dispatch_event('#atelierProprietes [data-cle-propriete="premier"]', "change")
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const x = Atelier.element('{e}'); return [x.tailleCase, x.w, x.colonnes] }})()"
    )
    verifier(resultat == [8, 48, 6], f"cases de 8 mm, puis un nombre plus long : la case garde sa taille : {resultat}")
    e = await evaluer("Atelier.inserer('tableau', {lignes:2, colonnes:3, cases:[]}).id")
    await page.wait_for_timeout(200)
    position = await evaluer(
        f"(() => {{ const r = document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{e}\"]').getBoundingClientRect(); return [r.left + r.width / 6, r.top + r.height / 4] }})()"
    )
    await page.mouse.click(*position)
    await page.wait_for_timeout(200)
    verifier(
        await page.locator("#atelierPageEnCours .atelierSaisieCases").count() == 1,
        "tableau choisi : toucher une case ouvre la saisie",
    )
    await page.keyboard.type("suis")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(200)
    resultat = await evaluer(
        f"[Atelier.element('{e}').cases[0][0], document.querySelector('#atelierPageEnCours .atelierSaisieCases')?.dataset.colonne]"
    )
    verifier(resultat == ["suis", "1"], f"case écrite, Entrée passe à la case suivante : {resultat}")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    await evaluer(f"Atelier.choisir('{e}'), 0")
    await page.wait_for_timeout(150)
    await page.fill("#atelierProprietes [data-tab]", "je | suis | ai\ntu | es | as\nil | est | a")
    await page.dispatch_event("#atelierProprietes [data-tab]", "change")
    await page.wait_for_timeout(200)
    return e


async def controler_tableau_et_mise_en_forme(page, evaluer, e):
    """Le tableau rempli d'un coup, et la mise en forme de tous les éléments à mots."""
    resultat = await evaluer(
        f"(() => {{ const x = Atelier.element('{e}'); return [x.lignes, x.colonnes, x.cases[2][1], document.querySelectorAll('#atelierPageEnCours .atelierElement[data-id=\"{e}\"] td').length] }})()"
    )
    verifier(resultat == [3, 3, "est", 9], f"tableau rempli d'un coup : {resultat}")
    # mise en forme sur tous les éléments à mots (demande du 29 novembre 2026), pas seulement les textes
    id_relier = await evaluer(
        "Atelier.inserer('relier', {gauche:'chat ; lune', droite:'lune ; chat', dessinsAGauche:false, dessinsADroite:false}).id"
    )
    await evaluer(f"Atelier.choisir('{id_relier}'), 0")
    await page.wait_for_timeout(150)
    actifs = await evaluer(
        "['gras','italique','souligne','police','couleur'].map(k => !document.querySelector(`#atelierRubanZone [data-commande-ruban=\"${k}\"]`).disabled)"
    )
    verifier(
        actifs == [True] * 5,
        f"élément Relier choisi : gras, italique, souligné, police et couleur actifs ({actifs})",
    )
    await evaluer(
        "Atelier.formater('gras'); Atelier.formater('italique'); Atelier.formater('couleur', '#c62828'); Atelier.formater('police', 'cursive'); 0"
    )
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const t = getComputedStyle(document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{id_relier}\"] text')); return [t.fontWeight, t.fontStyle, t.fill, t.fontFamily.includes('Marelle'), document.querySelector('#atelierRubanZone [data-commande-ruban=\"gras\"]').classList.contains('on')] }})()"
    )
    verifier(
        resultat == ["700", "italic", "rgb(198, 40, 40)", True, True],
        f"Relier : gras, italique, couleur et cursive sur tous les mots, bouton gras allumé : {resultat}",
    )
    await evaluer(f"Atelier.choisir('{e}'); Atelier.formater('gras'); Atelier.formater('couleur', '#c62828'); 0")
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const td = document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{e}\"] tr:nth-child(2) td'), s = td.querySelector('.atelierTexteCase'); return [getComputedStyle(td).fontWeight, getComputedStyle(s).color, getComputedStyle(td).borderTopColor] }})()"
    )
    verifier(
        resultat[0] == "700" and resultat[1] == "rgb(198, 40, 40)" and resultat[2] != resultat[1],
        f"tableau : cases en gras et en couleur, les bords gardent la leur : {resultat}",
    )
    await evaluer(
        f"Atelier.formater('gras'); Atelier.formater('couleur', null); Atelier.choisir('{id_relier}'); Atelier.objet('suppr'); Atelier.choisir('{e}'); 0"
    )


async def controler_sortie_word(evaluer):
    """La sortie Word : textes en cadres, tableaux, images posées, format de la page."""
    # sortie Word (29 novembre 2026) : textes en cadres posés à la page, tableaux Word, le reste en images PNG (zip sans
    # compression : le XML se lit dans les octets)
    resultat = await evaluer(
        """(async () => { const b = await Atelier.wordDocx(), d = new TextDecoder().decode(await b.arrayBuffer()),
              n = Atelier.doc.pages.flatMap(p => p.elements), img = n.filter(e => !Atelier.estTexte(e) && e.type !== 'tableau').length;
              return [b.size > 1000, (d.match(/<w:framePr /g) || []).length >= n.filter(Atelier.estTexte).length, (d.match(/<w:tbl>/g) || []).length === n.filter(e => e.type === 'tableau').length, (d.match(/<wp:anchor /g) || []).length === img, d.includes('w:w="' + Math.round(Atelier.F().w * 56.6929) + '"'), d.includes('<w:t xml:space="preserve">suis</w:t>')]; })()"""
    )
    verifier(
        resultat == [True] * 6,
        f"Word : cadres de texte, tableaux, images posées, format de la page, cases écrites : {resultat}",
    )
    # un caractère que le XML refuse, collé dans un mot dessiné : la fiche part quand même
    resultat = await evaluer(
        """(async () => { const mot = Atelier.inserer('barres', {parts: '12 ; 8', total: '2\\u000b0'});
          const octets = await Atelier.wordImage(mot).then(image => image.length, erreur => String(erreur));
          Atelier.P().elements.pop(); Atelier.choisir(null); return octets; })()"""
    )
    verifier(
        isinstance(resultat, int) and resultat > 200, f"Word : un mot dessiné avec un caractère refusé : {resultat}"
    )
    resultat = await evaluer(
        "(() => { const c = Atelier.inserer('reponse', {forme:'cases', label:'', nbc:4}), l = Atelier.inserer('reponse', {n:3, esp:8}); return [c.w, c.h, l.h] })()"
    )
    verifier(resultat == [48, 10, 24], f"zone de réponse : cases, lignes : {resultat}")
    resultat = await evaluer(
        """(() => { const p = Atelier.inserer('barres', {parts:'12 ; ?', total:'20'}), w = [...document.querySelectorAll(`#atelierPageEnCours .atelierElement[data-id="${p.id}"] rect`)].map(x => +x.getAttribute('width')), c = Atelier.inserer('barres', {modele:'comparaison', haut:'15', bas:'9', ecart:'?'}); return [Math.round(w[0] / w[1] * 100) / 100, p.h, c.h] })()"""
    )
    verifier(
        resultat == [1.5, 17, 24],
        f"schéma en barres : « ? » prend ce qui reste (12 et 8 sur 20), comparaison : {resultat}",
    )
    await evaluer(
        "(() => { const p = Atelier.etat().doc.pages[Atelier.etat().pageCourante]; p.elements = p.elements.filter(x => !['operation', 'tableau', 'reponse', 'barres'].includes(x.type)); Atelier.choisir(null); })(), 0"
    )
    # ---------- objets : matériel, horloge, monnaie, fraction, droite décimale, figures nommées ----------
    await evaluer(
        "window.__av = new Set(Atelier.etat().doc.pages[Atelier.etat().pageCourante].elements.map(x => x.id)), 0"
    )
    resultat = await evaluer(
        """(() => { const I = (t, p) => Atelier.inserer(t, p), sel = (e, s) => document.querySelectorAll(`#atelierPageEnCours .atelierElement[data-id="${e.id}"] ${s}`), txt = e => [...sel(e, 'text')].map(x => x.textContent);
      const b = I('materiel', {modele:'base10', centaines:1, dizaines:3, unites:4, cote:3}), c = I('materiel', {modele:'cadres', n:13, cote:6}), j = I('materiel', {modele:'jetons', n:17, cote:5});
      const h1 = I('horloge', {heure:'7:30', w:40}), h2 = I('horloge', {heure:'7:30', w:40, numerique:'heure'}), h3 = I('horloge', {heure:'7:30', w:40, numerique:'vide', aiguilles:false});
      const m = I('monnaie', {valeurs:'2 € ; 3 × 1 € ; 50 c', w:150}), fb = I('fraction', {modele:'bande', n:5, partsColoriees:2, w:80}), fd = I('fraction', {modele:'disque', n:8, partsColoriees:3, w:30}), fr = I('fraction', {modele:'droite', n:4, unites:3, vides:'1/4 6/4', w:120});
      const d = I('droite', {de:0, jusqua:1, pas:0.1, etiq:5, vides:'0,3 0,8'}), g = I('figure', {forme:'polygone', n:6, points:'ABCDEF', w:32, h:32, cotes:false}), qd = I('quadrillage', {style:'points', axe:'vertical', pas:5, w:60, h:30});
      return [[b.w > b.h, c.w, c.h, j.n], [h1.h, h2.h, txt(h2).includes('7 h 30'), sel(h1, 'path, line').length > sel(h3, 'path, line').length],
        [sel(m, 'image').length, m.h > 0], [sel(fb, 'rect').length, fd.h, fr.h], [txt(d).filter(x => /,/.test(x)).join(' '), sel(d, 'rect').length],
        [txt(g).join(''), sel(qd, 'circle').length > 0, sel(qd, '[stroke-dasharray="2 1.2"]').length]]; })()"""
    )
    verifier(
        resultat[0][0] and resultat[0][1:] == [63, 12, 17],
        f"matériel : base dix plus large que haute, deux cadres de dix pour 13, 17 jetons : {resultat[0]}",
    )
    verifier(
        resultat[1] == [40, 51, True, True],
        f"horloge : carrée, case de l'heure sous le cadran, sans aiguilles à dessiner : {resultat[1]}",
    )
    verifier(
        resultat[2] == [5, True] and resultat[3] == [5, 30, 16],
        f"monnaie (« 3 × 1 € » donne trois pièces) ; fraction en bande, disque carré, droite : {resultat[2]} {resultat[3]}",
    )
    verifier(resultat[4] == ["0,5", 2], f"droite graduée au dixième : graduation 0,5, deux cases vides : {resultat[4]}")
    verifier(
        resultat[5] == ["ABCDEF", True, 1],
        f"figure : hexagone aux sommets nommés ; quadrillage de points avec axe : {resultat[5]}",
    )
    await evaluer(
        "(() => { const p = Atelier.etat().doc.pages[Atelier.etat().pageCourante]; p.elements = p.elements.filter(x => window.__av.has(x.id)); Atelier.choisir(null); })(), 0"
    )


async def controler_objets_imagier_et_frise(page, evaluer):
    """Objets : dessin de l'imagier, relier, étiquettes, frise, graphique, cases sons."""
    # ---------- objets : dessin de l'imagier, relier, étiquettes, frise, graphique, cases sons ----------
    await evaluer(
        "window.__av = new Set(Atelier.etat().doc.pages[Atelier.etat().pageCourante].elements.map(x => x.id)), 0"
    )
    resultat = await evaluer(
        """(() => { const I = (t, p) => Atelier.inserer(t, p), sel = (e, s) => document.querySelectorAll(`#atelierPageEnCours .atelierElement[data-id="${e.id}"] ${s}`), txt = e => [...sel(e, 'text')].map(x => x.textContent);
      const d1 = I('dessin', {nom:'chat', mot:'le chat', w:30}), d2 = I('dessin', {nom:'pomme', enNoirEtBlanc:true, w:20}), fills = new Set([...sel(d2, '[fill]')].map(x => x.getAttribute('fill')));
      const rl = I('relier', {gauche:'chat ; lune ; vélo', droite:'lune ; vélo ; chat', dessinsAGauche:true, w:110}), et = I('etiquettes', {mots:'le ; chat ; dort', w:120});
      const fs = I('frise', {cases:'matin ; midi ; soir', vides:'2', bornes:'8 h ; 12 h', w:120}), fd = I('frise', {modele:'dates', de:2000, jusqua:2010, pas:1, etiq:5, evenements:'2003 : fête ; 2007 : ?', w:120});
      const gr = I('graphique', {donnees:'lundi : 3 ; mardi : 5 ; jeudi : 2', vides:'jeudi', w:90, h:50}), so = I('sons', {n:3, caseColoriee:2});
      return [[d1.h, sel(d1, 'svg svg path').length > 3, txt(d1).includes('le chat'), [...fills].every(f => ['#fff', '#2b2b2b', 'none'].includes(f)), Imagier.trouver('le Vélo'), Imagier.trouver('œuf')],
        [rl.h, sel(rl, 'svg svg').length, sel(rl, 'circle[r="1.3"]').length, sel(et, 'rect[stroke-dasharray]').length],
        [sel(fs, 'rect').length, txt(fs).join(' '), sel(fd, 'rect[stroke-dasharray]').length, txt(fd).includes('fête')],
        [sel(gr, 'rect').length, txt(gr).includes('5'), so.w, sel(so, 'rect[fill="#fff3a3"]').length]]; })()"""
    )
    verifier(
        resultat[0] == [37.16, True, True, True, "velo", "oeuf"],
        f"dessin de l'imagier : mot dessous, version à colorier sans couleurs, mots retrouvés : {resultat[0]}",
    )
    verifier(
        resultat[1] == [42, 3, 6, 3],
        f"relier : trois dessins, six points ; trois étiquettes à découper : {resultat[1]}",
    )
    verifier(
        resultat[2] == [3, "matin soir 8 h 12 h", 1, True],
        f"frise : trois étapes (une vide) et deux dates ; frise datée avec une case à compléter : {resultat[2]}",
    )
    verifier(
        resultat[3] == [2, True, 31.5, 1],
        f"graphique : deux barres (jeudi à dessiner) ; cases sons : trois cases, la 2e coloriée : {resultat[3]}",
    )
    id_dessin = await evaluer("Atelier.inserer('dessin', {nom:'chat'}).id")
    await page.wait_for_timeout(150)
    await page.fill("#atelierProprietes .atelierImagierRecherche", "lun")
    await page.wait_for_timeout(100)
    vis = await evaluer(
        "[...document.querySelectorAll('#atelierProprietes [data-img]')].filter(b => !b.hidden).map(b => b.dataset.img)"
    )
    await page.click('#atelierProprietes [data-img="lune"]')
    await page.wait_for_timeout(150)
    await evaluer(
        "Atelier.choisir(Atelier.etat().doc.pages[Atelier.etat().pageCourante].elements.find(x => x.type === 'relier').id), 0"
    )
    await page.wait_for_timeout(100)
    await page.click('#atelierRubanZone [data-commande-ruban="plus"]')
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"[Atelier.element('{id_dessin}').nom, Atelier.etat().doc.pages[Atelier.etat().pageCourante].elements.find(x => x.type === 'relier').taille]"
    )
    verifier(
        vis == ["lune", "lunettes"] and resultat == ["lune", 16],
        f"imagier : recherche « lun », choix d'un dessin ; taille du texte de relier au ruban : {vis} {resultat}",
    )
    await evaluer(
        "(() => { const p = Atelier.etat().doc.pages[Atelier.etat().pageCourante]; p.elements = p.elements.filter(x => window.__av.has(x.id)); Atelier.choisir(null); })(), 0"
    )


async def controler_absence_de_boucle_de_dessin(page, evaluer, executer, tid):
    """Pas de redessin en boucle (ResizeObserver) : rien dans le journal des erreurs."""
    # ---------- « ResizeObserver loop… » : pas de redessin en boucle, rien dans le journal des erreurs ----------
    nombre_avant = await evaluer("JournalErreurs.liste().length")
    for w in (700, 1366, 640, 1366):
        await page.set_viewport_size({"width": w, "height": 768})
        await page.wait_for_timeout(250)
    await evaluer(
        "window.dispatchEvent(new ErrorEvent('error', {message:'ResizeObserver loop completed with undelivered notifications.'})), 0"
    )
    await page.wait_for_timeout(100)
    resultat = await evaluer(f"JournalErreurs.liste().slice({nombre_avant}).map(e => e.message)")
    verifier(
        not [x for x in resultat if "ResizeObserver" in x],
        f"fenêtre redimensionnée : aucun avis « ResizeObserver » noté dans le journal : {resultat}",
    )
    # ---------- interligne d'un texte ----------
    await executer(f"Atelier.choisir('{tid}')")
    await page.wait_for_timeout(150)
    await page.select_option('#atelierRubanZone [data-commande-ruban="lh"]', "2")
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"[Atelier.element('{tid}').interligne, document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{tid}\"]').style.lineHeight]"
    )
    verifier(resultat == [2, "2"], f"interligne double : {resultat}")


async def controler_ruban_et_texte(page, evaluer):
    """Le ruban : texte gardé à chaque frappe, mise en forme d'une partie d'un mot, alignement."""
    # ---------- ruban : texte gardé à chaque frappe, mise en forme d'une partie d'un mot, alignement, cases colorées ----------
    await evaluer(
        "window.__av = new Set(Atelier.etat().doc.pages[Atelier.etat().pageCourante].elements.map(x => x.id)), 0"
    )
    x = await evaluer("Atelier.inserer('texte', {texte:'Le chat dort.'}).id")
    await page.wait_for_timeout(200)
    boite = await page.locator(f'#atelierPageEnCours .atelierElement[data-id="{x}"]').bounding_box()
    await page.mouse.click(boite["x"] + 10, boite["y"] + 6)
    await page.wait_for_timeout(150)
    await page.keyboard.type("Le chameau")
    await page.wait_for_timeout(100)
    verifier(
        await evaluer(f"Atelier.element('{x}').texte") == "Le chameau", "texte gardé dans la fiche à chaque frappe"
    )
    await page.click('#atelierRubanZone [data-commande-ruban="plus"]')
    await page.wait_for_timeout(200)
    resultat = await evaluer(
        f"[Atelier.element('{x}').texte, document.activeElement?.dataset?.id, document.activeElement?.isContentEditable]"
    )
    verifier(
        resultat == ["Le chameau", x, True],
        f"taille changée pendant l'écriture : le texte écrit reste, l'écriture continue : {resultat}",
    )
    await evaluer(
        f"TexteRiche.placer(document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{x}\"] .texteElementAtelier'), 3, 5), 0"
    )
    await page.wait_for_timeout(100)
    await page.click('#atelierRubanZone [data-commande-ruban="gras"]')
    await page.wait_for_timeout(150)
    await page.click('#atelierRubanZone [data-palette-ruban="couleur"]')
    await page.wait_for_timeout(150)
    await page.click('#atelierPalette [data-couleur="#d23b3b"]')
    await page.wait_for_timeout(150)
    await page.keyboard.press("Control+i")
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const m = Atelier.element('{x}').morceaux || [], ch = m.find(r => r.texte === 'ch'), s = [...document.querySelectorAll('#atelierPageEnCours .atelierElement[data-id=\"{x}\"] .texteElementAtelier span[data-forme-du-morceau]')].find(y => y.textContent === 'ch'), cs = s && getComputedStyle(s); return [!!ch && ch.gras === true && ch.italique === true && ch.couleur === '#d23b3b', m.map(r => r.texte).join(''), cs && [cs.fontWeight, cs.color, cs.fontStyle]] }})()"
    )
    verifier(
        resultat == [True, "Le chameau", ["700", "rgb(210, 59, 59)", "italic"]],
        f"deux lettres d'un mot en gras, rouge et italique (ruban, Ctrl + I) : {resultat}",
    )
    await evaluer(
        f"TexteRiche.placer(document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{x}\"] .texteElementAtelier'), 4, 4), 0"
    )
    await page.wait_for_timeout(150)
    gras_premier = await evaluer(
        "document.querySelector('#atelierRubanZone [data-commande-ruban=gras]').classList.contains('on')"
    )
    await evaluer(
        f"TexteRiche.placer(document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{x}\"] .texteElementAtelier'), 7, 9), 0"
    )
    await page.wait_for_timeout(150)
    gras_second = await evaluer(
        "document.querySelector('#atelierRubanZone [data-commande-ruban=gras]').classList.contains('on')"
    )
    return x, gras_premier, gras_second


async def controler_gras_et_alignement(page, evaluer, x, gras_premier, gras_second):
    """Le bouton Gras suit la sélection, le texte se centre, un tableau est inséré."""
    verifier(
        [gras_premier, gras_second] == [True, False],
        f"le bouton Gras suit la sélection dans le texte : {[gras_premier, gras_second]}",
    )
    # tout le texte : centré, en gras, en cursive
    await page.click('#atelierRubanZone [data-commande-ruban="al-centre"]')
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    await page.click('#atelierRubanZone [data-commande-ruban="gras"]')
    await page.wait_for_timeout(150)
    await page.select_option('#atelierRubanZone [data-commande-ruban="police"]', "cursive")
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const e = Atelier.element('{x}'), d = document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{x}\"]'); return [e.alignement, getComputedStyle(d).textAlign, e.gras, (e.morceaux || []).some(r => 'gras' in r), e.police, getComputedStyle(d).fontFamily.includes('Marelle'), (e.morceaux || []).find(r => r.texte === 'ch')?.couleur] }})()"
    )
    verifier(
        resultat == ["centre", "center", True, False, "cursive", True, "#d23b3b"],
        f"tout le texte : centré, en gras, en cursive ; les lettres rouges le restent : {resultat}",
    )
    # un tableau : colonne, fond et alignement réglés au ruban
    id_tableau = await evaluer(
        "Atelier.inserer('tableau', {lignes:2, colonnes:3, cases:[['a','b','c'],['d','e','f']]}).id"
    )
    await page.wait_for_timeout(200)
    position = await evaluer(
        f"(() => {{ const r = document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{id_tableau}\"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .75] }})()"
    )
    await page.mouse.click(*position)
    await page.wait_for_timeout(200)
    await page.click('#atelierRubanZone [data-commande-ruban="po-colonne"]')
    await page.wait_for_timeout(100)
    await page.click('#atelierRubanZone [data-palette-ruban="fond"]')
    await page.wait_for_timeout(150)
    await page.click('#atelierPalette [data-couleur="#dbe5fb"]')
    await page.wait_for_timeout(150)
    await page.click('#atelierRubanZone [data-commande-ruban="al-droite"]')
    await page.wait_for_timeout(150)
    await page.click('#atelierRubanZone [data-commande-ruban="po-case"]')
    await page.click('#atelierRubanZone [data-commande-ruban="l+"]')
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const e = Atelier.element('{id_tableau}'), td = [...document.querySelectorAll('#atelierPageEnCours .atelierElement[data-id=\"{id_tableau}\"] td')]; return [e.lignes, JSON.stringify(e.fonds), JSON.stringify(e.als), td.length, getComputedStyle(td[1]).backgroundColor, getComputedStyle(td[4]).textAlign] }})()"
    )
    return resultat


async def controler_cases_colorees_de_l_operation(page, evaluer, resultat):
    """Les cases colorées d'une opération posée : couleur, fond, retour à la normale."""
    verifier(
        resultat
        == [
            3,
            '{"0,1":"#dbe5fb","1,1":"#dbe5fb"}',
            '{"0,1":"droite","1,1":"droite"}',
            9,
            "rgb(219, 229, 251)",
            "right",
        ],
        f"tableau : colonne de la case touchée colorée et alignée à droite, ligne insérée dessous : {resultat}",
    )
    id_operation = await evaluer("Atelier.inserer('operation', {operation:'+', premier:'46', second:'37'}).id")
    await page.wait_for_timeout(200)
    position = await evaluer(
        f"(() => {{ const r = document.querySelector('#atelierPageEnCours .atelierElement[data-id=\"{id_operation}\"]').getBoundingClientRect(); return [r.right - 3, r.bottom - 3] }})()"
    )
    await page.mouse.click(*position)
    await page.wait_for_timeout(200)
    await page.click('#atelierRubanZone [data-commande-ruban="fond"]')
    await page.wait_for_timeout(150)
    await page.fill('#atelierProprietes [data-cle-propriete="premier"]', "52")
    await page.click('#atelierRubanZone [data-commande-ruban="po-ligne"]')
    await page.wait_for_timeout(150)
    resultat = await evaluer(
        f"(() => {{ const e = Atelier.element('{id_operation}'); return [JSON.stringify(e.fonds), document.querySelectorAll('#atelierPageEnCours .atelierElement[data-id=\"{id_operation}\"] rect[fill=\"#dbe5fb\"]').length, e.premier] }})()"
    )
    verifier(
        resultat == ['{"3,3":"#dbe5fb"}', 1, "52"],
        f"opération : case du résultat colorée de la dernière couleur choisie ; un nombre tapé dans le volet est gardé quand on touche le ruban : {resultat}",
    )
    await evaluer(
        "(() => { const p = Atelier.etat().doc.pages[Atelier.etat().pageCourante]; p.elements = p.elements.filter(x => window.__av.has(x.id)); Atelier.choisir(null); })(), 0"
    )


async def controler_banque_de_fiches(page, evaluer):
    """La banque de fiches : rangement, paires A5 et A4, mise en page, cases et balances."""
    # ---------- banque : rangement, paires A5/A4, mise en page, cases et balances ----------
    resultat = await evaluer(
        """(() => { const pb = [], N = AtelierBanque.NIVEAUX, D = AtelierBanque.domaines(), P = AtelierBanque.PARTIES, vus = {}, nb = t => String(t).split(/[^0-9]+/).filter(Boolean).map(Number);
      for (const b of Atelier.banque()){ const pages = b.fabriquer(); (vus[b.id] ||= []).push(b.fmt);
        if (!N.includes(b.niveau) || !D[b.domaine] || !P[b.domaine]?.[b.sous]) pb.push(b.id + ' : rangement inconnu');
        for (const x of Atelier.controler(pages, b.fmt)) pb.push(b.id + ' ' + b.fmt + ' : ' + x);
        for (const e of pages.flatMap(p => p.elements)){
          if (e.type === 'droite'){ const v = [], dec = s => String(s).split(/[\\s;]+/).map(x => parseFloat(x.replace(',', '.'))).filter(Number.isFinite); for (let k = 0; e.de + k * e.pas <= e.jusqua + 1e-9; k++) v.push(Math.round((e.de + k * e.pas) * 1000) / 1000); for (const x of dec(e.vides)) if (!v.some(y => Math.abs(y - x) < 1e-6)) pb.push(b.id + ' : case ' + x + ' hors de la droite'); }
          if (e.type === 'tabnombres') for (const x of nb(e.vides)) if (x < e.de || x >= e.de + 10 * e.lignes) pb.push(b.id + ' : case ' + x + ' hors du tableau');
          if (e.type === 'balance'){ const g = AtelierBanque.valeur(e.gauche), d = AtelierBanque.valeur(e.droite); if (g !== null && d !== null && g !== d) pb.push(b.id + ' : balance fausse'); } } }
      for (const [id, f] of Object.entries(vus)) if (f.join() !== 'a5,a4') pb.push(id + ' : pas de paire A5 et A4');
      return pb; })()"""
    )
    verifier(
        resultat == [],
        f"banque : rangée, en A5 et en A4, rien hors de la zone utile ni qui se chevauche, cases et balances justes : {resultat[:8]}",
    )
    resultat = await evaluer(
        "AtelierBanque.NIVEAUX.map(n => ['fr', 'ma'].map(d => Atelier.banque().filter(b => b.niveau === n && b.domaine === d && b.fmt === 'a5').length))"
    )
    verifier(
        min(min(x) for x in resultat) >= 3, f"trois thèmes au moins par niveau en français et en maths : {resultat}"
    )
    verifier(
        await evaluer(
            "[AtelierBanque.valeur('8 + 5'), AtelierBanque.valeur('3 × 4'), AtelierBanque.valeur('1 000 − 365'), AtelierBanque.valeur('2,5 × 10'), AtelierBanque.valeur('... + 5')]"
        )
        == [13, 12, 635, 25, None],
        "lecture des égalités des balances",
    )
    # ---------- mes fiches ----------
    await page.fill("#atelierNomFiche", "Nombres, groupe A")
    await page.click("#atelierEnregistrer")
    await page.wait_for_timeout(1300)
    resultat = await evaluer(
        "(async () => { const t = await Store.lire('atelier/fiches.json'); const l = JSON.parse(t).fiches; return [Atelier.fiches().length, !!Atelier.etat().doc.id, document.querySelector('#atelierEtatTexte').textContent, l.length, l[0].nom, l[0].pages.length] })()"
    )
    verifier(
        resultat == [1, True, "enregistrée", 1, "Nombres, groupe A", 3],
        f"enregistrée dans Mes fiches, dans le dossier de la classe : {resultat}",
    )
    await page.click('#atelierBoiteZone [data-type-element="balance"]')
    await page.wait_for_timeout(200)
    verifier(
        await evaluer("document.querySelector('#atelierEtatTexte').textContent") == "modifiée, à enregistrer",
        "modification signalée",
    )
    await page.click("#atelierFiches")
    await page.wait_for_timeout(400)
    verifier(
        await page.locator(".fenetreDialogue .atelierCarte").count() == 1
        and await evaluer(
            "document.querySelector('.fenetreDialogue [data-onglet-fiches=miennes]').classList.contains('on')"
        ),
        "fenêtre Fiches : onglet Mes fiches, une carte",
    )
    await page.click('.fenetreDialogue [data-onglet-fiches="banque"]')
    await page.wait_for_timeout(300)
    n = await evaluer("Atelier.banque().filter(b => b.niveau === 'CP' && b.domaine === 'ma' && b.fmt === 'a5').length")
    return n


async def controler_filtres_de_la_banque(page, evaluer, n):
    """Les filtres de la banque par niveau et par domaine, et le champ de recherche."""
    resultat = await evaluer(
        "[document.querySelectorAll('.fenetreDialogue .atelierCarte').length, [...document.querySelectorAll('.fenetreDialogue .atelierGroupe')].map(h => h.textContent).slice(0, 2), document.querySelector('.fenetreDialogue [data-niveau-banque=CP]').classList.contains('on'), document.querySelector('.fenetreDialogue [data-domaine-banque=ma]').classList.contains('on')]"
    )
    verifier(
        resultat == [n, ["Mathématiques · Nombres", "Mathématiques · Calcul"], True, True],
        f"onglet Banque : les fiches de maths du CP en A5, rangées par partie : {resultat}",
    )
    # filtres : le niveau, puis le domaine
    await page.click('.fenetreDialogue [data-niveau-banque="CE1"]')
    await page.wait_for_timeout(200)
    await page.click('.fenetreDialogue [data-domaine-banque="fr"]')
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "[...document.querySelectorAll('.fenetreDialogue .atelierCarte small:not(.atelierNote)')].map(s => s.textContent.split(' · ').slice(0, 2).join(' · '))"
    )
    verifier(len(resultat) >= 3 and set(resultat) == {"CE1 · Français"}, f"filtres niveau et domaine : {resultat}")
    resultat = await evaluer("document.querySelector('#atelierRechercheChamp').value")
    verifier(
        resultat == "",
        f"champ de recherche vide à l'ouverture (recherche retenue, jamais « undefined ») : {resultat!r}",
    )
    # la recherche porte sur toute la banque
    await page.fill("#atelierRechercheChamp", "conjug")
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "[...document.querySelectorAll('.fenetreDialogue .atelierCarte small:not(.atelierNote)')].map(s => s.textContent)"
    )
    verifier(
        len(resultat) >= 3
        and all("Conjugaison" in x for x in resultat)
        and len({x.split(" · ")[0] for x in resultat}) >= 3,
        f"recherche dans toute la banque : {resultat}",
    )
    await page.fill("#atelierRechercheChamp", "")
    await page.click('.fenetreDialogue [data-niveau-banque="CP"]')
    await page.wait_for_timeout(200)
    await page.click('.fenetreDialogue [data-domaine-banque="ma"]')
    await page.wait_for_timeout(300)
    # ouvrir une fiche de la banque : la copie est enregistrée d'abord
    await page.click(".fenetreDialogue .atelierCarte [data-ouvrir-copie]")
    await page.wait_for_timeout(400)
    verifier(
        await page.locator(".fenetreDialogue [data-enr]").count() == 1,
        "changements non enregistrés : la question est posée",
    )
    await page.click(".fenetreDialogue [data-enr]")
    await page.wait_for_timeout(700)
    resultat = await evaluer(
        "[Atelier.etat().doc.id, Atelier.etat().doc.nom, Atelier.fiches().length, Atelier.fiches()[0].pages[0].elements.filter(e => e.type === 'balance').length]"
    )
    verifier(
        resultat == [None, "Les nombres jusqu'à 20", 1, 3],
        f"enregistrée d'abord, puis copie de la banque ouverte : {resultat}",
    )


async def controler_fiche_personnelle(page, evaluer):
    """Une fiche personnelle enregistrée puis rouverte, toujours modifiable."""
    resultat = await evaluer(
        "(() => { const d = Atelier.etat().doc; return [d.niveau, d.domaine, d.sous, d.note.startsWith('Corrigé'), Atelier.fiches()[0].domaine] })()"
    )
    verifier(
        resultat == ["CP", "ma", "nombres", True, "ma"],
        f"la copie garde son rangement et sa note ; la fiche enregistrée aussi : {resultat}",
    )
    # le rangement se change dans les réglages de la fiche
    await evaluer("Atelier.choisir(null), 0")
    await page.wait_for_timeout(150)
    await page.select_option('#atelierProprietes [data-reglage-document="domaine"]', "fr")
    await page.wait_for_timeout(200)
    resultat = await evaluer(
        "(() => { const d = Atelier.etat().doc; return [d.domaine, d.sous ?? null, !!document.querySelector('#atelierProprietes [data-reglage-document=sous]'), document.querySelector('#atelierEtatTexte').textContent] })()"
    )
    verifier(
        resultat == ["fr", None, True, "pas encore enregistrée"],
        f"rangement changé dans les réglages de la fiche (la partie de maths ne suit pas) : {resultat}",
    )
    await page.select_option('#atelierProprietes [data-reglage-document="domaine"]', "ma")
    await page.select_option('#atelierProprietes [data-reglage-document="sous"]', "nombres")
    await page.wait_for_timeout(200)
    await page.wait_for_timeout(900)
    # après rechargement, Mes fiches sont relues dans le dossier
    await page.reload()
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await evaluer("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await page.wait_for_timeout(500)
    await page.click('#side [data-act="atelier"]')
    await page.wait_for_timeout(1300)
    resultat = await evaluer(
        "[Atelier.fiches().length, Atelier.fiches()[0].nom, Atelier.fiches()[0].pages[0].elements.filter(e => e.type === 'image').length, Atelier.etat().doc.id, Atelier.etat().doc.nom]"
    )
    verifier(
        resultat == [1, "Nombres, groupe A", 3, None, "Les nombres jusqu'à 20"],
        f"après rechargement : Mes fiches relues dans le dossier (images comprises), fiche en cours retrouvée : {resultat}",
    )
    await page.click("#atelierFiches")
    await page.wait_for_timeout(300)
    await page.click(".fenetreDialogue [data-ouvrir-fiche]")
    await page.wait_for_timeout(500)
    resultat = await evaluer(
        "[Atelier.etat().doc.nom, !!Atelier.etat().doc.id, document.querySelector('#atelierEtatTexte').textContent, Atelier.etat().doc.pages.length]"
    )
    verifier(
        resultat == ["Nombres, groupe A", True, "enregistrée", 3],
        f"fiche personnelle rouverte, modifiable : {resultat}",
    )
    await page.click("#atelierFiches")


async def controler_gestion_des_fiches(page, evaluer):
    """Dupliquer, filtrer « À classer », supprimer en deux temps, passer de A5 à A4."""
    await page.wait_for_timeout(300)
    await page.click(".fenetreDialogue [data-dupliquer-fiche]")
    await page.wait_for_timeout(400)
    verifier(
        await evaluer("Atelier.fiches().map(f => f.nom)") == ["Nombres, groupe A", "Nombres, groupe A (copie)"],
        "dupliquer",
    )
    await page.select_option('.fenetreDialogue [data-rangement-domaine="1"]', "")
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "[Atelier.fiches()[1].domaine ?? null, [...document.querySelectorAll('.fenetreDialogue .atelierGroupe')].map(h => h.textContent), !!document.querySelector('.fenetreDialogue [data-domaine-mes-fiches=\"-\"]')]"
    )
    verifier(
        resultat == [None, ["À classer", "Mathématiques · Nombres"], True],
        f"Mes fiches : sans domaine, la copie passe dans « À classer » ; filtre proposé : {resultat}",
    )
    await page.click('.fenetreDialogue [data-domaine-mes-fiches="-"]')
    await page.wait_for_timeout(300)
    verifier(await page.locator(".fenetreDialogue .atelierCarte").count() == 1, "filtre « À classer »")
    await page.click('.fenetreDialogue [data-domaine-mes-fiches=""]')
    await page.wait_for_timeout(300)
    await page.locator(".fenetreDialogue [data-supprimer-fiche]").nth(1).click()
    await page.wait_for_timeout(800)  # le temps que « Supprimer » laisse pour lire sa question
    await page.locator(".fenetreDialogue [data-supprimer-fiche]").nth(1).click()
    await page.wait_for_timeout(400)
    verifier(await evaluer("Atelier.fiches().length") == 1, "supprimer, en deux temps")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    # A5 → A4
    await page.click('#atelierFormats [data-format-page="a4"]')
    await page.wait_for_timeout(300)
    resultat = await evaluer(
        "(() => { const d = Atelier.etat().doc, s = Atelier.socle(); return [d.format, d.pages[0].elements.every(e => e.x >= s.x - 8.5 && e.x < s.x + s.W)] })()"
    )
    verifier(resultat == ["a4", True], f"passage en A4 : les éléments suivent le nouveau socle : {resultat}")
    await page.click("#atelierImprimer")
    await page.wait_for_timeout(300)
    verifier(await page.locator(".fenetreDialogue input[name=atMode]").count() == 1, "A4 : un seul choix d'impression")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(150)
    await page.screenshot(path="atelier.png")


async def controler_boite_a_outils_et_imprimer(navigateur, ctx, page, errs, evaluer):
    """La boîte à outils a sa propre languette ; le bouton Imprimer des Tableaux a la taille du bouton d'enregistrement."""
    # ---------- boîte à outils : sa propre languette ; bouton Imprimer des Tableaux ----------
    resultat = await evaluer(
        "(() => { const b = document.querySelector('#boiteOutilsPoignee'), a = document.querySelector('#assistantPoignee'), rb = b.getBoundingClientRect(), ra = a.getBoundingClientRect(); return [!!b.querySelector('svg.boiteOutilsLogo'), b.querySelector('span').textContent, rb.left <= 0, Math.round(rb.right - ra.right), rb.top >= ra.bottom - 1 && rb.top <= ra.bottom + 16, rb.height > ra.height] })()"
    )
    verifier(
        resultat == [True, "Outils", True, 0, True, True],
        f"boîte à outils : languette accrochée au bord gauche, juste sous l'ampoule, aussi large qu'elle, son logo et « Outils » : {resultat}",
    )
    await page.click("#boiteOutilsPoignee")
    await page.wait_for_timeout(600)
    verifier(
        await evaluer(
            "!!document.querySelector('#panneau-outils') && document.querySelector('#boiteOutilsPoignee').classList.contains('on')"
        ),
        "la languette ouvre la boîte à outils",
    )
    await evaluer("Panneaux.fermer('outils'), 0")
    await evaluer("afficherVue('tab'), 0")
    await page.wait_for_timeout(700)
    resultat = await evaluer(
        "(() => { const s = document.querySelector('#sauverLaPageDuTableau').getBoundingClientRect(), i = document.querySelector('#imprimerLeTableau').getBoundingClientRect(), ts = document.querySelector('#sauverLaPageDuTableau svg').getBoundingClientRect(), ti = document.querySelector('#imprimerLeTableau svg').getBoundingClientRect(); return [Math.round(i.width - s.width), Math.round(i.height - s.height), Math.round(ti.width - ts.width)] })()"
    )
    verifier(
        resultat == [0, 0, 0], f"Tableaux : le bouton Imprimer a la taille du bouton d'enregistrement : {resultat}"
    )
    verifier(not errs, f"erreurs JavaScript : {errs}")
    await ctx.close()
    # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : partie retirée, code gardé dans l'historique Git
    print("erreurs: aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et joue le scénario de l'Atelier (fiches d'exercices à taille réelle)."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        ctx = await navigateur.new_context(viewport={"width": 1366, "height": 768}, has_touch=True)
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on(
            "console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None
        )
        await page.goto(url() + "?t=2026-11-17T09:40")
        evaluer, executer = await controler_atelier_dans_le_dock(page)
        await controler_icone_aimantee(page, executer)
        tid, sid = await controler_ecriture_du_texte(page, evaluer, executer)
        await controler_palette_et_grille(page, evaluer, executer, sid)
        resultat = await controler_images(page, evaluer, executer)
        await controler_pages(page, evaluer, resultat, executer)
        e = await controler_operation_posee(page, evaluer)
        await controler_tableau_et_mise_en_forme(page, evaluer, e)
        await controler_sortie_word(evaluer)
        await controler_objets_imagier_et_frise(page, evaluer)
        await controler_absence_de_boucle_de_dessin(page, evaluer, executer, tid)
        x, gras_premier, gras_second = await controler_ruban_et_texte(page, evaluer)
        resultat = await controler_gras_et_alignement(page, evaluer, x, gras_premier, gras_second)
        await controler_cases_colorees_de_l_operation(page, evaluer, resultat)
        n = await controler_banque_de_fiches(page, evaluer)
        await controler_filtres_de_la_banque(page, evaluer, n)
        await controler_fiche_personnelle(page, evaluer)
        await controler_gestion_des_fiches(page, evaluer)
        await controler_boite_a_outils_et_imprimer(navigateur, ctx, page, errs, evaluer)


asyncio.run(main())
