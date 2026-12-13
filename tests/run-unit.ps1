# Runs tests/unit.html in headless Edge and prints the result.
# Exit code 0 only when the page reports "ALL PASS".
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
          "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$page = (Resolve-Path (Join-Path $PSScriptRoot 'unit.html')).Path -replace '\\', '/'
$prof = Join-Path $env:TEMP 'edgeprof_unit'
$dom = & $edge --headless=new --disable-gpu --allow-file-access-from-files --user-data-dir="$prof" `
        --virtual-time-budget=5000 --dump-dom "file:///$page" 2>$null | Out-String
$m = [regex]::Match($dom, '(?s)<pre id="results">(.*?)</pre>')
$out = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)
Write-Output $out
if ($out -match '^ALL PASS') { exit 0 } else { exit 1 }
