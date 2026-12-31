"""Emploi du temps (Excel à la demande, décision D1) : le fichier n'est plus relu tout seul ; import d'une grille
(fichier de référence : jours en colonnes, case à deux horaires, case fusionnée) avec aperçu des différences, matière
devinée à confirmer, import annulé sans effet, ajouts de Glacis gardés, « Annuler » ; export au format du modèle puis
réimport sans différence ; fichier modifié hors de Glacis protégé à l'export ; section des Réglages ; conseil de
l'assistant pour qui pilotait par Excel."""

import asyncio, base64, io, json, os
from playwright.async_api import async_playwright
from commun import url, lancer, FICHIERS, SORTIES, verifier

EDT = json.load(open(FICHIERS / "edt-exemple.json"))
GRILLE = base64.b64encode(open(FICHIERS / "emploi-du-temps-grille.xlsx", "rb").read()).decode()


FICHIER = "(() => { const b = atob(GRILLE), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], 'Emploi_du_temps_CP.xlsx'); })()"
ECRIRE = "(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('reglages', {create:true}), h = await r.getFileHandle('emploi-du-temps.xlsx', {create:true}), w = await h.createWritable(); await w.write(%s); await w.close(); })()"
LIRE = "(async () => { const d = await navigator.storage.getDirectory(), r = await d.getDirectoryHandle('reglages'), f = await (await r.getFileHandle('emploi-du-temps.xlsx')).getFile(); return [...new Uint8Array(await f.arrayBuffer())]; })()"
SIG = "JSON.stringify({j:Store.get('edt').jours, v:Store.get('edt').variantes, t:Store.get('edt').types})"


async def ouvrir_l_emploi_du_temps(playwright):
    """Ouvre Glacis et prépare un emploi du temps à comparer."""
    navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
    page = await (
        await navigateur.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True)
    ).new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(url() + "?t=2026-11-05T10:40")
    await page.click("#btnStart")
    await page.wait_for_timeout(700)
    await page.evaluate(
        "(async () => { const d = await navigator.storage.getDirectory(); for await (const k of d.keys()) await d.removeEntry(k, {recursive:true}); await Dossier.brancher(d); })()"
    )
    await page.wait_for_timeout(400)
    await page.evaluate(
        "Store.set('eleves', {...Store.get('eleves'), liste:['Alice','Bruno','Chloé','David'], horsTirage:[], niveaux:['CP']}); Code.exiger = async () => true"
    )
    await page.evaluate(f"window.GRILLE = '{GRILLE}'")
    # l'emploi du temps lu autrefois dans le fichier Excel, avec des ajouts faits dans Glacis (description, document, matière du volume)
    edt = dict(EDT)
    edt.update(
        {
            "source": "xlsx",
            "lu": "2026-11-02T08:00:00.000Z",
            "variantes": [
                {
                    "nom": "Cycle piscine",
                    "du": "2026-11-09",
                    "au": "2027-01-29",
                    "jour": "jeudi",
                    "portee": "creneaux",
                    "creneaux": [
                        {
                            "debut": "13:45",
                            "fin": "15:30",
                            "titre": "Piscine",
                            "type": "eps",
                            "icone": "vague",
                            "detail": "Groupe bleu",
                        }
                    ],
                }
            ],
        }
    )
    await page.evaluate(
        "e => { Store.set('edt', e); Store.set('cj', {jours:{}, imports:{}, bilans:{}}); assurerIdsCreneaux(); }",
        edt,
    )
    await page.evaluate(
        """(() => { const e = structuredClone(Store.get('edt')), l = e.jours.lundi[2]; l.ressources = [{type:'consignes', titre:'Consignes', texte:'Lire le texte'}]; l.compte = 'francais';
      e.jours.vendredi[15].ressources = [{type:'consignes', titre:'Ordre du jour', texte:'Règles de vie'}]; Store.set('edt', e); })()"""
    )
    return navigateur, page, errs


