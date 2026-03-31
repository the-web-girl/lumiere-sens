# 🕯️ Lumière & Sens — README Technique
## Guide complet de déploiement sur IONOS

---

## 📋 TABLE DES MATIÈRES

1. [Architecture du projet](#architecture)
2. [Pré-requis](#prerequis)
3. [Installation locale](#installation-locale)
4. [Déploiement IONOS](#deploiement-ionos)
5. [Configuration base de données](#base-de-donnees)
6. [Configuration des paiements](#paiements)
7. [Variables d'environnement](#variables-environnement)
8. [Gestion haute charge](#haute-charge)
9. [WCAG & Accessibilité](#accessibilite)
10. [Internationalisation FR/EN/DE](#i18n)
11. [Maintenance](#maintenance)

---

## 1. ARCHITECTURE DU PROJET {#architecture}

```
lumiere-sens/
├── index.html              ← Page d'accueil
├── boutique.html           ← Catalogue produits
├── produit.html            ← Fiche produit
├── panier.html             ← Panier d'achat
├── checkout.html           ← Commande + paiement
├── confirmation.html       ← Confirmation commande
├── about.html              ← Notre histoire
├── contact.html            ← Contact
├── cgv.html                ← CGV
├── politique-confidentialite.html
├── mentions-legales.html
├── accessibilite.html      ← Déclaration WCAG
├── .htaccess               ← Config Apache IONOS
├── .env                    ← Variables d'environnement (NE PAS VERSIONNER)
│
├── public/
│   ├── css/
│   │   ├── reset.css       ← Reset navigateurs
│   │   ├── variables.css   ← Système de design (couleurs, typo)
│   │   ├── accessibility.css ← Styles WCAG
│   │   ├── main.css        ← Header, footer, layout
│   │   ├── components.css  ← Boutons, cartes, formulaires
│   │   └── pages/
│   │       ├── home.css    ← Styles page accueil
│   │       ├── shop.css    ← Styles boutique
│   │       ├── cart.css    ← Styles panier
│   │       └── checkout.css← Styles commande
│   ├── js/
│   │   ├── app.js          ← Compilé depuis src/ts/app.ts
│   │   ├── shop.js         ← Compilé depuis src/ts/shop.ts
│   │   ├── cart.js         ← Compilé depuis src/ts/cart.ts
│   │   └── checkout.js     ← Compilé depuis src/ts/checkout.ts
│   ├── images/             ← Images locales (logo, icônes paiement)
│   └── video/              ← Vidéo hero (optionnel)
│
├── src/
│   ├── ts/                 ← Sources TypeScript (à compiler)
│   │   ├── app.ts          ← App principale (i18n, a11y, panier, nav)
│   │   ├── shop.ts         ← Logique boutique + filtres
│   │   ├── cart.ts         ← Rendu panier HTML
│   │   └── checkout.ts     ← Stripe + PayPal + validation
│   └── php/
│       ├── db.php          ← Connexion PDO MySQL (Singleton)
│       ├── products.php    ← API REST produits
│       ├── checkout.php    ← Traitement commandes + paiements
│       ├── newsletter.php  ← Inscription newsletter double opt-in
│       ├── cache.php       ← Système de cache fichier
│       └── email.php       ← Envoi emails transactionnels
│
└── src/sql/
    └── schema.sql          ← Schéma complet base de données
```

---

## 2. PRÉ-REQUIS {#prerequis}

### Hébergement IONOS requis
- **Offre minimum** : IONOS Hosting Essential ou supérieur
- **PHP** : 8.1 ou 8.2 (configuré dans le panneau IONOS)
- **MySQL** : 5.7+ ou MariaDB 10.3+
- **Apache** : 2.4 avec mod_rewrite activé
- **SSL** : Certificat inclus sur IONOS (à activer dans le panneau)
- **Espace disque** : 500 MB minimum

### Comptes tiers nécessaires
| Service | Usage | URL |
|---------|-------|-----|
| **Stripe** | Paiement carte bancaire | stripe.com |
| **PayPal Developer** | Paiement PayPal | developer.paypal.com |
| **SMTP** (ex: Mailjet, SendGrid) | Emails transactionnels | mailjet.com |

### Outils de développement
- **Node.js** 18+ (pour compiler TypeScript)
- **TypeScript** : `npm install -g typescript`
- Éditeur : VS Code recommandé avec extension PHP + TypeScript

---

## 3. INSTALLATION LOCALE {#installation-locale}

### Étape 1 : Cloner / télécharger le projet
```bash
# Si Git
git clone https://github.com/votre-repo/lumiere-sens.git
cd lumiere-sens

# Ou décompresser l'archive
unzip lumiere-sens.zip
cd lumiere-sens
```

### Étape 2 : Compiler TypeScript → JavaScript
```bash
# Installer TypeScript si ce n'est pas fait
npm install -g typescript

# Compiler tous les fichiers TS en une commande
tsc --target ES2020 --module None --outDir public/js src/ts/app.ts
tsc --target ES2020 --module None --outDir public/js src/ts/shop.ts
tsc --target ES2020 --module None --outDir public/js src/ts/cart.ts
tsc --target ES2020 --module None --outDir public/js src/ts/checkout.ts

# OU utiliser le fichier tsconfig.json fourni
tsc
```

**Résultat** : Les fichiers `.js` sont générés dans `public/js/`.

### Étape 3 : Configurer l'environnement local
```bash
# Copier le fichier d'exemple
cp .env.example .env

# Éditer le fichier .env avec vos variables locales
nano .env
```

### Étape 4 : Créer la base de données locale
```bash
# Avec MAMP/WAMP/XAMPP ou MySQL installé
mysql -u root -p < src/sql/schema.sql
```

### Étape 5 : Lancer un serveur local PHP
```bash
# PHP built-in server (depuis la racine du projet)
php -S localhost:8080

# Ouvrir dans le navigateur
open http://localhost:8080
```

---

## 4. DÉPLOIEMENT IONOS {#deploiement-ionos}

### Méthode A : FTP (recommandé pour IONOS mutualisé)

#### 4.1 — Préparer les fichiers
Avant de transférer, **compiler TypeScript** en local :
```bash
tsc  # génère les .js dans public/js/
```

Vérifier que ces fichiers existent :
- `public/js/app.js`
- `public/js/shop.js`
- `public/js/cart.js`
- `public/js/checkout.js`

#### 4.2 — Se connecter en FTP
Identifiants FTP dans votre espace client IONOS :
- **Hôte FTP** : `ftp.votre-domaine.com` ou l'IP fournie par IONOS
- **Port** : 21
- **Login / Mot de passe** : dans l'espace client IONOS → Hébergement → Accès FTP

**Client FTP recommandé** : FileZilla (gratuit) — https://filezilla-project.org

#### 4.3 — Structure cible sur IONOS
```
Serveur IONOS/
└── htdocs/  (ou public_html/ selon votre offre)
    ├── index.html
    ├── boutique.html
    ├── panier.html
    ├── checkout.html
    ├── .htaccess        ← IMPORTANT : activer "afficher les fichiers cachés" dans FileZilla
    ├── public/
    │   ├── css/
    │   └── js/
    └── src/
        └── php/         ← NE PAS mettre .env ici, voir étape 4.5
```

⚠️ **IMPORTANT** : Le fichier `.env` ne doit PAS être dans `htdocs/`. Voir section 7.

#### 4.4 — Transférer les fichiers
1. Ouvrir FileZilla
2. Se connecter avec les identifiants FTP IONOS
3. À gauche : naviguer vers le dossier local `lumiere-sens/`
4. À droite : naviguer vers `htdocs/` sur le serveur
5. Sélectionner tout (Ctrl+A) et glisser-déposer vers la droite
6. Durée estimée : 5-15 minutes selon la connexion

#### 4.5 — Sécuriser le fichier .env
Le fichier `.env` doit être **un niveau AU-DESSUS** de `htdocs/` :
```
Serveur IONOS/
├── .env                 ← ICI (inaccessible depuis le web)
└── htdocs/
    ├── index.html
    └── ...
```

Dans `src/php/db.php`, le chemin est déjà configuré pour chercher `.env` un niveau au-dessus :
```php
// Déjà configuré dans db.php :
$envFile = dirname(__DIR__, 3) . '/.env';
```

### Méthode B : Git + SSH (IONOS VPS ou Deploy)
```bash
# Sur le serveur IONOS via SSH
ssh user@votre-serveur.ionos.com

cd /var/www/html
git clone https://github.com/votre-repo/lumiere-sens.git .

# Compiler TS si Node.js disponible
npm install -g typescript && tsc

# Configurer les permissions
chmod 755 -R public/
chmod 600 .env
```

---

## 5. CONFIGURATION BASE DE DONNÉES {#base-de-donnees}

### 5.1 — Créer la base sur IONOS
1. Espace client IONOS → **Bases de données**
2. Cliquer **Créer une base de données MySQL**
3. Choisir **MySQL 8.0** ou **MariaDB 10.6**
4. Noter : hôte, nom de la BDD, utilisateur, mot de passe

### 5.2 — Importer le schéma
1. Espace client IONOS → Bases de données → **phpMyAdmin**
2. Sélectionner votre base de données
3. Onglet **Importer**
4. Choisir le fichier `src/sql/schema.sql`
5. Cliquer **Exécuter**

✅ La base est créée avec les tables, données de démonstration et triggers.

### 5.3 — Vérifier l'import
Dans phpMyAdmin, vous devriez voir ces tables :
- `categories` (4 lignes)
- `category_translations` (12 lignes)
- `products` (8 lignes)
- `product_translations` (24 lignes)
- `product_images` (4 lignes)
- `customers` (0 lignes)
- `orders` (0 lignes)
- `order_items` (0 lignes)
- `coupons` (4 lignes)
- `newsletter_subscribers` (0 lignes)

---

## 6. CONFIGURATION DES PAIEMENTS {#paiements}

### Stripe

#### Compte Stripe
1. Créer un compte sur [stripe.com](https://stripe.com)
2. Activer votre compte (vérification d'identité requise)
3. Tableau de bord → **Développeurs** → **Clés API**

#### Clés Stripe
```
STRIPE_PUBLISHABLE_KEY=pk_live_...   ← Clé publique (front)
STRIPE_SECRET_KEY=sk_live_...        ← Clé secrète (back, NE JAMAIS exposer)
STRIPE_WEBHOOK_SECRET=whsec_...      ← Pour les webhooks
```

**Mode test** (avant mise en prod) :
```
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
```
Carte test : `4242 4242 4242 4242` / exp: n'importe quelle date future / CVC: 123

#### Webhook Stripe (pour confirmer les paiements)
1. Stripe Dashboard → **Développeurs** → **Webhooks**
2. Ajouter un endpoint : `https://votre-domaine.com/api/webhook/stripe`
3. Événements à écouter : `payment_intent.succeeded`, `payment_intent.payment_failed`
4. Copier la clé `whsec_...` dans `.env`

### PayPal

#### Compte PayPal Business
1. [developer.paypal.com](https://developer.paypal.com)
2. Créer une application → noter `Client ID` et `Secret`
3. Mode Sandbox pour les tests, Live pour la production

#### Dans le HTML checkout.html
```html
<!-- Remplacer YOUR_PAYPAL_CLIENT_ID -->
<script src="https://www.paypal.com/sdk/js?client-id=YOUR_PAYPAL_CLIENT_ID&currency=EUR"></script>
```

---

## 7. VARIABLES D'ENVIRONNEMENT {#variables-environnement}

### Créer le fichier `.env`
```bash
# Copier depuis l'exemple
cp .env.example .env
nano .env  # ou vi .env
```

### Contenu complet du `.env`
```env
# === BASE DE DONNÉES ===
DB_HOST=votre-host-ionos.ionos.com
DB_PORT=3306
DB_NAME=lumiere_sens
DB_USER=votre_user_db
DB_PASS=votre_mot_de_passe_db

# === STRIPE ===
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# === PAYPAL ===
PAYPAL_CLIENT_ID=votre_client_id
PAYPAL_CLIENT_SECRET=votre_client_secret
PAYPAL_SANDBOX=false   # true en développement, false en production

# === EMAIL SMTP (ex: Mailjet) ===
SMTP_HOST=in-v3.mailjet.com
SMTP_PORT=587
SMTP_USER=votre_api_key_mailjet
SMTP_PASS=votre_secret_key_mailjet
SMTP_FROM=contact@votre-domaine.com
SMTP_FROM_NAME=Lumière & Sens

# === APPLICATION ===
APP_ENV=production   # development ou production
APP_URL=https://votre-domaine.com
APP_SECRET=une_chaine_aleatoire_32_chars_minimum

# === CACHE ===
CACHE_TTL=300  # Durée cache en secondes (5 minutes)
```

### ⚠️ SÉCURITÉ ABSOLUE
Le fichier `.env` ne doit JAMAIS :
- Être uploadé sur GitHub/GitLab
- Être accessible via un navigateur
- Être visible dans `htdocs/`

Ajouter `.env` dans `.gitignore` :
```
.env
*.env
```

---

## 8. GESTION HAUTE CHARGE {#haute-charge}

### Architecture mise en place

#### Cache à plusieurs niveaux
```
Requête → Cache navigateur (CSS/JS/images : 1 an)
        → Cache PHP fichier (API produits : 5 min)
        → MySQL connexion persistante (PDO pooling)
```

#### Optimisations activées
| Technique | Fichier | Gain |
|-----------|---------|------|
| Gzip compression | `.htaccess` | -70% poids transfert |
| Cache navigateur | `.htaccess` | -80% requêtes répétées |
| Cache API PHP | `cache.php` | -90% requêtes MySQL |
| PDO persistant | `db.php` | -50% temps connexion |
| Rate limiting | `cache.php` | Protection abus |
| Images lazy load | HTML | Chargement différé |
| Pagination | `products.php` | Limite résultats |

#### Pour aller plus loin (trafic très élevé)
1. **CDN** : Activer Cloudflare (gratuit) devant IONOS
   - Toutes les ressources statiques servies depuis le CDN
   - Protection DDoS incluse
   - Configuration : pointez votre DNS vers Cloudflare

2. **IONOS Scaling** : Passer sur IONOS VPS ou Cloud
   - PHP-FPM au lieu de mod_php
   - Redis pour le cache (remplace FileCache)
   - MySQL cluster

3. **Varnish** : Cache proxy pour pages HTML
   - Disponible sur IONOS Cloud

---

## 9. WCAG & ACCESSIBILITÉ {#accessibilite}

### Conformité implémentée

| Critère WCAG | Niveau | Implémentation |
|---|---|---|
| 1.1.1 Contenu non textuel | A | `alt` sur toutes les images |
| 1.3.1 Information et relations | A | HTML sémantique (`nav`, `main`, `aside`, `article`) |
| 1.4.1 Utilisation de la couleur | A | Jamais couleur seule, toujours double indicateur |
| 1.4.3 Contraste | AA | Ratio ≥ 4.5:1 sur tout le texte |
| 1.4.4 Redimensionnement | AA | Zoom 200% sans perte de contenu |
| 2.1.1 Clavier | A | Tout navigable au clavier |
| 2.4.1 Contourner les blocs | A | Skip links en haut de page |
| 2.4.3 Ordre de focus | A | Ordre logique dans le DOM |
| 2.4.6 En-têtes et étiquettes | AA | Labels sur tous les champs |
| 2.4.7 Visibilité du focus | AA | Outline visible sur tous les éléments |
| 4.1.2 Nom, rôle, valeur | A | `aria-*` sur tous les composants interactifs |
| 4.1.3 Messages d'état | AA | `aria-live` pour les annonces dynamiques |

### Boutons d'accessibilité
- **Dys** : Active la police OpenDyslexic + espacement amélioré
- **A+** : Cycle 100% → 120% → 140% de la taille de texte
- **👁** : Filtre SVG deutéranopie (daltonisme rouge-vert)

### Test d'accessibilité recommandé
```bash
# axe CLI (outil de test automatique)
npm install -g axe-cli
axe https://votre-domaine.com --tags wcag2aa

# Ou utiliser l'extension navigateur "axe DevTools"
# Chrome : https://chrome.google.com/webstore
```

---

## 10. INTERNATIONALISATION {#i18n}

### Langues supportées
| Code | Langue | Détection auto |
|------|--------|----------------|
| `fr` | Français | Oui (langue navigateur) |
| `en` | English | Oui |
| `de` | Deutsch | Oui |

### Fonctionnement
1. **Détection** : La langue du navigateur est détectée automatiquement
2. **Sauvegardes** : Le choix est mémorisé dans `localStorage`
3. **HTML** : L'attribut `lang` du `<html>` est mis à jour
4. **Contenu** : Tous les éléments avec `data-i18n="clé.sous-clé"` sont traduits

### Ajouter une traduction
Dans `src/ts/app.ts`, dans l'objet `translations` :
```typescript
fr: {
  ma_section: {
    ma_cle: "Mon texte en français",
  }
},
en: {
  ma_section: {
    ma_cle: "My text in English",
  }
},
de: {
  ma_section: {
    ma_cle: "Mein Text auf Deutsch",
  }
}
```

Puis dans le HTML :
```html
<p data-i18n="ma_section.ma_cle">Mon texte en français</p>
```

---

## 11. MAINTENANCE {#maintenance}

### Mise à jour du stock
Via phpMyAdmin ou votre interface admin :
```sql
UPDATE products SET stock_quantity = 50 WHERE sku = 'LS-BOG-001';
```

### Vider le cache après mise à jour produits
```bash
# Via SSH IONOS
find /tmp -name "ls_*" -delete
```

Ou appeler l'endpoint (à sécuriser avec une clé admin) :
```
GET /api/cache/flush?key=VOTRE_CLE_ADMIN
```

### Sauvegardes automatiques
IONOS propose des sauvegardes automatiques sur les offres business.
Pour la base de données, activer dans l'espace client :
**Hébergement** → **Base de données** → **Sauvegarde automatique**

### Monitoring
- **Uptime** : Utiliser UptimeRobot (gratuit) : uptimerobot.com
- **Erreurs PHP** : Vérifier les logs dans IONOS → **Logs d'accès**
- **Performance** : Google PageSpeed Insights : pagespeed.web.dev

---

## 🔗 LIENS UTILES

- Documentation IONOS : https://www.ionos.fr/assistance
- Stripe Dashboard : https://dashboard.stripe.com
- PayPal Developer : https://developer.paypal.com
- WCAG 2.1 : https://www.w3.org/TR/WCAG21/
- Validateur HTML W3C : https://validator.w3.org
- Axe (test accessibilité) : https://www.deque.com/axe/

---

*Dernière mise à jour : 2025 — Lumière & Sens*
