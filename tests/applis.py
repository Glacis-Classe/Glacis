"""« Explorer » (« Applis » avant le 12 novembre 2026), dans l'application Windows simulée : panneau aux onglets
Applis (applis et fonctions) · Outils · Sites web · Documents (plus de Store ni d'onglet Fonctions depuis le 20 novembre 2026) ; appli intégrée (Échecs) et applis lues dans « Glacis/Applis » (dossier avec appli.json, page
seule, dossier sans page ignoré) ; outils, sites, documents et leurs dossiers ; recherche dans tous les onglets ;
réglages (Documents éteint, dossier « Lecture » ajouté en onglet, appli masquée) gardés dans les préférences du
dossier ; dernier onglet retenu ; appli lancée dans la vue « appli » (navigation repliée) ; PONT : l'appli écrit,
lit, liste et supprime dans « Applis/<appli>/donnees/ », chemin « .. » refusé, messages d'une autre page ignorés ;
retour au panneau demandé par l'appli ; Quitter ; ajout d'une page HTML (rappel sur l'auteur, renoncer, Internet fermé
sauf réponse) ; adresse propre à chaque appli, demandée à l'application ; animations jouées sans erreur à
1920 × 1080, mouvement réduit à 1366 × 768 ; navigateur et édition Remplaçant : « Explorer » dans le dock, avec l'onglet
Applis et ses applis intégrées."""

import asyncio, base64, urllib.parse
from playwright.async_api import async_playwright
from commun import url, lancer, RACINE

PONT = (
    (RACINE / "src" / "applis" / "pont-applis.js").read_text(encoding="utf-8").replace("</script", "<\\/script")
)  # copié dans la page d'essai

FAUX_TAURI = r"""
(() => {
  const etat = (() => { try { return JSON.parse(window.name) || {}; } catch { return {}; } })();
  const fs = etat.fs ||= {}, garder = () => { window.name = JSON.stringify(etat); };
  const b64 = u8 => { let s = ""; for (const x of u8) s += String.fromCharCode(x); return btoa(s); };
  const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  if (!fs["C:/Drive/Glacis"]) { fs["C:/Drive/Glacis"] = {d:1}; garder(); }
  const enfants = c => Object.keys(fs).filter(k => k.startsWith(c + "/") && !k.slice(c.length + 1).includes("/"));
  window.__TAURI__ = {core:{invoke: async (cmd, a, o) => {
    switch (cmd){
      case "choisir_dossier": etat.retenu = "C:/Drive/Glacis"; garder(); return etat.retenu;
      case "dossier_retenu": return etat.retenu || null;
      case "infos": { const e = fs[a.chemin]; return e ? {dossier:!!e.d, taille:e.f ? u8(e.f).length : 0, modif:1730000000000} : null; }
      case "lister": if (!fs[a.chemin]?.d) throw "dossier introuvable"; return enfants(a.chemin).map(k => ({nom:k.slice(a.chemin.length + 1), dossier:!!fs[k].d}));
      case "lire": { const e = fs[a.chemin]; if (!e || e.d) throw "fichier introuvable"; return u8(e.f).buffer; }
      case "ecrire": { const c = decodeURIComponent(o.headers.chemin); fs[c] = {f:b64(a)}; garder(); return null; }
      case "creer_dossier": fs[a.chemin] = {d:1}; garder(); return null;
      case "supprimer": for (const k of Object.keys(fs)) if (k === a.chemin || (a.recursif && k.startsWith(a.chemin + "/"))) delete fs[k]; garder(); return null;
      case "plein_ecran": return false;
      case "ouvrir_site": case "ouvrir_url": return null;
      default: throw "commande inconnue " + cmd;
    }}}};
})();
"""

# Une appli posée à la main s'ouvre à l'adresse que l'application sert (« http://appli.localhost/… » sous Windows), jamais
# depuis la page : la politique de contenu de Glacis n'y laisserait pas passer ses scripts.
WINDOWS = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
)
PROTOCOLE = """(({ core }) => {
  const commande = core.invoke;
  core.convertFileSrc = chemin => chemin;
  core.invoke = async (nom, ...suite) => (nom === "origine_appli" ? "http://appli.localhost" : commande(nom, ...suite));
})(window.__TAURI__);"""


