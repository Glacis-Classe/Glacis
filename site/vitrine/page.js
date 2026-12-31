/* La fiche pour la direction : le bouton ouvre la fenêtre d'impression, qui sait aussi enregistrer un PDF. */
document.querySelectorAll("[data-imprimer]").forEach(bouton => {
  bouton.addEventListener("click", () => window.print());
});

/* Lien de téléchargement (page Télécharger) : la version publiée (appli/latest.json), sinon la version bêta
   (appli/essai/latest.json). */
(async () => {
  const zoneDuLien = document.getElementById("appliLien");
  if (!zoneDuLien) return;
  // Lit une fiche JSON ; rend null si elle manque ou si le réseau échoue (le lien du texte reste alors).
  const lireFiche = async adresse => {
    try {
      const reponse = await fetch(adresse, { cache: "no-store" });
      return reponse.ok ? await reponse.json() : null;
    } catch {
      return null;
    }
  };
  const adresseWindows = fiche =>
    fiche && fiche.platforms && fiche.platforms["windows-x86_64"] && fiche.platforms["windows-x86_64"].url;
  let fiche = await lireFiche("appli/latest.json"),
    estBeta = false;
  if (!adresseWindows(fiche)) {
    fiche = await lireFiche("appli/essai/latest.json");
    estBeta = true;
  }
  const adresse = adresseWindows(fiche);
  if (!adresse) return;
  zoneDuLien.textContent = "";
  const lien = document.createElement("a");
  lien.className = "bouton";
  lien.href = adresse;
  lien.textContent = "Télécharger pour Windows";
  zoneDuLien.append(lien);
  if (estBeta) {
    const pastille = document.createElement("span");
    pastille.className = "pastille";
    pastille.style.margin = "14px 0 0 10px";
    pastille.textContent = "Version bêta";
    zoneDuLien.append(pastille);
  }
})();

/* Mouvements de la page. Sans script, ou en mouvements réduits, tout reste lisible et immobile. */
(() => {
  const mouvementsReduits = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tous = (selecteur, racine = document) => [...racine.querySelectorAll(selecteur)];
  // Appelle `quandVu(entree, observateur)` chaque fois qu'un des éléments entre ou sort de l'écran.
  const observerLaVue = (elements, quandVu, options) => {
    const observateur = new IntersectionObserver(
      entrees => entrees.forEach(entree => quandVu(entree, observateur)),
      options
    );
    elements.forEach(element => observateur.observe(element));
    return observateur;
  };

  /* apparitions : une fois, quand l'élément entre dans l'écran ; un bloc plus haut que l'écran n'attend pas qu'on défile */
  const HAUTEUR_DEJA_LISIBLE = 60;
  observerLaVue(
    tous("[data-r],[data-ecran]"),
    (entree, observateur) => {
      if (entree.intersectionRatio >= 0.18 || entree.intersectionRect.height >= HAUTEUR_DEJA_LISIBLE) {
        entree.target.classList.add("apparu");
        observateur.unobserve(entree.target);
      }
    },
    { threshold: [0, 0.03, 0.06, 0.1, 0.18], rootMargin: "0px 0px -6% 0px" }
  );

  /* films : ils ne jouent que visibles ; bouton pause sur chacun */
  const ICONE_PAUSE =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  const ICONE_LIRE =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13a1 1 0 0 0 1.500.900l10.500-6.500a1 1 0 0 0 0-1.700L9.500 4.600A1 1 0 0 0 8 5.500z"/></svg>';
  // Lance un film, sauf s'il a été mis en pause à la main ou si les mouvements sont réduits (il attend alors un clic).
  const jouerFilm = film => {
    if (film.dataset.arret || (mouvementsReduits && !film.dataset.voulu)) return;
    const lecture = film.play();
    if (lecture) lecture.catch(() => {});
  };
  tous("video[data-film]").forEach(film => {
    film.controls = false; /* sans script, les commandes du navigateur restent */
    const boutonPause = document.createElement("button");
    boutonPause.className = "pause";
    boutonPause.type = "button";
    // Remet l'icône et le nom du bouton d'accord avec l'état du film.
    const majBouton = () => {
      const enPause = film.paused;
      boutonPause.innerHTML = enPause ? ICONE_LIRE : ICONE_PAUSE;
      boutonPause.setAttribute("aria-label", enPause ? "Lire l'animation" : "Mettre l'animation en pause");
      boutonPause.setAttribute("aria-pressed", String(!!film.dataset.arret));
    };
    boutonPause.onclick = () => {
      if (film.paused) {
        delete film.dataset.arret;
        film.dataset.voulu = "1";
        jouerFilm(film);
      } else {
        film.dataset.arret = "1";
        film.pause();
      }
      majBouton();
    };
    film.addEventListener("play", majBouton);
    film.addEventListener("pause", majBouton);
    film.after(boutonPause);
    majBouton();
  });
  observerLaVue(
    tous("video[data-film]"),
    entree => {
      const film = entree.target;
      film.dataset.vu = entree.isIntersecting ? "1" : "";
      if (entree.isIntersecting) jouerFilm(film);
      else film.pause();
    },
    { threshold: 0.45 }
  );
})();

