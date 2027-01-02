"""Outils (audit du 12 novembre 2026) : ce que les outils écrivent et calculent.
Nombres en lettres (0 à 999 comparés à une référence, quelques valeurs au-delà), phrases de l'horloge (midi et minuit),
présentations de l'horloge (CP : heures entières), conversions, fractions, monnaie, message de la balance (Égalités),
100 dans le tableau des nombres, zoom de la droite graduée, touche Espace avec chronomètre et flash ouverts.
Charte des outils (14 novembre 2026) : pictogrammes au lieu des symboles, commandes d'au moins 32 px, repères du thermomètre,
cadenas visible des onglets d'un outil personnel."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, verifier

# Référence des nombres en lettres : orthographe rectifiée (décision D1 du 22 novembre 2026, B.O. 2024 : « six-cent-trente-cinq »).
# Écrite à part du code de l'application : une liste de mots, que l'on relie ensuite par des traits d'union.
UNITES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split()
DIZAINES = {2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante"}


def mots(n):
    """Écrit un nombre en lettres, mot à mot, comme l'attend l'outil (soixante et onze, quatre-vingts, cent...)."""
    if n < 17:
        return [UNITES[n]]
    if n < 20:
        return ["dix", UNITES[n - 10]]
    if n < 70:
        dizaines, unites = divmod(n, 10)
        return [DIZAINES[dizaines]] + ([] if unites == 0 else ["et", "un"] if unites == 1 else [UNITES[unites]])
    if n < 80:
        return ["soixante"] + (["et", "onze"] if n == 71 else mots(n - 60))
    if n < 100:
        return ["quatre", "vingts"] if n == 80 else ["quatre", "vingt"] + mots(n - 80)
    centaines, reste = divmod(n, 100)
    return (["cent"] if centaines == 1 else [UNITES[centaines], "cent" + ("" if reste else "s")]) + (
        mots(reste) if reste else []
    )


def ref(n):
    return "-".join(mots(n))


ESPACE_INSECABLE = " "  # espace insécable des milliers


async def ouvrir_les_outils(playwright):
    """Ouvre Glacis et prépare les outils à vérifier."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    errs = []
    page = await (await navigateur.new_context(viewport={"width": 1920, "height": 1080})).new_page()
    page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await page.goto(url() + "?t=2026-11-05T10:20")
    await page.click("#btnStart")
    await page.wait_for_timeout(800)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    requete = page.evaluate

    # --- C4 : nombres en lettres ---
    code = await requete("Array.from({length:1000}, (_, n) => enLettres(n))")
    ecarts = [(n, code[n], ref(n)) for n in range(1000) if code[n] != ref(n)]
    verifier(not ecarts, f"enLettres 0-999 : {ecarts[:5]}")
    grands_nombres = await requete("[1000, 1500, 2026, 80000, 1000000, 1234567, -1500].map(n => enLettres(n))")
    verifier(
        grands_nombres
        == [
            "mille",
            "mille-cinq-cents",
            "deux-mille-vingt-six",
            "quatre-vingt-mille",
            "un million",
            "un million deux-cent-trente-quatre-mille-cinq-cent-soixante-sept",
            "moins mille-cinq-cents",
        ],
        f"enLettres ≥ 1000 : {grands_nombres}",
    )
    verifier(await requete("enLettres(1, true) + '|' + enLettres(21, true)") == "une|vingt-et-une", "féminin conservé")
    return navigateur, errs, page, requete


async def verifier_phrases_de_l_horloge(requete):
    """Vérifie les phrases de l'horloge (C1, C2)."""
    # --- C1, C2 : phrases de l'horloge ---
    resultat = await requete("""(() => { const out = {}; const p = Store.get('prefs');
        for (const pres of ['ce1', 'ce2', 'cm']){ p.horloge = {pres, reponse:true}; Store.set('prefs', p); out[pres] = [];
          for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m += 5){ const e = Horloge.ecrit(h, m); out[pres].push([h, m, e.mots, e.autre]); } }
        return out; })()""")
    for pres, lignes in resultat.items():
        for h, minute, mots, autre in lignes:
            if (h, minute) in (
                (11, 35),
                (11, 40),
                (11, 45),
                (11, 50),
                (11, 55),
                (23, 35),
                (23, 40),
                (23, 45),
                (23, 50),
                (23, 55),
            ):
                verifier(
                    ("midi moins" in mots or "minuit moins" in mots)
                    and not any(x in mots for x in ("matin", "soir", "après-midi")),
                    f"{pres} {h}:{minute} → {mots}",
                )
                verifier(
                    not any(x in autre for x in ("midi moins", "minuit moins")),
                    f"{pres} {h}:{minute} autre → {autre}",
                )
    ce1 = {(h, minute): (mots, autre) for h, minute, mots, autre in resultat["ce1"]}
    verifier(ce1[(11, 45)][0] == "Il est midi moins le quart.", f"11:45 → {ce1[(11, 45)]}")
    verifier(ce1[(23, 45)][0] == "Il est minuit moins le quart.", f"23:45 → {ce1[(23, 45)]}")
    verifier(ce1[(9, 45)][0] == "Il est dix heures moins le quart du matin.", f"9:45 → {ce1[(9, 45)]}")
    verifier(
        ce1[(14, 15)][0] == "Il est deux heures et quart de l'après-midi." and ce1[(14, 15)][1].startswith("ou 2 h 15"),
        f"14:15 → {ce1[(14, 15)]}",
    )
    verifier(ce1[(15, 0)][0] == "Il est trois heures de l'après-midi.", f"15:00 → {ce1[(15, 0)]}")
    verifier(ce1[(19, 35)][0] == "Il est huit heures moins vingt-cinq du soir.", f"19:35 → {ce1[(19, 35)]}")
    return resultat, pres


