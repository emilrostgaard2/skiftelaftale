<?php
// SkiftElaftale.dk: prisvagt. Gemmer en mailadresse, et elselskab og et årsforbrug, når brugeren selv tilmelder sig
// og bekræfter via et link i en mail (dobbelt tilvalg). Sender kun mail, når prisen på brugerens aftale ændrer sig,
// eller når et introtilbud udløber. Hver mail har et afmeldingslink, og afmelding sletter oplysningerne med det samme.
// Data ligger i data/privat/, som er lukket for adgang udefra.
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');
mb_internal_encoding('UTF-8');

$DIR = __DIR__ . '/privat';
$FIL = $DIR . '/prisvagt-data.php'; // .php med exit først, så filen heller ikke kan læses, hvis .htaccess skulle blive sat ud af spil
$VAGT = "<?php exit; ?>\n";
$SITE = 'https://skiftelaftale.dk';
$FRA = 'kontakt@skiftelaftale.dk';

function svar($kode, $data) { http_response_code($kode); header('Content-Type: application/json; charset=utf-8'); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function side($titel, $tekst) {
    global $SITE;
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' . htmlspecialchars($titel) . '</title>'
       . '<style>body{font:18px/1.6 system-ui,sans-serif;color:#14261f;background:#f5f7f6;margin:0;padding:40px 18px}main{max-width:560px;margin:0 auto;background:#fff;border-radius:18px;padding:30px 28px;border:1px solid #dde5e0}h1{font-size:1.5rem;margin:0 0 12px}a{color:#0b5d45}</style></head>'
       . '<body><main><h1>' . htmlspecialchars($titel) . '</h1><p>' . $tekst . '</p><p><a href="' . $SITE . '/prisvagt/">Tilbage til prisvagten</a></p></main></body></html>';
    exit;
}
function laes() {
    global $FIL;
    if (!is_file($FIL)) return array('tilmeldte' => array(), 'data_hash' => '', 'ip' => array());
    $j = json_decode(substr((string)@file_get_contents($FIL), strlen($GLOBALS['VAGT'])), true);
    return is_array($j) ? $j + array('tilmeldte' => array(), 'data_hash' => '', 'ip' => array()) : array('tilmeldte' => array(), 'data_hash' => '', 'ip' => array());
}
function gem($d) {
    global $FIL, $DIR;
    if (!is_dir($DIR)) @mkdir($DIR, 0750, true);
    $tmp = $FIL . '.tmp';
    if (@file_put_contents($tmp, $GLOBALS['VAGT'] . json_encode($d, JSON_UNESCAPED_UNICODE), LOCK_EX) === false) return false;
    return @rename($tmp, $FIL);
}
function selskaber() {
    $j = json_decode((string)@file_get_contents(__DIR__ . '/elselskaber.json'), true);
    return is_array($j) && isset($j['selskaber']) ? $j['selskaber'] : array();
}
function aboVed($a, $kwh) {
    if (!empty($a['trin'])) foreach ($a['trin'] as $t) if ($t[0] === null || $kwh <= $t[0]) return $t[1];
    return $a['abo_kr_md'];
}
function aarspris($a, $kwh) {
    return $a['tillaeg_oere'] * $kwh / 100 + 12 * aboVed($a, $kwh) + (isset($a['gebyr_kr_aar']) ? $a['gebyr_kr_aar'] : 0) + (isset($a['gebyr_oere_kwh']) ? $a['gebyr_oere_kwh'] : 0) * $kwh / 100;
}
// Billigste aftale hos ét selskab ved et forbrug
function bedst($s, $kwh) {
    $b = null;
    foreach ($s['aftaler'] as $a) { $p = aarspris($a, $kwh); if ($b === null || $p < $b['pris']) $b = array('pris' => $p, 'navn' => $a['navn']); }
    return $b;
}
function kr($n) { return number_format(round($n), 0, ',', '.') . ' kr.'; }
function sendMail($til, $emne, $tekst) {
    global $FRA;
    $hoved = "From: SkiftElaftale.dk <$FRA>\r\nReply-To: $FRA\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
    return @mail($til, '=?UTF-8?B?' . base64_encode($emne) . '?=', $tekst, $hoved, '-f' . $FRA);
}

$handling = isset($_REQUEST['h']) ? (string)$_REQUEST['h'] : '';

// ---------- Tilmelding ----------
if ($handling === 'tilmeld' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!empty($_POST['hjemmeside'])) svar(200, array('ok' => true)); // felt kun robotter udfylder
    $mail = strtolower(trim((string)($_POST['mail'] ?? '')));
    $slug = preg_replace('/[^a-z0-9-]/', '', (string)($_POST['selskab'] ?? ''));
    $kwh = (int)($_POST['kwh'] ?? 0);
    if (empty($_POST['samtykke'])) svar(400, array('fejl' => 'Du skal sætte flueben ved samtykket for at tilmelde dig.'));
    if (!filter_var($mail, FILTER_VALIDATE_EMAIL) || strlen($mail) > 120) svar(400, array('fejl' => 'Skriv en gyldig mailadresse.'));
    if ($kwh < 500 || $kwh > 30000) svar(400, array('fejl' => 'Vælg et årsforbrug mellem 500 og 30.000 kWh.'));
    $valgt = null; foreach (selskaber() as $s) if ($s['slug'] === $slug) $valgt = $s;
    if (!$valgt) svar(400, array('fejl' => 'Vælg dit elselskab på listen.'));
    $d = laes();
    // højst 5 tilmeldinger pr. time fra samme adresse
    $ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . date('Y-m-d-H'));
    $d['ip'] = array_filter($d['ip'], function ($v) { return $v['t'] > time() - 3600; });
    $n = 0; foreach ($d['ip'] as $v) if ($v['h'] === $ip) $n++;
    if ($n >= 5) svar(429, array('fejl' => 'Der er tilmeldt for mange gange herfra. Prøv igen om en time.'));
    $d['ip'][] = array('h' => $ip, 't' => time());
    if (count($d['tilmeldte']) > 20000) svar(503, array('fejl' => 'Prisvagten er fuld lige nu. Prøv igen senere.'));
    $id = bin2hex(random_bytes(16));
    $b = bedst($valgt, $kwh);
    // samme mail og selskab: erstat den gamle tilmelding
    foreach ($d['tilmeldte'] as $k => $t) if ($t['mail'] === $mail && $t['slug'] === $slug) unset($d['tilmeldte'][$k]);
    $d['tilmeldte'][$id] = array('mail' => $mail, 'slug' => $slug, 'kwh' => $kwh, 'pris' => round($b['pris']), 'oprettet' => date('Y-m-d'), 'bekraeftet' => false);
    if (!gem($d)) svar(500, array('fejl' => 'Tilmeldingen kunne ikke gemmes. Prøv igen senere.'));
    $link = $SITE . '/data/prisvagt.php?h=bekraeft&id=' . $id;
    $ok = sendMail($mail, 'Bekræft din prisvagt på SkiftElaftale.dk',
        "Hej\n\nDu har bedt om en prisvagt for " . $valgt['navn'] . " ved " . number_format($kwh, 0, ',', '.') . " kWh om året.\n\n"
      . "Tryk på linket for at bekræfte:\n$link\n\n"
      . "Bekræfter du ikke inden for 7 dage, bliver din mailadresse slettet igen.\n"
      . "Har du ikke selv bedt om det, kan du bare slette denne mail.\n\n"
      . "Venlig hilsen\nEmil Rostgaard Clausen\nSkiftElaftale.dk");
    if (!$ok) { unset($d['tilmeldte'][$id]); gem($d); svar(500, array('fejl' => 'Bekræftelsesmailen kunne ikke sendes. Prøv igen senere.')); }
    svar(200, array('ok' => true));
}

