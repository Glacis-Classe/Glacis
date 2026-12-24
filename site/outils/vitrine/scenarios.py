"""Les vingt-deux scénarios des films de la page de présentation (voir LISEZ-MOI.md) : un par fonction, rangés dans FILMS.

Chaque scénario ouvre un `Film` (film.py), joue ses gestes dans la classe de démonstration de Glacis, puis encode le
film. Un scénario qui ne trouve plus son bouton après un changement de l'application s'arrête avec une erreur : corriger
le scénario, jamais l'image. Les noms de Glacis employés ici (Store, Tableau, Outils…) viennent de la vitrine
window.Glacis de la page (vitrine.js) ; un nom absent s'ajoute par python3 build/vitrine.py --ajouter.
"""

import base64
import json
import os
import pathlib

from commun import DEMO
from film import Film, encoder

ICI = pathlib.Path(__file__).resolve().parent
FICHE = ICI / "exemples" / "Compléments à 10.pdf"  # fiche d'exemple faite pour la démonstration (exemples/fiche.html)
LECON_ARC = ICI / "exemples" / "Leçon arc-en-ciel du 10.pdf"  # leçon des compléments à 10, l'arc-en-ciel du 10


def hasard_fixe(graine):
    """Code JavaScript qui remplace Math.random par une suite fixée par `graine` : le même film à chaque tournage."""
    return "(g=>{let x=g;Math.random=()=>(x=(x*1664525+1013904223)%4294967296)/4294967296})(" + str(graine) + ")"


async def ouverture():
    """Le film d'ouverture : l'écran d'accueil (la classe de démonstration l'attend avec « &depart », les versions de Glacis
    qui la connaissent), un clic sur « Commencer », puis l'Accueil, où le film s'arrête. Sur la page, il joue sur la vitre
    (le glacis) qui descend se poser sur le tableau pendant qu'il se lève ; à la fin, le nom de Glacis paraît à sa place
    (index.html et vitrine/page.css, .ouv ).
    """
    async with Film("ouverture", url=DEMO + "&depart") as film:
        await film.evaluer_js(
            hasard_fixe(7)
            + ",(Navigation.epinglee()||Navigation.basculerEpingle()),Tableau.regler(t=>t.type='maths'),0"
        )
        if await film.evaluer_js("demarre"):
            raise SystemExit("ouverture : la page démarre seule (Glacis 6.0.0-beta.23 ou plus récent nécessaire)")
        film.x, film.y = 880, 640
        await film.attendre(900)  # l'écran d'accueil, immobile, pendant que la vitre commence à descendre
        await film.clic("#btnStart", duree_ms=900, apres=1270)  # « Commencer » : l'Accueil, sur lequel le film s'arrête
    encoder("ouverture")


async def carte_de_l_activite(film, titre):
    """Sélecteur de la carte de la première activité nommée `titre`, dans Préparer › Le jour."""
    rang = await film.evaluer_js(
        f"[...document.querySelectorAll('.ligneJour.ligneDePreparation')].find(l=>l.querySelector('.creneauTitre')?.textContent.trim()==='{titre}').dataset.rangCreneau"
    )
    return f'.ligneJour.ligneDePreparation[data-rang-creneau="{rang}"]'


async def document():
    """Un document joint à une activité dans Préparer : il s'ouvre d'un clic, au bon moment, sur l'Accueil."""
    async with Film("document") as film:
        await film.evaluer_js("Preparer.ouvrir('jour', new Date(2026,10,9)),0")
        await film.avancer(1500)
        carte = await carte_de_l_activite(film, "Maths")
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.avancer(400)
        film.x, film.y = 640, 560
        await film.attendre(600)
        await film.fichier(carte + " button:has-text('Document')", FICHE, 900)
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.attendre(1500)
        await film.clic('#side [data-act="journee"]', duree_ms=900, apres=1300)
        await film.clic("#ressourcesMaintenant .boutonRessourceMaintenant", duree_ms=900, apres=2600)
        await film.clic(".panel[id^=panneau-doc-] button[title^='Plein cadre']", duree_ms=900, apres=2600)
    encoder("document")


async def preparer():
    """Préparer la journée : la semaine de l'emploi du temps, puis Le jour (le cahier journal) : la séance de maths
    écrite, son matériel, une fiche jointe ; « Voir en classe » montre l'Accueil tel qu'il sera au tableau."""
    async with Film("preparer") as film:
        await film.evaluer_js("Preparer.ouvrir('semaine', new Date(2026,10,9)),0")
        await film.avancer(1500)
        film.x, film.y = 640, 520
        await film.attendre(1400)
        await film.clic(
            "#apresClassePreparation button:text-is('Le jour'), button:text-is('Le jour')", duree_ms=900, apres=1000
        )
        carte = await carte_de_l_activite(film, "Maths")
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.avancer(500)
        await film.attendre(400)
        await film.clic(carte + " .journeeContenu", duree_ms=900, apres=300)
        await film.taper("Problèmes de partage : 12 jetons pour 3 enfants", 55)
        await film.clic(carte + " .journeeMateriel", duree_ms=600, apres=300)
        await film.taper("jetons, ardoises", 60)
        await film.attendre(300)
        await film.fichier(carte + " button:has-text('Document')", FICHE, 800)
        await film.evaluer_js(f"document.querySelector('{carte}').scrollIntoView({{block:'center'}}),0")
        await film.attendre(1300)
        await film.clic("#apresClasseVoir", duree_ms=900, apres=2600)
    encoder("preparer")


