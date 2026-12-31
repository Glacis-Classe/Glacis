#!/usr/bin/env python3
"""Contrôles de l'appli « La dizaine cachée » dans Chromium (Playwright), page ouverte seule.

    python3 _sources/dizaine-cachee/tests/essai.py [dossier_des_captures]

1920×1080 et 1366×768 : en-tête du canevas (nom, quatre modes, réglages, aide, crédit), ligne d'options sur une ligne,
pas de défilement horizontal, aucune voix de synthèse, police Glacis Lecture ; Cachée ? (oui : la dizaine se range en
barre ; non : cases manquantes), Combien ? (écriture et nombre), Pareil ?, sachets fermés, Flash ; Manipuler (grouper,
ouvrir une barre, « J'écris ») ; réglages gardés (navigateur, puis faux pont) ; aide. Échoue (code 1) à la première
erreur JavaScript ou au premier contrôle faux.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

APPLI = pathlib.Path(__file__).resolve().parents[3] / "dizaine-cachee" / "index.html"
CAPTURES = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
erreurs = []
FAUX_PONT = """window.__ecrit = {}; window.MaClasse = {pret: Promise.resolve(true),
  lireJSON: async (c, d) => window.__ecrit[c] ? JSON.parse(window.__ecrit[c]) : d,
  ecrireJSON: async (c, v) => { window.__ecrit[c] = JSON.stringify(v); return true; },
  ecrire: async (c, v) => { window.__ecrit[c] = v; return true; }, lire: async c => window.__ecrit[c] ?? null};"""


def verifier(cond, message):
    if not cond:
        print("ÉCHEC :", message); erreurs.append(message)
    else:
        print("ok :", message)


def capture(p, nom):
    if CAPTURES:
        CAPTURES.mkdir(parents=True, exist_ok=True)
        p.screenshot(path=str(CAPTURES / nom))


def page(nav, largeur, hauteur, pont=False):
    ctx = nav.new_context(viewport={"width": largeur, "height": hauteur})
    if pont:
        ctx.add_init_script(FAUX_PONT)
    p = ctx.new_page()
    p.on("pageerror", lambda e: erreurs.append(f"JavaScript : {e}"))
    # le pont (/_ma-classe/pont.js) n'existe pas pour une page ouverte seule : cette absence est attendue
    p.on("console", lambda m: erreurs.append(f"console : {m.text}") if m.type == "error" and "ERR_FILE_NOT_FOUND" not in m.text else None)
    p.goto(APPLI.as_uri()); p.wait_for_timeout(700)
    return ctx, p


def mode(p, m):
    p.click(f'.canevasEntete [data-canevas-mode="{m}"]'); p.wait_for_timeout(450)


def poser(p, q):
    p.evaluate("q => window.__poser(q)", q); p.wait_for_timeout(350)


# des gestes tirés au hasard (toujours les mêmes), à la suite ou avec une pause ; rend les gestes après lesquels le nombre a changé
GESTES_AU_HASARD = """async () => {
  let etat = 2027;
  const hasard = n => (etat = (etat * 1103515245 + 12345) % 2147483648) % n,
    barres = () => [...document.querySelectorAll("#zoneScene .cube.enDizaine")],
    gestes = {
      grouper: () => document.querySelector("#btnGrouper").click(),
      ouvrir: () => barres()[hasard(Math.max(1, barres().length))]?.click(),
      melanger: () => document.querySelector("#melanger").click(),
    },
    changements = [];
  for (let numero = 0; numero < 60; numero++) {
    const geste = ["grouper", "grouper", "grouper", "ouvrir", "melanger"][hasard(5)];
    gestes[geste]();
    if (hasard(3) === 0) await new Promise(suite => setTimeout(suite, [100, 500, 950][hasard(3)]));
    const ecrit = document.querySelector("#nombreEcrit .nombreEntier").textContent,
      cubes = document.querySelectorAll("#zoneScene .cube").length;
    if (ecrit !== "22" || cubes !== 22) changements.push(`${numero} ${geste} : ${ecrit} écrit, ${cubes} cubes`);
  }
  return changements;
}"""
COLLES = "document.querySelectorAll('#zoneScene .cube.enDizaine').length"

with sync_playwright() as pw:
    nav = pw.chromium.launch()
    for largeur, hauteur in [(1920, 1080), (1366, 768)]:
        ctx, p = page(nav, largeur, hauteur)
        r = p.evaluate("""() => ({tete: getComputedStyle(document.querySelector('.canevasEntete')).display, nom: document.querySelector('.canevasMarque')?.textContent.trim(),
            modes: [...document.querySelectorAll('.canevasEntete [data-canevas-mode]')].map(b => b.textContent), reg: !!document.querySelector('.canevasEntete [data-canevas="reglages"]'),
            aide: !!document.querySelector('.canevasEntete [data-canevas="aide"]'), credit: document.querySelector('.canevasCredit')?.textContent,
            voix: document.documentElement.outerHTML.includes('speechSynthesis'), police: document.fonts.check('16px "Glacis Lecture"')})""")
        verifier(r["tete"] != "none" and r["nom"] == "La dizaine cachée" and r["modes"] == ["Manipuler", "Cachée ?", "Combien ?", "Pareil ?"]
                 and r["reg"] and r["aide"] and r["credit"] == "Conçu par Franck VARAULT", f"{largeur} px : en-tête du canevas ouvert seul : {r}")
        verifier(not r["voix"] and r["police"], f"{largeur} px : aucune voix de synthèse ; police Glacis Lecture")
        for m in ["manipuler", "cachee", "combien", "pareil"]:
            mode(p, m)
            h = p.evaluate("() => [document.querySelector('.canevasLigneOptions').getBoundingClientRect().height, document.documentElement.scrollWidth > innerWidth]")
            verifier(h[0] < 70 and not h[1], f"{largeur} px, {m} : ligne d'options sur une ligne, pas de défilement horizontal ({h[0]:.0f} px)")
            capture(p, f"dizaine-{largeur}-{m}.png")
        if largeur == 1366:
            ctx.close(); continue
        # Cachée ? oui : la dizaine cachée est entourée puis rangée en barre
        mode(p, "cachee"); poser(p, {"nombreBarres": 0, "nombreVrac": 14, "juste": "oui"})
        p.click('.choix[data-valeur="oui"]'); p.click("#btnVoir"); p.wait_for_timeout(700)
        verifier(p.locator(".lasso path.on").count() == 1, "Cachée ? : la dizaine cachée est entourée")
        capture(p, "dizaine-1920-lasso.png")
        p.wait_for_timeout(2400)
        r = p.evaluate(f"() => [document.querySelector('.choix.juste')?.dataset.valeur, {COLLES}, document.querySelector('#texteMessageRetour .premiereLigne').textContent]")
        verifier(r[0] == "oui" and r[1] == 10 and "une dizaine cachée" in r[2], f"Cachée ? oui : bonne réponse, une barre de 10 formée : {r}")
        # Cachée ? non : cases manquantes en pointillé
        poser(p, {"nombreBarres": 1, "nombreVrac": 7, "juste": "non"})
        p.click('.choix[data-valeur="oui"]'); p.click("#btnVoir"); p.wait_for_timeout(3000)
        r = p.evaluate("() => [document.querySelector('.choix.faux')?.dataset.valeur, document.querySelectorAll('#zoneScene .cube.fantome').length, document.querySelector('#texteMessageRetour .premiereLigne').textContent]")
        verifier(r[0] == "oui" and r[1] == 3 and "Il en manque 3" in r[2], f"Cachée ? non : erreur marquée, 3 cases manquantes : {r}")
        capture(p, "dizaine-1920-manque.png")
        # Combien ? : je vois, j'écris, le nombre
        mode(p, "combien"); poser(p, {"nombreBarres": 2, "nombreVrac": 14})
        p.click("#btnVoir"); p.wait_for_timeout(3600)
        r = p.evaluate(f"() => [document.querySelector('#zoneArdoise .nombreAffiche')?.textContent, {COLLES}, document.querySelector('#zoneArdoise').textContent.replace(/\\s+/g, ' ')]")
        verifier(r[0] == "34" and r[1] == 30 and "1 dizaine cachée" in r[2], f"Combien ? 2 d 14 u : 3 barres, « 34 » écrit : {r}")
        capture(p, "dizaine-1920-combien.png")
        p.keyboard.press("Enter"); p.wait_for_timeout(400)
        verifier(p.evaluate("window.__dizaine.indiceQuestion") == 1, "Entrée : question suivante")
        # Pareil ?
        mode(p, "pareil"); poser(p, {"gauche": {"nombreBarres": 1, "nombreVrac": 4}, "droite": {"nombreBarres": 0, "nombreVrac": 14}, "juste": "pareil"})
        p.keyboard.press("1"); p.keyboard.press(" "); p.wait_for_timeout(3300)
        r = p.evaluate("() => [document.querySelector('.choix.juste')?.dataset.valeur, document.querySelector('#totalGauche').textContent, document.querySelector('#totalDroit').textContent]")
        verifier(r == ["pareil", "14", "14"], f"Pareil ? au clavier : 14 et 14 : {r}")
        # sachets fermés et Flash
        mode(p, "cachee"); p.click('#selecteurMateriel [data-valeur="sachets"]'); p.wait_for_timeout(300)
        verifier(p.evaluate("document.querySelector('#zoneScene').classList.contains('sachets')"), "Barres : sachets fermés")
        p.check("#caseFlash"); p.wait_for_timeout(2500)
        verifier(p.evaluate("document.querySelector('#zoneScene').classList.contains('sceneEteinte')"), "Flash : la collection s'efface après deux secondes")
        p.click("#btnVoir"); p.wait_for_timeout(300)
        verifier(not p.evaluate("document.querySelector('#zoneScene').classList.contains('sceneEteinte')"), "Voir : la collection revient")
        p.uncheck("#caseFlash"); p.click('#selecteurMateriel [data-valeur="cubes"]'); p.wait_for_timeout(300)
        # Manipuler : grouper, ouvrir, J'écris
        mode(p, "manipuler")
        p.click("#boutonViderCubes"); p.wait_for_timeout(200)
        p.click("#plusBarre"); p.wait_for_timeout(100)
        for _ in range(12):
            p.click("#plusCube")
        p.wait_for_timeout(400)
        verifier(p.inner_text("#nombreObserve") == "1 barre et 12 cubes en vrac", f"Manipuler : « Je vois » : {p.inner_text('#nombreObserve')}")
        p.click("#btnGrouper"); p.wait_for_timeout(2400)
        verifier(p.inner_text("#nombreObserve") == "2 barres et 2 cubes en vrac", f"Grouper : dix cubes en vrac rangés en barre : {p.inner_text('#nombreObserve')}")
        p.click("#btnGrouper"); p.wait_for_timeout(300)
        verifier("Il en manque 8" in p.inner_text("#texteMessageRetour"), "Grouper avec 2 cubes en vrac : refus expliqué")
        p.locator("#zoneScene .cube.enDizaine").first.click(); p.wait_for_timeout(1200)
        verifier(p.inner_text("#nombreObserve") == "1 barre et 12 cubes en vrac", f"Toucher une barre l'ouvre : {p.inner_text('#nombreObserve')}")
        verifier("masque" in p.get_attribute("#carteEcris", "class"), "« J'écris » masqué au départ")
        p.check("#caseEcrire"); p.wait_for_timeout(200)
        verifier("masque" not in p.get_attribute("#carteEcris", "class") and "22" in p.inner_text("#nombreEcrit"), f"« J'écris » : {p.inner_text('#nombreEcrit')}")
        capture(p, "dizaine-1920-manipuler.png")
        # le nombre ne change jamais quand on groupe, ouvre ou mélange, même en double clic : il se compte aussi cube par cube
        p.dblclick("#btnGrouper"); p.wait_for_timeout(2400)
        verifier(p.inner_text("#nombreObserve") == "2 barres et 2 cubes en vrac", f"Grouper, double clic : {p.inner_text('#nombreObserve')}")
        p.locator("#zoneScene .cube.enDizaine").first.click()
        r = p.evaluate(GESTES_AU_HASARD)
        verifier(r == [], f"soixante gestes rapides (grouper, ouvrir, mélanger) : toujours 22 : {r[:3]}")
        # réglages et aide
        p.click('.canevasEntete [data-canevas="reglages"]'); p.wait_for_timeout(400)
        p.click('.canevasPanneau #selecteurSerie [data-valeur="6"]'); p.wait_for_timeout(200)
        p.keyboard.press("Escape"); p.wait_for_timeout(200)
        verifier(p.locator(".canevasPanneau").count() == 0 and p.evaluate("window.__dizaine.serie") == 6, "réglages : 6 questions par série, Échap ferme")
        p.click('.canevasEntete [data-canevas="aide"]'); p.wait_for_timeout(400)
        verifier("Pareil ?" in p.inner_text(".canevasPanneau"), "aide : les quatre modes expliqués")
        p.reload(); p.wait_for_timeout(700)
        verifier(p.evaluate("[window.__dizaine.serie, window.__dizaine.mode, window.__dizaine.ecrire]") == [6, "manipuler", True], "réglages gardés dans le navigateur")
        ctx.close()
    # faux pont : les réglages vont dans « reglages.json »
    ctx, p = page(nav, 1366, 768, pont=True)
    mode(p, "combien")
    r = p.evaluate("JSON.parse(window.__ecrit['reglages.json'] || '{}').mode")
    verifier(r == "combien", f"pont : réglages écrits dans reglages.json ({r})")
    ctx.close()
    nav.close()

if erreurs:
    print("erreurs:", erreurs); sys.exit(1)
print("erreurs: aucune")
