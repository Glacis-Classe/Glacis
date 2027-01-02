"""Accueil, widgets « Culture et découverte » : Ce jour-là, Où est-ce ?, Œuvre du jour.
Données : chaque jour de l'année scolaire (1er septembre → 10 juillet) a au moins un fait, aucune date impossible, aucune
année future, aucun mot religieux d'une petite liste (faits, journées, œuvres, questions) ; œuvres complètes.
Ce jour-là au 13 novembre 2026 (date et « il y a N ans » justes), choix stable au rechargement, « Autre » gardé pour la
journée, calcul au CE1, siècle au CM2, « Mon fait » de l'enseignant (année lue, gardé dans prefs.accueil.cejour) ;
carte qui change selon le niveau (monde au CP, France au CE1, régions au CE2, Europe au CM2) et révèle le nom ; œuvre
qui suit le niveau (œuvres permises, question du cycle) ; édition remplaçant (lecture et « Autre » seulement, rien
d'écrit) ; 1366 × 768 rangé, sans débordement ; aucune erreur JS."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

RANGES = """(() => { const g = $('#grilleDesWidgetsAccueil').getBoundingClientRect(), r = [...document.querySelectorAll('#grilleDesWidgetsAccueil > .widgetDeGrille')].map(w => w.getBoundingClientRect());
  const dedans = r.every(x => x.left >= g.left - 1 && x.top >= g.top - 1 && x.right <= g.right + 1 && x.bottom <= g.bottom + 1);
  const croise = r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
  return dedans && !croise && g.bottom <= innerHeight; })()"""
# aucune carte du lot ne déborde (en-tête compris) : ce qui ne tient pas défile à l'intérieur
SANS_DEBORD = """[...document.querySelectorAll('.widgetCulture')].every(c => c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1
  && [...c.querySelectorAll('.enteteListeWidget')].every(t => t.scrollWidth <= t.clientWidth + 1))"""
DISPO = """(niv => { ritRegler(r => r.niveau = niv); const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'cejour',x:1,y:1,taille:'moyen'},
  {type:'carte',x:3,y:1,taille:'grand'}, {type:'oeuvre',x:1,y:2,taille:'moyen'}]}; Store.set('prefs', p); Widgets.dessiner(); return Widgets.disposition().map(w => w.type).join(' '); })"""

# contrôle des données (dans la page, sur les modules construits)
DONNEES = r"""(() => {
  const err = [];
  const mots = /(^|[^\p{L}])(saints?|saintes?|église|églises|cathédrale|basilique|chapelle|abbaye|temple|mosquée|synagogue|noël|pâques|pape|dieu|dieux|prière|messe|bible|coran|jésus|christ|religieux|religieuse|religion)(?![\p{L}-])/iu;
  for (const [k, l] of Object.entries(CULTURE_FAITS)){
    const [m, d] = k.split('-').map(Number), dt = new Date(2024, m - 1, d);
    if (!/^\d\d-\d\d$/.test(k) || dt.getMonth() !== m - 1 || dt.getDate() !== d) err.push('date impossible ' + k);
    if (!Array.isArray(l) || !l.length) err.push('aucun fait ' + k);
    for (const f of l){
      if (!Number.isInteger(f[0]) || f[0] < 1000 || f[0] > 2026) err.push('année ' + k + ' ' + f[0]);
      if (!CULTURE_DOMAINES[f[1]]) err.push('domaine ' + k);
      if (typeof f[2] !== 'string' || f[2].length < 15 || f[2].length > 220) err.push('texte ' + k);
      if (mots.test(f[2])) err.push('mot religieux ' + k + ' : ' + f[2]);
    }
  }
  /* chaque jour de l'année scolaire (1er septembre 2026 → 10 juillet 2027) */
  let manque = []; for (let d = new Date(2026, 8, 1); d <= new Date(2027, 6, 10); d.setDate(d.getDate() + 1)){ const k = texteDeLaDate(d).slice(5); if (!CULTURE_FAITS[k]?.length) manque.push(k); }
  if (manque.length) err.push('jours sans fait : ' + manque.join(' '));
  for (const [k, j] of Object.entries(CULTURE_JOURNEES)) if (!CULTURE_FAITS[k] || mots.test(j)) err.push('journée ' + k);
  for (const o of CULTURE_OEUVRES){
    if (!o.id || !o.titre || !o.artiste || !o.date || !CULTURE_TYPES[o.k] || !(o.n >= 0 && o.n <= 5) || o.questions?.length !== 3 || (o.k !== 'musique' && !o.lieu)) err.push('œuvre incomplète ' + o.id);
    if ([o.titre, o.artiste, o.lieu || '', ...o.questions].some(x => mots.test(x))) err.push('mot religieux œuvre ' + o.id);
  }
  if (new Set(CULTURE_OEUVRES.map(o => o.id)).size !== CULTURE_OEUVRES.length) err.push('identifiants d\'œuvres en double');
  for (const l of Object.values(CULTURE_QTYPES)) if (l.some(x => mots.test(x))) err.push('mot religieux questions');
  const n = Object.values(CULTURE_FAITS).reduce((s, l) => s + l.length, 0);
  return {err, jours:Object.keys(CULTURE_FAITS).length, faits:n, oeuvres:CULTURE_OEUVRES.length};
})()"""


async def page(navigateur, largeur, h, moment, edition=("Glacis.html", "")):
    """Ouvre l'accueil à la date voulue, à la taille d'écran donnée, et rend le contexte, l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": h})
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    onglet.on("console", lambda message: errs.append("Console : " + message.text) if message.type == "error" else None)
    await onglet.goto(url(*edition) + "?t=" + moment)
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    return contexte, onglet, errs