async def servir_les_applis(route):
    """Rend un fichier du dossier « Applis » du faux disque, comme l'application le fait pour http://appli.localhost."""
    chemin = "C:/Drive/Glacis/Applis" + urllib.parse.unquote(urllib.parse.urlsplit(route.request.url).path)
    page = route.request.frame.page
    contenu = await page.evaluate("chemin => JSON.parse(window.name).fs[chemin]?.f ?? null", chemin)
    if contenu is None:
        await route.fulfill(status=404, body="")
    else:
        await route.fulfill(status=200, content_type="text/html; charset=utf-8", body=base64.b64decode(contenu))


APPLI = """<!doctype html><meta charset="utf-8"><title>Essai</title><script>@@PONT@@</script>
<script>
(async () => { const r = {}; try {
  r.pret = await MaClasse.pret; r.appli = MaClasse.appli;
  r.ecrit = await MaClasse.ecrireJSON("progres.json", {son:"ou", etoiles:3});
  r.voix = await MaClasse.ecrire("voix/a.txt", new Blob(["bonjour"]));
  r.lu = await MaClasse.lireJSON("progres.json");
  r.octets = new Uint8Array(await MaClasse.lireOctets("voix/a.txt")).length;
  r.liste = await MaClasse.lister(); r.listeVoix = await MaClasse.lister("voix");
  r.absent = await MaClasse.lire("rien.json");
  try { await MaClasse.ecrire("../vol.txt", "x"); r.sortie = "accepté"; } catch (e) { r.sortie = e.message; }
  r.supp = await MaClasse.supprimer("voix/b.txt");
} catch (e) { r.erreur = String(e); } window.__res = r; })();
</script><body><h1>Appli d'essai</h1>""".replace("@@PONT@@", PONT)

PREPARER = """async ([appli]) => {
  const ecrire = async (chemin, texte) => { const parts = chemin.split("/"), nom = parts.pop(); let d = Store.dir;
    for (const p of parts) d = await d.getDirectoryHandle(p, {create:true});
    const h = await d.getFileHandle(nom, {create:true}), w = await h.createWritable(); await w.write(texte); await w.close(); };
  await ecrire("Applis/petits-lecteurs/index.html", appli);
  await ecrire("Applis/petits-lecteurs/appli.json", JSON.stringify({nom:"Petits lecteurs", description:"Lecture en autonomie"}));
  await ecrire("Applis/jeu-des-sons.html", "<!doctype html><title>Jeu</title><p>jeu</p>");
  await ecrire("Applis/vide/notes.txt", "pas une appli");
  await ecrire("documents/racine.pdf", "%PDF-1.4");
  await ecrire("documents/Lecture/fiche du son ou.pdf", "%PDF-1.4");
  await ecrire("documents/Maths/compter.txt", "un deux trois");
  const p = Store.get("prefs"); p.liens = [{nom:"Lalilo", url:"https://lalilo.com/", barre:true}]; p.liensV = 1; Store.set("prefs", p);
}"""


async def demarrer(onglet, adresse):
    """Ouvre Glacis à l'adresse donnée, appuie sur « Commencer » et attend que l'écran soit prêt."""
    await onglet.goto(adresse + "?t=2026-11-05T10:20")
    await onglet.wait_for_function("document.querySelector('#btnStart')?.onclick !== null")
    await onglet.click("#btnStart")
    await onglet.locator("#start").wait_for(state="hidden")
    await onglet.wait_for_timeout(1000)
    await onglet.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")


async def noms(onglet):
    """Lit les noms des applis affichées (sans les fonctions de Glacis rangées après elles)."""
    # les applis seulement : depuis le 20 novembre 2026, l'onglet Applis montre aussi, après elles, les fonctions de Glacis (Élèves, Préparer…)
    return await onglet.evaluate(
        "[...document.querySelectorAll('#explorerContenu .appliTuile')].filter(t => !String(Applis.items[+t.dataset.tuileNumero]?.cle || '').startsWith('f:')).map(t => t.querySelector('.explorerNom').textContent)"
    )


async def onglets(onglet):
    return await onglet.evaluate(
        "[...document.querySelectorAll('#appliOnglets [data-onglet-applis]')].map(x => x.textContent.trim())"
    )


async def fichiers(onglet):
    return await onglet.evaluate(
        "Object.keys(JSON.parse(window.name).fs).filter(k => k.includes('/Applis/')).map(k => k.replace('C:/Drive/Glacis/', '')).sort()"
    )