async def verifier_presentations_de_l_horloge(requete, pres):
    """Vérifie les présentations de l'horloge (C1)."""
    # --- C1 : présentations ---
    pres = await requete(
        "Object.fromEntries(Object.entries(PRES_HORLOGE).map(([k, v]) => [k, v.pas + '|' + v.minutes + '|' + v.h24 + '|' + !!v.duree]))"
    )
    verifier(
        pres
        == {
            "cp": "60|false|false|false",
            "ce1": "15|false|true|false",
            "ce2": "1|true|true|true",
            "cm": "1|true|true|true",
        },
        f"présentations : {pres}",
    )
    resultat_horloge = await requete(
        """(() => { const p = Store.get('prefs'); p.horloge = {pres:'cp', reponse:true}; Store.set('prefs', p);
        const bad = [], N = 400; let pas = Horloge.pas();
        for (let i = 0; i < N; i++){ Horloge.hasard(); if (Horloge.minute !== 0 || Horloge.h < 1 || Horloge.h > 12) bad.push(Horloge.h + ':' + Horloge.minute); }
        for (let i = 0; i < N; i++){ Horloge.aPlacer(); if (!Horloge.cible || Horloge.cible.minute !== 0 || Horloge.cible.h < 1 || Horloge.cible.h > 12) bad.push('placer ' + JSON.stringify(Horloge.cible)); }
        const v = new Set(); for (let i = 0; i < N; i++){ Horloge.hasard(); v.add(Horloge.h); }
        p.horloge = {pres:'cp', demi:true, reponse:true}; Store.set('prefs', p); const pasDemi = Horloge.pas(), demi = [];
        for (let i = 0; i < N; i++){ Horloge.hasard(); if (![0, 30].includes(Horloge.minute) || Horloge.h < 1 || Horloge.h > 12) demi.push(Horloge.h + ':' + Horloge.minute); }
        p.horloge = {pres:'cp', quarts:true}; Store.set('prefs', p); const ancien = {demi:Horloge.prefs().demi, pas:Horloge.pas(), quarts:Horloge.prefs().quarts};
        p.horloge = {pres:'ce1'}; Store.set('prefs', p); const pas1 = Horloge.pas(), h24 = new Set(), m1 = new Set();
        for (let i = 0; i < 600; i++){ Horloge.hasard(); h24.add(Horloge.h); m1.add(Horloge.minute); }
        p.horloge = {pres:'cp', reponse:true}; Store.set('prefs', p);
        return {pas, bad:bad.slice(0, 5), nbHeures:v.size, pasDemi, demi:demi.slice(0, 5), ancien, pas1, ce1h:Math.max(...h24), ce1m:[...m1].sort((a, b) => a - b).join()}; })()"""
    )
    verifier(
        resultat_horloge["pas"] == 60 and not resultat_horloge["bad"],
        f"CP heures entières : {resultat_horloge['pas']} {resultat_horloge['bad']}",
    )
    verifier(
        resultat_horloge["nbHeures"] == 12,
        f"toutes les heures de 1 à 12 sont tirées : {resultat_horloge['nbHeures']}",
    )
    verifier(
        resultat_horloge["pasDemi"] == 30 and not resultat_horloge["demi"],
        f"CP + demi-heures : {resultat_horloge['pasDemi']} {resultat_horloge['demi']}",
    )
    verifier(
        resultat_horloge["ancien"] == {"demi": True, "pas": 30, "quarts": None},
        f"ancienne préférence « quarts » : {resultat_horloge['ancien']}",
    )
    verifier(
        resultat_horloge["pas1"] == 15 and resultat_horloge["ce1h"] > 12 and resultat_horloge["ce1m"] == "0,15,30,45",
        f"CE1 : {resultat_horloge['pas1']} {resultat_horloge['ce1h']} {resultat_horloge['ce1m']}",
    )
    return resultat_horloge


