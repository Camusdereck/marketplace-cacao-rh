/* ==========================================================================
   1. SÉCURITÉ ET INITIALISATION
   ========================================================================== */
async function initAdmin() {
    console.log("🚀 Initialisation de l'interface Admin...");
    const { data: { user }, error: authError } = await window.supabase.auth.getUser();
    
    if (authError || !user) {
        window.location.href = "login.html";
        return;
    }

    const { data: profile, error: profError } = await window.supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

    if (profile?.role !== 'admin') {
        alert("Accès refusé : réservé aux administrateurs.");
        window.location.href = "index.html";
        return;
    }

    setupNavigation();
    chargerKPIs(); 
    verifierNotifications(); // Vérifie s'il y a des validations en attente dès le début
}

document.addEventListener('DOMContentLoaded', initAdmin);

/* ==========================================================================
   2. NAVIGATION ET SWITCH DE SECTIONS
   ========================================================================== */
function setupNavigation() {
    const links = document.querySelectorAll('.nav-link[data-target]');
    
    links.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('data-target');
            
            links.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            document.querySelectorAll('.admin-section').forEach(sec => sec.style.display = 'none');
            
            const section = document.getElementById(targetId);
            if (section) {
                section.style.display = 'block';
                lancerChargementSection(targetId);
            }
        });
    });

    document.getElementById('btn-deconnexion-admin')?.addEventListener('click', async () => {
        await window.supabase.auth.signOut();
        window.location.href = "index.html";
    });
}

function lancerChargementSection(id) {
    switch(id) {
        case 'section-stats': chargerKPIs(); break;
        case 'section-utilisateurs': chargerUtilisateurs(); break;
        case 'section-categories': chargerCategoriesAdmin(); break;
        case 'section-unes': chargerProduitsPourUnes(); break;
        case 'section-annonce': chargerAnnoncesAdmin(); break;
        case 'section-validations': chargerToutesLesValidations(); break;
    }
}

/* ==========================================================================
   3. STATS ET KPIS (DASHBOARD)
   ========================================================================== */
let myChart = null;

async function chargerKPIs() {
    try {
        const { count: uCount } = await window.supabase.from('profiles').select('*', { count: 'exact', head: true });
        const { count: dCount } = await window.supabase.from('demandes_devis').select('*', { count: 'exact', head: true });
        
        if(document.getElementById('total-users')) document.getElementById('total-users').innerText = uCount || 0;
        if(document.getElementById('total-devis')) document.getElementById('total-devis').innerText = dCount || 0;

        const { data: produits, error: pError } = await window.supabase
            .from('produits')
            .select('nom, vues, categorie, profiles(nom, prenom)');

        if (pError) throw pError;

        if (produits) {
            const totalVues = produits.reduce((sum, p) => sum + (p.vues || 0), 0);
            if(document.getElementById('total-vues')) document.getElementById('total-vues').innerText = totalVues;

            const statsParCat = {};
            produits.forEach(p => {
                const cat = p.categorie || 'Autre';
                statsParCat[cat] = (statsParCat[cat] || 0) + (p.vues || 0);
            });

            genererGraphique(statsParCat);

            const tbody = document.getElementById('top-vendeurs-full');
            if (tbody) {
                const topProduits = [...produits].sort((a, b) => b.vues - a.vues).slice(0, 8);
                tbody.innerHTML = topProduits.map(p => `
                    <tr>
                        <td><strong>${p.nom}</strong><br><small>${p.profiles?.prenom || ''} ${p.profiles?.nom || 'Indéfini'}</small></td>
                        <td><span class="badge-vues">${p.vues || 0} 👀</span></td>
                        <td>-</td> 
                        <td>${totalVues > 0 ? ((p.vues / totalVues) * 100).toFixed(1) : 0}%</td>
                    </tr>
                `).join('');
            }
        }
    } catch (err) {
        console.error("Erreur stats:", err.message);
    }
}

function genererGraphique(donnees) {
    const ctx = document.getElementById('categoryChart');
    if (!ctx) return;
    if (myChart) { myChart.destroy(); }
    myChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(donnees),
            datasets: [{
                label: 'Vues par catégorie',
                data: Object.values(donnees),
                backgroundColor: ['#9D6100', '#D4A017', '#5D3A00', '#F3E5AB', '#8B4513'],
                borderWidth: 1
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });
}

/* ==========================================================================
   4. GESTION DES UTILISATEURS
   ========================================================================== */