async def ouvrir_les_applis(taille, reduit, navigateur):
    """Ouvre Glacis, le panneau Applis, et vérifie l'onglet des applis de départ."""
    contexte = await navigateur.new_context(
        viewport=taille, reduced_motion="reduce" if reduit else "no-preference", user_agent=WINDOWS
    )
    await contexte.add_init_script(FAUX_TAURI + PROTOCOLE)
    await contexte.route("http://appli.localhost/**", servir_les_applis)
    await contexte.route(
        "https://lalilo.com/**", lambda route: route.fulfill(status=200, content_type="text/html", body="<p>site</p>")
    )  # sans réseau
    await contexte.route(
        "https://glacis-classe.fr/**",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body='{"version":"0.0.1","platforms":{}}',
        ),
    )
    onglet = await contexte.new_page()
    erreurs = []
    onglet.on("pageerror", lambda e: erreurs.append(str(e)))
    onglet.on(
        "console", lambda message: erreurs.append("Console : " + message.text) if message.type == "error" else None
    )
    await demarrer(onglet, url())
    assert await onglet.evaluate("Dossier.choisir()") is True
    await onglet.wait_for_timeout(600)
    await onglet.evaluate(PREPARER, [APPLI])
    await onglet.wait_for_timeout(900)
    attente = 200 if reduit else 700
    # ----- bouton de la navigation, visible dans l'application
    btn = onglet.locator('#side .boutonLateral[data-act="applis"]')
    assert await btn.is_visible(), "bouton Applis dans l'application"
    await btn.click()
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate(
        "Applis.ouvert && document.querySelector('#applis').matches('.ouvert:not(.hidden)')"
    ), "panneau ouvert"
    assert await onglets(onglet) == ["Marque-pages", "Applis", "Outils", "Sites web", "Documents"], await onglets(
        onglet
    )
    assert await onglet.evaluate("document.activeElement?.id") == "appliRecherche", "recherche prête à la saisie"
    assert await noms(onglet) == [
        "Échecs",
        "Jeu des sons",
        "La dizaine cachée",
        "Labo des signes",
        "Les sons",
        "Petits lecteurs",
    ], f"applis (les applis intégrées et celles du dossier) : {await noms(onglet)}"
    await onglet.screenshot(path=f"applis-{taille['width']}.png")
    return contexte, onglet, erreurs, attente, btn


async def verifier_autres_onglets(onglet, attente):
    """Vérifie les onglets Outils, Sites et Documents et la recherche dans tous les onglets."""
    # ----- autres onglets
    await onglet.click("#appliOnglets [data-onglet-applis=outils]")
    await onglet.wait_for_timeout(attente)
    assert "Minuteur" in await noms(onglet), await noms(onglet)
    await onglet.click("#appliOnglets [data-onglet-applis=sites]")
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == ["Lalilo", "Nouveau site"], await noms(
        onglet
    )  # « Nouveau site » en dernier (14 novembre 2026)
    await onglet.click("#appliOnglets [data-onglet-applis=documents]")
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == ["Lecture", "Maths", "racine"], await noms(onglet)
    await onglet.locator("#explorerContenu .appliTuile", has_text="Lecture").click()
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == ["fiche du son ou"], await noms(onglet)
    assert (
        await onglet.evaluate(
            "document.querySelector('#explorerContenu .explorerCheminDossiers').textContent.replace(/\\s+/g, '')"
        )
        == "Documents›Lecture"
    )
    # ----- recherche dans tous les onglets
    trouves = "[...document.querySelectorAll('#explorerContenu .appliTuile')].map(t => t.querySelector('.explorerNom').textContent + ' / ' + (t.querySelector('.appliMarquePageEtiquette')?.textContent || ''))"
    await onglet.fill("#appliRecherche", "son")
    await onglet.wait_for_timeout(attente)
    resultat = await onglet.evaluate(trouves)
    # trouvé dans le nom d'abord (Applis puis Documents), puis seulement dans la description (Minuteur : « son »)
    assert resultat == [
        "Jeu des sons / Applis",
        "Les sons / Applis",
        "fiche du son ou / Documents",
        "Minuteur / Outils",
    ], f"recherche (noms et descriptions) : {resultat}"
    # mot par mot, dans n'importe quel ordre, sans accents ; un mot du milieu n'est pas exigé
    for recherche in ["jeu sons", "sons jeu", "JEU   des", "jéu son"]:
        await onglet.fill("#appliRecherche", recherche)
        await onglet.wait_for_timeout(attente)
        assert await onglet.evaluate(trouves) == ["Jeu des sons / Applis"], (
            f"recherche « {recherche} » : {await onglet.evaluate(trouves)}"
        )
    await onglet.fill("#appliRecherche", "son fiche")
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate(trouves) == ["fiche du son ou / Documents"], (
        "deux mots trouvés dans le nom d'un document"
    )
    await onglet.fill("#appliRecherche", "jeu fiche")
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate(trouves) == [], "chaque mot doit être trouvé"
    # Entrée ouvre Applis.items[0] : le premier du classement, pas le premier onglet
    await onglet.fill("#appliRecherche", "son")
    await onglet.wait_for_timeout(attente)
    assert (await onglet.evaluate("Applis.items.map(x => x.nom)"))[:3] == [
        "Jeu des sons",
        "Les sons",
        "fiche du son ou",
    ], "ordre suivi par Entrée"
    return trouves, resultat


