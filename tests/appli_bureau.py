"""Application de bureau (Tauri), simulée dans Chromium : window.__TAURI__ remplacé par un faux système de
fichiers. Choix du dossier par l'application, écriture des données, retour au démarrage suivant SANS
redemander le dossier (même après fermeture), chemin d'un ancien poste transmis à l'application, documents listés, fichier introuvable signalé comme dans
le navigateur (NotFoundError), écriture d'un fichier binaire, bouton « Plein écran » caché et touche F
reliée au plein écran de la fenêtre, site « dans une fenêtre » ouvert par l'application.
Lot B de l'audit de sécurité (13 novembre 2026) : le faux système applique la même règle que l'application
(tauri/src-tauri/src/chemins.rs) : rien hors du dossier retenu, jamais le dossier lui-même supprimé ; la page ne
sort jamais du dossier pendant toute la séance ; un poste d'avant la 4.18.1 (chemin gardé par la page seule) est
adopté une fois si le dossier ressemble à « Glacis », sinon l'accueil propose de choisir le dossier.
Édition Classe seulement (l'application est construite avec elle)."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer

FAUX_TAURI = r"""
(() => {
  /* le faux disque vit dans window.name : il survit au rechargement de la page, comme un vrai disque */
  const etat = (() => { try { return JSON.parse(window.name) || {}; } catch { return {}; } })();
  const fs = etat.fs ||= {}, garder = () => { window.name = JSON.stringify(etat); };
  const b64 = u8 => { let s = ""; for (const x of u8) s += String.fromCharCode(x); return btoa(s); };
  const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  if (!fs["C:/Drive/Glacis"]) { fs["C:/Drive/Glacis"] = {d:1}; fs["C:/Drive/Glacis/documents"] = {d:1}; fs["C:/Drive/Glacis/documents/fiche.pdf"] = {f:b64(new TextEncoder().encode("%PDF-1.4 essai"))}; garder(); }
  window.__appels = JSON.parse(sessionStorage.getItem("appels") || "[]");
  const note = c => { window.__appels.push(c); sessionStorage.setItem("appels", JSON.stringify(window.__appels)); };
  const enfants = c => Object.keys(fs).filter(k => k.startsWith(c + "/") && !k.slice(c.length + 1).includes("/"));
  /* même règle que l'application : seulement dans le dossier retenu */
  window.__hors = JSON.parse(sessionStorage.getItem("hors") || "[]");
  const dedans = c => !!etat.retenu && (c === etat.retenu || c.startsWith(etat.retenu + "/")) && !c.split("/").includes("..");
  window.__TAURI__ = {core:{invoke: async (cmd, a, o) => {
    if (!["lister", "infos", "lire", "ecrire", "creer_dossier"].includes(cmd)) note(cmd);
    const c = cmd === "ecrire" ? decodeURIComponent(o.headers.chemin) : a?.chemin;
    if (["lister", "infos", "lire", "ecrire", "creer_dossier", "supprimer"].includes(cmd) && !dedans(c)){
      window.__hors.push(cmd + " " + c); sessionStorage.setItem("hors", JSON.stringify(window.__hors));
      if (cmd === "infos") return null; throw "chemin refusé : hors du dossier « Glacis »"; }
    if (cmd === "supprimer" && c === etat.retenu) throw "le dossier « Glacis » lui-même ne se supprime pas";
    switch (cmd){
      case "choisir_dossier": etat.retenu = "C:/Drive/Glacis"; garder(); return etat.retenu;
      case "dossier_retenu": return etat.retenu || null;
      case "reprendre_dossier": if (etat.retenu) return etat.retenu === a.chemin;   // même règle que l'application (lot B : sous-dossier « reglages »)
        if (!fs[a.chemin]?.d || !fs[a.chemin + "/reglages"]?.d) return false; etat.retenu = a.chemin; garder(); return true;
      case "infos": { const e = fs[a.chemin]; return e ? {dossier:!!e.d, taille:e.f ? u8(e.f).length : 0, modif:1730000000000} : null; }
      case "lister": if (!fs[a.chemin]?.d) throw "dossier introuvable"; return enfants(a.chemin).map(k => ({nom:k.slice(a.chemin.length + 1), dossier:!!fs[k].d}));
      case "lire": { const e = fs[a.chemin]; if (!e?.f && e?.f !== "") throw "fichier introuvable"; return u8(e.f).buffer; }
      case "ecrire": { const c = decodeURIComponent(o.headers.chemin); fs[c] = {f:b64(a)}; garder(); return null; }
      case "creer_dossier": fs[a.chemin] = {d:1}; garder(); return null;
      case "supprimer": for (const k of Object.keys(fs)) if (k === a.chemin || (a.recursif && k.startsWith(a.chemin + "/"))) delete fs[k]; garder(); return null;
      case "plein_ecran": window.__plein = a.etat; return false;
      case "ouvrir_site": window.__site = a; return null;
      case "ouvrir_url": window.__url = a.url; return null;
      case "licences_rust": return "Glacis — application Windows : licences de Tauri et des bibliothèques Rust (essai)";
      case "installer_paquet": window.__installe = {taille:a.length, signature:decodeURIComponent(o.headers.signature), version:decodeURIComponent(o.headers.version)}; return null;
      default: throw "commande inconnue " + cmd;
    }}}};
})();
"""


async def demarrer(page):
    """Ouvre Glacis à la date d'essai, passe l'écran de départ et ferme les fenêtres qui s'ouvrent seules."""
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function("document.querySelector('#btnStart')?.onclick !== null")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(1200)
    await page.evaluate("document.querySelectorAll('.fondDeDialogue').forEach(d => d.remove())")