async function chargerUtilisateurs() {
    const tbody = document.getElementById('tbody-users');
    if (!tbody) return;
    tbody.innerHTML = "<tr><td colspan='4'>Chargement...</td></tr>";

    try {
        const { data: users, error } = await window.supabase.from('profiles').select('*').order('created_at', { ascending: false });
        if (error) throw error;

        tbody.innerHTML = users.map(u => `
            <tr>
                <td><strong>${u.nom || ''} ${u.prenom || ''}</strong><br><small>${u.email}</small></td>
                <td><span class="badge-role ${u.role}">${u.role || 'client'}</span></td>
                <td>${u.is_active ? '✅ Actif' : '🚫 Suspendu'}</td>
                <td>
                    <button onclick="modifierStatutUser('${u.id}', ${u.is_active})" class="btn-action">Basculer État</button>
                    <button onclick="changerRoleUser('${u.id}', '${u.role}')" class="btn-role">Rôle</button>
                </td>
            </tr>
        `).join('');
    } catch (err) { console.error(err); }
}

window.modifierStatutUser = async (id, statusActuel) => {
    await window.supabase.from('profiles').update({ is_active: !statusActuel }).eq('id', id);
    chargerUtilisateurs();
};

window.changerRoleUser = async (id, roleActuel) => {
    const { value: nouveauRole } = await Swal.fire({
        title: 'Modifier le rôle',
        input: 'select',
        inputOptions: { 'client': 'Client', 'vendeur': 'Prestataire', 'admin': 'Admin' },
        inputValue: roleActuel,
        showCancelButton: true
    });
    if (nouveauRole) {
        await window.supabase.from('profiles').update({ role: nouveauRole }).eq('id', id);
        chargerUtilisateurs();
    }
};

/* ==========================================================================
   5. GESTION DES PRODUITS À LA UNE (PREMIUM)
   ========================================================================== */
async function chargerProduitsPourUnes() {
    const tableBody = document.getElementById('liste-produits-unes');
    if (!tableBody) return;
    tableBody.innerHTML = "<tr><td colspan='5'>Chargement...</td></tr>";

    try {
        const { data, error } = await window.supabase
            .from('produits')
            .select('id, nom, categorie, is_premium, profiles(nom, prenom)')
            .order('created_at', { ascending: false });

        if (error) throw error;
        tableBody.innerHTML = data.map(prod => `
            <tr>
                <td><strong>${prod.nom}</strong></td>
                <td>${prod.profiles?.prenom || ''} ${prod.profiles?.nom || 'Inconnu'}</td>
                <td>${prod.categorie}</td>
                <td>${prod.is_premium ? '⭐ Premium' : 'Standard'}</td>
                <td>
                    <button class="admin-btn ${prod.is_premium ? 'btn-retirer' : 'btn-ajouter'}" 
                            onclick="basculerPremium('${prod.id}', ${prod.is_premium})">
                        ${prod.is_premium ? 'Retirer' : 'Mettre à la une'}
                    </button>
                </td>
            </tr>
        `).join('');
    } catch (err) { console.error(err); }
}

window.basculerPremium = async (id, statutActuel) => {
    const { error } = await window.supabase.from('produits').update({ is_premium: !statutActuel }).eq('id', id);
    if (!error) {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Statut mis à jour', showConfirmButton: false, timer: 1500 });
        chargerProduitsPourUnes();
    }
};

/* ==========================================================================
   6. GESTION DES CATÉGORIES
   ========================================================================== */
async function chargerCategoriesAdmin() {
    const container = document.getElementById('liste-categories-admin');
    if (!container) return;
    try {
        const { data, error } = await window.supabase.from('categories').select('*').order('nom', { ascending: true });
        if (error) throw error;
        container.innerHTML = `<table class="admin-table">
            <thead><tr><th>Nom</th><th>Actions</th></tr></thead>
            <tbody>${data.map(cat => `<tr><td>${cat.nom}</td><td><button onclick="supprimerCategorie('${cat.id}', '${cat.nom}')" class="btn-table-delete">Retirer</button></td></tr>`).join('')}</tbody>
        </table>`;
    } catch (err) { console.error(err); }
}

window.ajouterCategorie = async () => {
    const { value: nomCat } = await Swal.fire({ title: 'Ajouter une catégorie', input: 'text', showCancelButton: true });
    if (nomCat) {
        const slug = nomCat.toLowerCase().replace(/\s+/g, '-');
        await window.supabase.from('categories').insert([{ nom: nomCat, slug: slug }]);
        chargerCategoriesAdmin();
    }
};

window.supprimerCategorie = async (id, nom) => {
    const { isConfirmed } = await Swal.fire({ title: `Supprimer ${nom} ?`, showCancelButton: true, confirmButtonColor: '#d33' });
    if (isConfirmed) {
        await window.supabase.from('categories').delete().eq('id', id);
        chargerCategoriesAdmin();
    }
};

