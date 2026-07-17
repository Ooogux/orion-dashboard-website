$file1 = Get-Content "app.js_fixed"
$file2 = Get-Content "app.js"
for ($i=0; $i -lt $file1.Length; $i++) {
    if ($file1[$i] -ne $file2[$i]) {
        Write-Host "Line $($i+1):"
        Write-Host "Old: $($file1[$i])"
        Write-Host "New: $($file2[$i])"
        Write-Host "---"
    }
}
