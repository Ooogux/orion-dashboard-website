
$url = 'https://fvpxhqxwdywscmuzjrhc.supabase.co/rest/v1/user_data?select=*'
$headers = @{ 'apikey' = 'sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi'; 'Authorization' = 'Bearer sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi' }
try {
    $response = Invoke-RestMethod -Uri $url -Headers $headers -Method Get
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Host $_.Exception.Message
}