/* Petits films des tutoriels : chacun attend figé sur sa première image (son affiche), joue une fois au clic et s'arrête
   sur sa dernière image ; il ne repart que si on le redemande. Sans script, les commandes du navigateur restent. */
(() => {
  const ICONES = {
    lire: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z"/></svg>',
    revoir:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.5V8h4.5"/></svg>',
  };
  const films = [...document.querySelectorAll("video[data-petit-film]")];
  films.forEach(film => {
    const cadre = film.closest(".petitFilm");
    const etape = film.closest("li")?.querySelector("h3")?.textContent.trim() || "cette étape";
    film.controls = false;
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "boutonPetitFilm";
    // Met le bouton d'accord avec l'état du film : à voir, en cours, en pause ou fini.
    const majBouton = () => {
      let etat = film.currentTime > 0 ? "pause" : "attend";
      if (film.ended) etat = "fini";
      else if (!film.paused) etat = "joue";
      cadre.dataset.etat = etat;
      const texte = { attend: "Voir le geste", joue: "Pause", pause: "Reprendre", fini: "Revoir" }[etat];
      const icone = { attend: ICONES.lire, joue: "", pause: ICONES.lire, fini: ICONES.revoir }[etat];
      bouton.innerHTML = `${icone}<span>${texte}</span>`;
      bouton.setAttribute("aria-label", `${texte} : ${etape}`);
    };
    // Un clic joue, met en pause ou, une fois le film fini, le reprend du début ; un seul film joue à la fois.
    const basculer = () => {
      if (!film.paused) return film.pause();
      films.forEach(autre => {
        if (autre !== film) autre.pause();
      });
      film.play().catch(() => {}); // un film fini repart de lui-même du début
    };
    bouton.addEventListener("click", basculer);
    film.addEventListener("click", basculer);
    ["play", "pause", "ended"].forEach(evenement => film.addEventListener(evenement, majBouton));
    film.after(bouton);
    majBouton();
  });
})();

/* Tutoriels : ouvert, chacun montre une étape à la fois, avec la liste des étapes à côté. Sans script, toutes ses étapes se
   suivent. Un seul reste ouvert (attribut `name` des <details>). */
