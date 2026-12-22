<?php
$customerDbHost = 'localhost';
$customerDbName = 'caffinity';
$customerDbUser = 'root';
$customerDbPass = '';

try {
    $customerDb = new PDO(
        "mysql:host={$customerDbHost};dbname={$customerDbName};charset=utf8mb4",
        $customerDbUser,
        $customerDbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        ]
    );
} catch (PDOException $e) {
    error_log($e->getMessage());
    http_response_code(500);
    exit('Customer database connection failed.');
}

function customer_validate_registration(array $data): array
{
    $errors = [];
    $name = trim((string)($data['name'] ?? ''));
    $email = trim((string)($data['email'] ?? ''));
    $phone = trim((string)($data['phone'] ?? ''));
    $password = (string)($data['password'] ?? '');

    if ($name === '' || mb_strlen($name) > 100) {
        $errors['name'] = 'Enter your full name (maximum 100 characters).';
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Enter a valid email address.';
    }

    if ($phone === '' || !preg_match('/^[0-9+\-\s()]{7,20}$/', $phone)) {
        $errors['phone'] = 'Enter a valid phone number.';
    }

    if (strlen($password) < 6) {
        $errors['password'] = 'Password must contain at least 6 characters.';
    }

    return $errors;
}

function customer_validate_login(array $data): array
{
    $errors = [];
    $email = trim((string)($data['email'] ?? ''));
    $password = (string)($data['password'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Enter a valid email address.';
    }
    if ($password === '') {
        $errors['password'] = 'Password is required.';
    }

    return $errors;
}

function customer_validate_password_reset(array $data): array
{
    $errors = [];
    $email = trim((string)($data['email'] ?? ''));
    $phone = trim((string)($data['phone'] ?? ''));
    $newPassword = (string)($data['new_password'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Enter a valid account email address.';
    }
    if ($phone === '' || !preg_match('/^[0-9+\-\s()]{7,20}$/', $phone)) {
        $errors['phone'] = 'Enter a valid phone number.';
    }
    if (strlen($newPassword) < 6) {
        $errors['new_password'] = 'New password must contain at least 6 characters.';
    }

    return $errors;
}

function customer_validate_profile(array $data): array
{
    $errors = [];
    $name = trim((string)($data['name'] ?? ''));
    $phone = trim((string)($data['phone'] ?? ''));

    if ($name === '' || mb_strlen($name) > 100) {
        $errors['name'] = 'Enter your name (maximum 100 characters).';
    }

    if ($phone !== '' && !preg_match('/^[0-9+\-\s()]{7,20}$/', $phone)) {
        $errors['phone'] = 'Enter a valid phone number.';
    }

    return $errors;
}

function customer_validate_order(array $data): array
{
    $errors = [];
    $type = (string)($data['order_type'] ?? '');
    $address = trim((string)($data['delivery_address'] ?? ''));
    $table = $data['table_number'] ?? '';
    $items = $data['items'] ?? [];
    $coupon = trim((string)($data['coupon_code'] ?? ''));

    if (!in_array($type, ['delivery', 'pickup', 'dine-in'], true)) {
        $errors['order_type'] = 'Select a valid order type.';
    }

    if ($type === 'delivery' && $address === '') {
        $errors['delivery_address'] = 'Delivery address is required.';
    }

    if ($type === 'dine-in' &&
        (!filter_var($table, FILTER_VALIDATE_INT) || (int)$table < 1)) {
        $errors['table_number'] = 'Enter a valid table number.';
    }

    if (!is_array($items) || count($items) === 0) {
        $errors['items'] = 'Your cart must contain at least one item.';
    } elseif (count($items) > 50) {
        $errors['items'] = 'Too many different items in one order.';
    } else {
        foreach ($items as $index => $item) {
            if (!is_array($item) ||
                !filter_var($item['id'] ?? null, FILTER_VALIDATE_INT) ||
                !filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT) ||
                (int)$item['qty'] < 1 || (int)$item['qty'] > 99) {
                $errors['items'] = 'Each cart item must have a valid item ID and quantity (1-99).';
                break;
            }
        }
    }

    if ($coupon !== '' && !preg_match('/^[A-Za-z0-9_-]{3,30}$/', $coupon)) {
        $errors['coupon_code'] = 'Enter a valid coupon code.';
    }

    $payment = (string)($data['payment_method'] ?? '');
    if (!in_array($payment, ['Cash on Delivery', 'bKash (Demo)', 'Nagad (Demo)'], true)) {
        $errors['payment_method'] = 'Select a valid payment method.';
    }

    return $errors;
}

function customer_validate_reservation(array $data): array
{
    $errors = [];
    $date = (string)($data['date'] ?? '');
    $time = (string)($data['time'] ?? '');
    $guests = $data['guests'] ?? null;

    $parsedDate = DateTime::createFromFormat('Y-m-d', $date);
    if (!$parsedDate || $parsedDate->format('Y-m-d') !== $date) {
        $errors['date'] = 'Enter a valid reservation date.';
    } elseif ($date < date('Y-m-d')) {
        $errors['date'] = 'Reservation date cannot be in the past.';
    }

    if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)) {
        $errors['time'] = 'Enter a valid reservation time.';
    }

    if (!filter_var($guests, FILTER_VALIDATE_INT) ||
        (int)$guests < 1 || (int)$guests > 20) {
        $errors['guests'] = 'Number of guests must be between 1 and 20.';
    }

    return $errors;
}

function customer_validate_review(array $data): array
{
    $errors = [];
    $orderId = $data['order_id'] ?? null;
    $itemId = $data['item_id'] ?? null;
    $rating = $data['rating'] ?? null;
    $comment = trim((string)($data['comment'] ?? ''));

    if (!filter_var($orderId, FILTER_VALIDATE_INT) || (int)$orderId < 1) {
        $errors['order_id'] = 'Select a valid completed order.';
    }

    if (!filter_var($itemId, FILTER_VALIDATE_INT) || (int)$itemId < 1) {
        $errors['item_id'] = 'Select a valid menu item.';
    }

    if (!filter_var($rating, FILTER_VALIDATE_INT) ||
        (int)$rating < 1 || (int)$rating > 5) {
        $errors['rating'] = 'Rating must be between 1 and 5.';
    }

    if ($comment === '') {
        $errors['comment'] = 'Review comment is required.';
    } elseif (mb_strlen($comment) > 1000) {
        $errors['comment'] = 'Review comment must not exceed 1000 characters.';
    }

    return $errors;
}

function customer_validate_password_change(array $data): array
{
    $errors = [];
    $current = (string)($data['current_password'] ?? '');
    $new = (string)($data['new_password'] ?? '');

    if ($current === '') {
        $errors['current_password'] = 'Current password is required.';
    }
    if (strlen($new) < 6) {
        $errors['new_password'] = 'New password must contain at least 6 characters.';
    }
    if ($current !== '' && $current === $new) {
        $errors['new_password'] = 'New password must be different from the current password.';
    }

    return $errors;
}