/* ==========================================================================
   7. GESTION DES ANNONCES POPUP (UNE SEULE AUTORISÉE)
   ========================================================================== */
async function chargerAnnoncesAdmin() {
    const tbody = document.getElementById('liste-annonces-admin');
    if (!tbody) return;
    tbody.innerHTML = "<tr><td colspan='4'>Chargement...</td></tr>";

    const { data, error } = await window.supabase.from('annonces').select('*').order('created_at', { ascending: false });
    if (error) return;

    if (!data || data.length === 0) {
        tbody.innerHTML = "<tr><td colspan='4'>Aucune annonce active sur le site.</td></tr>";
        return;
    }

    tbody.innerHTML = data.map(ann => `
        <tr>
            <td><strong>${ann.titre}</strong></td>
            <td>${ann.is_active ? '<span class="badge-premium" style="color:green;">✅ Active</span>' : '<span class="badge-standard">⚪ Hors ligne</span>'}</td>
            <td>${new Date(ann.created_at).toLocaleDateString()}</td>
            <td>
                <button onclick="supprimerAnnonce('${ann.id}')" class="btn-table-delete">Supprimer l'annonce</button>
            </td>
        </tr>
    `).join('');
}

window.ouvrirModalAnnonce = async () => {
    const { value: formValues } = await Swal.fire({
        title: 'Nouvelle Annonce Popup',
        html: `
            <div style="font-size:0.85rem; color:#e74c3c; margin-bottom:15px; text-align:left;">
                <i class="fa-solid fa-triangle-exclamation"></i> Attention : Créer cette annonce supprimera automatiquement l'ancienne pour garantir qu'il n'y ait qu'un seul pop-up à la fois sur le site.
            </div>
            <input id="swal-titre" class="swal2-input" placeholder="Titre de l'annonce">
            <textarea id="swal-message" class="swal2-textarea" placeholder="Votre message..."></textarea>
            <div style="margin-top:10px; text-align:left;">
                <label>Image (Optionnelle) :</label><br>
                <input type="file" id="swal-image" accept="image/*" style="margin-top:5px;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Créer et Remplacer',
        confirmButtonColor: '#9D6100',
        preConfirm: () => {
            const titre = document.getElementById('swal-titre').value;
            const message = document.getElementById('swal-message').value;
            const imageFile = document.getElementById('swal-image').files[0];
            if (!titre || !message) { Swal.showValidationMessage('Titre et message obligatoires'); return false; }
            return { titre, message, imageFile };
        }
    });

    if (formValues) {
        try {
            Swal.fire({ title: 'Création en cours...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

            // 1. SUPPRIMER TOUTES LES ANCIENNES ANNONCES
            const { data: anciennesAnnonces } = await window.supabase.from('annonces').select('id');
            if (anciennesAnnonces && anciennesAnnonces.length > 0) {
                const ids = anciennesAnnonces.map(a => a.id);
                await window.supabase.from('annonces').delete().in('id', ids);
            }

            // 2. UPLOADER L'IMAGE SI ELLE EXISTE
            let imageUrl = null;
            if (formValues.imageFile) {
                const file = formValues.imageFile;
                const fileName = `${Date.now()}-${file.name}`;
                const { error: uploadError } = await window.supabase.storage.from('annonces').upload(fileName, file);
                if (uploadError) throw uploadError;
                const { data: urlData } = window.supabase.storage.from('annonces').getPublicUrl(fileName);
                imageUrl = urlData.publicUrl;
            }

            // 3. INSÉRER LA NOUVELLE (Active par défaut puisqu'elle est unique)
            await window.supabase.from('annonces').insert([{ 
                titre: formValues.titre, 
                message: formValues.message, 
                image_url: imageUrl, 
                is_active: true 
            }]);

            Swal.fire('Succès', 'La nouvelle annonce est en ligne !', 'success');
            chargerAnnoncesAdmin();
        } catch (err) { Swal.fire('Erreur', err.message, 'error'); }
    }
};

window.supprimerAnnonce = async (id) => {
    const { isConfirmed } = await Swal.fire({ title: 'Retirer cette annonce du site ?', showCancelButton: true, confirmButtonColor: '#d33' });
    if (isConfirmed) {
        await window.supabase.from('annonces').delete().eq('id', id);
        chargerAnnoncesAdmin();
    }
};

/* ==========================================================================
   8. SYSTÈME DE VALIDATION (COMPTES ET SERVICES)
   ========================================================================== */
async function chargerToutesLesValidations() {
    console.log("🔍 Chargement des validations...");
    
    // 1. Charger les COMPTES (Profiles en attente)
    const { data: users } = await window.supabase
        .from('profiles')
        .select('*')
        .eq('is_active', false)
        .eq('role', 'vendeur');

    const tbodyU = document.getElementById('tbody-validation-users');
    if (tbodyU) {
        tbodyU.innerHTML = users?.length ? users.map(u => `
            <tr>
                <td><strong>${u.nom || ''} ${u.prenom || ''}</strong><br><small>${u.email}</small></td>
                <td><span class="badge-role ${u.is_premium ? 'premium' : 'vendeur'}">${u.is_premium ? '👑 PREMIUM' : 'Standard'}</span></td>
                <td>
                    <button onclick="validerCompte('${u.id}')" class="btn-action-valider">Valider</button>
                    <button onclick="supprimerCompte('${u.id}', '${u.nom}')" class="btn-action-rejeter">Supprimer</button>
                </td>
            </tr>
        `).join('') : '<tr><td colspan="3">Aucun compte en attente.</td></tr>';
    }

    // 2. Charger les SERVICES (Produits en attente)
    const { data: prods } = await window.supabase
        .from('produits')
        .select('*, profiles(nom, prenom)')
        .eq('statut_validation', 'en_attente');

    const tbodyP = document.getElementById('tbody-validation-services');
    if (tbodyP) {
        tbodyP.innerHTML = prods?.length ? prods.map(p => `
            <tr>
                <td><strong>${p.nom}</strong><br><small>Par: ${p.profiles?.nom}</small></td>
                <td>${p.categorie}</td>
                <td>
                    <button onclick="validerUnService('${p.id}')" class="btn-action-valider">Approuver</button>
                    <button onclick="supprimerUnService('${p.id}', '${p.nom}')" class="btn-action-rejeter">Rejeter</button>
                </td>
            </tr>
        `).join('') : '<tr><td colspan="3">Aucun service en attente.</td></tr>';
    }
    
    verifierNotifications(); // On actualise le compteur de notifications
}

window.validerCompte = async (id) => {
    const { error } = await window.supabase.from('profiles').update({ is_active: true }).eq('id', id);
    if (!error) {
        Swal.fire('Réussi', 'Compte activé', 'success');
        chargerToutesLesValidations();
    }
};

window.validerUnService = async (id) => {
    const { error } = await window.supabase.from('produits').update({ statut_validation: 'approuve', disponible: true }).eq('id', id);
    if (!error) {
        Swal.fire('Approuvé', 'Service en ligne', 'success');
        chargerToutesLesValidations();
    }
};

window.supprimerCompte = async (id, nom) => {
    const { isConfirmed } = await Swal.fire({ title: `Supprimer ${nom} ?`, text: "Action irréversible.", icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' });
    if (isConfirmed) {
        const { error } = await window.supabase.from('profiles').delete().eq('id', id);
        if (!error) { Swal.fire('Supprimé', '', 'success'); chargerToutesLesValidations(); }
    }
};

window.supprimerUnService = async (id, nom) => {
    const { isConfirmed } = await Swal.fire({ title: `Rejeter ${nom} ?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' });
    if (isConfirmed) {
        const { error } = await window.supabase.from('produits').delete().eq('id', id);
        if (!error) { Swal.fire('Rejeté', '', 'success'); chargerToutesLesValidations(); }
    }
};

/* ==========================================================================
   9. NOTIFICATIONS ET BADGES
   ========================================================================== */
async function verifierNotifications() {
    // Prestataires en attente (comptes inactifs)
    const { count: countUsers } = await window.supabase
        .from('profiles').select('*', { count: 'exact', head: true })
        .eq('is_active', false).eq('role', 'vendeur');

    // Services en attente
    const { count: countServices } = await window.supabase
        .from('produits').select('*', { count: 'exact', head: true })
        .eq('statut_validation', 'en_attente');

    const totalAttente = (countUsers || 0) + (countServices || 0);
    
    // Le bon ID html est "badge-notif"
    const badge = document.getElementById('badge-notif');
    if (badge) {
        if (totalAttente > 0) {
            badge.innerText = totalAttente;
            badge.style.display = 'inline-block';
            badge.style.background = '#ff4757'; // Rouge vif pour attirer l'oeil
            badge.style.color = '#fff';
            badge.style.borderRadius = '50%';
            badge.style.padding = '2px 8px';
            badge.style.fontSize = '12px';
            badge.style.marginLeft = '8px';
        } else {
            // S'il n'y a rien à valider, on cache complètement le badge
            badge.style.display = 'none';
        }
    }
}