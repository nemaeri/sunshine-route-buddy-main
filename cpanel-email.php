<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: https://jms.jaydeneducationalcentre.sc.ke');
header('Access-Control-Allow-Headers: Authorization, Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['sent' => false, 'error' => 'Method not allowed']);
}

$configPath = '/home3/jaydene1/jec-email-config.php';
if (!is_file($configPath)) {
    respond(500, ['sent' => false, 'error' => 'Email service is not configured']);
}
$config = require $configPath;

$authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
if (!preg_match('/^Bearer\s+(.+)$/i', $authorization, $match)) {
    respond(401, ['sent' => false, 'error' => 'Missing authorization']);
}
$accessToken = $match[1];
$body = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($body) || empty($body['type'])) {
    respond(400, ['sent' => false, 'error' => 'Invalid request']);
}

try {
    $user = supabaseRequest($config, '/auth/v1/user', $accessToken);
    $userId = $user['id'] ?? null;
    if (!$userId) {
        throw new RuntimeException('Invalid authorization');
    }

    $roles = supabaseRows($config, '/rest/v1/user_roles?select=role&user_id=eq.' . rawurlencode($userId), $accessToken);
    $roleNames = array_column($roles, 'role');
    $type = (string) $body['type'];

    if ($type === 'payment_receipt') {
        requireRole($roleNames, ['super_admin', 'admin', 'finance']);
        $message = paymentReceiptMessage($config, $accessToken, (string) ($body['paymentId'] ?? ''));
    } elseif ($type === 'announcement') {
        requireRole($roleNames, ['super_admin', 'admin', 'head_teacher', 'teacher']);
        $message = announcementMessage($config, $accessToken, (string) ($body['announcementId'] ?? ''));
    } elseif ($type === 'notification') {
        requireRole($roleNames, ['super_admin', 'admin']);
        $message = notificationMessage($body);
    } else {
        throw new RuntimeException('Unsupported email type');
    }

    if (!$message) {
        respond(200, ['sent' => false, 'reason' => 'No recipient email address']);
    }

    smtpSend($config, $message);
    respond(200, ['sent' => true]);
} catch (Throwable $error) {
    respond(500, ['sent' => false, 'error' => $error->getMessage()]);
}

function paymentReceiptMessage(array $config, string $token, string $paymentId): ?array
{
    if ($paymentId === '') {
        throw new RuntimeException('Missing payment ID');
    }

    $payment = firstRow(supabaseRows($config, '/rest/v1/payments?select=id,amount,method,reference,paid_on,created_at,invoice_id&id=eq.' . rawurlencode($paymentId), $token), 'Receipt not found');
    $invoice = firstRow(supabaseRows($config, '/rest/v1/invoices?select=id,student_id,balance,total_amount,notes&id=eq.' . rawurlencode((string) $payment['invoice_id']), $token), 'Invoice not found');
    $student = firstRow(supabaseRows($config, '/rest/v1/students?select=first_name,last_name,admission_no,parent_name,parent_email&id=eq.' . rawurlencode((string) $invoice['student_id']), $token), 'Student not found');
    $school = firstRow(supabaseRows($config, '/rest/v1/school_settings?select=name,email,phone&limit=1', $token), 'School settings not found');

    $recipient = trim((string) ($student['parent_email'] ?? ''));
    if ($recipient === '') {
        return null;
    }

    $schoolName = (string) ($school['name'] ?? 'Jayden Educational Centre');
    $studentName = trim((string) $student['first_name'] . ' ' . (string) $student['last_name']);
    $receipt = receiptNo($payment);
    $receiptUrl = rtrim((string) $config['app_url'], '/') . '/receipt/' . $payment['id'];
    $method = str_ireplace('mpesa', 'M-Pesa', (string) $payment['method']);
    $reference = !empty($payment['reference']) ? ' (' . $payment['reference'] . ')' : '';

    $text = "Dear " . ($student['parent_name'] ?: 'Parent') . ",\n\n"
        . "A fee payment has been recorded for {$studentName} ({$student['admission_no']}).\n"
        . "Receipt: {$receipt}\n"
        . "Amount paid: " . money((float) $payment['amount']) . "\n"
        . "Method: {$method}{$reference}\n"
        . "Balance after payment: " . money((float) $invoice['balance']) . "\n\n"
        . "Open receipt: {$receiptUrl}\n\nThank you,\n{$schoolName}";

    return [
        'to' => [$recipient],
        'subject' => "{$schoolName} fee receipt {$receipt}",
        'text' => $text,
        'html' => nl2br(htmlspecialchars($text, ENT_QUOTES, 'UTF-8')) . '<p><a href="' . htmlspecialchars($receiptUrl, ENT_QUOTES, 'UTF-8') . '">Open receipt</a></p>',
    ];
}