async def verifier_activite_ajoutee_a_14h25(page):
    """Vérifie qu'une grille ajoute l'activité manquante du vendredi à 14 h 25, matière devinée."""
    # le vendredi de Glacis n'a pas d'« Éducation musicale » à 14 h 25 : la grille l'ajoute, matière devinée
    await page.evaluate(
        "(() => { const e = structuredClone(Store.get('edt')); e.jours.vendredi = e.jours.vendredi.filter(s => s.debut !== '14:25'); Store.set('edt', e); })()"
    )
    id_lecture = await page.evaluate("Store.get('edt').jours.lundi[2].id")

    # ---------- le fichier n'est plus relu tout seul ----------
    verifier(
        await page.evaluate(
            "typeof EdtXlsx.verifier === 'undefined' && typeof EdtXlsx.modifieDansAppli === 'undefined'"
        ),
        "plus de relecture ni de garde des deux versions",
    )
    avant = await page.evaluate(SIG)
    await page.evaluate(ECRIRE % FICHIER)
    await page.evaluate("window.dispatchEvent(new Event('focus'))")
    await page.wait_for_timeout(1200)
    await page.evaluate("Dossier.recharger(), 0")
    await page.wait_for_timeout(1200)
    verifier(
        await page.evaluate(SIG) == avant and not await page.evaluate("!!document.querySelector('.fenetreDialogue')"),
        "fichier changé dans le dossier, retour sur la fenêtre, dossier relu : rien n'est remplacé, rien n'est demandé",
    )

    # ---------- conseil de l'assistant : l'emploi du temps se modifie maintenant dans Glacis ----------
    resultat = await page.evaluate(
        "(async () => { const c = await Assistant.contexte(false); return Assistant.conseils(c).map(x => x.regle); })()"
    )
    verifier("edt-excel" in resultat, f"conseil de transition proposé : {resultat}")
    return id_lecture, avant, resultat


async def verifier_lecture_de_la_grille(page, resultat):
    """Vérifie la lecture d'une grille (fichier de référence)."""
    # ---------- lecture d'une grille (fichier de référence) ----------
    analyse = await page.evaluate(
        f"(async () => {{ const r = EdtXlsx.analyser(await lireXlsx(await {FICHIER}.arrayBuffer())); return {{format:r.format, jours:Object.keys(r.jours), alertes:r.alertes.map(a => a.message),"
        f" ven:r.jours.vendredi.map(s => [s.debut, s.fin, s.titre, s.type, s.detail])}}; }})()"
    )
    verifier(
        analyse["format"] == "grille"
        and analyse["jours"] == ["lundi", "mardi", "jeudi", "vendredi"]
        and not analyse["alertes"],
        f"grille : quatre jours, sans alerte : {analyse['format']} {analyse['jours']} {analyse['alertes']}",
    )
    ven = {seance[0]: seance for seance in analyse["ven"]}
    verifier(
        ven.get("14:00", [None] * 4)[1:4] == ["14:25", "Anglais — séance B", "anglais"]
        and ven.get("14:25", [None] * 4)[1:4] == ["14:45", "Éducation musicale", "musique"],
        f"vendredi 14 h : deux créneaux séparés, « Éducation musicale » reconnue : {ven.get('14:00')} {ven.get('14:25')}",
    )
    verifier(
        ven.get("16:05", [None] * 5)[1:3] == ["16:30", "EMC — conseil d'élèves"] and "Règles de vie" in ven["16:05"][4],
        f"conseil d'élèves sur 25 minutes (case fusionnée) : {ven.get('16:05')}",
    )
    verifier(
        ven.get("10:10", [None] * 5)[2:5] == ["Récréation", "pause", "APQ : jeux collectifs dirigés (10 min)"]
        and ven.get("11:45", [None] * 4)[2:4] == ["Pause méridienne", "pause"],
        f"récréation et pause : {ven.get('10:10')} {ven.get('11:45')}",
    )
    verifier(len(analyse["ven"]) == 16, f"vendredi : 16 activités ({len(analyse['ven'])})")
    casses = await page.evaluate(
        """[EdtXlsx.casse('FRANÇAIS — PRODUCTION D\\'ÉCRITS'), EdtXlsx.casse('EPS — FIL A'), EdtXlsx.casse('Atelier Lecture'),
      EdtXlsx.caseGrille('ESPACE ET TEMPS   14 h 45 – 15 h 10\\nhistoire / géographie en alternance\\nANGLAIS — SÉANCE A   15 h 10 – 15 h 30', '14:45', '15:30').map(s => s.debut + '-' + s.fin + ' ' + s.titre + ' / ' + s.detail)]"""
    )
    verifier(
        casses[:3] == ["Français — production d'écrits", "EPS — fil A", "Atelier Lecture"]
        and casses[3]
        == [
            "14:45-15:10 Espace et temps / histoire / géographie en alternance",
            "15:10-15:30 Anglais — séance A / ",
        ],
        f"titres et case à deux horaires : {casses}",
    )

    # autres grilles : heures de début seules, case fusionnée sur plusieurs jours ; heures Excel en deux colonnes « Début », « Fin »
    resultat = await page.evaluate(
        """(() => { const l = [["", "Lundi", "Mardi"], ["8h30", "Accueil", "Accueil"], ["9h", "Lecture", "Lecture"], ["10h", "Récréation", ""], ["10h15", "Maths", "Maths"], ["11h30", "", ""]];
      l.fusions = [{ligneDebut:3, colonneDebut:1, ligneFin:3, colonneFin:2}]; const g = [["Début", "Fin", "LUNDI", "MARDI"], [0.3541666667, 0.375, "Rituels", "Rituels"], [0.5625, 0.6041666667, "EPS", "EPS"]];
      const t = l => l.map(s => s.debut + '-' + s.fin + ' ' + s.titre); return [t(EdtXlsx.analyser({EDT:l}).jours.mardi), t(EdtXlsx.analyser({X:g}).jours.lundi)]; })()"""
    )
    verifier(
        resultat
        == [
            ["08:30-09:00 Accueil", "09:00-10:00 Lecture", "10:00-10:15 Récréation", "10:15-11:30 Maths"],
            ["08:30-09:00 Rituels", "13:30-14:30 EPS"],
        ],
        f"autres grilles : {resultat}",
    )
    return resultat


