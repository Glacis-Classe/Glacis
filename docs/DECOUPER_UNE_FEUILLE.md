# Découper une grande feuille de style

**En bref.** `src/styles/base.css` mesurait 6 820 lignes : tout le style historique, un écran après l'autre. Pour qu'un
débutant trouve le style du calendrier dans `calendrier/`, la feuille se découpe en morceaux rangés dans le dossier de
leur écran. Chaque morceau est **lu exactement à la même place qu'avant** dans `build/modules.txt` (juste après la
feuille d'origine) : la page reçoit les mêmes règles dans le même ordre, et rien ne change à l'écran. L'outil
`build/decouper-feuille.py` le prouve.

## Pourquoi « à la même place »

Quand deux règles visent le même élément avec la même force, la plus tardive gagne (la **cascade**). Déplacer une
règle plus loin dans l'ordre des feuilles peut donc changer l'apparence. Un morceau lu à la place exacte de son texte
d'origine ne change rien. L'outil nomme chaque morceau « …-socle.css » (lu tôt) pour le distinguer de la feuille
habituelle de l'écran (lue plus loin), qui le complète.

Ensuite, chaque morceau prend un nom à lui (6 décembre 2026) :

- s'il n'a pas de jumelle, il prend le nom de son écran, à la même place (l'ancien morceau « horloge-socle » est
  devenu `outils/horloge.css`) : les styles de la page restent identiques au caractère près, commentaires mis à part ;
- s'il parle d'autre chose que la feuille habituelle, il prend un nom qui dit son contenu
  (`journee/journee-du-jour.css` à côté de `journee/journee.css`, `outils/numeration-cases.css` à côté de
  `outils/numeration.css`) ;
- s'il parle du même écran, la feuille habituelle le rejoint (`calendrier/calendrier.css`, fenêtre comprise). Ce
  déplacement change l'ordre de certaines règles : on vérifie que les règles franchies ne visent jamais les mêmes
  éléments, puis on compare les styles calculés (`tests/captures.py --styles`) sur la série complète.

## Pas à pas

1. Lire la feuille et choisir où couper : entre deux règles, au début d'un groupe qui concerne un même écran.
2. Écrire le plan :

   ```
   feuille styles/base.css
   1     styles/base.css             (la feuille garde son début)
   108   entete/entete-socle.css     En-tête : date, présents, cantine
   495   coeur/barre-laterale.css    Barre latérale
   ```
3. `python3 build/decouper-feuille.py --voir PLAN`, puis sans `--voir`. L'outil refuse une coupure au milieu d'une
   règle ou d'un commentaire, et un fichier qui existe déjà.
4. `npm run forme`, compléter `docs/reference/MODULES.md` (une ligne par morceau), `python3 build/verifier.py`.
5. Captures avant et après (`python3 tests/captures.py --rapide`, puis `--comparer`) : elles doivent être identiques.

## Ce que l'outil prouve

1. Chaque coupure tombe entre deux règles.
2. Les morceaux bout à bout, sans leur en-tête, redonnent la feuille d'origine, octet pour octet.
3. Les styles de toute la page, sans commentaires ni lignes vides, sont identiques avant et après.

Il répartit aussi les plafonds des contrôles (`!important`, `z-index`, boutons, couleurs et rayons, noms courts) entre
les morceaux : chacun reçoit ce qu'il contient, et la somme ne dépasse pas l'ancien plafond. Seule exception, acceptée
le 6 décembre 2026 : les noms courts du HTML, comptés une fois par fichier, peuvent monter de quelques
unités quand un même nom se trouve dans deux morceaux.