async def verifier_aiguilles_de_l_horloge(page, requete):
    """Vérifie les boutons et le glisser des aiguilles."""
    # boutons et glisser des aiguilles
    await requete("Horloge.ouvrir(), 0")
    await page.wait_for_timeout(500)
    verifier(
        await page.locator("#panneau-horloge [data-outil-mode]").count() == 0,
        "CP : pas de boutons ± minutes (ils doubleraient ± 1 h)",
    )
    await page.click("#panneau-horloge .boutonReglagesPanneau")  # présentation et demi-heures sont dans le tiroir ⚙
    verifier(await page.locator("#panneau-horloge #horlogeDemiHeure").count() == 1, "CP : case « demi-heures »")
    await page.click("#panneau-horloge .boutonReglagesPanneau")
    await requete("Horloge.poser(3, 0, true), 0")
    await page.wait_for_timeout(100)
    boite_horloge = await page.locator("#horlogeDessinSvg").bounding_box()
    centre_x, centre_y = (
        boite_horloge["x"] + boite_horloge["width"] / 2,
        boite_horloge["y"] + boite_horloge["height"] / 2,
    )
    RAYON = boite_horloge["width"] / 2
    import math

    def pos(deg, fraction):
        """Donne la position à l'écran d'un point de l'horloge : un angle et une fraction du rayon."""
        return (
            centre_x + math.sin(math.radians(deg)) * RAYON * fraction,
            centre_y - math.cos(math.radians(deg)) * RAYON * fraction,
        )

    abscisse, ordonnee = pos(90, 0.45)
    await page.mouse.move(abscisse, ordonnee)
    await page.mouse.down()
    x1, y1 = pos(150, 0.45)
    await page.mouse.move(x1, y1, steps=6)
    x2, y2 = pos(180, 0.8)
    await page.mouse.move(x2, y2, steps=6)
    await page.mouse.up()
    heure_minute = await requete("[Horloge.h, Horloge.minute]")
    verifier(heure_minute == [6, 0], f"CP : glisser l'aiguille des heures de 3 h à 6 h : {heure_minute}")
    abscisse, ordonnee = pos(180, 0.85)
    await page.mouse.move(abscisse, ordonnee)
    await page.mouse.down()
    x1, y1 = pos(60, 0.85)
    await page.mouse.move(x1, y1, steps=8)
    await page.mouse.up()
    heure_minute = await requete("[Horloge.h % 12, Horloge.minute]")
    verifier(heure_minute[1] == 0, f"CP : la grande aiguille reste sur les heures entières : {heure_minute}")
    await page.screenshot(path="outils-horloge-cp.png")
    await requete("Horloge.regler(x => x.pres = 'ce1'), Horloge.construire(), 0")
    await page.wait_for_timeout(200)
    verifier(await page.locator("#panneau-horloge [data-outil-mode]").count() == 2, "CE1 : boutons ± 15 min")
    verifier(
        "15 min" in (await page.locator("#panneau-horloge [data-outil-mode='1']").get_attribute("title")),
        "CE1 : bouton « + 15 min »",
    )
    await page.screenshot(path="outils-horloge-ce1.png")
    await requete("Horloge.regler(x => x.pres = 'cp'), Panneaux.fermer('horloge'), 0")


