const supabaseClient = window.supabase;

document.addEventListener('DOMContentLoaded', chargerHistoriqueDevis);

async function chargerHistoriqueDevis() {
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    if (authError || !user) {
        window.location.href = 'login.html';
        return;
    }

    const conteneurTableau = document.getElementById('tbody-client-devis');
    if (!conteneurTableau) return;

    try {
        const { data: devis, error: dbError } = await supabaseClient
            .from('demandes_devis')
            .select('id, created_at, statut, description, taille_entreprise, telephone_client, produits(nom)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (dbError) throw dbError;

        if (!devis || devis.length === 0) {
            conteneurTableau.innerHTML = `<tr><td colspan="4" class="text-center py-4">Aucune demande de devis.</td></tr>`;
            return;
        }

        conteneurTableau.innerHTML = devis.map(d => {
            const dateDemande = new Date(d.created_at).toLocaleDateString('fr-FR');
            const estModifiable = d.statut === 'en_attente';
            
            let classeStatut = d.statut === 'en_attente' ? 'en_attente' : (d.statut === 'validé' || d.statut === 'confirmé' ? 'accepté' : 'refusé');
            let texteStatut = d.statut === 'en_attente' ? 'En attente' : (d.statut === 'validé' || d.statut === 'confirmé' ? 'Traité' : 'Annulé');

            const badgeHtml = `<span class="statut_badge ${classeStatut}">${texteStatut}</span>`;

            let actionsHtml = `<button onclick="voirDetailsDevis('${d.id}')" class="btn-action">Détails</button>`;
            
            if (estModifiable) {
                actionsHtml += `<button onclick="modifierDevis('${d.id}')" class="btn-action btn-action-edit ml-2">Modifier</button>`;
            }

            return `
                <tr>
                    <td><strong>${d.produits?.nom || 'Service'}</strong></td>
                    <td>${dateDemande}</td>
                    <td>${badgeHtml}</td>
                    <td>${actionsHtml}</td>
                </tr>
            `;
        }).join('');

    } catch (erreur) {
        console.error(erreur.message);
        conteneurTableau.innerHTML = `<tr><td colspan="4" class="text-center text-error">Erreur de chargement.</td></tr>`;
    }
}

window.voirDetailsDevis = async (idDevis) => {
    const { data: d } = await supabaseClient.from('demandes_devis').select('*, produits(nom)').eq('id', idDevis).single();
    if (!d) return;

    Swal.fire({
        title: `Devis : ${d.produits?.nom}`,
        html: `
            <div class="text-left mt-3">
                <p class="mb-2"><strong>Description du besoin :</strong><br>${d.description || 'Non renseigné'}</p>
                <p class="mb-2"><strong>Taille de l'entreprise :</strong> ${d.taille_entreprise || 'Non renseigné'}</p>
                <p class="mb-0"><strong>Téléphone de contact :</strong> ${d.telephone_client || 'Non renseigné'}</p>
            </div>
        `,
        confirmButtonText: 'Fermer'
    });
};

window.modifierDevis = async (idDevis) => {
    const { data: d } = await supabaseClient.from('demandes_devis').select('*').eq('id', idDevis).single();
    if (!d) return;

    const { value: formValues } = await Swal.fire({
        title: 'Modifier ma demande',
        html: `
            <div class="form-group text-left">
                <label for="edit-desc-devis">Besoin :</label>
                <textarea id="edit-desc-devis" class="swal2-textarea w-100">${d.description || ''}</textarea>
            </div>
            <div class="form-group text-left mt-3">
                <label for="edit-taille-devis">Taille entreprise :</label>
                <input id="edit-taille-devis" class="swal2-input w-100" value="${d.taille_entreprise || ''}">
            </div>
            <div class="form-group text-left mt-3">
                <label for="edit-tel-devis">Téléphone :</label>
                <input id="edit-tel-devis" class="swal2-input w-100" value="${d.telephone_client || ''}">
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Enregistrer',
        cancelButtonText: 'Annuler',
        preConfirm: () => {
            return {
                description: document.getElementById('edit-desc-devis').value,
                taille_entreprise: document.getElementById('edit-taille-devis').value,
                telephone_client: document.getElementById('edit-tel-devis').value
            };
        }
    });

    if (formValues) {
        Swal.fire({ title: 'Mise à jour...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        
        const { error } = await supabaseClient.from('demandes_devis').update(formValues).eq('id', idDevis);
        
        if (error) {
            console.error(error);
            Swal.fire('Erreur', 'Impossible de modifier la demande.', 'error');
        } else {
            Swal.fire('Succès', 'Votre demande a été mise à jour.', 'success');
            chargerHistoriqueDevis();
        }
    }
};