async def verifier_le_choix_du_dossier(contexte):
    """Vérifie le choix du dossier par l'application, l'écriture des données et la lecture des fichiers."""
    await contexte.route(
        "https://glacis-classe.fr/appli/Glacis_9.99.0_x64-setup.exe",
        lambda route: route.fulfill(status=200, body=b"MZ123", headers={"Access-Control-Allow-Origin": "*"}),
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await demarrer(page)
    resultat = await page.evaluate(
        "[AppliBureau.actif, document.documentElement.classList.contains('bureau'), Dossier.supporte, !!Store.dir]"
    )
    assert resultat == [True, True, True, False], f"au premier démarrage : {resultat}"
    # ----- choisir le dossier : l'application le branche et y écrit les données
    assert await page.evaluate("Dossier.choisir()") is True
    await page.wait_for_timeout(800)
    resultat = await page.evaluate(
        """(() => { const f = JSON.parse(window.name).fs; return [Dossier.nom, Object.keys(f).some(k => /reglages\\/preferences\\.json$/.test(k)),
              JSON.parse(window.name).retenu, Object.keys(f).some(k => k.endsWith('/sauvegardes'))]; })()"""
    )
    assert resultat[0] == "Glacis" and resultat[1] and resultat[2] == "C:/Drive/Glacis" and resultat[3], (
        f"dossier branché : {resultat}"
    )
    # une donnée modifiée arrive dans le fichier
    await page.evaluate("const p = Store.get('prefs'); p.nomClasse = 'CP bureau'; Store.set('prefs', p)")
    await page.wait_for_timeout(1500)
    resultat = await page.evaluate(
        "(() => { const f = JSON.parse(window.name).fs; const k = Object.keys(f).find(k => k.endsWith('reglages/preferences.json')); return new TextDecoder().decode(Uint8Array.from(atob(f[k].f), c => c.charCodeAt(0))).includes('CP bureau'); })()"
    )
    assert resultat is True, "écriture dans le dossier"
    return page, erreurs


async def verifier_le_fichier_absent_et_binaire(page):
    """Vérifie qu'un fichier absent donne la même erreur que dans le navigateur, et qu'un fichier binaire s'écrit et se relit."""
    # fichier absent : même erreur que dans le navigateur ; binaire écrit et relu
    resultat = await page.evaluate(
        """async () => { let n = ''; try { await (await Store.dir.getDirectoryHandle('documents')).getFileHandle('absent.pdf'); } catch (e) { n = e.name; }
              const d = await Store.dir.getDirectoryHandle('documents'), h = await d.getFileHandle('image.png', {create:true}), w = await h.createWritable();
              await w.write(new Blob([new Uint8Array([137, 80, 78, 71, 0, 255])])); await w.close();
              const f = await h.getFile(), o = new Uint8Array(await f.arrayBuffer()); const noms = []; for await (const [k] of d.entries()) noms.push(k);
              return [n, [...o], f.type, noms.sort()]; }"""
    )
    assert resultat == [
        "NotFoundError",
        [137, 80, 78, 71, 0, 255],
        "image/png",
        ["fiche.pdf", "image.png"],
    ], f"fichiers : {resultat}"
    # ----- démarrage suivant (application fermée puis rouverte) : rebranché sans question
    await page.evaluate("sessionStorage.setItem('appels', '[]')")
    await page.evaluate("localStorage.removeItem('glacis-bureau-dossier')")  # le chemin vient bien de l'application
    await demarrer(page)
    await page.wait_for_function("!!Store.dir && Store.get('prefs').nomClasse === 'CP bureau'", timeout=8000)
    resultat = await page.evaluate(
        "[!!Store.dir, Dossier.nom, Store.get('prefs').nomClasse, __appels.includes('choisir_dossier')]"
    )
    assert resultat == [True, "Glacis", "CP bureau", False], f"au démarrage suivant : {resultat}"
    # ----- poste équipé avant que l'application retienne le dossier (chemin connu de la page seulement) :
    #       rebranché, et le chemin est transmis à l'application (sinon les applis du Store ne le trouvent pas)
    await page.evaluate(
        "(() => { const e = JSON.parse(window.name); delete e.retenu; window.name = JSON.stringify(e); localStorage.setItem('glacis-bureau-dossier', 'C:/Drive/Glacis'); sessionStorage.setItem('appels', '[]'); })()"
    )
    await demarrer(page)
    await page.wait_for_function("!!Store.dir && Store.get('prefs').nomClasse === 'CP bureau'", timeout=8000)
    resultat = await page.evaluate(
        "[JSON.parse(window.name).retenu, __appels.includes('reprendre_dossier'), __appels.includes('choisir_dossier')]"
    )
    assert resultat == ["C:/Drive/Glacis", True, False], f"ancien poste : {resultat}"


async def verifier_le_dossier_deja_retenu(page):
    """Vérifie qu'un dossier déjà retenu n'est jamais remplacé par la reprise d'un ancien chemin."""
    # un dossier déjà retenu n'est jamais remplacé par cette voie. Le navigateur garde encore les copies d'un autre dossier
    # (application fermée juste après le choix du nouveau) : elles s'oublient, la page se rouvre, rien n'entre dans celui-ci
    await page.evaluate(
        """() => { localStorage.setItem('glacis-bureau-dossier', 'C:/Autre'); const p = Store.get('prefs');
          localStorage.setItem('glacis:prefs', JSON.stringify({ ...p, nomClasse: 'CP d’avant', ecole: 'École d’avant' })); }"""
    )
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.wait_for_function(
        "localStorage.getItem('glacis-bureau-dossier') === 'C:/Drive/Glacis' && !!window.Store?.dir", timeout=8000
    )
    await demarrer(page)
    await page.wait_for_function("!!Store.dir", timeout=8000)
    resultat = await page.evaluate(
        "[JSON.parse(window.name).retenu, Store.get('prefs').nomClasse, Store.get('prefs').ecole]"
    )
    assert resultat[:2] == ["C:/Drive/Glacis", "CP bureau"] and resultat[2] != "École d’avant", (
        f"dossier retenu : {resultat}"
    )
    # ----- plein écran : bouton caché, touche F → fenêtre
    resultat = await page.evaluate("getComputedStyle(document.querySelector('.boutonLateral[data-act=ecran]')).display")
    assert resultat == "none", f"bouton plein écran : {resultat}"
    await page.evaluate("document.activeElement?.blur()")
    await page.keyboard.press("f")
    await page.wait_for_timeout(200)
    assert await page.evaluate("__appels.includes('plein_ecran')") is True, "touche F"
    # ----- site dans une fenêtre : fenêtre de l'application
    await page.evaluate("ouvrirFenetre({nom:'Lalilo', url:'https://lalilo.com/'})")
    await page.wait_for_timeout(200)
    assert await page.evaluate("__site") == {"url": "https://lalilo.com/", "titre": "Lalilo"}, "site"
    # ----- mise à jour de l'application : fiche et installateur lus par la page (réseau de Windows),
    #       signature transmise à l'application qui vérifie et installe
    # versions d'essai seulement sur case cochée (19 novembre 2026), même sur une page d'essai ; l'ancien « canal » est ignoré
    resultat = await page.evaluate(
        "(Store.get('prefs').maj = {canal:'essai'}, [MiseAJour.prefs().essais, MiseAJour.canaux().join()])"
    )
    assert resultat == [False, "stable"], f"essais non proposés par défaut : {resultat}"
    resultat = await page.evaluate(
        "MiseAJour.verifier().then(n => [n, MiseAJour.info.version, MiseAJour.info.notes, MiseAJour.info.date, MiseAJour.info.bureau.url])"
    )
    assert resultat == [
        True,
        "9.99.0",
        ["Nouveauté A", "Nouveauté B"],
        "2026-12-01",
        "https://glacis-classe.fr/appli/Glacis_9.99.0_x64-setup.exe",
    ], f"vérification : {resultat}"
    await page.evaluate("MiseAJour.installer(), 0")
    await page.locator(".fondDeDialogue [data-ok]").click()
    await page.wait_for_timeout(800)
    resultat = await page.evaluate("window.__installe")
    assert resultat == {"taille": 5, "signature": "U0lH", "version": "9.99.0"}, f"installation : {resultat}"


async def verifier_les_versions_d_essai(contexte, page):
    """Vérifie que l'application lit la version d'essai annoncée sur le site."""
    # versions d'essai : l'application lit appli/essai/latest.json
    await contexte.route(
        "https://glacis-classe.fr/appli/essai/latest.json",
        lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            headers={"Access-Control-Allow-Origin": "*"},
            body='{"version":"9.99.1","notes":"Essai","pub_date":"2026-12-02T08:00:00Z","platforms":{"windows-x86_64":{"signature":"RVNT","url":"https://glacis-classe.fr/appli/essai/Glacis_9.99.1_x64-setup.exe"}}}',
        ),
    )
    resultat = await page.evaluate(
        "(() => { const d = document.createElement('div'); d.className = 'contenuDeReglages'; document.body.append(d); MiseAJour.section(d); const r = [!!d.querySelector('#miseAJourEssais')?.offsetParent, !d.querySelector('#miseAJourEssais').checked, !d.querySelector('#miseAJourImporter')?.offsetParent]; d.remove(); MiseAJour.zone = null; return r; })()"
    )
    assert resultat == [
        True,
        True,
        True,
    ], f"application : case des versions d'essai visible et décochée, import caché {resultat}"
    resultat = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.info.version, MiseAJour.info.canal])")
    assert resultat == [True, "9.99.0", "stable"], f"case décochée : la version stable seulement : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = true)")
    resultat = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.info.version, MiseAJour.info.canal])")
    assert resultat == [
        True,
        "9.99.0",
        "stable",
    ], f"case cochée : la version stable plus récente passe en premier : {resultat}"
    await contexte.route("https://glacis-classe.fr/appli/latest.json", lambda route: route.fulfill(status=404, body=""))
    resultat = await page.evaluate(
        "MiseAJour.verifier().then(n => [n, MiseAJour.info.version, MiseAJour.info.bureau.url])"
    )
    assert resultat == [
        True,
        "9.99.1",
        "https://glacis-classe.fr/appli/essai/Glacis_9.99.1_x64-setup.exe",
    ], f"pas de version stable, case cochée : l'essai : {resultat}"
    await page.evaluate("MiseAJour.regler(x => x.essais = false)")
    resultat = await page.evaluate(
        "MiseAJour.verifier().then(n => [n, MiseAJour.info, /aucune version stable/.test(MiseAJour.etat)])"
    )
    assert resultat == [
        False,
        None,
        True,
    ], f"pas de version stable, case décochée : rien, sans erreur : {resultat}"


