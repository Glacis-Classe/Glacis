"""La journée n'avance qu'à la validation de l'enseignant (14 novembre 2026) ; démonstration de fin de journée ;
Calcul mental : 6 à 12 calculs, minuteur avec la nouvelle série, lignes de couleurs, plan à plastifier."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, decompte

ADRESSE = url()
ERREURS = []


def verifier(nom, reussi, detail=""):
    print(("ok  " if reussi else "ERR ") + nom + (f" : {detail}" if detail and not reussi else ""))
    if not reussi:
        ERREURS.append(nom)


async def ouvrir(navigateur, requete, taille=(1920, 1080), demarrer=True):
    """Ouvre la page de l'appli avec l'adresse donnée (heure de test) et clique sur « Commencer » sauf demande contraire."""
    page = await (await navigateur.new_context(viewport={"width": taille[0], "height": taille[1]})).new_page()
    page.on("pageerror", lambda e: ERREURS.append(str(e)))
    await page.goto(ADRESSE + requete)
    if demarrer:
        await page.click("#btnStart")
    await page.wait_for_timeout(1500)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    return page


ETAT = "(()=>{const e=etatJournee();return {type:e.type,i:e.i,ih:e.rangHoraire,titre:e.plan?.[e.i]?.titre,debut:e.debut&&e.debut.toTimeString().slice(0,5),etiq:$('#nowEtiq')?.textContent,hint:$('#nowHint')?.textContent,prim:$('#nowBtns .btn.actionPrincipale')?.textContent.trim(),aVal:!!$('#nowBtns .btn.actionPrincipale.validationAttendue')}})()"
STATUTS = "Object.fromEntries((Deroule.etat().journal||[]).filter(x=>x.statut).map(x=>[x.titre,x.statut]))"
POSER = "(([i,h,m])=>{const sl=creneaux(maintenant());Deroule.modifier(d=>{d.enCours={i,titre:sl[i].titre,...(sl[i].id?{id:sl[i].id}:{}),depuis:new Date(2026,10,9,h,m).toISOString()}})})"
PROP = "(async()=>{const s=Assistant.sonde();return (await Actions.proposees(s,{})).filter(o=>o.id==='valider').map(o=>({titre:o.titre,bouton:o.bouton,gestes:(o.gestes||[]).map(g=>g.nom)}))})()"


async def controler_pointeur_et_validation(page):
    """Le pointeur se pose à la première observation, puis ne bouge qu'à la validation."""
    e = await page.evaluate(ETAT)
    verifier(
        "ancrage sur l'activité de l'horaire",
        e["titre"] == "Lecture" and e["debut"] == "09:00" and e["prim"].startswith("Valider"),
        e,
    )
    cur = await page.evaluate("Deroule.etat().enCours")
    verifier(
        "pointeur enregistré dans le suivi du jour",
        bool(cur and cur.get("ancre") and cur.get("titre") == "Lecture"),
        cur,
    )
    # Valider puis Précédente : le pointeur suit les validations
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    statuts = await page.evaluate(STATUTS)
    verifier(
        "Valider : faite, puis la suivante",
        e["titre"] == "Écriture" and statuts == {"Lecture": "fait"} and "En avance" in e["hint"],
        [e, statuts],
    )
    await page.click("#nowBtns [data-tour='journee.precedente']")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    statuts = await page.evaluate(STATUTS)
    verifier(
        "Précédente : retour, coche retirée, heure de début gardée",
        e["titre"] == "Lecture" and e["debut"] == "09:00" and statuts == {},
        [e, statuts],
    )
    # cocher et décocher des cases du tableau des activités
    await page.evaluate("document.querySelector('#rows .enCours .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier("case de l'activité en cours cochée : validée", e["titre"] == "Écriture", e)
    await page.evaluate("document.querySelector('#rows [data-rang=\"2\"] .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier("décocher l'activité validée : on y revient", e["titre"] == "Lecture" and e["debut"] == "09:00", e)
    await page.evaluate("document.querySelector('#rows [data-rang=\"5\"] .caseDeLigneFaite input').click()")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier("cocher une autre activité ne déplace pas le pointeur", e["titre"] == "Lecture", e)
    await page.keyboard.press("PageDown")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    return e


async def controler_temps_depasse(navigateur, e):
    """Temps dépassé : Valider est mis en avant et l'assistant le propose ; « Tout est fait jusqu'ici »."""
    verifier("Page suivante valide", e["titre"] == "Écriture", e)

    # ----- temps dépassé : Valider mis en avant, l'assistant le propose ; « Tout est fait jusqu'ici » -----
    page = await ouvrir(navigateur, "?t=2026-11-09T09:50")
    await page.evaluate(POSER + "([2,9,0])")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    prop = await page.evaluate(PROP)
    verifier("le créneau ne change pas avec l'heure", e["titre"] == "Lecture" and e["ih"] == 3, e)
    verifier("Valider cerclé après le délai", e["aVal"] and "Écriture" in e["hint"], e)
    verifier(
        "l'assistant propose de valider",
        len(prop) == 1 and prop[0]["titre"] == "Valider « Lecture » ?" and not prop[0]["gestes"],
        prop,
    )
    n = await page.evaluate(
        "(async()=>{const s=Assistant.sonde();const o=(await Actions.proposees(s,{})).find(o=>o.id==='valider');const r=await Actions.executer(o,{});return [r&&r.texte, etatJournee().plan[etatJournee().i].titre]})()"
    )
    verifier("action de l'assistant : validée", n == ["« Lecture » validée", "Écriture"], n)
    await page.evaluate(
        "(async()=>{const x=Actions.prefs().journal.findLast(y=>y.id==='valider');await Actions.annuler(x.n)})()"
    )
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    statuts = await page.evaluate(STATUTS)
    verifier("annuler l'action : pointeur et coche défaits", e["titre"] == "Lecture" and statuts == {}, [e, statuts])
    await page.evaluate(
        "Store.set('prefs',{...Store.get('prefs'),transition:{...(Store.get('prefs').transition||{}),delai:15}})"
    )
    await page.wait_for_timeout(1200)
    e = await page.evaluate(ETAT)
    verifier("délai réglable (15 min : pas encore)", not e["aVal"] and not await page.evaluate(PROP), e)
    page = await ouvrir(navigateur, "?t=2026-11-09T11:20")
    await page.evaluate(POSER + "([2,9,0])")
    await page.wait_for_timeout(300)
    prop = await page.evaluate(PROP)
    verifier(
        "plusieurs activités de retard : geste « Tout est fait jusqu'ici »",
        prop and prop[0]["gestes"] == ["Tout est fait jusqu’ici"],
        prop,
    )
    await page.click("#nowHint .btn")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    statuts = await page.evaluate(STATUTS)
    return e, statuts


async def controler_pauses(navigateur, e, statuts):
    """Pauses : à l'heure, sans validation ; Suivante pendant la pause commence l'activité."""
    verifier(
        "rattraper l'horaire",
        e["titre"] == "Compréhension"
        and e["debut"] == "11:15"
        and statuts == {"Lecture": "fait", "Écriture": "fait", "Maths": "fait", "Dictée": "fait"},
        [e, statuts],
    )

    # ----- pauses : à l'heure, sans validation ; Suivante pendant la pause commence l'activité -----
    page = await ouvrir(navigateur, "?t=2026-11-09T10:12")
    await page.evaluate(POSER + "([3,9,40])")
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier(
        "après validation : la récréation",
        e["titre"] == "Récréation" and e["debut"] == "10:10" and e["prim"].startswith("Suivante"),
        e,
    )
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier("Suivante pendant la récréation : Maths commence", e["titre"] == "Maths" and e["debut"] == "10:12", e)
    page = await ouvrir(navigateur, "?t=2026-11-09T10:35")
    await page.evaluate(POSER + "([4,10,8])")
    await page.wait_for_timeout(300)
    e = await page.evaluate(ETAT)
    verifier(
        "récréation finie : l'activité suivante, depuis la fin de la pause",
        e["titre"] == "Maths" and e["debut"] == "10:30",
        e,
    )


async def controler_avant_et_apres_la_classe(navigateur, statuts):
    """Avant la classe et en fin de journée."""
    # ----- avant la classe, fin de journée -----
    page = await ouvrir(navigateur, "?t=2026-11-09T08:10")
    e = await page.evaluate(ETAT)
    verifier(
        "avant la classe : rien d'enregistré, « Commencer »",
        e["etiq"] == "Pour commencer"
        and e["prim"] == "Commencer"
        and not await page.evaluate("Deroule.etat().enCours"),
        e,
    )
    page = await ouvrir(navigateur, "?t=2026-11-09T16:40")
    await page.evaluate(POSER + "([14,16,5])")
    await page.wait_for_timeout(300)
    verifier("16 h 40 : encore la lecture offerte", (await page.evaluate(ETAT))["titre"] == "Lecture offerte")
    page = await ouvrir(navigateur, "?t=2026-11-09T16:46")
    await page.evaluate(POSER + "([14,16,5])")
    await page.wait_for_timeout(300)
    verifier("15 min après la fin prévue : journée finie", await page.evaluate("etatJournee().type") == "apres")
    page = await ouvrir(navigateur, "?t=2026-11-09T16:25")
    await page.evaluate(POSER + "([15,16,20])")
    await page.click("#nowBtns .btn.actionPrincipale")
    await page.wait_for_timeout(300)
    verifier("dernière activité validée : journée finie", await page.evaluate("etatJournee().type") == "apres")
    verifier(
        "autre jour (aperçu) : l'horaire",
        await page.evaluate(
            "(()=>{const e=etatJournee(new Date(2026,10,10,10,40));return e.type==='cours'&&e.plan[e.i].titre==='Maths'&&!e.pointeur})()"
        ),
    )

    # ----- démonstration : seulement des coches, pointeur sur Maths le matin -----
    for requete, attendu in [("?classe-demo=1", "matin"), ("?classe-demo=1&t=2026-11-09T16:45", "soir")]:
        page = await ouvrir(navigateur, requete, (1600, 900), demarrer=False)
        await page.wait_for_timeout(1000)
        statuts = await page.evaluate("[...new Set((Deroule.etat().journal||[]).map(x=>x.statut))]")
        e = await page.evaluate(ETAT)
        verifier(f"démonstration ({attendu}) : ni ½ ni ✕", statuts == ["fait"], statuts)
        verifier(
            f"démonstration ({attendu}) : moment",
            (
                (e["type"] == "cours" and e["titre"] == "Maths" and e["debut"] == "10:30")
                if attendu == "matin"
                else e["type"] == "apres"
            ),
            e,
        )
        if attendu == "soir":
            verifier(
                "démonstration (soir) : bilan à faire",
                await page.evaluate("document.querySelectorAll('#rows .caseDeLigneFaite:not(.fait)').length") == 3,
            )


async def controler_calcul_mental(navigateur):
    """Le rituel de calcul mental."""
    # ----- Calcul mental -----
    page = await ouvrir(navigateur, "?t=2026-11-09T09:10", (1366, 768))
    await page.evaluate("ritRegler(x=>{x.onglet='calcul'}); afficherVue('rit')")
    await page.wait_for_timeout(800)
    verifier(
        "Calcul mental : 6 calculs par défaut", await page.locator("#zoneDuRituel .rituelCartesCarte").count() == 6
    )
    await page.select_option("#rituelNombreCartesChoix", "11")
    await page.wait_for_timeout(600)
    grille = await page.evaluate(
        "[document.querySelectorAll('#zoneDuRituel .rituelCartesCarte').length, $('#zoneDuRituel .rituelCartesGrille').style.gridTemplateColumns, [...document.querySelectorAll('#zoneDuRituel .rituelCartesCarte')].map(c=>c.style.getPropertyValue('--lg')), [...document.querySelectorAll('#zoneDuRituel .rituelCartesNumero')].map(n=>n.textContent).join(',')]"
    )
    verifier("11 calculs, 4 colonnes", grille[0] == 11 and grille[1] == "repeat(4, 1fr)", grille)
    verifier(
        "une couleur claire par ligne",
        grille[2][0] == grille[2][3]
        and grille[2][3] != grille[2][4]
        and grille[2][4] == grille[2][7]
        and grille[2][8] not in (grille[2][0], grille[2][4]),
        grille[2],
    )
    verifier("calculs numérotés", grille[3] == ",".join(str(i) for i in range(1, 12)), grille[3])
    verifier("pas de minuteur sans réglage", await page.locator("#zoneDuRituel .rituelCartesChrono").count() == 0)
    await page.select_option("#rituelMinuteurChoix", "90")
    await page.wait_for_timeout(300)
    verifier(
        "le minuteur n'apparaît pas avant la nouvelle série",
        await page.locator("#zoneDuRituel .rituelCartesChrono").count() == 0,
    )
    avant = await page.evaluate(
        "[...document.querySelectorAll('#zoneDuRituel .rituelCartesQuestion')].map(x=>x.textContent).join('|')"
    )
    await page.click("#rcNouv")
    await page.wait_for_timeout(1300)
    chrono = await page.evaluate(
        "[!!$('#zoneDuRituel .rituelCartesChrono'), $('#rituelCartesChronoTemps')?.textContent, $('#rituelCartesChronoDemarrer')?.textContent, [...document.querySelectorAll('#zoneDuRituel .rituelCartesQuestion')].map(x=>x.textContent).join('|')]"
    )
    verifier(
        "Nouvelle série : minuteur lancé (1 min 30)",
        chrono[0] and decompte(chrono[1], 90) and "Arrêter" in chrono[2] and chrono[3] != avant,
        chrono,
    )
    verifier("réglages gardés", await page.evaluate("RitCalcul.reglages()") == {"n": 11, "minuteur": 90})
    verifier("bouton Plan", await page.locator("#rcPlan").count() == 1)
    plans = await page.evaluate(
        "(()=>{const f=RitSerie.planGrille('Calcul mental',11,false), d=RitSerie.planGrille('Calcul mental',8,true);return [f.page, (f.html.match(/class=\"planCelluleNumerotee\"/g)||[]).length, f.html.includes('--c:4'), d.page, (d.html.match(/class=\"plan\"/g)||[]).length, f.html.includes(ritCouleurLigne(8,4)), /Prénom/.test(f.html+d.html)]})()"
    )
    verifier(
        "plan à plastifier : même grille, A4 paysage ; deux plans en A5 ; sans prénom",
        plans == ["A4 landscape", 11, True, "A4 portrait", 2, True, False],
        plans,
    )
    await page.evaluate(
        "(() => { const p = Store.get('prefs'); p.accueil = {version:1, widgets:[{type:'calcul', x:1, y:1, taille:'moyen'}]}; Store.set('prefs', p); afficherVue('journee'); Widgets.dessiner(); })()"
    )
    return page, grille


async def controler_fin_de_journee(navigateur, page, grille):
    """Dernières vérifications de la journée."""
    await page.wait_for_timeout(800)
    w = await page.evaluate(
        "[...document.querySelectorAll('.grilleCalcul .carteQuestion')].map(q=>q.style.getPropertyValue('--lg'))"
    )
    verifier(
        "widget de l'Accueil : la même série, mêmes couleurs",
        len(w) == 11 and w[0] == grille[2][0] and w[4] == grille[2][4] and w[8] == grille[2][8],
        w,
    )
    print("erreurs:", ERREURS or "aucune")
    await navigateur.close()


async def main():
    """Lance le navigateur et joue les vérifications de la validation de la journée."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        # ----- le pointeur se pose à la première observation, puis ne bouge qu'à la validation -----
        page = await ouvrir(navigateur, "?t=2026-11-09T09:10")
        e = await controler_pointeur_et_validation(page)
        e, statuts = await controler_temps_depasse(navigateur, e)
        await controler_pauses(navigateur, e, statuts)
        await controler_avant_et_apres_la_classe(navigateur, statuts)
        page, grille = await controler_calcul_mental(navigateur)
        await controler_fin_de_journee(navigateur, page, grille)


asyncio.run(main())
