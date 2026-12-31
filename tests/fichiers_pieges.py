"""Fichiers piégés (lot A de l'audit de sécurité, 13 novembre 2026) : un fichier envoyé par un collègue ne doit jamais
exécuter de code dans Glacis. Dans les deux éditions, à 1366 × 768 :
- Word (.docx) : couleur, surlignage, fusion de cellules et taille piégés n'injectent rien ; les vraies valeurs passent
  (couleur hexadécimale, surlignage de Word, fusion, taille) ; une balise cachée dans une entité XML reste du texte et
  une entité qui se démultiplie n'est pas déployée ; un document sans corps est refusé par un message clair, et une
  « bombe » (65 Mo qui pèsent moins d'un Mo compressés) est arrêtée à la limite de lecture des archives ;
- Excel (.xlsx) : des feuilles nommées « __proto__ » ou « constructor » restent des feuilles ;
- Excel de résultats : un nom d'élève ou un code inconnu est montré comme du texte dans la fenêtre qui suit l'import ;
- tableau (séance, .tableau.json) : image, largeur, dessin, type, nom de réglage, réglage piégés, texte à la place d'un
  nombre, nombre démesuré → fichier refusé, réglages du tableau inchangés ; une séance riche fabriquée par l'appli (textes avec < > " ', bulle, étiquette,
  image, flèche, modèle d'écriture, texte de la Lecture) est acceptée telle quelle et ses textes restent du texte ;
- séance de rituels (.rituels.json) : des balises piégées dans les calculs, la fluence et l'énoncé, le pictogramme et les
  dessins s'affichent comme du texte (écran et feuille imprimée), les cases à trou et les nombres en gras restent ; un
  schéma dont une quantité est piégée est refusé, rituels inchangés ;
- mesures de fluence : des textes piégés restent du texte dans la fenêtre des résultats de la classe ;
- vignette d'un .tableau.json dans les Documents : dessin piégé → pas d'image, dessin intégré → vignette ;
- titre de fenêtre (prénom, nom de document) : un texte avec < > & " s'affiche tel quel, sans rien exécuter ;
- plan de classe importé : nombres, types, identifiants et règles recopiés proprement, dessin sans injection ; un
  plan exporté avec les anciens noms courts (salle { l, p }, meubles[].r) garde sa salle et ses rotations.
Le piège pose window.__piege ; aucun test ne doit le voir à vrai. La politique de contenu de
la page, seconde barrière, est levée ici (elle a son essai : csp_page) : c'est la première que l'on contrôle."""

import asyncio, base64, io, json, zipfile
from xml.sax.saxutils import escape
from playwright.async_api import async_playwright
from commun import url, lancer

ESPACE_DE_NOMS_WORD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
PIEGE = "&quot;&gt;&lt;img src=x onerror=&quot;window.__piege=(window.__piege||0)+1&quot;&gt;&lt;b title=&quot;"


def docx(corps):
    """Fabrique un petit fichier Word (encodé en base64) dont le corps est le XML donné."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w") as archive:
        archive.writestr(
            "word/document.xml",
            f'<?xml version="1.0"?><w:document {ESPACE_DE_NOMS_WORD}><w:body>{corps}</w:body></w:document>',
        )
    return base64.b64encode(tampon.getvalue()).decode()


DOCX_PIEGE = docx(
    f'<w:p><w:r><w:rPr><w:color w:val="000000{PIEGE}"/></w:rPr><w:t>couleur</w:t></w:r></w:p>'
    f'<w:p><w:r><w:rPr><w:highlight w:val="yellow{PIEGE}"/></w:rPr><w:t>surlignage</w:t></w:r></w:p>'
    f'<w:p><w:r><w:rPr><w:sz w:val="24{PIEGE}"/></w:rPr><w:t>taille</w:t></w:r></w:p>'
    f'<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2{PIEGE}"/></w:tcPr><w:p><w:r><w:t>case</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
)
DOCX_SAIN = docx(
    '<w:p><w:r><w:rPr><w:color w:val="C00000"/><w:highlight w:val="yellow"/><w:sz w:val="48"/></w:rPr><w:t>Titre rouge</w:t></w:r></w:p>'
    '<w:p><w:r><w:rPr><w:highlight w:val="darkYellow"/></w:rPr><w:t>olive</w:t></w:r><w:r><w:rPr><w:color w:val="auto"/></w:rPr><w:t> auto</w:t></w:r></w:p>'
    '<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>deux colonnes</w:t></w:r></w:p></w:tc></w:tr></w:tbl>'
)


def docx_avec_entites():
    """Un petit Word dont le XML déclare des entités : l'une cache une balise piégée, l'autre se démultiplie
    (8 niveaux de 10 : cent millions de « ha » si le lecteur les déployait)."""
    entites = f'<!ENTITY piege "{PIEGE}"><!ENTITY a "haha">' + "".join(
        f'<!ENTITY {chr(98 + i)} "{("&" + chr(97 + i) + ";") * 10}">' for i in range(8)
    )
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w") as archive:
        archive.writestr(
            "word/document.xml",
            f'<?xml version="1.0"?><!DOCTYPE w:document [{entites}]><w:document {ESPACE_DE_NOMS_WORD}><w:body>'
            "<w:p><w:r><w:t>avant &piege; après</w:t></w:r></w:p><w:p><w:r><w:t>&i;</w:t></w:r></w:p></w:body></w:document>",
        )
    return base64.b64encode(tampon.getvalue()).decode()


DOCX_ENTITES = docx_avec_entites()


def docx_brut(document_xml):
    """Fabrique un fichier Word (encodé en base64, compressé comme ceux de Word) dont word/document.xml est le texte donné."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", document_xml)
    return base64.b64encode(tampon.getvalue()).decode()


