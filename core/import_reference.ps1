<#
.SYNOPSIS
    Imports a Cardboard AI scene breakdown (.md), subtitle file (.srt/.vtt), or raw transcript (.txt)
    from games/<game>/inbox/ and scaffolds a structured bilingual voiceover script (.md)
    ready for original rewriting and ElevenLabs export.

.EXAMPLE
    .\core\import_reference.ps1 -InputPath ".\games\silver-palace\inbox\sample_ref_trailer_breakdown.md" -Game "silver-palace" -Format "short" -Lang "th" -OutputName "short_02_from_ref_th"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$InputPath,

    [Parameter(Mandatory = $true)]
    [string]$Game,

    [ValidateSet("short", "long")]
    [string]$Format = "short",

    [ValidateSet("th", "en")]
    [string]$Lang = "th",

    [string]$OutputName = "",

    [string]$SourceUrl = "",

    [string]$StudioRoot = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $InputPath)) {
    throw "Input file not found: $InputPath"
}

$resolvedInput = (Resolve-Path -LiteralPath $InputPath).Path
$rawText = [System.IO.File]::ReadAllText($resolvedInput, [System.Text.Encoding]::UTF8)
$ext = [System.IO.Path]::GetExtension($resolvedInput).ToLowerInvariant()

if (-not $StudioRoot) {
    $StudioRoot = Split-Path -Parent $PSScriptRoot
}

$gameDir = Join-Path (Join-Path $StudioRoot "games") $Game
$scriptsDir = Join-Path $gameDir "scripts"
if (-not (Test-Path -LiteralPath $scriptsDir)) {
    New-Item -ItemType Directory -Path $scriptsDir -Force | Out-Null
}

if (-not $OutputName) {
    $inBase = [System.IO.Path]::GetFileNameWithoutExtension($resolvedInput)
    $OutputName = "${Format}_${inBase}_${Lang}_draft"
}

$outFile = Join-Path $scriptsDir "${OutputName}.md"

# Try to extract Source URL from input markdown if not explicitly provided
if (-not $SourceUrl) {
    $urlMatch = [regex]::Match($rawText, 'https?://[^\s\)\]>]+')
    if ($urlMatch.Success) {
        $SourceUrl = $urlMatch.Value
    } else {
        $SourceUrl = "(not specified)"
    }
}

$beats = @()

# Parser 1: Cardboard AI structured breakdown lines:
# - [00:00 - 00:04] | Visual: ... | Spoken/Key Point: ...
$cbPattern = '(?m)^\s*[-*]\s*\[([^\]]+)\]\s*\|\s*Visual\s*:\s*([^|\r\n]+)(?:\|\s*(?:Spoken(?:/Key Point)?|Key Point|Suggested Talking Point)\s*:\s*(.+))?$'
$cbMatches = [regex]::Matches($rawText, $cbPattern)

if ($cbMatches.Count -gt 0) {
    $i = 1
    foreach ($m in $cbMatches) {
        $timeRange = $m.Groups[1].Value.Trim()
        $visual = $m.Groups[2].Value.Trim()
        $point = if ($m.Groups[3].Success) { $m.Groups[3].Value.Trim() } else { "(describe key takeaway)" }
        $beats += [PSCustomObject]@{
            Index   = $i
            Time    = $timeRange
            Visual  = $visual
            RefNote = $point
        }
        $i++
    }
}
elseif ($ext -eq ".srt" -or $ext -eq ".vtt") {
    # Parser 2: SRT / VTT subtitles -> group lines into beats
    $lines = $rawText -split "`r?`n"
    $entries = @()
    $curTime = ""
    $curBuf = @()
    foreach ($line in $lines) {
        $trim = $line.Trim()
        if ($trim -match '^(\d{2}:\d{2}:\d{2}[,\.]\d{3}|\d{2}:\d{2}[,\.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,\.]\d{3}|\d{2}:\d{2}[,\.]\d{3})') {
            if ($curTime -and $curBuf.Count -gt 0) {
                $entries += [PSCustomObject]@{ Time = $curTime; Text = ($curBuf -join " ") }
            }
            $curTime = "$($Matches[1]) - $($Matches[2])"
            $curBuf = @()
        }
        elseif ($trim -eq "" -or $trim -match '^\d+$' -or $trim -eq "WEBVTT") {
            continue
        }
        else {
            $cleanLine = [regex]::Replace($trim, '<[^>]+>', '')
            if ($cleanLine) { $curBuf += $cleanLine }
        }
    }
    if ($curTime -and $curBuf.Count -gt 0) {
        $entries += [PSCustomObject]@{ Time = $curTime; Text = ($curBuf -join " ") }
    }

    # Group subtitle cues into chunks (3 cues per beat for short, 6 for long)
    $groupSize = if ($Format -eq "short") { 3 } else { 6 }
    $i = 1
    for ($pos = 0; $pos -lt $entries.Count; $pos += $groupSize) {
        $endIdx = [math]::Min($pos + $groupSize - 1, $entries.Count - 1)
        $startTime = ($entries[$pos].Time -split ' - ')[0]
        $endTime = ($entries[$endIdx].Time -split ' - ')[1]
        $joinedText = ($entries[$pos..$endIdx] | ForEach-Object { $_.Text }) -join " "
        $beats += [PSCustomObject]@{
            Index   = $i
            Time    = "$startTime - $endTime"
            Visual  = "(match gameplay clip to this moment)"
            RefNote = $joinedText
        }
        $i++
    }
}
else {
    # Parser 3: Plain text / freeform notes -> split by blank lines
    $paras = ($rawText -replace "`r`n", "`n") -split "\n{2,}" | Where-Object { $_.Trim() -ne "" }
    $i = 1
    foreach ($p in $paras) {
        $single = ($p.Trim() -replace "\n", " ")
        if ($single.StartsWith("#")) { continue }
        $beats += [PSCustomObject]@{
            Index   = $i
            Time    = "Beat {0:D2}" -f $i
            Visual  = "(select matching gameplay footage)"
            RefNote = $single
        }
        $i++
    }
}

