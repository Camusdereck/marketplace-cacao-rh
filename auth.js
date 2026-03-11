console.log("Le fichier auth.js est chargé et prêt !");

const formAcheteur = document.getElementById('form-inscription-acheteur');
const formVendeur = document.getElementById('form-vendeur');
const formLogin = document.getElementById('form-login');

/* ==========================================================================
   2. INSCRIPTION ACHETEUR 
   ========================================================================== */
if (formAcheteur) {
    formAcheteur.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        
        btn.disabled = true;
        btn.innerText = "Traitement en cours...";

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const nom = document.getElementById('username').value;
        const prenom = document.getElementById('userlastname').value;
        const tel = document.getElementById('téléphone').value;

        try {
            const { data, error: authError } = await window.supabase.auth.signUp({
                email: email,
                password: password,
                options: { 
                    data: { first_name: prenom, last_name: nom, role: 'acheteur' },
                    emailRedirectTo: window.location.origin + '/login.html' 
                }
            });

            if (authError) throw authError;

            if (data.user) {
                const { error: profileError } = await window.supabase
                    .from('profiles')
                    .insert([{ 
                        id: data.user.id, 
                        nom: nom, 
                        prenom: prenom, 
                        telephone: tel, 
                        role: 'acheteur',
                        is_active: true 
                    }]);

                if (profileError) throw profileError;

                afficherNotification(`Succès ! Un lien de confirmation a été envoyé à ${email}.`);
                formAcheteur.reset();
            }
        } catch (err) {
            afficherNotification("Oups : " + err.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    });
}

// UTILITAIRE NOTIFICATION
function afficherNotification(message, icon = 'info') {
    if (typeof Swal !== 'undefined') {
        Swal.fire({
            title: 'Marketplace RH',
            text: message,
            icon: icon,
            confirmButtonColor: '#9D6100'
        });
    } else {
        alert(message);
    }
}

/* ==========================================================================
   SECTION VENDEUR 
   ========================================================================== */
if (formVendeur) {
    formVendeur.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = e.target.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPass = document.getElementById('confirm-password').value;
        const nom = document.getElementById('VendeurFirstName').value;
        const prenom = document.getElementById('Vendeurlastname').value;
        const tel = document.getElementById('PhoneNumber').value;
        const secteur = document.getElementById('secteur-activite').value;
        const typeCompte = document.getElementById('statut-type').value; // RÉCUPÉRATION DU TYPE

        if (password !== confirmPass) {
            afficherNotification("Les mots de passe ne correspondent pas !", 'error');
            return;
        }

        btn.disabled = true;
        btn.innerText = "Création du profil expert...";

        try {
            const { data, error: authError } = await window.supabase.auth.signUp({
                email: email,
                password: password,
                options: { 
                    data: { first_name: prenom, last_name: nom, role: 'vendeur' },
                    emailRedirectTo: window.location.origin + '/login.html'
                }
            });

            if (authError) throw authError;

            if (data.user) {
                const { error: profileError } = await window.supabase
                    .from('profiles')
                    .insert([{ 
                        id: data.user.id, 
                        nom: nom, 
                        prenom: prenom, 
                        telephone: tel, 
                        secteur_activite: secteur,
                        rdv_link: 'interne', 
                        role: 'vendeur',
                        type_compte: typeCompte, 
                        is_active: false 
                    }]);
                
                if (profileError) throw profileError;

                Swal.fire({
                    title: 'Demande enregistrée !',
                    text: "Votre compte a été créé. Pour garantir la qualité de la plateforme, un administrateur doit valider votre profil avant que vous ne puissiez vous connecter.",
                    icon: 'success',
                    confirmButtonColor: '#9D6100'
                });
                formVendeur.reset();
            }
        } catch (err) {
            afficherNotification("Erreur : " + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    });
}

/* ==========================================================================
   SECTION LOGIN 
   ========================================================================== */
if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        btn.disabled = true;
        btn.innerText = "Connexion...";

        try {
            const { data, error } = await window.supabase.auth.signInWithPassword({
                email: email,
                password: password,
            });

            if (error) throw error;

            if (data.user) {
                const { data: profile, error: profErr } = await window.supabase
                    .from('profiles')
                    .select('role, is_active') 
                    .eq('id', data.user.id)
                    .single();

                if (profErr) throw profErr;

                if (profile.is_active === false) {
                    await window.supabase.auth.signOut();
                    afficherNotification("Votre compte est en attente de validation par l'administration Cacao RH.", 'warning');
                    return;
                }

                if (profile?.role === 'vendeur') {
                    window.location.href = "dashboard-vendeur.html";
                } else if (profile?.role === 'admin') {
                    window.location.href = "admin.html";
                } else {
                    window.location.href = "index.html";
                }
            }
        } catch (err) {
            afficherNotification("Erreur : " + err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerText = "Se connecter";
        }
    });
}