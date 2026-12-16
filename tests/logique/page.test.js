// couvre: coeur/page.js
/* Le gabarit html`…` de coeur/page.js : toute valeur insérée est échappée selon l'endroit où elle tombe (texte,
   attribut entre guillemets ou non, adresse, liste d'attributs), un morceau html`…` est posé tel quel, une liste est
   posée élément par élément. Les textes pièges sont ceux qu'un collègue pourrait glisser dans un nom de site ou un
   prénom d'un fichier partagé. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { esc, html } from "../../src/coeur/page.js";

const PIEGE_IMAGE = '<img src=x onerror="alert(1)">';

/** Vrai si fabriquer() s'arrête sur une erreur dont le message contient « morceauDuMessage ». */
function refuse(fabriquer, morceauDuMessage) {
  try {
    fabriquer();
  } catch (erreur) {
    return erreur instanceof TypeError && erreur.message.includes(morceauDuMessage);
  }
  return false;
}

bloc("html : un texte piège posé dans le texte reste du texte", () => {
  egal(String(html`<p>${PIEGE_IMAGE}</p>`), "<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>", "balise échappée");
  egal(String(html`<b>${"Tom & Léa"}</b>`), "<b>Tom &amp; Léa</b>", "esperluette échappée");
  egal(String(html`<i>${12}</i>${0}`), "<i>12</i>0", "un nombre, même zéro, s'écrit");
  egal(String(html`<i>${null}${undefined}${false}</i>`), "<i></i>", "null, undefined et false ne posent rien");
  egal(String(html`<i>${true}</i>`), "<i>true</i>", "true s'écrit (comme dans un gabarit ordinaire)");
});

bloc("esc : les cinq signes du HTML, guillemet simple compris", () => {
  egal(esc(`<b> & "Tom" l'école`), "&lt;b&gt; &amp; &quot;Tom&quot; l&#39;école", "cinq signes échappés");
  egal(esc(0), "0", "un nombre devient un texte");
  egal(String(html`<p title='${"l'école"}'>${"l'école"}</p>`), "<p title='l&#39;école'>l&#39;école</p>", "partout");
});

bloc("html : guillemets dans un attribut", () => {
  egal(
    String(html`<input value="${'il dit "bonjour" puis <s>'}">`),
    '<input value="il dit &quot;bonjour&quot; puis &lt;s&gt;">',
    "guillemets doubles"
  );
  egal(String(html`<input value='${"l'école"}'>`), "<input value='l&#39;école'>", "guillemet simple");
  egal(
    String(html`<td class=${'a b" onclick=x'}>`),
    "<td class=a&#x20;b&#x22;&#x20;onclick&#x3d;x>",
    "sans guillemets : espaces et signes écrits en code, l'attribut ne peut pas finir"
  );
  egal(String(html`<p title="${PIEGE_IMAGE}">x</p>`).includes("<img"), false, "aucune balise dans un attribut");
  egal(
    String(html`<b aria-pressed="${false}" title="${null}">`),
    '<b aria-pressed="false" title="">',
    "false s'y écrit"
  );
});

bloc("html : une adresse en javascript: ne mène nulle part", () => {
  egal(String(html`<a href="${"javascript:alert(1)"}">x</a>`), '<a href="about:blank">x</a>', "javascript:");
  egal(String(html`<a href="${" JaVaScRiPt:alert(1)"}">x</a>`), '<a href="about:blank">x</a>', "casse et espace");
  egal(String(html`<a href="${"java\tscript:alert(1)"}">x</a>`), '<a href="about:blank">x</a>', "tabulation cachée");
  egal(String(html`<a href='${"vbscript:x"}'>x</a>`), "<a href='about:blank'>x</a>", "vbscript:");
  egal(String(html`<a href=${"javascript:x"}>x</a>`), "<a href=about&#x3a;blank>x</a>", "sans guillemets");
  egal(
    String(html`<iframe src="${"data:text/html,<script>alert(1)</script>"}">`),
    '<iframe src="about:blank">',
    "data: qui n'est pas une image"
  );
  const image = "data:image/png;base64,iVBORw0KGgo=";
  egal(String(html`<img src="${image}">`), `<img src="${image}">`, "une image intégrée passe");
  egal(
    String(html`<a href="${"https://www.exemple.fr/?a=1&b=2"}">x</a>`),
    '<a href="https://www.exemple.fr/?a=1&amp;b=2">x</a>',
    "une vraie adresse passe, échappée"
  );
  egal(String(html`<a title="${"javascript:x"}">x</a>`), '<a title="javascript:x">x</a>', "hors adresse : du texte");
});

bloc("html : imbrication et listes", () => {
  const ligne = prenom => html`<li data-prenom="${prenom}">${prenom}</li>`;
  const liste = html`<ul>${["Léa", "<b>Tom</b>"].map(ligne)}</ul>`;
  egal(
    String(liste),
    '<ul><li data-prenom="Léa">Léa</li><li data-prenom="&lt;b&gt;Tom&lt;/b&gt;">&lt;b&gt;Tom&lt;/b&gt;</li></ul>',
    "chaque élément de la liste échappé une seule fois"
  );
  egal(String(html`<div>${liste}</div>`), `<div>${liste}</div>`, "un morceau posé tel quel, sans double échappement");
  egal(String(html`<p>${["a", ["<", "b"]]}</p>`), "<p>a&lt;b</p>", "listes dans des listes");
  egal(String(html`<p>${[]}</p>`), "<p></p>", "liste vide");
  egal(
    String(html`<p title="${html`<b>`}">`),
    '<p title="&lt;b&gt;">',
    "dans un attribut, même un morceau est échappé"
  );
  egal(`<p>${html`<b>${"<"}</b>`}</p>`, "<p><b>&lt;</b></p>", "un morceau se lit comme une chaîne");
});

bloc("html : parmi les attributs et dans un attribut d'évènement", () => {
  egal(String(html`<input ${html`checked`}>`), "<input checked>", "un morceau html`…` parmi les attributs");
  egal(String(html`<input ${false}${""}>`), "<input >", "rien, ou un texte vide");
  vrai(
    refuse(() => html`<input ${"autofocus onfocus=alert(1)"}>`, "parmi les attributs"),
    "un texte y est refusé"
  );
  vrai(
    refuse(() => html`<b onclick="voir('${"x"}')">`, "onclick"),
    "un attribut d'évènement est refusé"
  );
  vrai(
    refuse(() => html`<b ONMOUSEOVER=${"x"}>`, "onmouseover"),
    "même en capitales et sans guillemets"
  );
});

bloc("html.brut : un HTML du code posé tel quel", () => {
  egal(String(html`<p>${html.brut("<b>gras</b>")}</p>`), "<p><b>gras</b></p>", "constante posée telle quelle");
  egal(String(html`<p>${html.brut(null)}</p>`), "<p></p>", "rien pour null");
  const morceau = html`<i>${"<"}</i>`;
  vrai(html.brut(morceau) === morceau, "un morceau déjà sûr n'est pas emballé deux fois");
});