async def verifier_chiffres_au_clavier(requete):
    """Tableau de conversion : un chiffre ou une virgule tapés dans une ligne changent le nombre de départ, et aucune égalité fausse ne reste."""
    lectures = await requete("""(async () => { const lus = [];
      const p = Store.get('prefs'); p.conversion = {fam: 'long'}; Store.set('prefs', p); Conversion.lignes = null; Conversion.rangDepartChoisi = null;
      Conversion.ouvrir(); await new Promise(r => setTimeout(r, 150));
      const fenetre = Conversion.fenetre, unites = Conversion.unites().map(unite => unite.nom);
      const taper = (colonne, touche) => fenetre.querySelector(`[data-rangee-chiffre="0"][data-colonne-chiffre="${colonne}"]`)
        .dispatchEvent(new KeyboardEvent('keydown', { key: touche, bubbles: true }));
      const lire = () => lus.push([fenetre.querySelector('#conversionNombre').value,
        unites[fenetre.querySelector('#conversionUniteDepart').value], fenetre.querySelector('#conversionResultat')?.textContent.trim() ?? '']);
      fenetre.querySelector('#conversionNombre').value = '3,25'; fenetre.querySelector('#conversionPlacer').click();
      taper(4, '7'); lire();
      fenetre.querySelector('#conversionConvertir')?.click(); taper(3, '8'); lire();
      taper(5, 'Delete'); taper(4, 'Delete'); taper(3, 'Delete'); lire();
      taper(3, '4'); taper(5, '6'); taper(3, ','); lire();
      lus.push(getComputedStyle(fenetre.querySelector('.conversionCase')).fontSize);
      Panneaux.fermer('conversion'); return lus; })()""")
    verifier(lectures[0] == ["3,75", "m", ""], f"3,25 m devient 3,75 m : {lectures[0]}")
    verifier(lectures[1][2] == "", f"un chiffre changé efface l'égalité d'avant : {lectures[1]}")
    verifier(lectures[2][0] == "" and lectures[2][2] == "", f"ligne vidée : plus de nombre de départ : {lectures[2]}")
    verifier(lectures[3] == ["4,06", "m", ""], f"une case vide entre deux chiffres se lit zéro : {lectures[3]}")
    verifier(float(lectures[4][:-2]) > 30, f"chiffres lisibles du fond de la classe : {lectures[4]}")


async def verifier_conversions(requete):
    """Le tableau de conversion présente les unités : on y place un nombre, et rien n'y convertit."""
    lignes = await requete("""(async () => { const lignes = [];
      const placer = async (famille, nombre, unite) => {
        const preferences = Store.get('prefs'); preferences.conversion = {fam: famille}; Store.set('prefs', preferences);
        Conversion.lignes = null; Conversion.rangDepartChoisi = null;
        if (!document.querySelector('#panneau-conversion')) Conversion.ouvrir(); else Conversion.construire();
        await new Promise(suite => setTimeout(suite, 150));
        const fenetre = Conversion.fenetre, liste = fenetre.querySelector('#conversionUniteDepart');
        fenetre.querySelector('#conversionNombre').value = nombre;
        liste.value = Conversion.unites().findIndex(proposee => proposee.nom === unite); liste.onchange();
        fenetre.querySelector('#conversionPlacer').click();
        lignes.push(Conversion.lignes.map(ligne => ligne.chiffres.map(chiffre => chiffre || '.').join('') + ' ' + ligne.virgule).join(' / ')); };
      await placer('long', '3,25', 'm'); await placer('long', '1,5', 'km'); await placer('masse', '2', 't');
      await placer('masse', '1500', 'g'); await placer('cont', '75', 'cL'); await placer('tout', '4', 'kg');
      return lignes; })()""")
    vide, vide_masse = "....... null", ".......... null"
    attendu = [
        f"...325. 3 / {vide} / {vide}",
        f"15..... 0 / {vide} / {vide}",
        f"2......... 0 / {vide_masse} / {vide_masse}",
        f"...1500... 6 / {vide_masse} / {vide_masse}",
        f"....75. 5 / {vide} / {vide}",
        f"4...... 0 / {vide} / {vide}",
    ]
    for rang, ligne_attendue in enumerate(attendu):
        verifier(lignes[rang] == ligne_attendue, f"placement {rang} : {lignes[rang]!r} au lieu de {ligne_attendue!r}")
    texte = await requete(
        """(() => { const texte = Conversion.fenetre.textContent; Panneaux.fermer('conversion'); return texte; })()"""
    )
    verifier("Convertir" not in texte and "=" not in texte, f"le tableau ne convertit plus : {texte[-120:]!r}")

    await verifier_chiffres_au_clavier(requete)

    # --- fractions en lettres ---
    fractions = await requete(
        "[[1,2],[3,2],[1,3],[3,4],[0,4],[5,6],[7,10],[35,100]].map(([n,d]) => fractionLettres(n,d))"
    )
    verifier(
        fractions
        == [
            "un demi",
            "trois demis",
            "un tiers",
            "trois quarts",
            "zéro quart",
            "cinq sixièmes",
            "sept dixièmes",
            "trente-cinq centièmes",
        ],
        f"fractions : {fractions}",
    )


