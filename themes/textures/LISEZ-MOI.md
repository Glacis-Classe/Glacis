# Textures d'aquarelle des thèmes

Les thèmes livrés avec Glacis sont peints à l'aquarelle (21 novembre 2026) ; leurs **sujets sont dessinés en code**
(`themes/aquarelle.py`, `themes/atelier.py`) et seules des **textures sans sujet** (papier, grain de pigment, lavis de
ciel ou de mur) sont des images. Ces images sont obtenues sous **licence commerciale** (le fournisseur cède à l'abonné
les droits qu'il détient sur ces images ; aucune attribution demandée) ; elles ne représentent **aucune œuvre, aucun
auteur, aucun personnage ni aucun sujet**. Voir `docs/THEMES.md` § 2 bis.

Les originaux (PNG de 2 048 px, nommés comme la texture : `papier.png`, `pigment.png`, `ciel-hiver.png`…) restent hors
du dépôt ; `preparer.py` refait les cartes ci-dessous à partir d'eux.

| Fichier | Rôle | Contenu | Préparation |
|---|---|---|---|
| `papier.webp` | grain du papier, multiplié sur tout le fond | papier aquarelle grain fin, vierge | réduit de moitié, répété en miroir, normalisé, atténué de moitié |
| `pigment.webp` | densité du pigment (grain, auréoles) là où il y a de la couleur | lavis abstrait d'un seul pigment gris bleu | en gris, densité étirée, 1 280 × 720 |
| `ciel-hiver.webp` | ciel de « Hiver » | lavis mouillé, bleu pâle vers pêche et rose | 1 600 × 700 |
| `ciel-village.webp` | ciel de « Village sous la neige » | lavis mouillé, pervenche et lavande vers abricot pâle | éclairci (62 % de la couleur), 1 600 × 700 |
| `ciel-saint-nicolas.webp` | ciel de « Saint-Nicolas » | lavis mouillé, gris bleu chaud vers miel et crème | éclairci (85 %), 1 600 × 700 |
| `mur-coin-du-feu.webp` | mur du salon de « Noël au coin du feu » | lavis crème et abricot pâle, ocre chaud vers le bas | éclairci (55 %), 1 600 × 900 |
| `ciel-automne.webp` | ciel d'« Automne » | lavis mouillé, gris turquoise doux vers ocre doré et abricot | éclairci (90 %), 1 600 × 700 |

Dans la page, chaque texture n'est écrite **qu'une fois** même si plusieurs thèmes l'utilisent (`build/construire.py`,
`THEMES_TEXTURES`). Un thème importé peut aussi porter des images `data:` dans un dessin « à cuire » (contrôle N7).
