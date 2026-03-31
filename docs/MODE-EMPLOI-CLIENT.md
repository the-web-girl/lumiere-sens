# 🕯️ Lumière & Sens — Mode d'emploi
## Guide pour le propriétaire de la boutique (non développeur)

---

> **Ce guide est fait pour vous** si vous n'êtes pas développeur.
> Il vous explique, étape par étape, comment gérer votre boutique
> au quotidien. Pas de code, pas de jargon technique !

---

## 📋 CE QUE VOUS POUVEZ FAIRE VOUS-MÊME

✅ Ajouter / modifier / désactiver des produits  
✅ Voir et gérer vos commandes  
✅ Modifier les prix et les stocks  
✅ Gérer les codes promo  
✅ Voir les abonnés newsletter  
✅ Modifier les textes des pages  
✅ Changer les images des produits  

---

## 1. ACCÉDER À LA GESTION DE VOTRE BOUTIQUE

### Via phpMyAdmin (gestionnaire de base de données)

phpMyAdmin est l'outil principal pour gérer vos produits, commandes et clients.

**Comment y accéder :**
1. Allez sur [ionos.fr](https://www.ionos.fr)
2. Connectez-vous à votre espace client
3. Cliquez sur **"Hébergement & Cloud"**
4. Cliquez sur votre hébergement
5. Cherchez **"Bases de données"** ou **"phpMyAdmin"**
6. Cliquez sur **"Gérer la base de données"**

Vous arrivez sur une page qui ressemble à un tableur géant — c'est normal !

---

## 2. GÉRER VOS PRODUITS

### Voir tous vos produits

1. Dans phpMyAdmin, cliquez sur **"lumiere_sens"** à gauche
2. Cliquez sur la table **"products"**
3. Cliquez sur **"Afficher"** en haut
4. Vous voyez tous vos produits en tableau

### Ajouter un nouveau produit

**Étape 1 : Ajouter le produit principal**

1. Cliquez sur la table **"products"**
2. Cliquez sur **"Insérer"** dans le menu du haut
3. Remplissez les champs :

| Champ | Explication | Exemple |
|-------|-------------|---------|
| `sku` | Code unique du produit | `LS-BOG-010` |
| `slug` | URL du produit (sans espaces, avec tirets) | `bougie-lilas-muguet` |
| `category_id` | 1=Bougies, 2=Parfums, 3=Coffrets, 4=Nouveautés | `1` |
| `price` | Prix de vente en euros | `26.90` |
| `compare_price` | Ancien prix barré (laisser vide si pas de promo) | `35.00` |
| `stock_quantity` | Nombre d'unités en stock | `50` |
| `stock_min` | Seuil d'alerte stock bas | `10` |
| `is_active` | 1=visible, 0=masqué | `1` |
| `is_featured` | 1=affiché en vedette sur l'accueil | `0` |
| `is_bestseller` | 1=badge "Best" affiché | `0` |
| `is_new` | 1=badge "New" affiché | `1` |

4. Cliquez **"Exécuter"** pour sauvegarder

**Étape 2 : Ajouter le nom et la description (en français)**

1. Cliquez sur la table **"product_translations"**
2. Cliquez sur **"Insérer"**
3. Remplissez :

| Champ | Valeur |
|-------|--------|
| `product_id` | L'ID du produit que vous venez d'ajouter |
| `lang` | `fr` |
| `name` | Bougie Lilas & Muguet |
| `short_description` | Bougie cire végétale, 200g — 45h. Floral et léger, parfum de printemps. |
| `description` | Description complète (vous pouvez coller du HTML simple) |

4. Répétez en changeant `lang` en `en` et `de` pour les traductions

**Étape 3 : Ajouter l'image du produit**

> **Conseil :** Les images doivent être des URLs Unsplash ou sur votre hébergement.

1. Cliquez sur la table **"product_images"**
2. Cliquez sur **"Insérer"**
3. Remplissez :

| Champ | Valeur |
|-------|--------|
| `product_id` | L'ID de votre produit |
| `url` | URL de l'image (voir section Images plus bas) |
| `alt_text` | Description de l'image pour les malvoyants (OBLIGATOIRE) |
| `position` | `1` (image principale) |

**Où trouver des images gratuites :**
- **Unsplash** : [unsplash.com](https://unsplash.com) → Cherchez "candle" ou "home fragrance"
- **Pexels** : [pexels.com](https://pexels.com) → Mêmes recherches
- Clic droit sur une image → "Copier l'adresse de l'image" → Collez dans `url`

---

### Modifier un produit existant

1. Table **"products"** → **"Afficher"**
2. Trouvez le produit (cherchez par nom dans product_translations)
3. Cliquez sur le **crayon ✏️** à gauche de la ligne
4. Modifiez les champs souhaités
5. Cliquez **"Exécuter"**

### Désactiver un produit (sans le supprimer)

> Si vous êtes en rupture ou que vous voulez masquer temporairement un produit.

1. Table **"products"** → Trouvez le produit → Cliquez le crayon ✏️
2. Mettez `is_active` à **0**
3. Cliquez **"Exécuter"**
4. Le produit disparaît de la boutique mais reste dans votre base de données

### Modifier le stock d'un produit

1. Table **"products"** → Trouvez le produit → Cliquez le crayon ✏️
2. Modifiez `stock_quantity` (le chiffre réel de votre stock)
3. Cliquez **"Exécuter"**

---

## 3. GÉRER LES COMMANDES

### Voir toutes les commandes

1. phpMyAdmin → Table **"orders"** → **"Afficher"**
2. Les commandes sont triées par date (la plus récente en premier)

**Que signifient les statuts ?**

| Statut | Signification | Que faire ? |
|--------|---------------|-------------|
| `pending` | Paiement en attente | Attendre la confirmation |
| `paid` | ✅ Payée ! | Préparer le colis |
| `processing` | En préparation | Vous avez commencé |
| `shipped` | Expédiée | Colis parti |
| `delivered` | Livrée | Commande terminée |
| `cancelled` | Annulée | Rien à faire |
| `refunded` | Remboursée | Rien à faire |

### Mettre à jour le statut d'une commande

1. Table **"orders"** → Trouvez la commande → Cliquez le crayon ✏️
2. Modifiez le champ **"status"** (sélectionner dans la liste)
3. Si vous avez expédié : remplissez aussi `tracking_number` et `carrier`
4. Cliquez **"Exécuter"**

> **Astuce :** Cherchez les commandes d'un client par son email :
> En haut de la table, il y a un champ de recherche. Tapez l'email dans "customer_email".

### Voir le détail d'une commande

1. Notez l'ID de la commande (colonne `id`)
2. Allez dans la table **"order_items"**
3. Recherchez `order_id` = l'ID de votre commande
4. Vous voyez tous les articles commandés

---

## 4. GÉRER LES CODES PROMO

### Voir les codes actifs

Table **"coupons"** → **"Afficher"**

### Créer un code promo

1. Table **"coupons"** → **"Insérer"**
2. Remplissez :

| Champ | Explication | Exemple |
|-------|-------------|---------|
| `code` | Le code que le client tape | `SOLDES15` |
| `type` | `percent`=% ou `fixed`=montant fixe | `percent` |
| `value` | Valeur (15 = 15% ou 15€) | `15` |
| `min_order` | Montant minimum de commande (optionnel) | `40.00` |
| `max_uses` | Nombre max d'utilisations (laisser vide = illimité) | `100` |
| `is_active` | 1=actif, 0=désactivé | `1` |
| `expires_at` | Date d'expiration (format: 2025-12-31 23:59:59) | `2025-12-31 23:59:59` |

3. Cliquez **"Exécuter"**

### Désactiver un code promo

Table **"coupons"** → Trouvez le code → Crayon ✏️ → `is_active` = 0

---

## 5. GÉRER LA NEWSLETTER

### Voir les abonnés

Table **"newsletter_subscribers"** → **"Afficher"**

Les colonnes importantes :
- `email` : L'adresse email
- `confirmed` : 1=confirmé (a cliqué le lien), 0=en attente
- `lang` : Langue préférée (fr/en/de)
- `unsubscribed_at` : Vide = abonné, rempli = désabonné

### Exporter la liste pour MailChimp / Mailjet

1. Table **"newsletter_subscribers"**
2. Cliquez **"Exporter"** dans le menu du haut
3. Format : **CSV**
4. Activez **"Personnalisé"** et cochez uniquement : `email`, `lang`
5. Ajoutez un filtre : `confirmed = 1` et `unsubscribed_at IS NULL`
6. Cliquez **"Exporter"**
7. Vous obtenez un fichier `.csv` à importer dans votre outil emailing

---

## 6. MODIFIER LE CONTENU DES PAGES

### Modifier les textes visibles sur le site

Les textes du site sont dans le fichier `src/ts/app.ts`. Pour les modifier :

1. **Accédez en FTP** (voir le guide technique, section 4.2)
2. Téléchargez le fichier `src/ts/app.ts`
3. Ouvrez-le dans un éditeur de texte simple (Notepad++ sur Windows, TextEdit sur Mac)
4. Cherchez le texte que vous voulez modifier
5. Modifiez-le directement
6. Sauvegardez et re-téléversez le fichier par FTP
7. **Important :** Votre développeur devra recompiler le TypeScript après vos modifications

> **Alternative plus simple :** Notez les textes à changer et transmettez-les à votre développeur.

### Modifier les images de la page d'accueil

Les images principales viennent d'Unsplash (liens dans le HTML).

Pour changer une image :
1. Trouvez une nouvelle image sur [unsplash.com](https://unsplash.com)
2. Copiez son URL (ex: `https://images.unsplash.com/photo-XXXXX?w=800&q=80`)
3. Transmettez l'URL et l'emplacement à votre développeur

---

## 7. CONFIGURER LES PARAMÈTRES DE LIVRAISON

Les frais de livraison sont définis dans `src/php/checkout.php`.

**Grille actuelle :**

| Zone | Seuil livraison offerte | Frais sinon |
|------|------------------------|-------------|
| France + DOM-TOM | 50€ | 4,90€ |
| Belgique, Suisse, UE | 75€ | 8,90€ |
| Canada, US, Monde | — | 14,90€ |

Pour modifier ces valeurs, demandez à votre développeur de changer la fonction `calculateShipping()`.

---

## 8. VÉRIFIER QUE TOUT FONCTIONNE

### Checklist quotidienne

Chaque matin, vérifiez en 2 minutes :

- [ ] Votre site s'ouvre bien sur [votre-domaine.com](http://votre-domaine.com)
- [ ] Le bouton "Ajouter au panier" fonctionne (testez avec un produit)
- [ ] Vous avez reçu les emails de commandes du jour
- [ ] Les stocks ne sont pas à 0 sur vos bestsellers

### Checklist hebdomadaire

- [ ] Vérifier les commandes avec statut `paid` (les préparer)
- [ ] Mettre à jour les stocks après réapprovisionnement
- [ ] Vérifier les nouveaux abonnés newsletter
- [ ] Regarder les statistiques dans Stripe Dashboard

### Que faire si le site ne marche plus ?

1. **Panique zéro !** C'est souvent une chose simple.
2. **Vérifiez votre hébergement IONOS** : connectez-vous, vérifiez si le service est actif.
3. **Vérifiez votre domaine** : l'abonnement domain est-il expiré ?
4. **Appelez votre développeur** avec le message d'erreur exact affiché.

---

## 9. SÉCURITÉ — CE QUE VOUS NE DEVEZ PAS FAIRE

⛔ **Ne jamais :**
- Donner votre mot de passe phpMyAdmin à quelqu'un par email (même si c'est "votre hébergeur")
- Supprimer une table entière dans phpMyAdmin (irréversible !)
- Modifier le fichier `.env` sans savoir ce que vous faites
- Partager vos clés Stripe ou PayPal

✅ **À faire régulièrement :**
- Changer votre mot de passe IONOS tous les 3 mois
- Vérifier que le certificat SSL est actif (cadenas 🔒 dans le navigateur)
- Sauvegarder votre base de données (phpMyAdmin → Exporter → SQL)

---

## 10. CONTACTS UTILES

| Besoin | Contact |
|--------|---------|
| Problème hébergement / FTP | Support IONOS : 0970 808 911 (FR) |
| Problème paiement Stripe | support.stripe.com |
| Problème paiement PayPal | paypal.com/fr/smarthelp |
| Modification du site | Votre développeur |
| Problème email | Votre fournisseur SMTP (Mailjet, etc.) |

---

## 💡 ASTUCES QUOTIDIENNES

**Rechercher une commande rapidement :**
phpMyAdmin → Table `orders` → Onglet "Rechercher" → Tapez l'email du client

**Savoir combien vous avez vendu ce mois :**
phpMyAdmin → SQL → Tapez :
```sql
SELECT COUNT(*) as nb_commandes, SUM(total) as total_euros
FROM orders
WHERE status = 'paid'
AND MONTH(paid_at) = MONTH(NOW())
AND YEAR(paid_at) = YEAR(NOW());
```
Cliquez "Exécuter"

**Voir les produits en rupture de stock :**
phpMyAdmin → SQL :
```sql
SELECT sku, slug, stock_quantity
FROM products
WHERE stock_quantity <= stock_min AND is_active = 1;
```

---

*Ce guide a été rédigé pour Lumière & Sens — 2025*  
*Pour toute question, contactez votre développeur avec ce document en main.*
