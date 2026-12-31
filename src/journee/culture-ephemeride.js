/* DONNÉES DU WIDGET « CE JOUR-LÀ » (journee/widgets-culture.js).
   CULTURE_FAITS : pour chaque date (« MM-JJ »), un ou plusieurs faits [année, domaine, texte].
   Le texte suit « Le 4 janvier 1809, » : il se lit à voix haute, sans jargon.
   Domaines : s sciences, i inventions, e espace, x explorations et records, a arts, m musique, l livres,
   p sport, n nature, h histoire de tous (institutions, droits).
   Règles de choix (13 novembre 2026) : seulement des faits sûrs (date et année), vérifiés pour un
   échantillon ; aucun contenu religieux, aucune guerre, violence ni catastrophe,
   aucun responsable politique vivant.
   CULTURE_JOURNEES : journées internationales officielles (ONU, UNESCO), sans année.
   Couche : fonctions (journee/), données.
   Données : aucune du dossier de la classe ; des listes écrites ici.
   Accroches : aucune. */
/** Les domaines des faits du widget « Ce jour-là » (lettre → nom). @type {Object<string, string>} */
const CULTURE_DOMAINES = {
  s: "Sciences",
  i: "Inventions",
  e: "Espace",
  x: "Explorations",
  a: "Arts",
  m: "Musique",
  l: "Livres",
  p: "Sport",
  n: "Nature",
  h: "Histoire",
};
/** Les faits de chaque date (« MM-JJ ») : [année, domaine, texte]. @type {Object<string, Array<[number, string, string]>>} */
const CULTURE_FAITS = {
  /* ----- janvier ----- */
  "01-01": [
    [
      1801,
      "e",
      "l'astronome italien Giuseppe Piazzi découvre Cérès, une planète naine qui tourne entre Mars et Jupiter.",
    ],
    [1863, "p", "Pierre de Coubertin naît à Paris. Il fera renaître les Jeux olympiques."],
  ],
  "01-02": [[1959, "e", "la sonde Luna 1 est lancée : c'est le premier engin à passer près de la Lune."]],
  "01-03": [[1892, "l", "J. R. R. Tolkien naît. Il écrira « Le Hobbit »."]],
  "01-04": [
    [1809, "i", "Louis Braille naît en France. Il inventera l'écriture en points en relief des personnes aveugles."],
    [2004, "e", "le robot Spirit se pose sur la planète Mars."],
  ],
  "01-05": [[1933, "i", "on commence à construire le pont du Golden Gate, à San Francisco."]],
  "01-06": [[1832, "a", "Gustave Doré naît à Strasbourg. Il illustrera les contes de Perrault."]],
  "01-07": [
    [1610, "e", "Galilée observe avec sa lunette de petites lunes qui tournent autour de Jupiter."],
    [1785, "x", "Jean-Pierre Blanchard traverse la Manche en ballon, de l'Angleterre jusqu'en France."],
  ],
  "01-08": [[1942, "s", "Stephen Hawking naît. Ce savant étudiera les trous noirs."]],
  "01-09": [
    [
      1939,
      "s",
      "la savante française Marguerite Perey annonce qu'elle a découvert un nouvel élément chimique, le francium.",
    ],
  ],
  "01-10": [
    [1863, "i", "le premier métro du monde ouvre à Londres."],
    [1968, "e", "la sonde Surveyor 7 se pose sur la Lune, tout près d'un grand cratère."],
  ],
  "01-11": [[1922, "s", "au Canada, un garçon malade du diabète est soigné pour la première fois avec de l'insuline."]],
  "01-12": [
    [1628, "l", "Charles Perrault naît. Il écrira « Le Petit Chaperon rouge » et « Le Chat botté »."],
    [1876, "l", "Jack London naît. Il écrira « Croc-Blanc »."],
  ],
  "01-13": [
    [
      1908,
      "x",
      "Henri Farman fait voler son avion sur une boucle d'un kilomètre et revient à son point de départ, près de Paris.",
    ],
  ],
  "01-14": [
    [1841, "a", "Berthe Morisot naît. Elle sera une grande peintre impressionniste."],
    [2005, "e", "la sonde Huygens se pose sur Titan, une lune de Saturne."],
  ],
  "01-15": [[2001, "i", "Wikipédia est lancée : une encyclopédie écrite par des volontaires sur Internet."]],
  "01-16": [
    [1969, "e", "deux vaisseaux soviétiques, Soyouz 4 et Soyouz 5, s'accrochent dans l'espace avec leurs équipages."],
    [1932, "n", "Dian Fossey naît. Elle étudiera les gorilles des montagnes."],
  ],
  "01-17": [[1773, "x", "les bateaux de James Cook franchissent pour la première fois le cercle polaire antarctique."]],
  "01-18": [[1882, "l", "A. A. Milne naît. Il écrira les histoires de Winnie l'ourson."]],
  "01-19": [
    [1736, "i", "James Watt naît. Il améliorera la machine à vapeur."],
    [1839, "a", "le peintre Paul Cézanne naît à Aix-en-Provence."],
  ],
  "01-20": [
    [1775, "s", "André-Marie Ampère naît à Lyon. Ce savant étudiera l'électricité."],
    [1930, "e", "Buzz Aldrin naît. Il sera le deuxième homme à marcher sur la Lune."],
  ],
  "01-21": [[1976, "i", "le Concorde, un avion plus rapide que le son, fait ses premiers voyages avec des passagers."]],
  "01-22": [
    [1963, "h", "la France et l'Allemagne signent le traité de l'Élysée, un traité d'amitié entre les deux pays."],
  ],
  "01-23": [
    [1832, "a", "le peintre Édouard Manet naît à Paris."],
    [1910, "m", "Django Reinhardt naît. Il deviendra un très grand guitariste de jazz."],
  ],
  "01-24": [[1986, "e", "la sonde Voyager 2 passe tout près de la planète Uranus."]],
  "01-25": [
    [1924, "p", "les premiers Jeux olympiques d'hiver commencent à Chamonix."],
    [2004, "e", "le robot Opportunity se pose sur la planète Mars."],
  ],
  "01-26": [[1926, "i", "John Logie Baird montre pour la première fois la télévision à des savants, à Londres."]],
  "01-27": [
    [1756, "m", "Wolfgang Amadeus Mozart naît à Salzbourg."],
    [1832, "l", "Lewis Carroll naît. Il écrira « Alice au pays des merveilles »."],
  ],
  "01-28": [[1873, "l", "l'écrivaine Colette naît en Bourgogne."]],
  "01-29": [[1886, "i", "Carl Benz dépose le brevet de la première automobile à moteur à essence."]],
  "01-30": [[1969, "m", "les Beatles donnent leur dernier concert en public, sur un toit de Londres."]],
  "01-31": [[1797, "m", "le compositeur Franz Schubert naît à Vienne."]],
  /* ----- février ----- */
  "02-01": [[1896, "m", "le premier spectacle de l'opéra « La Bohème », de Puccini, a lieu à Turin."]],
  "02-02": [
    [
      1709,
      "x",
      "le marin Alexander Selkirk, seul sur une île pendant quatre ans, est enfin secouru. Son histoire inspirera « Robinson Crusoé ».",
    ],
  ],
  "02-03": [
    [1809, "m", "le compositeur Felix Mendelssohn naît."],
    [1966, "e", "la sonde Luna 9 réussit à se poser en douceur sur la Lune."],
  ],
  "02-04": [
    [1900, "l", "Jacques Prévert naît. Il écrira beaucoup de poèmes."],
    [1906, "e", "Clyde Tombaugh naît. Il découvrira Pluton."],
  ],
  "02-05": [
    [1840, "i", "John Boyd Dunlop naît. Il inventera le pneu gonflable."],
    [1971, "e", "les astronautes d'Apollo 14 se posent sur la Lune."],
  ],
  "02-06": [[1971, "e", "l'astronaute Alan Shepard joue au golf sur la Lune."]],
  "02-07": [
    [1812, "l", "Charles Dickens naît en Angleterre."],
    [1867, "l", "Laura Ingalls Wilder naît. Elle racontera son enfance dans « La Petite Maison dans la prairie »."],
  ],
  "02-08": [[1828, "l", "Jules Verne naît à Nantes. Il écrira « Le Tour du monde en quatre-vingts jours »."]],
  "02-09": [[1969, "i", "le Boeing 747, un très grand avion de ligne, fait son premier vol."]],
  "02-10": [
    [1881, "m", "le premier spectacle de l'opéra « Les Contes d'Hoffmann », de Jacques Offenbach, a lieu à Paris."],
  ],
  "02-11": [[1847, "i", "Thomas Edison naît. Il inventera le phonographe et améliorera l'ampoule électrique."]],
  "02-12": [[1809, "s", "Charles Darwin naît. Il expliquera comment les êtres vivants changent au fil du temps."]],
  "02-13": [
    [1895, "i", "les frères Lumière déposent le brevet du cinématographe, la machine qui filme et projette les films."],
  ],
  "02-14": [
    [1876, "i", "Alexander Graham Bell dépose le brevet du téléphone."],
    [1990, "e", "la sonde Voyager 1 photographie la Terre de très loin : un minuscule point bleu."],
  ],
  "02-15": [
    [1564, "s", "Galilée naît en Italie."],
    [1874, "x", "l'explorateur des pôles Ernest Shackleton naît."],
  ],
  "02-16": [[1923, "a", "l'archéologue Howard Carter ouvre la chambre où repose le pharaon Toutânkhamon, en Égypte."]],
  "02-17": [[1781, "s", "René Laennec naît. Ce médecin inventera le stéthoscope, pour écouter le cœur."]],
  "02-18": [
    [1930, "e", "Clyde Tombaugh découvre Pluton."],
    [2021, "e", "le robot Perseverance se pose sur la planète Mars."],
  ],
  "02-19": [[1473, "s", "Nicolas Copernic naît. Il expliquera que la Terre tourne autour du Soleil."]],
  "02-20": [
    [1962, "e", "John Glenn est le premier Américain à faire le tour de la Terre en fusée."],
    [1986, "e", "la station spatiale Mir est lancée."],
  ],
  "02-21": [
    [1804, "i", "au pays de Galles, une locomotive à vapeur tire un train sur des rails pour la première fois."],
  ],
  "02-22": [
    [1857, "s", "Heinrich Hertz naît. Il découvrira les ondes radio."],
    [1864, "l", "Jules Renard naît. Il écrira « Poil de carotte »."],
  ],
  "02-23": [[1685, "m", "le compositeur Georg Friedrich Haendel naît."]],
  "02-24": [
    [1786, "l", "Wilhelm Grimm naît. Avec son frère Jacob, il recueillera des contes comme « Blanche-Neige »."],
  ],
  "02-25": [[1841, "a", "le peintre Auguste Renoir naît à Limoges."]],
  "02-26": [[1802, "l", "Victor Hugo naît à Besançon."]],
  "02-27": [[1978, "e", "Thomas Pesquet naît à Rouen. Il deviendra astronaute."]],
  "02-28": [
    [1953, "s", "deux savants découvrent la forme de l'ADN, une double hélice."],
    [1895, "l", "Marcel Pagnol naît à Aubagne."],
  ],
  "02-29": [[1792, "m", "le compositeur Gioachino Rossini naît, un 29 février."]],
  /* ----- mars ----- */
  "03-01": [[1872, "n", "Yellowstone devient le premier parc national du monde, aux États-Unis."]],
  "03-02": [
    [1969, "i", "l'avion Concorde fait son premier vol, à Toulouse."],
    [1904, "l", "Dr. Seuss naît. Il écrira « Le Chat chapeauté »."],
  ],
  "03-03": [[1847, "i", "Alexander Graham Bell naît. Il inventera le téléphone."]],
  "03-04": [[1678, "m", "le compositeur Antonio Vivaldi naît à Venise."]],
  "03-05": [[1979, "e", "la sonde Voyager 1 passe au plus près de Jupiter."]],
  "03-06": [[1475, "a", "Michel-Ange naît. Il sera sculpteur, peintre et architecte."]],
  "03-07": [
    [1765, "i", "Nicéphore Niépce naît. Il inventera la photographie."],
    [1875, "m", "le compositeur Maurice Ravel naît."],
  ],
  "03-08": [[1910, "x", "Raymonde de Laroche devient la première femme pilote d'avion avec un brevet."]],
  "03-09": [[1934, "e", "Youri Gagarine naît. Il sera le premier humain dans l'espace."]],
  "03-10": [[1876, "i", "Alexander Graham Bell passe le premier appel téléphonique."]],
  "03-11": [[1811, "e", "Urbain Le Verrier naît. Par le calcul, il trouvera la planète Neptune."]],
  "03-12": [[1936, "s", "le savant japonais Ukichiro Nakaya fabrique le premier flocon de neige artificiel."]],
  "03-13": [[1781, "e", "William Herschel découvre la planète Uranus."]],
  "03-14": [[1879, "s", "Albert Einstein naît."]],
  "03-15": [[1854, "s", "Emil von Behring naît. Ce médecin trouvera un remède contre la diphtérie."]],
  "03-16": [
    [1926, "e", "Robert Goddard lance la première fusée à carburant liquide."],
    [1822, "a", "Rosa Bonheur naît. Elle peindra surtout des animaux."],
  ],
  "03-17": [[1834, "i", "Gottlieb Daimler naît. Il construira des moteurs et des automobiles."]],
  "03-18": [[1965, "e", "Alexeï Leonov fait la première sortie dans l'espace, hors de son vaisseau."]],
  "03-19": [[1932, "i", "le grand pont du port de Sydney, en Australie, est inauguré."]],
  "03-20": [[1999, "x", "le ballon Breitling Orbiter 3 termine le premier tour du monde en ballon sans escale."]],
  "03-21": [[1685, "m", "le compositeur Jean-Sébastien Bach naît."]],
  "03-22": [[1895, "i", "les frères Lumière montrent leur premier film à quelques personnes, à Paris."]],
  "03-23": [[1749, "e", "le savant Pierre-Simon de Laplace naît en Normandie."]],
  "03-24": [[1882, "s", "Robert Koch annonce qu'il a trouvé le microbe de la tuberculose."]],
  "03-25": [[1655, "e", "Christiaan Huygens découvre Titan, la plus grande lune de Saturne."]],
  "03-26": [[1953, "s", "Jonas Salk annonce qu'il a mis au point un vaccin contre la poliomyélite."]],
  "03-27": [[1845, "s", "Wilhelm Röntgen naît. Il découvrira les rayons X."]],
  "03-28": [
    [1910, "i", "Henri Fabre fait voler le premier hydravion, un avion qui décolle de l'eau, près de Marseille."],
  ],
  "03-29": [
    [1974, "e", "la sonde Mariner 10 passe près de Mercure."],
    [1902, "l", "Marcel Aymé naît. Il écrira « Les Contes du chat perché »."],
  ],
  "03-30": [[1853, "a", "Vincent van Gogh naît aux Pays-Bas."]],
  "03-31": [
    [1889, "i", "la tour Eiffel est inaugurée à Paris."],
    [1732, "m", "le compositeur Joseph Haydn naît."],
  ],
  /* ----- avril ----- */
  "04-01": [[1960, "e", "TIROS-1, le premier satellite météo, est lancé."]],
  "04-02": [
    [1805, "l", "Hans Christian Andersen naît au Danemark. Il écrira « La Petite Sirène »."],
    [1841, "i", "Clément Ader naît. Il fera voler l'un des premiers avions."],
  ],
  "04-03": [[1973, "i", "on passe le premier appel avec un téléphone portable, à New York."]],
  "04-04": [[1983, "e", "la navette spatiale Challenger décolle pour la première fois."]],
  "04-05": [[1827, "s", "Joseph Lister naît. Ce chirurgien apprendra à nettoyer les plaies pour éviter les microbes."]],
  "04-06": [[1896, "p", "les premiers Jeux olympiques modernes commencent à Athènes."]],
  "04-07": [[1795, "s", "la France adopte le système métrique : le mètre, le litre, le gramme."]],
  "04-08": [
    [
      1911,
      "s",
      "Heike Kamerlingh Onnes découvre la supraconductivité : très froid, un métal laisse passer l'électricité sans rien perdre.",
    ],
  ],
  "04-09": [
    [
      1860,
      "i",
      "Édouard-Léon Scott de Martinville enregistre « Au clair de la lune » : c'est le plus ancien enregistrement d'une voix connu.",
    ],
    [1821, "l", "le poète Charles Baudelaire naît à Paris."],
  ],
  "04-10": [[2019, "e", "les astronomes montrent la première image d'un trou noir."]],
  "04-11": [[1914, "a", "Norman McLaren naît. Il inventera de nouvelles façons de faire des films d'animation."]],
  "04-12": [
    [1961, "e", "Youri Gagarine est le premier humain à voyager dans l'espace."],
    [1981, "e", "la première navette spatiale, Columbia, décolle."],
  ],
  "04-13": [[1899, "i", "Alfred Butts naît. Il inventera le Scrabble."]],
  "04-14": [[1629, "s", "Christiaan Huygens naît. Il inventera l'horloge à balancier."]],
  "04-15": [[1452, "a", "Léonard de Vinci naît en Italie."]],
  "04-16": [
    [1867, "i", "Wilbur Wright naît. Avec son frère, il fera voler le premier avion."],
    [1889, "a", "Charlie Chaplin naît à Londres."],
  ],
  "04-17": [[1524, "x", "le navigateur Giovanni da Verrazzano arrive dans la baie où sera construite New York."]],
  "04-18": [[2015, "x", "la copie du bateau L'Hermione part de l'île d'Aix pour traverser l'Atlantique."]],
  "04-19": [
    [1971, "e", "Saliout 1, la première station spatiale, est lancée."],
    [2021, "e", "le petit hélicoptère Ingenuity vole sur Mars : c'est le premier vol sur une autre planète."],
  ],
  "04-20": [[1893, "a", "le peintre Joan Miró naît à Barcelone."]],
  "04-21": [
    [1972, "e", "les astronautes d'Apollo 16 se posent sur la Lune."],
    [1838, "n", "John Muir naît. Il fera protéger de grands espaces sauvages."],
  ],
  "04-22": [[1970, "n", "le premier Jour de la Terre est fêté aux États-Unis."]],
  "04-23": [
    [1858, "s", "Max Planck naît en Allemagne."],
    [1891, "m", "Sergueï Prokofiev naît. Il composera « Pierre et le Loup »."],
  ],
  "04-24": [[1990, "e", "le télescope spatial Hubble est lancé."]],
  "04-25": [
    [1874, "i", "Guglielmo Marconi naît. Il inventera la radio sans fil."],
    [1927, "l", "Albert Uderzo naît. Il dessinera Astérix."],
  ],
  "04-26": [
    [1785, "n", "Jean-Jacques Audubon naît. Il dessinera tous les oiseaux d'Amérique."],
    [1798, "a", "le peintre Eugène Delacroix naît."],
  ],
  "04-27": [[1791, "i", "Samuel Morse naît. Il inventera un alphabet de points et de traits pour le télégraphe."]],
  "04-28": [
    [1947, "x", "Thor Heyerdahl et son équipe partent du Pérou sur le radeau Kon-Tiki pour traverser le Pacifique."],
  ],
  "04-29": [
    [1899, "m", "Duke Ellington naît. Il deviendra un grand musicien de jazz."],
    [1854, "s", "le mathématicien Henri Poincaré naît à Nancy."],
  ],
  "04-30": [[1777, "s", "le mathématicien Carl Friedrich Gauss naît."]],
  /* ----- mai ----- */
  "05-01": [[1851, "i", "la première Exposition universelle ouvre à Londres, dans un immense palais de verre."]],
  "05-02": [[1952, "i", "le Comet fait le premier voyage d'un avion de ligne à réaction avec des passagers."]],
  "05-03": [
    [1919, "m", "le chanteur américain Pete Seeger naît. Il créera avec un ami la chanson « Si j'avais un marteau »."],
  ],
  "05-04": [[1958, "a", "l'artiste Keith Haring naît. Il dessinera des personnages tout simples et joyeux."]],
  "05-05": [
    [1961, "e", "Alan Shepard est le premier Américain à aller dans l'espace."],
    [1910, "l", "Leo Lionni naît. Il écrira et illustrera « Petit-Bleu et Petit-Jaune »."],
  ],
  "05-06": [
    [1954, "p", "Roger Bannister est le premier à courir un mile, environ 1 609 mètres, en moins de quatre minutes."],
    [1840, "i", "on se sert pour la première fois d'un timbre-poste, le Penny Black, au Royaume-Uni."],
  ],
  "05-07": [
    [1840, "m", "Piotr Ilitch Tchaïkovski naît. Il composera « Casse-Noisette »."],
    [1833, "m", "le compositeur Johannes Brahms naît."],
  ],
  "05-08": [[1828, "h", "Henri Dunant naît. Il fondera la Croix-Rouge, qui soigne les blessés."]],
  "05-09": [[1860, "l", "J. M. Barrie naît. Il écrira « Peter Pan »."]],
  "05-10": [[1869, "i", "la première voie ferrée qui traverse les États-Unis d'un océan à l'autre est terminée."]],
  "05-11": [[1904, "a", "le peintre Salvador Dalí naît en Espagne."]],
  "05-12": [
    [1820, "s", "Florence Nightingale naît. Elle changera la façon de soigner les malades."],
    [1899, "l", "le poète Maurice Carême naît en Belgique."],
    [1845, "m", "le compositeur Gabriel Fauré naît."],
    [
      1977,
      "s",
      "Maryam Mirzakhani naît en Iran. Elle sera la première femme à recevoir la médaille Fields, un très grand prix de mathématiques.",
    ],
  ],
  "05-13": [
    [1882, "a", "le peintre Georges Braque naît."],
    [1840, "l", "Alphonse Daudet naît. Il écrira « Les Lettres de mon moulin »."],
  ],
  "05-14": [[1796, "s", "Edward Jenner fait le premier vaccin, contre la variole."]],
  "05-15": [[1859, "s", "Pierre Curie naît à Paris."]],
  "05-16": [[1975, "x", "Junko Tabei est la première femme à arriver au sommet de l'Everest."]],
  "05-17": [
    [1866, "m", "le compositeur Erik Satie naît à Honfleur."],
    [1865, "i", "des pays créent ensemble une union pour envoyer des messages par le télégraphe d'un pays à l'autre."],
  ],
  "05-18": [
    [1990, "i", "un TGV bat le record du monde de vitesse sur rails : 515,3 km/h."],
    [1897, "m", "le premier concert de « L'Apprenti sorcier », de Paul Dukas, a lieu à Paris."],
  ],
  "05-19": [
    [1743, "s", "Jean-Pierre Christin présente le thermomètre à 100 degrés, entre la glace et l'eau qui bout, à Lyon."],
  ],
  "05-20": [[1498, "x", "le navigateur Vasco de Gama arrive en Inde par la mer, en faisant le tour de l'Afrique."]],
  "05-21": [
    [1932, "x", "Amelia Earhart est la première femme à traverser seule l'océan Atlantique en avion."],
    [1844, "a", "le peintre Henri Rousseau, dit le Douanier Rousseau, naît à Laval."],
  ],
  "05-22": [
    [1859, "l", "Arthur Conan Doyle naît. Il inventera le détective Sherlock Holmes."],
    [1907, "l", "Hergé naît en Belgique. Il dessinera Tintin."],
  ],
  "05-23": [[1707, "n", "Carl von Linné naît. Il donnera un nom à des milliers de plantes et d'animaux."]],
  "05-24": [[1844, "i", "Samuel Morse envoie le premier message par télégraphe entre deux villes, aux États-Unis."]],
  "05-25": [[1889, "i", "Igor Sikorsky naît. Il construira des hélicoptères."]],
  "05-26": [[1951, "e", "Sally Ride naît. Elle sera la première Américaine dans l'espace."]],
  "05-27": [
    [1937, "i", "le pont du Golden Gate, à San Francisco, est ouvert aux promeneurs."],
    [1907, "n", "Rachel Carson naît. Elle alertera le monde sur les dangers des pesticides."],
  ],
  "05-28": [[1892, "n", "John Muir fonde le Sierra Club, une association pour protéger la nature."]],
  "05-29": [[1953, "x", "Edmund Hillary et Tenzing Norgay sont les premiers à atteindre le sommet de l'Everest."]],
  "05-30": [[1975, "e", "des pays d'Europe créent ensemble l'Agence spatiale européenne."]],
  "05-31": [[1859, "i", "la grande horloge de Big Ben, à Londres, commence à donner l'heure."]],
  /* ----- juin ----- */
  "06-01": [[1796, "s", "Sadi Carnot naît à Paris. Ce savant étudiera les machines à vapeur."]],
  "06-02": [[1857, "m", "le compositeur Edward Elgar naît en Angleterre."]],
  "06-03": [
    [1965, "e", "Ed White fait la première sortie dans l'espace d'un astronaute américain."],
    [1877, "a", "le peintre Raoul Dufy naît au Havre."],
  ],
  "06-04": [[1783, "i", "les frères Montgolfier font voler en public leur premier ballon à air chaud, à Annonay."]],
  "06-05": [[1983, "p", "Yannick Noah gagne le tournoi de tennis de Roland-Garros."]],
  "06-06": [[1799, "l", "Alexandre Pouchkine, grand poète russe, naît à Moscou."]],
  "06-07": [[1848, "a", "le peintre Paul Gauguin naît à Paris."]],
  "06-08": [
    [1810, "m", "le compositeur Robert Schumann naît."],
    [1625, "e", "l'astronome Jean-Dominique Cassini naît. Il découvrira quatre lunes de Saturne."],
  ],
  "06-09": [[1781, "i", "George Stephenson naît. Il construira des locomotives à vapeur."]],
  "06-10": [
    [1819, "a", "le peintre Gustave Courbet naît."],
    [1928, "l", "Maurice Sendak naît. Il écrira « Max et les Maximonstres »."],
  ],
  "06-11": [[1910, "n", "Jacques-Yves Cousteau naît. Il fera découvrir le monde sous la mer."]],
  "06-12": [
    [1827, "l", "Johanna Spyri naît en Suisse. Elle écrira « Heidi »."],
    [1817, "i", "Karl Drais parcourt 14 kilomètres en une heure avec sa draisienne, l'ancêtre du vélo."],
  ],
  "06-13": [[1831, "s", "James Clerk Maxwell naît. Il expliquera la lumière et l'électricité."]],
  "06-14": [[1736, "s", "Charles-Augustin de Coulomb naît. Il mesurera la force de l'électricité."]],
  "06-15": [[1843, "m", "Edvard Grieg naît en Norvège. Il composera « Dans l'antre du roi de la montagne »."]],
  "06-16": [[1963, "e", "Valentina Terechkova est la première femme à aller dans l'espace."]],
  "06-17": [
    [1882, "m", "le compositeur Igor Stravinsky naît."],
    [1898, "a", "l'artiste M. C. Escher naît. Il dessinera des images qui jouent avec nos yeux."],
  ],
  "06-18": [[1983, "e", "Sally Ride est la première Américaine à aller dans l'espace."]],
  "06-19": [[1623, "s", "Blaise Pascal naît. Il inventera l'une des premières machines à calculer."]],
  "06-20": [[1819, "m", "le compositeur Jacques Offenbach naît."]],
  "06-21": [[1982, "m", "la première Fête de la musique a lieu en France."]],
  "06-22": [[1978, "e", "l'astronome James Christy découvre Charon, la plus grande lune de Pluton."]],
  "06-23": [
    [1912, "i", "Alan Turing naît. Il sera l'un des inventeurs de l'informatique."],
    [1894, "p", "le Comité international olympique est créé à Paris."],
  ],
  "06-24": [[1982, "e", "Jean-Loup Chrétien est le premier Français à partir dans l'espace."]],
  "06-25": [
    [1852, "a", "l'architecte Antoni Gaudí naît en Catalogne."],
    [1929, "l", "Eric Carle naît. Il écrira « La Chenille qui fait des trous »."],
  ],
  "06-26": [
    [1997, "l", "le premier livre de Harry Potter est publié à Londres."],
    [1730, "e", "l'astronome Charles Messier naît en Lorraine."],
  ],
  "06-27": [[1880, "h", "Helen Keller naît. Sourde et aveugle, elle apprendra à lire et à écrire."]],
  "06-28": [
    [1712, "l", "Jean-Jacques Rousseau naît à Genève."],
    [1907, "x", "Paul-Émile Victor naît. Il explorera les régions polaires."],
  ],
  "06-29": [[1900, "l", "Antoine de Saint-Exupéry naît à Lyon. Il écrira « Le Petit Prince »."]],
  "06-30": [[1859, "x", "Charles Blondin traverse les chutes du Niagara sur une corde."]],
  /* ----- juillet ----- */
  "07-01": [
    [1903, "p", "le premier Tour de France cycliste part de Montgeron, près de Paris."],
    [1804, "l", "l'écrivaine George Sand naît à Paris."],
  ],
  "07-02": [[1900, "i", "le premier dirigeable Zeppelin vole au-dessus du lac de Constance."]],
  "07-03": [[1608, "x", "Samuel de Champlain fonde la ville de Québec."]],
  "07-04": [
    [1997, "e", "la sonde Mars Pathfinder se pose sur Mars avec son petit robot."],
    [2012, "s", "des savants annoncent la découverte du boson de Higgs, une minuscule particule."],
  ],
  "07-05": [
    [1996, "s", "la brebis Dolly naît : c'est le premier mammifère cloné à partir d'une cellule d'un animal adulte."],
  ],
  "07-06": [[1885, "s", "Louis Pasteur soigne pour la première fois un enfant mordu par un chien malade de la rage."]],
  "07-07": [[1860, "m", "le compositeur Gustav Mahler naît."]],
  "07-08": [
    [1621, "l", "Jean de La Fontaine naît. Il écrira « Le Corbeau et le Renard »."],
    [1838, "i", "Ferdinand von Zeppelin naît. Il construira des dirigeables."],
  ],
  "07-09": [[1877, "p", "le premier tournoi de tennis de Wimbledon commence, à Londres."]],
  "07-10": [
    [1856, "i", "Nikola Tesla naît. Il inventera des moteurs électriques."],
    [1962, "e", "le satellite Telstar est lancé : il transmettra des images de télévision d'un continent à l'autre."],
  ],
  "07-11": [[1899, "l", "E. B. White naît. Il écrira « Le Petit Monde de Charlotte »."]],
  "07-12": [
    [1854, "i", "George Eastman naît. Il fabriquera des appareils photo faciles à utiliser."],
    [2022, "e", "le télescope spatial James Webb montre ses premières images."],
  ],
  "07-13": [[1930, "p", "la première Coupe du monde de football commence, en Uruguay."]],
  "07-14": [
    [1790, "h", "la fête de la Fédération réunit des Français venus de tout le pays, à Paris."],
    [2015, "e", "la sonde New Horizons passe près de Pluton."],
  ],
  "07-15": [[1606, "a", "le peintre Rembrandt naît aux Pays-Bas."]],
  "07-16": [
    [1969, "e", "la fusée d'Apollo 11 décolle vers la Lune."],
    [1872, "x", "Roald Amundsen naît. Il sera le premier à atteindre le pôle Sud."],
  ],
  "07-17": [
    [
      1975,
      "e",
      "un vaisseau américain et un vaisseau soviétique s'accrochent dans l'espace : les équipages se serrent la main.",
    ],
  ],
  "07-18": [
    [1976, "p", "Nadia Comaneci obtient la première note parfaite, 10 sur 10, en gymnastique aux Jeux olympiques."],
  ],
  "07-19": [[1834, "a", "le peintre Edgar Degas naît à Paris."]],
  "07-20": [
    [1969, "e", "le module lunaire d'Apollo 11 se pose sur la Lune."],
    [1976, "e", "la sonde Viking 1 se pose sur Mars."],
  ],
  "07-21": [
    [1969, "e", "Neil Armstrong est le premier humain à marcher sur la Lune ; en France, c'est le milieu de la nuit."],
  ],
  "07-22": [
    [1898, "a", "l'artiste Alexander Calder naît. Il inventera les mobiles."],
    [1882, "a", "le peintre Edward Hopper naît."],
  ],
  "07-23": [
    [1995, "e", "deux astronomes découvrent la comète Hale-Bopp."],
    [1928, "e", "l'astronome Vera Rubin naît."],
  ],
  "07-24": [
    [1802, "l", "Alexandre Dumas naît. Il écrira « Les Trois Mousquetaires »."],
    [1897, "x", "l'aviatrice Amelia Earhart naît."],
  ],
  "07-25": [
    [1909, "x", "Louis Blériot traverse la Manche en avion, de Calais à Douvres."],
    [1920, "s", "Rosalind Franklin naît. Elle photographiera l'ADN."],
  ],
  "07-26": [[1971, "e", "Apollo 15 décolle : ses astronautes rouleront sur la Lune avec une voiture."]],
  "07-27": [[2018, "e", "la plus longue éclipse totale de Lune du siècle est visible depuis la Terre."]],
  "07-28": [[1866, "l", "Beatrix Potter naît. Elle écrira « Pierre Lapin »."]],
  "07-29": [[1958, "e", "la NASA, l'agence spatiale américaine, est créée."]],
  "07-30": [[1898, "a", "le sculpteur Henry Moore naît en Angleterre."]],
  "07-31": [[1965, "l", "J. K. Rowling naît. Elle écrira les livres de Harry Potter."]],
  /* ----- août ----- */
  "08-01": [[1744, "n", "Jean-Baptiste de Lamarck naît. Il étudiera les animaux et les plantes."]],
  "08-02": [[1834, "a", "le sculpteur Auguste Bartholdi naît à Colmar. Il créera la statue de la Liberté."]],
  "08-03": [[1492, "x", "Christophe Colomb part d'Espagne avec trois bateaux pour traverser l'océan Atlantique."]],
  "08-04": [[1901, "m", "le trompettiste de jazz Louis Armstrong naît."]],
  "08-05": [[1930, "e", "Neil Armstrong naît. Il sera le premier humain à marcher sur la Lune."]],
  "08-06": [
    [1881, "s", "Alexander Fleming naît. Il découvrira la pénicilline."],
    [2012, "e", "le robot Curiosity se pose sur la planète Mars."],
  ],
  "08-07": [[1947, "x", "après 101 jours en mer, le radeau Kon-Tiki arrive en Polynésie."]],
  "08-08": [[1786, "x", "Jacques Balmat et Michel Paccard sont les premiers au sommet du mont Blanc."]],
  "08-09": [[1914, "l", "Tove Jansson naît en Finlande. Elle inventera les Moumines."]],
  "08-10": [[1793, "a", "le musée du Louvre ouvre ses portes au public, à Paris."]],
  "08-11": [
    [1999, "e", "une éclipse totale de Soleil traverse le nord de la France."],
    [1897, "l", "Enid Blyton naît. Elle écrira « Le Club des Cinq »."],
  ],
  "08-12": [[2018, "e", "la sonde Parker est lancée : elle ira plus près du Soleil que tout autre engin."]],
  "08-13": [
    [1929, "l", "Claude Lebrun naît. Elle écrira les histoires de Petit Ours Brun."],
    [1888, "i", "John Logie Baird naît. Il sera l'un des inventeurs de la télévision."],
  ],
  "08-14": [[1926, "l", "René Goscinny naît. Il écrira Astérix et « Le Petit Nicolas »."]],
  "08-15": [[1914, "i", "le canal de Panama est ouvert : les bateaux passent de l'Atlantique au Pacifique."]],
  "08-16": [[2009, "p", "Usain Bolt court le 100 mètres en 9 secondes et 58 centièmes, un record du monde."]],
  "08-17": [[1807, "i", "le bateau à vapeur de Robert Fulton fait son premier voyage sur le fleuve Hudson."]],
  "08-18": [[1934, "p", "Rafer Johnson naît. Il sera champion olympique de décathlon, dix épreuves d'athlétisme."]],
  "08-19": [
    [1839, "i", "l'invention du daguerréotype, l'un des premiers procédés de photographie, est présentée à Paris."],
    [1871, "i", "Orville Wright naît."],
  ],
  "08-20": [[1977, "e", "la sonde Voyager 2 est lancée."]],
  "08-21": [[1986, "p", "le sprinteur Usain Bolt naît en Jamaïque."]],
  "08-22": [[1862, "m", "le compositeur Claude Debussy naît."]],
  "08-23": [
    [1769, "n", "Georges Cuvier naît. Il étudiera les fossiles et les animaux disparus."],
    [2023, "e", "la sonde indienne Chandrayaan-3 se pose près du pôle Sud de la Lune."],
  ],
  "08-24": [[2006, "e", "les astronomes décident que Pluton est une planète naine."]],
  "08-25": [
    [1875, "p", "Matthew Webb est le premier à traverser la Manche à la nage."],
    [1989, "e", "la sonde Voyager 2 passe près de Neptune."],
  ],
  "08-26": [[1743, "s", "Antoine Lavoisier naît à Paris. Il sera l'un des pères de la chimie."]],
  "08-27": [
    [
      1896,
      "m",
      "Léon Theremin naît. Il inventera un instrument de musique dont on joue sans le toucher, le thérémine.",
    ],
  ],
  "08-28": [[1749, "l", "l'écrivain allemand Johann Wolfgang von Goethe naît."]],
  "08-29": [
    [
      1831,
      "s",
      "Michael Faraday enroule deux fils autour d'un anneau de fer. Quand il branche l'un à une pile, un courant apparaît un instant dans l'autre.",
    ],
  ],
  "08-30": [[1797, "l", "Mary Shelley naît. Elle écrira « Frankenstein »."]],
  "08-31": [[1870, "h", "Maria Montessori naît en Italie. Elle inventera une nouvelle façon d'apprendre à l'école."]],
  /* ----- septembre ----- */
  "09-01": [
    [
      1859,
      "e",
      "l'astronome Richard Carrington voit un éclair très brillant sur le Soleil : c'est la première éruption solaire jamais observée.",
    ],
    [1902, "a", "le film « Le Voyage dans la Lune », de Georges Méliès, sort au cinéma."],
  ],
  "09-02": [
    [1752, "h", "en Grande-Bretagne, le lendemain du 2 septembre est le 14 septembre : on change de calendrier."],
  ],
  "09-03": [[1976, "e", "la sonde Viking 2 se pose sur Mars."]],
  "09-04": [[1882, "i", "Thomas Edison allume la première centrale électrique d'une ville, à New York."]],
  "09-05": [
    [1977, "e", "la sonde Voyager 1 est lancée : c'est aujourd'hui l'engin le plus lointain envoyé par les humains."],
  ],
  "09-06": [
    [1522, "x", "le bateau Victoria revient en Espagne : c'est le premier tour du monde, commencé avec Magellan."],
  ],
  "09-07": [[1707, "n", "Buffon naît en Bourgogne. Il décrira les animaux dans un très grand livre."]],
  "09-08": [[1841, "m", "le compositeur Antonín Dvořák naît."]],
  "09-09": [[1828, "l", "l'écrivain russe Léon Tolstoï naît."]],
  "09-10": [
    [2008, "s", "le plus grand accélérateur de particules du monde démarre, près de Genève."],
    [1960, "p", "Abebe Bikila gagne le marathon des Jeux olympiques de Rome en courant pieds nus."],
  ],
  "09-11": [[2019, "e", "on annonce la découverte de la comète Borissov, venue d'un autre système d'étoiles."]],
  "09-12": [[1940, "a", "quatre adolescents découvrent la grotte de Lascaux et ses peintures préhistoriques."]],
  "09-13": [[1916, "l", "Roald Dahl naît. Il écrira « Charlie et la Chocolaterie »."]],
  "09-14": [
    [1769, "x", "Alexander von Humboldt naît. Il explorera l'Amérique du Sud."],
    [2015, "s", "des savants détectent pour la première fois des ondes gravitationnelles."],
  ],
  "09-15": [
    [1890, "l", "Agatha Christie naît. Elle écrira des romans policiers."],
    [2017, "e", "la sonde Cassini termine son voyage en plongeant dans Saturne."],
  ],
  "09-16": [[1987, "n", "des pays signent le protocole de Montréal pour protéger la couche d'ozone."]],
  "09-17": [[1857, "e", "Constantin Tsiolkovski naît. Il imaginera les fusées pour aller dans l'espace."]],
  "09-18": [
    [1819, "s", "Léon Foucault naît. Avec un pendule, il montrera que la Terre tourne."],
    [1960, "p", "les premiers Jeux paralympiques commencent à Rome."],
  ],
  "09-19": [[1783, "i", "à Versailles, un ballon des frères Montgolfier emporte un mouton, un canard et un coq."]],
  "09-20": [[1519, "x", "Magellan part d'Espagne avec cinq bateaux pour faire le tour du monde."]],
  "09-21": [
    [1866, "l", "H. G. Wells naît. Il écrira « La Machine à explorer le temps »."],
    [1874, "m", "Gustav Holst naît. Il composera « Les Planètes »."],
  ],
  "09-22": [[1791, "s", "Michael Faraday naît. Il étudiera l'électricité et les aimants."]],
  "09-23": [[1846, "e", "l'astronome Johann Galle observe la planète Neptune, à l'endroit calculé par Le Verrier."]],
  "09-24": [[1852, "i", "Henri Giffard fait voler le premier dirigeable avec un moteur, près de Paris."]],
  "09-25": [[1683, "m", "le compositeur Jean-Philippe Rameau naît à Dijon."]],
  "09-26": [[1898, "m", "George Gershwin naît. Il composera « Rhapsody in Blue »."]],
  "09-27": [[1825, "i", "le premier chemin de fer à vapeur pour les voyageurs ouvre en Angleterre."]],
  "09-28": [[1928, "s", "Alexander Fleming découvre la pénicilline, le premier antibiotique."]],
  "09-29": [[1901, "s", "le physicien Enrico Fermi naît en Italie."]],
  "09-30": [[1791, "m", "le premier spectacle de « La Flûte enchantée », de Mozart, a lieu à Vienne."]],
  /* ----- octobre ----- */
  "10-01": [
    [1908, "i", "la Ford T sort : ce sera la première voiture fabriquée en très grand nombre."],
    [1865, "m", "Paul Dukas naît. Il composera « L'Apprenti sorcier »."],
  ],
  "10-02": [[1852, "s", "William Ramsay naît. Ce chimiste découvrira des gaz comme le néon."]],
  "10-03": [[1867, "a", "le peintre Pierre Bonnard naît."]],
  "10-04": [
    [1957, "e", "Spoutnik 1, le premier satellite artificiel, est lancé."],
    [1895, "a", "l'acteur de cinéma muet Buster Keaton naît."],
  ],
  "10-05": [
    [1713, "l", "Denis Diderot naît. Il dirigera une grande encyclopédie."],
    [1864, "i", "Louis Lumière naît à Besançon. Il inventera le cinéma avec son frère."],
  ],
  "10-06": [
    [1887, "a", "l'architecte Le Corbusier naît en Suisse."],
    [
      1995,
      "e",
      "deux astronomes suisses annoncent la découverte de la première planète qui tourne autour d'une étoile semblable au Soleil.",
    ],
  ],
  "10-07": [
    [1885, "s", "Niels Bohr naît. Il expliquera comment sont faits les atomes."],
    [1959, "e", "la sonde Luna 3 photographie pour la première fois la face cachée de la Lune."],
  ],
  "10-08": [[1943, "l", "R. L. Stine naît. Il écrira les livres « Chair de poule »."]],
  "10-09": [[1835, "m", "Camille Saint-Saëns naît. Il composera « Le Carnaval des animaux »."]],
  "10-10": [
    [1846, "e", "William Lassell découvre Triton, la plus grande lune de Neptune."],
    [1861, "x", "l'explorateur des pôles Fridtjof Nansen naît en Norvège."],
  ],
  "10-11": [[1968, "e", "Apollo 7 décolle : c'est le premier vol d'un vaisseau Apollo avec un équipage."]],
  "10-12": [
    [1492, "x", "Christophe Colomb arrive sur une île des Bahamas, après avoir traversé l'Atlantique."],
    [2019, "p", "Eliud Kipchoge court un marathon en moins de deux heures."],
  ],
  "10-13": [[2023, "e", "la sonde Psyché part explorer un astéroïde fait de métal."]],
  "10-14": [[1947, "x", "Chuck Yeager est le premier pilote à voler plus vite que le son."]],
  "10-15": [[1997, "e", "la sonde Cassini part vers Saturne."]],
  "10-16": [[1854, "l", "Oscar Wilde naît. Il écrira « Le Géant égoïste »."]],
  "10-17": [[1956, "e", "Mae Jemison naît. Elle sera la première astronaute afro-américaine dans l'espace."]],
  "10-18": [
    [1967, "e", "la sonde Venera 4 entre dans l'atmosphère de Vénus."],
    [1968, "p", "Bob Beamon saute 8,90 mètres en longueur, un record qui tiendra 23 ans."],
  ],
  "10-19": [[1862, "i", "Auguste Lumière naît à Besançon. Il inventera le cinéma avec son frère."]],
  "10-20": [[1854, "l", "le poète Arthur Rimbaud naît à Charleville."]],
  "10-21": [[1833, "s", "Alfred Nobel naît. Il créera les prix Nobel."]],
  "10-22": [
    [1797, "x", "André-Jacques Garnerin fait le premier saut en parachute, au-dessus de Paris."],
    [1811, "m", "le compositeur Franz Liszt naît."],
  ],
  "10-23": [
    [1940, "p", "le footballeur Pelé naît au Brésil."],
    [1920, "l", "Gianni Rodari naît. Il écrira des histoires pleines d'imagination."],
  ],
  "10-24": [[1945, "h", "l'Organisation des Nations unies, l'ONU, est créée."]],
  "10-25": [
    [1881, "a", "Pablo Picasso naît en Espagne."],
    [1838, "m", "le compositeur Georges Bizet naît à Paris."],
  ],
  "10-26": [[1863, "p", "la Fédération anglaise de football est créée à Londres : elle écrit les règles du football."]],
  "10-27": [[1782, "m", "le violoniste Niccolò Paganini naît."]],
  "10-28": [[1886, "a", "la statue de la Liberté est inaugurée à New York."]],
  "10-29": [[1998, "e", "John Glenn repart dans l'espace à 77 ans."]],
  "10-30": [[1839, "a", "le peintre Alfred Sisley naît à Paris."]],
  "10-31": [[2011, "h", "l'ONU annonce que les humains sont 7 milliards sur la Terre."]],
  /* ----- novembre ----- */
  "11-01": [[1880, "s", "Alfred Wegener naît. Il comprendra que les continents se déplacent lentement."]],
  "11-02": [
    [1936, "i", "la BBC commence à diffuser des émissions de télévision régulières, à Londres."],
    [2000, "e", "les premiers habitants de la Station spatiale internationale arrivent à bord."],
  ],
  "11-03": [[1973, "e", "la sonde Mariner 10 est lancée vers Vénus et Mercure."]],
  "11-04": [[1922, "a", "Howard Carter découvre l'entrée du tombeau de Toutânkhamon, en Égypte."]],
  "11-05": [[2013, "e", "l'Inde lance sa première sonde vers Mars."]],
  "11-06": [[1861, "p", "James Naismith naît. Il inventera le basket-ball."]],
  "11-07": [[1867, "s", "Marie Curie naît en Pologne. Elle recevra deux prix Nobel."]],
  "11-08": [[1895, "s", "Wilhelm Röntgen découvre les rayons X."]],
  "11-09": [[1934, "e", "Carl Sagan naît. Il fera aimer l'astronomie au monde entier."]],
  "11-10": [[1668, "m", "le compositeur François Couperin naît à Paris."]],
  "11-11": [[1868, "a", "le peintre Édouard Vuillard naît."]],
  "11-12": [
    [1840, "a", "le sculpteur Auguste Rodin naît à Paris."],
    [2014, "e", "le petit robot Philae se pose sur une comète."],
  ],
  "11-13": [
    [
      1907,
      "x",
      "Paul Cornu s'élève au-dessus du sol avec son hélicoptère : c'est le premier vol d'un hélicoptère avec un pilote.",
    ],
    [1850, "l", "Robert Louis Stevenson naît. Il écrira « L'Île au trésor »."],
  ],
  "11-14": [
    [1840, "a", "le peintre Claude Monet naît à Paris."],
    [1907, "l", "Astrid Lindgren naît en Suède. Elle écrira « Fifi Brindacier »."],
  ],
  "11-15": [[1738, "e", "William Herschel naît. Il découvrira la planète Uranus."]],
  "11-16": [
    [1945, "h", "l'UNESCO est créée : elle s'occupe de l'éducation, des sciences et de la culture dans le monde."],
  ],
  "11-17": [
    [1970, "e", "le robot Lunokhod 1 se pose sur la Lune : c'est le premier robot à rouler sur un autre astre."],
    [1970, "i", "Douglas Engelbart obtient le brevet de la première souris d'ordinateur."],
  ],
  "11-18": [[1787, "i", "Louis Daguerre naît. Il inventera le daguerréotype, une des premières photographies."]],
  "11-19": [[1969, "e", "les astronautes d'Apollo 12 se posent sur la Lune."]],
  "11-20": [
    [1989, "h", "l'ONU adopte la Convention internationale des droits de l'enfant."],
    [1858, "l", "Selma Lagerlöf naît en Suède. Elle écrira « Le Merveilleux Voyage de Nils Holgersson »."],
  ],
  "11-21": [
    [1783, "x", "Pilâtre de Rozier et le marquis d'Arlandes font le premier vol d'humains en ballon, à Paris."],
    [1898, "a", "le peintre René Magritte naît en Belgique."],
  ],
  "11-22": [
    [1977, "i", "le Concorde commence ses vols réguliers entre Paris et New York."],
    [1928, "m", "le premier spectacle du « Boléro », de Maurice Ravel, a lieu à Paris."],
  ],
  "11-23": [[1963, "a", "le premier épisode de la série « Doctor Who » passe à la télévision britannique."]],
  "11-24": [
    [1859, "s", "Charles Darwin publie « L'Origine des espèces »."],
    [1826, "l", "Carlo Collodi naît. Il écrira « Pinocchio »."],
  ],
  "11-25": [[1844, "i", "Carl Benz naît. Il construira la première automobile à moteur à essence."]],
  "11-26": [[2018, "e", "la sonde InSight se pose sur Mars pour écouter les tremblements de la planète."]],
  "11-27": [[1701, "s", "Anders Celsius naît en Suède. Il donnera son nom aux degrés Celsius."]],
  "11-28": [
    [1931, "l", "Tomi Ungerer naît à Strasbourg. Il écrira « Les Trois Brigands »."],
    [1632, "m", "le compositeur Jean-Baptiste Lully naît à Florence."],
  ],
  "11-29": [[1832, "l", "Louisa May Alcott naît. Elle écrira « Les Quatre Filles du docteur March »."]],
  "11-30": [[1835, "l", "Mark Twain naît. Il écrira « Les Aventures de Tom Sawyer »."]],
  /* ----- décembre ----- */
  "12-01": [
    [
      1783,
      "x",
      "Jacques Charles et Nicolas Robert s'envolent dans un ballon gonflé à l'hydrogène, depuis le jardin des Tuileries, à Paris.",
    ],
  ],
  "12-02": [[1859, "a", "le peintre Georges Seurat naît. Il peindra avec de petits points de couleur."]],
  "12-03": [
    [1967, "s", "en Afrique du Sud, le chirurgien Christiaan Barnard réussit la première greffe du cœur."],
    [1992, "i", "le premier SMS, un court message écrit, est envoyé vers un téléphone portable."],
  ],
  "12-04": [[1996, "e", "la sonde Mars Pathfinder est lancée vers Mars."]],
  "12-05": [[1901, "s", "le physicien Werner Heisenberg naît."]],
  "12-06": [
    [1778, "s", "le chimiste Louis Joseph Gay-Lussac naît. Il montera très haut en ballon pour étudier l'air."],
  ],
  "12-07": [[1972, "e", "les astronautes d'Apollo 17 prennent la photo de la Terre entière, la « Bille bleue »."]],
  "12-08": [
    [1864, "a", "la sculptrice Camille Claudel naît."],
    [1861, "a", "Georges Méliès naît. Il inventera les effets spéciaux au cinéma."],
  ],
  "12-09": [[1899, "l", "Jean de Brunhoff naît. Il inventera Babar, le petit éléphant."]],
  "12-10": [
    [1948, "h", "l'ONU adopte la Déclaration universelle des droits de l'homme, à Paris."],
    [1815, "i", "Ada Lovelace naît. Elle écrira le premier programme pour une machine à calculer."],
  ],
  "12-11": [
    [1803, "m", "le compositeur Hector Berlioz naît."],
    [1972, "e", "les astronautes d'Apollo 17 se posent sur la Lune."],
  ],
  "12-12": [[1901, "i", "Guglielmo Marconi reçoit le premier message radio qui a traversé l'océan Atlantique."]],
  "12-13": [[1816, "i", "Werner von Siemens naît. Il construira des machines électriques."]],
  "12-14": [[1911, "x", "Roald Amundsen et son équipe sont les premiers à atteindre le pôle Sud."]],
  "12-15": [
    [1832, "i", "Gustave Eiffel naît à Dijon. Il construira la tour Eiffel."],
    [1970, "e", "la sonde Venera 7 se pose sur Vénus : c'est le premier engin posé sur une autre planète."],
  ],
  "12-16": [
    [1775, "l", "la romancière Jane Austen naît en Angleterre."],
    [1866, "a", "le peintre Vassily Kandinsky naît à Moscou."],
  ],
  "12-17": [[1903, "x", "les frères Wright font voler le premier avion à moteur."]],
  "12-18": [[1879, "a", "le peintre Paul Klee naît en Suisse."]],
  "12-19": [[1961, "e", "le Centre national d'études spatiales, le CNES, est créé en France."]],
  "12-20": [[1812, "l", "les frères Grimm publient leur premier livre de contes."]],
  "12-21": [
    [1891, "p", "le premier match de basket-ball est joué aux États-Unis."],
    [1968, "e", "Apollo 8 décolle : ses astronautes seront les premiers à tourner autour de la Lune."],
  ],
  "12-22": [[1858, "m", "le compositeur Giacomo Puccini naît en Italie."]],
  "12-23": [
    [1790, "s", "Jean-François Champollion naît. Il réussira à lire les hiéroglyphes égyptiens."],
    [1947, "i", "des savants présentent le premier transistor, une petite pièce des ordinateurs."],
  ],
  "12-24": [
    [1968, "e", "depuis Apollo 8, un astronaute photographie la Terre qui se lève au-dessus de la Lune."],
    [1979, "e", "la fusée européenne Ariane décolle pour la première fois, en Guyane."],
  ],
  "12-25": [[2021, "e", "le télescope spatial James Webb est lancé depuis la Guyane."]],
  "12-26": [[1791, "i", "Charles Babbage naît. Il imaginera l'une des premières machines à calculer programmables."]],
  "12-27": [
    [1822, "s", "Louis Pasteur naît à Dole."],
    [1571, "e", "Johannes Kepler naît. Il expliquera comment les planètes tournent autour du Soleil."],
  ],
  "12-28": [[1895, "a", "les frères Lumière font la première séance de cinéma payante, à Paris."]],
  "12-29": [[1800, "i", "Charles Goodyear naît. Il inventera le caoutchouc qui sert à faire les pneus."]],
  "12-30": [[1865, "l", "Rudyard Kipling naît en Inde. Il écrira « Le Livre de la jungle »."]],
  "12-31": [
    [1869, "a", "le peintre Henri Matisse naît."],
    [1879, "i", "Thomas Edison montre au public ses lampes électriques."],
  ],
};
/** journées internationales officielles (ONU, UNESCO) @type {Object<string, string>} */
const CULTURE_JOURNEES = {
  "01-04": "Journée mondiale du braille",
  "01-24": "Journée internationale de l'éducation",
  "02-02": "Journée mondiale des zones humides",
  "02-11": "Journée internationale des femmes et des filles de science",
  "02-13": "Journée mondiale de la radio",
  "02-21": "Journée internationale de la langue maternelle",
  "03-03": "Journée mondiale de la vie sauvage",
  "03-08": "Journée internationale des droits des femmes",
  "03-14": "Journée internationale des mathématiques",
  "03-20": "Journée internationale de la langue française et Journée internationale du bonheur",
  "03-21": "Journée mondiale de la poésie et Journée internationale des forêts",
  "03-22": "Journée mondiale de l'eau",
  "03-23": "Journée météorologique mondiale",
  "03-30": "Journée internationale zéro déchet",
  "04-07": "Journée mondiale de la santé",
  "04-12": "Journée internationale du vol spatial habité",
  "04-15": "Journée mondiale de l'art",
  "04-22": "Journée internationale de la Terre nourricière",
  "04-23": "Journée mondiale du livre et du droit d'auteur",
  "04-30": "Journée internationale du jazz",
  "05-16": "Journée internationale de la lumière",
  "05-20": "Journée mondiale des abeilles",
  "05-22": "Journée internationale de la diversité biologique",
  "06-01": "Journée mondiale des parents",
  "06-03": "Journée mondiale de la bicyclette",
  "06-05": "Journée mondiale de l'environnement",
  "06-06": "Journée de la langue russe à l'ONU",
  "06-08": "Journée mondiale des océans",
  "06-30": "Journée internationale des astéroïdes",
  "07-11": "Journée mondiale de la population",
  "07-30": "Journée internationale de l'amitié",
  "08-12": "Journée internationale de la jeunesse",
  "09-08": "Journée internationale de l'alphabétisation",
  "09-16": "Journée internationale de la protection de la couche d'ozone",
  "09-21": "Journée internationale de la paix",
  "09-27": "Journée mondiale du tourisme",
  "09-30": "Journée internationale de la traduction",
  "10-01": "Journée internationale des personnes âgées",
  "10-02": "Journée internationale de la non-violence",
  "10-05": "Journée mondiale des enseignants",
  "10-09": "Journée mondiale de la poste",
  "10-11": "Journée internationale des filles",
  "10-16": "Journée mondiale de l'alimentation",
  "10-24": "Journée des Nations unies",
  "10-31": "Journée mondiale des villes",
  "11-10": "Journée mondiale de la science au service de la paix et du développement",
  "11-16": "Journée internationale de la tolérance",
  "11-20": "Journée mondiale de l'enfance",
  "12-03": "Journée internationale des personnes handicapées",
  "12-05": "Journée mondiale des sols",
  "12-10": "Journée des droits de l'homme",
  "12-11": "Journée internationale de la montagne",
  "12-18": "Journée mondiale de la langue arabe",
};

export { CULTURE_DOMAINES, CULTURE_FAITS, CULTURE_JOURNEES };
