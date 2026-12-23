"""Progression réelle, isolation des séries, calculs et parcours de projection."""

import asyncio
from playwright.async_api import async_playwright
from commun import url, lancer, SORTIES


async def verifier(page, condition, message):
    assert await page.evaluate(condition), message


async def controler_limite_des_nombres(edition, largeur, page):
    """Plus de choix de période : elle suit le calendrier ; la limite des nombres la remplace."""
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.evaluate("ritRegler(r=>{r.onglet='calcul';r.niveau='CP';}); afficherVue('rit'); Rituels.rendre();")
    # plus de choix de période à l'écran : elle suit le calendrier (conseil) ; la limite des nombres la remplace
    await verifier(
        page,
        "!document.querySelector('#rpPeriode') && !!document.querySelector('#progressionLimite') && RitProgression.periode()===RitProgression.periodeCalendrier()",
        "période d'après le calendrier, limite proposée",
    )
    await page.evaluate("RitProgression.periodeChanger(1)")
    await verifier(page, "RitProgression.periode()===1 && RitProgression.objectif('calcul')==='petitplus'", "début CP")
    if largeur == 1366 and "Remplaçant" not in edition:
        await page.screenshot(path=str(SORTIES / "cp-periode-1.png"))
    await page.evaluate("RitProgression.periodeChanger(5)")
    await verifier(page, "RitProgression.objectif('calcul')==='plus9' && ritPrefs().flash.max===100", "fin CP")
    if largeur == 1366 and "Remplaçant" not in edition:
        await page.screenshot(path=str(SORTIES / "cp-periode-5.png"))
    await page.evaluate("RitProgression.periodeChanger(1)")
    await page.select_option("#progressionObjectif", "petitmoins")
    await page.evaluate("RitProgression.periodeChanger(5)")
    await verifier(
        page, "RitProgression.objectif('calcul')==='petitmoins'", "objectif choisi gardé, sans conflit entre périodes"
    )
    await page.evaluate("RitProgression.periodeChanger(1)")
    await verifier(page, "RitProgression.objectif('calcul')==='petitmoins'", "choix manuel retrouvé")
    await page.select_option("#progressionObjectif", "petitplus")
    # limite des nombres : tous les calculs restent sous la limite ; vide = conseil de la période
    await page.select_option("#progressionObjectif", "passage10")
    await page.fill("#progressionLimite", "12")
    await page.dispatch_event("#progressionLimite", "change")
    await verifier(
        page,
        "RitProgression.limite()===12 && RitCartes.etatSerie.cartes.length>0 && RitCartes.etatSerie.cartes.every(c=>RitProgression.nombresDe(c.question.replace(/<span class=\"progressionJetons[\\s\\S]*?<\\/span>/,'')+' '+c.reponse).every(v=>v<=12))",
        "calculs sous la limite de 12",
    )
    await page.fill("#progressionLimite", "")
    await page.dispatch_event("#progressionLimite", "change")
    await verifier(page, "RitProgression.limite()===null", "limite retirée")


async def controler_serie_complete(page):
    """La série est toujours complète : les nombres s'élargissent et l'écran prévient."""
    # série toujours complète (16 novembre 2026) : « Nombres jusqu'à 10 » est trop petit pour ajouter ou retirer une dizaine
    # (un seul calcul avant : 1 + 10, 10 − 10, 2 + 9) ; les nombres s'élargissent et l'écran prévient
    await page.evaluate(
        "RitSerie.regler('calcul',s=>{s.n=9;});RitProgression.modifier(c=>c.limite=10);RitMemo.oublier('calcul');Rituels.rendre();"
    )
    for obj in ("plus10", "moins10", "plus9"):
        await page.select_option("#progressionObjectif", obj)
        await verifier(
            page,
            "RitCartes.etatSerie.cartes.length===9 && new Set(RitCartes.etatSerie.cartes.map(c=>c.question)).size===9 && /trop petit pour cet objectif/.test($('.progressionLimiteAtteinte')?.textContent||'')",
            "série complète et prévenue avec la limite 10 : " + obj,
        )
    await page.select_option("#progressionObjectif", "petitplus")
    await verifier(
        page,
        "RitCartes.etatSerie.cartes.length===9 && !$('.progressionLimiteAtteinte')",
        "limite 10 respectée : pas de message",
    )
    await page.select_option("#progressionObjectif", "complements5")
    await verifier(
        page,
        "RitCartes.etatSerie.cartes.length===9 && new Set(RitCartes.etatSerie.cartes.map(c=>c.question)).size===6 && RitCartes.etatSerie.cartes.every((c,i,l)=>!i||c.question!==l[i-1].question)",
        "compléter à 5 : six calculs possibles, série complétée par des reprises non voisines",
    )
    await page.evaluate(
        "RitSerie.regler('calcul',s=>{delete s.n;});RitProgression.modifier(c=>{delete c.limite;});RitMemo.oublier('calcul');Rituels.rendre();"
    )
    await page.evaluate(
        "ritRegler(r=>r.onglet='pb');RitProgression.modifier(c=>c.limite=10);RitMemo.oublier('pb');Probleme.problemeCourant=null;Rituels.rendre();"
    )
    await verifier(
        page,
        "!!$('#progressionLimite') && $('#progressionLimite').value==='10' && !!Probleme.problemeCourant && RitProgression.nombresDe(Probleme.problemeCourant.texte+' '+Probleme.problemeCourant.reponse).every(v=>v<=10)",
        "problème sous la limite de 10",
    )
    await page.evaluate(
        "RitProgression.modifier(c=>{delete c.limite;});RitMemo.oublier('pb');Probleme.problemeCourant=null;ritRegler(r=>r.onglet='calcul');Rituels.rendre();"
    )
    await page.select_option("#progressionObjectif", "petitplus")
    # Modèle choisi, et non imposé en entraînement ; correction à la demande.
    await verifier(
        page,
        "!!document.querySelector('.progressionModele:not([open])') && !document.querySelector('.rituelCalculExemple')",
        "modèle masqué",
    )
    await page.select_option("#progressionMode", "apprendre")
    await verifier(page, "!!document.querySelector('.rituelCalculExemple')", "modèle apprentissage")
    await page.select_option("#progressionMode", "entrainer")
    await page.click("#rcTout")
    await verifier(
        page,
        "document.querySelectorAll('.progressionFiche').length===1 && document.querySelectorAll('.progressionBilan').length===1",
        "fiche conservée après correction",
    )


