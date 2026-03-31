<?php
/**
 * =====================================================
 * checkout.php — Lumière & Sens
 * Traitement des commandes + paiements
 *
 * Flux de paiement :
 * 1. Le client soumet son panier (POST JSON)
 * 2. On vérifie les stocks (transaction MySQL)
 * 3. On crée l'intent de paiement (Stripe ou PayPal)
 * 4. On retourne l'URL/client_secret au front
 * 5. Le front redirige vers la page de paiement
 * 6. Le webhook confirme le paiement et finalise la commande
 *
 * Architecture haute charge :
 * - Transactions MySQL atomiques (stock - commande en une seule opération)
 * - Queue Redis optionnelle pour les emails (non-bloquant)
 * - Timeout strict sur les appels API paiement
 * =====================================================
 */

define('LS_APP', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/stock_manager.php';
require_once __DIR__ . '/email.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

// Méthode POST uniquement
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Méthode non autorisée']);
    exit;
}

// ---- Lire et valider le JSON entrant ----
$rawBody = file_get_contents('php://input');
$data = json_decode($rawBody, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['error' => 'Données invalides']);
    exit;
}

// ---- Jeton CSRF ----
session_start();
if (
    empty($data['csrf_token']) ||
    !hash_equals($_SESSION['csrf_token'] ?? '', $data['csrf_token'])
) {
    http_response_code(403);
    echo json_encode(['error' => 'Token CSRF invalide']);
    exit;
}

// ---- Validation des données commande ----
$validation = validateOrderData($data);
if (!$validation['valid']) {
    http_response_code(422);
    echo json_encode(['error' => $validation['errors']]);
    exit;
}

// ---- Traitement selon la méthode de paiement ----
$paymentMethod = $data['payment_method'] ?? 'stripe';

try {
    $result = match ($paymentMethod) {
        'stripe'  => processStripePayment($data),
        'paypal'  => processPayPalPayment($data),
        default   => throw new Exception('Méthode de paiement non supportée')
    };

    echo json_encode(['success' => true, ...$result]);
} catch (Exception $e) {
    error_log('[Checkout] Erreur paiement : ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Erreur de traitement du paiement. Veuillez réessayer.'
    ]);
}

/**
 * Traitement paiement Stripe
 *
 * Utilise Stripe Payment Intents API
 * Supporte : Visa, Mastercard, CB, AMEX, Apple Pay, Google Pay
 */
