<?php
declare(strict_types=1);

// Only these two public council operations are available through Bin Night.
function council(string $path, string $body, array $headers): string {
    $request = curl_init('https://gis.stalbans.gov.uk/NoticeBoard9/' . $path);
    curl_setopt_array($request, [
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 6,
        CURLOPT_MAXFILESIZE => 2097152,
    ]);
    $response = curl_exec($request);
    if (!is_string($response) || curl_getinfo($request, CURLINFO_RESPONSE_CODE) !== 200) {
        throw new RuntimeException();
    }
    return $response;
}

function addresses(string $postcode): array {
    $xml = council('quicksearch.asmx',
        '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>'
        . '<GetResults xmlns="http://tempuri.org/"><filter>' . $postcode . '</filter>'
        . '<startIndex>0</startIndex><endIndex>250</endIndex></GetResults></soap:Body></soap:Envelope>',
        ['Content-Type: text/xml; charset=utf-8', 'SOAPAction: "http://tempuri.org/GetResults"']);
    $doc = new DOMDocument();
    if (!@$doc->loadXML($xml, LIBXML_NONET) || $doc->doctype) throw new RuntimeException();
    $results = $doc->getElementsByTagName('Results')->item(0);
    if (!$results || !$results->getElementsByTagName('MoreDataAvailable')->length) throw new RuntimeException();
    $list = [];
    foreach ($results->getElementsByTagName('Row') as $row) {
        $fields = [];
        foreach ($row->getElementsByTagName('Column') as $col) {
            $fields[$col->getElementsByTagName('Name')->item(0)->textContent] =
                trim($col->getElementsByTagName('Value')->item(0)->textContent);
        }
        $label = $fields['ADDRESS'] ?? '';
        $id = $fields['UPRN'] ?? '';
        if (!preg_match('/^[0-9]{1,12}$/D', $id) || !$label) continue;
        if (str_ends_with(str_replace(' ', '', strtoupper($label)), str_replace(' ', '', $postcode))) {
            $list[$id] = ['label' => $label, 'id' => $id];
        }
    }
    if (!$list && $results->getElementsByTagName('Row')->length) throw new RuntimeException();
    usort($list, fn($a,$b) => strnatcasecmp($a['label'], $b['label']));
    return $list;
}

function services(string $id): array {
    $raw = council('VeoliaProxy.NoticeBoard.asmx/GetServicesByUprnAndNoticeBoard',
        json_encode(['uprn' => $id, 'noticeBoard' => 'default']),
        ['Content-Type: application/json; charset=utf-8']);
    $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR)['d'] ?? null;
    if (!is_array($data) || !array_is_list($data)) throw new RuntimeException();
    $list = [];
    foreach ($data as $service) {
        $headers = $service['ServiceHeaders'] ?? [];
        if (count($headers) !== 1) return [];
        $h = $headers[0];
        $list[] = ['name' => $service['ServiceName'], 'schedule' => $h['ScheduleDescription'],
            'last' => substr($h['Last'] ?? '', 0, 10), 'next' => substr($h['Next'] ?? '', 0, 10)];
    }
    return $list;
}

// Fixed-size buckets in private temporary storage. Only counters and minute numbers persist.
function allowed(string $ip): bool {
    $file = sys_get_temp_dir() . '/bin-night-' . hash('sha256', __DIR__) . '.limits';
    umask(0077);
    $stream = fopen($file, 'c+b');
    if (!$stream || !flock($stream, LOCK_EX)) throw new RuntimeException();
    $pos = (crc32($ip) & 4095) * 8;
    fseek($stream, $pos);
    $bytes = fread($stream, 8);
    $minute = intdiv(time(), 60);
    [$when, $count] = strlen($bytes) === 8 ? array_values(unpack('N2', $bytes)) : [0,0];
    $count = $when === $minute ? $count + 1 : 1;
    fseek($stream, $pos);
    if (fwrite($stream, pack('N2', $minute, $count)) !== 8) throw new RuntimeException();
    fclose($stream);
    return $count <= 20;
}

function respond(int $code, array $data = []): never {
    http_response_code($code);
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

ini_set('display_errors', '0');
// Keep parser diagnostics, including any upstream payload fragments, out of logs.
set_error_handler(static function (): never { throw new RuntimeException(); });
header('Content-Type: application/json');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 256) respond(413);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405);
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') respond(415);
$input = json_decode(file_get_contents('php://input', false, null, 0, 257), true);
if (!is_array($input) || count($input) !== 1) respond(400);
$postcode = $input['postcode'] ?? null;
$id = $input['id'] ?? null;
if (is_string($postcode) && preg_match('/^[A-Z]{1,2}[0-9][A-Z0-9]? [0-9][A-Z]{2}$/D', $postcode)) {
    $lookup = fn() => addresses($postcode);
} elseif (is_string($id) && preg_match('/^[0-9]{1,12}$/D', $id)) {
    $lookup = fn() => services($id);
} else respond(400);
try {
    if (!allowed($_SERVER['REMOTE_ADDR'])) respond(429);
    respond(200, $lookup());
} catch (Throwable) {
    respond(503);
}
