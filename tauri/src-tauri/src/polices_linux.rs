//! Polices de caractères sous Linux : Glacis garde sa propre liste, à l'abri de celle que partagent les logiciels.
//! Sous Linux, « fontconfig » dresse la liste des polices de l'ordinateur et la garde dans un dossier commun à tous les
//! logiciels (~/.cache/fontconfig). Chrome 154 et ses cousins (Brave…) y ont écrit une liste d'un format plus récent
//! sous le nom de l'ancien. WebKitGTK, le moteur d'affichage de Glacis, y trouve alors des polices sans nom de famille
//! (sous Zorin OS et Ubuntu : OpenDyslexic au format web « .woff »), et tourne en rond sans rien dessiner : la fenêtre
//! reste blanche, quel que soit le réglage graphique (https://bugs.webkit.org/show_bug.cgi?id=325185).
//! Glacis écrit donc sa configuration de fontconfig, à employer avant d'ouvrir la fenêtre :
//!  · elle lit les mêmes dossiers de polices et les mêmes règles que le système ;
//!  · sa liste est dans un dossier à lui seul, qu'aucun autre logiciel ne remplit ;
//!  · elle écarte les polices au format web installées sur l'ordinateur : ce sont elles qui peuvent n'avoir aucun nom
//!    de famille. Celles de la page (Glacis Lecture, Marelle…) ne passent pas par cette liste : elles restent.
//! Ce module ne dépend d'aucune bibliothèque : ses tests se lancent seuls (rustc --test src/polices_linux.rs).

use std::{
    ffi::OsString,
    fs, io,
    path::{Path, PathBuf},
};

/// La configuration de Glacis. Les dossiers, les autres noms des familles courantes et les règles (/etc/fonts/conf.d)
/// sont ceux de /etc/fonts/fonts.conf ; ce fichier-là n'est pas inclus, car il ramènerait la liste commune.
const MODELE: &str = r#"<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<!-- Écrit par Glacis à chaque démarrage (tauri/src-tauri/src/polices_linux.rs) : une retouche serait perdue. -->
<fontconfig>
  <dir>/usr/share/fonts</dir>
  <dir>/usr/local/share/fonts</dir>
  <dir prefix="xdg">fonts</dir>
  <dir>~/.fonts</dir>
  <match target="pattern">
    <test qual="any" name="family"><string>mono</string></test>
    <edit name="family" mode="assign" binding="same"><string>monospace</string></edit>
  </match>
  <match target="pattern">
    <test qual="any" name="family"><string>sans serif</string></test>
    <edit name="family" mode="assign" binding="same"><string>sans-serif</string></edit>
  </match>
  <match target="pattern">
    <test qual="any" name="family"><string>sans</string></test>
    <edit name="family" mode="assign" binding="same"><string>sans-serif</string></edit>
  </match>
  <match target="pattern">
    <test qual="any" name="family"><string>system ui</string></test>
    <edit name="family" mode="assign" binding="same"><string>system-ui</string></edit>
  </match>
  <include ignore_missing="yes">/etc/fonts/conf.d</include>
  <cachedir>DOSSIER_DE_LA_LISTE</cachedir>
  <selectfont>
    <rejectfont><pattern><patelt name="fontwrapper"><string>WOFF</string></patelt></pattern></rejectfont>
    <rejectfont><pattern><patelt name="fontwrapper"><string>WOFF2</string></patelt></pattern></rejectfont>
  </selectfont>
</fontconfig>
"#;

/// Le dossier de Glacis pour ses polices, dans le cache du compte : `cache` (variable XDG_CACHE_HOME) s'il est donné par
/// un chemin complet, sinon « .cache » dans `maison` (variable HOME) ; rien si aucun des deux ne convient.
pub fn dossier_des_polices(cache: Option<OsString>, maison: Option<OsString>) -> Option<PathBuf> {
    let complet = |chemin: OsString| Some(PathBuf::from(chemin)).filter(|chemin| chemin.is_absolute());
    let racine = cache
        .and_then(complet)
        .or_else(|| Some(maison.and_then(complet)?.join(".cache")))?;
    Some(racine.join("fr.glacis-classe.glacis").join("polices"))
}

/// Le texte de la configuration, pour une liste gardée dans `dossier_de_la_liste` (« & », « < » et « > » d'un nom de
/// dossier y sont écrits à la façon du XML).
fn configuration(dossier_de_la_liste: &str) -> String {
    let protege = dossier_de_la_liste
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    MODELE.replace("DOSSIER_DE_LA_LISTE", &protege)
}