# un document sans corps (w:body), et une « bombe » : 65 Mo d'espaces, qui pèsent moins d'un Mo une fois compressés
DOCX_SANS_CORPS = docx_brut(f'<?xml version="1.0"?><w:document {ESPACE_DE_NOMS_WORD}></w:document>')
DOCX_BOMBE = docx_brut(
    f'<?xml version="1.0"?><w:document {ESPACE_DE_NOMS_WORD}><w:body>' + " " * (65 << 20) + "</w:body></w:document>"
)


JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q=="
PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
INJ = 'x" onerror="window.__piege=(window.__piege||0)+1" title="'


def seance(**prefs_blanc):
    """Fabrique une séance de tableau blanc à partir de réglages donnés, pour les fichiers piégés."""
    return {
        "version": 1,
        "type": "blanc",
        "prefs": {"type": "blanc", "blanc": {"elements": [prefs_blanc]}},
        "cases": [],
        "bande": [],
        "dessin": None,
    }


PIEGES = {
    "image": seance(id="e1", kind="image", src=INJ, w=10, x=0.2, y=0.2),
    "largeur": seance(id="e1", kind="image", src=JPEG, w='10rem"><img src=x onerror="window.__piege=1">', x=0.2, y=0.2),
    "dessin": {"version": 1, "type": "blanc", "prefs": {}, "dessin": "javascript:window.__piege=1"},
    "dessin distant": {"version": 1, "type": "blanc", "prefs": {}, "dessin": "https://exemple.invalid/x.png"},
    "type": {"version": 1, "type": "inconnu", "prefs": {}},
    "nom de réglage": {"version": 1, "type": "blanc", "prefs": {'a"><img src=x onerror=1>': 1}},
    "prototype": json.loads('{"version":1,"type":"blanc","prefs":{"__proto__":{"pollue":1}}}'),
    "réglage": {
        "version": 1,
        "type": "blanc",
        "prefs": {"lignes": {"lignage": 'seyes2"><img src=x onerror="window.__piege=1">'}},
    },
    "style": {
        "version": 1,
        "type": "blanc",
        "prefs": {"geometrie": {"couleur": "red;background:url(https://exemple.invalid/x)"}},
    },
    "texte à la place d'un nombre": {
        "version": 1,
        "type": "lignes",
        "prefs": {"lignes": {"modele": {"lignes": {"0": "le chat"}, "pas": '<img src=x onerror="window.__piege=1">'}}},
    },
    "nombre démesuré": {"version": 1, "type": "maths", "prefs": {"maths": {"debut": 0, "fin": 1e12, "pas": 1}}},
    "réglages en texte": {"version": 1, "type": "blanc", "prefs": "abc"},
    "cases": {"version": 1, "type": "blanc", "prefs": {}, "cases": [{"a": 1}]},
}


async def demarrer(navigateur, nom, dossier):
    """Ouvre la page de l'appli à la date de test, note les erreurs et les dialogues imprévus, puis clique sur « Commencer »."""
    # Sans la politique de contenu de la page : elle arrêterait le piège, et l'essai resterait vert avec un texte mal protégé.
    contexte = await navigateur.new_context(
        viewport={"width": 1366, "height": 768}, reduced_motion="reduce", bypass_csp=True
    )
    page = await contexte.new_page()
    erreurs = []
    page.on("pageerror", lambda e: erreurs.append(str(e)))
    page.on(
        "dialog",
        lambda dialogue: (erreurs.append("dialogue : " + dialogue.message), asyncio.ensure_future(dialogue.dismiss())),
    )
    await page.goto(url(nom, dossier) + "?t=2026-11-05T10:20")
    await page.evaluate("sessionStorage.setItem('mcrAccueil','1')")
    await page.click("#btnStart")
    await page.locator("#start").wait_for(state="hidden")
    await page.wait_for_timeout(600)
    await page.evaluate(
        "document.querySelectorAll('.fondDeDialogue, .remplacantBulle').forEach(d => d.remove()); Panneaux.fermer('remp')"
    )
    await page.evaluate("async () => { await Dossier.brancher(await navigator.storage.getDirectory()); }")
    await page.wait_for_timeout(400)
    return contexte, page, erreurs


async def piege(page):
    await page.wait_for_timeout(250)
    return await page.evaluate("window.__piege || 0")


