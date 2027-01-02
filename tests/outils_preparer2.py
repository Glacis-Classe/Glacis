"""Structure d'école, compteurs, cartes de géographie et choix des outils (rouage)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ADRESSE = url()


async def ouvrir_preparer(playwright):
    """Ouvre Préparer et vérifie la structure de classe proposée."""
    navigateur = await lancer(playwright)
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(ADRESSE + "?t=2026-11-05T17:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove()); window.__sansImpression = true")
    await page.click('.boutonLateral[data-act="preparer"]')
    await page.wait_for_timeout(300)

    # --- structure d'école : saisie sans perte de focus, répartition, impression
    await page.click('[data-outil-preparer="structure"]')
    await page.wait_for_timeout(400)
    for i, propositions in enumerate([24, 26, 25, 27, 22]):
        inp = page.locator('tr[data-niveau-indice="%d"] [data-eff]' % i)
        await inp.fill(str(propositions))
        await inp.press("Tab")
        await page.wait_for_timeout(120)
        if i == 0:
            focus_dans_preparer = await page.evaluate(
                "document.activeElement !== document.body && !!document.activeElement.closest('#vuePreparer')"
            )
            verifier(focus_dans_preparer, "focus perdu après Tab")
    for _ in range(2):
        await page.click("#structureAjouterClasse")
        await page.wait_for_timeout(100)
    champ = page.locator('.structureClasse[data-classe-indice="0"] [data-niveau-repartition="CP"]')
    await champ.fill("24")
    await champ.press("Tab")
    await page.wait_for_timeout(150)
    restes = await page.evaluate("[...document.querySelectorAll('.structureReste')].map(x=>x.textContent.trim())")
    verifier(restes and restes[0] in ("0", "✓", "0 ✓") or "0" in restes[0], f"reste CP inattendu : {restes}")
    verifier(await page.evaluate("Store.get('structure').scenarios.length") >= 1, "structure non enregistrée")
    await page.evaluate("Structure.imprimer()")

    # --- propositions automatiques : plusieurs structures, toutes justes, puis « Utiliser »
    await page.evaluate(
        "Structure.modifier(x => { x.niveaux = [['CP',48],['CE1',45],['CE2',52],['CM1',47],['CM2',50]].map(([n,e]) => ({n, effectif:e})); x.classes = []; x.generation = {n:10}; })"
    )
    await page.wait_for_timeout(300)
    await page.click('[data-vue="propos"]')
    await page.wait_for_timeout(400)
    champ = await page.evaluate(
        """() => { const s = Structure.courant(), R = Structure.proposer(s); const ok = R.liste.every(p => p.classes.length === 10 && s.niveaux.every(x => p.classes.reduce((a, c) => a + (c[x.n] || 0), 0) === x.effectif) && p.classes.every(c => Object.values(c).every(v => Object.keys(c).length < 2 || v >= 4)));
      return {nb:R.liste.length, ok, cartes:document.querySelectorAll('.structureProposition').length}; }"""
    )
    verifier(champ["nb"] >= 6 and champ["ok"] and champ["cartes"] == 6, f"propositions : {champ}")
    return navigateur, page, errs, propositions


async def verifier_cours_doubles_souhaites(page, propositions):
    """Vérifie que les premières propositions contiennent tous les cours doubles souhaités."""
    # cours doubles souhaités : les premières propositions les contiennent tous
    await page.click('[data-voulu="CM1-CM2"]')
    await page.wait_for_timeout(250)
    await page.click('[data-voulu="CE1-CE2"]')
    await page.wait_for_timeout(300)
    propositions = await page.evaluate(
        "(() => { const R = Structure.proposer(Structure.courant()); return R.liste.slice(0, 3).map(p => p.manque); })()"
    )
    verifier(propositions and all(x == 0 for x in propositions), f"cours doubles souhaités absents : {propositions}")
    verifier(
        await page.evaluate("document.querySelectorAll('.structureProposition .structureEtiquette.ok').length") >= 6,
        "étiquettes ✓ manquantes",
    )
    # plusieurs cours doubles identiques : 3 CE1-CE2 et 3 CM1-CM2
    proposition_cp = await page.evaluate(
        """() => { const s = {seuil:26, niveaux:[['CP',50],['CE1',38],['CE2',36],['CM1',37],['CM2',39]].map(([n,e]) => ({n, effectif:e})), classes:[], generation:{n:8, voulus:['CE1-CE2','CM1-CM2'], classesVoulues:{'CE1-CE2':3,'CM1-CM2':3}}};
      const p = Structure.proposer(s).liste[0]; return [p.manque, Structure.nommer(p.classes).join(' ')]; }"""
    )
    verifier(
        proposition_cp[0] == 0 and "CE1-CE2 C" in proposition_cp[1] and "CM1-CM2 C" in proposition_cp[1],
        f"3 CE1-CE2 et 3 CM1-CM2 : {proposition_cp}",
    )
    await page.click('[data-effectif-voulu="CM1-CM2"][data-ecart-voulu="1"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Structure.voulus(Structure.generationDe(Structure.courant()))['CM1-CM2']") == 2,
        "compteur ×2 du cours double souhaité",
    )
    await page.click('[data-generation-cle="tri"][data-generation-valeur="plus"]')
    await page.wait_for_timeout(300)
    donnees = await page.evaluate(
        "(() => { const L = Structure.proposer(Structure.courant()).liste; return [L[0].doubles, Math.min(...L.slice(0, 6).map(p => p.doubles))]; })()"
    )
    verifier(donnees[0] >= 2, f"« Privilégier les cours doubles » : {donnees}")
    await page.click('[data-seul="CM1"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("!Structure.generationDe(Structure.courant()).voulus.includes('CM1-CM2')"),
        "« jamais en double » n'a pas retiré CM1-CM2",
    )
    await page.click('[data-generation-cle="max"][data-generation-valeur="1"]')
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("Structure.proposer(Structure.courant()).liste.every(p => p.doubles + p.triples === 0)"),
        "« 1 niveau » donne des cours doubles",
    )
    await page.click('[data-use="0"]')
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("Structure.courant().classes.length") == 10
        and await page.evaluate("Structure.vue") == "classes",
        "« Utiliser » n'a pas créé le scénario",
    )
    return donnees


async def verifier_legende_compteurs(page):
    """Vérifie que les deux lignes de légende tapées arrivent sur la fiche."""
    # les deux champs sont remplis à la suite, sans attente : aucune des deux saisies ne doit se perdre
    await page.fill("#compteurPremiereLegende", "Tables de 2")
    await page.fill("#compteurSecondeLegende", "Période 3")
    await page.wait_for_timeout(600)
    legendes = await page.evaluate(
        "['Premiere', 'Seconde'].map(rang => document.querySelector('#compteurZoneDeTravail .compteurLegende' + rang)?.textContent)"
    )
    verifier(legendes == ["Tables de 2", "Période 3"], f"légende tapée absente de la fiche : {legendes}")


async def verifier_compteurs(page):
    """Vérifie les compteurs de chaque forme."""
    # --- compteurs
    await page.click('[data-outil-preparer="compteurs"]')
    await page.wait_for_timeout(500)
    await verifier_legende_compteurs(page)
    for forme in ["chemin", "escalier", "fleur", "gommettes", "crayon", "barre"]:
        await page.evaluate(
            f"GenCompteurs.regler(x => {{ x.forme = '{forme}'; x.crans = 50; x.format = 'v6'; x.nombreCompteurs = 6; }})"
        )
        await page.wait_for_timeout(200)
        n = await page.evaluate(
            "[GenCompteurs.modele().crans, CPT_FORMES[GenCompteurs.modele().forme].max, document.querySelectorAll('#compteurZoneDeTravail .compteurDessinSvg').length]"
        )
        verifier(n[0] == min(50, n[1]) and n[2] >= 1, f"compteur {forme} : {n}")
    await page.evaluate(
        "GenCompteurs.regler(x => { x.forme = 'thermometre'; x.format = 'v12'; x.nombreCompteurs = 12; x.crans = 30; })"
    )
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("document.querySelectorAll('#compteurZoneDeTravail svg').length") >= 1,
        "aucun compteur dessiné",
    )

    # --- cartes : chaque fond se dessine, sans polygone « globe entier »
    await page.click('[data-outil-preparer="cartes"]')
    await page.wait_for_timeout(800)
    for fond, cont in [
        ("france-regions", ""),
        ("france-dep", ""),
        ("europe", ""),
        ("monde", ""),
        ("continent", "afrique"),
        ("continent", "asie"),
    ]:
        await page.evaluate(f"Cartes.regler(x => {{ x.fond = '{fond}'; x.continent = '{cont}' || x.continent; }})")
        await page.wait_for_timeout(500)
        n = await page.evaluate("document.querySelectorAll('#cartesZone svg path').length")
        verifier(n > 8, f"carte {fond} {cont} : {n} tracés")
    # Europe : plus de bande parasite issue du découpage (Russie)
    bande = await page.evaluate(
        """() => { Cartes._cg = null; const v = Cartes.couchesGeo({fond:'europe'}); return v.zones.concat(v.contexte.map(f => ({geo:f}))).some(z => { const g = z.geo.geometry; if (!g || g.type !== 'MultiPolygon') return false;
      return g.coordinates.some(p => { const xs = p[0].map(c => c[0]), ys = p[0].map(c => c[1]); return Math.max(...xs) - Math.min(...xs) > 80 && Math.max(...ys) - Math.min(...ys) < 5; }); }); }"""
    )
    verifier(not bande, "bande parasite sur la carte d'Europe")
    await verifier_lieux_des_cartes(page)
    await page.evaluate("Cartes.regler(x => { x.fond = 'france-regions'; x.mode = 'muette'; x.numeros = false; })")
    await page.wait_for_timeout(400)


# Sur chaque fond, à qui appartient un lieu : None en pleine mer, « décor » dans un pays gris, sinon le nom de la zone.
LIEUX_DES_CARTES = [
    (
        "monde",
        "",
        [(-30, 30, None), (80, -10, None), (37.6, 55.7, "Europe"), (82.9, 55, "Asie"), (-53, 4, "Amérique du Sud")],
    ),
    ("monde", "", [(34.2, 45.2, "Europe"), (170, 65.5, "Asie"), (-80, 40, "Amérique du Nord"), (20, -80, "décor")]),
    ("europe", "", [(-15, 45, None), (34.2, 45.2, "Ukraine"), (37.6, 55.7, "Russie"), (33.5, 35.3, "Chypre")]),
    (
        "continent",
        "asie",
        [(65, 10, None), (150, 30, None), (170, 65.5, "Russie"), (105, 35, "Chine"), (34.2, 45.2, "décor")],
    ),
    ("continent", "oceanie", [(160, -38, None), (120, -45, None), (135, -25, "Australie"), (178, -17.8, "Fidji")]),
    (
        "continent",
        "afrique",
        [(0, -10, None), (45, 10, "Somalie"), (31.4, -26.5, "Eswatini"), (31, 7, "Soudan du Sud")],
    ),
    ("continent", "amerique-nord", [(-50, 40, None), (-100, 60, "Canada")]),
    ("continent", "amerique-sud", [(-90, -30, None), (-53, 4, "Guyane"), (-50, -10, "Brésil")]),
]


async def verifier_lieux_des_cartes(page):
    """Vérifie que chaque fond a la mer et les pays à leur place, et les noms et capitales d'aujourd'hui."""
    for fond, continent, lieux in LIEUX_DES_CARTES:
        for longitude, latitude, attendu in lieux:
            trouve = await page.evaluate(
                """([fond, continent, lieu]) => { const modele = {...Cartes.modele(), fond, continent};
                Cartes.carte(modele, 277, 190, {noms: false, numeros: false}); // place la projection
                const couches = Cartes.couchesGeo(modele), tracer = Geo.geoPath(Cartes.proj), [x, y] = Cartes.proj(lieu),
                  feuille = document.createElement('canvas').getContext('2d'),
                  couvre = forme => feuille.isPointInPath(new Path2D(tracer(forme) || ''), x, y),
                  zones = couches.zones.filter(zone => couvre(zone.geo)).map(zone => zone.n);
                return zones.join(' et ') || (couches.contexte.some(couvre) ? 'décor' : null); }""",
                [fond, continent, [longitude, latitude]],
            )
            verifier(
                trouve == attendu, f"carte {fond} {continent}, {longitude} {latitude} : {trouve}, attendu {attendu}"
            )
    capitales = await page.evaluate("['UKR', 'BDI', 'GNQ', 'SSD', 'XKX'].map(code => Cartes.D().capitales[code]?.[0])")
    verifier(
        capitales == ["Kyiv", "Gitega", "Ciudad de la Paz", "Djouba", "Pristina"],
        f"capitales : {capitales}",
    )
    noms = await page.evaluate(
        "['monde', 'europe'].flatMap(fond => Cartes.D()[fond].objects.countries.geometries.map(pays => pays.properties.n))"
    )
    verifier(
        not {"Somaliland", "Chypre du Nord", "Swaziland", "Surinam", "Arabie Saoudite", "Ahvenanmaa"} & set(noms)
        and {"Guyane", "Suriname", "Arabie saoudite", "Kirghizstan"} <= set(noms),
        "un nom périmé ou mal écrit, ou d'un État que la France ne reconnaît pas",
    )


async def verifier_rouage_de_preparer(navigateur, page, errs, donnees):
    """Vérifie le rouage de Préparer : masquer un outil."""
    # --- rouage de Préparer : masquer un outil
    await page.click("#preparerReglageOutils")
    await page.wait_for_timeout(300)
    await page.evaluate(
        "document.querySelector('.fenetreDialogue [data-outil-masque=\"conjugaison\"]').click(); document.querySelector('.fenetreDialogue [data-ok]').click()"
    )
    await page.wait_for_timeout(300)
    vis = await page.evaluate(
        "[...document.querySelectorAll('#preparerOutils .ongletSegmente')].map(b=>b.dataset.outilPreparer)"
    )
    verifier("conjugaison" not in vis and "cartes" in vis, f"outils visibles : {vis}")
    # rouage des Tableaux : icône seule, à droite de la rangée, suivi du « ? »
    await page.click('.boutonLateral[data-act="tableau"]')
    await page.wait_for_timeout(300)
    donnees = await page.evaluate(
        """() => { const g = document.querySelector('#boutonChoixDesTableaux'); if (!g) return null; const r = g.getBoundingClientRect(), autres = [...g.parentElement.children].filter(x => x !== g && x.id !== 'boutonAideDuTableau').map(x => x.getBoundingClientRect().right), h = document.querySelector('#boutonAideDuTableau'); return {texte:g.textContent.trim(), droite:r.left >= Math.max(...autres) && !!h && h.getBoundingClientRect().left >= r.right - 1}; }"""
    )
    verifier(donnees and donnees["texte"] == "" and donnees["droite"], f"rouage des Tableaux : {donnees}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie Préparer : cours doubles souhaités, compteurs et rouage pour masquer un outil."""
    async with async_playwright() as playwright:
        navigateur, page, errs, propositions = await ouvrir_preparer(playwright)
        donnees = await verifier_cours_doubles_souhaites(page, propositions)

        await verifier_compteurs(page)

        await verifier_rouage_de_preparer(navigateur, page, errs, donnees)


asyncio.run(main())
