"""Audit d'ergonomie : lecteur PDF zoomé (un document en paysage plus large
que sa fenêtre se parcourt jusqu'à ses deux bords et se glisse à la main) ; « Faire un paquet » et « Casser » appliqués aux
éléments déjà sélectionnés dans le tableau de numération ; « Explorer » (ex-« Applis ») dans toutes les versions, sans
Applis ni Store hors de l'application ; plein écran à la place du lecteur de musique hors de l'application ; une seule page
pour la classe et le remplaçant (édition choisie au démarrage, données séparées, choix sur une page sans classe, retour à
la classe dans les Réglages) ; séances d'un tableau ou des rituels liées à une activité (choisies dans Préparer, ouvertes
depuis « En ce moment » et depuis le bouton des pièces jointes du widget « Journée », dont la liste s'ouvre au-dessous ou
au-dessus selon la place) ; calendrier 2027-2028 (zone B, Alsace-Moselle), choisi selon la date, un fichier par année ;
symboles des boutons sans texte dessinés. Deux tailles et édition remplaçant."""

# couvre: coeur/edition.js
# (édition décidée au chargement : la carte la range dans « démarrage » ; ce scénario vérifie chaque règle de choix)
import asyncio, base64
from playwright.async_api import async_playwright
from commun import url, lancer, verifier
from pdf_fixtures import pdf_pages


