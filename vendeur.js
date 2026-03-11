/* ==========================================================================
   1. CHARGEMENT DYNAMIQUE DES CATÉGORIES (Depuis l'Admin)
   ========================================================================== */
async function chargerCategoriesFormulaire() {
    const selectCat = document.getElementById('categorie-produit');
    if (!selectCat) return;

    try {
        // On récupère les catégories créées dans l'admin
        const { data, error } = await window.supabase
            .from('categories')
            .select('nom')
            .order('nom', { ascending: true });

        if (error) throw error;

        if (data && data.length > 0) {
            // On vide le select actuel (le statique) et on met l'option par défaut
            selectCat.innerHTML = '<option value="">-- Choisir une catégorie --</option>';
            
            data.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.nom; 
                option.textContent = cat.nom;
                selectCat.appendChild(option);
            });
            console.log("✅ Catégories synchronisées avec la base de données.");
        }
    } catch (err) {
        console.error("❌ Erreur lors du chargement des catégories :", err.message);
    }
}

/* ==========================================================================
   2. GESTION DE L'AFFICHAGE DYNAMIQUE DU PRIX
   ========================================================================== */
const prixContainer = document.getElementById('prix-container');
const radioDevis = document.getElementById('radio-devis');
const radioFixe = document.getElementById('radio-fixe');
const inputPrix = document.getElementById('prix-produit');

function actualiserAffichagePrix() {
    if (prixContainer && radioDevis) {
        if (radioDevis.checked) {
            prixContainer.style.display = 'none';
            if(inputPrix) inputPrix.value = "0";
        } else {
            prixContainer.style.display = 'block';
        }
    }
}

if (radioDevis && radioFixe) {
    radioDevis.addEventListener('change', actualiserAffichagePrix);
    radioFixe.addEventListener('change', actualiserAffichagePrix);
}

/* ==========================================================================
   3. ENVOI DU FORMULAIRE (PUBLICATION)
   ========================================================================== */
const formAjout = document.getElementById('form-ajout-produit');

if (formAjout) {
    formAjout.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btn = document.getElementById('btn-publier');
        btn.innerText = "Chargement...";
        btn.disabled = true;

        try {
            const { data: { user } } = await window.supabase.auth.getUser();
            if (!user) throw new Error("Veuillez vous connecter !");

            const imageFileInput = document.getElementById('image-produit');
            const docFileInput = document.getElementById('fichier-outil');
            
            if (!imageFileInput.files[0] || !docFileInput.files[0]) {
                throw new Error("Veuillez sélectionner une image ET un document.");
            }

            const imageFile = imageFileInput.files[0];
            const docFile = docFileInput.files[0];

            // FONCTION POUR NETTOYER LE NOM DU FICHIER (Enlève accents et caractères spéciaux)
            const cleanFileName = (name) => {
                return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Enlève accents
                           .replace(/[^a-z0-9.]/gi, '_') // Remplace tout le reste par _
                           .toLowerCase();
            };

            const nom = document.getElementById('nom-produit').value;
            const prix = document.getElementById('prix-produit').value || 0;
            const description = document.getElementById('desc-produit').value;
            const categorie = document.getElementById('categorie-produit').value;
            const typeTarif = document.querySelector('input[name="type-tarif"]:checked')?.value || 'fixe';

            if (!categorie) throw new Error("Veuillez sélectionner une catégorie.");

            // 1. Upload Image avec nom nettoyé
            const imgPath = `images/${Date.now()}_${cleanFileName(imageFile.name)}`;
            const { error: imgError } = await window.supabase.storage
                .from('outils-rh')
                .upload(imgPath, imageFile);
            if (imgError) throw imgError;
            
            const { data: imgUrl } = window.supabase.storage.from('outils-rh').getPublicUrl(imgPath);

            // 2. Upload Document avec nom nettoyé
            const docPath = `documents/${Date.now()}_${cleanFileName(docFile.name)}`;
            const { error: docError } = await window.supabase.storage
                .from('outils-rh')
                .upload(docPath, docFile);
            if (docError) throw docError;

            const { data: docUrl } = window.supabase.storage.from('outils-rh').getPublicUrl(docPath);

            // 3. Insertion finale
            const { error: insertError } = await window.supabase
                .from('produits')
                .insert([{ 
                    nom: nom, 
                    prix: parseInt(prix), 
                    description: description,
                    categorie: categorie, 
                    type_tarif: typeTarif,
                    vendeur_id: user.id,
                    image_url: imgUrl.publicUrl,
                    file_url: docUrl.publicUrl,
                    statut_validation: 'en_attente'
                }]);

            if (insertError) throw insertError;

            // Vérification si SweetAlert existe, sinon simple alert
            if (typeof Swal !== 'undefined') {
                await Swal.fire("Succès", "Service envoyé pour modération !", "success");
            } else {
                alert("Service envoyé pour modération !");
            }
            
            window.location.href = "dashboard-vendeur.html";

        } catch (err) {
            console.error("❌ Erreur complète :", err);
            const msg = err.message || "Erreur lors de la publication";
            
            if (typeof Swal !== 'undefined') {
                Swal.fire("Erreur", msg, "error");
            } else {
                alert("Erreur : " + msg);
            }
        } finally {
            btn.innerText = "Mettre en ligne";
            btn.disabled = false;
        }
    });
}
/* ==========================================================================
   4. INITIALISATION AU CHARGEMENT
   ========================================================================== */
window.addEventListener('DOMContentLoaded', () => {
    actualiserAffichagePrix();
    chargerCategoriesFormulaire(); // On lance la synchro des catégories
    if (typeof ajusterMenu === 'function') {
        ajusterMenu();
    }
});


