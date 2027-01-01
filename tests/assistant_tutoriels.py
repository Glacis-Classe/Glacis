"""Volet gauche, aide contextuelle, parcours réels STRICTS, annulation et retour sans altérer les contenus.

Parcours strict : pour chaque étape des tutoriels (1920 × 1080 et
1366 × 768) et des visites guidées (édition de la classe et édition remplaçant), le repère principal doit être
trouvé (aucun repli), un seul élément visible doit lui correspondre, la bulle doit tenir à l'écran et la cible
doit être un repère bien formé (#id, @nom ou #id [data-x="y"]). Aucun délai fixe : on attend chaque étape."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def page(navigateur, largeur=1366, remp=False):
    """Ouvre la page de l'appli pour une largeur d'écran (édition remplaçant au choix) ; rend le contexte, la page et les erreurs."""
    contexte = await navigateur.new_context(
        viewport={"width": largeur, "height": 768 if largeur == 1366 else 1080}, reduced_motion="reduce"
    )
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    await onglet.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    # heure fixée aussi pour l'édition remplaçant : le tutoriel de la Journée cite « Ensuite », absent après la classe
    await onglet.goto((url("Glacis - Remplaçant.html", "remplacant") if remp else url()) + "?t=2026-11-09T10:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await onglet.click("#btnStart")
    await onglet.wait_for_timeout(900)
    await onglet.evaluate(
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle,.toast').forEach(e=>e.remove());Panneaux.fermer('remp')"
    )
    return contexte, onglet, erreurs


async def volet(navigateur, largeur, remp):
    """Le volet de l'assistant n'existe pas dans cette édition : ni fenêtre ni pastille."""
    contexte, onglet, erreurs = await page(navigateur, largeur, remp)
    assert await onglet.locator("#panneau-assistant").count() == 0
    assert await onglet.locator("#chipAssistant").count() == 0
    box = await onglet.locator("#assistantPoignee").bounding_box()
    assert box["x"] <= 0 and box["x"] + box["width"] >= 30
    await onglet.locator("#assistantPoignee").click()
    assert await onglet.evaluate("document.activeElement.id") == "assistantRecherche"
    assert await onglet.locator("#assistantApprendreSection").is_visible()
    assert await onglet.locator("#assistantSuivi").is_hidden()
    await onglet.locator("#assistantRecherche").fill("géométrie")
    assert await onglet.locator("[data-as-guide=geometrie-instruments]").count() == 1
    await onglet.locator("#assistantRecherche").fill("bulle")
    assert await onglet.locator("[data-as-guide=blanc-bulles]").count() == 1
    await onglet.locator("#assistantRecherche").fill("")
    await onglet.evaluate("Tableau.ouvrir('geometrie')")
    await onglet.wait_for_function("document.querySelector('#assistantSituation').textContent.includes('Géométrie')")
    assert await onglet.locator("[data-as-guide=geometrie-tracer]").count() == 1
    assert await onglet.locator("[data-as-guide=blanc-bulles]").count() == 0
    await onglet.evaluate("Horloge.ouvrir()")
    await onglet.wait_for_function("document.querySelector('#assistantSituation').textContent.includes('Horloge')")
    await onglet.evaluate("Panneaux.fermer('horloge')")
    await onglet.wait_for_function("document.querySelector('#assistantSituation').textContent.includes('Géométrie')")
    await onglet.screenshot(path=str(SORTIES / f"assistant-volet-{largeur}-{remp}.png"))
    assert await onglet.locator("#panneau-assistant").evaluate(
        "e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight"
    )
    await onglet.locator("[data-as-guide=geometrie-instruments]").click()
    await onglet.wait_for_selector("#tourBulle h3")
    assert await onglet.locator("#panneau-assistant").count() == 0
    assert await onglet.locator("#tourTrou").is_visible()
    await onglet.screenshot(path=str(SORTIES / f"assistant-tutoriel-{largeur}-{remp}.png"))
    await onglet.keyboard.press("Tab")
    assert await onglet.evaluate("!!document.activeElement.closest('#tourBulle')")
    await onglet.keyboard.press("Escape")
    assert await onglet.locator("#panneau-assistant").count() == 1
    assert await onglet.evaluate("vue==='tab' && Tableau.prefs().type==='geometrie'")
    await onglet.keyboard.press("Escape")
    assert await onglet.evaluate("document.activeElement.id") == "assistantPoignee"
    # Une fermeture pendant l'attente de dessin ne recrée pas une bulle après coup.
    await onglet.evaluate(
        "Tour.lancer({titre:'Annulation',etapes:[{cible:'#vueDesTableaux',titre:'Repère',texte:'Test'}]});Tour.fin(false)"
    )
    await onglet.wait_for_timeout(500)
    assert await onglet.locator("#tourBulle").count() == 0
    if remp:
        assert await onglet.evaluate("!AideAssistant.disponibles().some(g=>g.classe || g.protege)")
    assert not erreurs, erreurs
    await contexte.close()


# Attendre l'affichage de l'étape suivante (compteur #tourBulle[data-etapes-vues] du moteur), sans délai fixe.
ATTENTE = """async (vu) => { const t0 = performance.now(); while (performance.now() - t0 < 5000){
  if (!Tour.actif) return 'fin'; const b = document.querySelector('#tourBulle'); if (b && +b.dataset.etapesVues > vu) return 'ok';
  await new Promise(r => setTimeout(r, 30)); } return 'delai'; }"""
ETAPE = """() => { const b = document.querySelector('#tourBulle'), r = b.getBoundingClientRect(), et = Tour.etapes[Tour.i], t = document.querySelector('#tourTrou');
  return {vu:+b.dataset.etapesVues, titre:b.querySelector('h3')?.textContent, cible:typeof et.cible === 'string' ? et.cible : '(fonction)', trace:Tour.trace,
    valide:Reperes.valide(et.cible), trou:t?.style.display !== 'none',
    dehors:r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1,
    repli:!!b.querySelector('.tourRepli,.tourIndisponible'), absents:citesAbsents(), sansPicto:sansPicto()};
  /* un libellé cité qui n'est plus écrit à l'écran (bouton devenu icône) doit être suivi de son pictogramme dans la
     bulle (Tour.textePicto, 29 novembre 2026) : sinon, le texte décrit un bouton que l'enseignant ne voit pas */
  function sansPicto(){
    const norm = x => (x || '').normalize('NFC').replace(/[\u2019\u2018]/g, "'").replace(/[^\\p{L}\\p{N}' ]+/gu, ' ').replace(/\\s+/g, ' ').trim().toLowerCase();
    const cites = [...(et.texte || '').matchAll(/«\\s*([^»]+?)\\s*»/g)].map(m => m[1]); if (!cites.length) return [];
    const avant = b.style.display; b.style.display = 'none'; const champs = [...document.querySelectorAll('input,textarea,select')].filter(x => x.getClientRects().length && !x.closest('#tourBulle')).map(x => (x.placeholder || '') + ' ' + (x.getAttribute('aria-label') || '') + ' ' + (x.title || '')).join(' ');
    /* un champ (zone de saisie, couleur, liste) se reconnaît à sa place et à son texte d'attente : pas de pictogramme à montrer */
    const vu = norm(document.body.innerText + ' ' + champs); b.style.display = avant;
    const pictos = b.querySelectorAll('.tourPicto').length, caches = cites.filter(c => norm(c) && !vu.includes(norm(c)));
    return caches.length > pictos ? caches : [];
  }
  /* chaque « libellé » cité par le texte doit être visible pendant l'étape (texte, title, aria-label, placeholder) */
  function citesAbsents(){
    const norm = x => (x || '').normalize('NFC').replace(/[\u2019\u2018]/g, "'").replace(/[^\\p{L}\\p{N}' ]+/gu, ' ').replace(/\\s+/g, ' ').trim().toLowerCase();
    const cites = [...(et.texte || '').matchAll(/«\\s*([^»]+?)\\s*»/g)].map(m => m[1]); if (!cites.length) return [];
    const avant = b.style.display; b.style.display = 'none'; const vu = document.body.innerText; b.style.display = avant;
    const attrs = [...document.querySelectorAll('[title],[aria-label],[placeholder]')].filter(x => x.getClientRects().length && !x.closest('#tourBulle')).map(x => [x.title, x.getAttribute('aria-label'), x.placeholder].join(' '));
    const ici = norm(vu + ' ' + attrs.join(' '));
    return cites.filter(c => norm(c) && !ici.includes(norm(c)));
  } }"""


async def parcourir(onglet, lancement, nom):
    """Parcours STRICT : chaque étape trouve son repère principal (rang 0), un seul élément visible,
    bulle entière à l'écran, cible bien formée (Reperes.valide). Renvoie la liste des écarts."""
    ecarts = []
    # le tutoriel est lancé dans la page ; on le parcourt étape par étape
    await onglet.evaluate(lancement)
    derniere_etape = 0
    # à chaque tour : attendre que l'étape s'affiche (ATTENTE), puis lire son état (ETAPE)
    while True:
        resultat = await onglet.evaluate(ATTENTE, derniere_etape)
        if resultat == "delai":
            ecarts.append((nom, derniere_etape, "étape jamais affichée"))
            break
        if resultat == "fin":
            break
        e = await onglet.evaluate(ETAPE)
        derniere_etape = e["vu"]
        trace = e["trace"]
        # un écart : repère introuvable, multiple ou trouvé par repli, cible mal formée, bulle hors écran, libellé cité
        # absent ou devenu icône sans pictogramme ; l'écart est noté et le parcours continue
        if (
            trace["rang"] != 0
            or trace["nombre"] != 1
            or not e["valide"]
            or not e["trou"]
            or e["dehors"]
            or e["repli"]
            or e["absents"]
            or e["sansPicto"]
        ):
            ecarts.append(
                (
                    nom,
                    e["titre"],
                    e["cible"],
                    trace,
                    "bulle hors écran" if e["dehors"] else "",
                    "" if e["valide"] else "cible mal formée",
                    ("libellés cités absents de l’écran : " + ", ".join(e["absents"])) if e["absents"] else "",
                    (
                        ("libellés devenus icônes, sans pictogramme dans la bulle : " + ", ".join(e["sansPicto"]))
                        if e["sansPicto"]
                        else ""
                    ),
                )
            )
        # passer à l'étape suivante
        await onglet.evaluate("Tour.aller(1)")
    # un tutoriel arrêté avant la fin (étape jamais affichée) reste ouvert : on le ferme
    if await onglet.evaluate("Tour.actif"):
        await onglet.evaluate("Tour.fin(false)")
    return ecarts


async def onglets_eleves(onglet, donnees):
    """Sous-onglets rétablis ; métiers sans attribution existante : rien n'est attribué par le tutoriel."""
    await onglet.evaluate("Tirage.ouvrir('groupes');Cantine.ouvrir('historique')")
    for ident, attendu in [
        ("eleves-tirage", "tirage"),
        ("eleves-groupes", "groupes"),
        ("eleves-metiers", "groupes"),
        ("cantine", "appel"),
    ]:
        await onglet.evaluate("id=>AideAssistant.lancer(id)", ident)
        await onglet.wait_for_function("Tour.actif && !!document.querySelector('#tourBulle[data-etapes-vues]')")
        assert await onglet.evaluate("Cantine.onglet" if ident == "cantine" else "ongletEleves") == attendu, ident
        await onglet.evaluate("Tour.fin()")
        assert await onglet.evaluate("ongletEleves==='groupes' && Cantine.onglet==='historique'")
    assert donnees == await onglet.evaluate(DONNEES), "données modifiées par les sous-onglets"


DONNEES = "JSON.stringify(Object.fromEntries(CLES().filter(k=>k!=='prefs').map(k=>[k,Store.get(k)])))"


async def parcourir_tutoriels_documents_et_minuteur(onglet):
    """Le catalogue des tutoriels avec un document déjà ouvert et un minuteur d'une heure, qui ne doivent pas bouger."""
    await onglet.evaluate(
        "const p=Store.get('prefs');p.classe='Classe fictive';Store.set('prefs',p);Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:[]});toutRafraichir();"
    )
    # Un document utilisateur déjà ouvert doit rester présent, sans être refermé par le tutoriel.
    await onglet.evaluate(
        "Panneaux.ouvrir('temoin',{titre:'Fenêtre conservée',icone:'fichier',largeur:20,h:12},b=>b.textContent='Support fictif'); Tableau.ouvrir('blanc'); Tableau.regler(p=>p.blanc={...(p.blanc||{}),elements:[{id:'temoin',kind:'texte',txt:'Ne pas modifier',police:'script',taille:3.2,x:.2,y:.2,w:.3}]})"
    )
    # un minuteur d'une heure, pas celui de 5 minutes proposé d'origine : sur une machine chargée, le catalogue dure plus de
    # 5 minutes, le minuteur finissait avant lui et « le minuteur de l'enseignant n'a pas bougé » échouait à tort
    # (durcissement du 21 novembre 2026)
    await onglet.evaluate("Minuteur.ouvrir(); Minuteur.regler(60 * 60000)")
    await onglet.locator("#minuteurDepart").click()
    fin_minuteur = await onglet.evaluate("Minuteur.fin")
    ids = await onglet.evaluate("AideAssistant.disponibles().map(g=>g.id)")
    # Un ancien prénom mémorisé reste intact pendant la simple consultation.
    await onglet.evaluate(
        "Store.set('tirage',{...Store.get('tirage'),passes:['Alice','Ancien prénom fictif']});CLES().forEach(k=>Store.get(k))"
    )
    assert (
        len(ids) == 81
        and "geometrie-figures" in ids
        and "accueil" in ids
        and "echecs" not in ids
        and "piano" not in ids
    )  # 81 tutoriels ; « echecs » et « piano » n'en font pas partie
    assert {
        "prep-plan",
        "prep-fiches",
        "resultats-appreciations",
        "lecture-fluence",
        "reglages-dossier",
        "rapports",
        "cantine-avance",
        "explorer",
        "assistant-actions",
        "volet-autonomie",
    } <= set(ids)
    # Chaque outil de la boîte à outils a son tutoriel (29 novembre 2026)
    assert (
        await onglet.evaluate(
            "OUTILS.filter(o => !o.perso && !AideAssistant.guides.some(g => g.contextes.includes('outil:' + o.id))).map(o => o.id)"
        )
        == []
    )
    # Chaque outil de Préparer a son tutoriel, proposé sur son écran (contexte « preparer:<outil> »).
    assert (
        await onglet.evaluate(
            "Object.keys(Preparer.OUTILS).filter(k => k !== 'journee' && !AideAssistant.guides.some(g => g.contextes.includes('preparer:' + k)))"
        )
        == []
    )
    # Plan de classe et Structure d'école créent leur plan vide de départ à la première ouverture (comme un clic sur
    # l'outil) : ouverts une fois avant de comparer les données, pour que le parcours prouve qu'il n'écrit rien d'autre.
    await onglet.evaluate("Preparer.ouvrir('plan');Preparer.ouvrir('structure');Tableau.ouvrir('blanc');0")
    return fin_minuteur, ids


async def parcourir_tutoriels_reperes_et_metiers(largeur, contexte, onglet, erreurs, fin_minuteur, ids):
    """Toutes les cibles du catalogue sont des repères bien formés, avec des métiers attribués."""
    # Toutes les cibles du catalogue sont des repères bien formés (aussi contrôlé à la construction).
    assert (
        await onglet.evaluate(
            "AideAssistant.guides.flatMap(g=>g.etapes.map(e=>[g.id,e.cible])).filter(([,c])=>!Reperes.valide(c))"
        )
        == []
    )
    if largeur == 1920:
        await onglets_eleves(onglet, await onglet.evaluate(DONNEES))
    # Avec des métiers attribués (fictifs), les vrais boutons Métiers existent : le parcours strict les exige.
    await onglet.evaluate("Metiers.attribuer()")
    ecarts = []
    for ident in ids:
        donnees_avant = await onglet.evaluate(DONNEES)
        avant = await onglet.evaluate(
            "JSON.stringify({tableau:Store.get('prefs').tableau,rituels:Store.get('prefs').rituels,bilan:Store.get('prefs').preparerBilanOuvert,vue})"
        )
        ecarts += await parcourir(onglet, f"AideAssistant.lancer('{ident}')", ident)
        assert not await onglet.evaluate("Tour.actif"), ident
        apres = await onglet.evaluate(
            "JSON.stringify({tableau:Store.get('prefs').tableau,rituels:Store.get('prefs').rituels,bilan:Store.get('prefs').preparerBilanOuvert,vue})"
        )
        assert avant == apres, (ident, "état non restauré", avant, apres)
        assert donnees_avant == await onglet.evaluate(DONNEES), (ident, "données de classe modifiées")
        assert await onglet.locator("#panneau-temoin").count() == 1, ident
        assert not await onglet.evaluate("Fluence.actif || Applis.ouvert"), (
            ident,
            "fluence ou Explorer laissés ouverts",
        )
        await onglet.evaluate("Panneaux.fermer('assistant')")
        print("parcours", largeur, ident, flush=True)
    assert not ecarts, ecarts
    assert await onglet.evaluate("Minuteur.fin") == fin_minuteur
    assert await onglet.locator("#panneau-minuteur").count() == 1
    assert not erreurs, erreurs
    if largeur == 1920:
        # Le code protège aussi le lancement d'une explication de Résultats.
        await onglet.evaluate(
            "Store.set('prefs',{...Store.get('prefs'),codeHash:'non-valide'});Assistant.ouvrir();AideAssistant.lancer('resultats');0"
        )
        await onglet.wait_for_selector(".fondDeDialogue")
        assert not await onglet.evaluate("Tour.actif")
        await onglet.keyboard.press("Escape")
    await contexte.close()


async def catalogue(navigateur, largeur):
    contexte, onglet, erreurs = await page(navigateur, largeur)
    fin_minuteur, ids = await parcourir_tutoriels_documents_et_minuteur(onglet)
    await parcourir_tutoriels_reperes_et_metiers(largeur, contexte, onglet, erreurs, fin_minuteur, ids)


async def catalogue_remplacant(navigateur):
    """Édition remplaçant : parcours strict des tutoriels qui y sont proposés, sans écrire de données de classe."""
    contexte, onglet, erreurs = await page(navigateur, 1920, True)
    await onglet.evaluate(
        "Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:[]});toutRafraichir();Metiers.attribuer()"
    )
    ids = await onglet.evaluate("AideAssistant.disponibles().map(g=>g.id)")
    assert "apercu" not in ids and "resultats" not in ids and len(ids) >= 30, ids
    ecarts = []
    for ident in ids:
        avant = await onglet.evaluate(DONNEES)
        ecarts += await parcourir(onglet, f"AideAssistant.lancer('{ident}')", "remplaçant " + ident)
        assert avant == await onglet.evaluate(DONNEES), (ident, "données modifiées")
        await onglet.evaluate("Panneaux.fermer('assistant')")
        print("parcours remplaçant", ident, flush=True)
    assert not ecarts, ecarts
    assert not erreurs, erreurs
    await contexte.close()


async def visites(navigateur, largeur, remp, mode_remplacant=False):
    """Visites guidées (moteur commun), parcours strict des visites réellement proposées : ORDRE_VISITE, condition si."""
    contexte, onglet, erreurs = await page(navigateur, largeur, remp)
    await onglet.evaluate(
        "Store.set('eleves',{liste:['Alice','Bruno'],horsTirage:[]});toutRafraichir();"
    )  # appel et cantine non vides
    if (
        mode_remplacant
    ):  # mode remplaçant de l'édition de la classe, sans écrire la journée (Remplacant.demarrer le ferait)
        await onglet.evaluate("ModeRemplacant.noter(true);Remplacant.montrerLeMode()")
    # Sans métiers attribués cette semaine, la visite des élèves n'en attribue pas (elle montre l'onglet).
    avant = await onglet.evaluate(DONNEES)
    await parcourir(onglet, "Tour.lancer('eleves')", "visite eleves sans métiers")
    assert avant == await onglet.evaluate(DONNEES), "la visite des élèves a écrit des données de classe"
    await onglet.evaluate("Metiers.attribuer()")  # métiers fictifs : le parcours strict exige alors la vraie grille
    noms = await onglet.evaluate("ORDRE_VISITE.filter(n=>!VISITES[n].si||VISITES[n].si())")
    attendu = {
        "appel": not remp,
        "message": mode_remplacant,
        "preparer": not (remp or mode_remplacant),
        "resultats": not (remp or mode_remplacant),
    }
    assert all((n in noms) == doit_exister for n, doit_exister in attendu.items()), noms
    assert (
        await onglet.evaluate(
            "Object.values(VISITES).flatMap(v=>v.etapes).filter(e=>e.cible&&!Reperes.valide(e.cible)).map(e=>e.cible)"
        )
        == []
    )
    if mode_remplacant:  # hors du menu : le panneau du remplaçant la propose à part
        noms.append("essentiel")
    ecarts = []
    for n in noms:
        ecarts += await parcourir(onglet, f"Tour.lancer('{n}')", "visite " + n)
        print("visite", largeur, "remplaçant" if remp else "classe", n, flush=True)
    assert not ecarts, ecarts
    assert not erreurs, erreurs
    await contexte.close()


async def main(parties):
    """Lance le navigateur et joue les parties de parcours demandées (volet, catalogue, visites)."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        if "volet" in parties:
            for largeur in [1366, 1920]:
                for remp in [False]:
                    await volet(navigateur, largeur, remp)
        for largeur in [1920, 1366]:
            if f"catalogue{largeur}" in parties:
                await catalogue(navigateur, largeur)
        # 'remplacant' : édition Remplaçant hors 6.0 (22 novembre 2026), voir tests/hors-6.0/assistant_tutoriels_remplacant.py
        if "visites" in parties:
            await visites(navigateur, 1920, False)
            await visites(navigateur, 1920, False, mode_remplacant=True)
            # visites de l'édition Remplaçant : hors 6.0 (22 novembre 2026)
        await navigateur.close()
    print("erreurs: aucune")


def executer(*parties):
    """Découpé le 21 novembre 2026 pour que la suite le lance en parallèle et que tests/cibles.py le cible : ce fichier
    garde le volet et les visites ; assistant_tutoriels_1920, assistant_tutoriels_1366 et assistant_tutoriels_remplacant
    parcourent chacun un catalogue. Chaque partie a ses propres contextes : elles ne dépendent pas les unes des autres.
    """
    asyncio.run(main(set(parties)))


if __name__ == "__main__":
    executer("volet", "visites")
