/* ==========================================================================
   Fichier principal - Cacao RH (Côté Client / Marketplace)
   Gère l'affichage des experts, les filtres, et les interactions (RDV, Devis)
   ========================================================================== */

const supabaseClient = window.supabase;
let annonceEnCours = null;

// Initialisation globale au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
    initialiserAnnonces();
    
    // Si on est sur une page contenant la grille des produits (Marketplace)
    if (document.getElementById('grille-produits')) {
        initialiserFiltres();
        chargerGrilleProduits();
    }

    // Écouteur pour la soumission du formulaire de devis
    const formulaireDevis = document.getElementById('form-devis');
    if (formulaireDevis) {
        formulaireDevis.addEventListener('submit', soumettreDevis);
    }

    // Fermeture manuelle de la modale de devis
    const btnFermerDevis = document.querySelector('.modal-close');
    if (btnFermerDevis) {
        btnFermerDevis.addEventListener('click', () => {
            document.getElementById('modal-devis').style.display = 'none';
        });
    }

    // Vérification d'une redirection directe pour prise de RDV
    verifierUrlRedirectionRdv();
});

/* --- SYSTÈME D'ANNONCES (POPUP) --- */

async function initialiserAnnonces() {
    try {
        const { data: annonce } = await supabaseClient
            .from('annonces')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (annonce) {
            annonceEnCours = annonce;
            const barreAnnonce = document.getElementById('top-annonces-bar');
            const texteAnnonce = document.getElementById('banner-text');
            
            if (barreAnnonce && texteAnnonce) {
                barreAnnonce.style.display = 'block'; 
                texteAnnonce.innerText = annonce.titre;
            }

            // Affichage unique par session utilisateur
            const dejaVue = localStorage.getItem(`annonce_vue_${annonce.id}`);
            if (!dejaVue) {
                setTimeout(ouvrirModaleAnnonce, 1000);
                localStorage.setItem(`annonce_vue_${annonce.id}`, 'true');
            }
        }
    } catch (erreur) {
        console.error("Erreur lors du chargement des annonces :", erreur);
    }
}

window.ouvrirModaleAnnonce = () => {
    if (!annonceEnCours) return;
    Swal.fire({
        title: `<span>${annonceEnCours.titre}</span>`,
        html: `<div style="max-height:400px; overflow-y:auto; text-align:left; font-size:0.9rem; line-height:1.4;">${annonceEnCours.message}</div>`,
        imageUrl: annonceEnCours.image_url || null,
        imageHeight: 200,
        showCloseButton: true, 
        confirmButtonText: 'Fermer',
        confirmButtonColor: '#9D6100',
        width: '28em'
    });
};

/* --- MOTEUR DE RECHERCHE ET FILTRES --- */

async function initialiserFiltres() {
    const conteneurFiltres = document.getElementById('dynamic-categories-list');
    const btnReinitialiser = document.getElementById('reset-filters');
    
    // Récupération dynamique des catégories en BDD
    const { data: categories } = await supabaseClient.from('categories').select('*').order('nom');
    if (categories && conteneurFiltres) {
        conteneurFiltres.innerHTML = categories.map(cat => `
            <label class="filter_option">
                <input type="checkbox" value="${cat.nom}"> ${cat.nom}
            </label>
        `).join('');
        
        // Rechargement automatique de la grille à chaque changement de filtre
        conteneurFiltres.addEventListener('change', chargerGrilleProduits);
    }

    if (btnReinitialiser) {
        btnReinitialiser.addEventListener('click', () => {
            document.querySelectorAll('#dynamic-categories-list input').forEach(input => input.checked = false);
            chargerGrilleProduits();
        });
    }
}

async function chargerGrilleProduits() {
    const grille = document.getElementById('grille-produits');
    if (!grille) return;
    grille.innerHTML = "<p>Recherche des experts en cours...</p>";

    // Construction dynamique de la requête
    const categoriesSelectionnees = Array.from(document.querySelectorAll('#dynamic-categories-list input:checked')).map(cb => cb.value);
    const filtrePrix = document.querySelector('#price-filters input:checked')?.value || 'tous';

    let requete = supabaseClient.from('produits').select('*, profiles:vendeur_id(rdv_link, telephone)').eq('statut_validation', 'approuve');
    
    if (categoriesSelectionnees.length > 0) requete = requete.in('categorie', categoriesSelectionnees);
    if (filtrePrix === 'devis') requete = requete.eq('type_tarif', 'sur_devis');
    else if (filtrePrix === 'fixe') requete = requete.not('type_tarif', 'eq', 'sur_devis');

    const { data: produits } = await requete;
    afficherProduits(produits || []);
}

