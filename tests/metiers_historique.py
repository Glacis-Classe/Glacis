"""Historique des métiers (eleves/metiers-historique.js ).
Onglet « Par élève » (compte par métier, total, dernières semaines, ancien élève, élève sans métier) ; clic sur une
semaine → onglet « Par semaine » ; ajouter une semaine passée (refus d'une semaine future ou déjà là) ; remplacer un élève
(échange quand le remplaçant avait déjà un métier), ajouter un élève (déplacé depuis son autre métier), retirer ;
supprimer une semaine (annuler garde tout) ; l'équité du tirage suivant tient compte des corrections. Prénoms fictifs.
Hasard rejouable (graine fixe) : les métiers tirés à l'ouverture sont les mêmes à chaque passage, un échec se rejoue.
"""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

ELEVES = ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaby", "Hugo", "Inès", "Jules", "Kim", "Lou"]
PREP = (
    """(() => { Store.set('eleves', {liste:%s, horsTirage:[], niveaux:['CP']});
  const m = structuredClone(Metiers.data()); m.exclus = ['Lou'];
  m.semaines = {'2026-10-12':{distrib:['Alice','Bruno'], ramass:['Chloé','David'], rang:['Emma','Farid'], effaceur:['Gaby'], facteur:['Hugo','Inès'], date:['Zoé']},
                '2026-10-19':{distrib:['Alice','Jules'], ramass:['Kim','Bruno'], rang:[], effaceur:['Chloé'], facteur:[], date:['David']}};
  Store.set('metiers', m); })(), 0"""
    % ELEVES
)
SEM = "(w => Metiers.data().semaines[w])"
# hasard rejouable (mulberry32, graine fixe, comme tests/captures.py)
HASARD_FIXE = """(() => { let g = 20261105; Math.random = () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })()"""


async def ouvrir_l_historique(erreurs, playwright):
    """Ouvre l'historique des métiers et vérifie ce qu'il montre au départ."""
    navigateur = await lancer(playwright)
    contexte = await navigateur.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
    await contexte.add_init_script(HASARD_FIXE)
    page = await contexte.new_page()
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    evaluer = page.evaluate
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await evaluer("document.querySelectorAll('.toast,.fondDeDialogue').forEach(t => t.remove()), 0")
    await evaluer(PREP)
    await evaluer("Metiers.hOnglet = 'eleve'; Metiers.historique(), 0")
    await page.wait_for_selector("#panneau-mtHist .tableauRegistre")

    # ---------- par élève ----------
    resultat = await evaluer(
        """(() => { const l = [...document.querySelectorAll('#panneau-mtHist .tableauRegistre tbody tr')].map(tr => [tr.querySelector('td b').textContent, tr.className, tr.querySelector('td').textContent, tr.querySelector('td:nth-last-child(2)').textContent]);
          return {l, sem:document.querySelector('#panneau-mtHist .ongletsEnPiste .small').textContent}; })()"""
    )
    par = {n: (classe, total_eleve, tot) for n, classe, total_eleve, tot in resultat["l"]}
    verifier(resultat["sem"] == "2 semaines enregistrées", f"nombre de semaines : {resultat['sem']}")
    verifier(
        par["Alice"][2] == "2" and par["Bruno"][2] == "2" and par["Jules"][2] == "1" and par["Lou"][2] == "0",
        f"totaux par élève : {par}",
    )
    verifier(
        "ancien" in par.get("Zoé", ("",))[0] and "ancien élève" in par["Zoé"][1],
        f"prénom absent de la liste : ancien élève, gardé dans l'historique ({par.get('Zoé')})",
    )
    verifier("sans métier" in par["Lou"][1], "élève exclu des métiers signalé")
    verifier(
        [n for n, *_ in resultat["l"]][: len(ELEVES)] == ELEVES, "élèves dans l'ordre de la liste, anciens à la fin"
    )
    n = await evaluer(
        "[...document.querySelectorAll('#panneau-mtHist .tableauRegistre tbody tr')].find(tr => tr.querySelector('b').textContent === 'Alice').querySelector('.celluleNombreRegistre:not(.zero)').textContent"
    )
    verifier(n == "2", f"Alice : deux semaines de distributrice ({n})")
    # un clic sur une semaine ouvre « Par semaine », la semaine choisie en évidence
    await page.click("#panneau-mtHist .metiersHistoriqueSemaine[data-semaine-aller='2026-10-12']")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer(
            "[Metiers.hOnglet, document.querySelector('#mhw-2026-10-12').classList.contains('elementChoisi')]"
        )
        == ["semaine", True],
        "clic sur une semaine : onglet « Par semaine », ligne en évidence",
    )
    return navigateur, contexte, page, evaluer, resultat


