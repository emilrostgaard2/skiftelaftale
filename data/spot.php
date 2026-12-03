<?php
// SkiftElaftale.dk: henter dagens og morgendagens spotpriser fra Energi Data Service (Energinet) på serveren
// og gemmer svaret i 10 minutter. Bruges af grafen "Elpriser i dag", fordi Energinets API ikke altid kan
// kaldes direkte fra den besøgendes browser. Tager ingen parametre og gemmer intet om den besøgende.
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: public, max-age=300');

$cache = __DIR__ . '/spot-cache.json';
$maxAlder = 600;

function send($tekst) { echo $tekst; exit; }

if (is_file($cache) && (time() - filemtime($cache)) < $maxAlder) {
    $c = @file_get_contents($cache);
    if ($c) send($c);
}

$tz = new DateTimeZone('Europe/Copenhagen');
$nu = new DateTime('now', $tz);
$start = $nu->format('Y-m-d') . 'T00:00';
$slut = (clone $nu)->modify('+2 day')->format('Y-m-d') . 'T00:00';
$url = 'https://api.energidataservice.dk/dataset/DayAheadPrices?start=' . $start . '&end=' . $slut
     . '&filter=' . rawurlencode('{"PriceArea":["DK1","DK2"]}') . '&sort=TimeDK%20asc&limit=1000';

$svar = false;
if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_USERAGENT => 'skiftelaftale.dk (kontakt@skiftelaftale.dk)', CURLOPT_FOLLOWLOCATION => false));
    $svar = curl_exec($ch);
    if (curl_getinfo($ch, CURLINFO_HTTP_CODE) != 200) $svar = false;
    curl_close($ch);
}
if ($svar === false) {
    $ctx = stream_context_create(array('http' => array('timeout' => 12, 'user_agent' => 'skiftelaftale.dk (kontakt@skiftelaftale.dk)')));
    $svar = @file_get_contents($url, false, $ctx);
}

$ud = null;
if ($svar) {
    $j = json_decode($svar, true);
    if (is_array($j) && isset($j['records']) && is_array($j['records'])) {
        $r = array('kilde' => 'Energi Data Service (Energinet)', 'hentet' => $nu->format('j.n.Y') . ' kl. ' . $nu->format('H.i'), 'DK1' => array(), 'DK2' => array());
        foreach ($j['records'] as $x) {
            $o = isset($x['PriceArea']) ? $x['PriceArea'] : '';
            if (($o !== 'DK1' && $o !== 'DK2') || !isset($x['TimeDK']) || !isset($x['DayAheadPriceDKK']) || !is_numeric($x['DayAheadPriceDKK'])) continue;
            $r[$o][] = array($x['TimeDK'], round($x['DayAheadPriceDKK'] / 1000, 5));
        }
        if (count($r['DK1']) >= 20 && count($r['DK2']) >= 20) $ud = json_encode($r);
    }
}

if ($ud) {
    @file_put_contents($cache, $ud, LOCK_EX);
    send($ud);
}
// Energinet svarede ikke: brug den gamle kopi, hvis vi har en
if (is_file($cache)) {
    $c = @file_get_contents($cache);
    if ($c) send($c);
}
http_response_code(503);
send('{"fejl":"Energi Data Service svarer ikke"}');
