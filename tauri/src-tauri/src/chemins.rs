//! Chemins permis aux commandes de fichiers (lot B de l'audit de sécurité, 13 novembre 2026).
//!
//! La page ne peut lire, écrire, lister ou supprimer que DANS le dossier « Glacis » retenu par l'application
//! (choisi dans la fenêtre de Windows). Même si un fichier piégé arrivait à exécuter du code dans la page, il ne
//! pourrait rien toucher d'autre sur l'ordinateur.
//!
//! Deux contrôles :
//!  1. sur le texte du chemin : absolu, sans « .. » (un « . » au milieu est sans effet), sans « : » après le lecteur (flux cachés de Windows),
//!     et commençant par le dossier retenu (sans tenir compte des majuscules sous Windows) ;
//!  2. sur le disque : le plus proche parent existant, une fois les liens résolus, reste dans le dossier retenu
//!     (un lien ou une jonction qui mènerait ailleurs est refusé, de même qu'un lien cassé, dont la cible ne peut
//!     pas être vérifiée). Si le système de fichiers ne sait pas résoudre le dossier retenu lui-même (certains
//!     lecteurs réseau ou virtuels), le contrôle 1 suffit.
//!
//! Module sans dépendance : testé seul par `rustc --test src/chemins.rs` (voir tauri/LISEZ-MOI.md).

use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

/// Les morceaux d'un chemin absolu, comparables entre eux ; erreur s'il n'est pas absolu ou s'il contient « .. »
/// (un « . » au milieu est retiré par Rust lui-même, comme par Windows).
fn morceaux(p: &Path) -> Result<Vec<String>, String> {
    if !p.is_absolute() {
        return Err("chemin refusé : il doit être complet".into());
    }
    let mut v = Vec::new();
    for c in p.components() {
        match c {
            Component::Prefix(x) => v.push(comparable(&x.as_os_str().to_string_lossy())),
            Component::RootDir => v.push("/".into()),
            Component::Normal(x) => {
                let s = x.to_string_lossy();
                if cfg!(windows) && s.contains(':') {
                    return Err("chemin refusé : « : » interdit dans un nom".into());
                }
                v.push(comparable(&s));
            }
            Component::CurDir | Component::ParentDir => return Err("chemin refusé : « . » ou « .. »".into()),
        }
    }
    Ok(v)
}

/// Sous Windows, les noms ne tiennent pas compte des majuscules ; ailleurs, si.
fn comparable(s: &str) -> String {
    if cfg!(windows) {
        s.to_lowercase()
    } else {
        s.to_string()
    }
}

/// Le chemin `cible` est-il le dossier `racine` lui-même ? (comparaison du texte, après contrôle)
pub fn est_racine(racine: &Path, cible: &Path) -> bool {
    matches!((morceaux(racine), morceaux(cible)), (Ok(a), Ok(b)) if a == b)
}

/// Le plus proche parent existant (ou la cible elle-même), sans sortir au-dessus de la racine du disque.
fn parent_existant(p: &Path) -> Option<&Path> {
    let mut q = Some(p);
    while let Some(x) = q {
        if fs::symlink_metadata(x).is_ok() {
            return Some(x);
        }
        q = x.parent();
    }
    None
}

/// Rend `cible` si elle est dans `racine` (ou est `racine`), sinon une erreur. `racine` doit exister.
pub fn dans_racine(racine: &Path, cible: &Path) -> Result<PathBuf, String> {
    let r = morceaux(racine)?;
    let c = morceaux(cible)?;
    if c.len() < r.len() || c[..r.len()] != r[..] {
        return Err("chemin refusé : hors du dossier « Glacis »".into());
    }
    if !racine.is_dir() {
        return Err("dossier « Glacis » introuvable".into());
    }
    if let Ok(vraie) = fs::canonicalize(racine) {
        if let Some(p) = parent_existant(cible) {
            // Le dossier se résout mais pas ce chemin, qui existe pourtant : c'est un lien cassé (ou une boucle de
            // liens). Écrire au travers créerait sa cible, peut-être hors du dossier : refusé.
            let vrai = fs::canonicalize(p)
                .map_err(|_| String::from("chemin refusé : un lien cassé dans le dossier « Glacis »"))?;
            if !vrai.starts_with(&vraie) {
                return Err("chemin refusé : un lien mène hors du dossier « Glacis »".into());
            }
        }
    }
    Ok(cible.to_path_buf())
}