async def verifier_apercu_et_annuler(page, avant):
    """Vérifie l'aperçu de l'import et que « Annuler » à l'aperçu ne change rien."""
    # ---------- import : aperçu, puis Annuler à l'aperçu ne change rien ----------
    await page.evaluate(f"window._imp = EdtXlsx.importer({FICHIER}), 0")
    await page.wait_for_timeout(500)
    dialogue = await page.evaluate(
        """(() => { const d = document.querySelector('.fenetreDialogue.dialogueApercuImport'); return d && {titres:[...d.querySelectorAll('.jourApercuImport h4')].map(h => h.textContent.trim()), devines:d.querySelectorAll('.devinetteImport').length,
      ok:d.querySelector('[data-ok]')?.textContent, texte:d.textContent}; })()"""
    )
    verifier(
        dialogue
        and any(texte.startswith("Vendredi") for texte in dialogue["titres"])
        and "grille" in dialogue["texte"]
        and "Appliquer" in (dialogue["ok"] or ""),
        f"aperçu des différences jour par jour : {dialogue and dialogue['titres']}",
    )
    verifier(
        dialogue and dialogue["devines"] >= 1 and "devinée" in dialogue["texte"],
        f"matières devinées signalées dans l'aperçu : {dialogue and dialogue['devines']}",
    )
    verifier(
        dialogue
        and "Éducation musicale" in dialogue["texte"]
        and "« Lecture » → « Français — le code »" in dialogue["texte"],
        "aperçu : activité ajoutée et titre modifié",
    )
    await page.screenshot(path="edt_excel_apercu.png")
    await page.click(".fenetreDialogue.dialogueApercuImport [data-annuler]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("window._imp") is False and await page.evaluate(SIG) == avant,
        "import annulé à l'aperçu : rien n'a changé",
    )