async def page(navigateur, largeur, hauteur, remp=False):
    """Ouvre Glacis en mode démonstration à la taille donnée et rend l'onglet et la liste des erreurs."""
    contexte = await navigateur.new_context(viewport={"width": largeur, "height": hauteur}, reduced_motion="reduce")
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.add_init_script("sessionStorage.setItem('mcrAccueil','1')")
    await onglet.goto((url("Glacis - Remplaçant.html", "remplacant") if remp else url()) + "?demo&t=2026-11-05T09:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    await onglet.wait_for_timeout(600)
    if await onglet.locator("#btnStart").is_visible():  # le mode démonstration démarre parfois tout seul
        await onglet.click("#btnStart")
    await onglet.wait_for_function("typeof demarre !== 'undefined' && demarre")
    await onglet.wait_for_timeout(700)
    await onglet.evaluate(
        "document.querySelectorAll('.fondDeDialogue,.remplacantBulle,.toast').forEach(e => e.remove()); Panneaux.fermer('remp'); try { localStorage.removeItem(Navigation.CLE); } catch {} Navigation.appliquer(); afficherVue('journee'); document.activeElement?.blur()"
    )
    await onglet.wait_for_timeout(300)
    return onglet, errs


FERMER = "[...document.querySelectorAll('.panel[id^=panneau-]')].forEach(p => { try { Panneaux.fermer(cleDuPanneau(p)); } catch {} }), 0"
ALPHA = "(s => { const m = getComputedStyle(document.querySelector(s)).backgroundColor.match(/[\\d.]+/g); return m.length > 3 ? +m[3] : 1; })"


async def pdf(onglet, nom):
    """Vérifie le lecteur PDF zoomé : un document en paysage plus large que sa fenêtre se parcourt jusqu'à ses deux bords et se glisse à la main."""
    evaluer = onglet.evaluate
    await evaluer(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'paysage.pdf', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type:'application/pdf'})});
      window._f = Object.values(FenDoc.fenetres).find(f => f.documentOuvert.nom === 'paysage.pdf'); }""",
        base64.b64encode(pdf_pages(3, 842, 595)).decode(),
    )
    await onglet.wait_for_function("_f.pdf && document.querySelector('.fenetreDocumentPdf canvas')", timeout=10000)
    # quatre clics sur « + » : le document en paysage devient plus large que sa fenêtre
    for _ in range(4):
        await onglet.click('[data-commande-document="plus"]')
        await onglet.wait_for_timeout(450)
    resultat = await evaluer(
        """(() => { const b = document.querySelector('.fenetreDocumentPdf'), c = b.querySelector('canvas'); const milieu = b.scrollLeft;
      b.scrollLeft = 0; const g = c.getBoundingClientRect().left - b.getBoundingClientRect().left;
      b.scrollLeft = b.scrollWidth; const d = b.getBoundingClientRect().right - c.getBoundingClientRect().right;
      b.scrollLeft = milieu; return {large: b.scrollWidth > b.clientWidth * 1.5, gauche: Math.round(g), droite: Math.round(d), centre: milieu > 0, main: b.classList.contains('panoramique')}; })()"""
    )
    verifier(
        resultat["large"]
        and resultat["gauche"] >= 0
        and resultat["droite"] >= 0
        and resultat["centre"]
        and resultat["main"],
        f"{nom} PDF paysage zoomé : bords atteignables, centré, main : {resultat}",
    )
    centre = await evaluer(
        "(() => { const r = document.querySelector('.fenetreDocumentPdf').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"
    )
    await evaluer(
        "document.querySelector('.fenetreDocumentPdf').scrollLeft = 300, document.querySelector('.fenetreDocumentPdf').scrollTop = 200, 0"
    )
    await onglet.mouse.move(*centre)
    await onglet.mouse.down()
    await onglet.mouse.move(centre[0] + 120, centre[1] + 50, steps=6)
    await onglet.mouse.up()
    await onglet.wait_for_timeout(200)
    resultat = await evaluer(
        "({l: document.querySelector('.fenetreDocumentPdf').scrollLeft, t: document.querySelector('.fenetreDocumentPdf').scrollTop})"
    )
    verifier(
        abs(resultat["l"] - 180) <= 3 and abs(resultat["t"] - 150) <= 3,
        f"{nom} PDF glissé à la main dans les deux sens : {resultat}",
    )
    await evaluer("Object.values(FenDoc.fenetres).forEach(f => Panneaux.fermer(f.id)), 0")


async def numeration(onglet, nom):
    """Vérifie que « Faire un paquet » et « Casser » s'appliquent aux pièces déjà sélectionnées dans le tableau de numération."""
    evaluer = onglet.evaluate
    await evaluer("afficherVue('tab'); Tableau.regler(x => x.type = 'maths'); Tableau.rendre(), 0")
    await onglet.wait_for_timeout(700)
    await evaluer(
        "(() => { const p = Store.get('prefs'); p.dockEpingle = true; Store.set('prefs', p); Tableau.outils(); })()"
    )
    await onglet.wait_for_timeout(300)
    await evaluer("document.querySelector('#vueDesTableaux .boutonsSegmentes [data-niv=d]')?.click(), 0")
    await onglet.wait_for_timeout(400)
    await evaluer("Tableau.regler(x => x.maths.cacheNombre = false); Tableau.majCache(); Tableau.poserNombre(23), 0")
    await onglet.wait_for_timeout(400)
    for _ in range(8):
        await evaluer("Tableau.pasRang('u', 1)")
    await onglet.wait_for_timeout(300)
    COMPTES = "[document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=d]').length, document.querySelectorAll('#surfaceDuTableau .pieceManipulable[data-rang-piece=u]').length, Tableau.nombre()]"
    verifier(await evaluer(COMPTES) == [2, 11, 31], f"{nom} départ 2 dizaines et 11 unités : {await evaluer(COMPTES)}")
    # 10 unités sélectionnées, puis « Faire un paquet » : le paquet se fait, sans prendre l'outil
    await evaluer(
        "Manip.viderSel(); Manip.etat().items.filter(i => i.rang === 'u').slice(0, 10).forEach(i => Manip.choisis.add(i.id)); Manip.rendre(document.querySelector('#surfaceDuTableau .tableauNumerationZone')), 0"
    )
    await onglet.click("#acPaquet")
    await onglet.wait_for_timeout(800)
    verifier(
        await evaluer(COMPTES) == [3, 1, 31] and await evaluer("Manip.mode") is None,
        f"{nom} paquet de la sélection : {await evaluer(COMPTES)}, outil {await evaluer('Manip.mode')}",
    )
    # 2 unités sélectionnées : panneau « Attention », rien ne change
    await evaluer(
        "Manip.viderSel(); Tableau.pasRang('u', 1); Manip.etat().items.filter(i => i.rang === 'u').slice(0, 2).forEach(i => Manip.choisis.add(i.id)), 0"
    )
    await onglet.wait_for_timeout(300)
    await onglet.click("#acPaquet")
    await onglet.wait_for_timeout(500)
    annonce = await evaluer("document.querySelector('#surfaceDuTableau .manipulationAnnonce')?.textContent || ''")
    verifier(
        "Attention" in annonce and await evaluer(COMPTES) == [3, 2, 32] and await evaluer("Manip.mode") is None,
        f"{nom} sélection de 2 unités : attention, rien ne change ({await evaluer(COMPTES)}, {annonce[:40]!r})",
    )
    # 2 dizaines sélectionnées, puis « Casser » : toutes deux cassées
    await evaluer(
        "Manip.viderSel(); Manip.etat().items.filter(i => i.rang === 'd').slice(0, 2).forEach(i => Manip.choisis.add(i.id)), 0"
    )
    await onglet.click("#acCasser")
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer(COMPTES) == [1, 22, 32] and await evaluer("Manip.mode") is None,
        f"{nom} casser la sélection : {await evaluer(COMPTES)}",
    )
    # une seule unité sélectionnée (celle qu'on vient de déplacer) : l'outil est pris, comme avant
    await evaluer("Manip.viderSel(); Manip.choisis.add(Manip.etat().items.find(i => i.rang === 'u').id), 0")
    await onglet.click("#acPaquet")
    await onglet.wait_for_timeout(300)
    verifier(await evaluer("Manip.mode") == "paquet", f"{nom} un seul élément sélectionné : l'outil Paquet est pris")
    await onglet.click("#acPaquet")
    await onglet.wait_for_timeout(200)
    await evaluer("Manip.viderSel(); Manip.choisis.add(Manip.etat().items.find(i => i.rang === 'u').id), 0")
    await onglet.click("#acCasser")
    await onglet.wait_for_timeout(300)
    verifier(await evaluer("Manip.mode") == "casser", f"{nom} une unité sélectionnée : l'outil Casser est pris")
    await onglet.click("#acCasser")
    await evaluer("afficherVue('journee'), 0")


