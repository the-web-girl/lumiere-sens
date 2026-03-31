<?php
/**
 * =====================================================
 * db.php — Lumière & Sens
 * Connexion à la base de données MySQL via PDO
 *
 * Architecture haute disponibilité :
 * - PDO avec connexion persistante (pooling)
 * - Gestion des erreurs silencieuse (logs, pas d'affichage)
 * - Protection injection SQL : requêtes préparées uniquement
 * - Compatible IONOS MySQL 5.7+ / MariaDB 10.3+
 *
 * SÉCURITÉ : Ce fichier NE doit PAS être dans le répertoire
 * public (web). Le placer dans src/php/ (hors webroot).
 * =====================================================
 */

// Empêcher l'accès direct à ce fichier
if (!defined('LS_APP')) {
    http_response_code(403);
    exit('Accès interdit');
}

/**
 * Classe Database — Singleton avec connexion PDO
 * 
 * Pattern Singleton : une seule instance de connexion
 * partagée sur toute l'application → économise les ressources
 * critique pour la haute charge.
 */
class Database
{
    /** Instance unique (pattern Singleton) */
    private static ?Database $instance = null;

    /** Connexion PDO active */
    private PDO $pdo;

    /**
     * Configuration de la base de données
     * Chargée depuis les variables d'environnement (.env)
     * ou depuis les constantes définies dans config.php
     *
     * Sur IONOS : configurer dans le panneau de contrôle
     * ou via un fichier .env NON versionné
     */
    private function __construct()
    {
        // Configuration — à modifier selon votre hébergement IONOS
        $host = getenv('DB_HOST')     ?: 'localhost';
        $port = getenv('DB_PORT')     ?: '3306';
        $name = getenv('DB_NAME')     ?: 'lumiere_sens';
        $user = getenv('DB_USER')     ?: 'root';
        $pass = getenv('DB_PASS')     ?: '';
        $charset = 'utf8mb4'; // Supporte les emojis et caractères spéciaux

        // DSN (Data Source Name) PDO
        $dsn = "mysql:host={$host};port={$port};dbname={$name};charset={$charset}";

        $options = [
            // Mode exception : toutes les erreurs lèvent une PDOException
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,

            // Résultats en tableau associatif par défaut
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,

            // Connexion persistante : le serveur réutilise les connexions
            // CRITIQUE pour la haute charge (évite d'ouvrir une nouvelle
            // connexion à chaque requête HTTP)
            PDO::ATTR_PERSISTENT         => true,

            // Désactiver l'émulation de requêtes préparées
            // (plus sécurisé avec MySQL natif)
            PDO::ATTR_EMULATE_PREPARES   => false,

            // Timeout de connexion (secondes)
            PDO::ATTR_TIMEOUT            => 5,

            // Charset MySQL
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
        ];

        try {
            $this->pdo = new PDO($dsn, $user, $pass, $options);
        } catch (PDOException $e) {
            // Journaliser l'erreur (jamais afficher les credentials !)
            error_log('[DB Error] Connexion échouée : ' . $e->getMessage());

            // Répondre avec une erreur générique (sécurité)
            http_response_code(503);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'error'   => 'Service temporairement indisponible'
            ]);
            exit;
        }
    }

    /**
     * Retourne l'instance unique de Database (Singleton)
     * Crée la connexion si elle n'existe pas encore
     */
    public static function getInstance(): Database
    {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /** Retourne la connexion PDO pour exécuter des requêtes */
    public function getConnection(): PDO
    {
        return $this->pdo;
    }

    /**
     * Prépare et exécute une requête avec paramètres
     * Méthode helper pour éviter la répétition
     *
     * @param string $sql    Requête SQL avec placeholders (:param)
     * @param array  $params Tableau associatif des paramètres
     * @return PDOStatement
     *
     * Exemple : $db->query("SELECT * FROM products WHERE id = :id", [':id' => 1])
     */
    public function query(string $sql, array $params = []): PDOStatement
    {
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        } catch (PDOException $e) {
            error_log('[DB Query Error] ' . $e->getMessage() . ' | SQL: ' . $sql);
            throw $e; // Relancer pour que l'appelant puisse gérer
        }
    }

    /**
     * Démarre une transaction MySQL
     * Utiliser pour les opérations atomiques (commande + décrément stock)
     */
    public function beginTransaction(): void
    {
        $this->pdo->beginTransaction();
    }

    public function commit(): void
    {
        $this->pdo->commit();
    }

    public function rollback(): void
    {
        $this->pdo->rollBack();
    }

    /** Retourne le dernier ID auto-incrémenté inséré */
    public function lastInsertId(): string
    {
        return $this->pdo->lastInsertId();
    }

    // Empêcher le clonage (Singleton)
    private function __clone() {}
}
