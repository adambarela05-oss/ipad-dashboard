# Parses every browser-loaded script with Windows' JScript engine (ES3/ES5 only).
# Any ES6 syntax (let/const/arrow/template/class...) fails to compile.
$root = Split-Path -Parent $PSScriptRoot
$files = @()
$files += Get-ChildItem (Join-Path $root 'js') -Filter *.js -ErrorAction SilentlyContinue
$files += Get-Item (Join-Path $root 'backend\Rules.js'), (Join-Path $root 'backend\Logic.js'), (Join-Path $root 'backend\Humor.js') -ErrorAction SilentlyContinue
$failed = 0
foreach ($f in $files) {
  $tmp = Join-Path $env:TEMP 'es5check_one.js'
  $src = [IO.File]::ReadAllText($f.FullName)
  [IO.File]::WriteAllText($tmp, "function __p(){`n" + $src + "`n}`nWScript.Echo('ok');", (New-Object Text.UTF8Encoding($false)))
  $r = cscript //nologo //E:JScript $tmp 2>&1 | Out-String
  if ($r.Trim() -eq 'ok') { Write-Output ("ES5 OK    " + $f.Name) }
  else { Write-Output ("ES5 FAIL  " + $f.Name + "  " + $r.Trim()); $failed++ }
}
if ($failed) { exit 1 } else { exit 0 }