async def dock(onglet, nom, remp):
    """Vérifie les boutons du dock : leur ordre, leur lecteur audio et leur place selon l'édition."""
    evaluer = onglet.evaluate
    resultat = await evaluer(
        """({noms: [...document.querySelectorAll('#side .boutonLateral')].filter(e => e.getClientRects().length).map(e => e.dataset.nom),
      lecteur: document.querySelector('#side .lecteurAudio') ? "présent" : "none", ordre: (() => { const l = [...document.querySelectorAll('#side > *')]; return l.indexOf(document.querySelector('#side [data-act=ecran]')) > l.indexOf(document.querySelector('#side .sideMilieu')); })()})"""
    )
    attendu = (
        ["Accueil", "Rituels", "Tableaux", "Explorer", "Élèves"]
        + ([] if remp else ["Atelier", "Préparer", "Résultats"])
        + ["Plein écran", "Réglages"]
    )  # dock du 14 novembre 2026 : Outils dans Explorer, plein écran après le filet
    verifier(
        resultat["noms"] == attendu and resultat["lecteur"] == "none" and resultat["ordre"],
        f"{nom} dock hors de l'application (Explorer, plein écran ; plus de lecteur audio) : {resultat}",
    )
    await evaluer("Applis.ouvrir(), 0")
    await onglet.wait_for_timeout(900)
    resultat = await evaluer(
        "({titre: document.querySelector('#applis .explorerTitre')?.textContent, ong: [...document.querySelectorAll('#appliOnglets [data-onglet-applis]')].map(b => b.textContent.trim())})"
    )
    verifier(
        resultat == {"titre": "Explorer", "ong": ["Marque-pages", "Applis", "Outils", "Sites web", "Documents"]},
        f"{nom} Explorer : Applis dans toutes les versions, plus de Store ni d'onglet Fonctions, marque-pages en tête : {resultat}",
    )  # 20 novembre 2026 : applis intégrées
    await evaluer("Applis.fermer(), 0")
    await onglet.wait_for_timeout(300)


