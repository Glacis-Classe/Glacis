/* Syllabes, données : listes d'exceptions du français de l'école, mots irréguliers et graphies de voyelles.
   Couche : données (lecture/). N'emploie aucun module ; employé par syllabes.js.
   Données : rien de modifiable : des listes de mots (mots fréquents à l'école dont une lettre finale se prononce ou se tait),
     le dictionnaire des mots irréguliers (notation de l'enseignant : tirets = syllabes écrites, parenthèses = lettres muettes),
     les voyelles nasales et les graphies de voyelles.
   Accroches : aucune.
   Pourquoi ainsi : sorties de syllabes.js pour que le calcul reste court ; les noms commencent par SYL_ parce que
     tous les modules partagent une seule portée une fois la page construite. */
/** Les lettres qui sont des voyelles (accentuées et « œ », « æ » comprises). */
const SYL_VOYL = "aàâäeéèêëiîïoôöuùûüyœæ";
/** Une liste de mots écrite d'une traite, séparés par des espaces. @param {string} texte */
const listeDeMots = texte => new Set(texte.split(" "));
/* ----- listes d'exceptions (mots fréquents à l'école) ----- */
/** Pronoms qui annoncent un verbe en « -ent » (ils, elles, qu'ils, qu'elles). */
const SYL_PRON_ILS = listeDeMots("ils elles qu'ils qu'elles");
/** Mots dont « es », « est » ou « et » écrit le son é ou è : aucune lettre n'y est muette. */
const SYL_MOTS_EN_ES = listeDeMots("les des mes tes ses ces es est et");
/** Petits mots qui s'intercalent entre le pronom et le verbe (« ils le mangent », « elles ne voient »). */
const SYL_CLITIQUES = listeDeMots("ne n' le la les l' me m' te t' se s' nous vous lui leur leurs en y");
/** Mots qui, placés avant un mot en « -ent », montrent que ce n'est pas un verbe (le, un, mon, très…). */
const SYL_PRE_NOM = listeDeMots(
  "le un du au ce cet mon ton son notre votre leur quel tout très si plus trop assez est était sera bien moins aussi"
);
/** Mots en « -ent » qui ne sont pas des verbes (absent, argent, content, comment…). */
const SYL_ENT_NOM = listeDeMots(
  "absent accent accident adolescent agent aimant argent arpent cent client comment compliment content continent" +
    " courant dent différent dirigeant élément évident excellent fréquent gent impatient incident indulgent" +
    " innocent instrument intelligent lent moment monument occident orient parent patient pendant présent président" +
    " prudent récent régiment rent sentiment serpent souvent talent torrent trident urgent vent violent vêtement" +
    " insolent équivalent négligent convergent divergent émergent résident somnolent expédient affluent influent confluent" +
    " ciment piment jument froment clément aliment argument"
);
/** Verbes conjugués en « -ment » (aiment, ferment, dorment…). */
const SYL_VERBES_MENT = listeDeMots(
  "aiment sèment fument riment liment ferment dorment endorment calment chôment priment suppriment impriment" +
    " expriment allument consument présument assument abîment animent déciment estiment arment alarment charment" +
    " forment informent transforment fument hument"
);
/** Mots où le « s » final se prononce (bus, fils, maïs, os…). */
const SYL_S_PRON = listeDeMots(
  "bus autobus os ours hélas fils tennis maïs vis jadis mars bis cactus virus rhinocéros albatros iris oasis" +
    " lotus atlas campus terminus blocus couscous cassis gratis ibis myosotis pancréas papyrus métis lapsus sinus" +
    " humus aloès agnès vasistas plexus anus bonus focus hiatus rébus prospectus thermos"
);
/** Mots où le « x » final se prononce (six, dix, index…). */
const SYL_X_PRON = listeDeMots("six dix index lynx box fax silex thorax larynx phénix félix max relax pirex");
/** Mots où le « t » final se prononce (huit, net, test, direct…). */
const SYL_T_PRON = listeDeMots(
  "huit cet net chut zut brut mat fat dot rut scout kit déficit transit granit set jet but ouest test zest est-ce" +
    " direct correct exact intact contact tact strict compact infect abject verdict district sept yacht tacet"
);
/** Mots où le « d » final se prononce (sud, raid, stand…). */
const SYL_D_PRON = listeDeMots("sud bled david raid stand alfred lad");
/** Mots où le « p » final se prononce (cap, stop, top…). */
const SYL_P_PRON = listeDeMots("cap stop top hop slip ketchup cep jeep clip flip scalp gap handicap hip-hop wrap");
/** Mots où le « c » final se tait (tabac, porc, croc…). */
const SYL_C_MUET = listeDeMots("tabac estomac porc caoutchouc croc accroc escroc marc");
/** Mots où le « l » final se tait (gentil, outil, fusil…). */
const SYL_L_MUET = listeDeMots(
  "gentil outil fusil sourcil persil nombril saoul cul gentils outils fusils sourcils persils"
);
/** Mots où le « f » final se tait (clef, nerf, cerf). */
const SYL_F_MUET = listeDeMots("nerf cerf nerfs cerfs");
/* mots irréguliers : notation de l'enseignant (tirets = syllabes écrites, parenthèses = muettes) */
/** Dictionnaire des mots irréguliers, en notation de l'enseignant : tirets = syllabes écrites, parenthèses = lettres muettes (« mon-sieu(r) »). */
const SYL_DICO = {
  oui: "oui",
  monsieur: "mon-sieu(r)",
  messieurs: "mes-sieu(rs)",
  femme: "fem-me",
  femmes: "fem-me(s)",
  temps: "tem(ps)",
  printemps: "prin-tem(ps)",
  longtemps: "lon(g)-tem(ps)",
  doigt: "doi(gt)",
  doigts: "doi(gts)",
  vingt: "vin(gt)",
  vingts: "vin(gts)",
  sept: "se(p)t",
  septième: "se(p)-tiè-me",
  compter: "com(p)-ter",
  compte: "com(p)-te",
  comptes: "com(p)-te(s)",
  comptent: "com(p)-te(nt)",
  compté: "com(p)-té",
  corps: "cor(ps)",
  pouls: "pou(ls)",
  aspect: "as-pec(t)",
  respect: "res-pec(t)",
  suspect: "sus-pec(t)",
  instinct: "ins-tin(ct)",
  œuf: "œuf",
  oeuf: "oeuf",
  œufs: "œu(fs)",
  oeufs: "oeu(fs)",
  bœuf: "bœuf",
  bœufs: "bœu(fs)",
  gars: "ga(rs)",
  baptême: "ba(p)-tê-me",
  automne: "au-to(m)-ne",
  condamner: "con-da(m)-ner",
  zoo: "zo-o",
  alcool: "al-cool",
  fils: "fils",
  plomb: "plom(b)",
  poing: "poin(g)",
  sang: "san(g)",
  rang: "ran(g)",
  long: "lon(g)",
  étang: "é-tan(g)",
  "orang-outan": "o-ran(g)-ou-tan",
  hareng: "(h)a-ren(g)",
  août: "(a)oû(t)",
  faon: "fa(o)n",
  paon: "pa(o)n",
  taon: "ta(o)n",
  client: "cli-en(t)",
  clients: "cli-en(ts)",
  ennemi: "en-ne-mi",
  ennemis: "en-ne-mi(s)",
  poêle: "poê-le",
  moelle: "moel-le",
  "aujourd'hui": "au-jour-d'(h)ui",
  second: "se-con(d)",
  seconde: "se-con-de",
  chorale: "cho-ra-le",
  écho: "é-cho",
  orchestre: "or-ches-tre",
  eu: "eu",
  eus: "eu(s)",
  eut: "eu(t)",
  pays: "pa-y(s)",
  paysage: "pa-y-sa-ge",
  aout: "(a)out",
  abbaye: "ab-ba-ye",
  barbecue: "bar-be-cu(e)",
  barbecues: "bar-be-cu(es)",
  bienheureux: "bien-(h)eu-reu(x)",
  bienheureuse: "bien-(h)eu-reu-se",
  solennel: "so-len-nel",
  agenda: "a-gen-da",
  examen: "e-xa-men",
  album: "al-bum",
  maximum: "ma-xi-mum",
  parfum: "par-fum",
  vingtaine: "vin(g)-tai-ne",
  "quatre-vingts": "qua-tre-vin(gts)",
  sculpter: "scul(p)-ter",
  orgueil: "or-gueil",
  jockey: "jo-ckey",
  poney: "po-ney",
  hockey: "(h)o-ckey",
  volley: "vol-ley",
};
/** Consonnes qui forment un groupe avec « l » ou « r » (bl, cr, pr, tr, gl…) : la coupure se fait avant elles. */
const SYL_ONSET1 = listeDeMots("b c d f g k p t v ph ch th");
/** Graphies des voyelles nasales (ain, ein, oin, an, en, in, on, un…), de la plus longue à la plus courte. */
const SYL_NASALES = [
  "ouin", // pin-gouin, ba-bouin
  "ain",
  "aim",
  "ein",
  "eim",
  "oin",
  "ien",
  "an",
  "am",
  "en",
  "em",
  "in",
  "im",
  "on",
  "om",
  "un",
  "um",
  "yn",
  "ym",
];
/** Graphies de voyelles de plusieurs lettres (eau, ou, oi, eu, ai…), de la plus longue à la plus courte. */
const SYL_VGRAPH = [
  "oeu",
  "œu",
  "eau",
  "oo",
  "aî",
  "ai",
  "ei",
  "au",
  "oû",
  "où",
  "ou",
  "oî",
  "oi",
  "eû",
  "eu",
  "œ",
  "ey",
  "ay",
];

export {
  SYL_VOYL,
  SYL_PRON_ILS,
  SYL_MOTS_EN_ES,
  SYL_CLITIQUES,
  SYL_PRE_NOM,
  SYL_ENT_NOM,
  SYL_VERBES_MENT,
  SYL_S_PRON,
  SYL_X_PRON,
  SYL_T_PRON,
  SYL_D_PRON,
  SYL_P_PRON,
  SYL_C_MUET,
  SYL_L_MUET,
  SYL_F_MUET,
  SYL_DICO,
  SYL_ONSET1,
  SYL_NASALES,
  SYL_VGRAPH,
};
