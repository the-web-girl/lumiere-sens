<?php
/**
 * =====================================================
 * newsletter.php — Lumière & Sens
 * Inscription newsletter avec double opt-in RGPD
 *
 * Conformité :
 * - RGPD (UE) : consentement explicite, opt-in double
 * - CCPA (Californie) : opt-out disponible
 * - PIPEDA (Canada) : consentement express
 *
 * Anti-spam : honeypot + rate limiting par IP
 * =====================================================
 */
define('LS_APP', true);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/email.php';

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    exit;
}

// ---- Anti-spam : honeypot ----
// Le champ "website" est masqué CSS — un bot le remplira, un humain non
if (!empty($_POST['website'])) {
    // Répondre "success" pour ne pas alerter les bots
    echo json_encode(['success' => true]);
    exit;
}

// ---- Rate limiting simple par IP ----
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$cacheFile = sys_get_temp_dir() . '/ls_nl_' . md5($ip) . '.json';

if (file_exists($cacheFile)) {
    $rateData = json_decode(file_get_contents($cacheFile), true) ?? [];
    $attempts = array_filter($rateData, fn($t) => $t > time() - 3600); // Dernière heure
    if (count($attempts) >= 3) {
        http_response_code(429);
        echo json_encode(['success' => false, 'message' => 'Trop de tentatives. Réessayez dans 1 heure.']);
        exit;
    }
} else {
    $rateData = [];
}
$rateData[] = time();
file_put_contents($cacheFile, json_encode($rateData));

// ---- Validation de l'email ----
$email = filter_input(INPUT_POST, 'email', FILTER_SANITIZE_EMAIL);
if (!$email || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => 'Adresse email invalide.']);
    exit;
}

// ---- Langue ----
$lang = 'fr';
if (isset($_POST['lang']) && in_array($_POST['lang'], ['fr', 'en', 'de'])) {
    $lang = $_POST['lang'];
}

// ---- Source (d'où vient l'inscription) ----
$source = filter_input(INPUT_POST, 'source', FILTER_SANITIZE_SPECIAL_CHARS) ?: 'footer';

try {
    $db = Database::getInstance();

    // Vérifier si l'email existe déjà
    $existing = $db->query(
        "SELECT id, confirmed, unsubscribed_at FROM newsletter_subscribers WHERE email = :email",
        [':email' => $email]
    )->fetch();

    if ($existing) {
        if ($existing['confirmed'] && !$existing['unsubscribed_at']) {
            // Déjà inscrit et confirmé
            echo json_encode([
                'success' => true,
                'message' => getSuccessMessage($lang),
                'already' => true,
            ]);
            exit;
        }

        if ($existing['unsubscribed_at']) {
            // Réabonnement
            $db->query("
                UPDATE newsletter_subscribers
                SET unsubscribed_at = NULL,
                    confirmed       = 0,
                    confirm_token   = :token,
                    lang            = :lang
                WHERE id = :id
            ", [
                ':token' => bin2hex(random_bytes(32)),
                ':lang'  => $lang,
                ':id'    => $existing['id'],
            ]);
        }
    } else {
        // Nouveau subscriber
        $confirmToken = bin2hex(random_bytes(32));

        $db->query("
            INSERT INTO newsletter_subscribers
                (email, lang, confirm_token, source, ip_address, subscribed_at)
            VALUES
                (:email, :lang, :token, :source, :ip, NOW())
        ", [
            ':email'  => $email,
            ':lang'   => $lang,
            ':token'  => $confirmToken,
            ':source' => $source,
            ':ip'     => $ip,
        ]);
    }

    // Récupérer le token pour l'email
    $subscriber = $db->query(
        "SELECT confirm_token FROM newsletter_subscribers WHERE email = :email",
        [':email' => $email]
    )->fetch();

    // ---- Envoyer l'email de confirmation (double opt-in) ----
    $mailer = new EmailManager();
    $confirmUrl = buildConfirmUrl($subscriber['confirm_token']);

    $mailer->sendNewsletterConfirmation($email, $lang, $confirmUrl);

    echo json_encode([
        'success' => true,
        'message' => getConfirmMessage($lang),
    ]);

} catch (Exception $e) {
    error_log('[Newsletter] Erreur : ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Une erreur est survenue. Veuillez réessayer.',
    ]);
}

/** Construit l'URL de confirmation avec le token */
function buildConfirmUrl(string $token): string
{
    $base = (isset($_SERVER['HTTPS']) ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
    return $base . '/src/php/newsletter_confirm.php?token=' . urlencode($token);
}

/** Messages de succès selon la langue */
function getSuccessMessage(string $lang): string
{
    return match ($lang) {
        'en' => 'Thank you! Check your inbox for your promo code.',
        'de' => 'Danke! Prüfen Sie Ihre E-Mails für Ihren Rabattcode.',
        default => 'Merci ! Vérifiez votre boîte mail pour votre code promo.',
    };
}

function getConfirmMessage(string $lang): string
{
    return match ($lang) {
        'en' => 'Almost done! Please check your email to confirm your subscription.',
        'de' => 'Fast geschafft! Bitte bestätigen Sie Ihre Anmeldung per E-Mail.',
        default => 'Presque ! Vérifiez votre email pour confirmer votre inscription.',
    };
}