async def verifier_import_applique(page, id_lecture, resultat):
    """Vérifie l'import appliqué : matière confirmée, identifiants et ajouts de Glacis gardés."""
    # ---------- import appliqué : matière confirmée, identifiants et ajouts de Glacis gardés ----------
    await page.evaluate(f"window._imp = EdtXlsx.importer({FICHIER}), 0")
    await page.wait_for_timeout(500)
    k = await page.evaluate(
        "[...document.querySelectorAll('.fenetreDialogue.dialogueApercuImport .jourApercuImport li.aj')].find(li => /Éducation musicale/.test(li.textContent))?.querySelector('[data-matiere-devinee]')?.dataset.matiereDevinee"
    )
    verifier(k is not None, "« Éducation musicale » ajoutée, matière devinée à confirmer")
    if k is not None:
        verifier(
            await page.evaluate(f"document.querySelector('[data-dv-sel=\"{k}\"]').value") == "musique",
            "matière devinée : Musique",
        )
        await page.click(f'.fenetreDialogue.dialogueApercuImport [data-dv-ok="{k}"]')
        await page.wait_for_timeout(100)
        verifier(
            await page.evaluate(f"document.querySelector('[data-matiere-devinee=\"{k}\"]').classList.contains('ok')"),
            "un clic confirme la matière",
        )
    await page.click(".fenetreDialogue.dialogueApercuImport [data-ok]")
    await page.wait_for_timeout(800)
    verifier(await page.evaluate("window._imp") is True, "import appliqué")
    resultat = await page.evaluate(
        """(() => { const e = Store.get('edt'), l = e.jours.lundi.find(s => s.debut === '09:00'), v = e.jours.vendredi;
      return {jours:Object.keys(e.jours), lundi:[l.titre, l.id, l.ressources?.length, l.compte, l.type], ven:v.filter(s => s.debut >= '14:00' && s.debut < '14:45').map(s => s.titre + ':' + s.type),
        conseil:[v.find(s => s.debut === '16:05')?.fin, v.find(s => s.debut === '16:05')?.ressources?.length], variantes:e.variantes.map(x => x.nom), importe:e.importe?.format, source:e.source}; })()"""
    )
    verifier(
        resultat["jours"] == ["lundi", "mardi", "jeudi", "vendredi"] and resultat["importe"] == "grille",
        f"emploi du temps importé : {resultat['jours']} {resultat['importe']}",
    )
    verifier(
        resultat["lundi"] == ["Français — le code", id_lecture, 1, "francais", "francais"],
        f"créneau retrouvé : même identifiant, document et matière du volume gardés : {resultat['lundi']}",
    )
    verifier(
        resultat["ven"] == ["Anglais — séance B:anglais", "Éducation musicale:musique"],
        f"vendredi 14 h : {resultat['ven']}",
    )
    verifier(
        resultat["conseil"] == ["16:30", 1],
        f"conseil d'élèves : 25 minutes, ordre du jour gardé : {resultat['conseil']}",
    )
    verifier(
        resultat["variantes"] == ["Cycle piscine"],
        f"une grille garde les périodes particulières : {resultat['variantes']}",
    )
    resultat = await page.evaluate(
        "(async () => { const c = await Assistant.contexte(false); return Assistant.conseils(c).map(x => x.regle); })()"
    )
    verifier("edt-excel" not in resultat, "conseil de transition retiré après un import")
    return resultat


async def verifier_annuler_l_import(page, avant, resultat):
    """Vérifie que « Annuler » défait l'import."""
    # « Annuler » défait l'import
    await page.evaluate("Preparer.ouvrir('type')")
    await page.wait_for_timeout(500)
    verifier(
        await page.evaluate("/Import du fichier Excel/.test($('#ppAnnuler').title)"),
        "« Annuler : Import du fichier Excel »",
    )
    await page.click("#ppAnnuler")
    await page.wait_for_timeout(600)
    verifier(await page.evaluate(SIG) == avant, "« Annuler » remet l'emploi du temps d'avant l'import")

    # ---------- Préparer › Emploi du temps : exporter, puis réimporter le fichier du dossier sans différence ----------
    verifier(
        await page.evaluate("!!$('#journeeExcelExport [data-edt-imp]') && !!$('#journeeExcelExport [data-edt-exp]')"),
        "boutons Importer et Exporter en haut de l'emploi du temps",
    )
    await page.click("#journeeExcelExport [data-edt-exp]")
    await page.wait_for_timeout(300)
    verifier(
        await page.evaluate("/modifié/.test($('.fenetreDialogue')?.textContent || '')"),
        "le fichier du dossier, modifié hors de Glacis, n'est pas remplacé sans accord",
    )
    await page.click(".fenetreDialogue [data-annuler]")
    await page.wait_for_timeout(300)
    verifier(
        len(await page.evaluate(LIRE)) == len(base64.b64decode(GRILLE)), "refusé : le fichier du dossier est gardé"
    )
    await page.click("#journeeExcelExport [data-edt-exp]")
    await page.wait_for_timeout(300)
    await page.click(".fenetreDialogue [data-ok]")
    await page.wait_for_timeout(900)
    resultat = await page.evaluate(
        "[!!Store.get('edt').exporte, !!Store.get('edt').fichier?.taille, /Exporté/.test($('#journeeExcelExport')?.textContent || '')]"
    )
    verifier(resultat == [True, True, True], f"export dans le dossier noté : {resultat}")
    await page.evaluate("Preparer.rendre()")
    return resultat


