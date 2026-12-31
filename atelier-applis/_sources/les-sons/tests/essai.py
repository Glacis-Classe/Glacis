#!/usr/bin/env python3
"""Contrôles de l'appli « Les sons » dans Chromium (Playwright).

    python3 _sources/les-sons/tests/essai.py [dossier_des_captures]

À 1920×1080 et 1366×768, page ouverte seule : en-tête du canevas (nom, quatre modes, réglages, aide, crédit), ligne
d'options sans débordement, aucune voix de synthèse ; toutes les activités de toutes les étapes s'affichent sans erreur
ni défilement de la feuille ; « Voir » montre les réponses, un clic n'en montre qu'une ; « Pas à pas » ; la séance se
note en cours puis faite et reprend où elle s'était arrêtée (navigateur, puis faux pont : seances.json et reglages.json) ;
« Choisir un son », « Recommencer », réglages (marquer comme faits). Échoue (code 1) à la première erreur JavaScript ou
au premier contrôle faux.
"""

import pathlib
import sys

from playwright.sync_api import sync_playwright

APPLI = pathlib.Path(__file__).resolve().parents[3] / "les-sons" / "index.html"
CAPTURES = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
erreurs = []
FAUX_PONT = """window.__ecrit = {}; window.MaClasse = {pret: Promise.resolve(true),
  lireJSON: async (chemin, defaut) => window.__ecrit[chemin] ? JSON.parse(window.__ecrit[chemin]) : defaut,
  ecrireJSON: async (chemin, valeur) => { window.__ecrit[chemin] = JSON.stringify(valeur); return true; },
  ecrire: async (chemin, valeur) => { window.__ecrit[chemin] = valeur; return true; },
  lire: async chemin => window.__ecrit[chemin] ?? null};"""


def verifier(condition, message):
    """Note un contrôle réussi ou raté."""
    if not condition:
        print("ÉCHEC :", message)
        erreurs.append(message)
    else:
        print("ok :", message)


def capture(page, nom):
    """Enregistre une capture si un dossier de captures est donné."""
    if CAPTURES:
        CAPTURES.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(CAPTURES / nom))


def ouvrir(navigateur, largeur, hauteur, pont=False):
    """Ouvre la page dans un contexte neuf (avec ou sans faux pont) et relève les erreurs JavaScript."""
    contexte = navigateur.new_context(viewport={"width": largeur, "height": hauteur})
    if pont:
        contexte.add_init_script(FAUX_PONT)
    page = contexte.new_page()
    page.on("pageerror", lambda e: erreurs.append(f"JavaScript : {e}"))
    page.on(
        "console",
        lambda message: (
            erreurs.append(f"console : {message.text}")
            if message.type == "error" and "ERR_FILE_NOT_FOUND" not in message.text
            else None
        ),
    )
    page.goto(APPLI.as_uri())
    page.wait_for_timeout(700)
    return contexte, page


DEBORDE = """() => { const s = document.querySelector('#zoneScene'), t = s.parentElement;
  const dehors = [...s.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(), b = t.getBoundingClientRect();
    return r.width && (r.right > b.right + 2 || r.bottom > b.bottom + 2 || r.left < b.left - 2 || r.top < b.top - 2); });
  return dehors.length + (document.documentElement.scrollWidth > innerWidth ? 1 : 0)
    + (document.querySelector('.canevasLigneOptions').scrollWidth > document.querySelector('.canevasLigneOptions').clientWidth + 2 ? 1 : 0); }"""


def tout_parcourir(page, largeur):
    """Toutes les activités de toutes les étapes : rien ne sort de la feuille ; une capture par type d'activité."""
    nombre = page.evaluate("DONNEES_SONS.etapes.length")
    vus, debordements = set(), []
    for rang in range(nombre):
        if page.evaluate("window.__sons.vue") != "sons":
            page.click("#btnAccueil")
        page.wait_for_timeout(60)
        identifiant = page.evaluate(f"DONNEES_SONS.etapes[{rang}].id")
        periode = page.evaluate(f"DONNEES_SONS.etapes[{rang}].per")
        page.click(f'#selecteurPeriode button[data-valeur="{periode}"]')
        page.click(f'.tuilePhoneme[data-son="{identifiant}"]')
        page.wait_for_timeout(80)
        total = page.evaluate("document.querySelectorAll('#zoneSerie i').length")
        for k in range(total):
            page.click(f'#zoneSerie i[data-rang="{k}"]')
            page.wait_for_timeout(60)
            activite = page.evaluate("document.querySelector('#zoneScene').dataset.activite")
            if page.is_visible("#btnVoir"):
                page.click("#btnVoir")
            page.wait_for_timeout(330)
            if page.evaluate(DEBORDE):
                debordements.append(f"{identifiant}/{activite}")
            if activite not in vus:
                vus.add(activite)
                capture(page, f"{largeur}-{activite}-{identifiant}.png")
    verifier(
        not debordements, f"{largeur} : rien ne déborde ({nombre} étapes, toutes leurs activités) {debordements[:8]}"
    )
    verifier(len(vus) == 12, f"{largeur} : les 12 types d'activités affichés ({sorted(vus)})")


