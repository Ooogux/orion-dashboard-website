$content = [System.IO.File]::ReadAllText('app.js_restored', [System.Text.Encoding]::UTF8)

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

# 4. In generateBillPDF, remove avatar circle, date under doctor, and patient ID.
# Also swap Invoice Date and Paid badge exactly as requested.

# The generateBillPDF target string replacement
$targetBlock = @'
    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <div>
        <h1>Invoice / Receipt</h1>
        <div class="subtitle">Invoice Date: <strong>${today}</strong></div>
        <div class="accent-line"></div>
      </div>
      <div>
        <span class="status-badge">${status}</span>
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-group">
        <span class="detail-label">Billed To</span>
        <span class="detail-value" style="font-size: 16px;">${escapeHtml(p.name)}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Phone: ${escapeHtml(p.phone || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Age/Gender: ${p.age || '—'} / ${escapeHtml(p.gender || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Address: ${escapeHtml(p.address || '—')}</span>
      </div>
      <div class="detail-group" style="text-align: right;">
        <span class="detail-label">Service Information</span>
        <span class="detail-value" style="margin-top: 2px;">Visit Date: ${visitDateStr}</span>
        <span class="detail-value" style="margin-top: 2px;">Patient ID: #${(p.id || 'N/A').toString().padStart(4, '0')}</span>
      </div>
    </div>
'@

$replaceBlock = @'
    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; display: none;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px; display: none;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">
    <div class="title-section">
      <div>
        <h1>Invoice / Receipt</h1>
        
        <div class="accent-line"></div>
      </div>
      <div style="text-align: right;">
        <div class="subtitle" style="margin-top: 8px;">Invoice Date: <strong>${today}</strong></div>
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-group">
        <span class="detail-label">Billed To</span>
        <span class="detail-value" style="font-size: 16px;">${escapeHtml(p.name)}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Phone: ${escapeHtml(p.phone || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Age/Gender: ${p.age || '—'} / ${escapeHtml(p.gender || '—')}</span>
        <span class="detail-value" style="font-weight: 500; color: #475569; margin-top: 2px;">Address: ${escapeHtml(p.address || '—')}</span>
      </div>
      <div class="detail-group" style="text-align: right;">
        <span class="detail-label">Service Information</span>
        <span class="detail-value" style="margin-top: 2px;">Visit Date: ${visitDateStr}</span>
        <div style="margin-top: 10px;"><span class="status-badge">${status}</span></div>
        <span class="detail-value" style="margin-top: 2px; display: none;">Patient ID: #${(p.id || 'N/A').toString().padStart(4, '0')}</span>
      </div>
    </div>
'@

# Replace CRLF with LF to handle any mixed line endings, then replace
$targetBlockStr = $targetBlock.Replace("`r`n", "`n")
$replaceBlockStr = $replaceBlock.Replace("`r`n", "`n")
$content = $content.Replace("`r`n", "`n")

$content = $content.Replace($targetBlockStr, $replaceBlockStr)

[System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)
Write-Output "Recovery and modifications successful!"
