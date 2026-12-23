"""Audit d'ergonomie du 11 novembre 2026, lot C (valeurs communes et composants) : trois hauteurs de commande (36, 44 et
56 px à 1920 × 1080 ; jamais moins de 32, 36 et 44 px à 1366 × 768) pour les boutons à texte et les champs ; une seule
pastille pour les cases à cocher (bandeaux, fenêtres, Préparer) ; un seul sélecteur segmenté ; onglets de Préparer et de
Résultats dans la barre de menus (noms courts si la place manque, rien ne déborde, la barre est rendue en quittant l'écran) ;
aucun texte d'interface sous 13 px ; pictogrammes dessinés à la place des émojis dans les commandes ; bandeau des Opérations
sur deux lignes ; pastilles de couleur nommées ; garde des valeurs en dur (Stylelint, build/plafonds-css.mjs).
Deux tailles et édition remplaçant."""

import asyncio, json, shutil, subprocess, tempfile
from pathlib import Path
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

RACINE = Path(__file__).resolve().parent.parent


async def page(navigateur, largeur, hauteur, remp=False):
    """Ouvre Glacis en mode démonstration à la taille donnée et rend le contexte et la liste des erreurs."""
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

HAUTEUR_JS = (
    "s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : -1; }"
)
EMOJI = r"""z => [...document.querySelectorAll(z + ' button')].filter(b => b.getClientRects().length && /\p{Extended_Pictographic}/u.test(b.textContent)).map(b => b.textContent.trim().slice(0, 16))"""
PETITS = r"""() => { const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert]'); const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while (n = w.nextNode()) { const t = n.nodeValue.trim(); if (t.length < 2) continue; const e = n.parentElement; if (!e || !vis(e) || e.closest('svg, .a4, .feuille, .conjugaisonQuestion, .conjugaisonTableauTete, .ppA4, .a4Page')) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize), r = e.getBoundingClientRect(); if (fs > 0 && fs < 12.9 && r.width && r.bottom > 0 && r.top < innerHeight) out.push((e.className || e.tagName) + ':' + fs.toFixed(1)); }
  return [...new Set(out)].slice(0, 6); }"""


async def verifier_outils_de_preparer(largeur, navigateur, hauteur):
    """Ouvre Glacis à la taille d'écran donnée et vérifie les outils de Préparer dans la barre."""
    onglet, errs = await page(navigateur, largeur, hauteur)
    evaluer = onglet.evaluate
    grand_ecran = largeur == 1920
    nom = f"{largeur}x{hauteur}"
    taille_petite, taille_moyenne, taille_grande = (36, 44, 56) if grand_ecran else (32, 36, 44)
    pres = lambda valeur, cible: (
        abs(valeur - cible) <= 1 if grand_ecran else cible <= valeur <= cible + 6
    )  # petit écran : au moins le plancher
    # --- onglets de Préparer dans la barre de menus ---
    await evaluer("Preparer.ouvrir('cartes'), 0")
    await onglet.wait_for_timeout(900)
    resultat = await evaluer(
        "({barre: !!document.querySelector('#top #preparerOutils'), ecran: !!document.querySelector('#vuePreparer .barreDeVue'), rouage: !!document.querySelector('#top #preparerReglageOutils'), n: document.querySelectorAll('#top #preparerOutils .ongletSegmente').length, on: document.querySelector('#top #preparerOutils .ongletSegmente.on')?.dataset.outilPreparer, deb: (g => g.scrollWidth - g.clientWidth)(document.querySelector('#barreGauche'))})"
    )
    verifier(
        resultat["barre"]
        and resultat["rouage"]
        and not resultat["ecran"]
        and resultat["n"] >= 9
        and resultat["on"] == "cartes",
        f"{nom} outils de Préparer dans la barre : {resultat}",
    )
    verifier(resultat["deb"] <= 1, f"{nom} la barre déborde avec les outils de Préparer : {resultat['deb']} px")
    return onglet, errs, evaluer, grand_ecran, nom, taille_grande, taille_moyenne, taille_petite, pres, resultat


