const supabaseClient = window.supabase;

document.addEventListener('DOMContentLoaded', initPageRDV);

async function initPageRDV() {
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    
    if (authError || !user) { 
        window.location.href = "login.html"; 
        return; 
    }

    // Masquer le badge de notification
    const forceHideBadge = setInterval(() => {
        const badge = document.querySelector('#nav-auth-links span.badge-notif');
        if (badge) {
            badge.style.setProperty('display', 'none', 'important');
            clearInterval(forceHideBadge);
        }
    }, 100);
    setTimeout(() => clearInterval(forceHideBadge), 2000);

    await supabaseClient.from('appointments').update({ lu: true }).eq('client_id', user.id).eq('lu', false);

    chargerListeRdv(user.id);
}

async function chargerListeRdv(userId) {
    const container = document.getElementById('liste-rdv-client');
    if (!container) return;
    
    const { data: listeRDV, error } = await supabaseClient
        .from('appointments')
        .select(`id, date_rdv, heure_rdv, statut, produits(nom)`)
        .eq('client_id', userId)
        .order('date_rdv', { ascending: false });

    if (error || !listeRDV || listeRDV.length === 0) {
        container.innerHTML = `
            <div class="rdv-empty-state">
                <i class="fa-regular fa-calendar-xmark rdv-empty-icon"></i>
                <p>Aucun rendez-vous planifié pour le moment.</p>
            </div>`;
        return;
    }

    container.innerHTML = listeRDV.map(r => {
        const estModifiable = r.statut === 'en attente';
        const dateAffichee = new Date(r.date_rdv).toLocaleDateString('fr-FR');
        const heureAffichee = r.heure_rdv ? r.heure_rdv.slice(0,5) : '--:--';
        
        // Formatage du statut pour correspondre aux classes CSS (ex: "en attente" -> "statut-en-attente")
        const statutFormatte = r.statut.replace(' ', '-');
        const classeStatutCarte = `statut-${statutFormatte}`;

        let boutonsAction = `<button onclick="voirDetailsRdv('${r.id}')" class="btn-action">Détails</button>`;
        
        if (estModifiable) {
            boutonsAction += `<button onclick="modifierRdv('${r.id}', '${r.date_rdv}', '${r.heure_rdv}')" class="btn-action btn-action-edit ml-2">Modifier</button>`;
            boutonsAction += `<button onclick="annulerRdv('${r.id}')" class="btn-action btn-action-delete ml-2">Annuler</button>`;
        }

        return `
            <div class="rdv-card ${classeStatutCarte}">
                <div class="rdv-card-top">
                    <div>
                        <div class="rdv-card-service">${r.produits?.nom || 'Prestation'}</div>
                        <div class="rdv-meta-item mt-2">
                            <div class="rdv-meta-icon"><i class="fa-regular fa-calendar"></i></div>
                            <span class="rdv-meta-value">${dateAffichee} à ${heureAffichee}</span>
                        </div>
                    </div>
                    <span class="rdv-statut-badge">${r.statut}</span>
                </div>
                <div class="rdv-card-divider"></div>
                <div class="rdv-actions" style="justify-content: flex-end;">
                    ${boutonsAction}
                </div>
            </div>
        `;
    }).join('');
}

window.voirDetailsRdv = async (idRdv) => {
    const { data: r } = await supabaseClient.from('appointments').select('*, produits(nom)').eq('id', idRdv).single();
    if (!r) return;

    Swal.fire({
        title: `Rendez-vous : ${r.produits?.nom}`,
        html: `
            <div class="text-left mt-3">
                <p class="mb-2"><strong>Date prévue :</strong> ${new Date(r.date_rdv).toLocaleDateString('fr-FR')}</p>
                <p class="mb-2"><strong>Heure :</strong> ${r.heure_rdv.slice(0,5)}</p>
                <p class="mb-0"><strong>Statut actuel :</strong> <span style="text-transform: capitalize;">${r.statut}</span></p>
            </div>
        `,
        confirmButtonText: 'Fermer'
    });
};

window.modifierRdv = async (idRdv, currentDate, currentTime) => {
    const { value: formValues } = await Swal.fire({
        title: 'Reprogrammer le rendez-vous',
        html: `
            <div class="form-group text-left">
                <label for="edit-date-rdv">Nouvelle date :</label>
                <input type="date" id="edit-date-rdv" class="swal2-input w-100" value="${currentDate}" min="${new Date().toISOString().split('T')[0]}">
            </div>
            <div class="form-group text-left mt-3">
                <label for="edit-time-rdv">Nouvelle heure :</label>
                <input type="time" id="edit-time-rdv" class="swal2-input w-100" value="${currentTime}">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Soumettre',
        cancelButtonText: 'Annuler',
        preConfirm: () => {
            const newDate = document.getElementById('edit-date-rdv').value;
            const newTime = document.getElementById('edit-time-rdv').value;
            if (!newDate || !newTime) Swal.showValidationMessage('Veuillez remplir la date et l\'heure.');
            return { date_rdv: newDate, heure_rdv: newTime };
        }
    });

    if (formValues) {
        Swal.fire({ title: 'Mise à jour...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const { error } = await supabaseClient.from('appointments').update(formValues).eq('id', idRdv);
        
        if (error) {
            Swal.fire('Erreur', 'Impossible de modifier le rendez-vous.', 'error');
        } else {
            Swal.fire('Succès', 'Votre demande de reprogrammation a été envoyée.', 'success');
            const { data: { user } } = await supabaseClient.auth.getUser();
            chargerListeRdv(user.id);
        }
    }
};

window.annulerRdv = async (idRdv) => {
    const { isConfirmed } = await Swal.fire({
        title: 'Annuler cette demande ?',
        text: "Cette action est irréversible.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e74c3c',
        cancelButtonText: 'Retour',
        confirmButtonText: 'Oui, annuler'
    });

    if (isConfirmed) {
        await supabaseClient.from('appointments').update({ statut: 'annulé' }).eq('id', idRdv);
        const { data: { user } } = await supabaseClient.auth.getUser();
        chargerListeRdv(user.id);
    }
};