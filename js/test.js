const supabaseClient = window.supabase;

document.addEventListener('DOMContentLoaded', chargerDetails);

async function chargerDetails() {
    const params = new URLSearchParams(window.location.search);
    const idService = params.get('id');

    if (!idService) {
        Swal.fire('Erreur', 'Aucun service sélectionné', 'error');
        return;
    }

    try {
        const { data: service, error } = await supabaseClient
            .from('produits')
            .select(`*, profiles (nom, prenom)`)
            .eq('id', idService)
            .single();

        if (error) throw error;
        if (!service) return;

        const elNom = document.getElementById('service-nom');
        const elDesc = document.getElementById('service-desc');
        const elCat = document.getElementById('service-cat');
        const elImg = document.getElementById('service-img');
        const elVendeur = document.getElementById('vendeur-nom');
        const btnDevis = document.getElementById('btn-devis-direct');

        if (elNom) elNom.innerText = service.nom;
        if (elDesc) elDesc.innerText = service.description || "Pas de description disponible.";
        if (elCat) elCat.innerText = service.categorie;
        
        if (elImg && service.image_url) {
            elImg.src = service.image_url;
        }

        if (elVendeur && service.profiles) {
            elVendeur.innerText = `${service.profiles.prenom} ${service.profiles.nom}`;
        }

        if (btnDevis) {
            btnDevis.onclick = () => {
                 if (typeof window.ouvrirModalDevis === 'function') {
                    window.ouvrirModalDevis(service.id);
                 } else {
                    Swal.fire('Info', 'Formulaire de devis bientôt disponible', 'info');
                 }
            };
        }

    } catch (err) {
        console.error(err.message);
        Swal.fire('Erreur', 'Impossible de charger les détails du service', 'error');
    }
}