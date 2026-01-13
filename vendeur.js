const formAjout = document.getElementById('form-ajout-produit');

if (formAjout) {
    formAjout.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log("Début de l'ajout du produit...");

        const { data: { user } } = await window.supabase.auth.getUser();
        if (!user) return alert("Veuillez vous connecter !");

        // Récupération des fichiers et infos
        const imageFile = document.getElementById('image-produit').files[0];
        const docFile = document.getElementById('fichier-outil').files[0];
        const nom = document.getElementById('nom-produit').value;
        const prix = document.getElementById('prix-produit').value;
        const description = document.getElementById('desc-produit').value;

        try {
            // 1. UPLOAD DE L'IMAGE
            const imgPath = `images/${Date.now()}_${imageFile.name}`;
            const { error: imgError } = await window.supabase.storage
                .from('outils-rh')
                .upload(imgPath, imageFile);
            if (imgError) throw imgError;
            const { data: imgUrl } = window.supabase.storage.from('outils-rh').getPublicUrl(imgPath);

            // 2. UPLOAD DU DOCUMENT (Le PDF/Excel)
            const docPath = `documents/${Date.now()}_${docFile.name}`;
            const { error: docError } = await window.supabase.storage
                .from('outils-rh')
                .upload(docPath, docFile);
            if (docError) throw docError;
            const { data: docUrl } = window.supabase.storage.from('outils-rh').getPublicUrl(docPath);

            // 3. ENREGISTREMENT DANS LA TABLE PRODUITS
            const { error: insertError } = await window.supabase
                .from('produits')
                .insert([{ 
                    nom: nom, 
                    prix: parseInt(prix), 
                    description: description,
                    vendeur_id: user.id,
                    image_url: imgUrl.publicUrl, // Lien de l'image pour l'accueil
                    file_url: docUrl.publicUrl    // Lien du document pour l'acheteur
                }]);

            if (insertError) throw insertError;

            alert("Succès ! Votre outil et son image sont en ligne.");
            formAjout.reset();

        } catch (error) {
            console.error(error);
            alert("Erreur : " + error.message);
        }
    });
}