def contenus_justes(page):
    """Relit trois textes corrigés le 27 décembre 2026 : ils doivent suivre la règle enseignée par leur étape."""
    textes = page.evaluate(
        """() => {
          const ecrit = morceaux => morceaux.map(([texte]) => texte).join("");
          const etape = id => DONNEES_SONS.etapes.find(candidate => candidate.id === id);
          return {
            motsDeCedille: etape("c_s").mots.map(ecrit),
            phraseDesDoubles: ecrit(etape("doubles").phrase),
            syllabesEnE: etape("e_ferme").syl.flat().map(ecrit),
          };
        }"""
    )
    sans_c = [mot for mot in textes["motsDeCedille"] if "c" not in mot and "ç" not in mot]
    verifier(not sans_c, f"« c, ç = s » : chaque mot à lire a un c ou un ç ({sans_c})")
    verifier("d'Annette" in textes["phraseDesDoubles"], f"phrase à répéter : {textes['phraseDesDoubles']}")
    verifier("mes" not in textes["syllabesEnE"], "« mes » se lit [mé] : absent des syllabes en [è]")


def controles_page_seule(navigateur, largeur, hauteur):
    """En-tête, accueil (Commencer, maison, Échap), puis la séance et le suivi, puis toutes les activités des étapes."""
    contexte, page = ouvrir(navigateur, largeur, hauteur)
    verifier(page.inner_text(".canevasEntete .canevasMarque") == "Les sons", f"{largeur} : nom dans l'en-tête")
    verifier(page.locator(".canevasEntete [data-canevas-mode]").count() == 4, f"{largeur} : quatre modes")
    verifier("Franck VARAULT" in page.inner_text(".canevasEntete .canevasCredit"), f"{largeur} : crédit")
    contenus_justes(page)
    verifier("speechSynthesis" not in page.content(), f"{largeur} : aucune voix de synthèse")
    verifier(page.evaluate("window.__sons.vue") == "sons", f"{largeur} : l'appli s'ouvre sur l'accueil (choix du son)")
    verifier(
        "Commencer" in page.inner_text(".reprendre"),
        f"{largeur} : l'accueil propose « Commencer » ({page.inner_text('.reprendre')})",
    )
    capture(page, f"{largeur}-accueil.png")
    page.click(".reprendre")
    page.wait_for_timeout(200)
    verifier(page.evaluate("window.__sons.vue") == "activite", f"{largeur} : « Commencer » ouvre la séance")
    page.click("#btnAccueil")
    verifier(page.evaluate("window.__sons.vue") == "sons", f"{largeur} : la maison ramène à l'accueil")
    page.click(".reprendre")
    page.keyboard.press("Escape")
    verifier(page.evaluate("window.__sons.vue") == "sons", f"{largeur} : Échap ramène à l'accueil")
    seance_et_suivi(page, largeur)
    tout_parcourir(page, largeur)
    contexte.close()