async def controler_word_sans_injection(nom, page):
    """Word : rien d'injecté, les vraies valeurs passent ; tableaux piégés refusés, réglages inchangés."""
    # ----- Word : rien d'injecté, les vraies valeurs passent (fonction commune et fenêtre des documents)
    resultat = await page.evaluate(
        """async b64 => { const h = await docxHtml(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
      const d = document.createElement('div'); d.innerHTML = h; document.body.append(d);
      const out = {img:d.querySelectorAll('img').length, attrs:[...d.querySelectorAll('*')].flatMap(e => [...e.attributes].map(a => a.name)).filter(n => n.startsWith('on')).length,
        texte:d.textContent, style:[...d.querySelectorAll('span')].map(s => s.getAttribute('style')), td:[...d.querySelectorAll('td')].map(t => t.getAttribute('colspan'))};
      d.remove(); return out; }""",
        DOCX_PIEGE,
    )
    assert resultat["img"] == 0 and resultat["attrs"] == 0 and await piege(page) == 0, f"{nom} Word piégé : {resultat}"
    assert "couleur" in resultat["texte"] and "surlignage" in resultat["texte"] and "case" in resultat["texte"], (
        f"{nom} Word piégé, texte perdu : {resultat}"
    )
    assert resultat["style"] == [] and resultat["td"] == ["2"], (
        f"{nom} Word piégé, valeurs ignorées ou réduites à un nombre : {resultat}"
    )
    resultat = await page.evaluate(
        """async b64 => { const h = await docxHtml(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
      const d = document.createElement('div'); d.innerHTML = h; const s = [...d.querySelectorAll('span')].map(x => x.getAttribute('style')), td = d.querySelector('td').getAttribute('colspan');
      return {s, td}; }""",
        DOCX_SAIN,
    )
    assert (
        resultat["s"][0] == "font-size:2.00em;color:#C00000;background:#ffff00"
        and resultat["s"][1] == "background:#808000"
        and len(resultat["s"]) == 2
        and resultat["td"] == "2"
    ), f"{nom} Word sain : {resultat}"
    # ----- Word aux entités XML : la balise cachée reste du texte, le déploiement massif est refusé, sans blocage
    resultat = await page.evaluate(
        """async b64 => { const debut = Date.now(), h = await docxHtml(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
      const d = document.createElement('div'); d.innerHTML = h; document.body.append(d);
      const out = {img:d.querySelectorAll('img').length, texte:d.textContent, longueur:h.length, duree:Date.now() - debut}; d.remove(); return out; }""",
        DOCX_ENTITES,
    )
    assert resultat["img"] == 0 and await piege(page) == 0, f"{nom} Word aux entités piégé : {resultat}"
    assert "avant" in resultat["texte"] and resultat["longueur"] < 10000 and resultat["duree"] < 5000, (
        f"{nom} Word aux entités : {resultat}"
    )
    await page.evaluate(
        """async b64 => { await FenDoc.ouvrir({type:'doc', nom:'piege.docx', fichier:new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))])}); }""",
        DOCX_PIEGE,
    )
    await page.wait_for_timeout(900)
    assert await piege(page) == 0, f"{nom} Word piégé dans la fenêtre des documents"
    assert await page.evaluate("Object.values(FenDoc.fenetres).some(f => /surlignage/.test(f.panneau.textContent))"), (
        f"{nom} Word piégé : fenêtre vide"
    )

    # ----- tableaux piégés : refusés, réglages inchangés
    avant = await page.evaluate("JSON.stringify(Store.get('prefs').tableau || null)")
    for cle, seance_piegee in PIEGES.items():
        resultat = await page.evaluate(
            """txt => { document.querySelectorAll('.toast').forEach(t => t.remove());
          const r = Tableau.restaurer(JSON.parse(txt)); return {r, toast:[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '), pollue:({}).pollue}; }""",
            json.dumps(seance_piegee),
        )  # comme un vrai fichier : JSON.parse dans la page
        await page.wait_for_timeout(150)
        assert resultat["r"] is False and "n'a pas été ouvert" in resultat["toast"] and resultat["pollue"] is None, (
            f"{nom} tableau piégé « {cle} » : {resultat}"
        )
        assert await page.evaluate("JSON.stringify(Store.get('prefs').tableau || null)") == avant, (
            f"{nom} tableau piégé « {cle} » : réglages changés"
        )
        assert await piege(page) == 0, f"{nom} tableau piégé « {cle} » : code exécuté"


def xlsx_noms_pieges():
    """Un classeur (encodé en base64) dont les feuilles s'appellent « __proto__ » et « constructor », une case chacune."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "xl/workbook.xml",
            '<workbook><sheets><sheet name="__proto__"/><sheet name="constructor"/></sheets></workbook>',
        )
        for rang, valeur in ((1, "a"), (2, "b")):
            archive.writestr(
                f"xl/worksheets/sheet{rang}.xml",
                f'<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>{valeur}</t></is></c></row></sheetData></worksheet>',
            )
    return base64.b64encode(tampon.getvalue()).decode()


XLSX_NOMS_PIEGES = xlsx_noms_pieges()


def xlsx_une_feuille(contenu):
    """Un classeur d'une feuille dont le corps est donné."""
    tampon = io.BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("xl/workbook.xml", '<workbook><sheets><sheet name="F"/></sheets></workbook>')
        archive.writestr("xl/worksheets/sheet1.xml", f"<worksheet>{contenu}</worksheet>")
    return base64.b64encode(tampon.getvalue()).decode()