async def joindre_hors_champ(film, titre, fichiers):
    """Joint des fichiers à l'activité `titre` du lundi 9 novembre, dans Préparer, sans filmer ; revient à l'Accueil."""
    await film.evaluer_js("Preparer.ouvrir('jour', new Date(2026,10,9)),0")
    await film.avancer(1500)
    bouton = await carte_de_l_activite(film, titre) + " button:has-text('Document')"
    for fichier in fichiers:
        async with film.page.expect_file_chooser() as choix:
            await film.page.click(bouton)
        await (await choix.value).set_files(str(fichier))
        await film.avancer(800)
    await film.evaluer_js(
        "Navigation.aller ? Navigation.aller('journee') : document.querySelector('#side [data-act=\"journee\"]').click(),0"
    )
    await film.avancer(1500)


async def documents():
    """Le lecteur de documents : les exercices et la leçon des compléments à 10, joints à la séance, s'ouvrent depuis
    l'Accueil et se réduisent en bas de l'écran ; la leçon se rouvre par-dessus le tableau Numération, où dix unités
    (7 rouges et 3 bleues) montrent un complément à 10 ; les exercices, de retour sur l'Accueil."""
    async with Film("documents") as film:
        await film.evaluer_js(
            "Store.get('prefs').dockEpingle=true;(Navigation.epinglee()||Navigation.basculerEpingle()),"
            "Tableau.regler(t=>{t.type='maths';t.maths.numeration=false;t.maths.bande=false;t.maths.diz=0;t.maths.unites=10;t.maths.zoom=1.5;"
            f"t.maths.manip={{on:true,items:{UNITES_7_3}}}}}),0"
        )  # la navigation reste visible sur les tableaux : on y revient à l'Accueil d'un clic
        await joindre_hors_champ(film, "Maths", [FICHE, LECON_ARC])
        film.x, film.y = 640, 520
        await film.attendre(800)
        await film.clic(":is(button,a,span):text-is('Compléments à 10'):visible >> nth=0", duree_ms=900, apres=1800)
        await film.clic(
            ".panel[id^=panneau-doc-]:not(.reduit) .boutonReduirePanneau >> nth=-1", duree_ms=800, apres=900
        )
        await film.clic(
            ":is(button,a,span):text-is('Leçon arc-en-ciel du 10'):visible >> nth=0", duree_ms=900, apres=1800
        )
        await film.clic(
            ".panel[id^=panneau-doc-]:not(.reduit) .boutonReduirePanneau >> nth=-1", duree_ms=800, apres=1000
        )
        await film.clic('#side [data-act="tableau"]', duree_ms=900, apres=1500)
        await film.clic("#fenetresReduites .pastilleFenetre:has-text('Leçon arc-en-ciel')", duree_ms=900, apres=2600)
        await film.clic(
            ".panel[id^=panneau-doc-]:not(.reduit) .boutonReduirePanneau >> nth=-1", duree_ms=800, apres=700
        )
        await film.clic('#side [data-act="journee"]', duree_ms=900, apres=900)
        await film.clic("#fenetresReduites .pastilleFenetre:has-text('Compléments à 10')", duree_ms=900, apres=2400)
    encoder("documents")


# dix unités en ligne sur le tableau Numération : 7 rouges, un écart, 3 bleues (7 + 3 = 10, comme dans la leçon)
UNITES_7_3 = json.dumps(
    [
        {
            "id": f"u{i}",
            "rang": "u",
            "x": 0.08 + 0.075 * i + (0.05 if i >= 7 else 0),
            "y": 0.36,
            "couleur": "#e53935" if i < 7 else "#1e6fd9",
        }
        for i in range(10)
    ]
)


async def explorer():
    """Explorer : les applis, les outils et les documents de la classe ; un ruban garde chacun dans les marque-pages
    (les favoris), qui les réunissent ; on en ouvre une, l'appli La dizaine cachée."""
    async with Film("explorer") as film:
        await film.evaluer_js("(Navigation.epinglee()||Navigation.basculerEpingle()),0")
        await deposer_documents(film, [FICHE, LECON_ARC])
        await film.avancer(800)
        film.x, film.y = 640, 520
        await film.attendre(600)
        await film.clic('#side [data-act="applis"]', duree_ms=900, apres=1200)
        for onglet, nom in (
            ("applis", "La dizaine cachée"),
            ("outils", "Tableau de numération"),
            ("documents", "Leçon arc-en-ciel du 10"),
        ):
            if onglet != "applis":
                await film.clic(f'#appliOnglets [data-onglet-applis="{onglet}"]', duree_ms=800, apres=1000)
            tuile = f".appliTuile:has-text('{nom}')"
            await film.vers(*(await film.centre(tuile)), 800)
            await film.attendre(400)
            await film.clic(tuile + " .explorerRuban", duree_ms=500, apres=900)
        await film.clic('#appliOnglets [data-onglet-applis="marques"]', duree_ms=800, apres=1600)
        await film.clic(".appliTuile:has-text('La dizaine cachée')", duree_ms=900, apres=2200)
        # l'appli est dans son propre cadre : ses boutons se visent par leur place à l'écran (« Oui », puis « Voir »)
        for x, y, apres in ((117, 627, 900), (1089, 629, 2600)):
            await film.vers(x, y, 900)
            await film.clic(None, apres=apres)
    encoder("explorer")


