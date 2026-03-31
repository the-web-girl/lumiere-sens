<?php
/**
 * =====================================================
 * products.php — Lumière & Sens
 * API REST pour les produits
 *
 * Endpoints :
 * GET  ?action=list              → liste des produits
 * GET  ?action=get&id=1          → produit par ID
 * GET  ?action=category&cat=slug → produits par catégorie
 * POST ?action=update_stock       → admin : modif stock
 *
 * Gestion haute charge :
 * - Cache fichier JSON (TTL 5 minutes)
 * - Headers de cache HTTP
 * - Rate limiting basique par IP
 * - Compression gzip
 * =====================================================
 */

define('LS_APP', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/cache.php';
require_once __DIR__ . '/rate_limiter.php';

// ---- Headers CORS et Content-Type ----
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

// Compression gzip pour les réponses volumineuses
if (function_exists('ob_gzhandler')) {
    ob_start('ob_gzhandler');
}

// ---- Rate Limiting — protection contre les abus ----
$rateLimiter = new RateLimiter();
if (!$rateLimiter->check($_SERVER['REMOTE_ADDR'] ?? 'unknown')) {
    http_response_code(429);
    echo json_encode(['error' => 'Too many requests. Please wait.']);
    exit;
}

// ---- Méthode HTTP ----
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'list';

try {
    switch ($action) {
        case 'list':
            echo getProductsList();
            break;

        case 'get':
            $id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
            if (!$id) {
                http_response_code(400);
                echo json_encode(['error' => 'ID invalide']);
                exit;
            }
            echo getProduct($id);
            break;

        case 'category':
            $cat = filter_input(INPUT_GET, 'cat', FILTER_SANITIZE_SPECIAL_CHARS);
            $lang = filter_input(INPUT_GET, 'lang', FILTER_SANITIZE_SPECIAL_CHARS) ?: 'fr';
            echo getProductsByCategory($cat, $lang);
            break;

        case 'search':
            $q = filter_input(INPUT_GET, 'q', FILTER_SANITIZE_SPECIAL_CHARS);
            $lang = filter_input(INPUT_GET, 'lang', FILTER_SANITIZE_SPECIAL_CHARS) ?: 'fr';
            echo searchProducts($q, $lang);
            break;

        case 'featured':
            echo getFeaturedProducts();
            break;

        default:
            http_response_code(404);
            echo json_encode(['error' => 'Action inconnue']);
    }
} catch (Exception $e) {
    error_log('[Products API] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Erreur serveur']);
}

/**
 * Retourne la liste complète des produits actifs
 * Avec cache fichier de 5 minutes pour haute charge
 */