async def edition(navigateur):
    """Édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page est toujours celle de la classe, quoi que disent
    l'adresse, le nom du fichier ou un ancien choix retenu ; « Je suis remplaçant·e » ouvre le mode remplaçant DE LA
    CLASSE (pas de choix d'édition) ; les données d'une ancienne édition remplaçant (« glremp… ») ne sont pas touchées.
    """
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
    onglet = await contexte.new_page()
    errs = []
    evaluer = onglet.evaluate
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(url() + "?t=2026-11-05T09:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    verifier(
        await evaluer("[EDITION, PREFIXE_DES_CLES, document.title, REMPLACANT_DISPONIBLE]")
        == ["classe", "glacis", "Glacis – Ma classe", False],
        f"page de la classe : {await evaluer('[EDITION, PREFIXE_DES_CLES, document.title]')}",
    )
    # ancien choix retenu et ancienne donnée d'édition remplaçant : ignorés, gardés
    await evaluer("localStorage.setItem(Edition.cle(), 'remplacant'); localStorage.setItem('glremp:essai', '1'), 0")
    await onglet.goto(url() + "?remplacant&t=2026-11-05T09:20")
    await onglet.wait_for_function("document.querySelector('#btnStart').onclick !== null")
    verifier(
        await evaluer("[EDITION, PREFIXE_DES_CLES, localStorage.getItem('glremp:essai')]") == ["classe", "glacis", "1"],
        f"?remplacant et ancien choix ignorés, données gardées : {await evaluer('[EDITION, PREFIXE_DES_CLES]')}",
    )
    # « Je suis remplaçant·e » : directement le mode remplaçant de la classe
    await onglet.click("#btnStartRemp")
    await onglet.wait_for_timeout(900)
    verifier(
        await evaluer(
            "[document.querySelectorAll('.editionChoix').length, Remplacant.actif, !!document.querySelector('#panneau-remp')]"
        )
        == [0, True, True],
        "« Je suis remplaçant·e » : mode remplaçant de la classe, sans choix d'édition",
    )
    verifier(not errs, f"erreurs JavaScript (édition) : {errs}")
    await contexte.close()


async def preparer_les_seances(nom, onglet):
    """Prépare la Journée avec ses séances et pièces jointes et en lit l'état."""
    evaluer = onglet.evaluate
    await evaluer("(async () => { await Dossier.brancher(await navigator.storage.getDirectory()); })()")
    await onglet.wait_for_timeout(800)
    # une séance de tableau et une séance des rituels, enregistrées comme le fait le menu « Séances »
    await evaluer("""(async () => {
      afficherVue('tab'); Tableau.regler(x => x.type = 'maths'); Tableau.rendre(); await new Promise(r => setTimeout(r, 400));
      await Store.ecrire('documents/tableaux/Dizaines du jeudi.tableau.json', JSON.stringify({...PagesTab.donnees(), nom:'Dizaines du jeudi'}));
      PagesTab.ecrireListe([{id:'pEssai', nom:'Dizaines du jeudi', couleur:'#2a8f51', type:'maths', fichier:'Dizaines du jeudi.tableau.json'}]);
      afficherVue('rit'); await new Promise(r => setTimeout(r, 500));
      const d = {...RitSeances.donnees(), nom:'Rituels de la semaine', couleur:'#d23b3b'}; await Store.ecrire(RitSeances.chemin('rEssai.rituels.json'), JSON.stringify(d));
      RitSeances.ecrireListe([{id:'rEssai', fichier:'rEssai.rituels.json', nom:'Rituels de la semaine', couleur:'#d23b3b', niveau:d.niveau}]);
      Tableau.regler(x => x.type = 'blanc'); afficherVue('journee'); })()""")
    # Préparer › Le jour : « Séance » dans les documents joints de l'activité en cours, choisie dans la liste
    await evaluer("Preparer.ouvrir('jour'), 0")
    await onglet.wait_for_timeout(900)
    i = await evaluer("etatJournee().i")
    await evaluer(
        f"document.querySelector('#apresClassePreparation .ligneJour.ligneDePreparation[data-rang-ligne=\"{i}\"] [data-ressource-joindre=seance]').click(), 0"
    )
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(
        "[...document.querySelectorAll('.seancesLieesListe .ligneDeMenu')].map(b => b.textContent.trim())"
    )
    verifier(resultat == ["Dizaines du jeudi", "Rituels de la semaine"], f"{nom} choix des séances à lier : {resultat}")
    await evaluer(
        "[...document.querySelectorAll('.seancesLieesListe .ligneDeMenu')].find(b => b.textContent.includes('Dizaines')).click(), 0"
    )
    await onglet.wait_for_timeout(500)
    resultat = await evaluer(f"(planComplet(maintenant())[{i}].ressources || []).map(x => [x.type, x.outil, x.nom])")
    verifier(
        resultat == [["seance", "tableau", "Dizaines du jeudi"]],
        f"{nom} séance liée enregistrée dans le jour : {resultat}",
    )
    # la séance des rituels sur la dernière activité de la journée (bas de la liste)
    await evaluer(
        """(() => { const dj = maintenant(), plan = structuredClone(planComplet(dj)), k = plan.length - 1;
      plan[k].ressources = [{type:'seance', outil:'rituels', id:'rEssai', fichier:'rEssai.rituels.json', nom:'Rituels de la semaine', couleur:'#d23b3b'}]; Ressources.enregistrer(dj, plan); })()"""
    )
    await evaluer("montrerJournee(), 0")
    await onglet.wait_for_timeout(700)
    # « En ce moment » : la séance de l'activité en cours, ouverte d'un clic
    verifier(
        await evaluer(
            "[...document.querySelectorAll('#ressourcesMaintenant .nowRess button')].map(b => b.textContent.trim())"
        )
        == ["Dizaines du jeudi"],
        f"{nom} séance liée dans « En ce moment »",
    )
    await evaluer("document.querySelector('#ressourcesMaintenant .nowRess button').click(), 0")
    await onglet.wait_for_timeout(900)
    verifier(
        await evaluer("[vue, Tableau.prefs().type]") == ["tab", "maths"],
        f"{nom} « En ce moment » ouvre le tableau enregistré : {await evaluer('[vue, Tableau.prefs().type]')}",
    )
    await evaluer("Tableau.regler(x => x.type = 'blanc'); montrerJournee(), 0")
    await onglet.wait_for_timeout(700)
    return evaluer, resultat


