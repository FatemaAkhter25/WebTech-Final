<?php
require_once __DIR__ . '/includes/helpers.php';
startAppSession();
if (!empty($_SESSION['user_id'])) {
    header('Location: dashboard.php');
    exit;
}
require __DIR__ . '/views/login.php';
