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
Check 'state has a spoken summary for Siri' ([string]$s0.spoken -ne '')
$rev0 = [int]$s0.rev

$a1 = Op @{ action = 'addTask'; id = 'smoke-1'; text = 'take meds (smoke test)'; source = 'claude' }
$a2 = Op @{ action = 'addTask'; id = 'smoke-1'; text = 'take meds (smoke test)'; source = 'claude' }
$s1 = Call @{ action = 'state'; key = $key }
$mine = @($s1.state.tasks | Where-Object { $_.id -eq 'smoke-1' })
Check 'addTask replies with a message for Siri' ([string]$a1.result.message -ne '')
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

# --- Siri: plain-field add + spoken summary ---
$sa = Call @{ action = 'add'; key = $key; text = 'smoke siri test' }
Check 'Siri add replies with a message' ($sa.ok -eq $true -and [string]$sa.message -ne '' -and $sa.id)
$sum = Call @{ action = 'summary'; key = $key }
Check 'Siri summary mentions the new task' ($sum.ok -eq $true -and [string]$sum.spoken -match 'task')
$null = Op @{ action = 'deleteTask'; id = $sa.id }

# --- Calendar: timed task -> colored event with alert ---
$due = (Get-Date).ToUniversalTime().AddHours(2).ToString('yyyy-MM-ddTHH:mm:00.000Z')
$t = Op @{ action = 'addTask'; id = 'smoke-cal'; text = 'important test appointment (smoke)'; due = $due; source = 'claude' }
$evId = $t.result.task.eventId
Check 'timed task creates calendar event' ($t.changed -eq $true -and $evId)
Check 'Siri wording for due time' ($t.result.dueSpoken -match '^\d{1,2}:\d\d [AP]M')
Check 'Siri message says when it will remind' ($t.result.message -match "remind you at")
$cal = Call @{ action = 'calendar'; key = $key; days = 2 }
$mineEv = @($cal.events | Where-Object { $_.taskId -eq 'smoke-cal' })
Check 'calendar event carries the board task id' ($mineEv.Count -eq 1)
$mFrom = (Get-Date).AddDays(-20).ToString('yyyy-MM-dd')
$calM = Call @{ action = 'calendar'; key = $key; days = 42; from = $mFrom }
Check 'month view: calendar lists from a chosen day' ($calM.ok -eq $true -and $calM.from -eq $mFrom)
$setup = Call @{ action = 'setupRoutines'; key = $key }
$rts = Call @{ action = 'routines'; key = $key }
$ids = @($rts.routines | ForEach-Object { $_.id })
Check 'morning stack rows present' ((@('s-wk-1','s-wk-2','s-wk-3','s-we-1','s-we-2') | Where-Object { $ids -notcontains $_ }).Count -eq 0)
$ev = @($cal.events | Where-Object { $_.id -eq $evId })
Check 'event listed, orange Important color' ($ev.Count -eq 1 -and $ev[0].hex -eq '#E39B5B' -and $ev[0].group -eq 'important')
Check 'event title drops the "important" prefix word' ($ev[0].title -eq 'test appointment (smoke)')

$later = (Get-Date).ToUniversalTime().AddHours(3).ToString('yyyy-MM-ddTHH:mm:00.000Z')
$mv = Op @{ action = 'updateTask'; id = 'smoke-cal'; fields = @{ due = $later } }
Check 'moving the time keeps the same event' ($mv.result.task.eventId -eq $evId)

$dd = Call @{ action = 'debugDeleteEvent'; key = $key; id = 'smoke-cal' }
$gone = Op @{ action = 'deleteTask'; id = 'smoke-cal' }
Check 'missing event id is tolerated' ($dd.ok -eq $true -and $gone.ok -eq $true -and $gone.changed -eq $true)
$cal2 = Call @{ action = 'calendar'; key = $key; days = 2 }
Check 'event gone after delete' (@($cal2.events | Where-Object { $_.id -eq $evId }).Count -eq 0)

$t2 = Op @{ action = 'addTask'; id = 'smoke-cal2'; text = 'walk Ben (smoke)'; due = $due; source = 'claude' }
$e2 = $t2.result.task.eventId
$d2 = Op @{ action = 'deleteTask'; id = 'smoke-cal2' }
$cal3 = Call @{ action = 'calendar'; key = $key; days = 2 }
Check 'deleting a timed task deletes its event' ($e2 -and $d2.changed -eq $true -and @($cal3.events | Where-Object { $_.id -eq $e2 }).Count -eq 0)

if ($script:fails) { Write-Output "$($script:fails) FAILED"; exit 1 } else { Write-Output 'ALL SMOKE CHECKS OK'; exit 0 }