async def deposer_documents(film, fichiers):
    """Dépose des fichiers dans le dossier « documents » de la classe de démonstration (onglet Documents d'Explorer)."""
    for chemin in fichiers:
        contenu = base64.b64encode(chemin.read_bytes()).decode()
        await film.evaluer_js(
            f"""(async () => {{ const d = await Store.sousDossier(['documents'], true),
              f = await d.getFileHandle({json.dumps(chemin.name)}, {{ create: true }}), w = await f.createWritable();
              await w.write(Uint8Array.from(atob('{contenu}'), c => c.charCodeAt(0))); await w.close(); return 0; }})()"""
        )


async def generateurs():
    """Les générateurs de Préparer : une fiche d'horloges réglée en deux clics, puis une fiche de graphisme."""
    async with Film("generateurs") as film:
        await film.evaluer_js("Preparer.ouvrir('horloges'),0")
        await film.avancer(1500)
        film.x, film.y = 640, 520
        await film.attendre(900)
        await film.clic("label.caseACocher:has-text('Quarts')", duree_ms=900, apres=1100)
        await film.clic("button:has-text('Grandes') >> nth=0", duree_ms=800, apres=1500)
        await film.clic("button[title='Graphisme']:visible >> nth=0", duree_ms=900, apres=2400)
    encoder("generateurs")


async def atelier():
    """L'Atelier : une fiche vierge A5 composée de bout en bout (titre, consigne et droite graduée à compléter, consigne
    et lignes Seyès pour recopier)."""
    async with Film("atelier") as film:
        await film.evaluer_js("document.querySelector('#side [data-act=atelier]').click(),0")
        await film.avancer(1200)
        await film.evaluer_js(
            "Atelier.charger({id:null,nom:'Nouvelle fiche',format:'a5',grille:true,niveau:Atelier.niveauDeDepart(),"
            "pages:[{elements:[]}]}),0"
        )  # une fiche vierge A5, comme « Fiches › Fiche vierge A5 »
        await film.avancer(600)
        for _ in range(3):  # la page assez grande pour être lue dans le film
            await film.evaluer_js("document.querySelector('#atelierZoomPlus').click(),0")
            await film.avancer(250)
        film.x, film.y = 640, 520
        await film.attendre(700)
        await film.clic("#atelierNomFiche", duree_ms=800, apres=200)
        await film.page.keyboard.press("Control+A")
        await film.taper("Les nombres jusqu’à 10", 45)
        await film.attendre(300)
        await ecrire_element(film, "Texte", "Les nombres jusqu’à 10")
        await film.clic(
            "#atelierRubanZone button[data-commande-ruban=gras]", duree_ms=700, apres=300
        )  # le titre en gras, plus grand
        for _ in range(3):
            await film.clic("#atelierRubanZone button[data-commande-ruban=plus]", duree_ms=250, apres=150)
        await ecrire_element(film, "Consigne", "Écris les nombres qui manquent.")
        await film.clic(".atelierTuile:has-text('Droite graduée')", duree_ms=800, apres=700)
        await film.clic("#atelierProprietes input[data-cle-propriete=vides]", duree_ms=800, apres=200)
        await film.taper("3 6 8", 120)
        await film.page.keyboard.press("Tab")
        await film.attendre(900)
        await ecrire_element(film, "Consigne", "Recopie les nombres de 0 à 10.")
        await film.clic(".atelierTuile:has-text('Lignes Seyès')", duree_ms=800, apres=600)
        await film.clic(
            "#atelierProprietes input[placeholder=vide] >> nth=0", duree_ms=800, apres=200
        )  # le modèle, en cursive
        await film.taper("0 1 2 3", 120)
        await film.page.keyboard.press("Tab")
        await film.attendre(500)
        await film.vers(925, 470, 700)  # un clic à côté de la page : la fiche, sans cadre de choix
        await film.clic(None, apres=300)
        await film.page.keyboard.press("Escape")
        await film.attendre(1800)
    encoder("atelier")