async def verifier_tailles_des_boutons_et_champs(onglet, evaluer, nom, taille_moyenne, taille_petite, pres, resultat):
    """Vérifie trois hauteurs de boutons, deux de champs et les pastilles."""
    # --- boutons : trois hauteurs ; champs : deux ; pastilles ---
    h = {
        k: await evaluer(HAUTEUR_JS, selecteur)
        for k, selecteur in {
            "imprimer": "#caImp",
            "champ": "#carteNiveauVilles",
            "pastille": "#vuePreparer label.caseACocher",
        }.items()
    }
    verifier(
        pres(h["imprimer"], taille_moyenne) and pres(h["champ"], taille_petite) and pres(h["pastille"], taille_petite),
        f"{nom} Cartes : hauteurs {h} (attendu {taille_moyenne}, {taille_petite}, {taille_petite})",
    )
    resultat = await evaluer(
        """(() => { const sel = '#vuePreparer label.caseACocher:has(#carteTitre)', l = document.querySelector(sel), i = l.querySelector('input'), s = getComputedStyle(l), avant = i.checked, f0 = s.backgroundColor, apparence = getComputedStyle(i).appearance, rayon = parseFloat(s.borderTopLeftRadius);
      l.click(); const f1 = getComputedStyle(document.querySelector(sel)).backgroundColor, apres = document.querySelector('#carteTitre').checked; document.querySelector(sel).click();
      return {apparence, rayon, bascule: avant !== apres, fond: f0 !== f1, natives: [...document.querySelectorAll('#vuePreparer input[type=checkbox]')].filter(x => x.getClientRects().length && getComputedStyle(x).appearance !== 'none').length}; })()"""
    )
    verifier(
        resultat["apparence"] == "none"
        and resultat["rayon"] > 15
        and resultat["bascule"]
        and resultat["fond"]
        and resultat["natives"] == 0,
        f"{nom} pastilles de Cartes : {resultat}",
    )
    # une pastille désactivée mais cochée (« nommer » d'une couche éteinte) ne doit pas ressembler à une pastille allumée
    resultat = await evaluer(
        """(() => { const i = [...document.querySelectorAll('#vuePreparer label.caseACocher > input[type=checkbox]')].find(x => x.disabled && x.checked), j = [...document.querySelectorAll('#vuePreparer label.caseACocher > input[type=checkbox]')].find(x => !x.disabled && x.checked);
      if (!i || !j) return null; const a = getComputedStyle(i.parentElement), b = getComputedStyle(j.parentElement); return {fondInactif: a.backgroundColor, fondActif: b.backgroundColor, opacite: +a.opacity}; })()"""
    )
    verifier(
        resultat and resultat["fondInactif"] != resultat["fondActif"] and resultat["opacite"] < 1,
        f"{nom} pastille désactivée identique à une pastille allumée : {resultat}",
    )
    verifier(
        not await evaluer(EMOJI, "#vuePreparer") and not await evaluer(EMOJI, "#top"),
        f"{nom} émoji dans une commande de Cartes : {await evaluer(EMOJI, '#vuePreparer')}",
    )
    # --- changer d'outil depuis la barre ---
    await onglet.click('#top [data-outil-preparer="compteurs"]')
    await onglet.wait_for_timeout(700)
    resultat = await evaluer(
        "({outil: Preparer.outil, on: document.querySelector('#top #preparerOutils .ongletSegmente.on')?.dataset.outilPreparer, champ: (e => e ? Math.round(e.getBoundingClientRect().height) : -1)(document.querySelector('#compteurCrans')), rayon: getComputedStyle(document.querySelector('#compteurCrans')).borderTopLeftRadius, noms: [...document.querySelectorAll('#vuePreparer .pastilleTeinte')].every(b => b.getAttribute('aria-label') && b.title), nb: document.querySelectorAll('#vuePreparer .pastilleTeinte').length, mini: (e => e ? Math.round(e.getBoundingClientRect().height) : -1)(document.querySelector('#vuePreparer .btn.mini'))})"
    )
    verifier(
        resultat["outil"] == "compteurs" and resultat["on"] == "compteurs",
        f"{nom} outil choisi dans la barre : {resultat}",
    )
    verifier(
        pres(resultat["champ"], taille_moyenne)
        and resultat["rayon"] == "14px"
        and pres(resultat["mini"], taille_petite),
        f"{nom} Compteurs : champ {resultat['champ']} (rayon {resultat['rayon']}), petit bouton {resultat['mini']}",
    )
    verifier(resultat["noms"] and resultat["nb"] >= 7, f"{nom} pastilles de couleur sans nom : {resultat['nb']}")
    return resultat


