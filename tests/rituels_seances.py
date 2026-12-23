"""Séances complètes, fichiers durables, erreurs, suivi préservé, PDF A4 réel et impression."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def attendre_le_demarrage_et_ouvrir(page):
    """Attend la fin du démarrage de la page, puis prépare et enregistre une séance de Rituels."""
    # Durcissement du 22 novembre 2026 : attendre la fin du démarrage (Depart.fini) avant de préparer les rituels. Sous la
    # charge, le démarrage finissait après et redessinait les rituels : la carte marquée « vue » par touche(true) était
    # oubliée, la séance était enregistrée sans elle et la vérification après réouverture échouait.
    await page.click("#btnStart")
    await page.evaluate("Depart.fini")
    await page.evaluate("""async()=>{
      Store.dir=await navigator.storage.getDirectory();Store.memoire.eleves={liste:['Alice','Bruno'],horsTirage:[]};
      const p=Store.get('prefs');p.rituelsMasques=[];p.themeAuto=false;p.theme='glacis';Store.set('prefs',p);appliquerTheme();
      ritRegler(r=>{r.niveau='CP';r.onglet='calcul';});afficherVue('rit');Rituels.rendre();
      RitProgression.periodeChanger(3);RitProgression.modifier(c=>{c.mode='entrainer';c.calcFormat='calcul';c.explorerVue='cartes';});
      const j=structuredClone(jour());j.rituel={mot:'chat',phrase:'Le chat dort.'};j.note='Hors séance';Store.set(Store.cleJour(),j);Rituels.rendre();
      ritRegler(r=>{r.onglet='lecture';});Rituels.rendre();window.lectureAffichee=JSON.stringify(RitLecture.mots);
      ritRegler(r=>{r.onglet='calcul';});Rituels.rendre();
      window.orig=JSON.stringify(RitCartes.etatSerie.cartes);RitCartes.touche(true);
      if(!RitCartes.etatSerie.vus.has(0))throw Error('la première carte n\u2019a pas été marquée vue avant la sauvegarde');
    }""")
    await page.click("#seancesSauver")
    await page.fill("#seanceNomChamp", "Mardi · CP")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("RitSeances.liste().length===1")
    await page.evaluate("""async()=>{
      const x=RitSeances.liste()[0];window.sauvee=RitSeances.lire(await Store.lire(RitSeances.chemin(x.fichier)));
      window.fichier=x.fichier;window.sid=x.id;
      if(JSON.stringify(sauvee.series.lecture.mots)!==lectureAffichee)throw Error('la série de lecture affichée n\u2019est pas celle de la séance');
      if(!sauvee.series.pb||!sauvee.series.lecture||!sauvee.series.fleur||!sauvee.series.fluence)throw Error('Onglets non visités manquants');
      RitProgression.modifier(c=>{c.bilans['calcul:complements10']={etat:'aise',date:'2026-11-06'};c.enseignes['calcul:complements10']=true;});
      RitProgression.periodeChanger(5);ritRegler(r=>r.nombreChoisi='99');RitMemo.memoire={};Probleme.problemeCourant=null;Rituels.rendre();
      const j=structuredClone(jour());j.rituel={mot:'autre'};j.note='Note plus récente';Store.set(Store.cleJour(),j);
    }""")
    await page.click("#boutonMenuSeances")
    await page.click("[data-ouvrir-seance]")
    await page.wait_for_function("RitProgression.periode()===3")
    assert await page.evaluate(
        "RitProgression.periode()===3 && JSON.stringify(RitCartes.etatSerie.cartes)===orig && RitCartes.etatSerie.vus.has(0)"
    ), await page.evaluate(
        "({p:RitProgression.periode(),eq:JSON.stringify(RitCartes.etatSerie.cartes)===orig,vus:[...RitCartes.etatSerie.vus],t:[...document.querySelectorAll('.toast')].map(x=>x.textContent)})"
    )
    assert await page.evaluate(
        "RitProgression.config().bilans['calcul:complements10'].date==='2026-11-06' && jour().note==='Note plus récente' && jour().rituel.mot==='chat'"
    )
    await page.evaluate("ritRegler(r=>r.onglet='pb');Rituels.rendre()")
    assert await page.evaluate("JSON.stringify(Probleme.problemeCourant)===JSON.stringify(sauvee.series.pb)")
    await page.evaluate("ritRegler(r=>r.onglet='lecture');Rituels.rendre()")
    assert await page.evaluate("JSON.stringify(RitLecture.mots)===JSON.stringify(sauvee.series.lecture.mots)")
    await page.evaluate("ritRegler(r=>r.onglet='nombre');Rituels.rendre()")
    assert await page.evaluate("RitNombre.n===sauvee.series.nombre.n")
    await page.select_option("#reVue", "fleur")
    assert await page.evaluate("RitFleur.x.n===sauvee.series.fleur.n")


async def verifier_la_sauvegarde_du_fichier_de_seance(page):
    """Vérifie que le fichier de séance est couvert par la sauvegarde générale."""
    # Le fichier de séance est couvert par la sauvegarde générale.
    assert await page.evaluate("async()=> (await Sauvegarde.fichiers()).some(x=>x.chemin===RitSeances.chemin(fichier))")
    # Après fermeture/rechargement, la séance reprend les tirages, pas un nouveau hasard.
    await page.evaluate("Store.vider()")
    await page.reload()
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.evaluate("Store.dir=null;afficherVue('rit');Rituels.rendre()")
    await page.evaluate(
        "async()=>{Store.dir=await navigator.storage.getDirectory();await RitSeances.ouvrir(RitSeances.liste()[0].id)}"
    )
    assert await page.evaluate(
        "RitProgression.periode()===3 && RitCartes.etatSerie.cartes.length>0 && !!$('#seancesSauver')"
    )
    # JSON endommagé : pas de changement de l'état courant.
    assert await page.evaluate("""async()=>{
      const x=RitSeances.liste()[0],path=RitSeances.chemin(x.fichier),txt=await Store.lire(path);window._txt=txt;
      const avant=JSON.stringify(ritPrefs());await Store.ecrire(path,'{}');await RitSeances.ouvrir(x.id);await Store.ecrire(path,txt);return avant===JSON.stringify(ritPrefs());
    }""")
    # Lecture refusée / suppression refusée : entrée conservée.
    assert await page.evaluate("""async()=>{
      const lire=Store.lire,avant=JSON.stringify(ritPrefs());Store.lire=async()=>{throw new DOMException('Refus','NotAllowedError')};await RitSeances.ouvrir(RitSeances.liste()[0].id);Store.lire=lire;
      return avant===JSON.stringify(ritPrefs());
    }""")
    # PDF réel, sans impression native ; conserver le document des options et les pages A4.
    await page.evaluate("""()=>{
      window._pdf=[];ExportPdf.choisirFichier=async()=>({name:'test.pdf',createWritable:async()=>({write:async b=>window._pdf.push(b),close:async()=>{}})});
      window.__sansImpression=true;window._depuis=ExportPdf.depuisDocument;
      ExportPdf.depuisDocument=async function(d){window._pdfDoc=d;const b=await _depuis.call(this,d);return b;};
    }""")
    await page.click(".rituelPdf")
    assert await page.locator(".fondDeDialogue [data-ok]").inner_text() == "Enregistrer en PDF"
    await page.wait_for_timeout(6500)  # les options peuvent rester ouvertes sans délai limite
    await page.check("#impressionPageCorrection")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("!RitPdf.occupe", timeout=90000)
    assert await page.evaluate("_pdf.length===1 && _pdf[0].size>10000")
    info = await page.evaluate(
        "async()=>{const doc=await Pdf.ouvrir(await _pdf[0].arrayBuffer());const p=await doc.getPage(1);return {pages:doc.numPages,view:p.view};}"
    )
    assert info["pages"] == 2, info
    assert abs(info["view"][2] - 595.3) < 1 and abs(info["view"][3] - 841.9) < 1, info


async def verifier_le_telechargement_du_pdf(page, remp):
    """Vérifie le téléchargement effectif, et laisse le PDF pour inspection visuelle."""
    # Téléchargement effectif vérifié et PDF laissé pour inspection visuelle.
    async with page.expect_download() as attente_telechargement:
        await page.evaluate(
            "()=>{const a=document.createElement('a');a.href=URL.createObjectURL(_pdf[0]);a.download='rituel.pdf';a.click();}"
        )
    await (await attente_telechargement.value).save_as(SORTIES / f"rituels-export-{remp}.pdf")
    # Les cinq présentations imprimables produisent aussi leur PDF.
    for cible in ["fluence", "fleur", "lecture", "pb"]:
        await page.evaluate(
            """id=>{
          if(id==='fluence'){ritRegler(r=>r.onglet='calcul');RitProgression.modifier(c=>c.calcFormat='fluence');}
          else if(id==='fleur'){ritRegler(r=>r.onglet='nombre');RitProgression.modifier(c=>c.explorerVue='fleur');}
          else ritRegler(r=>r.onglet=id);Rituels.rendre();
        }""",
            cible,
        )
        avant = await page.evaluate("_pdf.length")
        await page.click(".rituelPdf")
        await page.click(".fondDeDialogue [data-ok]")
        await page.wait_for_function("!RitPdf.occupe", timeout=90000)
        assert await page.evaluate("_pdf.length") == avant + 1, cible
        assert await page.evaluate("async()=> (await Pdf.ouvrir(await _pdf.at(-1).arrayBuffer())).numPages>=1"), cible
        if cible == "fleur":
            async with page.expect_download() as attente_telechargement:
                await page.evaluate(
                    "()=>{const a=document.createElement('a');a.href=URL.createObjectURL(_pdf.at(-1));a.download='fleur.pdf';a.click()}"
                )
            await (await attente_telechargement.value).save_as(SORTIES / f"fleur-export-{remp}.pdf")
    await page.evaluate(
        "()=>{ritRegler(r=>r.onglet='calcul');RitProgression.modifier(c=>c.calcFormat='calcul');Rituels.rendre();}"
    )


async def verifier_l_annulation_des_options(page, remp):
    """Vérifie qu'annuler les options puis le sélecteur ne produit aucun fichier."""
    # Annuler les options puis le sélecteur ne produit aucun fichier.
    await page.click(".rituelPdf")
    await page.click(".fondDeDialogue [data-annuler]")
    await page.wait_for_function("!RitPdf.occupe")
    await page.evaluate("()=>{ExportPdf.choisirFichier=async()=>{throw new DOMException('Annulé','AbortError')}}")
    await page.click(".rituelPdf")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("!RitPdf.occupe")
    assert await page.evaluate("_pdf.length===5")
    await page.click("#rcImp")
    assert await page.locator(".fondDeDialogue [data-ok]").inner_text() == "Imprimer"
    await page.click(".fondDeDialogue [data-ok]")
    assert await page.evaluate("!!ritImprimer.dernier && !ritImprimer.dernier.querySelector('.pageA4')")
    # Redécouvrir un fichier copié avec sa liste absente (dossier indépendant).
    await page.evaluate(
        "async()=>{RitSeances.ecrireListe([]);RitSeances.scan=null;await RitSeances.retrouver();RitSeances.rendre()}"
    )
    assert await page.evaluate("RitSeances.liste().length===1")
    await page.evaluate("document.querySelectorAll('.toast').forEach(x=>x.remove())")
    await page.screenshot(path=str(SORTIES / f"seances-{remp}.png"))
    assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    # Renommer durablement, remplacer puis échec de suppression sans perdre le bouton.
    await page.click("#boutonMenuSeances")
    await page.click("[data-modifier-seance]")
    await page.fill("#seanceNomChamp", "Séance renommée")
    await page.click(".fondDeDialogue [data-ok]")
    await page.wait_for_function("RitSeances.liste()[0].nom==='Séance renommée'")
    assert await page.evaluate(
        "async()=>JSON.parse(await Store.lire(RitSeances.chemin(RitSeances.liste()[0].fichier))).nom==='Séance renommée'"
    )
    await page.evaluate("RitProgression.periodeChanger(4)")
    await page.click("#boutonMenuSeances")
    await page.click("[data-modifier-seance]")
    await page.click(".fondDeDialogue [data-rem]")
    await page.wait_for_function("RitSeances.liste()[0].periode===4")
    await page.evaluate("""()=>{
      window._sous=Store.sousDossier;window._fen=RitSeances.fenetre;window._conf=Dialogue.confirmer;
      RitSeances.fenetre=async()=>({nom:'Séance renommée',couleur:PAGES_COUL[0],action:'sup'});Dialogue.confirmer=async()=>true;
      Store.sousDossier=async()=>({removeEntry:async()=>{throw new DOMException('Refus','NotAllowedError')}});
    }""")
    await page.evaluate("RitSeances.modifier(RitSeances.liste()[0].id)")
    assert await page.evaluate("RitSeances.liste().length===1")
    await page.evaluate("()=>{Store.sousDossier=_sous;}")
    await page.evaluate("RitSeances.modifier(RitSeances.liste()[0].id)")
    assert await page.evaluate("RitSeances.liste().length===0")
    await page.evaluate("()=>{RitSeances.fenetre=_fen;Dialogue.confirmer=_conf;}")


