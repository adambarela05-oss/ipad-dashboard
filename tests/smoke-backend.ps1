# Smoke test against the DEPLOYED backend. Uses the key in .board-key.
# Prints OK/FAIL per check; exit 1 if anything failed. Cleans up after itself.
$root = Split-Path -Parent $PSScriptRoot
$d = Get-Content (Join-Path $root 'backend\deployment.json') | ConvertFrom-Json
$key = (Get-Content (Join-Path $root '.board-key') -Raw).Trim()
$url = $d.execUrl
$script:fails = 0

function Call($params) {
  $body = $params | ConvertTo-Json -Compress -Depth 6
  $tmp = Join-Path $env:TEMP 'smoke_body.json'
  [IO.File]::WriteAllText($tmp, $body, (New-Object Text.UTF8Encoding($false)))
  $raw = curl.exe -s -L -m 60 -H "Content-Type: text/plain;charset=utf-8" --data-binary "@$tmp" $url
  Remove-Item $tmp
  $text = [Text.Encoding]::UTF8.GetString([Text.Encoding]::Default.GetBytes(($raw -join "`n")))
  return $text | ConvertFrom-Json
}
function Check($name, $cond) {
  if ($cond) { Write-Output "OK    $name" } else { Write-Output "FAIL  $name"; $script:fails++ }
}
function Op($op) { return Call @{ action = 'op'; key = $key; op = ($op | ConvertTo-Json -Compress) } }

$p = Call @{ action = 'ping'; key = $key }
Check 'ping with key' ($p.ok -eq $true)

$bad = Call @{ action = 'state'; key = 'wrong-key' }
Check 'wrong key is refused' ($bad.ok -eq $false -and $bad.error -eq 'bad key')

$again = Call @{ action = 'claimKey'; newKey = ('x' * 40) }
Check 'key cannot be claimed twice' ($again.ok -eq $false)

$s0 = Call @{ action = 'state'; key = $key }
Check 'state readable' ($s0.ok -eq $true)
$rev0 = [int]$s0.rev

$a1 = Op @{ action = 'addTask'; id = 'smoke-1'; text = 'take meds (smoke test)'; source = 'claude' }
$a2 = Op @{ action = 'addTask'; id = 'smoke-1'; text = 'take meds (smoke test)'; source = 'claude' }
$s1 = Call @{ action = 'state'; key = $key }
$mine = @($s1.state.tasks | Where-Object { $_.id -eq 'smoke-1' })
Check 'addTask saved once (retry safe)' ($a1.changed -eq $true -and $a2.changed -eq $false -and $mine.Count -eq 1)
Check 'rules applied (health, pill)' ($mine[0].group -eq 'health' -and $mine[0].sprite -eq 'pill')
Check 'rev increased' ([int]$s1.rev -gt $rev0)

$c = Op @{ action = 'completeTask'; id = 'smoke-1'; done = $true }
Check 'completeTask' ($c.changed -eq $true -and $c.result.task.done -eq $true)

$b = Call @{ action = 'ops'; key = $key; ops = (@(
      @{ action = 'addTask'; id = 'smoke-2'; text = 'walk Ben (smoke test)'; source = 'claude' },
      @{ action = 'deleteTask'; id = 'smoke-2' }) | ConvertTo-Json -Compress) }
Check 'batch ops apply in order' ($b.ok -eq $true -and $b.results.Count -eq 2 -and $b.results[1].changed -eq $true)

$del = Op @{ action = 'deleteTask'; id = 'smoke-1' }
$s2 = Call @{ action = 'state'; key = $key }
Check 'deleteTask + cleanup' ($del.changed -eq $true -and @($s2.state.tasks | Where-Object { $_.id -like 'smoke-*' }).Count -eq 0)

if ($script:fails) { Write-Output "$($script:fails) FAILED"; exit 1 } else { Write-Output 'ALL SMOKE CHECKS OK'; exit 0 }
