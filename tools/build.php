<?php
/*
 * Builds theme.xml from src/ and, with --zip, the release zip.
 * Usage: php build.php [--zip <version>]
 */
$root = dirname(__DIR__);
$src = $root . '/src';
$dist = $root . '/dist';
const MYBB_VERSION = '1841';

$sheets = array(
	array('global.css', '', 1),
	array('usercp.css', 'usercp.php|private.php', 2),
	array('modcp.css', 'modcp.php', 3),
	array('star_ratings.css', 'forumdisplay.php|showthread.php', 4),
	array('showthread.css', 'showthread.php', 5),
	array('thread_status.css', 'forumdisplay.php|usercp.php|search.php', 6),
	array('css3.css', '', 7),
	array('runeclan.css', '', 8),
);

function cdata($s) {
	return '<![CDATA[' . str_replace(']]>', ']]]]><![CDATA[>', $s) . ']]>';
}
function attr($s) {
	return htmlspecialchars($s, ENT_QUOTES | ENT_XML1, 'UTF-8');
}
function normal($s) {
	return str_replace("\r\n", "\n", $s);
}

$xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
$xml .= '<theme name="RuneClan" version="' . MYBB_VERSION . "\">\n";
$xml .= "\t<properties>\n";
$xml .= "\t\t<templateset>" . cdata('1') . "</templateset>\n";
$xml .= "\t\t<imgdir>" . cdata('images') . "</imgdir>\n";
$xml .= "\t\t<logo>" . cdata('images/runeclan/slots/crest.png') . "</logo>\n";
$xml .= "\t\t<tablespace>" . cdata('5') . "</tablespace>\n";
$xml .= "\t\t<borderwidth>" . cdata('0') . "</borderwidth>\n";
$xml .= "\t\t<editortheme>" . cdata('runeclan.css') . "</editortheme>\n";
$xml .= "\t</properties>\n";
$xml .= "\t<stylesheets>\n";
foreach ($sheets as $s) {
	$css = normal(file_get_contents($src . '/stylesheets/' . $s[0]));
	/* MyBB's "minify stylesheets" option strips spaces around colons and commas, which changes these */
	if ($s[0] === 'runeclan.css') {
		$bare = preg_replace('@/\*.*?\*/@s', '', $css);
		foreach (preg_split('/[{}]/', $bare) as $part) {
			if (strpos($part, ';') === false && $part[0] !== '@' && preg_match('/[^\s,>+~(]\s+:(?!\s)/', trim($part))) { fwrite(STDERR, 'Space before a colon in: ' . trim($part) . "\n"); exit(1); }
		}
		if (preg_match('/\[[^\]"]*"[^"\]]*(: |, |; )[^"\]]*"\]/', $bare, $m)) { fwrite(STDERR, 'Spaced punctuation in quotes: ' . $m[0] . "\n"); exit(1); }
	}
	$a = 'name="' . attr($s[0]) . '"' . ($s[1] !== '' ? ' attachedto="' . attr($s[1]) . '"' : '') . ' version="' . MYBB_VERSION . '" disporder="' . $s[2] . '"';
	$xml .= "\t\t<stylesheet $a>" . cdata($css) . "</stylesheet>\n";
}
$xml .= "\t</stylesheets>\n";
$xml .= "\t<templates>\n";
$files = glob($src . '/templates/*.html');
sort($files);
foreach ($files as $f) {
	$name = basename($f, '.html');
	$xml .= "\t\t<template name=\"" . attr($name) . '" version="' . MYBB_VERSION . '">' . cdata(normal(file_get_contents($f))) . "</template>\n";
}
$xml .= "\t</templates>\n";
$xml .= "</theme>\n";

if (!is_dir($dist)) { mkdir($dist, 0777, true); }
file_put_contents($dist . '/theme.xml', $xml);
echo 'theme.xml: ' . strlen($xml) . " bytes, " . count($files) . " templates\n";

$zipArg = array_search('--zip', $argv, true);
if ($zipArg !== false) {
	$version = $argv[$zipArg + 1];
	$out = $dist . '/runeclan-mybb-theme-' . $version . '.zip';
	if (is_file($out)) { unlink($out); }
	$zip = new ZipArchive();
	$zip->open($out, ZipArchive::CREATE);
	$zip->addFile($dist . '/theme.xml', 'theme.xml');
	foreach (array('README.md', 'CHANGELOG.md', 'LICENSE.txt', 'THIRD-PARTY-NOTICES.txt') as $doc) {
		if (!is_file($root . '/' . $doc)) { continue; }
		if ($doc === 'README.md') {
			/* the screenshots stay on the repo page, not in the zip */
			$zip->addFromString($doc, preg_replace('/<!-- screenshots -->.*?<!-- \/screenshots -->\R\R?/s', '', file_get_contents($root . '/' . $doc)));
		} else {
			$zip->addFile($root . '/' . $doc, $doc);
		}
	}
	$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($src . '/Upload', FilesystemIterator::SKIP_DOTS));
	$base = str_replace('\\', '/', $src) . '/';
	$list = array();
	foreach ($it as $file) { $list[] = str_replace('\\', '/', (string)$file); }
	sort($list);
	foreach ($list as $path) { $zip->addFile($path, substr($path, strlen($base))); }
	$zip->close();
	echo $out . ' ' . filesize($out) . " bytes\n";
}
