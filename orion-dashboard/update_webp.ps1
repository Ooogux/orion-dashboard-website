$files = @("index.html", "app.js")

foreach ($file in $files) {
    if (Test-Path $file) {
        $content = [System.IO.File]::ReadAllText($file)
        $newContent = $content -replace 'logo-light\.jpg', 'logo-light.webp'
        $newContent = $newContent -replace 'logo-dark\.jpg', 'logo-dark.webp'
        
        if ($content -ne $newContent) {
            [System.IO.File]::WriteAllText($file, $newContent)
            Write-Host "Updated references in $file"
        } else {
            Write-Host "No changes needed in $file"
        }
    }
}
Write-Host "All image references updated to .webp successfully!"
