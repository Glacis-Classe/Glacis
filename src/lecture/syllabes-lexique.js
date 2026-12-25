/* Syllabes, les mots à part : ceux dont le découpage ou les lettres muettes échappent aux règles, et ceux qui se lisent de
   deux façons.
   Couche : fonctions (lecture/), données.
   Données : tirées de la base Lexique 3.83 (Boris New et Christophe Pallier, lexique.org), sous licence CC BY-SA 4.0 ;
     voir vendor/lexique/LICENCE.txt. Un tiret coupe, des parenthèses entourent les lettres muettes.
   Accroches : aucune ; employé par syllabes.js, et par la liste des mots à relire (tableaux/lecture-document-mots.js).
   Pourquoi ainsi : chaque mot de la base donne ses sons ; mis en face de ses lettres, ils disent quelles lettres sont
     muettes. Seuls les mots que les règles de syllabes.js ne trouvent pas sont écrits ici. */

/** Un mot en minuscules → sa notation (« com(p)-ter »). @type {Map<string, string>} */
const SYL_LEXIQUE = new Map(
  `
  donc as-s(e)oir (a)oût miss com(p)-toir ser-gen(t) con-da(m)-né pa-y-san(s) com(p)-tai(t) pa-y-san poin(gs)
  gai(e)-té foot au(x)-quel(s) com(p)-tez au(x)-quel-le(s) moeurs cli-en-tè-le in-dif-fé-ren(t) con-da(m)-né(s)
  ap-part con-sé-quen(t) res-sen(t) s(a)ou(l) in-cons-cien(t) cons-cien(t) pré-cé-den(t) pro-ces-sus pa-y-sa-ge(s)
  out cli-en-te boss com(p)-ta-ble trans-pa-ren(t) to(a)st bour(g) fau-bour(g) boy sus-pec(ts) pa-y-san-ne
  dés-(h)a-bil-ler com(p)-tai(s) y(e)-a(h) ai-gu(ë) team dés-(h)a-bil-le blu(e)s per-ma-nen(t) com(p)-tan(t)
  con-da(m)-na-tion dea-ler kid bun-ga-lo(w) soû(l) ar-den(t) con-da(m)-né(e) rex con-da(m)-ne stress lea-der pe-sos
  mi-nus us a-plom(b) jean gus short ya(ch)t pé-nis st(e)ak diag-nos-tic nom-bril a-lias scul(p)-tu-re ba(p)-ti-sé
  in-con-vé-nien(t) mé-con-ten(t) ca-ïd com(p)-tai(ent) br(e)ak cor-tex al-c(o)o-li-que com(p)-ta-bi-li-té mi-les
  deal boeu(fs) fau-bour(gs) com(p)-teur s(a)ou-le scul(p)-teur bip mee-ting as-pec(ts) round lord block-(h)aus
  ex-press group chips scul(p)-té dé-men(t) pop co(a)ch ma-tos ou-ï(e) dés-(h)a-bil-lé ab-ba-y(e) ins-tin(cts)
  in-ter-rom(pt) tour-ne-vis im-pru-den(t) ric-tus au-ven(t) boy(s) cli-en-te(s) in-farc-tus vo-yiez com(p)-ta
  cler(c) jeep vor-tex a(s)th-me i-nou-ï(e) scoop jeans pas-tis dés-(h)on-neur ya-ourt dé-tri-tus ap-pa-ren(t) gong
  da(m)-né lys scul(p)-tu-re(s) nou-nours res-pec(ts) vo-yion(s) (h)ip foe-tus trip com-pé-ten(t) moel-leu(x)
  pa-y-san-ne(s) da(m)-na-tion prom(pt) yan-kee(s) clean da(m)-né(s) pa-ra-ven(t) bi-ceps fu-rax mag-num coo-ki(e)s
  tweed clebs com(p)-ton(s) to(a)st(s) speed dû-men(t) jou(g) vin(g)-tiè-me com(p)-té(s) dea-ler(s) (h)ard
  ré-cla-me(nt) ma-saï gra-tos dés-(h)o-no-ré dé-cen(t) land yan-kee bons-(h)om-me(s) af-fir-me(nt) shit a-com(p)-te
  sphinx mess bang klee-nex rom(pt) four-ni(l) ré-ci-pien(t) dés-(h)a-bil-lez ma-zout plea-se yang sham-p(o)oin(g)
  s(a)ou-ler li(gh)t con-sen(t) con-fi-den(t) eu-ca-lyp-tus da(m)-né(e) ai-gu(ës) (h)ep bro(c) a-xis con-cur-ren(t)
  sub-cons-cien(t) cas-si(s) im-mi-nen(t) in-dé-cen(t) ba(p)-ti-ser cos-mos é-mi-nen(t) con-da(m)-nai(t) cler(cs)
  co-(h)é-ren(t) spea-ker co-ït fé(e)-ri(e) so-lex u-té-rus a-nis ty-phus st(e)ak(s) cel-lu-lo-ïd ba(p)-ti-se shoot
  stri-den(t) a(s)th-ma-ti-que ras-s(e)oir bri(e)-fing scul(p)-té(s) dés-(h)a-bil-lé(e) fer-ven(t) rap lea-der(s)
  en-tre-la(cs) é-lo-quen(t) b(u)il-ding am-bi-gu(ë) prom(p)-te-men(t) tap pru-rit al-c(o)o-lo dé-pa-y-se-men(t)
  sa-mou-raï spot ba(p)-ti-sé(e) com(p)-ti-ne schnaps in-dis-tin(ct) scul(p)-té(e) con-tin-gen(t) la-ïus
  scul(p)-teur(s) boo-me-rang chien-den(t) con-da(m)-na-tion(s) mee-ting(s) cock-pit go(a)l mac-cha-bé(e) laps
  al-c(o)o-li-que(s) al-c(o)o-lis-me prom(p)-te s(a)ou(ls) fé(e)-ri-que s(a)ou-lé dis-tin(ct) re-len(t) strip
  dis-tin(cts) con-da(m)-né(es) sprint té-lex sho(w) poê-le(s) speech zoom con-va-les-cen(t) dés-(h)o-no-rer
  san(g)-su(es) cal-mos (h)ot gen-ti(l)s-(h)om-me(s) stup(s) sy-phi-lis mi-ni-bus ré-ti-cen(t) chip com(p)-te-ra
  com(p)-ta-ble(s) cro-yion(s) dou-c(e)â-tre dés-(h)a-bil-la prom(p)-ti-tu-de con-fir-me(nt) bar-maid pe-di-gr(e)e
  skip round(s) taï-ga de-si(g)n glass com(p)-teur(s) short(s) fa-ciès gué-ril-le-ros dés-(h)a-bil-lai(t) ya-ourt(s)
  sen-sass chee-se-bur-ger com(p)-toir(s) doi(g)-té i-nou-ï(es) a-my(g)-da-le(s) re-fer-me(nt) b(u)il-ding(s)
  bour(gs) a-zi-mut(s) brr(r) ins-tit la-tex sur-plom(b) in-can-des-cen(t) jap(s) mag-na(t) tur-bu-len(t)
  con-da(m)-ne(nt) an-gé-lus scul(p)-té(es) con-tre-sens bas-tos en-fer-me(nt) in-co-(h)é-ren(t) spot(s)
  cir-cons-pec(t) (h)au(t)-boi(s) muf-fins scul(p)-te clap im-per-ti-nen(t) dés-(h)o-no-ré(e) stag-nan-te skaï
  dé-com(p)-te reg-gae slo(w) dong in-dom(p)-ta-ble du-plex nom-me(nt) strass bur-nous co-ef-fi-cien(t) mo-tus
  au(l)-ne(s) oc-ci-put prom(pts) phal-lus suc-cu-len(t) ré-gen(t) mé-dius fee-ling tex bac-chan-te dea-le
  com(p)-te-rai(t) e-xi-gu(ë) con-da(m)-nan(t) oe-dè-me dés-(h)é-ri-té(s) (h)it mac-cha-bé(es) an-ti-cor(ps)
  crai-gnos in-gré-dien(t) cor-pu-len(t) pu-bis an-thrax coin(gs) dés-(h)a-bil-lé(s) stag-nai(t) es-cien(t)
  foe-ta-le skin-(he)ad(s) cli-to-ris ba(p)-ti-sa for-ceps dés-(h)a-bil-le(s) in-com-pé-ten(t) né-gus om-ni-bus
  cho-rus par-pain(gs) moel-leu-se un-der-ground class dés-(h)o-no-ran(t) mon(t)-gol-fiè-re san(g)-su(e) ca-ïd(s)
  té-ta-nos com(p)-tiez tu-mu-lus es-sa-yion(s) oe-so-pha-ge ut bac-chan-te(s) ec-chy-mo-se(s) lu-pus vamp beat
  com(p)-té(es) cu-cu(l) ma-dras stag-ne sé-quo-ia in-con-ti-nen(t) per-ti-nen(t) ra(z) phos-pho-res-cen(t) reps
  ser(fs) ba(p)-ti-sé(s) boots da(m)-ner e-xem(pt) pal-ma-rès diag-nos-ti-qué w(h)is-k(e)y spleen kid(s)
  sham-poin(g) ya(ch)t(s) es-com(p)-tai(t) es-sa-yiez dé-fé-ren(t) scor-but (h)a-ï(e) ba-roud con-da(m)-nai(ent)
  stag-nan(t) in-tel-li-gen(t)-sia ba(p)-tê-me(s) au-di-mat cal-va-dos con-ti-gu(ë) (w)ou-a(h) o-pus fris-bee pa-ros
  po-la-ro-ïd ste-ward vo-lu-bi-lis om-ni-pré-sen(t) in-do-len(t) on-guen(t) con-som-me(nt) ex-cé-den(t) re-pen(t)
  flop pi(e)r-cing im-po-ten(t) cou-ti(l) in-dis-tin(cts) jeep(s) bugs pa-y-sa-gis-te cor-pus a-ma-ryl-lis
  re-cro-quev(i)l-ler ré-tro-vi-rus con-da(m)-nez du-dit ou-ï(es) tee ni(e)t(z)-sché-en fjord plaid su-rai-gu(ë)
  up-per-cut di-xit ver-tex dé-ca-den(t) al-bi-nos (h)i-bis-cus dés-(h)o-no-re pé-ni-ten(t) squat au-to(m)-nal tong
  can-na-bis pro-é-mi-nen(t) zip bit dé-ter-gen(t) (h)o(s)-tel-le-ri(e) al-c(o)o-li-sé(es) scul(p)-tai(t)
  thaï-lan-dai(s) oy(e) bran-de-bour(gs) dés-(h)o-no-ré(s) es-com(p)-te drop dés-(h)a-bil-lan(t) green
  in-ter-mit-ten(t) la-ten(t) o-pu-len(t) ba(p)-tis-te coin(g) free-zer im-pu-den(t) shan-tung trol-ley-bus ès
  diag-nos-ti-que con-da(m)-na gnoc-chi (h)er-pès pa-thos bli-nis con-da(m)-na-ble creek tran-sat gnoc-chi(s) lords
  al-c(o)o-li-sé gi-bus re-com(p)-te re-com(p)-ter s(a)ou-le(s) bro(cs) ba(p)-ti-sai(t) com(p)-té(e)
  con-da(m)-non(s) phot san-gui-no-len(t) dis-si-den(t) con-sen-sus cro-cus in-(h)é-ren(t) s(a)ou-lai(t)
  dés-(h)é-ri-té grin-gos lo-gos che-ve(s)-ne clamp vé-nus coc-cyx es-com(p)-tan(t) o-nyx reî-tre(s) stag-ner to-nus
  xé-rès com(p)-tion(s) en-ta-me(nt) ser(f) ba(p)-tis-mau(x) dés-(h)a-bil-la-ge sanc-tus en-flam-me(nt) ri(e)s-ling
  dés-(h)a-bil-lé(es) dés-(h)y-dra-té(e) cop cu-mu-lus es-com(p)-té goy cré(e)-rai(t) al-c(o)o-lo(s) fox a-ïd
  ci-gu(ë) thaï cor-rom(pt) diag-nos-tic(s) e-xit é-ros con-da(m)-ne-ra em-bau-me(nt) ré-su-me(nt) sham-p(o)oin(gs)
  am-bi-gu(ës) as-se-yion(s) fé(e)-ri-que(s) pro-cla-me(nt) soû(ls) youp dés-(h)y-dra-té au-dit chee-se-bur-ger(s)
  an-ti-a-é-rien-ne jus-tau-cor(ps) ma-ous com(p)-ti-ne(s) moel-le(s) pat ven-tri-po-ten(t) (h)ob-bi(e)s
  ir-res-pec(t) tran-quil-los wax crap(s) diag-nos-ti-quer e-xem(p)-té po-ly-es-ter stag-na-tion da(m)-né(es)
  pro-sit stag-nan-te(s) al-c(o)o-lé-mi(e) bac-cha-na-le deal(s) dés-(h)a-bil-le(nt) smi-l(e)y ar-gus
  pa-y-san-ne-ri(e) schlass co-dex tran-sat(s) ab-ba-y(es) da(m)-ne fa-rad s(a)ou-lé(s) tong(s) bip(s) bi-tos
  dé-for-me(nt) swea-ter (h)er-mès i(s)th-me mor-di-cus pneu-mo-tho-rax reis au-to(m)-ne(s) dé-pa-y-sé(e)
  im-pé-ni-ten(t) s(a)ou-lé(e) spee-dé(s) cir-cons-pec(ts) e-xi-gu(ës) fil-me(nt) j(e)an-ne-ton spea-ker(s) vian-dox
  com(p)-ta-bi-li-ser croup di-plo-do-cus dé-pa-y-sé(s) gran-di-lo-quen(t) skin-(he)ad é-va-nes-cen(t) cau-ris cheap
  cu-e-vas do-len(t) lar-de-uss lux om-ni-po-ten(t) pa-ten(t) reî-tre show-biz tae-nia dés-(h)y-dra-ta-tion
  air-ba(gs) com(p)-te-rai oe-cu-mé-ni-que cru-zei-ros an-ti-vi-rus cla-me(nt) dis-count i-gno-mi-n(i)eu-se
  ni(e)t(z)-sché-en-ne suc-cin(ct) as-som-me(nt) e-xem(p)-te boy-cott com(p)-te-ron(t) cré(e)-ra par-sè-me(nt)
  prom(p)-te(s) slee-ping so(c)-cer sy-nop-sis vi-ru-len(t) not ré-cur-ren(t) cross dés-(h)o-no-re(s) mi-rus
  sac-cha-ri-ne bri(e)-fer en-vi(ent) kip nar-thex pro-te-us ta-ma-ris bang(s) cur-sus foe-tal dé-pa-y-sé
  flu-o-res-cen(t) leg-gins mon(t)-mar-troi(s) shet-land a-par-theid looks six-ti(e)s ple-xi-glas strip-tea-se
  gam-bas in-di-gen(t) stout dés-(h)o-no-ran-te fu-ch(s)ia mu-cus ag-nos-ti-que au-to(m)-na-le dé-bri(e)-fing pacs
  zoo-me co-ït(s) ec-chy-mo-se ren-fer-me(nt) di(s)-jonc-te(s) dés-(h)é-ri-té(e) poê-lon sur-s(e)oir
  com(p)-te-rai(s) (h)u-mé-rus prout tam-pax co-py-ri(gh)t en-tre-gen(t) oe-di-pe phoe-nix schuss an-té-cé-den(t)
  cé-gep des-s(a)ou-le e-del-weiss flo-rès fé(e)-ri(es) ky-rie mac-chab mé-com(p)-te(s) prog-na-the re-laps song
  strai(gh)t a(s)th-ma-ti-que(s) a-ven(t) dé-fi-cien(t) i-gno-mi-n(i)eu(x) ma-ra-cas quiz sti-mu-lus dea-lai(t)
  dés-(h)é-ri-ter fjord(s) lea-der-ship mu-chas re-ba(p)-ti-sé al-c(o)o-test com-mand cré(e)-rai es-com(p)-tai(s)
  li(e)-der rhé-sus scul(p)-tan(t) sur-nom-me(nt) mus-tang(s) sax tri-me(nt) bri(e)-fé (h)y-po-tha-la-mus ra-out
  re-ba(p)-ti-sé(e) spea-ke-ri-ne a-com(p)-te(s) a-co-nit co-si-nus ex-cla-me(nt) gra-vos om-nis-cien(t) an-ti-gang
  cop(s) des-s(a)ou-lé mons suc-cin(c)-te-men(t) dés-(h)a-bil-lai(ent) free-lan-ce smart bru-me(nt) di(s)-jonc-te
  fi(e)ld i-gno-mi-n(i)eu-se-men(t) par-fu-me(nt) bop ca-ca-to-ès con-da(m)-ne-ron(t) es-ta-blish-ment gré(e)-men(t)
  wil-liams an-ti-a-é-rien ins-tit(s) coo-los di-li-gen(t) sprint(s) an-ti-a-é-rien-ne(s) roy beat-nik com(p)-ta-ge
  schtroum(p)f(s) sen-sas da(m)-ne-rai(s) ra-dou(b) in-dom(p)-ta-ble(s) sha-kes-pea-rien bun-ga-lo(ws) dji-(h)ad
  dés-(h)o-no-rez nom-bril(s) par-pain(g) as-pa-ra-gus dé-pa-y-se pha-rynx ter-ri(ls) a-na-ba(p)-tis-te(s)
  br(e)ak(s) dés-(h)a-bil-lai(s) dés-(h)o-no-ré(es) e-xem(p)t(s) oes-tro-gè-ne(s) or-chis pel-vis spea-ke-ri-ne(s)
  tri-ceps vainc ba(p)-ti-se(nt) ba(p)-tis-tè-re che-ve(s)-ne(s) crabs dou-c(e)â-tre(s) dé-pa-y-sai(t)
  dés-(h)a-bil-lai dés-(h)a-bil-lè-re(nt) moel-lon pa-y-sa-gé ryth-me(nt) ré-fu-gi-ion(s) sun-li(gh)t(s) tar-tiss
  ad-(h)é-ren(t) a-pex beef(s)-t(e)ak in-con-sé-quen(t) i-nox pi(e)r-cing(s) re-com(p)-té strip-tea-seu-se
  an-ti-a-é-rien(s) boy-cot-ter des-troy fit-ness mon(t)-joi(e) mus-tang pep-per-mint po-la-ro-id bri(e)-fing(s)
  dea-le(nt) dea-le(s) ef-fer-ves-cen(t) gr(a)al pad play-boy scul(p)-ta sé-quo-ia(s) up-per-cut(s) yo-gourt cens
  com(p)-ta-bi-li-sé dé-pa-y-san(t) fi-cus flood jap pay(e)-men(t) re-ba(p)-ti-ser s(a)ou-le(nt) zoo-mer mor-ti-bus
  pa-ta-quès ra-out(s) sa-tis-fe-cit scul(p)-tu-ra-le bon-saï dés-(h)o-no-re(nt) sprat(s) sta-tus thaï(s) vamp(s)
  a-na-ba(p)-tis-te dé-com(p)-ter dé-pri-me(nt) es-com(p)-ter lap ni(e)t(z)-sché-en-ne(s) oe-cu-mé-nis-me
  po-la-ro-ïd(s) ra-si-bus shoot(s) wag-né-rien in-tox lo-cus pour-cen(t) ba(p)-ti-sai(ent) ba(p)-ti-se-ra
  ba(p)-ti-sion(s) ba(p)-tis-te(s) bee-per bon-zaï con-da(m)-nè-re(nt) cu-bi-tus dé-pa-y-sai(ent) dés-(h)er-bai(t)
  dés-(h)o-no-rai(t) (h)am-mer-less jon-kh(e)er lu-mi-nes-cen(t) lu-rex mon(t)-par-no phlox rac-cro(c) s(a)ou-lez
  scul(p)-te(s) slo(ws) trus-tee-ship yog-(h)ourt al-c(o)o-li-sé(e) a-zi-mut che-ro-kee(s) con-for-me(nt) kot
  spee-dé ac-cla-me(nt) a-qua-vit ral-lu-me(nt) re-vo-yion(s) trac-tus col-lap-sus dés-(h)é-ri-té(es) scoop(s)
  an-ti-a-to-mi-que au(l)-ne ba(p)-ti-sé(es) ca-ba(l)-le-ro con-ti-gu(ës) cun-ni-lin-gus dé-pa-y-ser dés-(h)er-ber
  ma-ra-vé-dis é-lé-phan-tia-sis ad-ja-cen(t) au-to(m)-na-le(s) ca-thar-sis con-da(m)-ne(s) e-xem(p)-té(s) fr(e)ak
  (h)i(g)-(h)lan-der(s) moel-leu-se(s) re-for-me(nt) s(a)ou-le-ri(e) bi-a-thlon csar-das kart con-da(m)-nai(s)
  dés-(h)u-ma-ni-sa-tion e-xem(p)-ter e-xem(p)-te(s) green(s) (h)it(s) (h)y-o-ï-de ju-lep mac-chab(s) nim-bus pep
  stag-né ter-ri(l) tru-cu-len(t) a-bra-xas dés-(h)y-dra-ter a-do-nis a-my(g)-da-le cham-pi-gno(n)-n(i)è-re
  che-ro-kee cli-en-tè-le(s) com(p)-te-rai(ent) con-tre-sein(g) cré(e)-rai(s) e-xe-at fa-sh(i)on glop ji-(h)ad
  mé-ri-nos re-com(p)-tai(t) s(a)ou-lai(ent) zoo-me(s) as-ca-ris au(lx) blâ-me(nt) boer(s) con-da(m)-na-ble(s)
  dro-i-co(s) es-com(p)-té(s) fiel-l(e)u-se(s) gai(e)-té(s) gras-sey(e)-men(t) ground (h)ag-gis in-dom(p)-té(e)
  kil-bus kou-ros kur-s(a)al mag-na(ts) mag-num(s) moel-leu-se-men(t) moï mé-com(p)-te o-pa-les-cen(t)
  po-ly-é-thy-lè-ne spee-der stag-nai(ent) su-rai-gu(ës) swea-ter(s) ta-blo-ïd(s) to-pless voï-vo-di(e) a-ny-a
  es-com(p)-té(e) fu-yiez lof(ts) mi-ra-bi-lis op-pri-me(nt) pu-ru-len(t) schtroum(p)f stag-ne(nt)
  strip-tea-seu-se(s) trip(s) zoo-mez am-bi-va-len(t) ar-ché-op-té-ryx cli-max con-cu-pis-cen(t) em-bru-me(nt)
  ger-me(nt) group(s) j(e)an-net-te(s) plaid(s) rad stea-mer trans con-da(m)-ne-rai(s) da(m)-ne-ra dé-com(p)-te(s)
  en-gou-le-ven(t) en-ve-ni-me(nt) prae-si-dium ra-ni-me(nt) s(a)ou-lar(d) é-cu-me(nt) bri(e)-fé(s) lea-sing vap(s)
  a-my(g)-da-li-te bo-rax dés-(h)a-bil-lon(s) en-vo-yion(s) fee-ling(s) is-ché-mi(e) o-li-bri-us pounds punt
  roll-mops team(s) al-c(o)o-li-sé(s) des-s(a)ou-ler con-da(m)-ne-rai(t) fa-(h)ren-(h)eit j(e)an-net-te ra-dius
  suc-cin(c)-te(s) ak-va-vit ba(p)-ti-san(t) ba(p)-tis-ma-le com(p)-tè-re(nt) es-cri-me(nt) (h)a-nap (h)oup ka-pout
  lump ma(e)ls-trom net-to-yiez pau-me(nt) pré-nom-me(nt) qui-tus ren-dor-me(nt) som-me(nt) beat-nik(s) land(s)
  ac-cou-tu-me(nt) ba(p)-tis-mal bit(s) bri(e)-fe-rai ca-rex chan-toung ci-gu(ës) co(a)l-tar com(p)-ta-bi-li-sai(t)
  com(p)-ta-bi-li-san(t) com(p)-tâ(t) con-tu-max cor-ne-cu(l) cro(s)-ne(s) da(m)-na-ble(s) da(m)-na-tion(s)
  doi(g)-tier dé-pa-y-san-te dés-(h)a-bil-le-rai dés-(h)y-dra-te dés-(h)y-dra-té(s) dés-(h)é-ren-ce ef-fi-cien(t)
  e-xem(p)-té(e) fa-sh(i)o-na-ble fu-ch(s)ia(s) gong(s) grip (h)a-ï(es) (h)y-po-cras in-tro-ït kirg-(h)iz knout kvas
  maid meur-sau(lt) mid-ship mon(t)-mar-troi-se oe-di-pien pa-c(s)if phi-mo-sis pro-gram-me(nt) pu-tres-cen(t)
  pé-di-bus qui-bus re-com(p)-ta re-com(p)-tai(s) ré-con-ci-lie-rai(t) san-do(ws) s(a)ou-le-ri(es) scul(p)-tu-ral
  sha-kes-pea-rien-ne sin-ci-put spleen(s) stag-na stup suc-cin(c)-te sur-plom(bs) to-ma-(h)a(w)k trus-tees tweed(s)
  u-rus vainc(s) é-pie-rai(s) mo-to-cross sa-rong sham-poin(gs) zoom(s) a-bri-bus bac-cha-nal ba(p)-ti-se(s) cir-rus
  com(p)-ta-bi-li-se dé-vi(ent) ma-ry-land mon(t)-gol-fiè-re(s) ta-blo-ïd thaï-lan-dai-se(s) ya(c)-(h)ting
  af-fa-me(nt) as-trin-gen(t) be-ne-dic-tus bo-ro(ugh) com(p)-te-ra(s) dés-(h)é-ri-te en-rhu-me(nt) mul-ti-plex peps
  prang pros-pec(t) qua-dri-ceps rea-der scul(p)-tai(s) sprat blas-phè-me(nt) boy-cot-te(nt) bri(e)-fe ci-trus
  cog-ni-ti-ve cru(i)-ser des-s(a)ou-lé(e) diag-nos-ti-que(s) es-com(p)-té(es) feed-back in-dom(p)-té(s) la-pis
  nae-vus onc ox-ford(s) pa(o)n-ne poê-lé(es) re-tri(e)-ver scul(p)-te(nt) spe-cies spee-de(s) squee-ze to(a)s-teur
  spee-dé(e) au-to-fo-cus bac-cha-na-le(s) com-pri-me(nt) com(p)-te-ron(s) d(e)ad-li-ne dea-le-ra
  diag-nos-ti-quai(t) dés-(h)er-ban(t) dés-(h)er-bé for-mid jam-bo-ree ma-nip po-ly-va-len(t) shunt sun-li(gh)t
  ta-pas tef(i)l-lin té-tras ag-nos-ti-que(s) beef(s)-t(e)ak(s) boer com(p)-tai con-da(m)-niez cu-rant czar-das
  daï-qui-ri dés-(h)a-bil-le-ra dés-(h)o-no-ran-te(s) em-plo-yion(s) es-com(p)-tai(ent) es-sai-me(nt) go(ths)
  i-nin-tel-li-gen(t) is-chion jou(gs) ly-chee(s) os-tro-go(th) pa-y-sa-gis-te(s) re-cré(e)-rai(t) re-flex
  re-perd(s) ri-so-rius s(a)ou-lai(s) s(a)ou-le-rai(t) scul(p)-te-ra stee-ple ye(a)r-ling dés-(h)er-ba-ge
  né-o-cor-tex pro-lap-sus re-mix an-ti-a-mé-ri-cai-ne au(x)-di(ts) ba(p)-ti-se-rai(t) bar-zoï bi-se-ness bis-ness
  bos-koop cog-ni-ti-ve(s) com(p)-ta-bi-li-sa-tion com(p)-ta-bi-li-té(s) com-put con-da(m)-nâ(t) cré(e)-ron(s)
  da(m)-ne(nt) da-ï-mios daï-qui-ri(s) diag-nos-ti-qua diag-nos-ti-què-re(nt) di-xi(e)-land dé-pa-y-se-men(ts)
  dé-plo-yion(s) dés-(h)a-bil-la-ge(s) dés-(h)a-bi-tu-é dés-(h)a-bi-té dés-(h)a-bi-té(s) dés-(h)on-nê-te(s)
  dés-(h)o-no-rai(ent) dés-(h)o-no-ran(ts) dés-(h)u-ma-ni-sé en(c)-(h)ti-ber es-cha-to-lo-gi(e) e-vent fa-mu-lus
  fo-rint(s) gras-sey(e)-men(ts) gré(e)-men(ts) (h)a-bi-tus (h)a-nap(s) (h)i(g)-(h)lan-der (h)o-me-land
  (h)o(s)-tel-le-ri(es) (h)é-lix im-ma-nen(t) im-pre-sa-r(i)i ju-lep(s) lo(a)-der ly-chee mon(t)-mar-troi-se(s)
  my-xoe-dé-ma-teu-se oe-no-lo-gue(s) oe-so-pha-ge(s) o-ré-mus pa-c(s)if(s) pan-da-nus pea-nuts pee-ling
  po-ly-a-mi-de pro-cess pso-ria-sis rac-cro(cs) ra-mi-na-gro-bis reich(s)-we(h)r rho-do-ïd ri-bes râ-leux
  ré-con-ci-li-ion(s) shet-land(s) sir-ven-tès spé-cu-l(o)os sup-plé(e)-rai(t) ver-sus vin(g)-tai-ne(s) vo(s)-gien
  vo(s)-gien-ne voï-vo-di(es) a-my(g)-da-lec-to-mi(e) ba(p)-ti-sè-re(nt) coe-la-can-the fung is-ché-mi-que kum-quat
  pa-y-sa-ger re(t)-si-na ré-cup sloop tha-la-mus thaï-lan-dai-se back-ground bi-bli-o-bus cra-me(nt) port-land
  spea-kea-sy bom-byx chla-my-diae clamp(s) co(a)-ché dea-lai(s) di-o-xi-ne ey(e)-li-ner a(g)-gior-na-men-to
  bam-bi-nos chi-lis com(p)-te-rez diag-nos-ti-qué(s) dé-sar-me(nt) free-sia(s) né-pen-thès pa-iu-te ra-chis
  s(a)ou-lan(t) scul(p)-tez stra-di-va-rius boy-cot-te cae-sium dr(e)ad-lock(s) dé-bri(e)-fer dés-(h)é-ri-te-rai(s)
  i-bex joys-tick re-com(p)-ton(s) é-ven(t) abs-ti-nen(t) ac-cras ar-ri-me(nt) ba(p)-ti-son(s) br(e)ak-dan-ce
  ca-ro-lus co(a)-cher con-ven(t) dea-lé diag-nos-ti-quan(t) dés-(h)u-mi-di-fi-ca-tion dés-(h)y-dra-té(es)
  en-gi-nee-ring fang kni-ckers kum-quat(s) lif(ts) nu-clé-us pa-yion(s) prom(p)-teur(s) pro-po-lis re-ba(p)-ti-sa
  sea-bor-gium sem-tex sto-kes tan-gen(t) tra-me(nt) tur-ges-cen(t) wag-né-rien-ne ac-ces-sit
  an-ti-a-mé-ri-ca-nis-me aï-ki-do ba(p)-ti-se-ron(t) ba(p)-ti-seur bar-maid(s) cog-ni-tif(s) com-pound cor-tès
  dé-li-ques-cen(t) dés-(h)é-ri-te-rai(t) fiat fri-me(nt) pe-di-gr(e)e(s) ré-con-ci-lie-rai toss wel-tan-scha-u-ung
  ya(ch)t-man blitz-kri(e)g bri(e)-fe-ra cog-ni-tif cré(e)-ron(t) dés-(h)er-ban(ts) kriss lats os-tro-go(ths)
  tra-vel-lers a(s)th-me(s) ba(p)-ti-sai(s) chri(s)t-mas creek(s) cré(e)-rai(ent) cy-to-mé-ga-lo-vi-rus dea-lai(ent)
  de-si(g)n(s) dif-fa-me(nt) dis-(h)ar-mo-ni(e) dis-tri-bu-ion(s) dé-pa-y-san-te(s) dés-(h)a-bil-le-rai(t)
  dés-(h)a-bil-le-ra(s) dés-(h)on-nê-te dés-(h)o-no-re-ra dés-(h)o-no-re-rai(t) dés-(h)é-ri-ta dés-(h)é-ri-te-rai
  es-com(p)-te(nt) flop(s) foe-tau(x) fr(e)ak(s) gy-rus i-gno-mi-n(i)eu-se(s) in-fir-me(nt) in-si(gh)t(s) la-os
  li(e)d mod oe-dè-me(s) o-ryx pa-gus pa-y-se pi-ty-ria-sis plu-me(nt) pré-vo-yion(s) py-rex s(a)ou-la
  scul(p)-te-ra(s) scul(p)-te-rez sein(g) spee-de stea-mer(s) trans-(h)u-man-ce té-lé-fax u-pas a-donc ae-gi-pan(s)
  a-gré(e)-rai(t) a-jax al-c(o)o-li-se al-c(o)o-mè-tre al-tu-glas am-pé-lop-sis a-mé-ri-ca-nos an-chi-lops
  an-tar(c)-ti-que(s) an-ti-a-ci-de an-ti-al-le-man(ds) an-ti-ta-ba(c) a-pax a-plom(bs) as-per-gil-lus au(l)-nai(e)
  au-tos-top ban-de-ril-le-ros ba(p)-ti-sai ba(p)-tis-ma-le(s) b(e)e-tho-vé-nien be-sai-gu(ë) bi-gno-n(i)a(s)
  borch(tch) boy-cot-te-ron(t) bra-me(nt) bri(e)-fé(e) bri-me(nt) béquil-leu(x) ca-po(c) cat-guts
  cham-pi-gno(n)-n(i)è-re(s) co-chy-lis con-da(m)-nai con-da(m)-ne-ron(s) con-da(m)-nion(s) con-dot-ti(e)-ri
  con-tre-ven(t) co-oc-cu-pan(t) corp-sard cra-tae-gus crons-tad(t) cro(s)-ne cun-ni-linc-tus da(m)-nai(t)
  da(m)-nan(t) dard(i)l-lon-nai(ent) dard(i)l-lon-ne de-si(g)-ner(s) des-s(a)ou-le(nt) des-s(a)ou-lé(s)
  di-o-clé-tien-ne di-o-clé-tien-ne(s) doi(g)-ta dross du-gong(s) dun-dee dé-ba(p)-ti-ser dé-ba(p)-ti-se-rai(s)
  dé-ba(p)-ti-sé dé-ba(p)-ti-sé(e) dé-com(p)-té(s) dé-gom-me(nt) dé-nom-me(nt) déquil-lé déquil-lé(s)
  dés-(h)a-bil-le-ron(s) dés-(h)a-bi-tu-é(es) dés-(h)a-bi-tu-é(s) dés-(h)a-bi-té(e) dés-(h)ar-mo-ni(e) dés-(h)er-be
  dés-(h)er-bé(e) dés-(h)eu-rai(ent) ec-chy-mo-sé(e) e-frit es-com(p)-tai es-com(p)-te(s) fae-na fa-rad(s) fiord
  flint for-mid(s) frac-tus go(a)l(s) gom-me(nt) gra-dus gri-me(nt) gu-ya-nai(s) (h)a-wa(i)-ien-ne
  (h)a-wa(i)-ien-ne(s) (h)é-ma-to-po-ïè-se ic-tus im-mi-x(t)ion(s) im-peach-ment in-dom(p)-té in-put i-sa-tis
  i(s)th-me(s) i-thos j(e)an-no(t) joy-cien-ne(s) ki(e)r-ke-ga-ar-dien-ne lac-tes-cen(t) lla-nos lon-drès lych-nis
  lé-gi-ti-me(nt) mal-con-ten(t) mon(t)-pel-lié-rai-ne mu-rex nem-rod neph-tys nim-bos-tra-tus no-dus no-yion(s)
  o-a-ris-tys oe-cu-mé-ni-que(s) oe-no-lo-gi-que oe-no-phi-le oe-no-thè-re oin(g) o-po-pa-nax o-po-po-nax o-ri-bus
  o-vi-bos pa-y-sa-gé(s) phti-ria-sis poe-ci-le prin-ceps prom(p)-to prout(s) pru-nus pré-le(gs) pschent ptyx
  pé-ga-mo-ïd ra-yion(s) re-ba(p)-ti-sé(es) re-cog-ni-tion re-com(p)-tai(ent) re-com(p)-tan(t) re-com(p)-té(es)
  reg-gae(s) re-la-yion(s) rep ri-vie-ra ri-vie-ra(s) ré-con-ci-lie-rai(ent) ré-miz san-do(w) s(a)ou-le-ra(s)
  s(a)ou-lion(s) sau(l)-nier sce-na-r(i)i scham-p(o)oin(g) scul(p)-tai(ent) scul(p)-te-rai(t) scul(p)-tiez
  scul(p)-tu-ra-le(s) scul(p)-tu-rau(x) scul(p)-tâ-te(s) scé-na-r(i)i seps se-rin-guei-ros sho(ws) sk(a)al slang
  slee-ping(s) smor-re-brod so-cius so-li-dus sports-w(e)ar spu-mes-cen(t) stu-pas sty-rax su-bli-me(nt) suf-fi-cit
  sup-plé(e)-rai(ent) sup-plé(e)-rez sur-co(n)-som-me swin-g(u)ai(ent) sy-rinx ta-bès ta-i-fa(s) tan-sad ta-pe-cu(l)
  taï-ga(s) to(a)s-té to-ma-(h)a(w)k(s) to-phus trans-(h)is-to-ri-que trans-(h)u-mai(t) trans-(h)u-man-ce(s)
  trans-(h)u-man(t) trans-(h)u-man-te(s) trans-(h)u-man(ts) tri-o-nix tris-mus trus-tee trus-tee-ships tu-to-yion(s)
  twis(ts) u-pa-ni-sad(s) vin(g)-tiè-me(s) wag-né-rien-ne(s) westp-(h)a-lien westp-(h)a-lien-ne(s) w(h)ip-cord
  wi-si-go(ths) ya(ch)t-men zz(zz) é-mol-lien(t) é-pie-rai(t) a-fri-k(a)ans stat au-dit(s) ba(p)-ti-sez bri(e)-fez
  dea-lan(t) dé-bri(e)-fé en-fu-yiez gin(k)-go mi-a-o ni-quait scat tan-d(o)o-ri an-ti-a-mé-ri-cain bri(e)-fe-ra(s)
  keep-sa-ke nap oes-tro-gè-ne po-ly-u-ré-tha-ne pseu-do-mo-nas re-com(p)-tez ren-vo-yiez thy-mus zig-gou-rat
  af-fé-ren(t) am-nios an-ti-a-ci-de(s) as-se-yiez bi-o-ryth-me(s) boy-cot-tez bri(e)-fe(s) clea-ring co(a)-che(s)
  co(a)ch(s) doi(g)-ter du-rit dé-com(p)-té dés-(h)u-ma-ni-san-te dés-(h)u-ma-ni-se(nt) fan-tas-me(nt) foe(h)n
  (h)al-lo-ween i-nuit lo-ris ma-lus myo-sis o-ro-pha-rynx pa-pil-lo-ma-vi-rus re-ba(p)-ti-se rhi-zo-pus
  ru-ther-ford sac-cha-ro-se schna-u-zer tea-ser tha-na-tos tramp tri-plex veld(t) zz(z) an-ti-o-xy-dan(ts) as-cot
  au-di-mat(s) au-re-us chlass com(p)-ta-bi-li-sé(s) con-da(m)-ne-ra(s) cré(e)-rez dea-lez diag-nos-ti-quez
  di(s)-jonc-tez dé-bri(e)-fé(e) dés-(h)u-ma-ni-san(t) en-té-ro-vi-rus es-com(p)-tez fla-tu-len(t) gra-dien(t)
  (h)an-ta-vi-rus i-lé-us kr(a)al mi-lo(n)-ga moos na-so-pha-rynx oe-so-pha-gien-ne(s) pay(e)-men(ts)
  po-ly-a-cry-la-te po-ly-ar-thri-te pound pré-cog-ni-tion re-pro-gram-me(nt) squat(s) tee(s) ag-no-si(e) ains
  a-my(g)-da-lien a-ni-mus an-ti-al-c(o)o-li-que an-ti-o-xy-dan(t) ar-bo-res-cen(t) bi-shop bi-zu(th) boy-cot-té
  con-da(m)-ne-rai con-da(m)-ne-rai(ent) cu-lex da(m)-ne-rai(ent) da(m)-nez dea-le-ron(t) di(s)-jonc-tai(t)
  di(s)-jonc-te(nt) di(s)-jonc-te-rai(s) di(s)-jonc-té(s) dés-(h)o-no-re-rai dés-(h)o-no-re-rai(s) dés-(h)é-ri-te-ra
  ec-chy-mo-sé en-ray(e)-men(t) es-com(p)-tion(s) fé-cu-len(t) gif(ts) go(th) ig-né(e) in-si(gh)t ma-rae mound
  oe-so-pha-gien ou-ro-bo-ros piz-za-io-lo pro-cré(e)-ron(s) qua-dras rad(s) roent-gen(s) ré-fé-ren(t) ré-ma-nen(t)
  s(a)ou-le-rez scul(p)-te-rai scul(p)-tri-ce seer-su-cker sha-kes-pea-rien(s) shang-(h)a-ien skeet skeet(s)
  stag-nez sub-sé-quen(t) tri-cé-ra-tops val-gus vi-dé-o-clip wild-cat a-den(t) a-dé-no-vi-rus a-gré(e)-ra air-bus
  al-thae-a a-my(g)-da-lec-to-mi(es) an-ti-a-mé-ri-cai-ne(s) an-ti-es-cla-va-gis-te an-ti-gang(s) an-tis-tress
  an-ti-é-mé-ti-que a-pis a-zo-os-per-mi(e) a-zy-gos ba(p)-ti-se-rai ba(p)-ti-se-rai(ent) bo-dy-b(u)il-ding
  bon-saï(s) boy-cot-te-rai boy-cot-te(s) cae-cum co(a)-che coe-lia-que cog-ni-tion com(p)-ta-bi-li-sé(es)
  co-va-len(t) cré-sus cy-cas cy-nips da(m)-na-ble des-s(a)ou-lai(s) di-a-cé-tyl-mor-phi-ne diag-no-se
  diag-nos-ti-queur di-git di-mi-nu-iez dis-tri-bu-iez dji-(h)ad(s) doi(g)-tai(t) dé-pa-y-se-ra dés-(h)a-bil-le-riez
  dés-(h)u-ma-ni-se dés-(h)u-ma-ni-ser dés-(h)u-ma-ni-sé(e) dés-(h)u-ma-ni-sé(es) dés-(h)y-dra-tai(s)
  dés-(h)y-dra-tan(t) dés-(h)é-ri-tai(s) ef-flu-en(t) fee-der f(i)llér foe-ta-le(s) free-sia gauss gra-cie-ra
  (h)a-ma-dry-as (h)a-ma-mé-lis (h)y-drox (h)y-pos-pa-dias im-pa-tiens in-co-or-di-na-tion in-ter-fé-ren(t)
  i-ri-des-cen(t) i(s)th-mi-que khat kip(s) klebs lloyd mi-cro-bus miel-lat mi-ni-max mos mus-ko-gee o-cu-lus
  oe-di-pien-ne oe-dé-ma-teu-se oe-no-lo-gi(e) oe-no-the-ra oe-so-pha-gien-ne oïl pa-iu-te(s) per-mal-loy
  phar-ma-cog-no-si(e) po-ly-sac-cha-ri-de(s) prog-na-this-me pro-to-coc-cus pré-fix prég-nan-te pto-sis
  pé-ri-me(nt) sac-cha-ro-my-ces s(a)ou-lé(es) se(p)-tiè-me(s) shang-(h)a-ien(s) six-tus squee-ze(nt) squee-zer
  stee-ple(s) stra-tus strych-nos su-bai-gu(ë) syl-la-bus the-sau-rus thé-sau-rus tof-fee trans-(h)u-mé(s) trax
  tri-as tu-mes-cen(t) ul-tra-vi-rus ve-lux ver-mout win-ter-green é-pi-can-thus
  `
    .trim()
    .split(/\s+/)
    .map(notation => [notation.replace(/[-()]/g, ""), notation])
);

/** Les mots courants qui se lisent de deux façons selon la phrase (« les fils », « le fils »). */
const SYL_DEUX_LECTURES = new Set(
  `
  plus as fils sens vis lis couvent violent parent sus insolent équivalent ferment pressent négligent émergent
  affluent somnolent influent expédient résident confluent divergent convergent tous os six dix août
  `
    .trim()
    .split(/\s+/)
);

export { SYL_LEXIQUE, SYL_DEUX_LECTURES };
