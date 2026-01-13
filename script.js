document.addEventListener('DOMContentLoaded', () => {
    console.log("Script.js chargé !");

    // --- LOGIQUE DE RECHERCHE ---
    const searchInput = document.getElementById("search-bar");
    const conteneur = document.getElementById('grille-produits');
    
    if (conteneur) {
        chargerProduits();
    }
    
    mettreAJourCompteurPanier();
});

async function chargerProduits() {
    const conteneur = document.getElementById('grille-produits');
    if (!window.supabase) return;

    const { data: produits, error } = await window.supabase.from('produits').select('*');

    if (error) {
        console.error("Erreur Supabase:", error);
        return;
    }

    conteneur.innerHTML = ""; 
    produits.forEach(prod => {
        // --- MODIFICATION ICI : On ajoute '${prod.file_url}' dans l'appel de la fonction ---
        conteneur.innerHTML += `
            <div class="product_card">
                <div class="product_image">
                    <img src="${prod.image_url || 'images/placeholder-rh.jpg'}" alt="${prod.nom}">
                    <button class="add_btn" onclick="ajouterAuPanier('${prod.id}', '${prod.nom}', ${prod.prix}, '${prod.file_url}')">
                        Ajouter au panier
                    </button>
                </div>
                <div class="product_details">
                    <span class="product_category">${prod.categorie || 'Outil RH'}</span>
                    <h4 class="product_name">${prod.nom}</h4>
                    <p class="product_description">${prod.description || ''}</p>
                    <div class="product_footer">
                        <span class="product_price">${prod.prix.toLocaleString()} FCFA</span>
                    </div>
                </div>
            </div>`;
    });
}

// --- LOGIQUE DU PANIER ---
let panier = JSON.parse(localStorage.getItem('panier_rh')) || [];

// --- MODIFICATION ICI : On accepte fileUrl comme 4ème paramètre ---
function ajouterAuPanier(id, nom, prix, fileUrl) {
    const existe = panier.find(item => item.id === id);
    if (existe) {
        alert(nom + " est déjà dans votre panier.");
    } else {
        // On enregistre fileUrl dans l'objet pour qu'il soit dispo à la page succès
        panier.push({ id, nom, prix, fileUrl });
        localStorage.setItem('panier_rh', JSON.stringify(panier));
        alert(nom + " a été ajouté !");
        mettreAJourCompteurPanier();
    }
}

function mettreAJourCompteurPanier() {
    const compteur = document.getElementById('panier-count'); 
    if (compteur) {
        compteur.innerText = panier.length;
    }
}