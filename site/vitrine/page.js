/* Lien de téléchargement : la version publiée (appli/latest.json), sinon la version bêta (appli/essai/latest.json). */
(async () => {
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
  // « 6.0.0-beta.30 » s'affiche « 6.0 · bêta 30 » (même règle que outils/regles.py, version_courte)
  const versionCourte = version =>
    String(version)
      .replace(/^(\d+\.\d+)\.0(?=$|-)/, "$1")
      .replace(/-beta\.(\d+)$/, " · bêta $1")
      .replace(/-rc\.(\d+)$/, " · version candidate $1");
  let fiche = await lireFiche("appli/latest.json"),
    estBeta = false;
  if (!adresseWindows(fiche)) {
    fiche = await lireFiche("appli/essai/latest.json");
    estBeta = true;
  }
  const adresse = adresseWindows(fiche);
  if (!adresse) return;
  const zoneDuLien = document.getElementById("appliLien");
  zoneDuLien.textContent = "";
  const lien = document.createElement("a");
  lien.className = "bouton";
  lien.href = adresse;
  lien.textContent = "Télécharger Glacis " + versionCourte(fiche.version) + " pour Windows";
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

  /* apparitions : une fois, quand l'élément entre dans l'écran */
  observerLaVue(
    tous("[data-r],[data-ecran],[data-tuiles]"),
    (entree, observateur) => {
      if (entree.isIntersecting) {
        entree.target.classList.add("apparu");
        observateur.unobserve(entree.target);
      }
    },
    { threshold: 0.18, rootMargin: "0px 0px -6% 0px" }
  );
  tous("[data-tuiles] li").forEach((tuile, rang) => tuile.style.setProperty("--i", rang));

  /* films : ils ne jouent que visibles ; bouton pause sur chacun */
  const ICONE_PAUSE =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
  const ICONE_LIRE =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13a1 1 0 0 0 1.500.900l10.500-6.500a1 1 0 0 0 0-1.700L9.500 4.600A1 1 0 0 0 8 5.500z"/></svg>';
  // Lance un film, sauf s'il a été mis en pause à la main, si les mouvements sont réduits (il attend alors un clic), ou
  // s'il est dans une pile d'images et n'est pas celui qu'on regarde.
  const jouerFilm = film => {
    if (film.dataset.arret || (mouvementsReduits && !film.dataset.voulu)) return;
    if (film.parentElement.classList.contains("pile") && !film.classList.contains("ici")) return;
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
      if (entree.isIntersecting && film.closest(".vue:not(.ici)") === null) jouerFilm(film);
      else film.pause();
    },
    { threshold: 0.45 }
  );

  /* la journée : l'image suit le paragraphe qu'on lit */
  tous("[data-defile]").forEach(defilement => {
    const paragraphes = tous(".pas", defilement),
      images = tous(".pile > img, .pile > video", defilement);
    observerLaVue(
      paragraphes,
      entree => {
        if (!entree.isIntersecting) return;
        const rangLu = paragraphes.indexOf(entree.target);
        paragraphes.forEach((paragraphe, rang) => paragraphe.classList.toggle("ici", rang === rangLu));
        images.forEach((image, rang) => {
          image.classList.toggle("ici", rang === rangLu);
          if (image.tagName === "VIDEO") {
            if (rang === rangLu) {
              try {
                image.currentTime = 0;
              } catch {}
              jouerFilm(image);
            } else image.pause();
          }
        });
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
  });

  /* onglets : le choix actif se remplit puis passe au suivant, jusqu'au premier clic */
  tous("[data-onglets]").forEach(groupe => {
    const onglets = tous("[role=tab]", groupe),
      volets = onglets.map(onglet => document.getElementById(onglet.getAttribute("aria-controls")));
    let rangActif = 0,
      enRotation = !mouvementsReduits,
      estVisible = false,
      minuterie = 0;
    const filmDuVolet = rang => volets[rang].querySelector("video");
    // Affiche le volet `rang` ; `depuisClic` : le focus suit (clavier), sinon rien ne bouge d'autre.
    const montrerVolet = (rang, depuisClic) => {
      clearTimeout(minuterie);
      const filmQuitte = filmDuVolet(rangActif);
      if (filmQuitte) {
        filmQuitte.pause();
      }
      rangActif = rang;
      onglets.forEach((onglet, autreRang) => {
        const estChoisi = autreRang === rang;
        onglet.setAttribute("aria-selected", String(estChoisi));
        onglet.tabIndex = estChoisi ? 0 : -1;
        onglet.classList.remove("tourne");
      });
      volets.forEach((volet, autreRang) => volet.classList.toggle("ici", autreRang === rang));
      const film = filmDuVolet(rang);
      if (film) {
        film.loop = !enRotation;
        try {
          film.currentTime = 0;
        } catch {}
        if (estVisible) jouerFilm(film);
      }
      if (enRotation && estVisible) lancerLaRotation();
      if (depuisClic) onglets[rang].focus();
    };
    // Remplit le témoin de l'onglet actif pendant la durée de son film, puis passe au suivant.
    const lancerLaRotation = () => {
      clearTimeout(minuterie);
      const onglet = onglets[rangActif],
        film = filmDuVolet(rangActif);
      const duree = film && isFinite(film.duration) && film.duration ? film.duration : film ? 11 : 6;
      onglet.style.setProperty("--duree", duree + "s");
      onglet.classList.remove("tourne");
      void onglet.offsetWidth; // pour que l'animation reparte à zéro
      onglet.classList.add("tourne");
      minuterie = setTimeout(() => montrerVolet((rangActif + 1) % onglets.length), duree * 1000 + 250);
    };
    onglets.forEach((onglet, rang) => {
      onglet.addEventListener("click", () => {
        enRotation = false;
        montrerVolet(rang, true);
      });
      onglet.addEventListener("keydown", evenement => {
        const sens = evenement.key === "ArrowRight" ? 1 : evenement.key === "ArrowLeft" ? -1 : 0;
        if (!sens) return;
        evenement.preventDefault();
        enRotation = false;
        montrerVolet((rang + sens + onglets.length) % onglets.length, true);
      });
    });
    observerLaVue(
      [groupe],
      entree => {
        estVisible = entree.isIntersecting;
        const film = filmDuVolet(rangActif);
        if (estVisible) {
          if (film) {
            film.loop = !enRotation;
            jouerFilm(film);
          }
          if (enRotation) lancerLaRotation();
        } else {
          clearTimeout(minuterie);
          onglets[rangActif].classList.remove("tourne");
          if (film) film.pause();
        }
      },
      { threshold: 0.35 }
    );
    tous("video", groupe).forEach(film =>
      film.addEventListener("loadedmetadata", () => {
        if (enRotation && estVisible && film === filmDuVolet(rangActif)) lancerLaRotation();
      })
    );
  });

  /* en chiffres : chaque nombre compte jusqu'à sa valeur quand le bandeau arrive */
  if (!mouvementsReduits)
    tous(".nombres").forEach(bandeau => {
      const nombres = tous("[data-compte]", bandeau)
        .map(element => {
          const texte = element.textContent.trim(),
            decimales = (texte.split(",")[1] || "").length;
          return { element, texte, decimales, valeur: parseFloat(texte.replace(",", ".")) };
        })
        .filter(nombre => isFinite(nombre.valeur) && nombre.valeur > 0);
      observerLaVue(
        [bandeau],
        (entree, observateur) => {
          if (!entree.isIntersecting) return;
          observateur.disconnect();
          const debut = performance.now(),
            DUREE_DU_COMPTE = 1300;
          // À chaque image : la valeur affichée monte en ralentissant (courbe en cube) jusqu'au texte d'origine.
          const avancer = maintenant => {
            const avancement = Math.min(1, (maintenant - debut) / DUREE_DU_COMPTE),
              progression = 1 - Math.pow(1 - avancement, 3);
            nombres.forEach(
              nombre =>
                (nombre.element.textContent =
                  avancement < 1
                    ? (nombre.valeur * progression).toFixed(nombre.decimales).replace(".", ",")
                    : nombre.texte)
            );
            if (avancement < 1) requestAnimationFrame(avancer);
          };
          requestAnimationFrame(avancer);
        },
        { threshold: 0.5 }
      );
    });

  /* la barre du haut : le chapitre qu'on lit */
  const liens = tous(".barre nav a"),
    chapitres = liens.map(lien => document.querySelector(lien.getAttribute("href")));
  observerLaVue(
    chapitres.filter(Boolean),
    entree => {
      if (entree.isIntersecting)
        liens.forEach(lien => lien.classList.toggle("ici", lien.getAttribute("href") === "#" + entree.target.id));
    },
    { rootMargin: "-40% 0px -55% 0px" }
  );
})();
/* L'ouverture (voir le style « .ouv ») : le tableau se lève, la vitre se pose ; le film de Glacis démarre quand la vitre
   commence à descendre, et le nom de Glacis paraît quand il s'arrête sur l'Accueil. */
(() => {
  const ouverture = document.getElementById("ouv");
  if (!ouverture) return;
  const film = document.getElementById("ouvFilm"),
    vitre = ouverture.querySelector(".ouvVitre");
  const mouvementsReduits = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Filet : le nom paraît même si le film ne peut pas être lu (format refusé, lecture bloquée).
  const FILET_MS = 6000;
  let filet = 0;
  film.controls = false; // sans script, les commandes du navigateur restent
  // Montre le nom de Glacis à la place de l'écran de l'appli.
  const finir = () => {
    clearTimeout(filet);
    ouverture.classList.add("fini");
    ouverture.dispatchEvent(new Event("ouverture:etat"));
  };
  // Remet tout à l'état de départ, puis rejoue le geste (en mouvements réduits : tout est posé, le nom affiché).
  const jouer = () => {
    clearTimeout(filet);
    film.pause();
    try {
      film.currentTime = 0;
    } catch (erreur) {
      // le film n'est pas encore chargé : il partira du début
    }
    ouverture.classList.remove("joue", "fini");
    ouverture.dispatchEvent(new Event("ouverture:etat"));
    if (mouvementsReduits) {
      finir();
      return;
    }
    void ouverture.offsetWidth; // le navigateur repart de l'état de départ
    ouverture.classList.add("joue");
    filet = setTimeout(finir, FILET_MS);
  };
  vitre.addEventListener("animationstart", evenement => {
    if (evenement.target !== vitre || evenement.animationName !== "ouvDeposer") return;
    const lecture = film.play();
    if (lecture) lecture.catch(finir);
  });
  film.addEventListener("ended", finir);
  film.addEventListener("error", finir);
  document.getElementById("ouvRejouer").addEventListener("click", jouer);
  (document.fonts
    ? Promise.race([document.fonts.ready, new Promise(quandPret => setTimeout(quandPret, 1500))])
    : Promise.resolve()
  ).then(jouer);
})();
/* Le nom qui se loge dans la barre : à la fin de l'ouverture, le nom de Glacis est en grand sur le tableau ; en
   déroulant la page, il rapetisse et glisse jusqu'au milieu de la barre de la présentation. Une
   copie fixée à l'écran (.logoVolant) fait le trajet ; l'attribut data-logo de la page dit où
   le nom se montre : « page » (sur le tableau), « vol » (la copie en chemin) ou « barre » (à sa place dans la barre).
   La place reste libre tant que le nom n'y est pas : avant la fin de l'ouverture, sur un
   téléphone ou en mouvements réduits, le nom ne vole pas ; il paraît dans la barre quand celle-ci passe sur le film. */
(() => {
  const ouverture = document.getElementById("ouv"),
    barre = document.querySelector(".barre"),
    dansLaBarre = document.querySelector(".barreLogo .logoDessin"),
    surLeTableau = ouverture && ouverture.querySelector(".ouvTitre .logoDessin"),
    film = ouverture && ouverture.querySelector(".ouvPlateau");
  const racine = document.documentElement;
  if (!ouverture || !barre || !dansLaBarre || !surLeTableau || !film) {
    racine.dataset.logo = "barre";
    return;
  }
  const mouvementsReduits = matchMedia("(prefers-reduced-motion: reduce)"),
    grandEcran = matchMedia("(min-width: 861px)");
  const volant = document.createElement("div");
  volant.className = "logoVolant";
  volant.setAttribute("aria-hidden", "true");
  volant.append(surLeTableau.cloneNode(true));
  document.body.append(volant);
  let demande = 0;
  // Le vol n'a lieu que si le nom est affiché sur le tableau, sur un grand écran, sans demande de mouvements réduits.
  const volPossible = () => ouverture.classList.contains("fini") && grandEcran.matches && !mouvementsReduits.matches;
  // Place le nom selon le déroulement : sur le tableau, en chemin (déplacé et réduit), ou dans la barre.
  const placer = () => {
    demande = 0;
    if (!volPossible()) {
      // sans vol : le nom paraît dans la barre dès que celle-ci recouvre le haut du film
      const recouvert = film.getBoundingClientRect().top <= barre.getBoundingClientRect().bottom;
      racine.dataset.logo = recouvert ? "barre" : "page";
      return;
    }
    const depart = surLeTableau.getBoundingClientRect(),
      arrivee = dansLaBarre.getBoundingClientRect(),
      haut = barre.getBoundingClientRect().top;
    // le trajet : du nom sur le tableau, page tout en haut, jusqu'à sa place dans la barre collée en haut
    const trajet = depart.top + scrollY - (arrivee.top - haut);
    const avancee = trajet > 0 ? Math.min(1, Math.max(0, scrollY / trajet)) : 1;
    if (avancee <= 0) {
      racine.dataset.logo = "page";
      return;
    }
    if (avancee >= 1) {
      racine.dataset.logo = "barre";
      return;
    }
    const taille = parseFloat(getComputedStyle(surLeTableau).fontSize),
      echelleFinale = parseFloat(getComputedStyle(dansLaBarre).fontSize) / taille,
      entre = (debut, fin) => debut + (fin - debut) * avancee;
    volant.style.fontSize = taille + "px";
    volant.style.transform = `translate(${entre(depart.left, arrivee.left)}px, ${entre(depart.top, arrivee.top)}px) scale(${entre(1, echelleFinale)})`;
    racine.dataset.logo = "vol";
  };
  const redemander = () => {
    if (!demande) demande = requestAnimationFrame(placer);
  };
  addEventListener("scroll", redemander, { passive: true });
  addEventListener("resize", redemander);
  ouverture.addEventListener("ouverture:etat", redemander);
  // la fin de l'ouverture fait paraître le nom en fondu : on le replace une fois le fondu commencé
  ouverture.addEventListener("transitionend", redemander);
  placer();
})();
