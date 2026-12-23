//! Remplacement d'un fichier par sa copie toute neuve, avec de nouveaux essais.
//! Sous Windows, un antivirus qui examine le fichier, ou Nuage (OneDrive) qui le synchronise, le tient ouvert un court
//! instant : le remplacement (`fs::rename`) est alors refusé. Ce refus ne dure presque jamais : on attend un peu et on
//! réessaie, trois fois (100, 300 puis 900 ms), avant le secours de `ecrire` (lib.rs), qui écrit directement dans le
//! fichier. Le secours marche aussi, mais un fichier écrit directement peut rester à moitié écrit si l'ordinateur
//! s'éteint pendant l'écriture : les nouveaux essais évitent d'en arriver là.
//! La copie toute neuve est écrite par `ecrire_temporaire`, qui n'écrit jamais au travers d'un lien : un lien posé à
//! la place du temporaire (son nom est connu d'avance) ferait sinon écrire hors du dossier « Glacis ».

use std::{
    fs,
    io::{self, Write},
    path::Path,
    thread,
    time::Duration,
};

/// Les attentes avant chaque nouvel essai, en millisecondes (1,3 s au plus en tout).
pub const ATTENTES_MS: [u64; 3] = [100, 300, 900];

/// Écrit `octets` dans le fichier `temporaire`, créé tout neuf. Ce qui porte déjà ce nom (reste d'une écriture
/// interrompue, ou lien posé là) est d'abord retiré, puis le fichier est créé « en exclusivité » : la création est
/// refusée si quelque chose porte encore ce nom, lien compris, et le système ne suit jamais un lien à cette étape.
/// Un dossier de ce nom, ou un lien que le système refuse de retirer, n'est pas touché : l'erreur remonte.
pub fn ecrire_temporaire(temporaire: &Path, octets: &[u8]) -> io::Result<()> {
    let deja_la = fs::symlink_metadata(temporaire);
    if deja_la.is_ok_and(|nature| !nature.is_dir()) {
        // retire le lien lui-même, jamais sa cible ; un échec ici est rattrapé par la création exclusive
        let _ = fs::remove_file(temporaire);
    }
    let mut fichier = fs::OpenOptions::new().write(true).create_new(true).open(temporaire)?;
    fichier.write_all(octets)
}

/// Remplace `cible` par `temporaire` ; en cas de refus, attend et réessaie (ATTENTES_MS).
/// Rend l'erreur du dernier essai si aucun n'a réussi.
pub fn remplacer(temporaire: &Path, cible: &Path) -> io::Result<()> {
    essayer_plusieurs_fois(|| std::fs::rename(temporaire, cible), &ATTENTES_MS, thread::sleep)
}