function afficherProduits(listeProduits) {
    const conteneur = document.getElementById('grille-produits');
    if (listeProduits.length === 0) {
        conteneur.innerHTML = "<p>Aucun expert ne correspond à vos critères actuels.</p>";
        return;
    }

    conteneur.innerHTML = listeProduits.map(produit => {
        const estPremium = produit.is_premium === true;
        const classeCarte = estPremium ? 'service_card premium_style' : 'service_card';
        
        return `
        <div class="${classeCarte}">
            <div class="service_image_container">
                <img src="${produit.image_url || 'images/placeholder-rh.jpg'}" class="service_img">
                <div class="service_badge">${produit.categorie || 'Expertise'}</div>
                ${estPremium ? '<div class="premium_badge">Partenaire Premium</div>' : ''}
            </div>
            <div class="service_info">
                <h3 class="service_title">${produit.nom}</h3>
                <p class="service_desc">${produit.description || ''}</p>
                <div class="service_actions">
                    <button class="btn_rdv" onclick="enregistrerInteraction('${produit.id}'); initialiserPriseRdv('${produit.id}', '${produit.vendeur_id}')">Prendre RDV</button>
                    <button class="btn_devis" onclick="enregistrerInteraction('${produit.id}'); ouvrirModaleDevis('${produit.id}')">Demander devis</button>
                </div>
                <button class="btn_favoris" onclick="basculerFavori('${produit.id}', event)">
                    <i class="fa-regular fa-heart"></i> Favoris
                </button>
            </div>
        </div>`;
    }).join('');
}

// Barre de recherche textuelle globale
const champRecherche = document.getElementById('search-bar');
if (champRecherche) {
    champRecherche.addEventListener('input', (e) => {
        const terme = e.target.value.toLowerCase();
        document.querySelectorAll('.service_card').forEach(carte => {
            const titre = carte.querySelector('.service_title').innerText.toLowerCase();
            carte.style.display = titre.includes(terme) ? 'block' : 'none';
        });
    });
}

/* --- GESTION DES DEVIS --- */

window.ouvrirModaleDevis = (idProduit) => {
    const modale = document.getElementById('modal-devis');
    if (modale) {
        modale.style.display = 'block';
        document.getElementById('service-id-modal').value = idProduit;
    }
};