async def verifier_ajouter_une_semaine_passee(page, evaluer, resultat):
    """Vérifie l'ajout d'une semaine passée (une semaine future est refusée)."""
    # ---------- ajouter une semaine passée ----------
    await page.fill("#metiersHistoriqueDate", "2026-11-20")
    await page.click("#metiersHistoriqueAjouter")
    await page.wait_for_timeout(150)
    verifier(await evaluer("Object.keys(Metiers.data().semaines).length") == 2, "semaine future refusée")
    await page.fill("#metiersHistoriqueDate", "2026-10-14")
    await page.click("#metiersHistoriqueAjouter")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer("Object.keys(Metiers.data().semaines).length") == 2,
        "semaine déjà enregistrée : pas de doublon (le mercredi désigne sa semaine)",
    )
    await page.fill("#metiersHistoriqueDate", "2026-10-07")
    await page.click("#metiersHistoriqueAjouter")
    await page.wait_for_timeout(150)
    resultat = await evaluer(SEM + "('2026-10-05')")
    verifier(
        resultat is not None and all(valeur == [] for valeur in resultat.values()) and len(resultat) == 6,
        f"semaine passée ajoutée au lundi, vide, avec ses six métiers : {resultat}",
    )

    # ---------- remplacer : échange avec un élève qui avait déjà un métier ----------
    await page.click(
        "#panneau-mtHist button.tag[data-semaine-metier='2026-10-19'][data-poste-metier='distrib'][data-eleve-metier='Jules']"
    )
    await page.wait_for_selector("#panneau-mtPick")
    verifier(
        await evaluer("document.querySelector('#panneau-mtPick [data-eleve-metier=\"Kim\"]').classList.contains('vu')"),
        "élève déjà occupé cette semaine-là signalé",
    )
    await page.click("#panneau-mtPick [data-eleve-metier='Kim']")
    await page.wait_for_timeout(150)
    resultat = await evaluer(SEM + "('2026-10-19')")
    verifier(
        resultat["distrib"] == ["Alice", "Kim"] and resultat["ramass"] == ["Jules", "Bruno"],
        f"remplacer Jules par Kim : les deux métiers sont échangés ({resultat})",
    )
    verifier(await evaluer("document.querySelectorAll('#panneau-mtPick').length") == 0, "la fenêtre de choix se ferme")
    # ---------- ajouter un élève : déplacé depuis son autre métier ----------
    await page.click(
        "#panneau-mtHist .metiersHistoriqueAjoutEleve[data-semaine-metier='2026-10-19'][data-poste-metier='rang']"
    )
    await page.wait_for_selector("#panneau-mtPick")
    await page.click("#panneau-mtPick [data-eleve-metier='David']")
    await page.wait_for_timeout(150)
    resultat = await evaluer(SEM + "('2026-10-19')")
    verifier(
        resultat["rang"] == ["David"] and resultat["date"] == [],
        f"ajouter David aux chefs de rang : retiré de « Date » ({resultat})",
    )


async def verifier_retirer_une_semaine(page, evaluer):
    """Vérifie le retrait d'une semaine."""
    # ---------- retirer ----------
    await page.click(
        "#panneau-mtHist button.tag[data-semaine-metier='2026-10-19'][data-poste-metier='effaceur'][data-eleve-metier='Chloé']"
    )
    await page.wait_for_selector("#metiersHistoriqueRetirer")
    await page.click("#metiersHistoriqueRetirer")
    await page.wait_for_timeout(150)
    verifier(await evaluer(SEM + "('2026-10-19').effaceur") == [], "retirer Chloé du métier d'effaceur")
    verifier(
        await evaluer("!!document.querySelector('#mhw-2026-10-19.elementChoisi')"),
        "la semaine corrigée reste en évidence",
    )

    # ---------- supprimer une semaine : annuler garde tout ----------
    await page.click("#mhw-2026-10-05 [data-sup]")
    await page.wait_for_selector(".fondDeDialogue")
    await page.click(".fondDeDialogue [data-annuler]")
    await page.wait_for_timeout(100)
    verifier(await evaluer("!!Metiers.data().semaines['2026-10-05']"), "annuler : la semaine reste")
    await page.click("#mhw-2026-10-05 [data-sup]")
    await page.wait_for_selector(".fondDeDialogue")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_timeout(150)
    verifier(
        await evaluer("!Metiers.data().semaines['2026-10-05'] && !document.querySelector('#mhw-2026-10-05')"),
        "supprimer : la semaine quitte l'historique et le tableau",
    )

    # ---------- les corrections comptent pour l'équité du tirage suivant ----------
    # la semaine passée, corrigée dans l'historique : tous distributeurs sauf Kim (et Lou, sans métier) → Kim est tiré
    await evaluer(
        """(() => { const m = structuredClone(Metiers.data()); delete m.semaines[Metiers.semaine()]; m.semaines = {};
          m.postes = [{id:'distrib', nom:'Distributeurs', nombre:20, icone:'distrib'}]; m.semaines['2026-10-26'] = {distrib:[]}; Store.set('metiers', m);
          Metiers.hOnglet = 'semaine'; Metiers.majVues(); return 0; })()"""
    )
    for nom in ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaby", "Hugo", "Inès", "Jules"]:
        await page.click(
            "#panneau-mtHist .metiersHistoriqueAjoutEleve[data-semaine-metier='2026-10-26'][data-poste-metier='distrib']"
        )
        await page.wait_for_selector("#panneau-mtPick")
        await page.click(f"#panneau-mtPick [data-eleve-metier='{nom}']")
        await page.wait_for_timeout(80)
    verifier(len(await evaluer(SEM + "('2026-10-26').distrib")) == 10, "dix distributeurs ajoutés à la main")
    tires = set()
    for _ in range(8):
        tires.add(
            await evaluer(
                "(() => { const m = structuredClone(Metiers.data()); m.postes[0].nombre = 1; Store.set('metiers', m); Metiers.attribuer(); return Metiers.data().semaines[Metiers.semaine()].distrib[0]; })()"
            )
        )
    verifier(tires == {"Kim"}, f"tirage suivant : l'élève qui n'a pas été distributeur la semaine corrigée ({tires})")