async def ouvrir_et_verifier_ce_jour(navigateur):
    """Ouvre l'accueil au 13 novembre et vérifie les données, les trois widgets et le fait « Ce jour-là »."""
    contexte, onglet, errs = await page(navigateur, 1920, 1080, "2026-11-13T09:00")
    donnees = await onglet.evaluate(DONNEES)
    verifier(not donnees["err"], f"données : {donnees['err'][:6]}")
    verifier(
        donnees["jours"] == 366 and donnees["faits"] >= 400 and donnees["oeuvres"] >= 60,
        f"volume des données ({donnees['jours']} jours, {donnees['faits']} faits, {donnees['oeuvres']} œuvres)",
    )
    print("données :", donnees["jours"], "jours,", donnees["faits"], "faits,", donnees["oeuvres"], "œuvres")
    verifier(await onglet.evaluate(DISPO + "('CP')") == "cejour carte oeuvre", "disposition des trois widgets")
    await onglet.wait_for_timeout(400)
    verifier(await onglet.evaluate(RANGES), "widgets rangés (1920)")
    # Ce jour-là : la date et « il y a N ans » justes
    texte_du_fait = await onglet.locator("[data-type-widget=cejour] .texteDuFait").inner_text()
    annee = int(
        await onglet.evaluate(
            "WidgetCeJour.faits(maintenant())[WgCulture.choisir('cejour', WidgetCeJour.faits(maintenant()).length)].annee"
        )
    )
    verifier(texte_du_fait.startswith(f"Le 13 novembre {annee},"), f"date du fait ({texte_du_fait[:40]!r})")
    verifier(
        await onglet.evaluate("CULTURE_FAITS['11-13'].some(f => f[0] === %d)" % annee),
        "le fait vient bien du 13 novembre",
    )
    verifier(
        f"Il y a {2026 - annee} ans"
        in await onglet.locator("[data-type-widget=cejour] .boutonAnneesEcoulees").inner_text(),
        f"il y a {2026 - annee} ans",
    )
    verifier(
        await onglet.locator("[data-type-widget=cejour] .boutonAnneesEcoulees").is_disabled(), "au CP, pas de calcul"
    )
    texte_ce_jour = await onglet.locator("[data-type-widget=cejour]").inner_text()
    verifier(
        await onglet.locator("[data-type-widget=cejour] .autreFait").count() == 1
        and ("1 / 2" in texte_ce_jour or "2 / 2" in texte_ce_jour),
        "deux faits ce jour-là, « Autre » proposé",
    )
    return onglet, contexte, errs, texte_du_fait


