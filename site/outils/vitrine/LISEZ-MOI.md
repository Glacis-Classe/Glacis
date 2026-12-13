# Films et images de la page de présentation

Ces outils fabriquent ce que `index.html` montre de Glacis : vingt et un films et quelques captures, pris dans la **vraie
application** ouverte dans sa classe de démonstration (prénoms fictifs, rien d'enregistré). Rien n'est retouché ni
généré ; seul un point bleu montre où l'on clique.

| Fichier | Rôle |
|---|---|
| `commun.py` | où est la page de Glacis (`stable/Glacis.html`, sinon `essai/Glacis.html`, ou `GLACIS_PAGE`), dossier de travail, ouverture de la page dans Chromium |
| `vitrine.js` | injecté dans chaque page avant Glacis : rend accessibles les noms de la vitrine `window.Glacis` (`Store`, `Tableau`, `Outils`…), que le programme de Glacis ne montre plus directement depuis sa restructuration ; repris de `tests/vitrine.js` |
| `film.py` | le moteur : horloge pilotée (30 images par seconde), pointeur dessiné, gestes filmés (aller vers, cliquer, glisser, tracer, taper), encodage MP4 |
| `scenarios.py` | les vingt et un scénarios : `ouverture` (le film qui joue sur la vitre de l'ouverture : l'écran d'accueil, « Commencer », puis l'Accueil, où il s'arrête ; il ouvre la classe de démonstration avec `&depart`, ce que Glacis sait faire depuis l'essai 6.0.0-beta.23), `document` (une fiche jointe à une séance, ancien film d'ouverture, gardé de côté), `accueil`, `appel`, `assistant`, `problemes`, `numeration`, `geometrie` (l'équerre s'aimante contre la règle), `lignages` (cahier A5, Seyès 3 mm, la date sur la première ligne), `operations`, `minuteur`, `balancenb`, `droite`, `fractions`, `reglettes`, `preparer` (le cahier journal du jour), `documents` (les exercices et la leçon des compléments à 10, réduits, rouverts sur un autre écran), `explorer` (Explorer : une appli, un outil et un document gardés en marque-pages, puis une appli ouverte), `generateurs`, `atelier` (une fiche vierge composée), `resultats`. L'enregistrement d'une séance n'est pas filmé : il demande un dossier de la classe, que la démonstration n'a pas |
| `filmer.py` | lance les films demandés (`--liste` : leurs noms) |
| `exemples/` | les fiches PDF jointes dans les films (« Compléments à 10 », produite par `fiche.html` ; « Leçon arc-en-ciel du 10 », la leçon des compléments à 10), faites pour la démonstration |
| `captures.py` | captures fixes (`accueil`, `soir`, `semaine`, `ops`, `geo`, `ecriture`…) ; `icones` relève dans le menu Outils le nom, les couleurs et le dessin SVG de chaque tuile (`_travail/captures/icones.json`) |
| `ranger.py` | conversion (MP4, WebP) et rangement dans `vitrine/films/` et `vitrine/images/` ; écrit les tuiles des outils dans `index.html` (entre `<!--TUILES-->` et `<!--/TUILES-->`), en vectoriel, avec les règles de tuile de Glacis |
| `boucles.py` | boucles courtes des outils (section « les outils ») : un geste découpé dans un film de `vitrine/films/`, recadré sur l'outil, fondu couleur papier ; écrit `vitrine/boucles/<nom>.mp4` et son affiche `<nom>.webp` |

```
python outils/vitrine/filmer.py [noms]     # sans nom : les vingt et un films (environ une heure) ; --liste : les noms
BROUILLON=1 python outils/vitrine/filmer.py appel   # une image sur dix : pour régler un scénario en une minute
GLACIS_PAGE=../Ma-classe/dist/Glacis.html python outils/vitrine/filmer.py   # une page construite, avant sa publication
python outils/vitrine/captures.py [noms]
python outils/vitrine/ranger.py [films]     # des films nommés : seulement eux (les captures et les tuiles ne bougent pas)
```

Il faut Playwright et son Chromium (`CHROME=…` pour en désigner un autre), `ffmpeg` (libx264) et Pillow. Le dossier
`_travail/` (images intermédiaires) est ignoré par Git. Publication : `docs/PUBLICATION.md`.

Un scénario qui s'arrête sur « X is not defined » emploie un nom de Glacis absent de la vitrine `window.Glacis` :
l'y ajouter (`python3 build/vitrine.py --ajouter X`), puis republier la page. Les calculs du
moteur, la liste des films et les boucles sont vérifiés sans navigateur par `outils/tests/test_vitrine.py`.