// ---------- Bekræftelse ----------
if ($handling === 'bekraeft') {
    $id = preg_replace('/[^a-f0-9]/', '', (string)($_GET['id'] ?? ''));
    $d = laes();
    if ($id === '' || !isset($d['tilmeldte'][$id])) side('Linket virker ikke længere', 'Tilmeldingen findes ikke. Måske er den slettet, fordi den ikke blev bekræftet inden for 7 dage. Du kan tilmelde dig igen.');
    $d['tilmeldte'][$id]['bekraeftet'] = true; gem($d);
    side('Din prisvagt er slået til', 'Jeg skriver til dig, når prisen på din elaftale ændrer sig. Du kan altid afmelde dig med linket nederst i hver mail.');
}

// ---------- Afmelding ----------
if ($handling === 'afmeld') {
    $id = preg_replace('/[^a-f0-9]/', '', (string)($_GET['id'] ?? ''));
    $d = laes();
    if ($id !== '' && isset($d['tilmeldte'][$id])) { unset($d['tilmeldte'][$id]); gem($d); }
    side('Du er afmeldt', 'Din mailadresse og dine oplysninger er slettet fra prisvagten. Du får ikke flere mails.');
}

// ---------- Kørsel: kaldes efter hver udgivelse af sitet. Sender kun, når prisdata har ændret sig siden sidst ----------
if ($handling === 'koer') {
    $raa = (string)@file_get_contents(__DIR__ . '/elselskaber.json');
    $hash = md5($raa);
    $d = laes();
    // ryd ubekræftede tilmeldinger ældre end 7 dage
    $graense = date('Y-m-d', time() - 7 * 86400); $slettet = 0;
    foreach ($d['tilmeldte'] as $k => $t) if (!$t['bekraeftet'] && $t['oprettet'] < $graense) { unset($d['tilmeldte'][$k]); $slettet++; }
    if ($hash === $d['data_hash']) { gem($d); svar(200, array('ok' => true, 'sendt' => 0, 'note' => 'ingen ændring i prisdata', 'slettet' => $slettet)); }
    $S = selskaber(); $efterSlug = array(); foreach ($S as $s) $efterSlug[$s['slug']] = $s;
    $sendt = 0;
    foreach ($d['tilmeldte'] as $id => $t) {
        if (!$t['bekraeftet'] || !isset($efterSlug[$t['slug']]) || $sendt >= 300) continue;
        $s = $efterSlug[$t['slug']]; $nu = bedst($s, $t['kwh']); $ny = round($nu['pris']);
        if (abs($ny - $t['pris']) < 1) continue;
        // billigste i hele sammenligningen ved samme forbrug
        $bil = null; foreach ($S as $x) { $b = bedst($x, $t['kwh']); if ($bil === null || $b['pris'] < $bil['pris']) $bil = array('pris' => $b['pris'], 'navn' => $x['navn']); }
        $op = $ny > $t['pris'];
        $tekst = "Hej\n\nPrisen hos " . $s['navn'] . " har ændret sig i min sammenligning.\n\n"
               . "Ved " . number_format($t['kwh'], 0, ',', '.') . " kWh om året betaler du nu " . kr($ny) . " om året til elselskabet. Før var det " . kr($t['pris']) . "\n"
               . "Det er " . kr(abs($ny - $t['pris'])) . ($op ? " mere" : " mindre") . " om året.\n\n"
               . "Billigst lige nu ved dit forbrug er " . $bil['navn'] . " med " . kr($bil['pris']) . " om året.\n"
               . "Se alle elselskaber: $SITE/billigste-elselskab/\n\n"
               . "Beløbene er elselskabets del af regningen: tillæg, abonnement og gebyrer. Tallene bygger på selskabernes prisblade, og din egen aftale kan have andre vilkår. Tjek din regning.\n"
               . "Siden indeholder reklamelinks til nogle af selskaberne. De er mærket.\n\n"
               . "Afmeld prisvagten og slet dine oplysninger:\n$SITE/data/prisvagt.php?h=afmeld&id=$id\n\n"
               . "Venlig hilsen\nEmil Rostgaard Clausen\nSkiftElaftale.dk, Emro Media, CVR 46727533";
        if (sendMail($t['mail'], 'Prisen hos ' . $s['navn'] . ' er ' . ($op ? 'steget' : 'faldet'), $tekst)) { $d['tilmeldte'][$id]['pris'] = $ny; $sendt++; }
    }
    $d['data_hash'] = $hash; gem($d);
    svar(200, array('ok' => true, 'sendt' => $sendt, 'slettet' => $slettet));
}

svar(400, array('fejl' => 'Ukendt handling.'));
