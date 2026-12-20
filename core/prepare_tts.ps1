<#
.SYNOPSIS
    Converts a structured game voiceover script (.md) into clean copy-paste text
    ready for the ElevenLabs Web UI, applying game-specific pronunciation rules.

.EXAMPLE
    .\core\prepare_tts.ps1 -ScriptPath ".\games\silver-palace\scripts\short_01_combat_parry_th.md" -GlossaryPath ".\games\silver-palace\glossary.json" -Lang "th" -CopyToClipboard
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$ScriptPath,

    [string]$GlossaryPath = "",

    [ValidateSet("th", "en")]
    [string]$Lang = "th",

    [string]$OutputDir = "",

    [switch]$KeepV3Tags,

    [switch]$SplitBySection,

    [switch]$CopyToClipboard
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $ScriptPath)) {
    throw "Script file not found: $ScriptPath"
}

$resolvedScript = (Resolve-Path -LiteralPath $ScriptPath).Path
$rawContent = [System.IO.File]::ReadAllText($resolvedScript, [System.Text.Encoding]::UTF8)

# Auto-detect OutputDir (<game>/exports) if not provided
if (-not $OutputDir) {
    $scriptsFolder = Split-Path -Parent $resolvedScript
    $gameFolder = Split-Path -Parent $scriptsFolder
    $OutputDir = Join-Path $gameFolder "exports"
}
if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

# Auto-detect glossary.json in <game>/ if not provided
if (-not $GlossaryPath) {
    $scriptsFolder = Split-Path -Parent $resolvedScript
    $gameFolder = Split-Path -Parent $scriptsFolder
    $candidateGlossary = Join-Path $gameFolder "glossary.json"
    if (Test-Path -LiteralPath $candidateGlossary) {
        $GlossaryPath = $candidateGlossary
    }
}

# Load pronunciation dictionary
$replacements = @()
if ($GlossaryPath -and (Test-Path -LiteralPath $GlossaryPath)) {
    $glossaryJson = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $GlossaryPath).Path, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    if ($glossaryJson.terms) {
        foreach ($term in $glossaryJson.terms) {
            $spoken = if ($Lang -eq "th") { $term.th_tts } else { $term.en_tts }
            if ($term.source -and $spoken -and ($term.source -ne $spoken)) {
                $replacements += [PSCustomObject]@{
                    Source = [string]$term.source
                    Target = [string]$spoken
                    Length = ([string]$term.source).Length
                }
            }
        }
    }
    # Sort longest match first to prevent partial replacements
    $replacements = $replacements | Sort-Object -Property Length -Descending
}

# Extract <!-- TTS:START ... --> ... <!-- TTS:END --> blocks
$pattern = '(?s)<!--\s*TTS:START(?:\s+id="([^"]+)")?\s*-->(.*?)<!--\s*TTS:END\s*-->'
$matches = [regex]::Matches($rawContent, $pattern)

if ($matches.Count -eq 0) {
    throw "No <!-- TTS:START --> ... <!-- TTS:END --> blocks found in: $resolvedScript"
}

function Clean-TtsBlock([string]$Text) {
    $t = $Text -replace "`r`n", "`n"
    $t = $t.Trim()

    # Strip Eleven v3 square-bracket audio tags like [excited], [short pause] unless -KeepV3Tags is set
    if (-not $KeepV3Tags) {
        $t = [regex]::Replace($t, '\[[a-zA-Z0-9_\-\s]+\]\s*', '')
    }

    # Apply glossary pronunciation replacements (case-insensitive for Latin terms)
    foreach ($rep in $replacements) {
        $escapedSource = [regex]::Escape($rep.Source)
        if ($rep.Source -match '^[A-Za-z0-9\s\-''\.]+$') {
            # Use word boundary when starting/ending with word char so we don't mangle substrings
            $regexPattern = "(?i)(?<![A-Za-z0-9])$escapedSource(?![A-Za-z0-9])"
        } else {
            $regexPattern = $escapedSource
        }
        $t = [regex]::Replace($t, $regexPattern, $rep.Target)
    }

    # Normalize excessive blank lines
    $t = [regex]::Replace($t, "\n{3,}", "`n`n")
    return $t.Trim()
}

$sections = @()
$idx = 1
foreach ($m in $matches) {
    $secId = if ($m.Groups[1].Success -and $m.Groups[1].Value) { $m.Groups[1].Value } else { "section_{0:D2}" -f $idx }
    $cleaned = Clean-TtsBlock $m.Groups[2].Value
    if ($cleaned) {
        $sections += [PSCustomObject]@{
            Id   = $secId
            Text = $cleaned
        }
    }
    $idx++
}

$baseName = [System.IO.Path]::GetFileNameWithoutExtension($resolvedScript)
$tagSuffix = if ($KeepV3Tags) { "_v3" } else { "_clean" }
$fullOutPath = Join-Path $OutputDir "${baseName}${tagSuffix}_elevenlabs.txt"

$fullText = ($sections | ForEach-Object { $_.Text }) -join "`r`n`r`n"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($fullOutPath, $fullText, $utf8NoBom)

if ($SplitBySection) {
    $secDir = Join-Path $OutputDir "${baseName}${tagSuffix}_sections"
    if (-not (Test-Path -LiteralPath $secDir)) {
        New-Item -ItemType Directory -Path $secDir -Force | Out-Null
    }
    foreach ($sec in $sections) {
        $secFile = Join-Path $secDir "$($sec.Id).txt"
        [System.IO.File]::WriteAllText($secFile, $sec.Text, $utf8NoBom)
    }
}

# Estimate credits (character count) and speaking duration
$charCount = $fullText.Length
if ($Lang -eq "th") {
    # Fast-paced Thai gamer guide: ~22 chars/sec including spaces & pauses
    $estSecMin = [math]::Round($charCount / 24.0, 1)
    $estSecMax = [math]::Round($charCount / 20.0, 1)
    $metricLine = "Chars (ElevenLabs credits): $charCount | Est. duration (TH guide pace): ${estSecMin}s - ${estSecMax}s"
} else {
    $wordCount = ([regex]::Matches($fullText, "\b[\w']+\b")).Count
    # Fast-paced EN gamer guide: ~160-180 WPM (2.67 - 3.0 words/sec)
    $estSecMin = [math]::Round($wordCount / 3.0, 1)
    $estSecMax = [math]::Round($wordCount / 2.65, 1)
    $metricLine = "Words: $wordCount | Chars (ElevenLabs credits): $charCount | Est. duration (EN guide pace): ${estSecMin}s - ${estSecMax}s"
}

if ($CopyToClipboard) {
    Set-Clipboard -Value $fullText
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "ElevenLabs Export Ready!" -ForegroundColor Green
Write-Host "Source   : $resolvedScript"
Write-Host "Output   : $fullOutPath"
Write-Host "Sections : $($sections.Count)"
Write-Host "Glossary : $(if ($GlossaryPath -and (Test-Path -LiteralPath $GlossaryPath)) { "$($replacements.Count) active replacements ($Lang)" } else { 'None' })"
Write-Host "V3 Tags  : $(if ($KeepV3Tags) { 'Kept' } else { 'Stripped (safe for Multilingual v2 / Flash)' })"
Write-Host $metricLine -ForegroundColor Yellow
if ($SplitBySection) {
    Write-Host "Split Dir: $secDir"
}
if ($CopyToClipboard) {
    Write-Host "Clipboard: COPIED! Press Ctrl+V in ElevenLabs Web UI." -ForegroundColor Magenta
}
Write-Host "==========================================" -ForegroundColor Cyan