async def verifier_boutons_des_pieces_jointes(onglet, nom, evaluer, resultat):
    """Vérifie le bouton au bout des lignes qui ont des pièces jointes et la place de la liste."""
    # widget « Journée » : bouton au bout des lignes qui ont des pièces jointes ; liste dessous, ou dessus en bas de l'écran
    avec_bouton = "[...document.querySelectorAll('#rows .celluleDeLaJournee')].filter(cellule => cellule.querySelector('.boutonPiecesJointes')).length"
    verifier(
        await evaluer(avec_bouton) == 1, f"{nom} le matin, un seul bouton de pièces jointes, à l'activité en cours"
    )
    await onglet.locator("#rows .enCours .boutonPiecesJointes").click()
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        "(() => { const p = document.querySelector('#listePiecesJointes'), b = document.querySelector('#rows .enCours .boutonPiecesJointes').getBoundingClientRect(), x = p.getBoundingClientRect(); return {ouvert: p.matches(':popover-open'), cote: p.dataset.cote, n: p.querySelectorAll('.ligneDeMenu').length, colle: x.top >= b.bottom - 1, ecran: x.left >= 0 && x.right <= innerWidth && x.top >= 0 && x.bottom <= innerHeight}; })()"
    )
    verifier(
        resultat["ouvert"]
        and resultat["cote"] == "dessous"
        and resultat["n"] == 1
        and resultat["colle"]
        and resultat["ecran"],
        f"{nom} liste des pièces jointes sous la ligne : {resultat}",
    )
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(200)
    await onglet.locator("#rows .autreDemiJournee").click()
    verifier(await evaluer(avec_bouton) == 1, f"{nom} l'après-midi, un bouton, à la dernière activité")
    await evaluer("[...document.querySelectorAll('#rows .rangeeDeLaJournee')].at(-1).scrollIntoView({block:'end'}), 0")
    await onglet.wait_for_timeout(200)
    await onglet.locator("#rows .boutonPiecesJointes").last.click()
    await onglet.wait_for_timeout(400)
    resultat = await evaluer(
        "(() => { const p = document.querySelector('#listePiecesJointes'), b = [...document.querySelectorAll('#rows .boutonPiecesJointes')].at(-1).getBoundingClientRect(), x = p.getBoundingClientRect(); return {cote: p.dataset.cote, place: innerHeight - b.bottom, haut: Math.round(x.height), au_dessus: x.bottom <= b.top + 1, ecran: x.top >= 0 && x.bottom <= innerHeight}; })()"
    )
    attendu = "dessus" if resultat["place"] < resultat["haut"] + 14 else "dessous"
    verifier(
        resultat["cote"] == attendu and resultat["ecran"] and (resultat["au_dessus"] or attendu == "dessous"),
        f"{nom} liste de la dernière ligne ({attendu} attendu) : {resultat}",
    )
    await onglet.locator("#listePiecesJointes .ligneDeMenu[data-type-ressource=seance]").click()
    await onglet.wait_for_timeout(1200)
    verifier(
        await evaluer("vue") == "rit", f"{nom} la séance des rituels s'ouvre dans les Rituels : {await evaluer('vue')}"
    )
    await evaluer("montrerJournee(), 0")
    await onglet.wait_for_timeout(300)


