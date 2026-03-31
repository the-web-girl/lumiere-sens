-- =====================================================
-- schema.sql — Lumière & Sens
-- Schéma complet de la base de données MySQL/MariaDB
--
-- Compatible : MySQL 5.7+ / MariaDB 10.3+
-- Encodage  : utf8mb4 (supporte emojis + accents)
-- Collation : utf8mb4_unicode_ci (tri insensible casse)
--
-- À importer sur IONOS via phpMyAdmin ou SSH :
--   mysql -u USER -p DATABASE < schema.sql
-- =====================================================

-- Créer la base si elle n'existe pas
CREATE DATABASE IF NOT EXISTS `lumiere_sens`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `lumiere_sens`;

-- Désactiver les vérifications FK pendant l'import
SET FOREIGN_KEY_CHECKS = 0;

-- =====================================================
-- TABLE : categories
-- =====================================================
DROP TABLE IF EXISTS `categories`;
CREATE TABLE `categories` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug`        VARCHAR(100) NOT NULL UNIQUE COMMENT 'URL slug : bougies, parfums, coffrets',
  `parent_id`   INT UNSIGNED DEFAULT NULL COMMENT 'Sous-catégorie (NULL = racine)',
  `sort_order`  SMALLINT UNSIGNED DEFAULT 0,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON DELETE SET NULL,
  INDEX `idx_slug` (`slug`),
  INDEX `idx_parent` (`parent_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Traductions des catégories (FR / EN / DE)