(() => {
  const creer = (balise, classe, texte = "") => {
    const element = document.createElement(balise);
    if (balise === "button") element.type = "button";
    element.className = classe;
    element.textContent = texte;
    return element;
  };
  const filmsDe = element => [...element.querySelectorAll("video[data-petit-film]")];
  const titreDe = element => element.querySelector("h3").textContent.trim();

  const preparerTutoriel = tutoriel => {
    const etapes = [...tutoriel.querySelectorAll(".pasTuto")];
    const suivant = tutoriel.nextElementSibling;
    const colonneDesEtapes = creer("div", "etapesDuTutoriel");
    const cote = creer("div", "coteDuTutoriel");
    const liste = creer("ol", "listeDesEtapes");
    const pied = creer("div", "piedDuTutoriel");
    const boutonPrecedent = creer("button", "bouton clair", "Étape précédente");
    const compteur = creer("span", "");
    const boutonSuivant = creer("button", "bouton");
    let rangAffiche = 0;
    compteur.setAttribute("aria-live", "polite");

    // Affiche l'étape `rang` ; les affiches de ses films et des suivants ne se chargent qu'une fois le tutoriel ouvert.
    const montrerEtape = rang => {
      rangAffiche = rang;
      const estDerniere = rang === etapes.length - 1;
      filmsDe(tutoriel).forEach(film => film.pause());
      etapes.forEach((etape, autreRang) => etape.classList.toggle("ici", autreRang === rang));
      boutonsDesEtapes.forEach((bouton, autreRang) => {
        if (autreRang === rang) bouton.setAttribute("aria-current", "step");
        else bouton.removeAttribute("aria-current");
      });
      compteur.textContent = `Étape ${rang + 1} sur ${etapes.length}`;
      boutonPrecedent.disabled = rang === 0;
      boutonSuivant.textContent = "Étape suivante";
      if (estDerniere) boutonSuivant.textContent = suivant ? `Tutoriel suivant : ${titreDe(suivant)}` : "Refermer";
      if (!tutoriel.open) return;
      etapes
        .slice(rang, rang + 2)
        .flatMap(filmsDe)
        .forEach(film => (film.poster = film.dataset.affiche));
    };
    // Change d'étape depuis le pied, puis remonte au titre de l'étape s'il est sorti de l'écran.
    const allerA = rang => {
      montrerEtape(rang);
      const hautVisible = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (etapes[rang].getBoundingClientRect().top < hautVisible) etapes[rang].scrollIntoView();
    };
    const boutonsDesEtapes = etapes.map((etape, rang) => {
      const bouton = creer("button", "", titreDe(etape));
      bouton.addEventListener("click", () => montrerEtape(rang));
      const element = creer("li", "");
      element.append(bouton);
      liste.append(element);
      return bouton;
    });
    boutonPrecedent.addEventListener("click", () => allerA(rangAffiche - 1));
    boutonSuivant.addEventListener("click", () => {
      if (rangAffiche < etapes.length - 1) allerA(rangAffiche + 1);
      else if (suivant) suivant.open = true;
      else tutoriel.open = false;
    });
    tutoriel.addEventListener("toggle", evenement => {
      if (evenement.target !== tutoriel) return; // le « dépannage » d'une étape s'ouvre et se ferme aussi
      montrerEtape(tutoriel.open ? 0 : rangAffiche);
      if (tutoriel.open) tutoriel.scrollIntoView();
    });

    const etapesDeLaPage = tutoriel.querySelector(".pasDuTuto"),
      aSavoir = tutoriel.querySelector(".savoir");
    etapesDeLaPage.replaceWith(cote, colonneDesEtapes);
    pied.append(boutonPrecedent, compteur, boutonSuivant);
    colonneDesEtapes.append(etapesDeLaPage, pied);
    cote.append(liste);
    if (aSavoir) cote.append(aSavoir);
    montrerEtape(0);
  };
  document.querySelectorAll(".tutoriel").forEach(preparerTutoriel);

  // Une adresse comme prise-en-main#en-classe ouvre directement ce tutoriel.
  const ouvrirSelonLAdresse = () => {
    const cible = document.getElementById(location.hash.slice(1));
    if (cible?.matches(".tutoriel")) cible.open = true;
  };
  addEventListener("hashchange", ouvrirSelonLAdresse);
  ouvrirSelonLAdresse();
})();
