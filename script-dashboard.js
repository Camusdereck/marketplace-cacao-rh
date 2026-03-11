const supabaseClient = window.supabase;

// Navigation SPA
window.showSection = function(sectionId) {
    document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById(sectionId).classList.add('active');
    const activeBtn = document.querySelector(`button[onclick="showSection('${sectionId}')"]`);
    if(activeBtn) activeBtn.classList.add('active');
};

document.addEventListener('DOMContentLoaded', async () => {
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    
    if (authError || !user) {
        window.location.href = "login.html";
        return;
    }

    await Promise.all([
        loadVendorProfile(user.id),
        loadExpertStats(user.id),
        loadVendorServices(user.id),
        loadQuotes(user.id),
        loadSchedules(user.id),
        loadAppointments(user.id)
    ]);
    
    setupEventListeners();
});

function setupEventListeners() {
    const editForm = document.getElementById('form-modifier-produit');
    if (editForm) editForm.addEventListener('submit', handleServiceUpdate);

    const scheduleForm = document.getElementById('form-dispo');
    if (scheduleForm) scheduleForm.addEventListener('submit', addSchedule);

    // Nouveau listener pour la page profil
    const profileForm = document.getElementById('form-profil');
    if (profileForm) profileForm.addEventListener('submit', handleProfileUpdate);

    // On garde l'upload rapide depuis la sidebar au cas où
    const photoInput = document.getElementById('upload-photo');
    if (photoInput) photoInput.addEventListener('change', handleQuickPhotoUpload);
}

// Stats & Profil
async function loadVendorProfile(uid) {
    const { data: profile } = await supabaseClient.from('profiles').select('*').eq('id', uid).single();
    if (profile) {
        // Mise à jour de la Sidebar
        document.getElementById('vendeur-nom-display').innerText = `${profile.prenom || ''} ${profile.nom || ''}`.trim() || 'Expert RH';
        document.getElementById('vendeur-cat-display').innerText = profile.secteur_activite || 'Expert';
        if (profile.avatar_url) document.getElementById('vendeur-photo').src = profile.avatar_url;

        // Pré-remplissage du nouveau formulaire de la mini-page Profil
        const inPrenom = document.getElementById('profil-prenom');
        if (inPrenom) inPrenom.value = profile.prenom || '';
        const inNom = document.getElementById('profil-nom');
        if (inNom) inNom.value = profile.nom || '';
        const inSect = document.getElementById('profil-secteur');
        if (inSect) inSect.value = profile.secteur_activite || '';
    }
}

async function handleProfileUpdate(e) {
    e.preventDefault();
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) return;

    Swal.fire({ title: 'Enregistrement...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    const updates = {
        prenom: document.getElementById('profil-prenom').value,
        nom: document.getElementById('profil-nom').value,
        secteur_activite: document.getElementById('profil-secteur').value
    };

    // Gestion de la photo si une nouvelle a été sélectionnée
    const photoFile = document.getElementById('profil-upload-photo').files[0];
    if (photoFile) {
        const path = `avatars/${user.id}-${Date.now()}`;
        const { error: uploadError } = await supabaseClient.storage.from('avatars').upload(path, photoFile);
        if (!uploadError) {
            const { data: { publicUrl } } = supabaseClient.storage.from('avatars').getPublicUrl(path);
            updates.avatar_url = publicUrl;
        }
    }

    const { error } = await supabaseClient.from('profiles').update(updates).eq('id', user.id);
    
    if (error) {
        Swal.fire("Erreur", error.message, "error");
    } else {
        Swal.fire("Succès", "Profil mis à jour avec succès", "success");
        loadVendorProfile(user.id); // Rafraîchit l'affichage
        document.getElementById('profil-upload-photo').value = ''; // Reset input file
    }
}