async def verifier_retour_par_eleve(navigateur, contexte, page, evaluer):
    """Vérifie le retour à l'onglet « Par élève »."""
    # ---------- retour à « Par élève » ----------
    await evaluer("Metiers.majVues(), 0")
    await page.click("#panneau-mtHist [data-onglet-historique='eleve']")
    await page.wait_for_timeout(100)
    verifier(
        await evaluer(
            "Metiers.hOnglet === 'eleve' && !!document.querySelector('#panneau-mtHist .tableauRegistre:not(.tableauRegistreSemaines)')"
        ),
        "retour à l'onglet « Par élève »",
    )
    # ---------- panneau « Remplacer » : un autre prénom le rouvre au lieu de le fermer (26 novembre 2026) ----------
    await evaluer("Panneaux.fermer('mtHist'), 0")
    await evaluer(PREP)  # les métiers de la semaine en cours sont tirés à l'ouverture du panneau
    await evaluer(
        "(() => { const m = structuredClone(Metiers.data()); m.postes[0].nombre = 3; Store.set('metiers', m); })(), 0"
    )
    await evaluer("Tirage.ouvrir('metiers'), 0")
    await page.wait_for_selector("#metiersRefaireTirage")
    # le titre de la fenêtre seul (« Remplacer Kim ») : les premiers caractères de toute la fenêtre y ajoutaient le début
    # du texte qui suit quand le prénom est court (« Remplacer KimA »)
    titre = "(document.querySelector('#panneau-remplacementMetier .panneauEntete .titreDuPanneau')?.textContent.trim() ?? null)"
    noms = await evaluer("[...document.querySelectorAll('.metierEleves .tag')].slice(0, 2).map(t => t.dataset.eleve)")
    await evaluer("document.querySelectorAll('.metierEleves .tag')[0].click(), 0")
    await page.wait_for_timeout(120)
    titre1 = await evaluer(titre)
    await evaluer("document.querySelectorAll('.metierEleves .tag')[1].click(), 0")
    await page.wait_for_timeout(120)
    titre2 = await evaluer(titre)
    await evaluer("document.querySelectorAll('.metierEleves .tag')[1].click(), 0")
    await page.wait_for_timeout(120)
    titre3 = await evaluer(titre)
    verifier(
        titre1 == f"Remplacer {noms[0]}" and titre2 == f"Remplacer {noms[1]}" and titre3 is None,
        f"clic sur un autre prénom : le panneau passe de l'un à l'autre ; second clic sur le même : fermé ({titre1}, {titre2}, {titre3})",
    )
    await contexte.close()
    await navigateur.close()


async def main():
    """Vérifie l'historique des métiers : ajouter une semaine passée, retirer, retour à « Par élève »."""
    erreurs = []
    async with async_playwright() as playwright:
        navigateur, contexte, page, evaluer, resultat = await ouvrir_l_historique(erreurs, playwright)

        await verifier_ajouter_une_semaine_passee(page, evaluer, resultat)
        await verifier_retirer_une_semaine(page, evaluer)

        await verifier_retour_par_eleve(navigateur, contexte, page, evaluer)
    print("erreurs:", erreurs or "aucune")


asyncio.run(main())