async def verifier_assistant_reconnait_applis(onglet, attente, trouves, resultat):
    """Vérifie que l'assistant reconnaît le panneau Applis ouvert et propose la bonne aide."""
    # l'assistant reconnaît le panneau Applis ouvert
    assert await onglet.evaluate("AideAssistant.contexte()") == {
        "cle": "applis",
        "nom": "Explorer",
    }, "contexte : panneau Explorer"
    await onglet.fill("#appliRecherche", "fiche")
    await onglet.wait_for_timeout(attente)
    # le nom d'abord (document d'un sous-dossier), puis la description (Préparer : « les fiches », fonction rangée dans l'onglet Applis depuis le 20 novembre 2026)
    assert await onglet.evaluate(trouves) == [
        "fiche du son ou / Documents",
        "Atelier / Applis",
        "Préparer / Applis",
    ], f"recherche dans les sous-dossiers : {await onglet.evaluate(trouves)}"
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(150)
    assert await onglet.evaluate("Applis.ouvert && Applis.requete === ''"), "Échap vide d'abord la recherche"
    # ----- réglages : Documents éteint, dossier « Lecture » en onglet, Petits lecteurs masquée puis remise
    await onglet.click("#explorerBoutonReglages")
    await onglet.wait_for_timeout(200)
    await onglet.locator('.explorerLigne:has([data-base="documents"])').click()
    await onglet.click("#explorerAjouterDossier")
    await onglet.wait_for_timeout(200)
    await onglet.locator("#explorerContenu [data-dossier-appli='Lecture']").click()
    await onglet.wait_for_timeout(200)
    await onglet.click("#explorerChoixValider")
    await onglet.wait_for_timeout(200)
    await onglet.locator('.explorerLigne:has([data-app="petits-lecteurs"])').click()
    await onglet.click("#explorerReglagesTermine")
    await onglet.wait_for_timeout(attente)
    assert await onglets(onglet) == ["Marque-pages", "Applis", "Outils", "Sites web", "Lecture"], await onglets(onglet)
    await onglet.click("#appliOnglets [data-onglet-applis=applis]")
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == [
        "Échecs",
        "Jeu des sons",
        "La dizaine cachée",
        "Labo des signes",
        "Les sons",
    ], f"appli masquée : {await noms(onglet)}"
    await onglet.click("#explorerBoutonReglages")
    await onglet.wait_for_timeout(200)
    await onglet.locator('.explorerLigne:has([data-app="petits-lecteurs"])').click()
    await onglet.click("#explorerReglagesTermine")
    await onglet.wait_for_timeout(attente)
    resultat = await onglet.evaluate("Store.get('prefs').applis")
    assert (
        resultat["base"] == {"documents": False}
        and resultat["dossiers"] == [{"chemin": ["Lecture"], "nom": "Lecture", "actif": True}]
        and resultat["masquees"] == []
    ), f"prefs.applis : {resultat}"
    await onglet.wait_for_timeout(1200)
    resultat = await onglet.evaluate(
        "(() => { const f = JSON.parse(window.name).fs, k = Object.keys(f).find(k => k.endsWith('reglages/preferences.json')); return new TextDecoder().decode(Uint8Array.from(atob(f[k].f), c => c.charCodeAt(0))).includes('\"dossiers\"'); })()"
    )
    assert resultat is True, "réglages écrits dans le dossier de la classe"
    return resultat