async def verifier_le_site_injoignable(contexte, page, erreurs, navigateur):
    """Vérifie le message clair quand le site est injoignable, sans recherche sans fin."""
    # site injoignable : message clair, pas de recherche sans fin
    await contexte.route("**/appli/latest.json", lambda route: route.abort())
    resultat = await page.evaluate("MiseAJour.verifier().then(n => [n, MiseAJour.etat, MiseAJour._enCours])")
    assert resultat[0] is False and "injoignable" in resultat[1] and resultat[2] is False, (
        f"site injoignable : {resultat}"
    )
    # ----- jamais hors du dossier pendant toute la séance ; une demande hors du dossier est refusée
    assert await page.evaluate("__hors") == [], f"la page est sortie du dossier : {await page.evaluate('__hors')}"
    resultat = await page.evaluate("""async () => { const out = [];
              for (const [cmd, args] of [["lire", {chemin:"C:/Windows/win.ini"}], ["lister", {chemin:"C:/Drive"}], ["supprimer", {chemin:"C:/Drive/Glacis", recursif:true}],
                                         ["lire", {chemin:"C:/Drive/Glacis/../secret.txt"}]])
                try { await AppliBureau.appeler(cmd, args); out.push("permis " + cmd); } catch (e) { out.push("refusé " + cmd); }
              out.push(await AppliBureau.appeler("infos", {chemin:"C:/Drive/Autre"})); return out; }""")
    assert resultat == [
        "refusé lire",
        "refusé lister",
        "refusé supprimer",
        "refusé lire",
        None,
    ], f"hors du dossier : {resultat}"
    assert not erreurs, erreurs
    print("application de bureau : dossier retenu, fichiers, plein écran et sites vérifiés", flush=True)
    await contexte.close()

    # ----- poste d'avant la 4.18.1 : chemin gardé par la page seule
    for ressemble in (True, False):
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
        await contexte.add_init_script(
            """(() => { if (sessionStorage.getItem('prepare')) return; sessionStorage.setItem('prepare', '1');
                  const e = {fs:{"C:/Drive/Ancien":{d:1}}}; if (%s) e.fs["C:/Drive/Ancien/reglages"] = {d:1};
                  window.name = JSON.stringify(e); localStorage.setItem('glacis-bureau-dossier', 'C:/Drive/Ancien'); })()"""
            % ("true" if ressemble else "false")
        )
        await contexte.add_init_script(FAUX_TAURI)  # après la préparation : le faux disque lit window.name
        page = await contexte.new_page()
        erreurs = []
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.wait_for_function("document.querySelector('#btnStart')?.onclick !== null")
        await page.wait_for_timeout(800)
        resultat = await page.evaluate(
            "[!!Store.dir, JSON.parse(window.name).retenu || null, !document.querySelector('#btnStartDossier').classList.contains('hidden')]"
        )
        attendu = [True, "C:/Drive/Ancien", False] if ressemble else [False, None, True]
        assert resultat == attendu, (
            f"ancien poste ({'dossier « Glacis »' if ressemble else 'dossier quelconque'}) : {resultat}"
        )
        assert await page.evaluate("__hors") == [] and not erreurs, (
            f"ancien poste : {await page.evaluate('__hors')} {erreurs}"
        )
        await contexte.close()
    print("application de bureau : ancien poste adopté seulement pour un dossier « Glacis »", flush=True)