async def verifier_monnaie(requete):
    """Vérifie la décomposition minimale de la monnaie."""
    # --- monnaie : décomposition minimale ---
    decompositions = await requete(
        """(() => { const p = Store.get('prefs'); p.monnaie = {centimes:false, total:true}; Store.set('prefs', p);
        return [48, 56, 99, 2].map(e => Monnaie.decomposer(e * 100).map(v => v / 100).join(' + ')); })()"""
    )
    verifier(
        decompositions == ["20 + 20 + 5 + 2 + 1", "50 + 5 + 1", "50 + 20 + 20 + 5 + 2 + 2", "2"],
        f"monnaie : {decompositions}",
    )

    # --- C9 : balance, mode Égalités ---
    bal = await requete(
        """(async () => { const p = Store.get('prefs'); p.balance = {mode:'nombres', totaux:true}; Store.set('prefs', p); Balance.gauche = []; Balance.droite = []; Balance.voir = false; Balance.ouvrir(); await new Promise(r => setTimeout(r, 200));
        const m = () => document.querySelector('#balanceZoneMessage').textContent, out = [];
        Balance.cote = 'gauche'; Balance.poser({type:'nombre', valeur:5, etiquette:'5'}); Balance.cote = 'droite'; Balance.poser({type:'nombre', valeur:2, etiquette:'2'}); Balance.poser({type:'nombre', valeur:2, etiquette:'2'}); Balance.poser({type:'nombre', valeur:1, etiquette:'1'}); out.push(m());
        Balance.poser({type:'nombre', valeur:1, etiquette:'1'}); out.push(m()); Balance.cote = 'gauche'; Balance.poser({type:'nombre', valeur:10, etiquette:'10'}); out.push(m());
        Balance.gauche = []; Balance.droite = []; Balance.cote = 'gauche'; Balance.poser({type:'nombre', valeur:5, etiquette:'5'}); Balance.cote = 'droite'; Balance.poser({type:'inconnue', valeur:5, etiquette:'?'}); out.push(m());
        Balance.regler(x => x.mode = 'masses'); Balance.gauche = []; Balance.droite = []; Balance.construire(); Balance.cote = 'gauche'; Balance.poser({type:'masse', valeur:100, etiquette:'100 g'}); out.push(m()); Panneaux.fermer('balance'); Balance.gauche = []; return out; })()"""
    )
    verifier(
        bal[0].startswith("Égalité : les deux côtés valent autant.") and "5 = 5" in bal[0] and "masse" not in bal[0],
        f"égalité : {bal[0]}",
    )
    verifier(
        "plus grand" in bal[1] and "droite" in bal[1] and not any(x in bal[1] for x in ("lourd", "masse")),
        f"déséquilibre à droite : {bal[1]}",
    )
    verifier("plus grand" in bal[2] and "gauche" in bal[2], f"déséquilibre à gauche : {bal[2]}")
    verifier(
        "=" not in bal[3]
        and "lourd" not in bal[3]
        and ("plus grand" in bal[3] or bal[3].startswith("Égalité : les deux côtés valent autant.")),
        f"avec « ? » caché, aucune somme : {bal[3]}",
    )
    verifier("plus lourd" in bal[4], f"mode Masses inchangé : {bal[4]}")

    # --- C5 : tableau des nombres ---
    tableau = await requete("""(() => { const p = Store.get('prefs'), out = {}; 
        p.tabNombres = {max:100, debut:1}; Store.set('prefs', p); let L = TabNombres.lignes(); out.d1 = [L.length, L.at(-1).join(','), TabNombres.nombres().length, TabNombres.nombres().includes(100)];
        p.tabNombres = {max:100, debut:0}; Store.set('prefs', p); L = TabNombres.lignes(); out.d0 = [L.length, L.at(-1).map(x => x ?? '.').join(','), TabNombres.nombres().length];
        p.tabNombres = {max:99, debut:1}; Store.set('prefs', p); out.m99 = TabNombres.nombres().length;
        p.tabNombres = {max:'100', debut:0}; Store.set('prefs', p); out.texte = TabNombres.prefs().max;
        p.tabNombres = {max:55, debut:0}; Store.set('prefs', p); out.inconnu = TabNombres.prefs().max;
        p.tabNombres = {max:99, debut:0}; Store.set('prefs', p); return out; })()""")
    verifier(tableau["d1"] == [10, "91,92,93,94,95,96,97,98,99,100", 100, True], f"dès 1 jusqu'à 100 : {tableau['d1']}")
    verifier(tableau["d0"] == [11, "100,.,.,.,.,.,.,.,.,.", 101], f"dès 0 jusqu'à 100 : {tableau['d0']}")
    verifier(
        tableau["m99"] == 99 and tableau["texte"] == 100 and tableau["inconnu"] == 99,
        f"anciennes préférences : {tableau}",
    )