async def verifier_stable_au_rechargement(onglet, texte_du_fait):
    """Vérifie que le fait et l'œuvre restent les mêmes après rechargement, puis que « Autre » change le fait."""
    # stable au rechargement
    _, oeuvre0 = (
        await onglet.locator("[data-type-widget=carte] .questionDeCarte").inner_text(),
        await onglet.locator("[data-type-widget=oeuvre] .titreOeuvre").inner_text(),
    )
    await onglet.reload()
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(1000)
    verifier(
        await onglet.locator("[data-type-widget=cejour] .texteDuFait").inner_text() == texte_du_fait,
        "même fait après rechargement",
    )
    verifier(
        await onglet.locator("[data-type-widget=oeuvre] .titreOeuvre").inner_text() == oeuvre0,
        "même œuvre après rechargement",
    )
    # « Autre » : l'autre fait, gardé pour la journée
    await onglet.click("[data-type-widget=cejour] .autreFait")
    await onglet.wait_for_timeout(200)
    tx2 = await onglet.locator("[data-type-widget=cejour] .texteDuFait").inner_text()
    verifier(
        tx2 != texte_du_fait and tx2.startswith("Le 13 novembre "),
        f"« Autre » : un autre fait du 13 novembre ({tx2[:40]!r})",
    )
    verifier(
        await onglet.evaluate("JSON.stringify(Store.get('prefs').accueil.culture)")
        == '{"jour":"2026-11-13","decalages":{"cejour":1}}',
        "décalage gardé pour la journée",
    )
    await onglet.reload()
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(1000)
    verifier(
        await onglet.locator("[data-type-widget=cejour] .texteDuFait").inner_text() == tx2,
        "« Autre » gardé au rechargement",
    )
    # Œuvre : « Autre » change d'œuvre
    await onglet.click("[data-type-widget=oeuvre] .autreOeuvre")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.locator("[data-type-widget=oeuvre] .titreOeuvre").inner_text() != oeuvre0, "œuvre : « Autre »"
    )
    return tx2


async def verifier_calcul_selon_le_niveau(onglet, tx2):
    """Vérifie le calcul « il y a N ans » du CE1 et le siècle du CM2 dans le widget « Ce jour-là »."""
    # CE1 : le calcul ; CM2 : le siècle
    await onglet.evaluate("ritRegler(r => r.niveau = 'CE1'); Widgets.dessiner()")
    await onglet.wait_for_timeout(200)
    an2 = int(tx2.split(",")[0].split()[-1])
    await onglet.click("[data-type-widget=cejour] .boutonAnneesEcoulees")
    await onglet.wait_for_timeout(150)
    verifier(
        f"2026 − {an2} = {2026 - an2}"
        in await onglet.locator("[data-type-widget=cejour] .boutonAnneesEcoulees").inner_text(),
        "CE1 : la soustraction au clic",
    )
    await onglet.evaluate("ritRegler(r => r.niveau = 'CM2'); WidgetCeJour.calc = false; Widgets.dessiner()")
    await onglet.wait_for_timeout(200)
    await onglet.click("[data-type-widget=cejour] .boutonAnneesEcoulees")
    await onglet.wait_for_timeout(150)
    verifier(
        "XIXe siècle"
        in (await onglet.locator("[data-type-widget=cejour] .boutonAnneesEcoulees").inner_text()).replace("\n", "")
        or "XXe siècle"
        in (await onglet.locator("[data-type-widget=cejour] .boutonAnneesEcoulees").inner_text()).replace("\n", ""),
        "CM2 : le siècle en chiffres romains",
    )
    # « Mon fait »
    await onglet.click("[data-type-widget=cejour] .ecrireListeWidget")
    await onglet.fill("[data-type-widget=cejour] .texteEditionWidget", "1907 : Paul Cornu fait voler son hélicoptère.")
    await onglet.click("[data-type-widget=cejour] .boutonValiderTexte")
    await onglet.wait_for_timeout(200)
    verifier(
        await onglet.evaluate("Store.get('prefs').accueil.cejour['11-13']")
        == "1907 : Paul Cornu fait voler son hélicoptère.",
        "mon fait gardé pour le 13 novembre",
    )
    for k in range(3):
        if "Votre fait" in await onglet.locator("[data-type-widget=cejour]").inner_text():
            break
        await onglet.click("[data-type-widget=cejour] .autreFait")
        await onglet.wait_for_timeout(150)
    texte_fait_ajoute = await onglet.locator("[data-type-widget=cejour]").inner_text()
    verifier(
        "Votre fait" in texte_fait_ajoute
        and "Le 13 novembre 1907, Paul Cornu" in texte_fait_ajoute
        and "119" in texte_fait_ajoute,
        f"mon fait affiché avec son année ({texte_fait_ajoute[:120]!r})",
    )
    verifier(
        len(await onglet.evaluate("Store.get('prefs').accueil.widgets")) == 3,
        "ces écritures ne touchent pas à la disposition",
    )