/// Écrit la configuration dans `dossier` (créé au besoin) et rend son chemin, à donner à fontconfig par la variable
/// FONTCONFIG_FILE. Un fichier déjà bon n'est pas réécrit ; un fichier retouché ou d'une autre version est remplacé.
pub fn preparer(dossier: &Path) -> io::Result<PathBuf> {
    let dossier_de_la_liste = dossier.join("liste");
    let chemin = dossier_de_la_liste
        .to_str()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "nom de dossier illisible"))?;
    let texte = configuration(chemin);
    fs::create_dir_all(&dossier_de_la_liste)?;
    let fichier = dossier.join("fonts.conf");
    if fs::read_to_string(&fichier).ok().as_deref() != Some(texte.as_str()) {
        fs::write(&fichier, texte)?;
    }
    Ok(fichier)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::Command;

    /// Un dossier neuf pour un essai ; son nom contient un « & » et une espace, comme un vrai dossier peut en avoir.
    fn dossier_d_essai(nom: &str) -> PathBuf {
        let dossier = std::env::temp_dir().join(format!("glacis polices & {nom} {}", std::process::id()));
        let _ = fs::remove_dir_all(&dossier);
        fs::create_dir_all(&dossier).unwrap();
        dossier
    }

    #[test]
    fn le_dossier_suit_le_cache_du_compte() {
        let dossier = dossier_des_polices(Some("/tmp/cache".into()), Some("/home/classe".into()));
        assert_eq!(
            dossier,
            Some(PathBuf::from("/tmp/cache/fr.glacis-classe.glacis/polices"))
        );
        // une variable absente ou un chemin incomplet : « .cache » du compte
        for cache in [None, Some("cache".into()), Some("".into())] {
            assert_eq!(
                dossier_des_polices(cache, Some("/home/classe".into())),
                Some(PathBuf::from("/home/classe/.cache/fr.glacis-classe.glacis/polices"))
            );
        }
        assert_eq!(dossier_des_polices(None, None), None);
    }

    #[test]
    fn la_liste_commune_n_est_jamais_lue() {
        let texte = configuration("/home/classe/liste");
        assert_eq!(texte.matches("<cachedir").count(), 1);
        assert!(texte.contains("<cachedir>/home/classe/liste</cachedir>"));
        assert!(!texte.contains("/etc/fonts/fonts.conf</include>"));
    }

    #[test]
    fn un_nom_de_dossier_ne_casse_pas_le_fichier() {
        assert!(configuration("/home/a & b <c>").contains("<cachedir>/home/a &amp; b &lt;c&gt;</cachedir>"));
    }

    #[test]
    fn le_fichier_est_repare_mais_pas_reecrit_pour_rien() {
        let dossier = dossier_d_essai("fichier");
        let fichier = preparer(&dossier).unwrap();
        let texte = fs::read_to_string(&fichier).unwrap();
        let date = fs::metadata(&fichier).unwrap().modified().unwrap();
        assert_eq!(preparer(&dossier).unwrap(), fichier);
        assert_eq!(fs::metadata(&fichier).unwrap().modified().unwrap(), date);
        fs::write(&fichier, "abîmé").unwrap();
        preparer(&dossier).unwrap();
        assert_eq!(fs::read_to_string(&fichier).unwrap(), texte);
        fs::remove_dir_all(&dossier).unwrap();
    }

    /// Les familles que le vrai fontconfig trouve avec cette configuration, `polices` étant le dossier de polices du
    /// compte ; rien si la commande fc-list n'est pas installée.
    fn familles(configuration: &Path, compte: &Path) -> Option<String> {
        let sortie = Command::new("fc-list")
            .args([":", "family"])
            .env("FONTCONFIG_FILE", configuration)
            .env("XDG_DATA_HOME", compte)
            .output()
            .ok()?;
        assert_eq!(
            String::from_utf8_lossy(&sortie.stderr),
            "",
            "fontconfig refuse le fichier"
        );
        Some(String::from_utf8_lossy(&sortie.stdout).into_owned())
    }

    #[test]
    fn fontconfig_ecarte_les_polices_au_format_web() {
        let compte = dossier_d_essai("fontconfig");
        fs::create_dir_all(compte.join("fonts")).unwrap();
        let marelle = include_bytes!("../../../vendor/polices/Marelle-Regular.woff");
        fs::write(compte.join("fonts/Marelle-Regular.woff"), marelle).unwrap();
        let fichier = preparer(&compte).unwrap();
        // la même configuration sans l'exclusion : elle doit voir Marelle, sinon cet essai ne prouverait rien
        let sans_exclusion = compte.join("sans-exclusion.conf");
        let texte = fs::read_to_string(&fichier)
            .unwrap()
            .replace("rejectfont", "acceptfont");
        fs::write(&sans_exclusion, texte).unwrap();
        if let Some(temoin) = familles(&sans_exclusion, &compte) {
            // « fontwrapper » n'existe pas dans les fontconfig d'avant 2.14 (Ubuntu 22.04) : rien n'y est écarté
            assert!(temoin.contains("Marelle"));
            let reponse = familles(&fichier, &compte).unwrap();
            assert!(!reponse.contains("Marelle") || !fontconfig_connait_l_enveloppe(&sans_exclusion, &compte));
            assert!(
                fs::read_dir(compte.join("liste")).unwrap().count() > 0,
                "liste non gardée"
            );
        }
        fs::remove_dir_all(&compte).unwrap();
    }

    /// Ce fontconfig sait-il dire sous quelle enveloppe (SFNT, WOFF, WOFF2) une police est rangée ?
    fn fontconfig_connait_l_enveloppe(configuration: &Path, compte: &Path) -> bool {
        let sortie = Command::new("fc-list")
            .args(["-f", "%{fontwrapper}", "Marelle"])
            .env("FONTCONFIG_FILE", configuration)
            .env("XDG_DATA_HOME", compte)
            .output()
            .unwrap();
        !sortie.stdout.is_empty()
    }
}