function announcementMessage(array $config, string $token, string $announcementId): ?array
{
    if ($announcementId === '') {
        throw new RuntimeException('Missing announcement ID');
    }

    $announcement = firstRow(supabaseRows($config, '/rest/v1/announcements?select=id,title,body,audience,target_class_id&id=eq.' . rawurlencode($announcementId), $token), 'Announcement not found');
    $school = firstRow(supabaseRows($config, '/rest/v1/school_settings?select=name,email&limit=1', $token), 'School settings not found');
    $recipients = [];
    $audience = (string) $announcement['audience'];

    if (in_array($audience, ['parents', 'all', 'class'], true)) {
        $path = '/rest/v1/students?select=parent_email&active=eq.true';
        if ($audience === 'class' && !empty($announcement['target_class_id'])) {
            $path .= '&class_id=eq.' . rawurlencode((string) $announcement['target_class_id']);
        }
        foreach (supabaseRows($config, $path, $token, true) as $row) {
            addEmail($recipients, $row['parent_email'] ?? null);
        }
    }

    if (in_array($audience, ['staff', 'all'], true)) {
        foreach (supabaseRows($config, '/rest/v1/staff?select=email&active=eq.true', $token, true) as $row) {
            addEmail($recipients, $row['email'] ?? null);
        }
    }

    if ($audience === 'all') {
        foreach (supabaseRows($config, '/rest/v1/profiles?select=email', $token, true) as $row) {
            addEmail($recipients, $row['email'] ?? null);
        }
    }

    if (!$recipients) {
        return null;
    }

    $schoolName = (string) ($school['name'] ?? 'Jayden Educational Centre');
    $url = rtrim((string) $config['app_url'], '/') . '/announcements';
    $text = (string) $announcement['body'] . "\n\nOpen announcements: {$url}\n\n{$schoolName}";

    return [
        'bcc' => array_values($recipients),
        'subject' => "{$schoolName}: {$announcement['title']}",
        'text' => $text,
        'html' => '<h2>' . htmlspecialchars((string) $announcement['title'], ENT_QUOTES, 'UTF-8') . '</h2>'
            . '<p>' . nl2br(htmlspecialchars((string) $announcement['body'], ENT_QUOTES, 'UTF-8')) . '</p>'
            . '<p><a href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">Open announcements</a></p>',
    ];
}

function notificationMessage(array $body): array
{
    $to = $body['to'] ?? null;
    $recipients = is_array($to) ? $to : [$to];
    $recipients = array_values(array_filter(array_map(static function ($value) {
        $email = strtolower(trim((string) $value));
        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
    }, $recipients)));

    if (!$recipients) {
        throw new RuntimeException('No valid email recipient');
    }

    $subject = trim((string) ($body['subject'] ?? 'Jayden Educational Centre notification'));
    $text = trim((string) ($body['text'] ?? ''));
    $html = trim((string) ($body['html'] ?? ''));
    if ($text === '' && $html === '') {
        throw new RuntimeException('Email message is empty');
    }

    return [
        'to' => $recipients,
        'subject' => $subject,
        'text' => $text !== '' ? $text : strip_tags($html),
        'html' => $html !== '' ? $html : nl2br(htmlspecialchars($text, ENT_QUOTES, 'UTF-8')),
    ];
}

