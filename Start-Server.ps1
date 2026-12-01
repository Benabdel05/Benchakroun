# Serveur Web & API Local pour la plateforme Benchekroun (Cabinet Dentaire)
param(
    [int]$Port = 8090,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RootDir = $PSScriptRoot
$DataDir = Join-Path $RootDir "data"
$DbPath = Join-Path $DataDir "db.json"

if (-not (Test-Path $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

function Send-JsonResponse {
    param(
        $Response,
        [int]$StatusCode,
        [string]$JsonText
    )
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($JsonText)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.Headers.Add("Cache-Control", "no-store")
    $Response.ContentLength64 = $bytes.Length
    $Response.OutputStream.Write($bytes, 0, $bytes.Length)
}

function Read-RequestBody {
    param($Request)
    $reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
    $body = $reader.ReadToEnd()
    $reader.Close()
    return $body
}

function Run-WhatsAppReminderSweep {
    if (-not (Test-Path $DbPath)) { return }
    try {
        $raw = [System.IO.File]::ReadAllText($DbPath, [System.Text.Encoding]::UTF8)
        if ([string]::IsNullOrWhiteSpace($raw)) { return }
        $db = $raw | ConvertFrom-Json
        if (-not $db -or -not $db.appointments) { return }

        $now = Get-Date
        $changed = $false
        $logsList = New-Object System.Collections.ArrayList
        if ($db.whatsappLogs) {
            foreach ($item in $db.whatsappLogs) { [void]$logsList.Add($item) }
        }

        foreach ($apt in $db.appointments) {
            if ($apt.status -ne "confirmed") { continue }
            $patient = $db.users | Where-Object { $_.id -eq $apt.clientId } | Select-Object -First 1
            if (-not $patient -or $patient.status -ne "active") { continue }
            $service = $db.services | Where-Object { $_.id -eq $apt.serviceId } | Select-Object -First 1
            $serviceName = if ($service) { $service.name } else { "Consultation dentaire" }

            $aptDateTime = [DateTime]::ParseExact("$($apt.date) $($apt.time)", "yyyy-MM-dd HH:mm", $null)
            $diffHours = ($aptDateTime - $now).TotalHours

            if (-not $apt.reminders) {
                $apt | Add-Member -NotePropertyName "reminders" -NotePropertyValue ([PSCustomObject]@{
                    h24 = $false
                    morning = $false
                    h1 = $false
                }) -Force
            }

            $toSend = @()
            # 1) 24h avant (entre 24h et 18h avant si pas encore envoyé)
            if (-not $apt.reminders.h24 -and $diffHours -le 24.0 -and $diffHours -gt 1.5) {
                $toSend += @{ type = "h24"; label = "Rappel 24h avant"; text = "Bonjour $($patient.prenom) $($patient.nom), rappel du Cabinet Dentaire Benchekroun : vous avez rendez-vous demain le $($apt.date) a $($apt.time) pour '$serviceName'." }
                $apt.reminders.h24 = $true
            }
            # 2) Matin du rendez-vous (a partir de 07:30 le jour J)
            $sameDay = ($now.ToString("yyyy-MM-dd") -eq $apt.date)
            if (-not $apt.reminders.morning -and $sameDay -and $now.Hour -ge 7 -and $diffHours -gt 0.2) {
                $toSend += @{ type = "morning"; label = "Rappel Matin du RDV"; text = "Bonjour $($patient.prenom) $($patient.nom), le Cabinet Benchekroun vous rappelle votre rendez-vous aujourd'hui a $($apt.time) ($serviceName). A tout a l'heure !" }
                $apt.reminders.morning = $true
            }
            # 3) 1h avant le rendez-vous
            if (-not $apt.reminders.h1 -and $diffHours -le 1.05 -and $diffHours -gt 0.0) {
                $toSend += @{ type = "h1"; label = "Rappel 1h avant"; text = "Rappel imminent - Cabinet Benchekroun : votre rendez-vous ($serviceName) debute dans 1 heure, a $($apt.time). Merci de vous presenter 10 min en avance." }
                $apt.reminders.h1 = $true
            }

            foreach ($msg in $toSend) {
                $changed = $true
                $logEntry = [PSCustomObject]@{
                    id = "wa-" + [Guid]::NewGuid().ToString("N").Substring(0, 10)
                    appointmentId = $apt.id
                    clientId = $patient.id
                    clientName = "$($patient.prenom) $($patient.nom)"
                    whatsapp = $patient.whatsapp
                    type = $msg.type
                    typeLabel = $msg.label
                    message = $msg.text
                    channel = if ($db.settings -and $db.settings.whatsappMode -eq "cloud_api") { "WhatsApp Cloud API" } else { "Simulation Serveur" }
                    status = "Envoyé"
                    sentAt = $now.ToString("yyyy-MM-ddTHH:mm:ss")
                }
                [void]$logsList.Insert(0, $logEntry)
            }
        }

        if ($changed) {
            $db | Add-Member -NotePropertyName "whatsappLogs" -NotePropertyValue $logsList.ToArray() -Force
            $jsonOut = $db | ConvertTo-Json -Depth 12
            [System.IO.File]::WriteAllText($DbPath, $jsonOut, [System.Text.Encoding]::UTF8)
        }
    }
    catch {
        Write-Warning "Erreur sweep WhatsApp : $_"
    }
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$Port/"
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "==============================================================" -ForegroundColor Cyan
    Write-Host "  Plateforme BENCHEKROUN - Cabinet Dentaire" -ForegroundColor Green
    Write-Host "  Serveur demarre : $prefix" -ForegroundColor Yellow
    Write-Host "  Base locale     : $DbPath" -ForegroundColor Gray
    Write-Host "  Appuyez sur Ctrl+C pour arreter le serveur." -ForegroundColor Gray
    Write-Host "==============================================================" -ForegroundColor Cyan

    if (-not $NoBrowser) {
        Start-Process $prefix
    }

    $lastSweep = Get-Date
    $pendingContext = $listener.BeginGetContext($null, $null)

    while ($listener.IsListening) {
        $signaled = $pendingContext.AsyncWaitHandle.WaitOne(2000)
        if ($signaled) {
            $context = $listener.EndGetContext($pendingContext)
            $pendingContext = $listener.BeginGetContext($null, $null)

            $request = $context.Request
            $response = $context.Response
            $localPath = $request.Url.LocalPath
            $method = $request.HttpMethod.ToUpper()

            try {
                if ($localPath -eq "/api/health" -and $method -eq "GET") {
                    $payload = @{ ok = $true; service = "benchekroun"; time = (Get-Date).ToString("o") } | ConvertTo-Json
                    Send-JsonResponse -Response $response -StatusCode 200 -JsonText $payload
                }
                elseif ($localPath -eq "/api/db" -and $method -eq "GET") {
                    if (Test-Path $DbPath) {
                        $content = [System.IO.File]::ReadAllText($DbPath, [System.Text.Encoding]::UTF8)
                        if ([string]::IsNullOrWhiteSpace($content)) {
                            Send-JsonResponse -Response $response -StatusCode 200 -JsonText '{"initialized":false}'
                        } else {
                            Send-JsonResponse -Response $response -StatusCode 200 -JsonText $content
                        }
                    } else {
                        Send-JsonResponse -Response $response -StatusCode 200 -JsonText '{"initialized":false}'
                    }
                }
                elseif ($localPath -eq "/api/db" -and $method -eq "POST") {
                    $body = Read-RequestBody -Request $request
                    $null = $body | ConvertFrom-Json
                    $tmpPath = "$DbPath.tmp"
                    [System.IO.File]::WriteAllText($tmpPath, $body, [System.Text.Encoding]::UTF8)
                    Move-Item -Path $tmpPath -Destination $DbPath -Force
                    Send-JsonResponse -Response $response -StatusCode 200 -JsonText '{"ok":true}'
                }
                else {
                    if ($localPath -eq "/" -or [string]::IsNullOrWhiteSpace($localPath)) {
                        $localPath = "/index.html"
                    }
                    $relative = $localPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
                    $filePath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $relative))
                    $rootFull = [System.IO.Path]::GetFullPath($RootDir)

                    if (-not $filePath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                        $response.StatusCode = 403
                    }
                    elseif (Test-Path $filePath -PathType Leaf) {
                        $bytes = [System.IO.File]::ReadAllBytes($filePath)
                        $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
                        switch ($ext) {
                            ".html" { $response.ContentType = "text/html; charset=utf-8" }
                            ".css"  { $response.ContentType = "text/css; charset=utf-8" }
                            ".js"   { $response.ContentType = "application/javascript; charset=utf-8" }
                            ".json" { $response.ContentType = "application/json; charset=utf-8" }
                            ".svg"  { $response.ContentType = "image/svg+xml" }
                            ".png"  { $response.ContentType = "image/png" }
                            ".jpg"  { $response.ContentType = "image/jpeg" }
                            ".ico"  { $response.ContentType = "image/x-icon" }
                            default { $response.ContentType = "application/octet-stream" }
                        }
                        $response.ContentLength64 = $bytes.Length
                        $response.OutputStream.Write($bytes, 0, $bytes.Length)
                    }
                    else {
                        $response.StatusCode = 404
                        $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 - Ressource introuvable")
                        $response.ContentType = "text/plain; charset=utf-8"
                        $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
                    }
                }
            }
            catch {
                $errJson = @{ error = $_.Exception.Message } | ConvertTo-Json
                Send-JsonResponse -Response $response -StatusCode 500 -JsonText $errJson
            }
            finally {
                $response.OutputStream.Close()
            }
        }

        if (((Get-Date) - $lastSweep).TotalSeconds -ge 30) {
            $lastSweep = Get-Date
            Run-WhatsAppReminderSweep
        }
    }
}
finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
}