/// Fait `action`, puis, tant qu'elle échoue, attend la durée suivante de `attentes_ms` (par `dormir`) et la refait.
/// `dormir` est donné en paramètre pour que les tests puissent compter les attentes sans attendre vraiment.
fn essayer_plusieurs_fois<T>(
    mut action: impl FnMut() -> io::Result<T>,
    attentes_ms: &[u64],
    mut dormir: impl FnMut(Duration),
) -> io::Result<T> {
    let mut resultat = action();
    for attente in attentes_ms {
        if resultat.is_ok() {
            break;
        }
        dormir(Duration::from_millis(*attente));
        resultat = action();
    }
    resultat
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{cell::Cell, fs, path::PathBuf};

    /// Une action qui échoue `refus` fois, puis réussit ; rend aussi le nombre d'appels.
    fn refusee(refus: u32, appels: &Cell<u32>) -> impl FnMut() -> io::Result<u32> + '_ {
        move || {
            appels.set(appels.get() + 1);
            if appels.get() <= refus {
                Err(io::Error::new(io::ErrorKind::PermissionDenied, "fichier tenu"))
            } else {
                Ok(appels.get())
            }
        }
    }

    #[test]
    fn reussite_du_premier_coup_sans_attente() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(0, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert_eq!(r.unwrap(), 1);
        assert!(attentes.is_empty(), "aucune attente quand le premier essai réussit");
    }

    #[test]
    fn refus_passager_rattrape() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(2, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert_eq!(r.unwrap(), 3, "réussi au troisième essai");
        assert_eq!(attentes, vec![Duration::from_millis(100), Duration::from_millis(300)]);
    }

    #[test]
    fn refus_qui_dure_trois_nouveaux_essais_puis_erreur() {
        let appels = Cell::new(0);
        let mut attentes = vec![];
        let r = essayer_plusieurs_fois(refusee(10, &appels), &ATTENTES_MS, |d| attentes.push(d));
        assert!(r.is_err(), "l'erreur du dernier essai remonte (secours de ecrire)");
        assert_eq!(appels.get(), 4, "un essai et trois nouveaux essais");
        assert_eq!(
            attentes,
            vec![
                Duration::from_millis(100),
                Duration::from_millis(300),
                Duration::from_millis(900)
            ]
        );
    }

    fn dossier(nom: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("gl-ecriture-{}-{}", nom, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn remplace_un_vrai_fichier() {
        let d = dossier("vrai");
        let (temporaire, cible) = (d.join(".notes.json.ecriture"), d.join("notes.json"));
        fs::write(&cible, "ancien").unwrap();
        fs::write(&temporaire, "nouveau").unwrap();
        remplacer(&temporaire, &cible).unwrap();
        assert_eq!(fs::read_to_string(&cible).unwrap(), "nouveau");
        assert!(!temporaire.exists(), "la copie temporaire a pris la place du fichier");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn temporaire_tout_neuf() {
        let d = dossier("neuf");
        let temporaire = d.join(".notes.json.ecriture");
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn reste_d_une_ecriture_interrompue_remplace() {
        let d = dossier("reste");
        let temporaire = d.join(".notes.json.ecriture");
        fs::write(&temporaire, "reste plus long que le nouveau contenu").unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un lien posé à la place du temporaire, vers un fichier hors du dossier : le fichier du dehors reste intact,
    /// le lien est remplacé par un vrai fichier.
    #[cfg(unix)]
    #[test]
    fn lien_a_la_place_du_temporaire() {
        let d = dossier("lien");
        let dehors = d.join("dehors.txt");
        fs::write(&dehors, "à ne pas toucher").unwrap();
        let temporaire = d.join(".notes.json.ecriture");
        std::os::unix::fs::symlink(&dehors, &temporaire).unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&dehors).unwrap(), "à ne pas toucher");
        assert!(!fs::symlink_metadata(&temporaire).unwrap().file_type().is_symlink());
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un lien cassé (vers un fichier qui n'existe pas encore, dehors) : rien n'est créé au bout du lien.
    #[cfg(unix)]
    #[test]
    fn lien_casse_a_la_place_du_temporaire() {
        let d = dossier("casse");
        let dehors = d.join("cree-dehors.txt");
        let temporaire = d.join(".notes.json.ecriture");
        std::os::unix::fs::symlink(&dehors, &temporaire).unwrap();
        ecrire_temporaire(&temporaire, b"nouveau").unwrap();
        assert!(!dehors.exists(), "aucun fichier créé au bout du lien");
        assert_eq!(fs::read_to_string(&temporaire).unwrap(), "nouveau");
        let _ = fs::remove_dir_all(&d);
    }

    /// Un dossier qui porte le nom du temporaire n'est pas vidé : l'écriture est refusée, le fichier visé reste tel quel.
    #[test]
    fn dossier_a_la_place_du_temporaire() {
        let d = dossier("dossier");
        let temporaire = d.join(".notes.json.ecriture");
        fs::create_dir_all(temporaire.join("dedans")).unwrap();
        assert!(ecrire_temporaire(&temporaire, b"nouveau").is_err());
        assert!(temporaire.join("dedans").is_dir(), "le dossier et son contenu restent");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn copie_absente_erreur_apres_les_essais() {
        let d = dossier("absente");
        let r = remplacer(&d.join("pas-la"), &d.join("notes.json"));
        assert!(r.is_err());
        let _ = fs::remove_dir_all(&d);
    }
}