async def ecrire_element(film, tuile, texte):
    """Insère un élément de texte de l'Atelier (tuile « Texte » ou « Consigne ») et y écrit `texte` (le texte de départ,
    tout sélectionné, est remplacé)."""
    await film.clic(f".atelierTuile:has-text('{tuile}')", duree_ms=800, apres=400)
    await film.clic("#atelierPageEnCours .atelierElement >> nth=-1", duree_ms=600, apres=200)
    await film.taper(texte, 45)
    await film.page.keyboard.press("Escape")
    await film.attendre(500)


async def resultats():
    """Les résultats : deux compétences du programme de CP ajoutées, puis quelques élèves évalués d'un clic par case."""
    async with Film("resultats") as film:
        await film.evaluer_js("document.querySelector('#side [data-act=resultats]').click(),0")
        await film.avancer(1500)
        film.x, film.y = 640, 520
        await film.attendre(700)
        await film.clic("button:has-text('Depuis le programme') >> nth=0", duree_ms=900, apres=900)
        await film.clic("button:text-is('Mathématiques'), :text-is('Mathématiques') >> nth=0", duree_ms=800, apres=900)
        cases = await film.evaluer_js(
            "[...document.querySelectorAll('input[type=checkbox]')].filter(c=>c.offsetParent).slice(0,2).map(c=>{const r=c.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})"
        )
        for case in cases:
            await film.vers(*case, 700)
            await film.clic(None, apres=400)
        await film.clic("button:text-is('Ajouter')", duree_ms=800, apres=1000)
        # un clic par case : A (atteint), un deuxième clic : PA (partiellement atteint)
        for prenom, colonne, clics in (
            ("Alice", 1, 1),
            ("Bruno", 1, 2),
            ("Chloé", 1, 1),
            ("Alice", 2, 1),
            ("Bruno", 2, 1),
        ):
            case = await film.evaluer_js(
                f"(()=>{{const ligne=[...document.querySelectorAll('tr')].find(l=>l.firstElementChild?.textContent.trim()==='{prenom}');const r=ligne.children[{colonne}].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()"
            )
            await film.vers(*case, 550)
            for _ in range(clics):
                await film.clic(None, apres=250)
        await film.attendre(2000)
    encoder("resultats")


async def accueil():
    """L'Accueil se compose : changer une taille, ajouter des widgets."""
    async with Film("accueil") as film:
        await film.attendre(500)
        await film.clic("#boutonModifierAccueil", duree_ms=900, apres=700)
        await film.clic('[data-type-widget=maintenant] .taillesDeWidget [data-taille="moyen"]', duree_ms=800, apres=800)
        await film.clic("#boutonAjouterWidget", duree_ms=800, apres=900)
        for w in ("horloge", "date"):
            await film.evaluer_js(
                f"document.querySelector('#panneau-widgets [data-ajout=\"{w}\"]').scrollIntoView({{block:'center'}}),0"
            )
            await film.pas(4)
            await film.clic(f'#panneau-widgets [data-ajout="{w}"]', duree_ms=600, apres=700)
        await film.clic("#panneau-widgets .pClose, #panneau-widgets button[title^=Fermer]", duree_ms=600, apres=600)
        h = await film.centre("[data-type-widget=horloge]")
        centre_de_la_date = await film.centre("[data-type-widget=date]")
        await film.glisser(h, centre_de_la_date, 900)
        await film.attendre(700)
        await film.clic("button:has-text('Terminé')", duree_ms=700, apres=2200)
    encoder("accueil")


async def appel():
    """L'activité validée, puis l'appel et la cantine depuis la barre du haut."""
    async with Film("appel") as film:
        await film.attendre(500)
        await film.clic("#chipPresents", duree_ms=1000, apres=1100)
        await film.clic("#panneau-appel .tag:has-text('Chloé')", duree_ms=800, apres=600)
        await film.clic("#appelValider", duree_ms=800, apres=1200)
        await film.clic("#chipCantine", duree_ms=900, apres=1200)
        await film.clic(
            "#panneau-cantine .tag:has-text('David'), #panneau-cantine button:has-text('David'), #panneau-cantine :text-is('David')",
            duree_ms=800,
            apres=600,
        )
        await film.clic("#cantineValider", duree_ms=800, apres=1800)
    encoder("appel")


async def assistant():
    """L'assistant : il s'ouvre au survol et propose les tutoriels de l'écran affiché."""
    async with Film("assistant") as film:
        await film.evaluer_js("Tableau.ouvrir('maths'),0")
        await film.avancer(1400)
        film.x, film.y = 500, 420
        await film.attendre(500)
        await film.vers(*(await film.centre("#assistantPoignee")), 900)
        await film.attendre(1500)
        await film.bas()
        await film.haut()
        await film.attendre(1200)
        await film.clic("#assistantGuides :text('Manipuler unités et dizaines')", duree_ms=800, apres=2200)
        print(
            "tutoriel :",
            await film.evaluer_js(
                "[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&/Suivant|Terminer|Précédent|Quitter/.test(b.textContent)).map(b=>(b.id||b.className)+'/'+b.textContent.trim()).join(' ; ')"
            ),
        )
        for _ in range(2):
            try:
                await film.clic("button:has-text('Suivant'):visible", duree_ms=700, apres=2000)
            except Exception as e:
                print("suivant", str(e)[:80])
                break
    encoder("assistant")