async def verifier_la_seance_cp_en_cours_double(page, remp, erreurs, contexte):
    """Vérifie que la séance CP retrouve son niveau en cours double par le sélecteur habituel."""
    # La séance CP retrouve son niveau en cours double par le sélecteur habituel.
    assert await page.evaluate("""()=>{
      const e=Store.get('eleves');e.niveaux=['CP','CE1'];Store.set('eleves',e);
      Profils.basculer('CE1');RitSeances.restaurer(RitSeances.lire(_txt));return Profils.actif()==='CP'&&RitProgression.periode()===3;
    }""")
    # Réglages d'un autre niveau préservés ; séance incompatible refusée avant mutation.
    assert await page.evaluate("""()=>{
      const d=RitSeances.lire(_txt);ritRegler(r=>{r.lfListes={...r.lfListes,CE1:'liste récente'};r.progression={...r.progression,CE1:{periode:5}};});
      RitSeances.restaurer(d);return ritPrefs().lfListes.CE1==='liste récente'&&ritPrefs().progression.CE1.periode===5;
    }""")
    assert await page.evaluate("""()=>{
      const e=Store.get('eleves');e.niveaux=['CE1','CE2'];Store.set('eleves',e);
      const avant=JSON.stringify(ritPrefs());try{RitSeances.restaurer(RitSeances.lire(_txt));return false;}catch{return avant===JSON.stringify(ritPrefs());}
    }""")
    # Les formats sauvegardés restent valides du GS au CM2, début/fin d'année.
    assert await page.evaluate("""()=>{
      const e=Store.get('eleves');e.niveaux=['CP'];Store.set('eleves',e);
      for(const n of NIVEAUX)for(const periode of [1,5]){
        Rituels.changerNiveau(n);RitProgression.periodeChanger(periode);ritRegler(r=>r.onglet='calcul');Rituels.rendre();
        const d=RitSeances.donnees();RitSeances.valider(d);RitSeances.restaurer(d);
        if(ritNiveau()!==n||RitProgression.periode()!==periode)throw Error('Niveau/période perdus');
      }
      RitProgression.modifier(c=>c.mode='revoir');const d=RitSeances.donnees();RitSeances.restaurer(d);
      return true;
    }""")
    # Affichage large et boutons de sauvegarde/PDF visibles sans débordement.
    await page.set_viewport_size({"width": 1920, "height": 1080})
    await page.evaluate(
        "()=>{Rituels.changerNiveau('CP');RitProgression.modifier(c=>c.mode='entrainer');Rituels.rendre();document.querySelectorAll('.toast').forEach(x=>x.remove());}"
    )
    await page.screenshot(path=str(SORTIES / f"seances-large-{remp}.png"))
    assert await page.evaluate(
        "document.documentElement.scrollWidth<=innerWidth+1 && !!$('#seancesSauver') && !!$('.rituelPdf')"
    )
    assert not erreurs, erreurs
    await contexte.close()


async def parcours(navigateur, remp):
    """Ouvre la page et vérifie les séances de Rituels et leur export en PDF."""
    contexte = await navigateur.new_context(
        viewport={"width": 1366, "height": 768}, reduced_motion="reduce", accept_downloads=True
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    await page.goto(
        url("Glacis - Remplaçant.html" if remp else "Glacis.html", dossier="remplacant" if remp else "")
        + "?t=2026-11-05T10:20"
    )
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await attendre_le_demarrage_et_ouvrir(page)
    await verifier_la_sauvegarde_du_fichier_de_seance(page)
    await verifier_le_telechargement_du_pdf(page, remp)
    await verifier_l_annulation_des_options(page, remp)
    await verifier_la_seance_cp_en_cours_double(page, remp, erreurs, contexte)


async def main():
    """Lance le navigateur et vérifie les séances et leur PDF dans la page de la classe."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright, args=["--allow-file-access-from-files"])
        for remp in [False]:
            await parcours(navigateur, remp)
            print(f"Séances et PDF {remp=}: oui", flush=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
