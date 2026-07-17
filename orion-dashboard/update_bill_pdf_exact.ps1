$content = [System.IO.File]::ReadAllText('app.js', [System.Text.Encoding]::UTF8)

# The block we want to replace
$targetBlock = @'
    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; display: none;">${docAvatar}</div>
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

# The new block with the layout swapped and elements hidden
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

# Replace CRLF with LF to handle any mixed line endings
$targetBlockStr = $targetBlock.Replace("`r`n", "`n")
$replaceBlockStr = $replaceBlock.Replace("`r`n", "`n")
$content = $content.Replace("`r`n", "`n")

if ($content.Contains($targetBlockStr)) {
    $content = $content.Replace($targetBlockStr, $replaceBlockStr)
    [System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)
    Write-Output "Bill PDF updated successfully!"
} else {
    Write-Output "Target block not found in app.js!"
}
