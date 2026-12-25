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