async def seances(onglet, nom):
    """Vérifie le widget Journée : bouton des pièces jointes au bout des lignes, liste dessous ou dessus."""
    evaluer, resultat = await preparer_les_seances(nom, onglet)
    await verifier_boutons_des_pieces_jointes(onglet, nom, evaluer, resultat)


async def calendrier(navigateur):
    """Le calendrier suit l'année scolaire de la date ; 2027-2028 d'après l'arrêté publié au Journal officiel du 23 juillet 2026."""
    cas = [
        ("2026-11-05T09:20", "2026-2027", True, None),
        ("2027-09-02T09:00", "2027-2028", True, None),
        ("2027-11-08T09:00", "2027-2028", True, None),
        ("2028-02-14T09:00", "2027-2028", False, "Vacances d'hiver"),
        ("2028-04-14T09:00", "2027-2028", False, "Vendredi saint"),
        ("2028-05-26T09:00", "2027-2028", False, "Pont de l'Ascension"),
        ("2028-07-04T09:00", "2027-2028", True, None),
        ("2028-07-06T09:00", "2027-2028", False, "Vacances d'été"),
    ]
    contexte = await navigateur.new_context()
    onglet = await contexte.new_page()
    errs = []
    onglet.on("pageerror", lambda e: errs.append(str(e)))
    await onglet.goto(url() + "?t=2026-11-05T09:20")
    await onglet.wait_for_function("typeof Calendrier !== 'undefined'")
    await onglet.evaluate("Calendrier.modifier(new Date(2026, 10, 6), j => { j.note = 'année précédente'; }), 0")
    for moment, annee, ecole, lib in cas:
        await onglet.goto(url() + "?t=" + moment)
        await onglet.wait_for_function("typeof Calendrier !== 'undefined'")
        resultat = await onglet.evaluate(
            "(() => { const d = maintenant(); return [Calendrier.data().annee, CHEMINS.cal, Calendrier.estEcole(d), Calendrier.defaut(d).libelle || null, Object.keys(Calendrier.data().jours).length]; })()"
        )
        verifier(
            resultat[0] == annee
            and resultat[1] == f"calendrier/calendrier-{annee}.json"
            and resultat[2] == ecole
            and resultat[3] == lib,
            f"calendrier au {moment} : {resultat}",
        )
        if annee == "2027-2028":
            verifier(
                resultat[4] == 0, f"les jours marqués de l'année précédente ne passent pas à la suivante : {resultat}"
            )
    verifier(not errs, f"erreurs JavaScript (calendrier) : {errs}")
    await contexte.close()


async def symboles(onglet, nom):
    """Boutons sans texte : plus de symbole typographique (✕ ✎ ↑ ↓ ← →) mais un pictogramme dessiné (Structure d'école, Résultats)."""
    evaluer = onglet.evaluate
    for outil in ["structure", "compteurs", "graphisme"]:
        await evaluer(f"Preparer.ouvrir('{outil}'), 0")
        await onglet.wait_for_timeout(700)
        resultat = await evaluer(
            "[...document.querySelectorAll('#vuePreparer button')].filter(b => b.getClientRects().length && /^[✕×✎↑↓←→↻↺⏮⏭]$/.test(b.textContent.trim())).map(b => b.title || b.textContent)"
        )
        verifier(not resultat, f"{nom} {outil} : boutons à symbole typographique : {resultat}")
    await evaluer("afficherVue('journee'), 0")


async def classe(navigateur, largeur, hauteur):
    """Joue tous les contrôles d'ergonomie de la classe à la taille d'écran donnée et rend les erreurs."""
    onglet, errs = await page(navigateur, largeur, hauteur)
    nom = f"{largeur}x{hauteur}"
    await pdf(onglet, nom)
    await numeration(onglet, nom)
    await dock(onglet, nom, False)
    await seances(onglet, nom)
    await symboles(onglet, nom)
    await onglet.context.close()
    return errs


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


async def main():
    """Joue le scénario aux deux tailles d'écran, puis l'édition et le calendrier, et dit les erreurs restantes."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        for largeur, hauteur in [(1920, 1080), (1366, 768)]:
            errs += await classe(navigateur, largeur, hauteur)
        await edition(navigateur)
        await calendrier(navigateur)
        await navigateur.close()
        print("erreurs:", errs or "aucune")


asyncio.run(main())