async function handleQuickPhotoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const { data: { user } } = await supabaseClient.auth.getUser();
    const path = `avatars/${user.id}-${Date.now()}`;
    
    const { error } = await supabaseClient.storage.from('avatars').upload(path, file);
    if (!error) {
        const { data: { publicUrl } } = supabaseClient.storage.from('avatars').getPublicUrl(path);
        await supabaseClient.from('profiles').update({ avatar_url: publicUrl }).eq('id', user.id);
        document.getElementById('vendeur-photo').src = publicUrl;
    }
}

async function loadExpertStats(uid) {
    const { count: sCount } = await supabaseClient.from('produits').select('*', { count: 'exact', head: true }).eq('vendeur_id', uid);
    if (document.getElementById('total-services-count')) document.getElementById('total-services-count').innerText = sCount || 0;

    const { data: favs } = await supabaseClient.from('favoris').select('id, produits!inner(vendeur_id)').eq('produits.vendeur_id', uid);
    if (document.getElementById('total-favoris-count')) document.getElementById('total-favoris-count').innerText = favs ? favs.length : 0;
}

// RDV
window.handleAppointmentStatus = async function(id, status) {
    const { error } = await supabaseClient.from('appointments').update({ statut: status }).eq('id', id);

    if (error) return Swal.fire("Erreur", "La mise à jour a échoué.", "error");

    const { data: { user } } = await supabaseClient.auth.getUser();
    await loadAppointments(user.id); 

    if (status === 'confirmé') {
        try {
            const { data: appointment } = await supabaseClient.from('appointments').select('date_rdv, heure_rdv, client_id').eq('id', id).single();
            const { data: client } = await supabaseClient.from('profiles').select('telephone').eq('id', appointment.client_id).single();

            if (client?.telephone) {
                let phone = client.telephone.toString().replace(/\s+/g, '');
                if (!phone.startsWith('225') && phone.length >= 8) phone = '225' + phone;
                const message = `Bonjour, votre rendez-vous du ${appointment.date_rdv} à ${appointment.heure_rdv.slice(0,5)} est confirmé.`;
                window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
            }
        } catch (err) {
            console.error(err);
        }
    }
    Swal.fire("Succès", `Statut mis à jour : ${status}`, "success");
};

async function loadAppointments(uid) {
    const { data: rdv } = await supabaseClient
        .from('appointments')
        .select(`id, date_rdv, heure_rdv, statut, profiles:client_id(nom, prenom), produits:produit_id(nom)`)
        .eq('vendeur_id', uid)
        .neq('statut', 'annulé') 
        .order('date_rdv', { ascending: true });

    const containerApercu = document.getElementById('liste-rdv-apercu');
    const containerComplet = document.getElementById('liste-rdv-complet');

    if (!rdv?.length) {
        if(containerApercu) containerApercu.innerHTML = "<p style='padding:15px;'>Aucun rendez-vous.</p>";
        if(containerComplet) containerComplet.innerHTML = "<p style='padding:15px;'>Aucun rendez-vous planifié.</p>";
        return;
    }

    const generateHTML = (dataArray) => {
        return dataArray.map(r => {
            const color = r.statut === 'confirmé' ? '#27ae60' : '#3498db';
            return `
                <div style="padding:15px; background:white; border-radius:8px; margin-bottom:10px; border-left:5px solid ${color};">
                    <strong>${r.produits?.nom || 'Service'}</strong> - ${r.profiles?.prenom || ''} ${r.profiles?.nom || 'Client'}<br>
                    Le ${new Date(r.date_rdv).toLocaleDateString()} à ${r.heure_rdv.slice(0,5)}<br>
                    <div style="margin-top:10px;">
                        ${r.statut === 'en attente' ? `
                            <button onclick="handleAppointmentStatus('${r.id}', 'confirmé')" style="background:#27ae60; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">Confirmer</button>
                            <button onclick="handleAppointmentStatus('${r.id}', 'annulé')" style="background:#e74c3c; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-left:5px;">Refuser</button>
                        ` : `
                            <span style="color:#666; font-size:0.85rem;">Statut : Confirmé</span>
                            <button onclick="handleAppointmentStatus('${r.id}', 'annulé')" style="background:none; border:none; color:red; cursor:pointer; font-size:0.8rem; margin-left:10px;">Annuler</button>
                        `}
                    </div>
                </div>`;
        }).join('');
    };

    if(containerApercu) containerApercu.innerHTML = generateHTML(rdv.slice(0, 5));
    if(containerComplet) containerComplet.innerHTML = generateHTML(rdv);
}