# des cases placées hors de la feuille (des milliards de lignes à parcourir), puis la dernière case permise
XLSX_HORS_FEUILLE = [
    xlsx_une_feuille('<sheetData><row r="4000000000"><c><v>1</v></c></row></sheetData>'),
    xlsx_une_feuille('<sheetData><row r="1"><c r="ZZZZZZZ1"><v>1</v></c></row></sheetData>'),
    xlsx_une_feuille('<sheetData/><mergeCells><mergeCell ref="A1:A4000000000"/></mergeCells>'),
]
XLSX_DERNIERE_CASE = xlsx_une_feuille('<sheetData><row r="1048576"><c r="XFD1048576"><v>7</v></c></row></sheetData>')


async def controler_excel_hors_feuille(nom, page):
    """Un classeur dont une case sort de la feuille d'Excel est refusé ; la dernière case permise est lue."""
    lire = """async b64 => { try { const f = await lireXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
      return f.F[1048575]?.[16383] ?? 'lu'; } catch (e) { return e.message; } }"""
    for classeur in XLSX_HORS_FEUILLE:
        message = await page.evaluate(lire, classeur)
        assert message == "fichier abîmé : son contenu ne se lit pas", f"{nom} Excel hors feuille : {message}"
    assert await page.evaluate(lire, XLSX_DERNIERE_CASE) == 7, f"{nom} Excel : dernière case de la feuille"


async def controler_word_abime(nom, page):
    """Word abîmé ou piégé : refusé par un message clair (pas d'erreur technique), la bombe arrêtée à la limite ; un
    classeur Excel aux noms de feuilles piégés est lu tel quel."""
    lire = """async b64 => { try { await docxHtml(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); return 'lu'; }
      catch (e) { return e.message; } }"""
    message = await page.evaluate(lire, DOCX_SANS_CORPS)
    assert message == "document Word illisible", f"{nom} Word sans corps : {message}"
    message = await page.evaluate(lire, DOCX_BOMBE)
    assert message == "fichier trop gros une fois décompressé : il n'est pas lu", f"{nom} Word « bombe » : {message}"
    # Excel : des noms de feuilles piégés restent des noms de feuilles (aucun prototype touché)
    feuilles = await page.evaluate(
        """async b64 => { const f = await lireXlsx(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
      return Object.keys(f).map(cle => [cle, Object.hasOwn(f, cle) ? f[cle][0][0] : null]); }""",
        XLSX_NOMS_PIEGES,
    )
    assert feuilles == [["__proto__", "a"], ["constructor", "b"]], f"{nom} Excel aux noms piégés : {feuilles}"


async def controler_seance_riche_acceptee(nom, page):
    """Une séance riche faite par l'appli elle-même est acceptée, et ses textes restent du texte."""
    # ----- une séance riche faite par l'appli elle-même est acceptée, et ses textes restent du texte
    TEXTE = 'Il a dit : "3 < 5 > 2" & l\'élève <b>lit</b>'
    await page.evaluate("afficherVue('tab'); Tableau.regler(t => t.type = 'blanc'); Tableau.rendre(); 0")
    await page.wait_for_timeout(400)
    await page.evaluate(
        """([t, jpeg, png]) => {
      Tableau.regBlanc(l => { l.push({id:'t1', kind:'texte', police:'script', texte:t, taille:3.2, x:.1, y:.1},
        {id:'t2', kind:'etiquette', police:'cursive', texte:t, taille:2.6, x:.1, y:.3},
        {id:'t3', kind:'bulle', police:'cursive', texte:t + '\\nseconde ligne', lignes:3, largeur:34, taille:2.6, x:.4, y:.1},
        {id:'t4', kind:'image', src:jpeg, w:8, x:.6, y:.5, nom:t},
        {id:'t5', kind:'image', src:BANQUE_CP[0]?.src || png, w:8, x:.7, y:.5, nom:'chat'},
        {id:'t6', kind:'fleche', forme:'droite', couleur:'#d23b3b', trait:2, x:.2, y:.7, dx:.1, dy:0}); });
      Tableau.regler(x => { x.lignes.modele = {gris:false, pas:null, lignes:{0:t, 2:'l\\'avion'}, marge:{0:'"5"'}};
        x.lecture = {...x.lecture, texte:t, source:{type:'doc', chemin:["l'école", 'lecture'], nom:"Le loup d'Alice.docx"}}; });
      return 0; }""",
        [TEXTE, JPEG, PNG],
    )
    await page.wait_for_timeout(400)
    donnees = await page.evaluate("JSON.parse(JSON.stringify(PagesTab.donnees()))")
    assert donnees["dessin"] and donnees["dessin"].startswith("data:image/png;base64,"), (
        f"{nom} séance riche : dessin {str(donnees['dessin'])[:40]}"
    )
    assert await page.evaluate("d => Tableau.refusFichier(d)", donnees) == "", (
        f"{nom} séance riche refusée : {await page.evaluate('d => Tableau.refusFichier(d)', donnees)}"
    )
    await page.evaluate("Tableau.regBlanc(l => l.splice(0)); 0")
    await page.wait_for_timeout(200)
    assert await page.evaluate("d => Tableau.restaurer(d)", donnees) is not False, f"{nom} séance riche non rouverte"
    await page.wait_for_timeout(700)
    resultat = await page.evaluate(
        """t => ({n:document.querySelectorAll('#surfaceDuTableau [data-id], #surfaceDuTableau .tableauBlancElement').length,
      texte:[...document.querySelectorAll('#surfaceDuTableau .tableauBlancElement')].map(e => e.textContent).join(' | '),
      imgs:[...document.querySelectorAll('#surfaceDuTableau .tableauBlancElement img')].map(i => i.src.slice(0, 22)), b:document.querySelectorAll('#surfaceDuTableau .tableauBlancElement b').length,
      els:(Store.get('prefs').tableau.blanc?.elements || []).length})""",
        TEXTE,
    )
    assert resultat["els"] == 6 and TEXTE in resultat["texte"] and resultat["b"] == 0, (
        f"{nom} séance riche rouverte : {resultat}"
    )
    assert sorted(resultat["imgs"]) == ["data:image/jpeg;base64", "data:image/svg+xml;bas"] or sorted(
        resultat["imgs"]
    ) == [
        "data:image/jpeg;base64",
        "data:image/png;base64,",
    ], f"{nom} images de la séance : {resultat['imgs']}"
    assert await piege(page) == 0


