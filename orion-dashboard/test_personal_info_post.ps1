$url = 'https://fvpxhqxwdywscmuzjrhc.supabase.co/rest/v1/personal_info?on_conflict=user_id'
$headers = @{ 
    'apikey' = 'sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi'; 
    'Authorization' = 'Bearer sb_publishable_EipRwQp6I-peMC7Q9-g8uA_J4MuPwXi';
    'Prefer' = 'return=minimal, resolution=merge-duplicates';
    'Content-Type' = 'application/json'
}
$body = @{ 
    user_id = '00000000-0000-0000-0000-000000000000';
    full_name = 'Test Name'
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri $url -Headers $headers -Method Post -Body $body
    Write-Host "Success: POST request went through!"
    $response | ConvertTo-Json -Depth 5
} catch {
    Write-Host "Error details:"
    Write-Host $_.Exception.Message
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        Write-Host $reader.ReadToEnd()
    }
}