async def verifier_dernier_onglet_retenu(onglet, attente, btn):
    """Vérifie que le dernier onglet ouvert est retenu à la réouverture du panneau."""
    # ----- dernier onglet retenu
    await onglet.click("#appliOnglets [data-onglet-applis='d:Lecture']")
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == ["fiche du son ou"], await noms(onglet)
    await onglet.click("#appliFermer")
    # la fermeture animée (230 ms) peut finir tard sur une machine chargée (suite complète) : attendre l'état, 3 s au plus
    try:
        await onglet.wait_for_function(
            "document.querySelector('#applis').classList.contains('hidden') && !Applis.ouvert", timeout=3000
        )
    except Exception:
        pass
    assert await onglet.evaluate("document.querySelector('#applis').classList.contains('hidden') && !Applis.ouvert"), (
        "fermé"
    )
    await btn.click()
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate("[Applis.onglet, localStorage.getItem('glacis-applis-onglet')]") == [
        "d:Lecture",
        "d:Lecture",
    ]
    assert await onglet.evaluate(
        "[getComputedStyle(document.querySelector('#applis')).opacity, getComputedStyle(document.querySelector('.explorerPanneau')).opacity]"
    ) == ["1", "1"], "rouvert bien visible"
    # fermer puis rouvrir aussitôt (animation de fermeture interrompue) : le panneau reste visible
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(60)
    await btn.click()
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate(
        "[Applis.ouvert, getComputedStyle(document.querySelector('.explorerPanneau')).opacity, document.querySelector('#applis').classList.contains('hidden')]"
    ) == [True, "1", False], "réouverture rapide"


async def verifier_lancer_petits_lecteurs(onglet, attente, resultat):
    """Lance l'appli Petits lecteurs : vue « appli », navigation repliée, pont vers le disque."""
    # ----- lancer Petits lecteurs : vue « appli », navigation repliée, pont vers le disque
    await onglet.click("#appliOnglets [data-onglet-applis=applis]")
    await onglet.wait_for_timeout(attente)
    await onglet.locator("#explorerContenu .appliTuile", has_text="Petits lecteurs").click()
    await onglet.wait_for_timeout(attente + 300)
    assert await onglet.evaluate(
        "[vue, document.body.classList.contains('navRepliee'), !!document.querySelector('#appliCadre iframe'), Applis.ouvert]"
    ) == ["appli", True, True, False]
    # l'assistant nomme l'appli affichée (il annonçait « Journée »)
    assert await onglet.evaluate("AideAssistant.contexte()") == {
        "cle": "appli",
        "nom": "Petits lecteurs",
    }, "contexte : appli lancée"
    cadre = onglet.frames[-1]
    for _ in range(50):
        resultat = await cadre.evaluate("window.__res || null")
        if resultat:
            break
        await onglet.wait_for_timeout(100)
    assert resultat and not resultat.get("erreur"), f"pont : {resultat}"
    assert resultat["pret"] is True and resultat["appli"] == {
        "id": "petits-lecteurs",
        "nom": "Petits lecteurs",
    }, resultat
    assert (
        resultat["ecrit"] is True
        and resultat["voix"] is True
        and resultat["lu"] == {"son": "ou", "etoiles": 3}
        and resultat["octets"] == 7
    ), resultat
    assert resultat["liste"] == [
        {"nom": "progres.json", "dossier": False},
        {"nom": "voix", "dossier": True},
    ] and resultat["listeVoix"] == [{"nom": "a.txt", "dossier": False}], resultat
    assert resultat["absent"] is None and "refusé" in resultat["sortie"] and resultat["supp"] is False, resultat
    liste_fichiers = await fichiers(onglet)
    assert (
        "Applis/petits-lecteurs/donnees/progres.json" in liste_fichiers
        and "Applis/petits-lecteurs/donnees/voix/a.txt" in liste_fichiers
        and not any("vol.txt" in x for x in liste_fichiers)
    ), liste_fichiers
    # un message qui ne vient pas de la page de l'appli est ignoré
    await onglet.evaluate(
        "window.postMessage({pont:'ma-classe', n:1, op:'ecrire', chemin:'pirate.txt', contenu:'x'}, '*')"
    )
    await onglet.wait_for_timeout(400)
    assert not any("pirate" in x for x in await fichiers(onglet)), "message étranger ignoré"
    return cadre