async def controler_images_et_vignettes_piegees(nom, page):
    """Une image enregistrée avec une adresse non intégrée ne charge rien ; vignette des Documents : dessin piégé refusé, dessin intégré accepté."""
    # une image déjà enregistrée dans les réglages avec une adresse non intégrée ne charge rien (défense à l'affichage)
    await page.evaluate(
        "i => Tableau.regBlanc(l => { l.splice(0); l.push({id:'z', kind:'image', src:i, w:'5rem\" onmouseover=\"1', x:.3, y:.3}); })",
        INJ,
    )
    await page.wait_for_timeout(400)
    resultat = await page.evaluate(
        "(() => { const i = document.querySelector('#surfaceDuTableau .tableauBlancElement img'); return i ? {src:i.getAttribute('src'), w:i.style.width, on:[...i.attributes].filter(a => a.name.startsWith('on')).length} : null; })()"
    )
    assert (
        resultat
        and resultat["src"] == ""
        and resultat["w"] == "20rem"
        and resultat["on"] == 0
        and await piege(page) == 0
    ), f"{nom} image non intégrée à l'affichage : {resultat}"
    await page.evaluate("Tableau.regBlanc(l => l.splice(0)); 0")

    # ----- vignette des Documents : dessin piégé → rien ; dessin intégré → vignette
    await page.evaluate(
        """async ([png, inj]) => { const d = await Store.sousDossier(['documents'], true);
      for (const [n, dessin] of [['piege.tableau.json', inj], ['sain.tableau.json', png]]){
        const w = await (await d.getFileHandle(n, {create:true})).createWritable(); await w.write(JSON.stringify({version:1, type:'blanc', prefs:{}, dessin})); await w.close(); } }""",
        [PNG, INJ],
    )
    await page.evaluate("Docs.ouvrirPanneau(); 0")
    await page.wait_for_timeout(1200)
    resultat = await page.evaluate(
        """[...document.querySelectorAll('.vignetteImage')].map(v => ({t:v.closest('[title], button, div')?.textContent?.trim().slice(0, 30), img:v.querySelector('img')?.getAttribute('src')?.slice(0, 22) || null}))"""
    )
    imgs = [x["img"] for x in resultat if x["img"]]
    assert imgs == ["data:image/png;base64,"] and await piege(page) == 0, f"{nom} vignettes des Documents : {resultat}"
    await page.evaluate("Panneaux.fermer('documents'); 0")

    # ----- plan de classe importé
    resultat = await page.evaluate(
        """inj => { const p = Plan.planImporte({nom:'Plan <b>2</b>', salle:{largeur:'900" onload="1', profondeur:700},
        meubles:[{id:inj, type:'double', x:'1" onload="window.__piege=1', y:120, rotation:0, places:['Alice', {x:1}], label:'<i>x</i>'},
                 {id:'b', type:'inconnu', x:1, y:1}, {id:'c', type:'tableau', x:450, y:12, rotation:'90deg"'}],
        regles:[{type:'separer', eleve:'Alice', autreEleve:'Bruno', force:'obligatoire'}, {type:'zone', eleve:'Alice', zone:'nulle'}, {type:'fixe', eleve:'Alice', meuble:inj, rang:1}, {type:'pirate', eleve:'x'}],
        gauchers:['Alice', 3], police:'cursive" onload="1'});
      const d = document.createElement('div'); d.innerHTML = Plan.svgHtml(p, {ecran:true}); document.body.append(d);
      const out = {nom:p.nom, salle:p.salle, types:p.meubles.map(m => m.type), x:p.meubles.map(m => m.x), r:p.meubles.map(m => m.rotation), places:p.meubles[0].places,
        ids:p.meubles.every(m => /^[a-z0-9]+$/.test(m.id)), regles:p.regles.map(r => r.type + (r.meuble === p.meubles[0].id ? '+m' : '')), gauchers:p.gauchers, police:p.police,
        on:[...d.querySelectorAll('*')].flatMap(e => [...e.attributes]).filter(a => a.name.startsWith('on')).length, html:d.querySelectorAll('svg b, svg i, img').length};
      d.remove(); return out; }""",
        INJ,
    )
    assert (
        resultat["types"] == ["double", "tableau"]
        and resultat["x"] == [100, 450]
        and resultat["r"] == [0, 0]
        and resultat["places"] == ["Alice", None]
        and resultat["ids"]
    ), f"{nom} plan importé (meubles) : {resultat}"
    assert (
        resultat["regles"] == ["separer", "fixe+m"]
        and resultat["gauchers"] == ["Alice"]
        and resultat["police"] == "script"
        and resultat["salle"] == {"largeur": 900, "profondeur": 700}
    ), f"{nom} plan importé (règles) : {resultat}"
    assert resultat["on"] == 0 and resultat["html"] == 0 and await piege(page) == 0, (
        f"{nom} plan importé (dessin) : {resultat}"
    )