def seance_et_suivi(page, largeur):
    """Réponses (Voir, clic), pas à pas, séance en cours puis faite, reprise, recommencer, marquer comme faits, aide."""
    page.click('.canevasEntete [data-canevas-mode="ecouter"]')
    page.wait_for_timeout(300)
    verifier(
        page.evaluate("document.querySelector('#zoneScene').dataset.activite === 'ecoute'"),
        f"{largeur} : le mode Écouter ouvre « J'entends ? »",
    )
    page.click("#zoneScene .carteImage >> nth=2")
    verifier(page.locator("#zoneScene .carteImage.vu").count() == 1, f"{largeur} : un clic montre une seule réponse")
    page.click("#btnVoir")
    verifier(
        page.locator("#zoneScene .carteImage.vu").count() == page.locator("#zoneScene .carteImage").count(),
        f"{largeur} : Voir montre toutes les réponses",
    )
    encours = page.evaluate("JSON.parse(localStorage.getItem('applis-classe.les-sons.seances')).encours")
    verifier("a" in encours, f"{largeur} : la séance est notée en cours ({encours})")
    page.click("#pastille button")
    page.click('.tuilePhoneme[data-son="f"]')
    page.click('.canevasEntete [data-canevas-mode="lire"]')
    page.wait_for_timeout(200)
    page.click('#selecteurActivite button:has-text("Syllabes")')
    page.click("#pasAPas")
    page.keyboard.press("Space")
    verifier(
        page.evaluate(
            "[...document.querySelectorAll('#zoneScene .jeton')].findIndex(j => j.classList.contains('courant'))"
        )
        == 1,
        f"{largeur} : pas à pas avance d'une syllabe",
    )
    page.reload()
    page.wait_for_timeout(700)
    verifier(
        "Reprendre" in page.inner_text(".reprendre"),
        f"{largeur} : après rechargement, l'accueil propose « Reprendre » ({page.inner_text('.reprendre')})",
    )
    page.click(".reprendre")
    page.wait_for_timeout(200)
    verifier(
        page.evaluate("window.__sons.rang") > 0, f"{largeur} : « Reprendre » rouvre la séance où elle s'était arrêtée"
    )
    for _ in range(15):
        page.click("#btnSuivant")
        page.wait_for_timeout(40)
        if page.evaluate("window.__sons.id") != "f":
            break
    faites = page.evaluate("JSON.parse(localStorage.getItem('applis-classe.les-sons.seances')).faites")
    verifier(
        "f" in faites and page.evaluate("window.__sons.id") == "j",
        f"{largeur} : séance finie notée faite, « Son suivant » ouvre j",
    )
    page.click("#btnSuivant")
    page.click("#btnAccueil")
    page.wait_for_timeout(200)
    verifier(
        page.locator('.tuilePhoneme[data-son="f"] .badgeEtat.fait').count() == 1,
        f"{largeur} : tuile du son fait avec ✓ et date",
    )
    verifier(
        page.locator('.tuilePhoneme[data-son="a"] .badgeEtat.encours').count() == 1,
        f"{largeur} : tuile du son en cours en orange",
    )
    capture(page, f"{largeur}-choisir-un-son.png")
    page.click('.tuilePhoneme[data-son="a"] [data-recommencer]')
    verifier(page.evaluate("window.__sons.rang") == 0, f"{largeur} : « Recommencer » repart du début")
    page.click('.canevasEntete [data-canevas="reglages"]')
    page.select_option("#reglageLimiteSeances", "rev_ou_e_eu")
    page.click("#reglageMarquer")
    page.wait_for_timeout(200)
    verifier(
        page.locator(".tuilePhoneme .badgeEtat.fait").count() == 15,
        f"{largeur} : « Marquer comme faits » jusqu’à la révision ou e eu (15 tuiles de la période 1)",
    )
    page.click('.canevasEntete [data-canevas="aide"]')
    capture(page, f"{largeur}-aide.png")
    page.keyboard.press("Escape")


def controles_pont(navigateur):
    """Avec le faux pont : les séances et les réglages passent par seances.json et reglages.json."""
    contexte, page = ouvrir(navigateur, 1366, 768, pont=True)
    page.click(".reprendre")
    page.click("#btnSuivant")
    page.click("#btnSuivant")
    ecrit = page.evaluate("window.__ecrit")
    verifier("seances.json" in ecrit and '"encours"' in ecrit["seances.json"], "pont : seances.json écrit")
    page.click("#btnAccueil")
    page.click('.tuilePhoneme[data-son="j"]')
    verifier("reglages.json" in page.evaluate("window.__ecrit"), "pont : reglages.json écrit (son affiché)")
    verifier(
        page.evaluate("localStorage.getItem('applis-classe.les-sons.seances')") is None,
        "pont : rien dans le navigateur",
    )
    contexte.close()


def controles_date(navigateur):
    """Peu après minuit, une séance commencée est notée au jour d'ici."""
    contexte = navigateur.new_context(timezone_id="Europe/Paris")
    page = contexte.new_page()
    page.clock.set_fixed_time("2026-06-30T00:30:00+02:00")
    page.goto(APPLI.as_uri())
    page.click('.tuilePhoneme[data-son="f"]')
    page.click("#btnSuivant")
    encours = page.evaluate("JSON.parse(localStorage.getItem('applis-classe.les-sons.seances')).encours")
    verifier(encours["f"]["date"] == "2026-06-30", f"date d'ici, à minuit et demi ({encours})")
    contexte.close()


def main():
    """Lance les contrôles aux deux tailles d'écran, avec le faux pont, puis peu après minuit ; code 1 à la première erreur."""
    with sync_playwright() as moteur:
        navigateur = moteur.chromium.launch()
        controles_page_seule(navigateur, 1920, 1080)
        controles_page_seule(navigateur, 1366, 768)
        controles_pont(navigateur)
        controles_date(navigateur)
        navigateur.close()
    print("erreurs:", "aucune" if not erreurs else "\n  " + "\n  ".join(erreurs))
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