async def controler_verrou_cp_periode_1(page):
    """Verrou du CP période 1 distinct du CE1 et du CP période 5, retrouvé au retour et au rechargement."""
    # Verrou CP P1 distinct de CE1 et de CP P5, mais retrouvé au retour et au rechargement.
    await page.evaluate(
        "window.serieCP=JSON.stringify(RitCartes.etatSerie.cartes);RitMemo.verrouiller('calcul',true); Rituels.changerNiveau('CE1');"
    )
    await verifier(
        page,
        "!RitMemo.verrou('calcul') && JSON.stringify(RitCartes.etatSerie.cartes)!==window.serieCP",
        "niveau distinct",
    )
    await page.evaluate("Rituels.changerNiveau('CP')")
    await verifier(
        page,
        "!!RitMemo.verrou('calcul') && JSON.stringify(RitCartes.etatSerie.cartes)===window.serieCP",
        "retour verrou CP",
    )
    await page.evaluate("RitProgression.periodeChanger(5)")
    await verifier(page, "!RitMemo.verrou('calcul')", "période distincte")
    await page.evaluate("RitProgression.periodeChanger(1)")
    await verifier(page, "!!RitMemo.verrou('calcul')", "retour période")
    await page.reload()
    await page.click("#btnStart")
    await page.evaluate("afficherVue('rit');Rituels.rendre();")
    await verifier(page, "!!RitMemo.verrou('calcul') && RitProgression.periode()===1", "verrou après rechargement")
    # Révisions seulement après choix explicite des objectifs enseignés.
    await page.select_option("#progressionMode", "revoir")
    await verifier(
        page,
        "document.querySelector('#zoneDuRituel').textContent.includes('déjà enseignés') && !document.querySelector('.rituelCartesCarte')",
        "révision vide",
    )
    await page.locator(".progressionFiche summary").click()
    await page.check('[data-enseigne="petitplus"]')
    await verifier(
        page,
        "RitCartes.etatSerie.cartes.length>0 && RitProgression.enseignements('calcul').join(',')==='petitplus'",
        "révision enseignée",
    )
    await page.locator('[data-bilan="consolider"]').click()
    await verifier(page, "RitProgression.config().bilans['calcul:petitplus'].etat==='consolider'", "bilan mémorisé")
    await page.select_option("#progressionMode", "entrainer")