async def verifier_selecteur_segmente(onglet, evaluer, grand_ecran, nom, taille_moyenne, pres, resultat):
    """Vérifie le sélecteur segmenté des sous-onglets de Ma journée."""
    # --- sélecteur segmenté (sous-onglets de Ma journée) ---
    await onglet.click('#top [data-outil-preparer="journee"]')
    await onglet.wait_for_timeout(900)
    resultat = await evaluer(
        "(() => { const t = document.querySelector('#preparerOnglets'), o = t.querySelector('.on'); return {h: Math.round(t.getBoundingClientRect().height), fond: getComputedStyle(o).backgroundColor, cible: Math.round(o.getBoundingClientRect().height + 2 * parseFloat(getComputedStyle(t).paddingTop))}; })()"
    )
    verifier(
        pres(resultat["h"], taille_moyenne) and resultat["fond"] == "rgb(255, 255, 255)",
        f"{nom} sélecteur « Le jour / La semaine » : {resultat}",
    )
    await evaluer("Preparer.ouvrir('type'), 0")
    await onglet.wait_for_timeout(900)
    if not grand_ecran:
        verifier(not await evaluer(PETITS), f"{nom} texte sous 13 px dans l'emploi du temps : {await evaluer(PETITS)}")
    # --- Résultats : vues, classeur et rouage dans la barre ---
    await evaluer("afficherVue('res'), 0")
    await onglet.wait_for_timeout(900)
    resultat = await evaluer(
        "({n: document.querySelectorAll('#top [data-vue-resultats]').length, xl: !!document.querySelector('#top #resultatsLierExcel'), reg: !!document.querySelector('#top #resultatsReglages'), ecran: !!document.querySelector('#vueResultats .barreDeVue'), deb: (g => g.scrollWidth - g.clientWidth)(document.querySelector('#barreGauche')), tour: !!document.querySelector('#top [data-tour=\"resultats.barre\"]')})"
    )
    verifier(
        resultat["n"] == 3
        and resultat["xl"]
        and resultat["reg"]
        and not resultat["ecran"]
        and resultat["deb"] <= 1
        and resultat["tour"],
        f"{nom} Résultats dans la barre : {resultat}",
    )
    await onglet.click('#top [data-vue-resultats="bilan"]')
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer("Resultats.vue") == "bilan"
        and await evaluer("document.querySelector('#top [data-vue-resultats].on')?.dataset.vueResultats") == "bilan",
        f"{nom} vue « Bilan » choisie dans la barre",
    )
    await evaluer("afficherVue('journee'), 0")
    await onglet.wait_for_timeout(500)
    verifier(
        await evaluer(
            "!document.querySelector('#top .rangeeDeBarre') && document.querySelector('#bmEcran').textContent.trim().length > 0"
        ),
        f"{nom} la barre garde des onglets en revenant à l'accueil",
    )
    if not grand_ecran:
        verifier(not await evaluer(PETITS), f"{nom} texte sous 13 px sur l'accueil : {await evaluer(PETITS)}")
    return resultat


async def verifier_operations(onglet, evaluer, grand_ecran, nom, taille_petite, pres):
    """Vérifie les Opérations : deux lignes au plus, bandeau à la hauteur compacte."""
    # --- Opérations : deux lignes au plus ; bandeau à la hauteur compacte ---
    await evaluer("afficherVue('tab'); Tableau.regler(x => x.type = 'ops'); Tableau.rendre(), 0")
    await onglet.wait_for_timeout(800)
    resultat = await evaluer(
        "(() => { const o = document.querySelector('#zoneOptionsDuTableau'); return {lignes: new Set([...o.children].filter(e => e.getClientRects().length).map(e => Math.round((e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2) / 12))).size, liste: Math.round(document.querySelector('#operationPoseeType').getBoundingClientRect().height), emoji: /\\p{Extended_Pictographic}/u.test(o.textContent)}; })()"
    )
    verifier(
        resultat["lignes"] <= 2 and pres(resultat["liste"], taille_petite) and not resultat["emoji"],
        f"{nom} bandeau des Opérations : {resultat}",
    )
    if not grand_ecran:
        verifier(not await evaluer(PETITS), f"{nom} texte sous 13 px dans les Tableaux : {await evaluer(PETITS)}")


async def verifier_fenetres(onglet, evaluer, nom, taille_grande, taille_moyenne, pres):
    """Vérifie les fenêtres : grand bouton pour l'appel, onglets des Élèves, Rappels sans émoji ; puis ferme l'onglet."""
    # --- fenêtres : grande taille pour l'appel, onglets des Élèves, Rappels sans émoji ---
    await evaluer("afficherVue('journee'); document.querySelector('#chipPresents').click(), 0")
    await onglet.wait_for_timeout(800)
    verifier(
        pres(await evaluer(HAUTEUR_JS, "#appelValider"), taille_grande),
        f"{nom} bouton « Valider l'appel » : {await evaluer(HAUTEUR_JS, '#appelValider')} (attendu {taille_grande})",
    )
    await evaluer("Panneaux.fermer('appel'); Tirage.ouvrir(), 0")
    await onglet.wait_for_timeout(800)
    resultat = await evaluer(
        "(() => { const t = document.querySelector('#panneau-tirage #ongletsDeLaClasse'), o = t.querySelector('.on'); return {h: Math.round(t.getBoundingClientRect().height), ombre: getComputedStyle(o).boxShadow.includes('inset 0px 0px 0px 2px')}; })()"
    )
    verifier(
        pres(resultat["h"], taille_moyenne) and not resultat["ombre"],
        f"{nom} onglets de la fenêtre Élèves : {resultat}",
    )
    await evaluer("Panneaux.fermer('tirage'); document.querySelector('#chipRappel').click(), 0")
    await onglet.wait_for_timeout(800)
    verifier(
        not await evaluer(EMOJI, "#panneau-rappels"),
        f"{nom} émoji dans une commande des Rappels : {await evaluer(EMOJI, '#panneau-rappels')}",
    )
    await evaluer("Panneaux.fermer('rappels'), 0")
    await onglet.context.close()