async def ajouter_la_page(onglet, contenu, internet):
    """Choisit « Mon quiz.html » avec ce contenu ; `internet` : None (aucune case attendue), sinon l'état à lui donner."""
    page = RACINE / "tests" / "sorties" / "Mon quiz.html"
    page.write_text(contenu, encoding="utf-8")
    await onglet.set_input_files("#explorerChampPageHtml", str(page))
    fenetre = onglet.locator(".fenetreDialogue")
    await fenetre.wait_for()
    assert "dont vous connaissez l'auteur" in await fenetre.inner_text(), await fenetre.inner_text()
    case = fenetre.locator("#explorerAjoutInternet")
    assert await case.count() == (0 if internet is None else 1), "la case Internet seulement si la page cite un site"
    if internet is not None:
        assert "cdn.exemple.org" in await fenetre.inner_text() and not await case.is_checked(), "Internet non coché"
        await case.set_checked(internet)
    return fenetre


async def fiche_du_quiz(onglet):
    """Rend la fiche « appli.json » de « Mon quiz », ou None si elle n'existe pas."""
    return await onglet.evaluate(
        "(() => { const fs = JSON.parse(window.name).fs, k = Object.keys(fs).find(k => k.endsWith('Applis/Mon quiz/appli.json')); return k ? JSON.parse(atob(fs[k].f)) : null; })()"
    )


async def verifier_ajout_d_une_page(onglet):
    """Ajoute une page HTML : rappel sur l'auteur, renoncement, Internet fermé sauf réponse de l'enseignant."""
    page = "Applis/Mon quiz/Mon quiz.html"
    simple = "<!doctype html><title>Quiz</title><p>quiz</p><svg xmlns='https://www.w3.org/2000/svg'></svg>"
    en_ligne = simple + "<script src='https://cdn.exemple.org/x.js'></script>"
    fenetre = await ajouter_la_page(onglet, simple, None)
    await fenetre.locator("[data-annuler]").click()
    await onglet.wait_for_timeout(300)
    assert page not in await fichiers(onglet), "renoncer n'ajoute rien"
    # Internet permis, puis retiré en remplaçant : la fiche suit la dernière réponse
    for contenu, internet, attendue in (
        (simple, None, None),
        (en_ligne, True, {"internet": True}),
        (en_ligne, False, {}),
    ):
        fenetre = await ajouter_la_page(onglet, contenu, internet)
        await fenetre.locator("[data-ok]").click()
        await onglet.wait_for_timeout(500)
        assert page in await fichiers(onglet), await fichiers(onglet)
        assert await fiche_du_quiz(onglet) == attendue, f"{internet} : {await fiche_du_quiz(onglet)}"


async def verifier_adresse_de_l_appli(onglet):
    """Vérifie que l'adresse d'une appli est demandée à l'application, et que son refus arrive comme une erreur."""
    resultat = await onglet.evaluate(
        """async () => {
          const coeur = window.__TAURI__.core, avant = coeur.invoke, demandes = [];
          coeur.invoke = async (commande, arguments_, options) => {
            if (commande !== "origine_appli") return avant(commande, arguments_, options);
            demandes.push(arguments_.nom);
            if (arguments_.nom === "refusée") throw "nom trop long";
            return "http://appli.essai.localhost";
          };
          const adresse = await Applis.adresse({ id: "jeu d'été", dossier: "jeu d'été", entree: "page 1.html", nom: "Jeu" });
          const refus = await AppliBureau.urlAppli(["refusée"]).catch(erreur => erreur instanceof Error && erreur.message);
          coeur.invoke = avant;
          return { demandes, adresse, refus };
        }"""
    )
    assert resultat == {
        "demandes": ["jeu d'été", "refusée"],
        "adresse": {"url": "http://appli.essai.localhost/jeu%20d'%C3%A9t%C3%A9/page%201.html", "local": False},
        "refus": "nom trop long",
    }, resultat


