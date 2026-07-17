Add-Type -AssemblyName System.Drawing
$imagePath = 'C:\Users\garje\.gemini\antigravity-ide\brain\22084ed3-909f-431b-afc9-6eba305aecf2\media__1783086178768.png'
$img = [System.Drawing.Bitmap]::new($imagePath)
$pixel = $img.GetPixel(50, 50)
Write-Host "Hex: #$($pixel.R.ToString('X2'))$($pixel.G.ToString('X2'))$($pixel.B.ToString('X2'))"