function getProductsList(): string
{
    $cacheKey = 'products_list';
    $cache = new FileCache();

    // Vérifier le cache
    $cached = $cache->get($cacheKey);
    if ($cached !== null) {
        header('X-Cache: HIT');
        return $cached;
    }

    $db = Database::getInstance();
    $stmt = $db->query("
        SELECT
            p.id,
            p.slug,
            p.price,
            p.compare_price,
            p.stock_quantity,
            p.is_featured,
            p.rating_avg,
            p.rating_count,
            p.created_at,
            c.slug AS category_slug,
            pt.name,
            pt.description,
            pt.short_description,
            pi.url AS image_url,
            pi.alt_text
        FROM products p
        INNER JOIN categories c ON p.category_id = c.id
        LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.lang = 'fr'
        LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.position = 1
        WHERE p.is_active = 1
        ORDER BY p.is_featured DESC, p.created_at DESC
        LIMIT 50
    ");

    $products = $stmt->fetchAll();

    // Formater les données
    $result = array_map('formatProduct', $products);

    $json = json_encode([
        'success'  => true,
        'products' => $result,
        'count'    => count($result),
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

    // Mettre en cache 5 minutes (300 secondes)
    $cache->set($cacheKey, $json, 300);

    // Headers de cache HTTP pour les clients/CDN
    header('Cache-Control: public, max-age=300, s-maxage=600');
    header('ETag: "' . md5($json) . '"');

    return $json;
}

/**
 * Retourne un produit par son ID avec toutes ses traductions
 */
function getProduct(int $id): string
{
    $cacheKey = "product_{$id}";
    $cache = new FileCache();

    $cached = $cache->get($cacheKey);
    if ($cached !== null) {
        return $cached;
    }

    $db = Database::getInstance();

    // Infos produit
    $stmt = $db->query("
        SELECT p.*, c.slug AS category_slug
        FROM products p
        INNER JOIN categories c ON p.category_id = c.id
        WHERE p.id = :id AND p.is_active = 1
    ", [':id' => $id]);

    $product = $stmt->fetch();
    if (!$product) {
        http_response_code(404);
        return json_encode(['error' => 'Produit non trouvé']);
    }

    // Traductions (FR + EN + DE)
    $translations = $db->query("
        SELECT lang, name, description, short_description
        FROM product_translations
        WHERE product_id = :id
    ", [':id' => $id])->fetchAll(PDO::FETCH_KEY_PAIR | PDO::FETCH_UNIQUE);

    // Images du produit
    $images = $db->query("
        SELECT url, alt_text, position
        FROM product_images
        WHERE product_id = :id
        ORDER BY position ASC
    ", [':id' => $id])->fetchAll();

    // Avis clients (5 derniers)
    $reviews = $db->query("
        SELECT author_name, rating, comment, created_at
        FROM product_reviews
        WHERE product_id = :id AND is_approved = 1
        ORDER BY created_at DESC
        LIMIT 5
    ", [':id' => $id])->fetchAll();

    $result = [
        'success' => true,
        'product' => array_merge(
            formatProduct($product),
            ['translations' => $translations, 'images' => $images, 'reviews' => $reviews]
        ),
    ];

    $json = json_encode($result, JSON_UNESCAPED_UNICODE);
    $cache->set($cacheKey, $json, 300);

    return $json;
}

/**
 * Recherche de produits (utilisée par le moteur de recherche front)
 * Recherche dans les traductions de la langue demandée
 */
function searchProducts(string $query, string $lang): string
{
    // Validation de la langue
    $allowedLangs = ['fr', 'en', 'de'];
    $lang = in_array($lang, $allowedLangs) ? $lang : 'fr';

    // Limiter la longueur de la recherche
    $query = mb_substr(trim($query), 0, 100);
    if (strlen($query) < 2) {
        return json_encode(['success' => true, 'products' => []]);
    }

    $db = Database::getInstance();
    $searchTerm = '%' . $query . '%';

    $stmt = $db->query("
        SELECT
            p.id,
            p.price,
            p.stock_quantity,
            pt.name,
            pi.url AS image_url
        FROM products p
        INNER JOIN product_translations pt ON pt.product_id = p.id AND pt.lang = :lang
        LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.position = 1
        WHERE p.is_active = 1
          AND (pt.name LIKE :search OR pt.short_description LIKE :search)
        ORDER BY p.is_featured DESC, p.rating_avg DESC
        LIMIT 8
    ", [
        ':lang'   => $lang,
        ':search' => $searchTerm,
    ]);

    return json_encode([
        'success'  => true,
        'products' => $stmt->fetchAll(),
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * Produits par catégorie avec pagination
 */
function getProductsByCategory(string $category, string $lang): string
{
    $page  = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(24, max(6, (int)($_GET['limit'] ?? 12)));
    $offset = ($page - 1) * $limit;

    // Tri possible
    $sortOptions = [
        'popular'    => 'p.rating_count DESC',
        'price_asc'  => 'p.price ASC',
        'price_desc' => 'p.price DESC',
        'newest'     => 'p.created_at DESC',
    ];
    $sort = $sortOptions[$_GET['sort'] ?? ''] ?? 'p.is_featured DESC, p.rating_avg DESC';

    $db = Database::getInstance();

    // Comptage total pour la pagination
    $countStmt = $db->query("
        SELECT COUNT(p.id)
        FROM products p
        INNER JOIN categories c ON p.category_id = c.id
        WHERE p.is_active = 1 AND c.slug = :cat
    ", [':cat' => $category]);
    $total = (int)$countStmt->fetchColumn();

    // Requête principale avec jointure traductions
    $allowedLangs = ['fr', 'en', 'de'];
    $lang = in_array($lang, $allowedLangs) ? $lang : 'fr';

    $stmt = $db->query("
        SELECT
            p.id, p.slug, p.price, p.compare_price,
            p.stock_quantity, p.rating_avg, p.rating_count,
            pt.name, pt.short_description,
            pi.url AS image_url, pi.alt_text
        FROM products p
        INNER JOIN categories c ON p.category_id = c.id
        LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.lang = :lang
        LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.position = 1
        WHERE p.is_active = 1 AND c.slug = :cat
        ORDER BY {$sort}
        LIMIT :limit OFFSET :offset
    ", [
        ':lang'   => $lang,
        ':cat'    => $category,
        ':limit'  => $limit,
        ':offset' => $offset,
    ]);

    return json_encode([
        'success'     => true,
        'products'    => array_map('formatProduct', $stmt->fetchAll()),
        'pagination'  => [
            'page'       => $page,
            'limit'      => $limit,
            'total'      => $total,
            'totalPages' => ceil($total / $limit),
        ],
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * Formate un produit pour l'API JSON
 * Normalise les types (float pour prix, int pour stock)
 */
function formatProduct(array $row): array
{
    return [
        'id'            => (int)$row['id'],
        'name'          => $row['name'] ?? '',
        'slug'          => $row['slug'] ?? '',
        'price'         => (float)$row['price'],
        'comparePrice'  => $row['compare_price'] ? (float)$row['compare_price'] : null,
        'stock'         => (int)$row['stock_quantity'],
        'inStock'       => (int)$row['stock_quantity'] > 0,
        'category'      => $row['category_slug'] ?? '',
        'imageUrl'      => $row['image_url'] ?? '',
        'imageAlt'      => $row['alt_text'] ?? $row['name'] ?? '',
        'rating'        => $row['rating_avg'] ? round((float)$row['rating_avg'], 1) : null,
        'ratingCount'   => (int)($row['rating_count'] ?? 0),
        'isFeatured'    => (bool)($row['is_featured'] ?? false),
        'description'   => $row['short_description'] ?? '',
    ];
}
