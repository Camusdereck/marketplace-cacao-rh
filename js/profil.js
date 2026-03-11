const clientSupabase = window.supabase;

document.addEventListener('DOMContentLoaded', chargerDonneesProfil);

async function chargerDonneesProfil() {
    const { data: { session }, error: sessionError } = await clientSupabase.auth.getSession();

    if (!session || sessionError) {
        window.location.href = 'login.html';
        return;
    }

    try {
        const { data: profile, error: profileError } = await clientSupabase
            .from('profiles')
            .select('nom, prenom, telephone, avatar_url')
            .eq('id', session.user.id)
            .single();

        if (profileError) throw profileError;

        if (profile) {
            const champNom = document.getElementById('edit-nom');
            const champPrenom = document.getElementById('edit-prenom');
            const champTel = document.getElementById('edit-tel');
            const previewImage = document.getElementById('profil-avatar-preview');
            
            if (champNom) champNom.value = profile.nom || '';
            if (champPrenom) champPrenom.value = profile.prenom || '';
            if (champTel) champTel.value = profile.telephone || '';

            if (previewImage && profile.avatar_url) {
                previewImage.src = profile.avatar_url;
            }
        }
    } catch (erreur) {
        console.error(erreur.message);
    }
}

const formulaireProfil = document.getElementById('form-edit-profil');

if (formulaireProfil) {
    formulaireProfil.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        Swal.fire({
            title: 'Enregistrement en cours...',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const { data: { user } } = await clientSupabase.auth.getUser();
        if (!user) return;

        const donneesMiseAJour = {
            nom: document.getElementById('edit-nom').value.trim(),
            prenom: document.getElementById('edit-prenom').value.trim(),
            telephone: document.getElementById('edit-tel').value.trim(),
            updated_at: new Date()
        };

        const fichierPhoto = document.getElementById('edit-photo').files[0];
        
        try {
            if (fichierPhoto) {
                const cheminFichier = `avatars/${user.id}-${Date.now()}`;
                const { error: erreurUpload } = await clientSupabase.storage
                    .from('avatars')
                    .upload(cheminFichier, fichierPhoto, { upsert: true });

                if (erreurUpload) throw new Error("Échec de l'envoi de l'image.");

                const { data: { publicUrl } } = clientSupabase.storage
                    .from('avatars')
                    .getPublicUrl(cheminFichier);
                
                donneesMiseAJour.avatar_url = publicUrl;
            }

            const { error: erreurBdd } = await clientSupabase
                .from('profiles')
                .update(donneesMiseAJour)
                .eq('id', user.id);

            if (erreurBdd) throw erreurBdd;

            Swal.fire({
                icon: 'success',
                title: 'Profil mis à jour !',
                text: 'Vos informations ont été enregistrées avec succès.'
            }).then(() => {
                chargerDonneesProfil();
                const inputPhoto = document.getElementById('edit-photo');
                if (inputPhoto) inputPhoto.value = '';
            });

        } catch (erreur) {
            console.error(erreur);
            Swal.fire('Erreur', erreur.message || 'Impossible de mettre à jour le profil.', 'error');
        }
    });
}