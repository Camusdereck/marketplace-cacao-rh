// On vérifie que le fichier est chargé
console.log("Le fichier auth.js est bien chargé !");

// --- INSCRIPTION ACHETEUR ---
const formAcheteur = document.getElementById('form-inscription-acheteur');

if (formAcheteur) {
    formAcheteur.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log("Tentative d'inscription acheteur...");

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const nom = document.getElementById('username').value;
        const prenom = document.getElementById('userlastname').value;
        const tel = document.getElementById('téléphone').value;

        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: password,
        });

        if (error) {
            alert("Erreur : " + error.message);
        } else {
            const { error: profileError } = await supabase
                .from('profiles')
                .insert([{ 
                    id: data.user.id, 
                    nom: nom, 
                    prenom: prenom, 
                    telephone: tel, 
                    role: 'acheteur' 
                }]);
            
            if (profileError) alert(profileError.message);
            else alert("Compte acheteur créé ! Vérifiez vos emails.");
        }
    });
}

// --- INSCRIPTION VENDEUR ---
const formVendeur = document.getElementById('form-vendeur'); // Déclaré UNE SEULE FOIS ici

if (formVendeur) {
    formVendeur.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log("Tentative d'inscription vendeur...");

        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const nom = document.getElementById('VendeurFirstName').value;
        const prenom = document.getElementById('Vendeurlastname').value;
        const tel = document.getElementById('PhoneNumber').value;
        const entreprise = document.getElementById('entreprise-name').value;
        const secteur = document.getElementById('secteur-activite').value;

        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: password,
        });

        if (error) {
            alert("Oups : " + error.message);
        } else if (data.user) {
            const { error: profileError } = await supabase
                .from('profiles')
                .insert([{ 
                    id: data.user.id, 
                    nom: nom, 
                    prenom: prenom, 
                    telephone: tel, 
                    nom_entreprise: entreprise,
                    secteur_activite: secteur,
                    role: 'vendeur' 
                }]);
            
            if (profileError) {
                alert("Erreur profil: " + profileError.message);
            } else {
                alert("Compte vendeur créé avec succès ! Akwaba chez Cacao RH.");
                window.location.href = "login.html";
            }
        }
    });
}

const loginForm = document.getElementById('loginForm');

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log("Tentative de connexion en cours...");

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        // On utilise window.supabase pour être sûr qu'il est trouvé
        const { data, error } = await window.supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) {
            alert("Erreur : " + error.message);
        } else {
            console.log("Connecté !", data);
            alert("Connexion réussie ! Bienvenue sur Cacao RH.");
            window.location.href = "index.html"; // Assure-toi que le nom du fichier est correct
        }
    });
}