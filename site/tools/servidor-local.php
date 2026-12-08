<?php
// Servidor de testes local que imita o .htaccess da Hostinger (URLs limpas e 404 própria).
// Uso, na pasta do projeto: php -S 127.0.0.1:8765 -t site site/tools/servidor-local.php
// Não sobe para a hospedagem (a pasta tools/ fica de fora).
$raiz = realpath(__DIR__ . '/..');
$caminho = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (str_contains($caminho, '..')) { http_response_code(400); exit; }
if ($caminho === '/' || is_file($raiz . $caminho)) return false;
$html = $raiz . rtrim($caminho, '/') . '.html';
if (is_file($html)) { header('Content-Type: text/html; charset=UTF-8'); readfile($html); exit; }
http_response_code(404);
header('Content-Type: text/html; charset=UTF-8');
readfile($raiz . '/404.html');