async def verifier_export_excel(page, avant, resultat):
    """Vérifie l'export en classeur Excel et son remplacement sans question."""
    await page.wait_for_timeout(300)
    await page.click("#journeeExcelExport [data-edt-exp]")
    await page.wait_for_timeout(700)
    verifier(
        not await page.evaluate("!!document.querySelector('.fenetreDialogue')"),
        "second export : le fichier exporté par Glacis est remplacé sans question",
    )
    # le classeur exporté est relu avec openpyxl : son contenu doit refléter l'emploi du temps
    data = bytes(await page.evaluate(LIRE))
    chemin = os.path.join(SORTIES, "edt-export.xlsx")
    open(chemin, "wb").write(data)
    try:
        import openpyxl

        classeur = openpyxl.load_workbook(chemin)
        feuille = classeur["Semaine type"]
        lignes = [ligne for ligne in feuille.iter_rows(min_row=2, values_only=True) if ligne[0]]
        verifier(
            len(lignes) == sum(len(creneaux_du_jour) for creneaux_du_jour in EDT["jours"].values()) - 1
            and lignes[0][:4] == ("lundi", "08:30", "08:45", "Accueil et rituels"),
            f"classeur exporté : {len(lignes)} lignes, {lignes[:1]}",
        )
        verifier(
            "Importer depuis Excel" in (classeur["Mode d'emploi"]["B3"].value or "")
            and len(feuille.data_validations.dataValidation) >= 3,
            "mode d'emploi et listes déroulantes du modèle",
        )
        variantes = [ligne for ligne in classeur["Variantes"].iter_rows(min_row=2, values_only=True) if ligne[1]]
        verifier(
            len(variantes) == 1 and variantes[0][1] == "Cycle piscine" and str(variantes[0][2])[:10] == "2026-11-09",
            f"périodes particulières exportées : {variantes}",
        )
    except ImportError:
        print("openpyxl absent")
    await page.click("#journeeExcelExport [data-edt-imp]")
    await page.wait_for_timeout(400)
    verifier(
        await page.evaluate("!!$('.fenetreDialogue .sourceFichierImport [data-fichier-dossier]')"),
        "importer : le fichier du dossier est proposé",
    )
    await page.click(".fenetreDialogue .sourceFichierImport [data-fichier-dossier]")
    await page.wait_for_timeout(700)
    verifier(
        await page.evaluate(
            "!!$('.fenetreDialogue.dialogueApercuImport .apercuImportVide') && !$('.fenetreDialogue.dialogueApercuImport [data-ok]')"
        ),
        "export puis réimport : l'aperçu n'annonce aucune différence",
    )
    await page.click(".fenetreDialogue.dialogueApercuImport [data-annuler]")
    await page.wait_for_timeout(300)
    verifier(await page.evaluate(SIG) == avant, "rien n'a changé")


async def verifier_caracteres_interdits(page):
    """Vérifie qu'un caractère invisible collé dans une activité n'empêche pas d'ouvrir le classeur exporté."""
    octets = await page.evaluate(
        """(async () => { const e = structuredClone(Store.get('edt')), activite = e.jours.lundi[0];
        activite.titre = 'Accueil\\u000bet rituels\\u0001'; activite.detail = 'Date\\u000c\\ud83d puis météo';
        return [...new Uint8Array(await (await EdtXlsx.classeur(e)).arrayBuffer())]; })()"""
    )
    try:
        import openpyxl

        feuille = openpyxl.load_workbook(io.BytesIO(bytes(octets)))["Semaine type"]
        cases = [case.value for case in feuille[2]]
        verifier("Accueil et rituels" in cases and "Date  puis météo" in cases, f"texte collé, relu : {cases}")
    except ImportError:
        print("openpyxl absent")
    except (SyntaxError, ValueError) as erreur:
        verifier(False, f"un caractère invisible rend le classeur impossible à ouvrir : {erreur}")