// Devis (CORRECTION REQUÊTE)
async function loadQuotes(uid) {
    // Utilisation directe de vendeur_id plutôt que la relation avec la table produits
    const { data } = await supabaseClient
        .from('demandes_devis')
        .select('*, produits(nom)')
        .eq('vendeur_id', uid) 
        .neq('statut', 'Supprimé')
        .order('created_at', { ascending: false });

    const containerApercu = document.getElementById('liste-devis-apercu');
    const containerComplet = document.getElementById('liste-devis-complet');

    if (!data?.length) {
        if(containerApercu) containerApercu.innerHTML = "<p style='padding:15px;'>Aucun devis reçu.</p>";
        if(containerComplet) containerComplet.innerHTML = "<p style='padding:15px;'>Aucune demande de devis dans l'historique.</p>";
        return;
    }

    const generateQuoteHTML = (dataArray) => {
        return dataArray.map(d => `
            <div style="padding:12px; border:1px solid #eee; margin-bottom:10px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; background:#fff;">
                <div>
                    <strong>${d.produits?.nom || 'Prestation'}</strong><br>
                    <small>${new Date(d.created_at).toLocaleDateString()}</small>
                </div>
                <div>
                    <button onclick="showQuoteDetails('${d.id}')" style="background:#9D6100; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">Détails</button>
                    <button onclick="archiveQuote('${d.id}')" style="color:gray; border:none; background:none; cursor:pointer; margin-left:10px;">Masquer</button>
                </div>
            </div>`).join('');
    };

    if(containerApercu) containerApercu.innerHTML = generateQuoteHTML(data.slice(0, 5));
    if(containerComplet) containerComplet.innerHTML = generateQuoteHTML(data);
}

window.showQuoteDetails = async (id) => {
    const { data: d } = await supabaseClient.from('demandes_devis').select('*, produits(nom)').eq('id', id).single();
    if (!d) return;

    Swal.fire({
        title: d.produits?.nom || 'Devis',
        html: `
            <div style="text-align: left;">
                <p><strong>Besoin :</strong><br>${d.description || "N/A"}</p>
                <p><strong>Entreprise :</strong> ${d.taille_entreprise || "N/A"}</p>
                <hr>
                <p><strong>Contact :</strong> ${d.telephone_client || "N/A"}</p>
                <a href="https://wa.me/${d.telephone_client?.replace(/\s+/g, '')}" target="_blank" style="color:green; font-weight:bold;">Contacter sur WhatsApp</a>
            </div>`,
        confirmButtonColor: '#9D6100'
    });
};

window.archiveQuote = async (id) => {
    await supabaseClient.from('demandes_devis').update({ statut: 'Supprimé' }).eq('id', id);
    const { data: { user } } = await supabaseClient.auth.getUser();
    loadQuotes(user.id);
};

// Services (CRUD)
async function loadVendorServices(uid) {
    const list = document.getElementById('mes-services-liste');
    const { data } = await supabaseClient.from('produits').select('*').eq('vendeur_id', uid);

    if (!data?.length) {
        if(list) list.innerHTML = "<p style='padding:15px;'>Aucun service répertorié.</p>";
        return;
    }

    if(list) {
        list.innerHTML = data.map(s => `
            <div style="padding:15px; border-bottom:1px solid #eee; display:flex; justify-content:space-between; align-items:center; background:white; margin-bottom:10px; border-radius:8px;">
                <div style="display:flex; align-items:center; gap:15px;">
                    <img src="${s.image_url || 'images/placeholder-rh.jpg'}" style="width:50px; height:50px; border-radius:5px; object-fit:cover;">
                    <strong>${s.nom}</strong>
                </div>
                <div>
                    <button onclick="openEditModal('${s.id}')" style="cursor:pointer; padding:5px 10px;">Modifier</button>
                    <button onclick="deleteService('${s.id}')" style="color:red; cursor:pointer; background:none; border:none; text-decoration:underline; margin-left:10px;">Supprimer</button>
                </div>
            </div>
        `).join('');
    }
}

