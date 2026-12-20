<#
.SYNOPSIS
    Generates a ready-to-paste Cardboard AI Director Edit Prompt from a finished
    game voiceover script (.md), syncing gameplay visuals, on-screen text,
    audio ducking, and captions to the ElevenLabs voiceover track.

.EXAMPLE
    .\core\build_cardboard_prompt.ps1 -ScriptPath ".\games\silver-palace\scripts\short_01_combat_parry_th.md" -AudioFileName "short_01_combat_parry_th.mp3" -CopyToClipboard
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ScriptPath,

    [string]$AudioFileName = "",

    [string]$OutputDir = "",

    [switch]$CopyToClipboard
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $ScriptPath)) {
    throw "Script file not found: $ScriptPath"
}

$resolvedScript = (Resolve-Path -LiteralPath $ScriptPath).Path
$raw = [System.IO.File]::ReadAllText($resolvedScript, [System.Text.Encoding]::UTF8) -replace "`r`n", "`n"
$baseName = [System.IO.Path]::GetFileNameWithoutExtension($resolvedScript)

if (-not $OutputDir) {
    $scriptsFolder = Split-Path -Parent $resolvedScript
    $gameFolder = Split-Path -Parent $scriptsFolder
    $OutputDir = Join-Path $gameFolder "exports"
}
if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

if (-not $AudioFileName) {
    $AudioFileName = "${baseName}.mp3"
}

# Extract header metadata
$titleMatch = [regex]::Match($raw, '(?m)^#\s+(.+)$')
$title = if ($titleMatch.Success) { $titleMatch.Groups[1].Value.Trim() } else { $baseName }

$isShort = ($raw -match '9:16' -or $title -match '\[SHORT\]')
$aspectSpec = if ($isShort) { "9:16 vertical (1080x1920) for YouTube Shorts / TikTok / Reels" } else { "16:9 horizontal (1920x1080) for YouTube" }
$pacingSpec = if ($isShort) { "Fast, punchy cuts every 2 to 4 seconds. Zero dead air at the start." } else { "Crisp guide pacing with visual pattern interrupts every 6 to 12 seconds." }

$langMatch = [regex]::Match($raw, '(?m)\*\*Language:\*\*\s*`?([A-Za-z]+)`?')
$lang = if ($langMatch.Success) { $langMatch.Groups[1].Value.Trim().ToUpperInvariant() } else { "TH" }
$captionLangNote = if ($lang -eq "TH") { "Thai captions (bold, clean sans-serif, high-contrast white fill with dark outline)" } else { "English dynamic word-timed captions (bold sans-serif, high-contrast white fill with dark outline)" }

# Parse sections: ### [01] TITLE ... Visual ... On-Screen ... <!-- TTS:START --> ... <!-- TTS:END -->
$secPattern = '(?s)###\s+([^\n]+)\n(.*?)<!--\s*TTS:START[^>]*-->(.*?)<!--\s*TTS:END\s*-->'
$secMatches = [regex]::Matches($raw, $secPattern)

if ($secMatches.Count -eq 0) {
    throw "No script beat sections with <!-- TTS:START --> blocks found in: $resolvedScript"
}

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine("Edit a fast-paced gaming guide video using the uploaded gameplay footage and the ElevenLabs voiceover file `"$AudioFileName`".")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("PROJECT & STYLE SPECS:")
[void]$sb.AppendLine("- Video Title: $title")
[void]$sb.AppendLine("- Output Format: $aspectSpec")
[void]$sb.AppendLine("- Voice-First Editing: Use `"$AudioFileName`" as the master pacing track. Sync all video cuts strictly to each spoken beat below.")
[void]$sb.AppendLine("- Pacing: $pacingSpec")
[void]$sb.AppendLine("- Audio Mix: Keep voiceover clear at 0 dB / prominent foreground. Duck original gameplay audio to around -18 dB while speaking, but briefly let crisp gameplay sound effects (e.g., parry clangs, execution hits) punch through on transitions.")
[void]$sb.AppendLine("- Captions: Add $captionLangNote positioned in the lower-center safe zone (never covered by platform UI buttons).")
if ($isShort) {
    [void]$sb.AppendLine("- Framing (9:16): Keep main combat action / UI focus centered. If widescreen 16:9 gameplay shows important side UI, use clean zoom/pan or subtle blurred-background layout so nothing critical is cropped out.")
    [void]$sb.AppendLine("- On-Screen Hook & Callouts: Place top hook/callout badges in the upper safe zone (below top icons) with bold, high-contrast dark pill backgrounds.")
} else {
    [void]$sb.AppendLine("- Chapter Titles & Callouts: Add clean, modern chapter cards and subtle zoom-ins when highlighting UI menus or mechanics.")
}
[void]$sb.AppendLine("")
[void]$sb.AppendLine("BEAT-BY-BEAT EDITING PLAN (MATCH FOOTAGE TO VOICEOVER):")
[void]$sb.AppendLine("")

$idx = 1
foreach ($m in $secMatches) {
    $heading = $m.Groups[1].Value.Trim()
    $metaBlock = $m.Groups[2].Value
    $spoken = [regex]::Replace($m.Groups[3].Value.Trim(), '\[[a-zA-Z0-9_\-\s]+\]\s*', '')
    $spokenOneLine = ($spoken -replace "\n+", " ").Trim()

    $visMatch = [regex]::Match($metaBlock, '(?m)^\s*-\s*\*\*Visual:\*\*\s*(.+)$')
    $visual = if ($visMatch.Success) { $visMatch.Groups[1].Value.Trim() } else { "Match best gameplay action for this beat." }

    $onScreenMatch = [regex]::Match($metaBlock, '(?m)^\s*-\s*\*\*On-Screen:\*\*\s*(.+)$')
    $onScreen = if ($onScreenMatch.Success) { ($onScreenMatch.Groups[1].Value.Trim() -replace '`', '') } else { "(none)" }

    [void]$sb.AppendLine("$idx. $heading")
    [void]$sb.AppendLine("   - Voiceover Cue: `"$spokenOneLine`"")
    [void]$sb.AppendLine("   - Visual Direction: $visual")
    [void]$sb.AppendLine("   - On-Screen Text: $onScreen")
    [void]$sb.AppendLine("")
    $idx++
}

[void]$sb.AppendLine("FINAL CHECK:")
[void]$sb.AppendLine("- Remove any silent gaps longer than 0.3s at the start or end.")
[void]$sb.AppendLine("- Keep energy sharp and clean from first frame to final call-to-action.")

$outPath = Join-Path $OutputDir "${baseName}_cardboard_edit_prompt.txt"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$finalPrompt = $sb.ToString().Trim()
[System.IO.File]::WriteAllText($outPath, $finalPrompt, $utf8NoBom)

if ($CopyToClipboard) {
    Set-Clipboard -Value $finalPrompt
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Cardboard AI Edit Prompt Ready!" -ForegroundColor Green
Write-Host "Source : $resolvedScript"
Write-Host "Audio  : $AudioFileName"
Write-Host "Beats  : $($secMatches.Count)"
Write-Host "Output : $outPath"
if ($CopyToClipboard) {
    Write-Host "Clipboard: COPIED! Paste into Cardboard AI chat after uploading footage + audio." -ForegroundColor Magenta
}
Write-Host "==========================================" -ForegroundColor Cyan