async def controler_ancien_plan_exporte(nom, contexte, page, erreurs):
    """Un plan exporté avec d'anciens noms courts garde sa salle et ses rotations."""
    # un plan exporté avant le 4 décembre 2026 (anciens noms courts : salle { l, p }, meubles[].r) garde sa salle et
    # ses rotations : « Ouvrir un fichier » passe par Plan.planDuFichier, qui convertit avant de recopier
    resultat = await page.evaluate(
        """() => { const p = Plan.planDuFichier(JSON.stringify({maClassePlan: 1, plan: {nom: 'Ancien', salle: {l: 1200, p: 800},
        meubles: [{id: 'a', type: 'double', x: 100, y: 120, r: 90, places: ['Alice']}, {id: 'b', type: 'tableau', x: 450, y: 12, r: 45}],
        regles: [{type: 'fixe', a: 'Alice', m: 'a', i: 0, force: 'obligatoire'}]}}));
      return {salle: p.salle, r: p.meubles.map(m => m.rotation), regles: p.regles.map(r => r.type + (r.meuble === p.meubles[0].id ? '+m' : ''))}; }"""
    )
    assert (
        resultat["salle"] == {"largeur": 1200, "profondeur": 800}
        and resultat["r"] == [90, 45]
        and resultat["regles"] == ["fixe+m"]
    ), f"{nom} plan exporté avec les anciens noms : {resultat}"

    assert not erreurs, f"{nom} erreurs : {erreurs}"
    await contexte.close()


# Une séance que l'appli vient de tirer, avec un piège dans chaque texte que l'écran pose en HTML.
FABRIQUER_LA_SEANCE_PIEGEE = """balise => {
  Rituels.changerNiveau('CP'); RitProgression.periodeChanger(3);
  RitProgression.modifier(config => { config.mode = 'entrainer'; });
  const seance = RitSeances.donnees(), { calcul, fluence, pb } = seance.series;
  for (const carte of [...calcul.cartes, calcul.exemple]) { carte.question += balise; carte.reponse = balise; }
  for (const carte of fluence) { carte.question += balise; carte.reponse += balise; carte.explication = balise; }
  pb.texte = '<b class="problemeNombreGras">2</b> billes' + balise;
  pb.pictogramme = balise; pb.quantites = [[2, balise]];
  pb.schemas = [{ k: 'pt', tout: { valeur: 5, inconnue: true }, parties: [{ valeur: 2 }, { valeur: 3 }] }];
  return seance; }"""

# Ouvre la séance rangée dans le dossier, comme un clic dans le menu des séances ; rend l'avertissement affiché
# (rien si elle s'est ouverte).
OUVRIR_LA_SEANCE = """async ([nom, texte]) => {
  await Store.ecrire(RitSeances.chemin(nom + '.rituels.json'), texte);
  RitSeances.ecrireListe([{ id: nom, fichier: nom + '.rituels.json', nom, couleur: PAGES_COUL[0], niveau: 'CP', periode: 3 }]);
  document.querySelectorAll('.toast').forEach(message => message.remove());
  await RitSeances.ouvrir(nom);
  return [...document.querySelectorAll('.toast')].map(message => message.textContent).join(' | '); }"""