window.openEditModal = async (id) => {
    const { data: s } = await supabaseClient.from('produits').select('*').eq('id', id).single();
    document.getElementById('edit-id').value = s.id;
    document.getElementById('edit-nom').value = s.nom;
    document.getElementById('edit-prix').value = s.prix || 0;
    document.getElementById('edit-desc').value = s.description || '';
    document.getElementById('modal-modifier').style.display = 'block';
};

window.fermerModaleModif = () => document.getElementById('modal-modifier').style.display = 'none';

async function handleServiceUpdate(e) {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const data = {
        nom: document.getElementById('edit-nom').value,
        prix: parseInt(document.getElementById('edit-prix').value) || 0,
        description: document.getElementById('edit-desc').value,
        statut_validation: 'en_attente'
    };

    const { error } = await supabaseClient.from('produits').update(data).eq('id', id);
    if (!error) {
        Swal.fire("Succès", "Service mis à jour.", "success");
        fermerModaleModif();
        const { data: { user } } = await supabaseClient.auth.getUser();
        loadVendorServices(user.id);
    }
}

window.deleteService = async (id) => {
    const { isConfirmed } = await Swal.fire({
        title: 'Confirmer la suppression ?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33'
    });

    if (isConfirmed) {
        const { error } = await supabaseClient.from('produits').delete().eq('id', id);
        if (!error) {
            const { data: { user } } = await supabaseClient.auth.getUser();
            loadVendorServices(user.id);
            loadExpertStats(user.id);
        }
    }
};

// Dispos
async function addSchedule(e) {
    if (e) e.preventDefault();
    const { data: { user } } = await supabaseClient.auth.getUser();
    
    const dayLabel = document.getElementById('dispo-jour').value;
    const start = document.getElementById('dispo-debut').value;
    const end = document.getElementById('dispo-fin').value;

    const map = { "Dimanche": 0, "Lundi": 1, "Mardi": 2, "Mercredi": 3, "Jeudi": 4, "Vendredi": 5, "Samedi": 6 };
    const dayInt = map[dayLabel];

    if (dayInt === undefined || !start || !end) return;

    const { error } = await supabaseClient.from('availability').insert([{ 
        vendeur_id: user.id, jour_semaine: dayInt, heure_debut: start, heure_fin: end 
    }]);

    if (!error) {
        Swal.fire("Succès", "Disponibilité ajoutée.", "success");
        loadSchedules(user.id);
    }
}

async function loadSchedules(uid) {
    const container = document.getElementById('liste-dispos');
    const { data: items } = await supabaseClient.from('availability').select('*').eq('vendeur_id', uid).order('jour_semaine', { ascending: true });

    if (!items?.length) {
        if(container) container.innerHTML = "<p style='padding:15px;'>Aucun créneau.</p>";
        return;
    }

    const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
    if(container) {
        container.innerHTML = items.map(d => `
            <div class="dispo_pill" style="background:#fdf5e6; border:1px solid #9D6100; padding:8px 15px; border-radius:20px; font-size:0.85rem; display:inline-flex; align-items:center; gap:10px; margin:5px;">
                <strong>${days[d.jour_semaine]} :</strong> ${d.heure_debut.slice(0,5)} - ${d.heure_fin.slice(0,5)}
                <span onclick="removeSchedule('${d.id}')" style="color:red; cursor:pointer;">&times;</span>
            </div>
        `).join('');
    }
}

window.removeSchedule = async (id) => {
    await supabaseClient.from('availability').delete().eq('id', id);
    const { data: { user } } = await supabaseClient.auth.getUser();
    loadSchedules(user.id);
};