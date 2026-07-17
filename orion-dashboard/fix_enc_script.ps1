Copy-Item 'app.js' 'app.js_broken' -Force
$text = [System.IO.File]::ReadAllText('app.js_broken', [System.Text.Encoding]::UTF8)
$bytes = [System.Text.Encoding]::GetEncoding(1252).GetBytes($text)
[System.IO.File]::WriteAllBytes('app.js_restored', $bytes)