async def main():
    """Lance Chromium avec un faux système de fichiers Tauri, ouvre la page puis déroule les vérifications de l'application de bureau."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        try:
            contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            await contexte.add_init_script(FAUX_TAURI)
            await contexte.route(
                "https://glacis-classe.fr/appli/latest.json",
                lambda route: route.fulfill(
                    status=200,
                    content_type="application/json",
                    headers={"Access-Control-Allow-Origin": "*"},
                    body='{"version":"9.99.0","notes":"Nouveauté A\\nNouveauté B","pub_date":"2026-12-01T08:00:00Z","platforms":{"windows-x86_64":{"signature":"U0lH","url":"https://glacis-classe.fr/appli/Glacis_9.99.0_x64-setup.exe"}}}',
                ),
            )
            page, erreurs = await verifier_le_choix_du_dossier(contexte)
            await verifier_le_fichier_absent_et_binaire(page)
            await verifier_le_dossier_deja_retenu(page)
            await verifier_les_versions_d_essai(contexte, page)
            await verifier_le_site_injoignable(contexte, page, erreurs, navigateur)
        finally:
            await navigateur.close()
    print("erreurs: aucune")


if __name__ == "__main__":  # FAUX_TAURI et demarrer() servent aussi à tests/licences.py
    asyncio.run(main())