async def verifier_retour_aux_applis(contexte, onglet, erreurs, attente, btn, cadre):
    """Vérifie que l'appli peut demander le retour aux applis, puis ferme la page."""
    # l'appli demande à revenir aux applis : le panneau s'ouvre, l'appli reste ouverte
    await cadre.evaluate("MaClasse.fermer()")
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate("[Applis.ouvert, !!document.querySelector('#appliCadre iframe')]") == [True, True]
    await onglet.keyboard.press("Escape")
    await onglet.wait_for_timeout(attente)
    # bord à bord puis Quitter
    await onglet.click("#appliBarreBordABord")
    assert await onglet.evaluate("document.body.classList.contains('focus')")
    assert (
        await onglet.locator("#appliFlottantQuitter").is_visible()
        and not await onglet.locator("#appliBarreQuitter").is_visible()
    ), "bord à bord : la capsule à côté de l'heure remplace la barre de menus"
    await onglet.click("#appliFlottantQuitter")
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate(
        "[vue, !!document.querySelector('#appliCadre iframe'), Applis.scene, document.body.classList.contains('focus')]"
    ) == ["journee", False, None, False]
    # ----- ajouter une page HTML
    await btn.click()
    await onglet.wait_for_timeout(attente)
    await onglet.click("#explorerBoutonReglages")
    await onglet.wait_for_timeout(200)
    await verifier_ajout_d_une_page(onglet)
    await onglet.click("#explorerReglagesTermine")
    await onglet.wait_for_timeout(attente)
    assert await noms(onglet) == [
        "Échecs",
        "Jeu des sons",
        "La dizaine cachée",
        "Labo des signes",
        "Les sons",
        "Mon quiz",
        "Petits lecteurs",
    ], await noms(onglet)
    # un site s'ouvre et ferme le panneau
    await onglet.click("#appliOnglets [data-onglet-applis=sites]")
    await onglet.wait_for_timeout(attente)
    await onglet.locator("#explorerContenu .appliTuile", has_text="Lalilo").click()
    await onglet.wait_for_timeout(attente)
    assert await onglet.evaluate("[vue, Applis.ouvert]") == ["site", False]
    assert not erreurs, erreurs
    await contexte.close()


async def bureau(navigateur, taille, reduit):
    """Parcourt l'écran Applis : onglets, recherche, reconnaissance par l'assistant, lancement d'une appli, pont vers le disque et retour aux applis."""
    contexte, onglet, erreurs, attente, btn = await ouvrir_les_applis(taille, reduit, navigateur)
    trouves, resultat = await verifier_autres_onglets(onglet, attente)
    resultat = await verifier_assistant_reconnait_applis(onglet, attente, trouves, resultat)
    await verifier_dernier_onglet_retenu(onglet, attente, btn)
    cadre = await verifier_lancer_petits_lecteurs(onglet, attente, resultat)
    await verifier_adresse_de_l_appli(onglet)
    await verifier_retour_aux_applis(contexte, onglet, erreurs, attente, btn, cadre)


async def main():
    """Lance le navigateur et joue le scénario des applis aux deux tailles d'écran, puis sur le navigateur seul."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            await bureau(navigateur, {"width": 1920, "height": 1080}, False)
            await bureau(navigateur, {"width": 1366, "height": 768}, True)
            # ----- navigateur et édition Remplaçant : « Explorer » est là, avec l'onglet Applis (applis intégrées, 20 novembre 2026)
            for adresse in (
                url(),
            ):  # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
                contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768})
                onglet = await contexte.new_page()
                erreurs = []
                onglet.on("pageerror", lambda e: erreurs.append(str(e)))
                await demarrer(onglet, adresse)
                await onglet.evaluate("Applis.ouvrir(), 0")
                await onglet.wait_for_timeout(900)
                resultat = await onglet.evaluate(
                    "[Applis.disponible(), getComputedStyle(document.querySelector('#side .boutonLateral[data-act=applis]')).display !== 'none', document.querySelector('#side .boutonLateral[data-act=applis]').dataset.nom, document.querySelector('#applis .explorerTitre')?.textContent]"
                )
                assert resultat == [True, True, "Explorer", "Explorer"], f"hors application : {resultat}"
                assert await onglets(onglet) == [
                    "Marque-pages",
                    "Applis",
                    "Outils",
                    "Sites web",
                    "Documents",
                ], f"hors application, onglets : {await onglets(onglet)}"
                await onglet.evaluate("Applis.choisirOnglet('applis'), 0")
                await onglet.wait_for_timeout(500)
                assert await noms(onglet) == [
                    "Échecs",
                    "La dizaine cachée",
                    "Labo des signes",
                    "Les sons",
                ], f"hors application, les applis intégrées : {await noms(onglet)}"
                await onglet.evaluate("Applis.fermer(), 0")
                assert not erreurs, erreurs
                await contexte.close()
        finally:
            await navigateur.close()
    print("applis : panneau, onglets, réglages, pont vers le disque et hors application vérifiés", flush=True)
    print("erreurs: aucune")


if __name__ == "__main__":
    asyncio.run(main())