/// Numéro de version façon « versionnage sémantique » (build/numeros.py) : nombres, et un suffixe
/// de pré-version pour les essais (« 6.0.0-beta.3 » → n = [6, 0, 0], pre = ["beta", "3"]).
/// Même ordre que MiseAJour.comparer (page) et build/numeros.py : 5.2.51 < 6.0.0-beta.2 < 6.0.0-beta.10 < 6.0.0-rc.1 < 6.0.0.
#[derive(Debug, Default, PartialEq, Eq, Clone)]
pub struct Numero {
    pub n: Vec<u64>,
    pub pre: Vec<String>,
}

impl std::fmt::Display for Numero {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let n = self.n.iter().map(|x| x.to_string()).collect::<Vec<_>>().join(".");
        if self.pre.is_empty() {
            write!(f, "{n}")
        } else {
            write!(f, "{n}-{}", self.pre.join("."))
        }
    }
}

/// Version d'un installateur, lue dans le nom de fichier du commentaire signé
/// (« timestamp:…\tfile:Glacis_5.2.33_x64-setup-essai.exe », « …file:Glacis_6.0.0-beta.1_x64-setup-essai.exe »).
/// Seul un installateur de Glacis (« Glacis_… ») est accepté : la clé de signature étant aussi celle de l'ancienne
/// application « Ma classe », un de ses installateurs, pourtant bien signé, est refusé.
pub fn version_signee(commentaire: &str) -> Option<Numero> {
    let fichier = commentaire.split('\t').find_map(|x| x.strip_prefix("file:"))?;
    if !fichier.starts_with("Glacis_") {
        return None;
    }
    fichier.split('_').find_map(|x| {
        if x.contains('.') && x.starts_with(|c: char| c.is_ascii_digit()) {
            numeros(x)
        } else {
            None
        }
    })
}

/// Format d'installation d'un paquet de Glacis, d'après le nom du fichier signé : « nsis » (installateur Windows
/// « …_x64-setup….exe »), « deb » (paquet Debian, Ubuntu, Zorin OS : « …_amd64.deb ») ou « appimage » (fichier unique
/// pour toutes les distributions Linux : « …_amd64.AppImage »). Une signature valide ne suffit pas : l'application
/// n'installe que le format sous lequel elle a elle-même été installée (application Linux, 29 novembre 2026).
pub fn format_signe(commentaire: &str) -> Option<&'static str> {
    let fichier = commentaire.split('\t').find_map(|x| x.strip_prefix("file:"))?;
    if !fichier.starts_with("Glacis_") {
        return None;
    }
    if fichier.ends_with(".exe") && fichier.contains("_x64-setup") {
        Some("nsis")
    } else if fichier.ends_with(".deb") {
        Some("deb")
    } else if fichier.ends_with(".AppImage") {
        Some("appimage")
    } else {
        None
    }
}

/// « 5.2.33 » → [5, 2, 33] ; « 6.0.0-beta.3 » → [6, 0, 0] et ["beta", "3"] ; un numéro de build (« +42 ») est ignoré.
pub fn numeros(v: &str) -> Option<Numero> {
    let v = v.trim().split('+').next()?;
    let (base, pre) = match v.split_once('-') {
        Some((b, p)) => (b, Some(p)),
        None => (v, None),
    };
    let n = base
        .split('.')
        .map(|x| x.parse::<u64>().ok())
        .collect::<Option<Vec<_>>>()?;
    let pre = match pre {
        None => vec![],
        Some(p) => {
            let p: Vec<String> = p.split('.').map(String::from).collect();
            if p.iter()
                .any(|x| x.is_empty() || !x.chars().all(|c| c.is_ascii_alphanumeric()))
            {
                return None;
            }
            p
        }
    };
    Some(Numero { n, pre })
}