if ($beats.Count -eq 0) {
    $beats += [PSCustomObject]@{
        Index   = 1
        Time    = "0:00 - 0:10"
        Visual  = "(add gameplay visual cue)"
        RefNote = "(paste reference notes here)"
    }
}

$formatLabel = if ($Format -eq "short") { "SHORT" } else { "LONG" }
$aspect = if ($Format -eq "short") { 'Vertical `9:16` (Shorts / TikTok / Reels)' } else { 'Horizontal `16:9` (YouTube)' }
$targetDur = if ($Format -eq "short") { "35–55 seconds" } else { "3.5–6 minutes" }
$preset = if ($Format -eq "short") { '`Multilingual v2` or `Eleven v3` | Speed `1.08` | Stability `0.40`' } else { '`Multilingual v2` | Speed `1.04` | Stability `0.50`' }
$langUpper = $Lang.ToUpperInvariant()

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine("# [$formatLabel] <Rewrite Title Here>")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("- **Game:** ``$Game``")
[void]$sb.AppendLine("- **Language:** ``$langUpper``")
[void]$sb.AppendLine("- **Format:** $aspect")
[void]$sb.AppendLine("- **Target Duration:** ``$targetDur``")
[void]$sb.AppendLine("- **Tone:** Fast-paced Gamer Guide (กระชับ ฉับไว เข้าประเด็นเร็ว)")
[void]$sb.AppendLine("- **ElevenLabs Preset:** $preset")
[void]$sb.AppendLine("- **Reference File:** ``$resolvedInput``")
[void]$sb.AppendLine("- **Reference URL:** $SourceUrl")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("---")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Rewrite Checklist (ก่อนส่งเข้า ElevenLabs)")
[void]$sb.AppendLine("- [ ] เทียบข้อเท็จจริงกับ ``games/$Game/facts.md`` แล้ว")
[void]$sb.AppendLine("- [ ] เรียบเรียงด้วยภาษาพูดของเราเอง 100% (ไม่แปลหรือก๊อปคำต่อคำจากคลิปตัวอย่าง)")
[void]$sb.AppendLine("- [ ] เช็กคำทับศัพท์ใน ``games/$Game/glossary.json`` แล้ว")
[void]$sb.AppendLine("- [ ] รัน ``.\core\prepare_tts.ps1`` เพื่อเช็กจำนวนเครดิตและเวลาพูด")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("---")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Beat Map (ดึงจาก Reference)")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("| Beat | Reference Time | Visual Cue | On-Screen Text |")
[void]$sb.AppendLine("| :--- | :--- | :--- | :--- |")
foreach ($b in $beats) {
    $bNum = "{0:D2}" -f $b.Index
    $safeVis = $b.Visual -replace '\|', '/'
    [void]$sb.AppendLine("| **$bNum** | ``$($b.Time)`` | $safeVis | ``<ข้อความสั้นขึ้นจอ>`` |")
}
[void]$sb.AppendLine("")
[void]$sb.AppendLine("---")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Voiceover Script (เรียบเรียงใหม่ในบล็อก TTS)")
[void]$sb.AppendLine("")

foreach ($b in $beats) {
    $bNum = "{0:D2}" -f $b.Index
    $secLabel = if ($b.Index -eq 1) { "HOOK" } elseif ($b.Index -eq $beats.Count -and $beats.Count -gt 2) { "OUTRO / CTA" } else { "BEAT $bNum" }
    $secId = "{0:D2}_{1}" -f $b.Index, ($(if ($b.Index -eq 1) { "hook" } elseif ($b.Index -eq $beats.Count -and $beats.Count -gt 2) { "cta" } else { "beat" }))

    [void]$sb.AppendLine("### [$bNum] $secLabel ($($b.Time))")
    [void]$sb.AppendLine("- **Visual:** $($b.Visual)")
    [void]$sb.AppendLine("- **On-Screen:** ``<ใส่ข้อความสั้น 3-5 คำ>``")
    [void]$sb.AppendLine("- **Reference Note (ห้ามก๊อปตรง ๆ — ใช้เป็นแนวทาง):** $($b.RefNote)")
    [void]$sb.AppendLine("")
    [void]$sb.AppendLine("<!-- TTS:START id=""$secId"" -->")
    if ($Lang -eq "th") {
        [void]$sb.AppendLine("[TODO: เขียนบทพูดภาษาไทยใหม่สำหรับท่อนนี้ให้กระชับและเป็นธรรมชาติ อ้างอิงจาก Reference Note ด้านบน]")
    } else {
        [void]$sb.AppendLine("[TODO: Rewrite crisp, original English gamer-guide voiceover for this beat based on the Reference Note above.]")
    }
    [void]$sb.AppendLine("<!-- TTS:END -->")
    [void]$sb.AppendLine("")
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($outFile, $sb.ToString(), $utf8NoBom)

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Reference Imported -> Script Scaffold Ready!" -ForegroundColor Green
Write-Host "Input   : $resolvedInput"
Write-Host "Output  : $outFile"
Write-Host "Beats   : $($beats.Count) beats extracted"
Write-Host "Next    : Rewrite the <!-- TTS:START --> blocks in $OutputName.md, then run prepare_tts.ps1" -ForegroundColor Yellow
Write-Host "==========================================" -ForegroundColor Cyan