# Garde ces séries, comme le bouton « Garder cette série » : dans les réglages des rituels.
GARDER_LES_SERIES = """series => ritRegler(reglages => {
  reglages.verrous = {};
  for (const id of ['calcul', 'fluence', 'pb'])
    reglages.verrous[RitMemo.cle(id)] = { data: series[id], niveau: 'CP', palier: 'attendu', le: '2026-11-05' }; })"""


async def controler_les_series_affichees(nom, page):
    """Les calculs, la fluence et le problème piégés s'affichent et s'impriment comme du texte."""
    # calcul mental, puis fluence : à l'écran et sur la feuille imprimée
    for format_du_calcul in ["calcul", "fluence"]:
        await page.evaluate(
            """format => { ritRegler(reglages => { reglages.onglet = 'calcul'; });
          RitProgression.modifier(config => { config.calcFormat = format; }); Rituels.rendre(); }""",
            format_du_calcul,
        )
        await page.click("#rcImp")
        await page.click(".fondDeDialogue [data-ok]")
        affiche = await page.evaluate(
            """() => ({ images: document.querySelectorAll('#vueRituels .rituelCartes img').length
            + ritImprimer.dernier.querySelectorAll('img').length,
          texte: document.querySelector('#vueRituels .rituelCartesCarte').textContent,
          trous: document.querySelectorAll('#vueRituels .rituelEquationTrou').length })"""
        )
        assert affiche["images"] == 0 and "<img" in affiche["texte"], f"{nom}, {format_du_calcul} : {affiche}"
        assert format_du_calcul == "calcul" or affiche["trous"] > 0, f"{nom} fluence : cases à trou perdues {affiche}"
    # le problème, son schéma illustré et sa correction
    affiche = await page.evaluate(
        """() => { ritRegler(reglages => { reglages.onglet = 'pb'; });
      Probleme.regler(reglages => { reglages.illustrer = true; }); Rituels.rendre();
      Probleme.retablir({ aides: { comprendre: true, schema: true, manipuler: true, correction: true } }); Probleme.afficher();
      const carte = document.querySelector('#emplacementCarteProbleme');
      return { images: carte.querySelectorAll('img').length, texte: carte.querySelector('.problemeTexte').textContent,
        gras: carte.querySelector('.problemeNombreGras')?.textContent, schemas: carte.querySelectorAll('.problemeSchemas svg').length }; }"""
    )
    assert (
        affiche["images"] == 0 and "<img" in affiche["texte"] and affiche["gras"] == "2" and affiche["schemas"] == 1
    ), f"{nom}, problème : {affiche}"
    assert await piege(page) == 0, f"{nom} : code exécuté"


async def controler_seance_de_rituels_piegee(nom, page):
    """Une séance de rituels piégée s'ouvre sans rien exécuter, ses séries gardées non plus ; un schéma piégé est refusé,
    rituels inchangés."""
    # la fenêtre du document Word piégé, restée ouverte, couvrirait les boutons des rituels
    await page.evaluate(
        """() => { for (const cle of Object.keys(FenDoc.fenetres)) Panneaux.fermer(FenDoc.fenetres[cle].panneau.id.replace('panneau-', ''));
      window.__sansImpression = true; afficherVue('rit'); Rituels.rendre(); }"""
    )
    balise = '<img src=x onerror="(window.top||window).__piege=1">'
    seance_piegee = await page.evaluate(FABRIQUER_LA_SEANCE_PIEGEE, balise)
    message = await page.evaluate(OUVRIR_LA_SEANCE, ["piege", json.dumps(seance_piegee)])
    assert message == "", f"{nom} séance de rituels piégée : {message}"
    await controler_les_series_affichees(nom + " séance piégée", page)
    # les mêmes séries, gardées avec les réglages : elles viennent du dossier sans passer par une séance
    await page.evaluate(GARDER_LES_SERIES, seance_piegee["series"])
    await controler_les_series_affichees(nom + " séries gardées piégées", page)
    await page.evaluate("ritRegler(reglages => { reglages.verrous = {}; })")
    # une quantité de schéma piégée : la séance est refusée, les rituels ne changent pas
    seance_piegee["series"]["pb"]["schemas"][0]["parties"][0]["valeur"] = balise
    avant = await page.evaluate("JSON.stringify(ritPrefs())")
    message = await page.evaluate(OUVRIR_LA_SEANCE, ["schema", json.dumps(seance_piegee)])
    assert "Ouverture impossible" in message and "Problème incomplet" in message, f"{nom} schéma piégé : {message}"
    assert await page.evaluate("JSON.stringify(ritPrefs())") == avant and await piege(page) == 0


def xlsx_de_resultats(eleve, code):
    """Un classeur de résultats : une compétence, une ligne d'élève et son code."""
    lignes = [("Élève", "Compétence ajoutée"), ("Code", ""), (eleve, code)]
    cases = "".join(
        f'<row r="{rang}">'
        + "".join(
            f'<c r="{colonne}{rang}" t="inlineStr"><is><t>{escape(texte)}</t></is></c>'
            for colonne, texte in zip("AB", ligne)
        )
        + "</row>"
        for rang, ligne in enumerate(lignes, 1)
    )
    return xlsx_une_feuille(f"<sheetData>{cases}</sheetData>")


