$content = [System.IO.File]::ReadAllText('app.js', [System.Text.Encoding]::UTF8)

# 1. Remove the DENTAL CLINIC / DENTALS block
$pattern1 = '(?s)<div style="display: flex; align-items: center; justify-content: center; gap: 8px;">\s*<div style="height: 1px; width: 24px; background: #[0-9a-fA-F]+;"></div>\s*<div style="font-size: 14px; font-weight: 500; letter-spacing: 7px; color: #[0-9a-fA-F]+;">(?:DENTAL CLINIC|DENTALS)</div>\s*<div style="height: 1px; width: 24px; background: #[0-9a-fA-F]+;"></div>\s*</div>'
$content = [System.Text.RegularExpressions.Regex]::Replace($content, $pattern1, '')

# 2. Remove SMARTER PRACTICE. HEALTHIER SMILES.
$pattern2 = '(?s)<div style="font-size: 9px; font-weight: 600; letter-spacing: 1\.5px; color: #64748b; margin-top: 6px; font-family: ''Plus Jakarta Sans'', sans-serif;">SMARTER PRACTICE\. HEALTHIER SMILES\.</div>'
$content = [System.Text.RegularExpressions.Regex]::Replace($content, $pattern2, '')

# 3. Add the "Powered by Orion Dentals" ad next to the logo
$pattern3 = '(?s)<div class="brand">\s*<img class="sidebar-logo" src="\$\{window\.location\.origin\}/logo-light\.jpg\?v=6" alt="\$\{escapeHtml\(clinicName\)\}"(?: onerror="this\.style\.display=''none''")? />\s*</div>'
$replacement3 = @'
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>
'@
$content = [System.Text.RegularExpressions.Regex]::Replace($content, $pattern3, $replacement3)

[System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)
Write-Output "PDF headers updated successfully!"
