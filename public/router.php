<?php

// Router for PHP's built-in server (production runs `php -S ... public/router.php`).
// Static files are served here with caching headers, and large PNG/JPEG images are
// swapped for a pre-compressed `<file>.webp` sibling when the browser accepts WebP.
// The image URL never changes, so nothing that stores image paths has to change.
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$file = __DIR__ . $path;

if ($path === '/' || str_contains($path, '..') || !is_file($file)) {
    require __DIR__ . '/index.php';
    return true;
}

$types = [
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'webp' => 'image/webp',
    'gif' => 'image/gif',
    'svg' => 'image/svg+xml',
    'avif' => 'image/avif',
    'ico' => 'image/x-icon',
    'css' => 'text/css; charset=UTF-8',
    'js' => 'application/javascript; charset=UTF-8',
    'woff' => 'font/woff',
    'woff2' => 'font/woff2',
];
$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));

// Anything else (videos, 3D models, PDFs...) keeps the built-in server's own handling.
if (!isset($types[$ext])) {
    return false;
}

$type = $types[$ext];
$negotiated = false;
if (in_array($ext, ['png', 'jpg', 'jpeg'], true)) {
    $negotiated = true;
    $accept = (string) ($_SERVER['HTTP_ACCEPT'] ?? '');
    if (str_contains($accept, 'image/webp') && is_file($file . '.webp')) {
        $file .= '.webp';
        $type = 'image/webp';
    }
}

$size = (int) filesize($file);
$mtime = (int) filemtime($file);
$etag = '"' . dechex($mtime) . '-' . dechex($size) . ($type === 'image/webp' && $negotiated ? '-w' : '') . '"';

// Vite build files have a content hash in their name, so they never change.
// Uploads under /storage can be replaced in place by the admin, so browsers always
// re-check them (a cheap 304 when unchanged). Other site images change only on deploy.
if (str_starts_with($path, '/build/assets/')) {
    $cache = 'public, max-age=31536000, immutable';
} elseif (str_starts_with($path, '/storage/')) {
    $cache = 'public, no-cache';
} else {
    $cache = 'public, max-age=3600, stale-while-revalidate=604800';
}

header('Content-Type: ' . $type);
header('Cache-Control: ' . $cache);
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
header('X-Content-Type-Options: nosniff');
if ($negotiated) {
    header('Vary: Accept');
}

$ifNoneMatch = (string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? '');
if ($ifNoneMatch !== '' && in_array($etag, array_map('trim', explode(',', $ifNoneMatch)), true)) {
    http_response_code(304);
    return true;
}

header('Content-Length: ' . $size);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') {
    readfile($file);
}

return true;
