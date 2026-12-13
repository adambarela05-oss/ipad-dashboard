# Tiny LAN web server for the iPad dashboard (no admin rights needed).
# Run:  powershell -ExecutionPolicy Bypass -File serve.ps1
# Then open http://<this-PC's-IP>:8000 in Safari on the iPad (same Wi-Fi).
# Stop with Ctrl+C (or close the window).
param([int]$Port = 8000)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$listener.Start()
Write-Host "Serving $root on port $Port"
while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $requestLine = $reader.ReadLine()
    while (($line = $reader.ReadLine()) -ne $null -and $line -ne '') { }   # skip headers
    $path = '/'
    if ($requestLine -match '^GET\s+(\S+)') { $path = ($matches[1] -split '\?')[0] }
    if ($path -eq '/') { $path = '/index.html' }
    $file = Join-Path $root ($path.TrimStart('/') -replace '/', '\')
    $types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'application/javascript; charset=utf-8';
                '.json' = 'application/json; charset=utf-8'; '.css' = 'text/css; charset=utf-8';
                '.png' = 'image/png'; '.svg' = 'image/svg+xml'; '.woff' = 'font/woff'; '.woff2' = 'font/woff2' }
    $ext = [IO.Path]::GetExtension($file).ToLower()
    if ((Test-Path $file -PathType Leaf) -and $types.ContainsKey($ext) -and ($path -notmatch '\.\.')) {
      $body = [IO.File]::ReadAllBytes($file)
      $type = $types[$ext]
      $status = '200 OK'
    } else {
      $body = [Text.Encoding]::UTF8.GetBytes('Not found'); $type = 'text/plain'; $status = '404 Not Found'
    }
    $head = "HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    $hb = [Text.Encoding]::ASCII.GetBytes($head)
    $stream.Write($hb, 0, $hb.Length); $stream.Write($body, 0, $body.Length); $stream.Flush()
    Write-Host "$(Get-Date -Format T)  $status  $path"
  } catch { } finally { $client.Close() }
}