async def verifier_droite_graduee(page, requete):
    """Vérifie la droite graduée (C6, C7)."""
    # --- C6, C7 : droite graduée ---
    droite = await requete(
        """(async () => { const att = () => new Promise(r => setTimeout(r, 150)), out = {}, p = Store.get('prefs');
        const zoom = async (pas, n) => { const p = Store.get('prefs'); p.droite = {debut:0, pas, graduations:20, nombres:'tous', mode:'zoom'}; Store.set('prefs', p); Droite.pile = [];
          if (!document.querySelector('#panneau-droite')) Droite.ouvrir(); else Droite.construire(); await att(); const r = [];
          for (let k = 0; k < n; k++){ Droite.regler(x => x.mode = 'zoom'); const av = Droite.prefs().pas; Droite.clic(2); await att(); r.push([Droite.prefs().pas, document.querySelector('.droitePasReglage b').textContent]); if (Droite.prefs().pas === av) break; }
          return r; };
        out.z25 = await zoom(25, 5); out.z2 = await zoom(2, 5); out.z05 = await zoom(0.5, 5); out.z001 = await zoom(0.01, 3);
        const t0 = document.querySelectorAll('.toast').length; out.toast = [...document.querySelectorAll('.toast')].map(t => t.textContent.trim()).join('|');
        const p2 = Store.get('prefs'); p2.droite = {debut:0, pas:1, graduations:20, nombres:'tous', mode:'nombres'}; Store.set('prefs', p2); Droite.pile = []; Droite.construire(); await att();
        out.x1_debut0 = document.querySelector('#droiteDessinSvg .droiteLigne').getAttribute('x1'); out.x0 = document.querySelector('#droiteDessinSvg .traitGraduation').getAttribute('x1');
        Droite.regler(x => x.debut = 5); Droite.construire(); await att(); out.x1_debut5 = document.querySelector('#droiteDessinSvg .droiteLigne').getAttribute('x1');
        Droite.regler(x => x.debut = 0); Panneaux.fermer('droite'); return out; })()"""
    )
    verifier(
        droite["z25"][:3] == [[2.5, "2,5"], [0.25, "0,25"], [0.025, "0,025"]]
        and droite["z25"][-1][0] == 0.025
        and len(droite["z25"]) == 4,
        f"zoom depuis 25 : {droite['z25']}",
    )
    verifier(
        droite["z2"][:3] == [[0.2, "0,2"], [0.02, "0,02"], [0.002, "0,002"]] and droite["z2"][-1][0] == 0.002,
        f"zoom depuis 2 : {droite['z2']}",
    )
    verifier(
        droite["z05"][:2] == [[0.05, "0,05"], [0.005, "0,005"]] and droite["z05"][-1][0] == 0.005,
        f"zoom depuis 0,5 : {droite['z05']}",
    )
    verifier(droite["z001"] == [[0.001, "0,001"], [0.001, "0,001"]], f"zoom depuis 0,01 puis refus : {droite['z001']}")
    verifier("On ne peut pas zoomer plus" in droite["toast"], f"message de refus : {droite['toast']}")
    verifier(
        droite["x1_debut0"] == droite["x0"],
        f"début 0 : le trait part de 0 ({droite['x1_debut0']} / {droite['x0']})",
    )
    verifier(droite["x1_debut5"] == "20", f"début 5 : le trait déborde à gauche ({droite['x1_debut5']})")
    await requete(
        """(() => { const p = Store.get('prefs'); p.droite = {debut:0, pas:1, graduations:20, nombres:'tous', mode:'nombres'}; Store.set('prefs', p); Droite.ouvrir(); })()"""
    )
    await page.wait_for_timeout(400)
    await page.screenshot(path="outils-droite-0.png")
    await requete("Panneaux.fermer('droite'), 0")


