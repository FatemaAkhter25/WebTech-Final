<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/helpers.php';

try {
    $conn = connectDB();
    $countResult = mysqli_query($conn, 'SELECT COUNT(*) AS total FROM users');
    $countRow = mysqli_fetch_assoc($countResult);
    mysqli_free_result($countResult);

    if ((int)$countRow['total'] === 0) {
        $demoUsers = [
            ['Cafe Owner', 'admin@caffinity.com', '01700000001', 'admin123', 'admin'],
            ['Customer User', 'customer@caffinity.com', '01700000002', 'customer123', 'customer'],
            ['Kitchen Staff', 'kitchen@caffinity.com', '01700000003', 'kitchen123', 'kitchen'],
            ['Delivery Rider', 'rider@caffinity.com', '01700000004', 'rider123', 'rider']
        ];
        foreach ($demoUsers as $row) {
            $hash = password_hash($row[3], PASSWORD_DEFAULT);
            $stmt = mysqli_prepare($conn, 'INSERT INTO users (name, email, phone, password_hash, role, active) VALUES (?, ?, ?, ?, ?, 1)');
            mysqli_stmt_bind_param($stmt, 'sssss', $row[0], $row[1], $row[2], $hash, $row[4]);
            mysqli_stmt_execute($stmt);
            mysqli_stmt_close($stmt);
        }
    }

    $categories = ['Coffee', 'Snacks', 'Meals', 'Desserts'];
    foreach ($categories as $category) {
        $stmt = mysqli_prepare($conn, 'INSERT IGNORE INTO categories (name) VALUES (?)');
        mysqli_stmt_bind_param($stmt, 's', $category);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }

    $items = [
        [101, 'Cafe Latte', 'Coffee', 'Fresh coffee with milk.', 250],
        [102, 'Cold Coffee', 'Coffee', 'Chilled coffee drink.', 220],
        [103, 'Chicken Sandwich', 'Snacks', 'Chicken sandwich with fresh vegetables.', 320],
        [104, 'French Fries', 'Snacks', 'Crispy potato fries.', 150],
        [105, 'Chicken Pasta', 'Meals', 'Creamy chicken pasta.', 380],
        [106, 'Chocolate Cake', 'Desserts', 'A slice of chocolate cake.', 180]
    ];
    foreach ($items as $row) {
        $stmt = mysqli_prepare($conn, 'INSERT IGNORE INTO menu_items (id, name, category, description, price, available, image) VALUES (?, ?, ?, ?, ?, 1, "")');
        mysqli_stmt_bind_param($stmt, 'isssd', $row[0], $row[1], $row[2], $row[3], $row[4]);
        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }

    $stmt = mysqli_prepare($conn, 'INSERT IGNORE INTO coupons (id, code, discount, expiry, active) VALUES (201, ?, 10, \'2099-12-31\', 1)');
    $welcome = 'WELCOME10';
    mysqli_stmt_bind_param($stmt, 's', $welcome);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    $areas = json_encode(['Dhanmondi', 'Uttara', 'Mirpur']);
    $stmt = mysqli_prepare($conn, 'INSERT IGNORE INTO cafe_settings (id, opening_time, closing_time, delivery_charge, delivery_areas_json) VALUES (1, \'09:00:00\', \'22:00:00\', 50, ?)');
    mysqli_stmt_bind_param($stmt, 's', $areas);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    mysqli_close($conn);
    $done = true;
} catch (Throwable $e) {
    error_log('Caffinity setup error: ' . $e->getMessage());
    $done = false;
    $error = 'Setup could not complete. Import database.sql first and check config/database.php.';
}
?>
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Caffinity Setup</title><link rel="stylesheet" href="style.css"></head>
<body><main class="auth-container"><section class="auth-card">
<?php if ($done): ?>
<h1>Caffinity setup complete</h1><p>The database tables and demo data are ready.</p>
<p><strong>Owner:</strong> admin@caffinity.com / admin123</p>
<p><strong>Customer:</strong> customer@caffinity.com / customer123</p>
<p><strong>Kitchen:</strong> kitchen@caffinity.com / kitchen123</p>
<p><strong>Rider:</strong> rider@caffinity.com / rider123</p>
<p><a href="index.php">Open Caffinity login</a></p>
<p><strong>Security:</strong> Delete or rename setup.php after setup is complete.</p>
<?php else: ?><h1>Setup failed</h1><p><?= e($error ?? 'Unknown error') ?></p><?php endif; ?>
</section></main></body></html>