async function soumettreDevis(e) {
    e.preventDefault();
    const { data: { user } } = await supabaseClient.auth.getUser();
    
    if (!user) {
        return Swal.fire('Authentification requise', 'Vous devez être connecté pour envoyer une demande.', 'warning');
    }

    const idProduit = document.getElementById('service-id-modal').value;
    const donneesDevis = {
        user_id: user.id,
        produit_id: idProduit,
        description: document.getElementById('projet-desc').value,
        taille_entreprise: document.getElementById('taille-entreprise').value,
        telephone_client: document.getElementById('client-tel').value,
        statut: 'en_attente'
    };

    Swal.fire({ title: 'Transmission en cours...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    try {
        // Récupération de l'ID du vendeur pour l'insérer directement dans la table de devis
        const { data: produitInfo } = await supabaseClient.from('produits').select('vendeur_id').eq('id', idProduit).single();
        if (!produitInfo) throw new Error("Les informations du service sont indisponibles.");
        
        donneesDevis.vendeur_id = produitInfo.vendeur_id;

        const { error: erreurInsertion } = await supabaseClient.from('demandes_devis').insert([donneesDevis]);
        if (erreurInsertion) throw erreurInsertion;

        Swal.fire('Envoyé', 'Votre demande de devis a bien été transmise à l\'expert.', 'success');
        document.getElementById('modal-devis').style.display = 'none';
        e.target.reset(); // Vide le formulaire
    } catch (erreur) {
        Swal.fire('Erreur technique', erreur.message, 'error');
    }
}

/* --- SYSTÈME DE RÉSERVATION DE RENDEZ-VOUS --- */

window.initialiserPriseRdv = async function(idProduit, idVendeur) {
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return Swal.fire('Authentification requise', 'Veuillez vous connecter pour planifier un rendez-vous.', 'info');

    const { value: dateChoisie } = await Swal.fire({
        title: 'Sélectionnez une date',
        html: `<input type="date" id="swal-input-date" class="swal2-input" min="${new Date().toISOString().split('T')[0]}">`,
        confirmButtonText: 'Voir les créneaux',
        confirmButtonColor: '#9D6100',
        preConfirm: () => document.getElementById('swal-input-date').value
    });

    if (dateChoisie) {
        chargerCreneauxDisponibles(dateChoisie, idVendeur, user.id, idProduit);
    }
};

async function chargerCreneauxDisponibles(date, idVendeur, idClient, idProduit) {
    Swal.fire({ title: 'Analyse de l\'agenda...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    const numJour = new Date(date).getDay();

    // Requêtes parallèles pour optimiser le temps de réponse
    const [ { data: disponibilites }, { data: rdvExistants } ] = await Promise.all([
        supabaseClient.from('availability').select('*').eq('vendeur_id', idVendeur).eq('jour_semaine', numJour),
        supabaseClient.from('appointments').select('heure_rdv').eq('vendeur_id', idVendeur).eq('date_rdv', date).neq('statut', 'annulé')
    ]);

    if (!disponibilites || disponibilites.length === 0) {
        return Swal.fire('Indisponible', 'Le prestataire n\'a pas de plage horaire sur ce jour.', 'warning');
    }

    let boutonsHtml = '';
    disponibilites.forEach(creneau => {
        let heureDeb = parseInt(creneau.heure_debut.split(':')[0]);
        let heureFin = parseInt(creneau.heure_fin.split(':')[0]);

        // Génération des créneaux horaires par tranche de 1 heure
        for (let h = heureDeb; h < heureFin; h++) {
            const chaineHeure = `${h.toString().padStart(2, '0')}:00`;
            const estReserve = rdvExistants && rdvExistants.some(rdv => rdv.heure_rdv.startsWith(chaineHeure));
            
            if (!estReserve) {
                boutonsHtml += `<button onclick="confirmerRdv('${date}', '${chaineHeure}', '${idVendeur}', '${idClient}', '${idProduit}')" style="padding:10px; border:1px solid #9D6100; border-radius:4px; cursor:pointer; background:#fff; transition:0.3s;" onmouseover="this.style.background='#9D6100'; this.style.color='#fff';" onmouseout="this.style.background='#fff'; this.style.color='#000';">${chaineHeure}</button>`;
            }
        }
    });

    if (boutonsHtml === '') {
        return Swal.fire('Agenda complet', 'Tous les créneaux sont pris pour cette date.', 'info');
    }

    Swal.fire({
        title: `Disponibilités du ${new Date(date).toLocaleDateString()}`,
        html: `<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-top:15px;">${boutonsHtml}</div>`,
        showConfirmButton: false
    });
}

window.confirmerRdv = async function(date, heure, idVendeur, idClient, idProduit) {
    Swal.fire({ title: 'Enregistrement...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    const payload = {
        vendeur_id: idVendeur, 
        client_id: idClient, 
        produit_id: idProduit,
        date_rdv: date, 
        heure_rdv: heure, 
        statut: 'en attente'
    };

    const { error } = await supabaseClient.from('appointments').insert([payload]);

    if (error) {
        Swal.fire('Erreur', "La réservation a échoué suite à un problème réseau.", 'error');
    } else {
        Swal.fire('Réservation confirmée', `Votre demande a été envoyée pour le ${new Date(date).toLocaleDateString()} à ${heure}.`, 'success');
    }
};

/* --- FONCTIONS UTILITAIRES --- */

// Incrémente le compteur de vues dans la BDD
async function enregistrerInteraction(idProduit) {
    await supabaseClient.rpc('increment_vues', { row_id: idProduit });
}

window.basculerFavori = async function(idProduit, evenement) {
    if (evenement) evenement.preventDefault();
    const icone = evenement.currentTarget.querySelector('i');
    
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return Swal.fire('Information', 'La connexion est requise pour ajouter aux favoris.', 'info');

    try {
        const { data: favoriExistant } = await supabaseClient.from('favoris').select('*').eq('user_id', user.id).eq('produit_id', idProduit).maybeSingle();

        if (favoriExistant) {
            await supabaseClient.from('favoris').delete().eq('id', favoriExistant.id);
            icone.classList.replace('fa-solid', 'fa-regular');
            icone.style.color = '';
        } else {
            await supabaseClient.from('favoris').insert([{ user_id: user.id, produit_id: idProduit }]);
            icone.classList.replace('fa-regular', 'fa-solid');
            icone.style.color = '#e74c3c'; // Rouge classique pour les cœurs
        }
    } catch (erreur) {
        console.error("Erreur lors de la mise à jour des favoris :", erreur);
    }
};

// Vérifie si l'utilisateur arrive depuis un lien direct de prise de RDV
function verifierUrlRedirectionRdv() {
    const paramsUrl = new URLSearchParams(window.location.search);
    const idRdvDirect = paramsUrl.get('rdv_direct');
    
    if (idRdvDirect) {
        // Délai court pour s'assurer que l'authentification a eu le temps de se faire
        setTimeout(async () => {
            const { data: produit } = await supabaseClient.from('produits').select('vendeur_id').eq('id', idRdvDirect).single();
            if (produit) {
                window.initialiserPriseRdv(idRdvDirect, produit.vendeur_id);
            }
        }, 1000);
    }
}