async def verifier_touche_espace(page, requete):
    """Vérifie la touche Espace (E6) : table, flash et chronomètre."""

    # --- E6 : touche Espace ---
    async def espace():
        await page.mouse.click(5, 300)
        await page.keyboard.press(" ")
        await page.wait_for_timeout(200)

    async def raz():
        await requete(
            "Chrono.raz(); TableMult.question = null; TableMult.montre = false; Panneaux.fermer('chrono'); Panneaux.fermer('multiplication'); Panneaux.fermer('minuteur'), 0"
        )

    # le flash est ouvert d'abord, le chronomètre est devant : Espace démarre le chronomètre
    await raz()
    await requete("TableMult.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete("TableMult.flash(), 0")
    await requete("Chrono.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await espace()
    etat = await requete("({chrono:Chrono.marche, reponse:TableMult.montre})")
    verifier(etat["chrono"] and not etat["reponse"], f"chronomètre au-dessus du flash : {etat}")
    # clic sur la fenêtre de la table : elle passe devant, Espace montre la réponse sans toucher au chronomètre
    await requete("Chrono.raz(), 0")
    await requete("Panneaux.devant(document.getElementById('panneau-multiplication')), 0")
    await espace()
    etat = await requete("({chrono:Chrono.marche, reponse:TableMult.montre})")
    verifier(not etat["chrono"] and etat["reponse"], f"flash au-dessus du chronomètre : {etat}")
    # sans flash, le chronomètre seul garde son comportement
    await raz()
    await requete("Chrono.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await espace()
    verifier(await requete("Chrono.marche"), "chronomètre seul : Espace le démarre")
    return espace, raz, etat


async def verifier_table_sans_flash(page, requete, espace, raz, etat):
    """Vérifie que, table ouverte sans flash, Espace ne fait rien à la table et que le chronomètre part."""
    # table ouverte sans flash : Espace ne fait rien à la table, le chronomètre part
    await requete("Chrono.raz(), TableMult.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete("Panneaux.devant(document.getElementById('panneau-multiplication')), 0")
    await espace()
    verifier(await requete("Chrono.marche"), "table sans flash : Espace agit sur le chronomètre")
    # flash seul
    await raz()
    await requete("TableMult.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete("TableMult.flash(), 0")
    await espace()
    verifier(await requete("TableMult.montre"), "flash seul : Espace montre la réponse")
    # minuteur au-dessus du flash et du chronomètre ; focus dans un champ : rien
    await raz()
    await requete("Chrono.ouvrir(), TableMult.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete("TableMult.flash(), 0")
    await requete("Minuteur.ouvrir(), 0")
    await page.wait_for_timeout(400)
    await requete("Minuteur.marche ?? Minuteur.fin ?? null")
    await espace()
    etat = await requete("({chrono:Chrono.marche, reponse:TableMult.montre})")
    verifier(
        not etat["chrono"] and not etat["reponse"],
        f"minuteur au-dessus : ni le chronomètre ni le flash ne réagissent : {etat}",
    )
    await raz()
    await requete("Chrono.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete(
        "(() => { const i = document.createElement('input'); i.id = 'testChamp'; document.body.append(i); i.focus(); })(), 0"
    )
    await page.keyboard.press(" ")
    await page.wait_for_timeout(150)
    verifier(not await requete("Chrono.marche"), "focus dans un champ : Espace n'agit pas")
    await requete("document.getElementById('testChamp').remove(), 0")
    await raz()


async def verifier_charte_des_outils(page, requete, resultat, resultat_horloge, raz):
    """Vérifie la charte des outils : pictogrammes au lieu des symboles, cibles d'au moins 32 px, repères."""
    # --- charte des outils : pictogrammes au lieu des symboles, cibles d'au moins 32 px, repères du
    #     thermomètre lisibles, cadenas visible pour les onglets d'un outil personnel ---
    await raz()
    for i in await requete("OUTILS.map(o => o.id)"):
        await requete(f"OUTILS.find(o => o.id === '{i}').ouvrir(), 0")
        await page.wait_for_timeout(900)
        resultat = await requete(
            """id => { const p = document.getElementById('panneau-' + id); if (!p) return null;
          const vis = x => x.checkVisibility(), SYM = /[⚑↺▼▲↷◀▶↩▭◯⟷▦▤✱✎＋✕✖🔒📌🎯👁🙈🖍📍]/u;
          const bt = [...p.querySelectorAll('.panneauCorps .btn, .panneauCorps .tableauNombresEntete, .panneauCorps .tablePastille, .panneauCorps .echantillonCouleur')].filter(vis);
          return {outil:p.classList.contains('outil'), symboles:bt.map(x => x.textContent.trim()).filter(t => SYM.test(t)),
            petits:bt.map(x => x.getBoundingClientRect()).filter(q => q.width < 31.5 || q.height < 31.5).length}; }""",
            i,
        )
        if resultat is None:
            # un outil sans fenêtre (le projecteur) : on l'éteint pour que son voile ne cache pas la suite
            await requete("Projecteur.eteindre(), 0")
            continue
        verifier(resultat["outil"], f"{i} : fenêtre sans la classe « outil »")
        verifier(not resultat["symboles"], f"{i} : symboles dans les commandes : {resultat['symboles']}")
        verifier(resultat["petits"] == 0, f"{i} : {resultat['petits']} commande(s) de moins de 32 px")
        await raz()
        await requete("document.querySelectorAll('.panel.outil').forEach(x => Panneaux.fermer(cleDuPanneau(x))), 0")
        await page.wait_for_timeout(300)
    await requete("Thermometre.ouvrir(), 0")
    await page.wait_for_timeout(300)
    await requete("Thermometre.regler(x => { x.min = -20; x.max = 40; x.reperes = true; }), Thermometre.dessiner(), 0")
    resultat_horloge = await requete(
        "[...document.querySelectorAll('#thermometreDessinSvg .thermometreRepereTexte')].map(x => [parseFloat(getComputedStyle(x).fontSize), x.querySelectorAll('tspan').length])"
    )
    verifier(
        resultat_horloge and all(taille >= 16 and n == 2 for taille, n in resultat_horloge),
        f"repères du thermomètre : {resultat_horloge}",
    )
    await raz()


async def verifier_piano_de_lecture(navigateur, errs, page, requete):
    """Vérifie que le Piano de lecture d'origine n'existe plus, ni créé d'office ni gardé dans une liste existante."""
    # le Piano de lecture d'origine n'existe plus : ni créé d'office, ni gardé dans une liste existante
    verifier(
        await requete("!OutilsPerso.liste().some(o => o.id === 'piano') && typeof Piano === 'undefined'"),
        "Piano de lecture encore présent au départ",
    )
    await requete(
        """(() => { const p = Store.get('prefs'); p.pianoMigre = true; p.outilsPerso = [{id:'piano', nom:'Piano de lecture', icone:'piano', faces:[{id:'simples', nom:'Sons simples'}]}, {id:'p:mien', nom:'Mon outil', icone:'image', faces:[{id:'a', nom:'A'}]}]; Store.set('prefs', p); })(), 0"""
    )
    verifier(
        await requete("OutilsPerso.liste().map(o => o.id).join()") == "p:mien",
        "ancien Piano de lecture non retiré de la liste (ou autre outil perdu)",
    )
    verifier(
        await requete("OPS_TYPES.cas[0]") == "Soustraction par dégroupement",
        "nom de la soustraction par dégroupement",
    )
    await requete(
        """(() => { const p = Store.get('prefs'); p.outilsPerso = [{id:'essaiV', nom:'Essai', icone:'piano', faces:[{id:'a', nom:'Face A'}, {id:'b', nom:'Face B'}]}]; Store.set('prefs', p); OutilsPerso.ouvrir('essaiV'); })(), 0"""
    )
    await page.wait_for_timeout(400)
    verifier(
        await page.locator("#panneau-o-essaiV [data-verrous]").count() == 1, "outil personnel : pas de cadenas visible"
    )
    await page.click("#panneau-o-essaiV [data-verrous]")
    await page.wait_for_timeout(200)
    await page.click('#panneau-o-essaiV [data-onglet-identifiant="b"]')
    await page.wait_for_timeout(200)
    verifier(
        await requete("OutilsPerso.get('essaiV').faces.find(f => f.id === 'b').verrou === true"),
        "cadenas : l'onglet B n'est pas verrouillé",
    )
    await page.click('#panneau-o-essaiV [data-onglet-identifiant="a"]')
    await page.wait_for_timeout(200)
    verifier(
        await requete("!OutilsPerso.get('essaiV').faces.find(f => f.id === 'a').verrou"),
        "cadenas : le dernier onglet ouvert a été verrouillé",
    )
    await page.click("#panneau-o-essaiV [data-verrous]")
    await page.wait_for_timeout(200)
    await page.click('#panneau-o-essaiV [data-onglet-identifiant="b"]')
    await page.wait_for_timeout(200)
    verifier(await requete("OutilsPerso.etat.essaiV.face") == "a", "onglet verrouillé ouvert d'un clic")
    await requete("(() => { const p = Store.get('prefs'); p.outilsPerso = []; Store.set('prefs', p); })(), 0")

    verifier(not errs, f"erreurs JavaScript : {errs[:3]}")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie les outils de classe : horloge, conversions, monnaie, droite graduée, touche Espace, charte des outils et Piano de lecture."""
    async with async_playwright() as playwright:
        navigateur, errs, page, requete = await ouvrir_les_outils(playwright)

        resultat, pres = await verifier_phrases_de_l_horloge(requete)

        resultat_horloge = await verifier_presentations_de_l_horloge(requete, pres)
        await verifier_aiguilles_de_l_horloge(page, requete)

        await verifier_conversions(requete)

        await verifier_monnaie(requete)

        await verifier_droite_graduee(page, requete)

        espace, raz, etat = await verifier_touche_espace(page, requete)
        await verifier_table_sans_flash(page, requete, espace, raz, etat)

        await verifier_charte_des_outils(page, requete, resultat, resultat_horloge, raz)
        await verifier_piano_de_lecture(navigateur, errs, page, requete)


asyncio.run(main())