async def controler_banques_par_niveau(page):
    """Tous les niveaux et toutes les périodes ont une banque valide ; les aides ne dévoilent rien au chargement."""
    # Tous les niveaux/périodes ont une banque valide, sans contenu de la classe voisine.
    donnees = await page.evaluate("""() => {
      const erreurs=[];
      for(const niveau of NIVEAUX){Rituels.changerNiveau(niveau);
        for(let p=1;p<=5;p++){
          RitProgression.modifier(c=>{c.periode=p;c.mode='entrainer';c.objectifs={};});
          const ctx=RitProgression.contexte(),a=RitProgression.annee();
          for(const id of a.calcul[p-1]) for(let i=0;i<30;i++){
            const x=RIT_CALCULS[id].generateur(ctx);if(x.reponse==null || typeof x.reponse==='number' && (!Number.isFinite(x.reponse)||x.reponse<0))erreurs.push(niveau+'/'+p+'/'+id);
            // Vérification indépendante de la réponse des opérations numériques.
            const s=x.question.replaceAll(' ','').replaceAll(' ','').replaceAll(' ','').replaceAll(',','.');
            const m=s.match(/^(\\d+(?:\\.\\d+)?)([+−×])(\\d+(?:\\.\\d+)?)$/);
            if(m){const u=+m[1],v=+m[3],res=m[2]==='+'?u+v:m[2]==='−'?u-v:u*v;if(Math.abs(res-x.reponse)>1e-8)erreurs.push('calcul faux '+x.question);}
          }
          for(const id of a.problemes[p-1])for(let i=0;i<20;i++){
            const x=RitProblemes.tirer(id);if(!x.texte || x.texte.includes('undefined') || !Number.isFinite(x.resultat)||x.resultat<0)erreurs.push('problème '+niveau+'/'+p+'/'+id);
          }
          const x=RitFleur.tirer();if(x.n>ctx.max || x.n<0 || !RitFleur.petales(x).length)erreurs.push('fleur '+niveau+'/'+p);
          if(niveau==='CP')for(const id of ['groupes','partage','groupement']){
            const x=RitProblemes.tirer(id);if(x.resultat>30)erreurs.push('quantités CP '+id);
          }
        }
      } return erreurs;
    }""")
    assert not donnees, donnees
    await verifier(
        page,
        "FLR_PETALES.encadre.h(100).includes('≤') && FLR_PETALES.encadreDec.h(1,1).includes('≤')",
        "bornes des encadrements",
    )
    # Les aides ne dévoilent ni schéma ni réponse au chargement.
    await page.evaluate(
        "Rituels.changerNiveau('CP');RitProgression.modifier(c=>{c.periode=1;c.mode='entrainer';c.objectifs={};});ritRegler(r=>r.onglet='pb');Rituels.rendre();"
    )
    await verifier(
        page,
        "!!document.querySelector('.problemeTexte') && !document.querySelector('.problemeSchemas,.problemeReponse,.problemeType')",
        "énoncé seul",
    )
    await page.click('[data-aide="correction"]')
    await verifier(
        page,
        "!!document.querySelector('.problemeReponse') && !document.querySelector('.problemeSchemas')",
        "correction indépendante",
    )
    await page.click('[data-aide="correction"]')
    await page.click('[data-aide="schema"]')
    await verifier(
        page,
        "!!document.querySelector('.problemeSchemas') && !document.querySelector('.problemeReponse')",
        "représentation indépendante",
    )
    # Impression de l'énoncé sans aide ni solution, avec corrigé optionnel.
    await page.evaluate("window.__sansImpression=true")
    await page.click("#pbImprimer")
    await page.check("#impressionPageCorrection")
    await page.click(".fondDeDialogue [data-ok]")
    await verifier(
        page,
        "!!ritImprimer.dernier.querySelector('.pageCorrection') && !ritImprimer.dernier.querySelector('.problemeSchemas')",
        "impression problème",
    )


async def controler_fluence(edition, largeur, page, erreurs):
    """Série de fluence homogène ; pas de multiplication ambiguë par zéro."""
    # Série de fluence homogène ; pas de multiplication ambiguë par zéro.
    await page.evaluate("Rituels.changerNiveau('CE2');ritRegler(r=>r.onglet='fluence');Rituels.rendre();")
    await page.select_option("#fluenceTache", "multiplication")
    await verifier(
        page,
        "RitCartes.etatSerie.cartes.every(x=>x.question.includes('×')) && !document.querySelector('#rituelCartesChronoDemarrer')",
        "faits multiplicatifs sans chrono",
    )
    await page.select_option("#rituelFluenceDuree", "60")
    await verifier(
        page, "!RitCartes.etatSerie.pied.includes('Repère de fin')", "pas de repère national sur un sous-répertoire"
    )
    await page.select_option("#fluenceTache", "addition")
    await page.select_option("#rituelFluenceDuree", "60")
    await verifier(
        page,
        "RitCartes.etatSerie.cartes.every(x=>x.question.includes('+')) && RitCartes.etatSerie.pied.includes('fin de CE2')",
        "repère contextualisé",
    )
    # Cours double : période et objectifs restent propres à chaque classe.
    await page.evaluate("""() => {
      const p=Store.get('eleves');p.niveaux=['CP','CE1'];Store.set('eleves',p);
      Profils.basculer('CE1');RitProgression.modifier(c=>c.periode=4);Rituels.rendre();
      Profils.basculer('CP');
    }""")
    await verifier(page, "ritNiveau()==='CP' && RitProgression.periode()===1", "cours double CP")
    await page.evaluate("Profils.basculer('CE1')")
    await verifier(page, "ritNiveau()==='CE1' && RitProgression.periode()===4", "cours double CE1")
    # Thème décoré fictif, sans données de classe réelles.
    await page.evaluate(
        "const tp=Store.get('prefs');tp.themeAuto=false;tp.theme='glacis';Store.set('prefs',tp);appliquerTheme();"
    )
    # Capture finale et géométrie réelle à chaque résolution.
    await page.evaluate(
        "RitProgression.modifier(c=>{c.periode=3;c.mode='entrainer';c.calcFormat='calcul';});ritRegler(r=>r.onglet='calcul');Rituels.rendre();"
    )
    await page.wait_for_timeout(300)
    await page.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())")
    await page.screenshot(
        path=str(SORTIES / f"progression-{largeur}-{'remplacant' if 'Remplaçant' in edition else 'standard'}.png")
    )
    await verifier(page, "document.documentElement.scrollWidth<=innerWidth+1", "débordement horizontal")
    await verifier(
        page,
        "[...document.querySelectorAll('#zoneDuRituel .rituelCartesCarte')].every(x=>{const r=x.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})",
        "cartes entièrement visibles",
    )
    await verifier(
        page,
        "(()=>{const e=document.querySelector('[data-bilan=consolider]'),r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()",
        "bilan visible",
    )
    assert not erreurs, erreurs


