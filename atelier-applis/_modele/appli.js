/* global Canevas */
/* Le script de l'appli. Les petits outils viennent du canevas commun (chercher, html, poser, toast, Dialogue…) :
   tout ce qui s'écrit dans la page passe par html`…` et poser, qui échappent chaque valeur. */
const { chercher, html, poser } = Canevas;

/** Dessine l'écran de l'appli. */
function dessiner() {
  poser(chercher("#zonePrincipale"), html`<p>L'appli est prête : à vous de la dessiner.</p>`);
}

Canevas.monter({ nom: document.title, modes: [] });
dessiner();
