$content = Get-Content -Path app.js -Encoding UTF8 -Raw
$content = $content -replace 'â‚¹', '₹'
$content = $content -replace 'âœ…', '✅'
$content = $content -replace 'â Œ', '❌'
$content = $content -replace 'âš ï¸', '⚠️'
$content = $content -replace 'â ³', '⏳'
$content = $content -replace 'â€”', '—'
Set-Content -Path app.js -Value $content -Encoding UTF8
Write-Host "Replacement Complete"
