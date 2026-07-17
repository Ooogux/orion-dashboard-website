$url = 'https://fvpxhqxwdywscmuzjrhc.supabase.co/rest/v1/user_data?select=*'
$headers = @{ 
    'apikey' = 'sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi'; 
    'Authorization' = 'Bearer sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi' 
}
try {
    $response = Invoke-RestMethod -Uri $url -Headers $headers -Method Get
    Write-Host "Success: Table exists!"
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Host "Error details:"
    Write-Host $_.Exception.Message
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        Write-Host $reader.ReadToEnd()
    }
}
