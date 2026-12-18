"""Sert dist/ en HTTP avec la politique de contenu (CSP) de l'application Windows, telle que Tauri l'applique : la
politique de tauri/src-tauri/tauri.conf.json (avec les scripts des applis intégrées, build/empreintes_applis.py), et dans script-src l'empreinte SHA-256 de chaque <script> non vide de la
page (Tauri les calcule à la compilation ; « dangerousDisableAssetCspModification » laisse style-src tel quel). Les
violations sont envoyées à /csp-rapport et notées dans tests/sorties/csp-rapports.txt.

Deux usages (lot B de l'audit de sécurité, 13 novembre 2026) :
- dans un test : `with ServeurCsp() as base: …` puis `base + "/Glacis.html"` (scénario `csp_application`) ;
- pour toute la suite sous la politique : `python3 csp_serveur.py` (dans tests/), puis, dans un autre terminal,
  `MC_URL=http://127.0.0.1:8765 python3 tout.py` (commun.url() prend alors cette adresse). Pour cet usage seulement,
  'unsafe-eval' est ajouté : Playwright évalue les attentes de wait_for_function avec eval (l'appli n'en use pas ;
  le scénario `csp_application` garde la politique exacte).
WebView2 est un Chromium : la même politique, appliquée par le même moteur, se comporte de la même façon. Seules les
adresses propres à l'application changent : 'self' vaut ici http://127.0.0.1:<port> (http://tauri.localhost dans
l'application)."""

import base64, hashlib, html.parser, json, pathlib, sys, threading, urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE / "build"))
from empreintes_applis import empreintes_des_applis  # noqa: E402

DIST = RACINE / "dist"
CONF = RACINE / "tauri" / "src-tauri" / "tauri.conf.json"
SORTIES = RACINE / "tests" / "sorties"
RAPPORTS = SORTIES / "csp-rapports.txt"  # suite complète (port 8765) ; un test a son propre fichier


class _Scripts(html.parser.HTMLParser):
    """Texte de chaque <script> non vide, comme Tauri (select("script:not(:empty)"), retours à la ligne en \\n)."""

    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.textes, self.dans = [], False

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            self.dans, self.cour = True, []

    def handle_endtag(self, tag):
        """À la fin d'un <script>, garde son texte s'il n'est pas vide, retours à la ligne normalisés."""
        if tag == "script" and self.dans:
            self.dans = False
            texte = "".join(self.cour)
            if texte:
                self.textes.append(texte.replace("\r\n", "\n").replace("\r", "\n"))

    def handle_data(self, donnees):
        if self.dans:
            self.cour.append(donnees)


def empreintes(page):
    """Les empreintes SHA-256 (au format de la politique) de chaque <script> non vide de la page."""
    analyseur = _Scripts()
    analyseur.feed(page.decode("utf-8"))
    analyseur.close()
    return [
        "'sha256-" + base64.b64encode(hashlib.sha256(texte.encode("utf-8")).digest()).decode() + "'"
        for texte in analyseur.textes
    ]


EVAL = False  # toute la suite : Playwright évalue ses attentes (wait_for_function) avec eval ; l'appli, elle, n'en a pas besoin


def politique(page):
    """La politique de contenu de l'application pour cette page, telle que Tauri l'applique (et un rapport des violations)."""
    csp = dict(json.loads(CONF.read_text(encoding="utf-8"))["app"]["security"]["csp"])
    # script-src tel que build/construire-appli.py l'écrit ('self' et les scripts des applis intégrées, ouvertes sans
    # dossier dans un cadre « blob: »), puis les empreintes que Tauri ajoute pour la page
    applis = empreintes_des_applis(page.decode("utf-8"))
    csp["script-src"] = " ".join(["'self'", *applis, *empreintes(page)]) + (" 'unsafe-eval'" if EVAL else "")
    return "; ".join(f"{k} {valeur}" for k, valeur in csp.items()) + "; report-uri /csp-rapport"


class _Gestion(SimpleHTTPRequestHandler):
    politiques = {}

    def __init__(self, *args, **k):
        super().__init__(*args, directory=str(DIST), **k)

    def log_message(self, *args):
        pass

    def end_headers(self):
        """Ajoute à chaque page HTML sa politique de contenu (calculée une fois), et interdit la mise en cache."""
        chemin = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if chemin.endswith(".html"):
            fichier = DIST / chemin.lstrip("/")
            if fichier.is_file():
                if fichier not in self.politiques:
                    self.politiques[fichier] = politique(fichier.read_bytes())
                self.send_header("Content-Security-Policy", self.politiques[fichier])
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        """Sert les fichiers de dist/ ; répond « sans contenu » à la demande de favicon du navigateur."""
        if urllib.parse.urlsplit(self.path).path == "/favicon.ico":  # demandé par le navigateur en HTTP seulement
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def do_POST(self):
        """Reçoit un rapport de violation de la politique (/csp-rapport) et le note dans le fichier des rapports."""
        n = int(self.headers.get("Content-Length") or 0)
        corps = self.rfile.read(n).decode("utf-8", "replace")
        if self.path.startswith("/csp-rapport"):
            with _Gestion.verrou:
                open(self.server.rapports, "a", encoding="utf-8").write(corps + "\n")
        self.send_response(204)
        self.end_headers()


_Gestion.verrou = threading.Lock()


class ServeurCsp:
    def __init__(self, port=0):
        self.port = port

    def __enter__(self):
        """Démarre le serveur (port donné, ou libre) dans un fil de fond et rend son adresse de base."""
        _Gestion.politiques = {}
        self.s = ThreadingHTTPServer(("127.0.0.1", self.port), _Gestion)
        port = self.s.server_address[1]
        self.s.rapports = RAPPORTS if self.port == 8765 else SORTIES / f"csp-rapports-{port}.txt"
        SORTIES.mkdir(exist_ok=True)
        self.s.rapports.write_text("", encoding="utf-8")
        threading.Thread(target=self.s.serve_forever, daemon=True).start()
        return f"http://127.0.0.1:{port}"

    def __exit__(self, *args):
        self.s.shutdown()
        self.s.server_close()

    def rapports(self):
        """Les rapports de violation reçus jusqu'ici, un par ligne."""
        fichier = self.s.rapports
        return (
            [ligne for ligne in fichier.read_text(encoding="utf-8").splitlines() if ligne.strip()]
            if fichier.exists()
            else []
        )


if __name__ == "__main__":
    import time

    EVAL = True  # suite complète : seulement pour les attentes de Playwright (voir EVAL)
    with ServeurCsp(8765) as base:
        print(f"{base}/ (politique de l'application) — rapports : {RAPPORTS}", flush=True)
        while True:
            time.sleep(3600)