function processStripePayment(array $data): array
{
    // Charger la librairie Stripe (via Composer : composer require stripe/stripe-php)
    // Si pas de Composer sur IONOS, télécharger manuellement dans lib/
    if (!class_exists('\\Stripe\\Stripe')) {
        require_once __DIR__ . '/../../lib/stripe/init.php';
    }

    \Stripe\Stripe::setApiKey(getenv('STRIPE_SECRET_KEY'));

    $db = Database::getInstance();
    $stockManager = new StockManager($db);

    // ---- Vérification et réservation des stocks ----
    // IMPORTANT : dans une transaction atomique pour éviter
    // les surventes lors des pics de trafic
    $db->beginTransaction();

    try {
        $items = $data['items'];
        $reservations = [];

        foreach ($items as $item) {
            $productId = (int)$item['id'];
            $quantity  = (int)$item['quantity'];

            // Verrouiller la ligne produit (FOR UPDATE)
            $stmt = $db->query(
                "SELECT id, price, stock_quantity, name FROM products WHERE id = :id FOR UPDATE",
                [':id' => $productId]
            );
            $product = $stmt->fetch();

            if (!$product) {
                throw new Exception("Produit #{$productId} introuvable");
            }

            if ($product['stock_quantity'] < $quantity) {
                throw new Exception(
                    "Stock insuffisant pour '{$product['name']}' " .
                    "(disponible : {$product['stock_quantity']}, demandé : {$quantity})"
                );
            }

            $reservations[] = [
                'id'       => $productId,
                'quantity' => $quantity,
                'price'    => (float)$product['price'],
                'name'     => $product['name'],
            ];
        }

        // Calculer le total côté serveur (ne JAMAIS faire confiance au total du client)
        $total = 0;
        foreach ($reservations as $r) {
            $total += $r['price'] * $r['quantity'];
        }

        // Appliquer le code promo si présent
        $discount = 0;
        $couponCode = trim($data['coupon_code'] ?? '');
        if ($couponCode) {
            $discount = applyCoupon($couponCode, $total, $db);
            $total -= $discount;
        }

        // Frais de livraison
        $shipping = calculateShipping($data['shipping_address']['country'] ?? 'FR', $total);
        $totalWithShipping = $total + $shipping;

        // Créer l'enregistrement de commande (statut : pending)
        $db->query("
            INSERT INTO orders (
                customer_email, customer_name,
                shipping_address, billing_address,
                subtotal, discount, shipping_cost, total,
                coupon_code, payment_method, status,
                lang, ip_address, created_at
            ) VALUES (
                :email, :name,
                :shipping_addr, :billing_addr,
                :subtotal, :discount, :shipping, :total,
                :coupon, 'stripe', 'pending',
                :lang, :ip, NOW()
            )
        ", [
            ':email'        => filter_var($data['customer']['email'], FILTER_SANITIZE_EMAIL),
            ':name'         => htmlspecialchars($data['customer']['name'], ENT_QUOTES, 'UTF-8'),
            ':shipping_addr'=> json_encode($data['shipping_address']),
            ':billing_addr' => json_encode($data['billing_address'] ?? $data['shipping_address']),
            ':subtotal'     => round($total + $discount, 2),
            ':discount'     => round($discount, 2),
            ':shipping'     => round($shipping, 2),
            ':total'        => round($totalWithShipping, 2),
            ':coupon'       => $couponCode ?: null,
            ':lang'         => in_array($data['lang'] ?? 'fr', ['fr', 'en', 'de']) ? $data['lang'] : 'fr',
            ':ip'           => $_SERVER['REMOTE_ADDR'] ?? '',
        ]);

        $orderId = (int)$db->lastInsertId();

        // Insérer les lignes de commande
        foreach ($reservations as $r) {
            $db->query("
                INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price)
                VALUES (:order_id, :product_id, :quantity, :unit_price, :total_price)
            ", [
                ':order_id'    => $orderId,
                ':product_id'  => $r['id'],
                ':quantity'    => $r['quantity'],
                ':unit_price'  => $r['price'],
                ':total_price' => $r['price'] * $r['quantity'],
            ]);

            // Décrémenter le stock (réservation)
            $db->query("
                UPDATE products
                SET stock_quantity = stock_quantity - :qty,
                    stock_reserved = stock_reserved + :qty
                WHERE id = :id AND stock_quantity >= :qty
            ", [':qty' => $r['quantity'], ':id' => $r['id']]);
        }

        // Créer le PaymentIntent Stripe
        $intent = \Stripe\PaymentIntent::create([
            'amount'      => (int)round($totalWithShipping * 100), // En centimes
            'currency'    => 'eur',
            'description' => "Lumière & Sens — Commande #{$orderId}",
            'metadata'    => [
                'order_id'    => $orderId,
                'customer'    => $data['customer']['email'],
            ],
            'receipt_email' => $data['customer']['email'],
        ]);

        // Sauvegarder l'ID Stripe sur la commande
        $db->query(
            "UPDATE orders SET stripe_payment_intent = :pi WHERE id = :id",
            [':pi' => $intent->id, ':id' => $orderId]
        );

        // Valider la transaction
        $db->commit();

        return [
            'client_secret' => $intent->client_secret,
            'order_id'      => $orderId,
            'total'         => round($totalWithShipping, 2),
        ];

    } catch (Exception $e) {
        $db->rollback();
        throw $e;
    }
}

/**
 * Traitement paiement PayPal
 * Utilise l'API PayPal Orders v2
 */
