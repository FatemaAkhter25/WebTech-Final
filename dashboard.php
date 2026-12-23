<?php
require_once __DIR__ . '/includes/helpers.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/models/UserModel.php';
require_once __DIR__ . '/models/AppModel.php';
startAppSession();
if (empty($_SESSION['user_id'])) {
    $table = isset($_GET['table']) ? '?table=' . rawurlencode((string)$_GET['table']) : '';
    header('Location: index.php' . $table);
    exit;
}
$conn = connectDB();
$user = findUserById($conn, (int)$_SESSION['user_id']);
if (!$user || !(bool)$user['active']) {
    mysqli_close($conn);
    $_SESSION = [];
    session_destroy();
    header('Location: index.php');
    exit;
}
$bootstrap = getBootstrapData($conn, $user);
mysqli_close($conn);
require __DIR__ . '/views/dashboard.php';