async def controler_resultats_pieges(nom, page):
    """Un classeur de résultats aux noms ou aux codes inconnus : la fenêtre qui suit l'import les montre comme du texte."""
    await page.evaluate("Store.set('eleves', { liste: ['Alice', 'Bruno'], horsTirage: [], niveaux: ['CP'] }); 0")
    balise = '<img src=x onerror="window.__piege=1">'
    for eleve, code in [("Zoé" + balise, "A"), ("Alice", "zz" + balise)]:
        affiche = await page.evaluate(
            """async b64 => { const fini = ResultatsExcel.importerALaMain(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'resultats.xlsx'));
          for (let essai = 0; essai < 50 && !document.querySelector('.fenetreDialogue'); essai++) await new Promise(suite => setTimeout(suite, 50));
          const fenetre = document.querySelector('.fenetreDialogue');
          const affiche = { texte: fenetre.textContent, images: fenetre.querySelectorAll('img').length };
          fenetre.querySelector('[data-ok]').click();
          await fini;
          return affiche; }""",
            xlsx_de_resultats(eleve, code),
        )
        await page.wait_for_timeout(150)
        assert balise in affiche["texte"] and affiche["images"] == 0 and await piege(page) == 0, (
            f"{nom} classeur de résultats piégé : {affiche}"
        )


async def controler_mesures_de_fluence_piegees(nom, page):
    """Des mesures de fluence dont chaque texte est piégé : la fenêtre des résultats de la classe reste du texte."""
    balise = '"><img src=x onerror="window.__piege=1">'
    affiche = await page.evaluate(
        """async balise => { const mesure = { id: balise, date: '2026-11-04', eleve: 'Alice', niveau: 'CP', texte: balise, premier: balise,
        mots: balise, erreurs: balise, secondes: balise, mclm: balise, unite: balise };
      Store.set('fluence', { mesures: [mesure, { ...mesure, date: '2026-11-05' }] });
      Fluence.resultats(); await new Promise(fini => setTimeout(fini, 300));
      const tableau = document.querySelector('#fluenceTableauMesures');
      const affiche = { images: tableau.querySelectorAll('img').length, mesures: tableau.querySelectorAll('[data-del]').length };
      tableau.closest('.fondDeDialogue').querySelector('[data-annuler]').click();
      Store.set('fluence', { mesures: [] });
      return affiche; }""",
        balise,
    )
    assert affiche == {"images": 0, "mesures": 2} and await piege(page) == 0, (
        f"{nom} mesures de fluence piégées : {affiche}"
    )


async def controler_titre_de_fenetre_piege(nom, page):
    """Un titre de fenêtre (un prénom, le nom d'un document reçu) est un texte : ses < > & " s'affichent tels quels."""
    titre = '<img src=x onerror="window.__piege=(window.__piege||0)+1">Zoé & Léo'
    titre_lu = await page.evaluate(
        """titre => {
            Panneaux.ouvrir("essaiPiege", { titre, icone: "eleves", largeur: 30, h: 20 }, () => {});
            const texte = document.querySelector("#panneau-essaiPiege .titreDuPanneau").textContent;
            Panneaux.fermer("essaiPiege");
            return texte;
        }""",
        titre,
    )
    assert titre_lu == titre, f"{nom} titre de fenêtre : {titre_lu!r}"
    assert await piege(page) == 0, f"{nom} titre de fenêtre piégé exécuté"


async def verifier(navigateur, nom, dossier):
    """Joue les contrôles de fichiers piégés sur une édition de l'appli."""
    contexte, page, erreurs = await demarrer(navigateur, nom, dossier)

    await controler_word_sans_injection(nom, page)
    await controler_word_abime(nom, page)
    await controler_excel_hors_feuille(nom, page)
    await controler_seance_riche_acceptee(nom, page)
    await controler_images_et_vignettes_piegees(nom, page)
    await controler_titre_de_fenetre_piege(nom, page)
    await controler_seance_de_rituels_piegee(nom, page)
    await controler_resultats_pieges(nom, page)
    await controler_mesures_de_fluence_piegees(nom, page)
    await controler_ancien_plan_exporte(nom, contexte, page, erreurs)


async def main():
    """Lance le navigateur et joue les contrôles de fichiers piégés sur la page de la classe."""
    async with async_playwright() as playwright:
        # textes_pieges : le code mis exprès dans les fichiers doit s'afficher en texte
        navigateur = await lancer(playwright, textes_pieges=True, args=["--allow-file-access-from-files"])
        await verifier(navigateur, "Glacis.html", "")
        # édition Remplaçant hors 6.0 (décision du 22 novembre 2026) : la page de la classe seulement
        await navigateur.close()
    print(
        "Fichiers piégés : Word, Excel, tableaux, rituels, fluence, vignettes, titres de fenêtre et plans sans injection ; séance riche acceptée"
    )
    print("erreurs: aucune")


asyncio.run(main())