async def classe(navigateur, largeur, hauteur):
    """Vérifie, à une taille d'écran donnée, la taille des boutons, champs, pastilles, sélecteurs et bandeaux."""
    (
        onglet,
        errs,
        evaluer,
        grand_ecran,
        nom,
        taille_grande,
        taille_moyenne,
        taille_petite,
        pres,
        resultat,
    ) = await verifier_outils_de_preparer(largeur, navigateur, hauteur)
    resultat = await verifier_tailles_des_boutons_et_champs(
        onglet, evaluer, nom, taille_moyenne, taille_petite, pres, resultat
    )
    await verifier_selecteur_segmente(onglet, evaluer, grand_ecran, nom, taille_moyenne, pres, resultat)
    await verifier_operations(onglet, evaluer, grand_ecran, nom, taille_petite, pres)
    await verifier_fenetres(onglet, evaluer, nom, taille_grande, taille_moyenne, pres)
    return errs


# édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : bloc retiré, code gardé dans l'historique Git


def mesures_des_feuilles(feuilles, plafonds):
    """Lance la garde des feuilles de style (build/plafonds.mjs) sur un dépôt minuscule : (code de sortie, sortie).
    feuilles : {nom de feuille: texte} ; plafonds : {nom de feuille: {mesure: nombre}} (ceux de build/plafonds.json)."""
    dossier = Path(tempfile.mkdtemp())
    (dossier / "build").mkdir()
    (dossier / "src").mkdir()
    (dossier / "build" / "plafonds.json").write_text(
        json.dumps({"plafonds": {f"src/{nom}": mesures for nom, mesures in plafonds.items()}}), encoding="utf-8"
    )
    for nom, texte in feuilles.items():
        (dossier / "src" / nom).write_text(texte, encoding="utf-8")
    execution = subprocess.run(
        ["node", "build/plafonds.mjs", "--verifier", "--racine", str(dossier)],
        cwd=RACINE,
        capture_output=True,
        text=True,
    )
    shutil.rmtree(dossier, ignore_errors=True)
    return execution.returncode, execution.stdout + execution.stderr


def garde():
    """La garde des valeurs en dur (Stylelint) compte juste, refuse une hausse et part de zéro pour une feuille neuve."""
    comptes = {
        "a.css": ".a{color:#fff;background:rgba(0,0,0,.2) url(x#abc);border-radius:3px} .b{border-radius:var(--rf-r-m)} .c{border-radius:50%} /* #123456 */"
    }
    code, sortie = mesures_des_feuilles(comptes, {"a.css": {"couleur-en-dur": 2, "rayon-en-dur": 1}})
    verifier(code == 0, f"garde : comptage des couleurs et des rayons ({sortie.strip()[:200]})")
    code, sortie = mesures_des_feuilles(comptes, {"a.css": {"couleur-en-dur": 1, "rayon-en-dur": 1}})
    verifier(code == 1 and "couleur-en-dur" in sortie, f"garde : hausse non refusée ({sortie.strip()[:200]})")
    code, sortie = mesures_des_feuilles(
        {"a.css": ".x{color:#000;border-radius:2px}", "b.css": ".y{color:red}"}, {"a.css": {"couleur-en-dur": 1}}
    )
    verifier(code == 1 and "rayon-en-dur" in sortie, f"garde : hausse de rayon non refusée ({sortie.strip()[:200]})")
    code, sortie = mesures_des_feuilles({"a.css": ".x{color:var(--rf-texte)}"}, {"a.css": {"couleur-en-dur": 1}})
    verifier(code == 0 and "plus hauts que le code" in sortie, f"garde : baisse non signalée ({sortie.strip()[:200]})")
    code, sortie = mesures_des_feuilles({"n.css": ".x{color:#000}"}, {})
    verifier(code == 1, "garde : une feuille nouvelle devrait partir de zéro")


async def main():
    """Vérifie la garde des valeurs puis joue le scénario aux deux tailles d'écran et dit les erreurs restantes."""
    garde()
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        errs = []
        for largeur, hauteur in [(1920, 1080), (1366, 768)]:
            errs += await classe(navigateur, largeur, hauteur)
        await navigateur.close()
        print("erreurs:", errs or "aucune")


asyncio.run(main())
