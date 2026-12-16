"""Copie de sortie d'une fenêtre fermée (feuille de route 6.0, étape 1, 17 novembre 2026).
Animé (sans « mouvements réduits ») : une fenêtre fermée laisse une copie inerte qui joue sa sortie (coeur/animations.js) ;
rouverte aussitôt, la copie s'efface avant la construction : aucun identifiant en double dans la page, chaque élément
intérieur trouvé par getElementById est dans la fenêtre vivante. Fermée sans réouverture, la copie disparaît d'elle-même.
Passe sur tous les outils de la boîte à outils. Aucun prénom d'élève."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# identifiants portés deux fois ; éléments intérieurs de la fenêtre que getElementById ne trouve pas chez elle
ETAT = """id => { const vus = {}; document.querySelectorAll('[id]').forEach(e => vus[e.id] = (vus[e.id] || 0) + 1);
  const doubles = Object.keys(vus).filter(k => vus[k] > 1), p = document.getElementById('p-' + id);
  const ailleurs = p ? [...p.querySelectorAll('[id]')].filter(e => document.getElementById(e.id) !== e).map(e => e.id) : ['(fenêtre absente)'];
  return {doubles, ailleurs, copies:document.querySelectorAll('[data-sortie]').length}; }"""


async def main():
    """Lance le navigateur et vérifie la copie inerte d'une fenêtre fermée, qui joue sa sortie puis s'efface."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="no-preference")
        page = await contexte.new_page()
        page.on("pageerror", lambda e: erreurs.append(str(e)))
        await page.goto(url() + "?t=2026-11-05T10:20")
        await page.click("#btnStart")
        await page.wait_for_timeout(800)
        await page.evaluate("document.querySelectorAll('.toast,.dlgFond').forEach(t => t.remove())")
        ids = await page.evaluate("OUTILS.filter(o => typeof o.ouvrir === 'function').map(o => o.id)")
        verifier(len(ids) >= 5, f"outils trouvés : {ids}")
        essayes = 0
        for identifiant in ids:
            ouvert = await page.evaluate(
                """async o => { const t = OUTILS.find(x => x.id === o); try { t.ouvrir(); } catch (e) { return 'erreur : ' + e.message; }
              await new Promise(r => setTimeout(r, 250)); const p = document.querySelector('.panel[id^=p-]:not([data-sortie])');
              return p ? p.id.slice(2) : ''; }""",
                identifiant,
            )
            if not ouvert:
                continue  # outil qui n'ouvre pas de fenêtre (ex. plein écran)
            if ouvert.startswith("erreur"):
                verifier(False, f"{identifiant} : {ouvert}")
                continue
            # sortie seule : une copie, puis plus rien
            resultat = await page.evaluate(
                """async id => { Panneaux.fermer(id); const pendant = document.querySelectorAll('[data-sortie]').length;
              for (let i = 0; i < 60 && document.querySelector('[data-sortie]'); i++) await new Promise(r => setTimeout(r, 50));   // 200 ms d'animation, plus sous la charge
              return [pendant, document.querySelectorAll('[data-sortie]').length]; }""",
                ouvert,
            )
            if resultat[0] == 0:
                continue  # fenêtre sans copie de sortie (iframe, vidéo, dessin)
            essayes += 1
            verifier(resultat[1] == 0, f"{identifiant} : la copie de sortie disparaît d'elle-même ({resultat})")
            # réouverture immédiate : la copie s'efface, aucun doublon
            resultat = await page.evaluate(
                """async ([o, id]) => { const t = OUTILS.find(x => x.id === o); t.ouvrir(); Panneaux.fermer(id); t.ouvrir();
              await new Promise(r => setTimeout(r, 30)); return ("""
                + ETAT
                + """)(id); }""",
                [identifiant, ouvert],
            )
            verifier(
                not resultat["doubles"],
                f"{identifiant} : aucun identifiant en double après réouverture immédiate ({resultat['doubles'][:5]})",
            )
            verifier(
                not resultat["ailleurs"],
                f"{identifiant} : les éléments de la fenêtre vivante sont ceux que trouve getElementById ({resultat['ailleurs'][:5]})",
            )
            verifier(
                resultat["copies"] == 0,
                f"{identifiant} : plus de copie de sortie de cette fenêtre ({resultat['copies']})",
            )
            await page.evaluate("id => Panneaux.fermer(id)", ouvert)
            await page.wait_for_timeout(400)
        verifier(essayes >= 5, f"fenêtres essayées avec leur copie de sortie : {essayes}")
        print("fenêtres essayées :", essayes)
        await contexte.close()
        await navigateur.close()
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