DROP TABLE IF EXISTS `category_translations`;
CREATE TABLE `category_translations` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT UNSIGNED NOT NULL,
  `lang`        CHAR(2) NOT NULL COMMENT 'fr, en, de',
  `name`        VARCHAR(200) NOT NULL,
  `description` TEXT,
  `meta_title`  VARCHAR(200),
  `meta_desc`   VARCHAR(300),

  UNIQUE KEY `uq_cat_lang` (`category_id`, `lang`),
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : products
-- =====================================================
DROP TABLE IF EXISTS `products`;
CREATE TABLE `products` (
  `id`             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `sku`            VARCHAR(50) NOT NULL UNIQUE COMMENT 'Code article unique',
  `slug`           VARCHAR(200) NOT NULL UNIQUE COMMENT 'URL du produit',
  `category_id`    INT UNSIGNED NOT NULL,
  `price`          DECIMAL(10,2) NOT NULL COMMENT 'Prix de vente TTC en EUR',
  `compare_price`  DECIMAL(10,2) DEFAULT NULL COMMENT 'Prix barré (avant promo)',
  `cost_price`     DECIMAL(10,2) DEFAULT NULL COMMENT 'Prix de revient (non affiché)',

  -- Gestion stock haute charge
  `stock_quantity` INT NOT NULL DEFAULT 0 COMMENT 'Stock physique disponible',
  `stock_reserved` INT NOT NULL DEFAULT 0 COMMENT 'Réservé (commandes en cours)',
  `stock_min`      INT NOT NULL DEFAULT 5 COMMENT 'Seuil alerte stock bas',
  `is_unlimited`   TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Stock illimité (produit numérique)',

  -- Attributs produit
  `weight_grams`   SMALLINT UNSIGNED DEFAULT NULL,
  `burn_time_hours`SMALLINT UNSIGNED DEFAULT NULL COMMENT 'Durée combustion bougies',
  `volume_ml`      SMALLINT UNSIGNED DEFAULT NULL COMMENT 'Volume diffuseurs',

  -- Marketing & visibilité
  `is_active`      TINYINT(1) NOT NULL DEFAULT 1,
  `is_featured`    TINYINT(1) NOT NULL DEFAULT 0,
  `is_new`         TINYINT(1) NOT NULL DEFAULT 0,
  `is_bestseller`  TINYINT(1) NOT NULL DEFAULT 0,

  -- Statistiques
  `views_count`    INT UNSIGNED DEFAULT 0,
  `orders_count`   INT UNSIGNED DEFAULT 0,
  `rating_avg`     DECIMAL(3,2) DEFAULT NULL,
  `rating_count`   INT UNSIGNED DEFAULT 0,

  -- SEO
  `meta_title`     VARCHAR(200),
  `meta_desc`      VARCHAR(300),

  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`),
  INDEX `idx_category`  (`category_id`),
  INDEX `idx_active`    (`is_active`),
  INDEX `idx_featured`  (`is_featured`),
  INDEX `idx_stock`     (`stock_quantity`),
  INDEX `idx_slug`      (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Traductions des produits (FR / EN / DE)
DROP TABLE IF EXISTS `product_translations`;
CREATE TABLE `product_translations` (
  `id`                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id`        INT UNSIGNED NOT NULL,
  `lang`              CHAR(2) NOT NULL,
  `name`              VARCHAR(300) NOT NULL,
  `short_description` VARCHAR(500),
  `description`       LONGTEXT COMMENT 'HTML complet de la description',
  `ingredients`       TEXT COMMENT 'Liste ingrédients / composition',

  UNIQUE KEY `uq_prod_lang` (`product_id`, `lang`),
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  FULLTEXT INDEX `ft_search` (`name`, `short_description`) COMMENT 'Recherche fulltext MySQL'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Images produits
DROP TABLE IF EXISTS `product_images`;
CREATE TABLE `product_images` (
  `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id` INT UNSIGNED NOT NULL,
  `url`        VARCHAR(500) NOT NULL,
  `alt_text`   VARCHAR(300) COMMENT 'WCAG : texte alternatif obligatoire',
  `position`   TINYINT UNSIGNED DEFAULT 1,
  `width`      SMALLINT UNSIGNED,
  `height`     SMALLINT UNSIGNED,

  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_product_pos` (`product_id`, `position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Avis clients
DROP TABLE IF EXISTS `product_reviews`;
CREATE TABLE `product_reviews` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id`  INT UNSIGNED NOT NULL,
  `order_id`    INT UNSIGNED DEFAULT NULL COMMENT 'NULL = avis non vérifié',
  `author_name` VARCHAR(100) NOT NULL,
  `rating`      TINYINT UNSIGNED NOT NULL CHECK (`rating` BETWEEN 1 AND 5),
  `comment`     TEXT,
  `is_approved` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Modération manuelle',
  `is_verified` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Achat vérifié',
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_product_approved` (`product_id`, `is_approved`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : customers
-- =====================================================
DROP TABLE IF EXISTS `customers`;
CREATE TABLE `customers` (
  `id`              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `email`           VARCHAR(255) NOT NULL UNIQUE,
  `first_name`      VARCHAR(100),
  `last_name`       VARCHAR(100),
  `phone`           VARCHAR(30),
  `password_hash`   VARCHAR(255) COMMENT 'bcrypt, NULL = commande invité',

  -- RGPD / CCPA / PIPEDA
  `newsletter_opt_in`      TINYINT(1) NOT NULL DEFAULT 0,
  `newsletter_opt_in_date` DATETIME DEFAULT NULL,
  `marketing_opt_in`       TINYINT(1) NOT NULL DEFAULT 0,
  `gdpr_consent_date`      DATETIME DEFAULT NULL,
  `lang_preference`        CHAR(2) DEFAULT 'fr',

  -- Sécurité
  `login_attempts`   TINYINT UNSIGNED DEFAULT 0,
  `locked_until`     DATETIME DEFAULT NULL,
  `last_login`       DATETIME DEFAULT NULL,

  `created_at`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX `idx_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Adresses clients
DROP TABLE IF EXISTS `customer_addresses`;
CREATE TABLE `customer_addresses` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `customer_id` INT UNSIGNED NOT NULL,
  `type`        ENUM('billing','shipping') NOT NULL DEFAULT 'shipping',
  `is_default`  TINYINT(1) DEFAULT 0,
  `first_name`  VARCHAR(100),
  `last_name`   VARCHAR(100),
  `company`     VARCHAR(200),
  `address`     VARCHAR(300) NOT NULL,
  `address2`    VARCHAR(300),
  `city`        VARCHAR(100) NOT NULL,
  `zip`         VARCHAR(20) NOT NULL,
  `state`       VARCHAR(100),
  `country`     CHAR(2) NOT NULL DEFAULT 'FR',
  `phone`       VARCHAR(30),

  FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE,
  INDEX `idx_customer` (`customer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : orders
-- =====================================================
DROP TABLE IF EXISTS `orders`;
CREATE TABLE `orders` (
  `id`                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_number`          VARCHAR(20) NOT NULL UNIQUE COMMENT 'Numéro lisible : LS-2025-00001',
  `customer_id`           INT UNSIGNED DEFAULT NULL COMMENT 'NULL = commande invité',
  `customer_email`        VARCHAR(255) NOT NULL,
  `customer_name`         VARCHAR(200) NOT NULL,

  -- Adresses (JSON pour flexibilité)
  `shipping_address`      JSON NOT NULL,
  `billing_address`       JSON NOT NULL,

  -- Totaux
  `subtotal`              DECIMAL(10,2) NOT NULL,
  `discount`              DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `shipping_cost`         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `tax_amount`            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `total`                 DECIMAL(10,2) NOT NULL,

  -- Paiement
  `payment_method`        ENUM('stripe','paypal','free') NOT NULL,
  `stripe_payment_intent` VARCHAR(200) DEFAULT NULL,
  `paypal_order_id`       VARCHAR(200) DEFAULT NULL,
  `paid_at`               DATETIME DEFAULT NULL,

  -- Statut commande
  `status` ENUM(
    'pending',      -- En attente paiement
    'paid',         -- Payée, à préparer
    'processing',   -- En préparation
    'shipped',      -- Expédiée
    'delivered',    -- Livrée
    'cancelled',    -- Annulée
    'refunded'      -- Remboursée
  ) NOT NULL DEFAULT 'pending',

  -- Livraison
  `tracking_number`       VARCHAR(100) DEFAULT NULL,
  `carrier`               VARCHAR(50) DEFAULT NULL,
  `shipped_at`            DATETIME DEFAULT NULL,

  -- Promo
  `coupon_code`           VARCHAR(50) DEFAULT NULL,

  -- Métadonnées
  `lang`                  CHAR(2) DEFAULT 'fr',
  `ip_address`            VARCHAR(45),
  `notes`                 TEXT COMMENT 'Notes internes admin',
  `customer_notes`        TEXT COMMENT 'Instructions client',

  `created_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL,
  INDEX `idx_email`       (`customer_email`),
  INDEX `idx_status`      (`status`),
  INDEX `idx_paid_at`     (`paid_at`),
  INDEX `idx_created`     (`created_at`),
  INDEX `idx_order_num`   (`order_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lignes de commande
DROP TABLE IF EXISTS `order_items`;
CREATE TABLE `order_items` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_id`    INT UNSIGNED NOT NULL,
  `product_id`  INT UNSIGNED NOT NULL,
  `product_name`VARCHAR(300) NOT NULL COMMENT 'Snapshot nom au moment de la commande',
  `quantity`    SMALLINT UNSIGNED NOT NULL,
  `unit_price`  DECIMAL(10,2) NOT NULL,
  `total_price` DECIMAL(10,2) NOT NULL,
  `sku`         VARCHAR(50),

  FOREIGN KEY (`order_id`)   REFERENCES `orders`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE RESTRICT,
  INDEX `idx_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historique des statuts de commande
DROP TABLE IF EXISTS `order_status_history`;
CREATE TABLE `order_status_history` (
  `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `order_id`   INT UNSIGNED NOT NULL,
  `old_status` VARCHAR(50),
  `new_status` VARCHAR(50) NOT NULL,
  `comment`    TEXT,
  `created_by` VARCHAR(100) DEFAULT 'system',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : coupons (codes promo)
-- =====================================================
DROP TABLE IF EXISTS `coupons`;
CREATE TABLE `coupons` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `code`        VARCHAR(50) NOT NULL UNIQUE,
  `type`        ENUM('percent','fixed') NOT NULL,
  `value`       DECIMAL(10,2) NOT NULL COMMENT 'Valeur : % ou EUR',
  `min_order`   DECIMAL(10,2) DEFAULT NULL COMMENT 'Montant minimum commande',
  `max_uses`    INT UNSIGNED DEFAULT NULL COMMENT 'NULL = illimité',
  `uses_count`  INT UNSIGNED NOT NULL DEFAULT 0,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `expires_at`  DATETIME DEFAULT NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX `idx_code` (`code`),
  INDEX `idx_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : newsletter_subscribers
-- =====================================================
DROP TABLE IF EXISTS `newsletter_subscribers`;
CREATE TABLE `newsletter_subscribers` (
  `id`            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `email`         VARCHAR(255) NOT NULL UNIQUE,
  `lang`          CHAR(2) DEFAULT 'fr',
  `coupon_sent`   TINYINT(1) DEFAULT 0,
  `confirmed`     TINYINT(1) DEFAULT 0 COMMENT 'Double opt-in',
  `confirm_token` VARCHAR(64) DEFAULT NULL,
  `source`        VARCHAR(100) DEFAULT 'website' COMMENT 'popup, footer, checkout...',
  `ip_address`    VARCHAR(45),
  `subscribed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `unsubscribed_at` DATETIME DEFAULT NULL,

  INDEX `idx_email`     (`email`),
  INDEX `idx_confirmed` (`confirmed`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- TABLE : stock_movements (audit stock)
-- =====================================================
DROP TABLE IF EXISTS `stock_movements`;
CREATE TABLE `stock_movements` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `product_id`  INT UNSIGNED NOT NULL,
  `type`        ENUM('in','out','adjustment','return') NOT NULL,
  `quantity`    INT NOT NULL,
  `reason`      VARCHAR(200),
  `order_id`    INT UNSIGNED DEFAULT NULL,
  `created_by`  VARCHAR(100) DEFAULT 'system',
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
  INDEX `idx_product` (`product_id`),
  INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- DONNÉES INITIALES
-- =====================================================

-- Catégories
INSERT INTO `categories` (`slug`, `sort_order`) VALUES
  ('bougies',   1),
  ('parfums',   2),
  ('coffrets',  3),
  ('nouveautes',4);

INSERT INTO `category_translations` (`category_id`, `lang`, `name`, `description`) VALUES
  (1, 'fr', 'Bougies',              'Bougies artisanales aux parfums naturels'),
  (1, 'en', 'Candles',              'Handcrafted candles with natural fragrances'),
  (1, 'de', 'Kerzen',               'Handgefertigte Kerzen mit natürlichen Düften'),
  (2, 'fr', "Parfums d'intérieur",  'Diffuseurs et sprays pour parfumer votre maison'),
  (2, 'en', 'Home Fragrances',      'Diffusers and sprays for your home'),
  (2, 'de', 'Raumdüfte',            'Diffusoren und Sprays für Ihr Zuhause'),
  (3, 'fr', 'Coffrets cadeaux',     'Coffrets prêts à offrir'),
  (3, 'en', 'Gift Sets',            'Ready to gift boxes'),
  (3, 'de', 'Geschenksets',         'Geschenkfertige Sets'),
  (4, 'fr', 'Nouveautés',           'Nos dernières créations'),
  (4, 'en', 'New Arrivals',         'Our latest creations'),
  (4, 'de', 'Neuheiten',            'Unsere neuesten Kreationen');

-- Produits de démonstration
INSERT INTO `products` (`sku`, `slug`, `category_id`, `price`, `compare_price`, `stock_quantity`, `stock_min`, `is_active`, `is_featured`, `is_bestseller`, `rating_avg`, `rating_count`) VALUES
  ('LS-BOG-001', 'bougie-vanille-ambre',      1, 28.90, NULL,  120, 10, 1, 1, 1, 4.8, 127),
  ('LS-BOG-002', 'bougie-figue-cedre',        1, 26.90, NULL,  85,  10, 1, 1, 1, 4.9, 203),
  ('LS-PAR-001', 'diffuseur-rose-santal',     2, 34.50, NULL,  60,  8,  1, 1, 0, 4.7, 89),
  ('LS-COF-001', 'coffret-decouverte-3',      3, 69.00, 85.00, 45,  5,  1, 1, 0, 5.0, 56),
  ('LS-BOG-003', 'bougie-jasmin-musc',        1, 24.90, NULL,  95,  10, 1, 0, 0, 4.6, 64),
  ('LS-PAR-002', 'spray-ambiance-lavande',    2, 19.90, NULL,  150, 15, 1, 0, 0, 4.5, 32),
  ('LS-BOG-004', 'bougie-cassis-bergamote',   1, 28.90, NULL,  0,   10, 1, 0, 0, 4.7, 18),
  ('LS-COF-002', 'coffret-noel-luxe',         3, 95.00, NULL,  30,  5,  1, 1, 0, 5.0, 12);

INSERT INTO `product_translations` (`product_id`, `lang`, `name`, `short_description`, `description`) VALUES
  -- Vanille & Ambre FR/EN/DE
  (1,'fr','Bougie Vanille & Ambre',       'Bougie artisanale cire de soja, 200g — 45h de combustion. Parfum gourmand et enveloppant.','<p>Notre bestseller depuis 2020...</p>'),
  (1,'en','Vanilla & Amber Candle',       'Soy wax handcrafted candle, 200g — 45h burn time. A warm, gourmand scent.','<p>Our bestseller since 2020...</p>'),
  (1,'de','Vanille & Bernstein Kerze',    'Handgefertigte Sojakerze, 200g — 45h Brennzeit. Ein warmer, wohliger Duft.','<p>Unser Bestseller seit 2020...</p>'),
  -- Figue & Cèdre FR/EN/DE
  (2,'fr','Bougie Figue & Cèdre',         'Bougie cire végétale, 180g — 40h de combustion. Boisé et fruité, parfait pour l\'automne.','<p>Figue fraîche et cèdre chaud...</p>'),
  (2,'en','Fig & Cedar Candle',           'Vegetal wax candle, 180g — 40h burn time. Woody and fruity, perfect for autumn.','<p>Fresh fig and warm cedar...</p>'),
  (2,'de','Feige & Zeder Kerze',          'Vegetabile Wachskerze, 180g — 40h Brennzeit. Holzig-fruchtig, perfekt für den Herbst.','<p>Frische Feige und warme Zeder...</p>'),
  -- Diffuseur Rose & Santal
  (3,'fr','Diffuseur Rose & Bois de Santal','Diffuseur à tiges, 100ml — jusqu\'à 8 semaines. Floral et boisé, pour une ambiance sereine.','<p>Rose de mai et santal blanc...</p>'),
  (3,'en','Rose & Sandalwood Diffuser',   'Reed diffuser, 100ml — up to 8 weeks. Floral and woody, for a serene atmosphere.','<p>May rose and white sandalwood...</p>'),
  (3,'de','Rosen & Sandelholz Diffusor',  'Stäbchendiffusor, 100ml — bis zu 8 Wochen. Blumig-holzig für eine ruhige Atmosphäre.','<p>Mairose und weißes Sandelholz...</p>'),
  -- Coffret Découverte
  (4,'fr','Coffret Découverte 3 bougies', '3 bougies artisanales au choix, emballage cadeau inclus. Idée cadeau parfaite.','<p>Le coffret idéal pour découvrir...</p>'),
  (4,'en','Discovery Gift Set — 3 candles','3 handcrafted candles of your choice, gift packaging included.','<p>The perfect set to discover...</p>'),
  (4,'de','Entdeckungs-Geschenkset 3 Kerzen','3 handgefertigte Kerzen nach Wahl, inklusive Geschenkverpackung.','<p>Das ideale Set zum Entdecken...</p>');

INSERT INTO `product_images` (`product_id`, `url`, `alt_text`, `position`) VALUES
  (1, 'https://images.unsplash.com/photo-1608181831718-c9fbc4c50f79?w=600&q=80', 'Bougie artisanale Vanille et Ambre sur fond neutre', 1),
  (2, 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?w=600&q=80', 'Bougie Figue et Cèdre dans son contenant en verre', 1),
  (3, 'https://images.unsplash.com/photo-1616485828792-c5b0bde01b7d?w=600&q=80', 'Diffuseur Rose et Bois de Santal avec tiges en rotin', 1),
  (4, 'https://images.unsplash.com/photo-1604519584232-c74b26c44f33?w=600&q=80', 'Coffret découverte trois bougies artisanales emballé', 1);

-- Coupon de bienvenue newsletter
INSERT INTO `coupons` (`code`, `type`, `value`, `min_order`, `max_uses`, `is_active`) VALUES
  ('BIENVENUE10', 'percent', 10.00, 30.00, NULL, 1),
  ('WELCOME10',   'percent', 10.00, 30.00, NULL, 1),
  ('WILLKOMMEN10','percent', 10.00, 30.00, NULL, 1),
  ('NOEL2025',    'percent', 15.00, 50.00, 200,  1);

-- Réactiver FK
SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================
-- TRIGGER : Numéro de commande auto (LS-YYYY-NNNNN)
-- =====================================================
DELIMITER $$
CREATE TRIGGER `set_order_number` BEFORE INSERT ON `orders`
FOR EACH ROW
BEGIN
  SET NEW.order_number = CONCAT(
    'LS-',
    YEAR(NOW()),
    '-',
    LPAD(
      (SELECT IFNULL(MAX(id), 0) + 1 FROM orders),
      5, '0'
    )
  );
END$$

-- TRIGGER : Journaliser les changements de statut commande
CREATE TRIGGER `log_order_status_change` AFTER UPDATE ON `orders`
FOR EACH ROW
BEGIN
  IF OLD.status != NEW.status THEN
    INSERT INTO order_status_history (order_id, old_status, new_status, created_by)
    VALUES (NEW.id, OLD.status, NEW.status, 'system');
  END IF;
END$$

-- TRIGGER : Mettre à jour rating_avg automatiquement
CREATE TRIGGER `update_product_rating` AFTER INSERT ON `product_reviews`
FOR EACH ROW
BEGIN
  UPDATE products
  SET
    rating_avg   = (SELECT AVG(rating) FROM product_reviews WHERE product_id = NEW.product_id AND is_approved = 1),
    rating_count = (SELECT COUNT(*)    FROM product_reviews WHERE product_id = NEW.product_id AND is_approved = 1)
  WHERE id = NEW.product_id;
END$$
DELIMITER ;

-- =====================================================
-- INDEX FULLTEXT pour la recherche
-- =====================================================
ALTER TABLE `product_translations`
  ADD FULLTEXT INDEX `ft_product_search` (`name`, `short_description`, `description`);