/// a est-elle plus ancienne que b ? Nombre par nombre (5.2.10 > 5.2.9, 5.2 = 5.2.0), puis une pré-version passe
/// avant sa version finale, et les pré-versions se comparent morceau par morceau (nombres entre eux, sinon texte).
pub fn plus_ancienne(a: &Numero, b: &Numero) -> bool {
    use std::cmp::Ordering::*;
    let len = a.n.len().max(b.n.len());
    for i in 0..len {
        let (x, y) = (a.n.get(i).copied().unwrap_or(0), b.n.get(i).copied().unwrap_or(0));
        if x != y {
            return x < y;
        }
    }
    match (a.pre.is_empty(), b.pre.is_empty()) {
        (true, _) => return false,
        (false, true) => return true,
        _ => {}
    }
    for i in 0..a.pre.len().max(b.pre.len()) {
        let (p, q) = match (a.pre.get(i), b.pre.get(i)) {
            (None, _) => return true,
            (_, None) => return false,
            (Some(p), Some(q)) => (p, q),
        };
        let o = match (p.parse::<u64>(), q.parse::<u64>()) {
            (Ok(x), Ok(y)) => x.cmp(&y),
            (Ok(_), Err(_)) => Less,
            (Err(_), Ok(_)) => Greater,
            _ => p.cmp(q),
        };
        if o != Equal {
            return o == Less;
        }
    }
    false
}

/// « E: » seul (la page retire la barre finale : dossier retenu à la racine d'une clé USB) vaut « E:/ » ;
/// tout autre chemin reste tel quel.
pub fn avec_barre_de_lecteur(chemin: &str) -> String {
    let lecteur = chemin.len() == 2 && chemin.ends_with(':') && chemin.as_bytes()[0].is_ascii_alphabetic();
    if lecteur {
        format!("{chemin}/")
    } else {
        chemin.to_string()
    }
}

/// Numéro de version d'un installateur que la page annonce : chiffres et points, et un suffixe d'essai
/// (« 6.0.0-beta.3 ») ; rien qui puisse sortir du dossier temporaire dont il sert à nommer le fichier.
pub fn version_installable(version: &str) -> bool {
    numeros(version).is_some()
        && version
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
}

/// Le fichier temporaire d'une écriture : « .notes.json.ecriture » à côté de « notes.json », dans le même dossier
/// (le remplacement final n'est alors qu'un renommage, sans copie). Le nom est assemblé tel quel, sans passer par du
/// texte : deux fichiers différents n'ont jamais le même temporaire. Rien si `cible` n'a pas de nom de fichier.
pub fn chemin_temporaire(cible: &Path) -> Option<PathBuf> {
    let nom = cible.file_name()?;
    let mut nom_temporaire = std::ffi::OsString::from(".");
    nom_temporaire.push(nom);
    nom_temporaire.push(".ecriture");
    Some(cible.with_file_name(nom_temporaire))
}

/// Ce que le disque dit de `cible`, un chemin du dossier `racine` : rien s'il n'y a rien là (ou si rien ne peut y être :
/// nom impossible, fichier à la place d'un dossier du chemin, chemin hors du dossier), une erreur s'il ne répond pas. Les
/// deux ne se confondent jamais : la page crée ce qui manque, elle attend ce qui ne répond pas (Nuage arrêté, clé
/// retirée avec tout le dossier, fichier tenu).
pub fn nature(racine: &Path, cible: &Path) -> Result<Option<fs::Metadata>, String> {
    let chemin = match dans_racine(racine, cible) {
        Ok(chemin) => chemin,
        Err(_) if racine.is_dir() => return Ok(None),
        Err(refus) => return Err(refus),
    };
    rien_ou_erreur(fs::metadata(chemin))
}

/// La réponse du disque : ce qu'il a trouvé, rien, ou une erreur.
fn rien_ou_erreur<T>(reponse: io::Result<T>) -> Result<Option<T>, String> {
    match reponse {
        Ok(trouve) => Ok(Some(trouve)),
        Err(refus) if rien_a_cet_endroit(refus.kind()) => Ok(None),
        Err(refus) => Err(refus.to_string()),
    }
}

