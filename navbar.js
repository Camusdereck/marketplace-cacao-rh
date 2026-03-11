/* ==========================================================================
   Gestion de la barre de navigation
   Vérifie la session, adapte les liens selon le rôle et gère les déconnexions
   ========================================================================== */

async function gererNavbar() {
    const { data: { session } } = await window.supabase.auth.getSession();
    const navContainer = document.getElementById('nav-auth-links');

    if (!navContainer) return;

    if (session && session.user) {
        const user = session.user;

        // 1. Récupération du rôle
        const { data: profile } = await window.supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single();

        const role = profile?.role || 'acheteur';
        const isVendeurPage = window.location.pathname.includes('vendeur') || window.location.pathname.includes('dashboard');
        
        // 2. Gestion des notifications (RDV non lus pour l'acheteur)
        let badgeHtml = '';
        if (role === 'acheteur') {
            const { count } = await window.supabase
                .from('appointments')
                .select('*', { count: 'exact', head: true })
                .eq('client_id', user.id)
                .in('statut', ['confirmé', 'annulé'])
                .eq('lu', false); 

            if (count > 0) {
                badgeHtml = `<span class="badge-notif" style="background:red; color:white; border-radius:50%; padding:2px 8px; font-size:11px; margin-left:5px; font-weight:bold;">${count}</span>`;
            }
        }

        // 3. Construction dynamique du menu
        let html = '';
        
        // Lien global vers la marketplace pour tous les connectés
        html += `<li class="nav_item"><a class="nav_link" href="marketplace.html"><i class="fa-solid fa-store"></i> Marketplace</a></li>`;

        if (isVendeurPage) {
            html += `
                <li class="nav_item"><a class="nav_link" href="index.html">Accueil</a></li>
                <li class="nav_item"><a class="nav_link" href="espace-vendeur.html" style="background:#9D6100; color:white; border-radius:8px; padding:5px 15px;">+ Publier</a></li>
                <li class="nav_item"><a class="nav_link" href="#" id="btn-deconnexion"><i class="fa-solid fa-power-off"></i></a></li>
            `;
        } else {
            // Menu Acheteur / Client
            if (role === 'acheteur') {
                html += `<li class="nav_item"><a class="nav_link" href="profil-client.html"><i class="fa-solid fa-user"></i> Mon Profil</a></li>`;
                html += `<li class="nav_item"><a class="nav_link" href="favoris.html"><i class="fa-solid fa-heart"></i> Ma Sélection</a></li>`;
                html += `<li class="nav_item"><a class="nav_link" href="mes-devis.html"><i class="fa-solid fa-file-invoice"></i> Mes Devis</a></li>`;
                html += `<li class="nav_item"><a class="nav_link" href="mes-rdv.html"><i class="fa-solid fa-calendar-check"></i> Mes RDV ${badgeHtml}</a></li>`;
            }
            
            // Menu Vendeur (sur les pages publiques)
            if (role === 'vendeur') {
                html += `<li class="nav_item"><a class="nav_link" href="dashboard-vendeur.html">Espace Pro</a></li>`;
            }
            
            // Menu Admin
            if (role === 'admin') {
                html += `<li class="nav_item"><a class="nav_link" href="admin.html" style="color:red;">Admin</a></li>`;
            }
            
            html += `<li class="nav_item"><a class="nav_link" href="#" id="btn-deconnexion"><i class="fa-solid fa-arrow-right-from-bracket"></i></a></li>`;
        }

        navContainer.innerHTML = html;

    } else {
        // Menu Visiteur (Non connecté)
        navContainer.innerHTML = `
            <li class="nav_item"><a class="nav_link" href="marketplace.html">Marketplace</a></li>
            <li class="nav_item"><a class="nav_link" href="favoris.html"><i class="fa-regular fa-heart"></i> Ma Sélection</a></li>
            <li class="nav_item"><a class="nav_link" href="minscrire.html">Devenir prestataire</a></li>
            <li class="nav_item"><a class="nav_link" href="login.html">Connexion</a></li>
            <li class="nav_item"><a class="nav_link" href="register.html">Inscription</a></li>
        `;
    }

    lierEvenementsNavbar();
}

function lierEvenementsNavbar() {
    const btnDeco = document.getElementById('btn-deconnexion');
    if (btnDeco) {
        btnDeco.onclick = async (e) => {
            e.preventDefault();
            await window.supabase.auth.signOut();
            window.location.href = "index.html";
        };
    }

    const menuBtn = document.getElementById('mobile-menu-btn');
    if (menuBtn) {
        menuBtn.onclick = () => {
            const nav = document.getElementById('nav-auth-links');
            nav.classList.toggle('active');
        };
    }
}

document.addEventListener('DOMContentLoaded', gererNavbar);