async def problemes():
    """Un problème : manipuler, se le représenter, puis corriger."""
    async with Film("problemes") as film:
        graine = int(os.environ.get("GRAINE", "7"))
        await film.evaluer_js(hasard_fixe(graine) + ",Rituels.ouvrir(),0")
        await film.avancer(1000)
        await film.page.locator("button:has-text('Problèmes')").first.click()
        await film.avancer(1200)
        print(
            "énoncé :",
            await film.evaluer_js(
                "document.querySelector('.problemeTexte, #zoneDuRituel')?.textContent.trim().replace(/\\s+/g,' ').slice(0,160)"
            ),
        )
        film.x, film.y = 640, 560
        await film.attendre(700)
        await film.clic("#boutonManipulationProbleme", duree_ms=900, apres=1100)
        zone = await film.evaluer_js(
            "(()=>{const r=document.querySelector('#zoneDeManipulation').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()"
        )
        j = await film.evaluer_js(
            "[...document.querySelectorAll('#zoneDeManipulation .pieceManipulable')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})"
        )
        print("zone", zone, "jetons", len(j), j[:4])
        n = min(3, max(1, len(j) - 2))
        for k in range(n):
            cible = (zone[0] + 70 + k * 52, zone[1] + zone[3] - 48) if zone else (j[k][0] - 150 + k * 48, j[k][1] + 80)
            await film.glisser(tuple(j[k]), cible, 650)
            await film.attendre(250)
        await film.attendre(500)
        await film.clic("button:has-text('Représentation')", duree_ms=900, apres=1400)
        await film.clic("#boutonIllustrationProbleme", duree_ms=700, apres=1500)
        await film.clic("button:has-text('Correction')", duree_ms=800, apres=2600)
    encoder("problemes")


async def entourer_les_unites(film):
    """Le geste « faire un paquet de dix » : le doigt (déjà réglé sur Paquet) fait le tour des unités du tableau."""
    boite = await film.evaluer_js(
        "(()=>{const r=[...document.querySelector('.manipulationTapis').children].map(e=>e.getBoundingClientRect()).filter(r=>r.width<60&&r.width>4);const x0=Math.min(...r.map(a=>a.left)),y0=Math.min(...r.map(a=>a.top)),x1=Math.max(...r.map(a=>a.right)),y1=Math.max(...r.map(a=>a.bottom));return [x0,y0,x1-x0,y1-y0,r.length]})()"
    )
    print("unités à entourer", boite)
    zone_du_materiel = await film.page.locator(
        "#surfaceDuTableau .manipulationTapis"
    ).bounding_box()  # le tracé doit commencer et rester dans la zone du matériel
    marge = 18
    gauche, haut, x1, y1 = (
        max(boite[0] - marge, zone_du_materiel["x"] + 4),
        max(boite[1] - marge, zone_du_materiel["y"] + 4),
        boite[0] + boite[2] + marge,
        boite[1] + boite[3] + marge,
    )
    tour = [(gauche, haut), (x1, haut), (x1, y1), (gauche, y1), (gauche, haut + 4)]
    await film.vers(*tour[0], 700)
    await film.attendre(100)
    await film.bas()
    for coin in tour[1:]:
        await film.vers(*coin, 420)
    await film.haut()