async def controler_series_gardees(context, page):
    """Toutes les séries sont complètes ; les anciennes séries gardées se consultent."""
    # toutes les séries sont complètes : chaque niveau, chaque objectif, avec ou sans limite (calcul réfléchi et fluence)
    courtes = await page.evaluate("""(()=>{const out=[];
      for(const niveau of NIVEAUX)for(const lim of [null,5,10,100]){
        ritRegler(r=>{r.niveau=niveau;r.palier='attendu';r.verrous={};r.series={...(r.series||{}),calcul:{n:12},fluence:{n:24}};r.progression={...(r.progression||{}),[niveau]:{periode:1,periodeFixe:true,mode:'entrainer',fluTache:'procedure',...(lim?{limite:lim}:{})}};});
        for(const id of RitProgression.ids('calcul')){
          RitProgression.modifier(c=>{c.choix={calcul:id};});RitMemo.memoire={};
          const d=RitCalcul.preparer(),f=RitFluence.preparer(),qs=d.cartes.map(c=>c.question),diff=new Set(qs).size;
          if(d.cartes.length!==12||f.length!==RitFluence.nombre()||diff<Math.min(5,d.cartes.length)||(diff>1&&qs.some((q,i)=>i&&q===qs[i-1]))||d.cartes.some(c=>/NaN|undefined/.test(c.question+c.reponse)))out.push([niveau,id,lim,d.cartes.length,diff,f.length].join('/'));
        }}
      return out;})()""")
    assert not courtes, courtes
    # les anciennes séries gardées (clé d'avant la progression) se consultent : liste de mots de Lecture flash comprise
    anciennes = await page.evaluate(
        """(()=>{const niv=ritNiveau();ritRegler(r=>{r.verrous={'ancienne-lecture':{data:{mots:['lune','rat']},niveau:niv},
        'ancien-nombre':{data:{n:42,decimales:0},niveau:niv}};});
      RitProgression.anciennesSeries();const t=document.querySelector('.boutonsDialogue')?.parentElement?.textContent||'';
      document.querySelector('[data-ok]')?.click();return t;})()"""
    )
    assert "lune, rat" in anciennes and "42" in anciennes, anciennes
    await context.close()


async def parcours(browser, edition, largeur):
    """Vérifie la progression des rituels pour une édition et une largeur d'écran."""
    context = await browser.new_context(
        viewport={"width": largeur, "height": 1080 if largeur == 1920 else 768}, reduced_motion="reduce"
    )
    page = await context.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on("console", lambda message: erreurs.append(message.text) if message.type == "error" else None)
    await page.goto(url(edition, dossier="remplacant" if "Remplaçant" in edition else "") + "?t=2026-10-31T10:20")
    await controler_limite_des_nombres(edition, largeur, page)
    await controler_serie_complete(page)
    await controler_verrou_cp_periode_1(page)
    await controler_banques_par_niveau(page)
    await controler_fluence(edition, largeur, page, erreurs)
    await controler_series_gardees(context, page)


async def main():
    """Lance le navigateur et vérifie la progression des rituels, fichier par fichier."""
    async with async_playwright() as playwright:
        navigateur = await lancer(playwright)
        for fichier in [
            "Glacis.html"
        ]:  # édition Remplaçant appelPasInscrit 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
            for largeur in [1366, 1920]:
                await parcours(navigateur, fichier, largeur)
                print(f"progression {fichier} {largeur} : oui", flush=True)
        await navigateur.close()
    print("erreurs: aucune")


asyncio.run(main())