function processPayPalPayment(array $data): array
{
    $clientId     = getenv('PAYPAL_CLIENT_ID');
    $clientSecret = getenv('PAYPAL_CLIENT_SECRET');
    $sandbox      = getenv('PAYPAL_SANDBOX') === 'true'; // Désactiver en production !

    $baseUrl = $sandbox
        ? 'https://api-m.sandbox.paypal.com'
        : 'https://api-m.paypal.com';

    // Obtenir le token d'accès PayPal
    $tokenResponse = makeHttpRequest($baseUrl . '/v1/oauth2/token', 'POST', [
        'grant_type' => 'client_credentials',
    ], [
        'Authorization: Basic ' . base64_encode("{$clientId}:{$clientSecret}"),
        'Content-Type: application/x-www-form-urlencoded',
    ]);

    $token = $tokenResponse['access_token'] ?? null;
    if (!$token) {
        throw new Exception('Authentification PayPal échouée');
    }

    // Calculer le total (idem Stripe, côté serveur)
    $total = calculateOrderTotal($data);

    // Créer l'ordre PayPal
    $orderData = [
        'intent' => 'CAPTURE',
        'purchase_units' => [[
            'amount' => [
                'currency_code' => 'EUR',
                'value'         => number_format($total['grand_total'], 2, '.', ''),
            ],
            'description' => 'Lumière & Sens — Bougies & Parfums',
        ]],
        'application_context' => [
            'return_url' => (isset($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . '/confirmation.html',
            'cancel_url' => (isset($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . '/panier.html',
        ],
    ];

    $ppOrder = makeHttpRequest($baseUrl . '/v2/checkout/orders', 'POST', $orderData, [
        'Authorization: Bearer ' . $token,
        'Content-Type: application/json',
    ]);

    // Trouver l'URL d'approbation
    $approveUrl = null;
    foreach ($ppOrder['links'] ?? [] as $link) {
        if ($link['rel'] === 'approve') {
            $approveUrl = $link['href'];
            break;
        }
    }

    if (!$approveUrl) {
        throw new Exception('URL PayPal non reçue');
    }

    return [
        'paypal_order_id' => $ppOrder['id'],
        'approve_url'     => $approveUrl,
        'total'           => $total['grand_total'],
    ];
}

/**
 * Calcule le total d'une commande côté serveur
 * Ne jamais faire confiance au total envoyé par le client
 */
function calculateOrderTotal(array $data): array
{
    $db = Database::getInstance();
    $subtotal = 0;

    foreach ($data['items'] as $item) {
        $stmt = $db->query(
            "SELECT price FROM products WHERE id = :id AND is_active = 1",
            [':id' => (int)$item['id']]
        );
        $product = $stmt->fetch();
        if ($product) {
            $subtotal += (float)$product['price'] * (int)$item['quantity'];
        }
    }

    $shipping = calculateShipping($data['shipping_address']['country'] ?? 'FR', $subtotal);
    $grandTotal = $subtotal + $shipping;

    return compact('subtotal', 'shipping', 'grandTotal');
}

/**
 * Calcule les frais de livraison selon la destination
 * et le montant (livraison offerte à partir de 50€ en France)
 */
function calculateShipping(string $country, float $subtotal): float
{
    // France et DOM-TOM
    if (in_array($country, ['FR', 'GP', 'MQ', 'GF', 'RE', 'PM', 'MF', 'BL', 'WF', 'YT', 'NC', 'PF'])) {
        return $subtotal >= 50 ? 0 : 4.90;
    }

    // Zone EU
    $euZone = ['BE', 'CH', 'LU', 'DE', 'ES', 'IT', 'NL', 'AT', 'PT'];
    if (in_array($country, $euZone)) {
        return $subtotal >= 75 ? 0 : 8.90;
    }

    // Canada, US, monde
    return 14.90;
}

/**
 * Applique un code promo et retourne la remise
 */
function applyCoupon(string $code, float $total, Database $db): float
{
    $stmt = $db->query("
        SELECT * FROM coupons
        WHERE code = :code
          AND is_active = 1
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (max_uses IS NULL OR uses_count < max_uses)
    ", [':code' => strtoupper($code)]);

    $coupon = $stmt->fetch();
    if (!$coupon) return 0;

    // Calculer la remise
    if ($coupon['type'] === 'percent') {
        return $total * ($coupon['value'] / 100);
    } elseif ($coupon['type'] === 'fixed') {
        return min($coupon['value'], $total);
    }

    return 0;
}

/**
 * Valide les données d'une commande
 * Retourne [valid => bool, errors => array]
 */
function validateOrderData(array $data): array
{
    $errors = [];

    if (empty($data['items']) || !is_array($data['items'])) {
        $errors[] = 'Le panier est vide';
    }

    if (empty($data['customer']['email']) || !filter_var($data['customer']['email'], FILTER_VALIDATE_EMAIL)) {
        $errors[] = 'Email invalide';
    }

    if (empty($data['customer']['name']) || strlen(trim($data['customer']['name'])) < 2) {
        $errors[] = 'Nom invalide';
    }

    $requiredAddress = ['address', 'city', 'zip', 'country'];
    foreach ($requiredAddress as $field) {
        if (empty($data['shipping_address'][$field])) {
            $errors[] = "Champ adresse manquant : {$field}";
        }
    }

    return ['valid' => empty($errors), 'errors' => $errors];
}

/**
 * Effectue une requête HTTP cURL
 * Utilisé pour les APIs PayPal
 */
function makeHttpRequest(string $url, string $method, array $data, array $headers): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10, // Timeout strict pour haute charge
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_USERAGENT      => 'LumiereSens/1.0',
    ]);

    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        $contentType = implode('|', $headers);
        if (str_contains($contentType, 'application/json')) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
        } else {
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($data));
        }
    }

    $response = curl_exec($ch);
    $httpCode  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if (!$response || $httpCode >= 400) {
        throw new Exception("Erreur API externe (HTTP {$httpCode})");
    }

    return json_decode($response, true) ?? [];
}