fn rien_a_cet_endroit(refus: io::ErrorKind) -> bool {
    matches!(
        refus,
        io::ErrorKind::NotFound | io::ErrorKind::NotADirectory | io::ErrorKind::InvalidFilename
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(nom: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("gl-chemins-{}-{}", nom, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("Glacis/reglages")).unwrap();
        fs::create_dir_all(d.join("ailleurs")).unwrap();
        fs::write(d.join("ailleurs/secret.txt"), "x").unwrap();
        d
    }

    #[test]
    fn dedans_et_dehors() {
        let d = tmp("base");
        let r = d.join("Glacis");
        assert!(dans_racine(&r, &r).is_ok(), "la racine elle-même");
        assert!(
            dans_racine(&r, &r.join("reglages/preferences.json")).is_ok(),
            "fichier à créer"
        );
        assert!(
            dans_racine(&r, &r.join("nouveau/sous/dossier/x.json")).is_ok(),
            "dossiers à créer"
        );
        assert!(dans_racine(&r, &d.join("ailleurs/secret.txt")).is_err(), "voisin");
        assert!(
            dans_racine(&r, &d.join("Glacis/../ailleurs/secret.txt")).is_err(),
            "remontée « .. »"
        );
        assert!(
            dans_racine(&r, &d.join("Glacis/./reglages")).is_ok(),
            "« . » au milieu : sans effet (Rust et Windows l'ignorent)"
        );
        assert!(
            dans_racine(&r, &d.join("Glacis 2/x")).is_err(),
            "nom qui commence pareil"
        );
        assert!(dans_racine(&r, &d).is_err(), "parent");
        assert!(dans_racine(&r, Path::new("reglages/x.json")).is_err(), "chemin relatif");
        assert!(dans_racine(&r, Path::new("/etc/passwd")).is_err(), "système");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn racine_absente() {
        let d = tmp("absente");
        let r = d.join("Pas là");
        assert!(dans_racine(&r, &r).is_err(), "jamais recréée vide");
        assert!(dans_racine(&r, &r.join("reglages")).is_err());
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn racine_et_separateurs() {
        let d = tmp("racine");
        let r = d.join("Glacis");
        assert!(est_racine(&r, &r));
        assert!(!est_racine(&r, &r.join("reglages")));
        let texte = format!("{}/reglages/x.json", r.to_string_lossy());
        assert!(dans_racine(&r, Path::new(&texte)).is_ok(), "barres obliques de la page");
        let _ = fs::remove_dir_all(&d);
    }

    #[cfg(unix)]
    #[test]
    fn lien_vers_ailleurs() {
        let d = tmp("lien");
        let r = d.join("Glacis");
        std::os::unix::fs::symlink(d.join("ailleurs"), r.join("raccourci")).unwrap();
        assert!(
            dans_racine(&r, &r.join("raccourci/secret.txt")).is_err(),
            "lien vers un fichier existant"
        );
        assert!(
            dans_racine(&r, &r.join("raccourci/nouveau.txt")).is_err(),
            "lien vers un dossier, fichier à créer"
        );
        std::os::unix::fs::symlink(r.join("reglages"), r.join("interne")).unwrap();
        assert!(
            dans_racine(&r, &r.join("interne/x.json")).is_ok(),
            "lien qui reste dedans"
        );
        let _ = fs::remove_dir_all(&d);
    }

    /// Un lien cassé (sa cible n'existe pas encore) ne se résout pas : écrire au travers créerait sa cible,
    /// peut-être hors du dossier. Il est donc refusé, comme un lien qui mène ailleurs.
    #[cfg(unix)]
    #[test]
    fn lien_casse() {
        let d = tmp("casse");
        let r = d.join("Glacis");
        std::os::unix::fs::symlink(d.join("ailleurs/nouveau.txt"), r.join("piege.json")).unwrap();
        assert!(
            dans_racine(&r, &r.join("piege.json")).is_err(),
            "lien cassé vers un fichier à créer dehors"
        );
        std::os::unix::fs::symlink(d.join("absent"), r.join("trou")).unwrap();
        assert!(
            dans_racine(&r, &r.join("trou/x.json")).is_err(),
            "lien cassé vers un dossier absent"
        );
        std::os::unix::fs::symlink(r.join("pas-encore"), r.join("interne-casse")).unwrap();
        assert!(
            dans_racine(&r, &r.join("interne-casse")).is_err(),
            "lien cassé, même vers dedans : sa cible ne peut pas être vérifiée"
        );
        assert!(
            dans_racine(&r, &r.join("reglages/nouveau.json")).is_ok(),
            "fichier ordinaire à créer : toujours permis"
        );
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn versions() {
        let v = |s: &str| numeros(s).unwrap();
        assert_eq!(
            version_signee("timestamp:1731500000\tfile:Glacis_5.2.33_x64-setup-essai.exe"),
            Some(v("5.2.33"))
        );
        assert_eq!(
            version_signee("timestamp:1731500000\tfile:Glacis_5.2.0_x64-setup.exe"),
            Some(v("5.2.0"))
        );
        assert_eq!(
            version_signee("timestamp:1731500000\tfile:Glacis_6.0.0-beta.1_x64-setup-essai.exe"),
            Some(v("6.0.0-beta.1"))
        );
        assert_eq!(
            version_signee("timestamp:1731500000\tfile:Ma-classe_6.0.0_x64-setup.exe"),
            None,
            "installateur de l'ancienne application"
        );
        assert_eq!(version_signee("timestamp:1731500000"), None);
        assert_eq!(numeros("5.2.33").map(|x| x.n), Some(vec![5, 2, 33]));
        assert_eq!(
            numeros("6.0.0-beta.3").map(|x| (x.n, x.pre)),
            Some((vec![6, 0, 0], vec!["beta".to_string(), "3".to_string()]))
        );
        assert_eq!(numeros("6.0.0-beta.3").unwrap().to_string(), "6.0.0-beta.3");
        assert_eq!(numeros("6.0.0-"), None);
        assert_eq!(numeros("6.0.0-be/ta"), None);
        assert!(plus_ancienne(&v("5.2.9"), &v("5.2.10")));
        assert!(!plus_ancienne(&v("5.2.33"), &v("5.2.33")));
        assert!(!plus_ancienne(&v("5.3"), &v("5.2.33")));
        assert!(plus_ancienne(&v("5.2"), &v("5.2.1")));
        // pré-versions : 5.2.51 < 6.0.0-beta.2 < 6.0.0-beta.10 < 6.0.0-rc.1 < 6.0.0 < 6.0.1 < 6.1.0-beta.1
        let ordre = [
            "5.2.51",
            "6.0.0-beta.2",
            "6.0.0-beta.10",
            "6.0.0-rc.1",
            "6.0.0",
            "6.0.1",
            "6.1.0-beta.1",
        ];
        for (i, a) in ordre.iter().enumerate() {
            for (j, b) in ordre.iter().enumerate() {
                assert_eq!(plus_ancienne(&v(a), &v(b)), i < j, "{a} / {b}");
            }
        }
        assert!(plus_ancienne(&v("6.0.0-beta"), &v("6.0.0-beta.1")));
        assert!(!plus_ancienne(&v("6.0"), &v("6.0.0")));
    }

    #[test]
    fn lecteur_seul_recoit_sa_barre() {
        assert_eq!(avec_barre_de_lecteur("E:"), "E:/");
        assert_eq!(avec_barre_de_lecteur("c:"), "c:/");
        // tout le reste est rendu tel quel
        assert_eq!(avec_barre_de_lecteur("E:/Glacis"), "E:/Glacis");
        assert_eq!(avec_barre_de_lecteur("E:/"), "E:/");
        assert_eq!(avec_barre_de_lecteur("1:"), "1:");
        assert_eq!(avec_barre_de_lecteur("ab"), "ab");
        assert_eq!(avec_barre_de_lecteur(""), "");
        assert_eq!(avec_barre_de_lecteur(":"), ":");
    }

    #[test]
    fn formats_de_paquet() {
        let c = |f: &str| format!("timestamp:1764000000\tfile:{f}");
        assert_eq!(format_signe(&c("Glacis_6.0.0_x64-setup.exe")), Some("nsis"));
        assert_eq!(
            format_signe(&c("Glacis_6.0.0-beta.3_x64-setup-essai.exe")),
            Some("nsis")
        );
        assert_eq!(format_signe(&c("Glacis_6.0.0_amd64.deb")), Some("deb"));
        assert_eq!(format_signe(&c("Glacis_6.0.0-beta.3_amd64-essai.deb")), Some("deb"));
        assert_eq!(format_signe(&c("Glacis_6.0.0_amd64.AppImage")), Some("appimage"));
        // la version se lit de la même façon quel que soit le format
        let v = version_signee(&c("Glacis_6.0.0-beta.3_amd64.AppImage")).unwrap();
        assert_eq!(v.to_string(), "6.0.0-beta.3");
        // autre application, format inconnu, commentaire sans fichier : rien
        assert_eq!(format_signe(&c("Ma.classe_5.2.0_amd64.deb")), None);
        assert_eq!(format_signe(&c("Glacis_6.0.0_amd64.rpm")), None);
        assert_eq!(format_signe(&c("Glacis_6.0.0.exe")), None);
        assert_eq!(format_signe("timestamp:1764000000"), None);
    }

    #[test]
    fn versions_d_installateur_acceptees() {
        assert!(version_installable("5.2.33"));
        assert!(version_installable("6.0.0"));
        assert!(version_installable("6.0.0-beta.3"));
    }

    #[test]
    fn versions_d_installateur_refusees() {
        assert!(!version_installable(""));
        assert!(!version_installable("beta"));
        assert!(!version_installable("../6.0.0"));
        assert!(!version_installable("6.0.0/../../x"));
        assert!(!version_installable("6.0.0\\x"));
        assert!(!version_installable("6.0.0 "));
        assert!(!version_installable("6.0.0;calc"));
    }

    #[test]
    fn absent_n_est_pas_illisible() {
        let d = tmp("nature");
        fs::create_dir_all(&d).unwrap();
        fs::write(d.join("notes.json"), "douze").unwrap();
        assert_eq!(nature(&d, &d.join("notes.json")).unwrap().unwrap().len(), 5);
        assert!(nature(&d, &d).unwrap().unwrap().is_dir());
        assert!(nature(&d, &d.join("absent.json")).unwrap().is_none());
        assert!(nature(&d, &d.join("notes.json/dedans")).unwrap().is_none());
        assert!(nature(&d, &std::env::temp_dir()).unwrap().is_none(), "hors du dossier");
        let nom_trop_long = "a".repeat(300);
        assert!(nature(&d, &d.join(nom_trop_long)).unwrap().is_none(), "nom impossible");
        for panne in [
            io::ErrorKind::PermissionDenied,
            io::ErrorKind::TimedOut,
            io::ErrorKind::Other,
        ] {
            assert!(rien_ou_erreur::<()>(Err(io::Error::from(panne))).is_err(), "{panne:?}");
        }
        let _ = fs::remove_dir_all(&d);
    }

    /// Clé USB retirée, Nuage arrêté : tout le dossier est parti, chaque fichier ne doit pas passer pour absent.
    #[test]
    fn dossier_parti_est_une_erreur() {
        let d = tmp("parti");
        fs::remove_dir_all(&d).unwrap();
        assert!(nature(&d, &d.join("reglages/eleves.json")).is_err());
        assert!(nature(&d, &d).is_err());
    }

    #[test]
    fn temporaire_a_cote_du_fichier() {
        let d = tmp("temporaire");
        let r = d.join("Glacis");
        assert_eq!(
            chemin_temporaire(&r.join("reglages/preferences.json")),
            Some(r.join("reglages/.preferences.json.ecriture"))
        );
        // même dossier que le fichier : le temporaire est dans le dossier « Glacis » dès que le fichier y est
        let cible = r.join("eleves/classe.json");
        assert_eq!(chemin_temporaire(&cible).unwrap().parent(), cible.parent());
        assert!(dans_racine(&r, &chemin_temporaire(&r.join("x.json")).unwrap()).is_ok());
        // deux fichiers différents, deux temporaires différents
        assert_ne!(
            chemin_temporaire(Path::new("/Glacis/a.json")),
            chemin_temporaire(Path::new("/Glacis/b.json"))
        );
        assert_ne!(
            chemin_temporaire(Path::new("/Glacis/a.json")),
            chemin_temporaire(Path::new("/Glacis/.a.json"))
        );
        // sans nom de fichier : rien
        assert_eq!(chemin_temporaire(Path::new("/")), None);
        assert_eq!(chemin_temporaire(Path::new("")), None);
        let _ = fs::remove_dir_all(&d);
    }
}
