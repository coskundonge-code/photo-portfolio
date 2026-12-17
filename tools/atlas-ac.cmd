@echo off
setlocal
cd /d "%~dp0.."
if not exist "node_modules\next\dist\bin\next" (
  echo Once proje klasorunde npm ci calistirin.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "$url='http://127.0.0.1:3417/seyir-defteri/atlas?dil=tr'; function Test-AtlasPreview {try { $r=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 4; return ($r.StatusCode -eq 200 -and $r.Content.Contains('at-hero') -and $r.Content.Contains('/seyir-defteri/atolye')) } catch {return $false} }; if (!(Test-AtlasPreview)) { $server=Start-Process -WindowStyle Hidden -PassThru -FilePath (Get-Command node.exe).Source -ArgumentList @('tools/atlas-preview.cjs','--dev') -WorkingDirectory (Get-Location).Path -RedirectStandardOutput ($env:TEMP+'\seyir-atlas.log') -RedirectStandardError ($env:TEMP+'\seyir-atlas-error.log'); for ($i=0; $i -lt 40; $i++) { Start-Sleep -Seconds 1; if ($server.HasExited -or (Test-AtlasPreview)) {break} } }; if (!(Test-AtlasPreview)) {exit 1}; if ($env:ATLAS_CHECK_ONLY -ne '1') { Start-Process -FilePath $url }"
if errorlevel 1 (
  echo Yerel onizleme acilamadi. 3417 ve 48631 portlarini kontrol edin.
  pause
  exit /b 1
)