async def verifier_cours_double(navigateur, page, errs, resultat):
    """Vérifie que les colonnes d'un cours double sont exportées et relues à l'identique."""
    # ---------- cours double : colonnes du niveau exportées et relues à l'identique ----------
    resultat = await page.evaluate(
        """(async () => { const el = Store.get('eleves'); Store.set('eleves', {...el, niveaux:['CP','CE1']});
      const e = structuredClone(Store.get('edt')); e.jours.mardi[2].variantesParNiveau = {CE1:{titre:'Lecture CE1', detail:'Fichier'}}; e.jours.mardi[2].avec = 'tous';
      e.jours.mardi.push({id:'cx1', debut:'09:00', fin:'09:30', titre:'Grammaire', type:'francais', icone:'crayon', detail:'', niveau:'CE1'}); Store.set('edt', e);
      const b = await EdtXlsx.classeur(), res = EdtXlsx.analyser(await lireXlsx(await b.arrayBuffer())), {diff} = EdtXlsx.rapprocher(res);
      Store.set('eleves', el); return [diff.vide, res.jours.mardi.filter(s => s.niveau === 'CE1').map(s => s.titre), res.jours.mardi.find(s => s.variantesParNiveau)?.variantesParNiveau?.CE1?.titre]; })()"""
    )
    verifier(
        resultat == [True, ["Grammaire"], "Lecture CE1"],
        f"cours double exporté puis relu sans différence : {resultat}",
    )

    # ---------- modèle de Glacis : matière absente devinée et signalée ; « Éducation musicale » reconnue ----------
    resultat = await page.evaluate(
        """(() => { const f = {"Semaine type":[["Jour","Début","Fin","Activité","Type","Icône","Détail"], ["lundi","13:45","14:00","Éducation musicale","","",""], ["lundi","14:00","14:30","Chant","Éducation musicale","",""]]};
      const res = EdtXlsx.analyser(f), {e, diff} = EdtXlsx.rapprocher(res, {jours:{}}); return [res.format, e.jours.lundi.map(s => s.type), diff.devines.map(x => x.activite.titre), res.alertes.length]; })()"""
    )
    verifier(
        resultat == ["liste", ["musique", "musique"], ["Éducation musicale"], 0],
        f"modèle : matière devinée signalée, type « Éducation musicale » accepté : {resultat}",
    )

    # ---------- Réglages › La classe : la section du fichier Excel ----------
    await page.evaluate("ouvrirReglages()")
    await page.wait_for_timeout(500)
    await page.evaluate("RubriquesReglages.montrer(null, 'classe')")
    await page.wait_for_timeout(300)
    texte = await page.evaluate("$('#reglagesEmploiDuTemps')?.textContent || ''")
    verifier(
        "Dernier export" in texte
        and "Importer depuis Excel" in texte
        and "Exporter vers Excel" in texte
        and "relu automatiquement" not in texte,
        f"section des Réglages : {texte[:160]}",
    )
    await page.screenshot(path="edt_excel_reglages.png")
    print("erreurs:", errs or "aucune")
    await navigateur.close()


async def main():
    """Vérifie l'emploi du temps en Excel : lecture d'une grille, import avec aperçu, Annuler, export puis relecture, cours double."""
    async with async_playwright() as playwright:
        navigateur, page, errs = await ouvrir_l_emploi_du_temps(playwright)
        id_lecture, avant, resultat = await verifier_activite_ajoutee_a_14h25(page)

        resultat = await verifier_lecture_de_la_grille(page, resultat)

        await verifier_apercu_et_annuler(page, avant)

        resultat = await verifier_import_applique(page, id_lecture, resultat)
        resultat = await verifier_annuler_l_import(page, avant, resultat)
        await verifier_export_excel(page, avant, resultat)
        await verifier_caracteres_interdits(page)

        await verifier_cours_double(navigateur, page, errs, resultat)


asyncio.run(main())