function smtpSend(array $config, array $message): void
{
    $host = (string) $config['smtp_host'];
    $port = (int) $config['smtp_port'];
    $socket = stream_socket_client("ssl://{$host}:{$port}", $errno, $errstr, 20);
    if (!$socket) {
        throw new RuntimeException("SMTP connection failed: {$errstr}");
    }
    stream_set_timeout($socket, 20);

    smtpExpect($socket, [220]);
    smtpCommand($socket, 'EHLO ' . $host, [250]);
    smtpCommand($socket, 'AUTH LOGIN', [334]);
    smtpCommand($socket, base64_encode((string) $config['smtp_user']), [334]);
    smtpCommand($socket, base64_encode((string) $config['smtp_pass']), [235]);

    $fromEmail = (string) $config['smtp_user'];
    $to = $message['to'] ?? [];
    $bcc = $message['bcc'] ?? [];
    $recipients = array_values(array_unique(array_merge($to, $bcc)));
    if (!$recipients) {
        throw new RuntimeException('No email recipients');
    }

    smtpCommand($socket, "MAIL FROM:<{$fromEmail}>", [250]);
    foreach ($recipients as $recipient) {
        smtpCommand($socket, 'RCPT TO:<' . $recipient . '>', [250, 251]);
    }
    smtpCommand($socket, 'DATA', [354]);

    $headers = [
        'From: Jayden Educational Centre <' . $fromEmail . '>',
        'To: ' . ($to ? implode(', ', $to) : $fromEmail),
        'Subject: ' . encodeHeader((string) $message['subject']),
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="jec-boundary"',
    ];
    $payload = implode("\r\n", $headers) . "\r\n\r\n"
        . "--jec-boundary\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n"
        . (string) $message['text'] . "\r\n\r\n"
        . "--jec-boundary\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n"
        . (string) $message['html'] . "\r\n\r\n"
        . "--jec-boundary--\r\n";
    $payload = preg_replace('/^\./m', '..', $payload);
    fwrite($socket, $payload . "\r\n.\r\n");
    smtpExpect($socket, [250]);
    smtpCommand($socket, 'QUIT', [221]);
    fclose($socket);
}

function smtpCommand($socket, string $command, array $expected): void
{
    fwrite($socket, $command . "\r\n");
    smtpExpect($socket, $expected);
}

function smtpExpect($socket, array $expected): void
{
    $response = '';
    while (($line = fgets($socket, 515)) !== false) {
        $response .= $line;
        if (strlen($line) < 4 || $line[3] !== '-') {
            break;
        }
    }
    $code = (int) substr($response, 0, 3);
    if (!in_array($code, $expected, true)) {
        throw new RuntimeException('SMTP error: ' . trim($response));
    }
}

function supabaseRows(array $config, string $path, string $token, bool $useServiceRole = false): array
{
    $data = supabaseRequest($config, $path, $useServiceRole ? (string) $config['service_role_key'] : $token, $useServiceRole);
    return is_array($data) ? $data : [];
}

function supabaseRequest(array $config, string $path, string $token, bool $serviceRole = false): array
{
    $ch = curl_init(rtrim((string) $config['supabase_url'], '/') . $path);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . ($serviceRole ? $config['service_role_key'] : $config['anon_key']),
            'Authorization: Bearer ' . $token,
            'Accept: application/json',
        ],
    ]);
    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    if ($response === false || $status >= 400) {
        throw new RuntimeException('Supabase request failed: ' . ($error ?: $response));
    }
    return json_decode((string) $response, true) ?: [];
}

function requireRole(array $roles, array $allowed): void
{
    if (!array_intersect($roles, $allowed)) {
        throw new RuntimeException('You are not allowed to send system email');
    }
}

function firstRow(array $rows, string $error): array
{
    if (!$rows) {
        throw new RuntimeException($error);
    }
    return $rows[0];
}

function addEmail(array &$emails, $value): void
{
    $email = strtolower(trim((string) $value));
    if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $emails[$email] = $email;
    }
}

function receiptNo(array $payment): string
{
    $year = date('Y', strtotime((string) ($payment['paid_on'] ?? $payment['created_at'] ?? 'now')));
    $tail = substr(str_replace('-', '', (string) $payment['id']), -6);
    $number = str_pad((string) (hexdec($tail) % 999999), 6, '0', STR_PAD_LEFT);
    return "RCT-{$year}-{$number}";
}

function money(float $amount): string
{
    return 'KES ' . number_format($amount, 0);
}

function encodeHeader(string $value): string
{
    return '=?UTF-8?B?' . base64_encode($value) . '?=';
}

function respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}