# dix unités rangées comme une boîte de dix, à gauche du tableau Numération : 7 rouges et 3 bleues
BOITE_DE_DIX = json.dumps(
    [
        {
            "id": f"u{i}",
            "rang": "u",
            "x": 0.05 + 0.06 * (i % 5),
            "y": 0.3 + 0.13 * (i // 5),
            "couleur": "#e53935" if i < 7 else "#1e6fd9",
        }
        for i in range(10)
    ]
)
PLACE_DE_LA_FICHE = {"x": 455, "y": 92, "w": 440, "h": 425}  # en pixels de la page filmée (1280 × 720)


async def seance():
    """Une séance de maths, du début à la fin : la fiche de l'activité en cours s'ouvre depuis l'Accueil et se réduit ; au
    tableau Numération, 7 unités rouges et 3 bleues sont entourées et deviennent une dizaine ; la fiche se rouvre à côté
    du matériel. L'affiche du film (sa dernière image) illustre aussi « En séance », dans la page."""
    async with Film("seance") as film:
        await film.evaluer_js(
            "Store.get('prefs').dockEpingle=true;(Navigation.epinglee()||Navigation.basculerEpingle()),"
            "Tableau.regler(t=>{t.type='maths';t.maths.diz=0;t.maths.unites=10;t.maths.zoom=1.5;"
            f"t.maths.manip={{on:true,items:{BOITE_DE_DIX}}}}}),0"
        )
        # la fiche s'ouvre à la place et à la taille choisies « la dernière fois » : entre le matériel et le tableau
        await film.evaluer_js(f"localStorage.setItem(Panneaux.CLE,JSON.stringify({{doc:{json.dumps(PLACE_DE_LA_FICHE)}}})),0")
        await joindre_hors_champ(film, "Maths", [FICHE])
        film.x, film.y = 640, 520
        await film.attendre(900)
        await film.clic(":is(button,a,span):text-is('Compléments à 10'):visible >> nth=0", duree_ms=800, apres=1500)
        await film.clic(
            ".panel[id^=panneau-doc-]:not(.reduit) .boutonReduirePanneau >> nth=-1", duree_ms=700, apres=700
        )
        await film.clic('#side [data-act="tableau"]', duree_ms=800, apres=1300)
        await film.clic("#acPaquet", duree_ms=700, apres=400)
        await entourer_les_unites(film)
        await film.attendre(1700)
        await film.clic("#fenetresReduites .pastilleFenetre:has-text('Compléments à 10')", duree_ms=900, apres=1200)
        await film.attendre(2600)
    encoder("seance")


async def numeration():
    """Casser une dizaine en dix unités, puis refaire un paquet de dix en l'entourant."""
    async with Film("numeration") as film:
        await film.evaluer_js("Store.get('prefs').dockEpingle=true;Tableau.ouvrir('maths'),0")
        await film.avancer(1500)
        await film.attendre(500)
        boite = await film.evaluer_js(
            "(()=>{const e=document.querySelector('.manipulationTapis').children[1].getBoundingClientRect();return [e.x,e.y,e.width,e.height]})()"
        )  # la dizaine de droite : de la place autour pour l'entourer
        centre = (boite[0] + boite[2] / 2, boite[1] + boite[3] / 2)
        await film.vers(*centre, 800)
        await film.attendre(150)
        await film.bas()
        await film.haut()
        await film.attendre(400)
        await film.clic("#acCasser", duree_ms=900, apres=2300)
        await film.clic("#acPaquet", duree_ms=700, apres=500)
        await entourer_les_unites(film)
        await film.attendre(2600)
    encoder("numeration")


async def geometrie():
    """L'aimant des instruments : la règle posée de biais, un trait le long de son bord ; l'équerre approchée se colle
    d'elle-même contre la règle (elle tourne juste ce qu'il faut) ; un trait le long de l'équerre, et l'angle droit reste.
    """
    async with Film("geometrie") as film:
        await film.evaluer_js("Store.get('prefs').dockEpingle=true;Tableau.ouvrir('geometrie'),0")
        await film.avancer(1500)
        # la règle est déjà posée, de biais, en haut du tableau (hors champ : le film commence avec elle)
        await film.page.click("#geo-regle")
        await film.avancer(300)
        await film.page.click('.paletteDeGeometrie [data-taille="15"]')
        await film.avancer(300)
        await film.evaluer_js(
            "(()=>{const regle=Geometrie.reglages().figures.at(-1);regle.y-=150;regle.x-=60;Geometrie.tourner(regle,-8);Geometrie.dessiner()})(),0"
        )
        await film.page.mouse.click(1200, 650)  # rien de sélectionné au départ
        await film.avancer(400)
        regle = await film.evaluer_js("Geometrie.reglages().figures.at(-1)")
        figure_svg = "Geometrie.svg"

        async def point_de(figure, x, y):
            """Point de l'écran du point (x, y) pris dans le repère de la figure (où qu'elle soit maintenant)."""
            monde = await film.evaluer_js(
                f"(()=>{{const f=Geometrie.reglages().figures.find(f=>f.id=='{figure['id']}');return Geometrie.monde(f,{{x:{x},y:{y}}})}})()"
            )
            return await film.svgpt(figure_svg, monde["x"], monde["y"])

        film.x, film.y = 640, 560
        await film.attendre(600)
        await film.clic("#geoCrayon", duree_ms=800, apres=400)
        await film.clic('.paletteDeGeometrie [data-geo-c="#2f6fd6"]', duree_ms=500, apres=400)
        await film.tracer([await point_de(regle, 60, 68), await point_de(regle, 700, 68)], 1300)
        await film.attendre(500)
        # l'équerre, approchée de travers : elle tourne et se colle contre la règle (le crayon reste pris)
        await film.clic("#geo-equerre", duree_ms=800, apres=400)
        await film.clic('.paletteDeGeometrie [data-taille="10"]', duree_ms=500, apres=700)
        equerre = await film.evaluer_js("Geometrie.reglages().figures.at(-1)")
        PRISE = (18, 200)  # un point du côté droit de l'équerre, par où on la tient
        depart = await point_de(equerre, *PRISE)
        milieu_vise = await film.evaluer_js(
            f"(()=>{{const f=Geometrie.reglages().figures.find(f=>f.id=='{regle['id']}');return Geometrie.monde(f,{{x:420,y:79}})}})()"
        )  # le milieu du grand côté de l'équerre, amené à peine sous la règle
        arrivee = await film.svgpt(figure_svg, milieu_vise["x"] - 250 + PRISE[0], milieu_vise["y"] + PRISE[1])
        await film.glisser(depart, arrivee, 1400)
        await film.attendre(900)
        print(
            "équerre après l'aimant",
            await film.evaluer_js(f"Geometrie.reglages().figures.find(f=>f.id=='{equerre['id']}').angle"),
        )
        await film.tracer([await point_de(equerre, -3, -1), await point_de(equerre, -3, 300)], 1200)
        await film.attendre(500)
        # on écarte l'équerre, puis la règle : l'angle droit reste
        depart = await point_de(equerre, *PRISE)
        await film.glisser(depart, (depart[0] + 300, depart[1] + 10), 1000)
        depart = await point_de(regle, 600, 30)
        await film.glisser(depart, (depart[0] + 30, depart[1] - 80), 1000)
        await film.attendre(2200)
    encoder("geometrie")


async def lignages():
    """Les lignages : le cahier A5, la réglure Seyès 3 mm, puis la date écrite en cursive sur la première ligne."""
    async with Film("lignages") as film:
        await film.evaluer_js(
            "Store.get('prefs').dockEpingle=true;Tableau.regler(x=>{x.lignes.feuille='';x.lignes.lignage='seyes2';x.lignes.modele=null});Tableau.ouvrir('lignes'),0"
        )
        await film.avancer(1500)
        film.x, film.y = 640, 420
        await film.attendre(700)
        await film.clic("#zoneOptionsDuTableau button:has-text('Cahier A5')", duree_ms=900, apres=1200)
        await film.vers(*(await film.centre("#tableauxReglure")), 800)
        await film.attendre(150)
        await film.bas()
        await film.haut()
        await film.page.select_option("#tableauxReglure", "seyes3")
        await film.attendre(1300)
        # la première ligne de la page : un clic au début, puis la date tapée au clavier
        premiere_ligne = await film.evaluer_js(
            "(()=>{const fond=document.querySelector('#surfaceDuTableau'),g=Tableau.geoLignes(Tableau.prefs(),fond),r=fond.getBoundingClientRect();return [r.left+g.departX+8,r.top+g.off+0.75*g.hauteurLigne]})()"
        )
        await film.vers(*premiere_ligne, 900)
        await film.attendre(120)
        await film.bas()
        await film.haut()
        await film.attendre(500)
        await film.taper("Lundi 9 novembre", 110)
        await film.attendre(600)
        await film.vers(1150, 650, 700)
        await film.attendre(2200)
    encoder("lignages")


async def operations():
    """Une soustraction par dégroupement, avec le matériel de numération qui suit chaque étape."""
    async with Film("operations") as film:
        await film.evaluer_js("Store.get('prefs').dockEpingle=true;Tableau.ouvrir('ops'),0")
        await film.avancer(1200)
        await film.evaluer_js(
            "OpsTab.regler(x=>{x.operation='cas';x.premier='342';x.second='165';x.illus=true;x.explic=false;x.taille=7}),OpsTab.options(document.querySelector('#zoneOptionsDuTableau')),OpsTab.rendre(),0"
        )
        await film.avancer(800)
        n = await film.evaluer_js("OpsTab.plan.etapes.length")
        print("étapes", n)
        film.x, film.y = 640, 600
        await film.attendre(900)
        for k in range(n):
            await film.page.keyboard.press("Space")
            await film.attendre(1150)
        await film.attendre(1500)
    encoder("operations")


async def ouvrir_outil(film, outil, panneau):
    """Ouvre le menu Outils, clique la tuile de l'outil `outil` ; renvoie la boîte de son panneau."""
    await film.evaluer_js("Outils.ouvrir(),0")
    await film.avancer(900)
    await film.attendre(400)
    await film.clic(f'#panneau-outils [data-outil-classe="{outil}"]', duree_ms=800, apres=1200)
    return await film.page.locator(panneau).bounding_box()


async def reduire(film, panneau):
    """Réduit le panneau en bas de l'écran (il reste ouvert)."""
    await film.clic(panneau + " .boutonReduirePanneau", duree_ms=800, apres=1500)


async def minuteur():
    """Le minuteur : une durée, on démarre, on le réduit en bas de l'écran, on le rouvre."""
    async with Film("minuteur") as film:
        film.x, film.y = 640, 520
        await ouvrir_outil(film, "minuteur", "#panneau-minuteur")
        reglages = "#panneau-minuteur button[title='Réglages du minuteur']"
        await film.clic(reglages, duree_ms=800, apres=700)  # les durées toutes prêtes sont dans le tiroir
        await film.clic('#panneau-minuteur [data-minutes="5"]', duree_ms=800, apres=700)
        await film.clic(reglages, duree_ms=500, apres=500)
        await film.clic("#minuteurDepart", duree_ms=700, apres=3400)
        await reduire(film, "#panneau-minuteur")
        await film.attendre(1800)
        await film.clic("#fenetresReduites .pastilleFenetre", duree_ms=800, apres=2000)
    encoder("minuteur")


async def balancenb():
    """La balance des nombres : 6 d'un côté, 2 et 4 de l'autre, le fléau revient à l'équilibre."""
    async with Film("balancenb") as film:
        film.x, film.y = 640, 560
        await ouvrir_outil(film, "balanceNb", "#panneau-balanceNb")

        async def reserve():
            """Point de la réserve de poids de la balance."""
            boite_de_la_reserve = await film.page.locator("#panneau-balanceNb .balancePoidsReserve").bounding_box()
            return (
                boite_de_la_reserve["x"] + boite_de_la_reserve["width"] / 2,
                boite_de_la_reserve["y"] + boite_de_la_reserve["height"] * 0.4,
            )

        async def crochet(k):
            """Point du crochet `k` de la balance, comptés de gauche à droite."""
            points_des_crochets = await film.evaluer_js(
                "[...document.querySelectorAll('#panneau-balanceNb .balanceCrochet')].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height*.7]}).sort((a,b)=>a[0]-b[0])"
            )
            return tuple(points_des_crochets[k])

        for k, pause in ((4, 1700), (11, 1500), (13, 2600)):  # 6 à gauche ; 2 puis 4 à droite
            await film.glisser(await reserve(), await crochet(k), 850)
            await film.attendre(pause)
        await reduire(film, "#panneau-balanceNb")
        await film.attendre(1200)
    encoder("balancenb")


async def droite():
    """La droite graduée : des bonds tracés d'une graduation à l'autre."""
    async with Film("droite") as film:
        film.x, film.y = 640, 560
        await ouvrir_outil(film, "droite", "#panneau-droite")
        await film.clic('#panneau-droite [data-mode="bonds"]', duree_ms=800, apres=600)

        async def grad(n):
            """Point de la graduation `n` de la droite."""
            boite_du_repere = await film.page.locator("#panneau-droite .droiteZoneDeClic").nth(n).bounding_box()
            return (
                boite_du_repere["x"] + boite_du_repere["width"] / 2,
                boite_du_repere["y"] + boite_du_repere["height"] / 2,
            )

        await film.glisser(await grad(4), await grad(10), 1000)
        await film.attendre(900)
        await film.glisser(await grad(10), await grad(13), 800)
        await film.attendre(1600)
        await reduire(film, "#panneau-droite")
        await film.attendre(1200)
    encoder("droite")


async def fractions():
    """Les fractions : la bande, le disque, puis deux fractions à comparer."""
    async with Film("fractions") as film:
        film.x, film.y = 640, 560
        await ouvrir_outil(film, "fractions", "#panneau-fractions")
        await film.attendre(600)
        await film.clic('#panneau-fractions [data-mode="disque"]', duree_ms=800, apres=1300)
        await film.clic('#panneau-fractions [data-fraction-pas="-1"]', duree_ms=700, apres=900)
        await film.clic('#panneau-fractions [data-mode="bande"]', duree_ms=700, apres=900)
        await film.clic("#fractionComparer", duree_ms=700, apres=2400)
        await reduire(film, "#panneau-fractions")
        await film.attendre(1200)
    encoder("fractions")


async def reglettes():
    """Les réglettes : 10, puis 6 et 4 aimantées dessous ; le calcul s'affiche, puis l'escalier."""
    async with Film("reglettes") as film:
        film.x, film.y = 640, 520
        await ouvrir_outil(film, "reglettes", "#panneau-reglettes")

        async def prendre(valeur):
            """Point de la réglette `valeur` dans la pioche."""
            boite = await film.page.locator(f".piocheDeReglettes[data-valeur='{valeur}'] .reglette").bounding_box()
            return (boite["x"] + boite["height"] / 2, boite["y"] + boite["height"] / 2)

        async def case(x, y, dx=0.5):
            """Point de la case (x, y) du plan des réglettes."""
            return tuple(
                await film.page.evaluate(
                    f"(()=>{{const r=Reglettes.plan().getBoundingClientRect(),G=Reglettes.geo;return [r.left+G.origineX+({x}+{dx})*G.unite,r.top+G.origineY+({y}+.5)*G.unite]}})()"
                )
            )

        await film.glisser(await prendre(10), await case(1, 1), 900)
        await film.attendre(500)
        await film.glisser(await prendre(6), await case(1, 3), 900)
        await film.attendre(400)
        await film.glisser(await prendre(4), await case(7, 3), 900)
        await film.attendre(800)
        await film.clic("#calculDeTrain", duree_ms=700, apres=1300)
        await film.clic("#rgEsc", duree_ms=600, apres=2600)
        await reduire(film, "#panneau-reglettes")
        await film.attendre(1200)
    encoder("reglettes")


FILMS = {
    "ouverture": ouverture,
    "document": document,
    "preparer": preparer,
    "documents": documents,
    "explorer": explorer,
    "generateurs": generateurs,
    "atelier": atelier,
    "resultats": resultats,
    "accueil": accueil,
    "appel": appel,
    "assistant": assistant,
    "problemes": problemes,
    "seance": seance,
    "numeration": numeration,
    "geometrie": geometrie,
    "lignages": lignages,
    "operations": operations,
    "minuteur": minuteur,
    "balancenb": balancenb,
    "droite": droite,
    "fractions": fractions,
    "reglettes": reglettes,
}