async def verifier_carte_selon_le_niveau(onglet):
    """Vérifie que la carte affichée correspond au niveau de la classe."""
    # carte selon le niveau
    fonds = {}
    for niv, fond in (("CP", "monde"), ("CE1", "france"), ("CE2", "regions"), ("CM1", None), ("CM2", None)):
        await onglet.evaluate(f"ritRegler(r => r.niveau = '{niv}'); Widgets.dessiner()")
        await onglet.wait_for_timeout(250)
        fond_obtenu = await onglet.evaluate(
            "(() => { const L = WidgetCarte.liste(); return L[WgCulture.choisir('carte', L.length, ritNiveau())].fond; })()"
        )
        fonds[niv] = fond_obtenu
        verifier(
            await onglet.locator("[data-type-widget=carte] svg .terreDeCarte").count() == 1
            and await onglet.locator("[data-type-widget=carte] .niveauDeWidget").inner_text() == niv,
            f"carte dessinée, niveau {niv}",
        )
    verifier(
        fonds["CP"] == "monde"
        and fonds["CE1"] == "france"
        and fonds["CE2"] == "regions"
        and fonds["CM1"] in ("regions", "grandest")
        and fonds["CM2"] in ("europe", "monde"),
        f"fonds selon le niveau ({fonds})",
    )
    verifier(
        await onglet.evaluate(
            "WgCarte.cibles(0).every(c => c.fond === 'monde') && WgCarte.cibles(4).some(c => c.type === 'dep' && c.nom === 'Moselle') && WgCarte.cibles(5).some(c => c.type === 'capitale' && c.nom === 'Rome')"
        ),
        "lieux : monde au CP, Moselle au CM1, Rome au CM2",
    )
    questions = await onglet.evaluate(
        "['Meuse', 'Moselle', 'Kyiv'].map(nom => [...WgCarte.cibles(4), ...WgCarte.cibles(5)].find(c => c.nom === nom && c.type !== 'dep')?.question)"
    )
    verifier(
        questions == ["Ce fleuve", "Cette rivière", "Cette capitale"],
        f"la Meuse est un fleuve, la Moselle une rivière ({questions})",
    )
    verifier(
        await onglet.locator("[data-type-widget=carte] .reponseDeCarte").inner_text() == "?"
        and await onglet.locator("[data-type-widget=carte] .nomDeLieuCarte").count() == 0,
        "nom caché d'abord",
    )
    await onglet.click("[data-type-widget=carte] .montrerLieuCarte")
    await onglet.wait_for_timeout(200)
    nom = await onglet.evaluate(
        "(() => { const L = WidgetCarte.liste(); return L[WgCulture.choisir('carte', L.length, ritNiveau())].nom; })()"
    )
    verifier(
        nom in await onglet.locator("[data-type-widget=carte] .reponseDeCarte").inner_text()
        and await onglet.evaluate("$('[data-type-widget=carte] .nomDeLieuCarte').textContent") == nom,
        f"« Montrer » révèle le nom ({nom})",
    )
    await onglet.click("[data-type-widget=carte] .boiteDeCarte")
    await onglet.wait_for_timeout(150)
    verifier(
        await onglet.locator("[data-type-widget=carte] .nomDeLieuCarte").count() == 0,
        "un clic sur la carte cache le nom",
    )
    await onglet.click("[data-type-widget=carte] .autreLieuCarte")
    await onglet.wait_for_timeout(150)
    verifier(await onglet.evaluate("Store.get('prefs').accueil.culture.decalages.carte") == 1, "carte : « Autre »")
    return niv


