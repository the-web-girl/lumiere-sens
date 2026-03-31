<?php
/**
 * =====================================================
 * cache.php — Lumière & Sens
 * Système de cache fichier pour haute charge
 *
 * Rôle : éviter de requêter MySQL à chaque visite
 * TTL par défaut : 5 minutes (300 secondes)
 * =====================================================
 */
define('LS_APP', true);

class FileCache
{
    /** Répertoire de stockage des fichiers de cache */
    private string $cacheDir;

    public function __construct(string $dir = '')
    {
        $this->cacheDir = $dir ?: sys_get_temp_dir() . '/lumiere_cache/';
        if (!is_dir($this->cacheDir)) {
            mkdir($this->cacheDir, 0750, true);
        }
    }

    /**
     * Récupère une valeur du cache
     * Retourne null si inexistant ou expiré
     */
    public function get(string $key): ?string
    {
        $file = $this->getFilePath($key);
        if (!file_exists($file)) return null;

        $data = file_get_contents($file);
        if (!$data) return null;

        $payload = json_decode($data, true);
        if (!$payload) return null;

        // Vérifier l'expiration
        if ($payload['expires'] < time()) {
            unlink($file); // Nettoyage auto
            return null;
        }

        return $payload['value'];
    }

    /**
     * Stocke une valeur dans le cache
     * @param int $ttl Durée de vie en secondes
     */
    public function set(string $key, string $value, int $ttl = 300): bool
    {
        $file = $this->getFilePath($key);
        $payload = json_encode([
            'value'   => $value,
            'expires' => time() + $ttl,
            'key'     => $key,
        ]);

        return (bool)file_put_contents($file, $payload, LOCK_EX);
    }

    /** Supprime une entrée du cache */
    public function delete(string $key): bool
    {
        $file = $this->getFilePath($key);
        return file_exists($file) ? unlink($file) : true;
    }

    /**
     * Vide tout le cache (à appeler après mise à jour produits)
     */
    public function flush(): void
    {
        $files = glob($this->cacheDir . '*.cache');
        if ($files) {
            foreach ($files as $file) unlink($file);
        }
    }

    /** Supprime les fichiers de cache expirés */
    public function cleanup(): int
    {
        $count = 0;
        $files = glob($this->cacheDir . '*.cache') ?: [];
        foreach ($files as $file) {
            $data = json_decode(file_get_contents($file), true);
            if (!$data || $data['expires'] < time()) {
                unlink($file);
                $count++;
            }
        }
        return $count;
    }

    /** Génère le chemin de fichier pour une clé */
    private function getFilePath(string $key): string
    {
        // md5 pour éviter les caractères invalides dans les noms de fichiers
        return $this->cacheDir . md5($key) . '.cache';
    }
}

/**
 * Rate Limiter simple basé sur les fichiers temp
 * Limite : 60 requêtes/minute par IP
 */
class RateLimiter
{
    private int $limit;
    private int $window; // En secondes

    public function __construct(int $limit = 60, int $window = 60)
    {
        $this->limit  = $limit;
        $this->window = $window;
    }

    /**
     * Vérifie si l'IP peut effectuer une requête
     * @return bool true = autorisé, false = bloqué
     */
    public function check(string $identifier): bool
    {
        $file = sys_get_temp_dir() . '/ls_rl_' . md5($identifier) . '.json';
        $now  = time();

        $data = file_exists($file)
            ? (json_decode(file_get_contents($file), true) ?? [])
            : [];

        // Ne garder que les requêtes dans la fenêtre de temps
        $data = array_filter($data, fn($t) => $t > $now - $this->window);

        if (count($data) >= $this->limit) {
            return false; // Bloqué
        }

        $data[] = $now;
        file_put_contents($file, json_encode(array_values($data)));
        return true;
    }
}
