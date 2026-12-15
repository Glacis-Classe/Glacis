//! Remplacement d'un fichier par sa copie toute neuve, avec de nouveaux essais.
//! Sous Windows, un antivirus qui examine le fichier, ou Nuage (OneDrive) qui le synchronise, le tient ouvert un court
//! instant : le remplacement (`fs::rename`) est alors refusé. Ce refus ne dure presque jamais : on attend un peu et on
//! réessaie, trois fois (100, 300 puis 900 ms), avant le secours de `ecrire` (lib.rs), qui écrit directement dans le
//! fichier. Le secours marche aussi, mais un fichier écrit directement peut rester à moitié écrit si l'ordinateur
//! s'éteint pendant l'écriture : les nouveaux essais évitent d'en arriver là.

use std::{io, path::Path, thread, time::Duration};

/// Les attentes avant chaque nouvel essai, en millisecondes (1,3 s au plus en tout).
pub const ATTENTES_MS: [u64; 3] = [100, 300, 900];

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
    fn copie_absente_erreur_apres_les_essais() {
        let d = dossier("absente");
        let r = remplacer(&d.join("pas-la"), &d.join("notes.json"));
        assert!(r.is_err());
        let _ = fs::remove_dir_all(&d);
    }
}