async def verifier_oeuvre_selon_le_niveau(onglet, contexte, errs, niv):
    """Vérifie que l'œuvre proposée correspond au niveau de la classe, puis ferme la page."""
    # œuvre selon le niveau
    await onglet.evaluate("ritRegler(r => r.niveau = 'CP'); Widgets.dessiner()")
    await onglet.wait_for_timeout(150)
    ncp, qcp = await onglet.evaluate(
        "[WidgetOeuvre.liste().length, (() => { const o = WidgetOeuvre.oeuvre(); return o.n <= 1 && $('[data-type-widget=oeuvre] .questionsOeuvre li').textContent.replace(/\\u00a0/g, ' ') === o.questions[0]; })()]"
    )
    await onglet.evaluate("ritRegler(r => r.niveau = 'CM2'); Widgets.dessiner()")
    await onglet.wait_for_timeout(150)
    ncm, qcm = await onglet.evaluate(
        "[WidgetOeuvre.liste().length, (() => { const o = WidgetOeuvre.oeuvre(); return $('[data-type-widget=oeuvre] .questionsOeuvre li').textContent.replace(/\\u00a0/g, ' ') === o.questions[2]; })()]"
    )
    verifier(
        ncm > ncp and qcp and qcm,
        f"œuvre qui suit le niveau (CP {ncp} œuvres, CM2 {ncm}, questions du cycle {qcp} {qcm})",
    )
    verifier(await onglet.locator("[data-type-widget=oeuvre] .questionsOeuvre li").count() == 2, "deux questions")
    verifier(await onglet.locator("[data-type-widget=oeuvre] img").count() == 0, "aucune image intégrée")
    verifier(not errs, errs)
    print("culture :", errs or "aucune")
    # 1366 × 768 : rangé, sans débordement, en moyen et en grand
    await onglet.set_viewport_size({"width": 1366, "height": 768})
    for dispo in (
        "[{type:'cejour',x:1,y:1,taille:'moyen'},{type:'carte',x:3,y:1,taille:'moyen'},{type:'oeuvre',x:1,y:2,taille:'moyen'},{type:'maintenant',x:3,y:2,taille:'moyen'}]",
        "[{type:'cejour',x:1,y:1,taille:'grand'},{type:'carte',x:3,y:1,taille:'grand'},{type:'oeuvre',x:1,y:3,taille:'grand'}]",
    ):
        for niv in ("CP", "CM2"):
            await onglet.evaluate(
                f"(() => {{ ritRegler(r => r.niveau = '{niv}'); const p = Store.get('prefs'); p.accueil.widgets = {dispo}; Store.set('prefs', p); Widgets.dessiner(); }})()"
            )
            await onglet.wait_for_timeout(350)
            verifier(
                await onglet.evaluate(RANGES) and await onglet.evaluate(SANS_DEBORD),
                f"1366 : rangé et sans débordement ({niv}, {dispo[:40]})",
            )
    verifier(not errs, errs)
    await contexte.close()


async def culture(navigateur):
    """Vérifie les trois widgets de culture de l'accueil (Ce jour-là, carte, œuvre) : volume des données, date juste, choix stable au rechargement, adaptation au niveau."""
    onglet, contexte, errs, texte_du_fait = await ouvrir_et_verifier_ce_jour(navigateur)
    tx2 = await verifier_stable_au_rechargement(onglet, texte_du_fait)
    await verifier_calcul_selon_le_niveau(onglet, tx2)
    niv = await verifier_carte_selon_le_niveau(onglet)
    await verifier_oeuvre_selon_le_niveau(onglet, contexte, errs, niv)


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Lance le navigateur, joue le scénario des widgets de culture et dit qu'il ne reste aucune erreur."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        await culture(navigateur)
        print("erreurs: aucune")
        await navigateur.close()


asyncio.run(main())
