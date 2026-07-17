$content = [System.IO.File]::ReadAllText('app.js', [System.Text.Encoding]::UTF8)

# 1. Hide docAvatar in generateBillPDF
$pattern1 = '(?s)(<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient\(135deg, #[0-9a-fA-F]+, #[0-9a-fA-F]+\); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;)"'
$replacement1 = '$1 display: none;"'
# Apply only to generateBillPDF by finding the second occurrence? No, generateBillPDF has #9DD2FA, #1E3A8A.
$pattern1 = '(?s)(<div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient\(135deg, #9DD2FA, #1E3A8A\); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;)"'
$content = [System.Text.RegularExpressions.Regex]::Replace($content, $pattern1, $replacement1)

# 2. Hide date under doctor in generateBillPDF
# The date is `<span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>` right after Dental Surgeon.
$pattern2 = '(?s)(<span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>\s*)<span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">\$\{today\}</span>'
$replacement2 = '$1<span style="font-size: 10px; color: #94a3b8; margin-top: 2px; display: none;">${today}</span>'
# We have multiple of these. We can just hide all of them, or only the one in generateBillPDF. Let's hide all of them for now? No, user said "remove these all from the bill only".
# Let's target the exact block in generateBillPDF. We know generateBillPDF has `<div class="title-section">\s*<div>\s*<h1>Invoice / Receipt</h1>`.

# Let's use a more robust approach. We will slice the string, modify the generateBillPDF portion, and put it back.
$startIndex = $content.IndexOf("function generateBillPDF(p)")
$endIndex = $content.IndexOf("function closePatientFormModal()", $startIndex)

if ($startIndex -ge 0 -and $endIndex -gt $startIndex) {
    $billContent = $content.Substring($startIndex, $endIndex - $startIndex)

    # Apply 1: docAvatar
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '(<div style="width: 40px; height: 40px; border-radius: 50%;[^"]+;)"', '$1 display: none;"')

    # Apply 2: date under doctor
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '(<span style="font-size: 10px; color: #94a3b8; margin-top: 2px;)">', '$1 display: none;">')

    # Apply 3: patient ID
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '(<span class="detail-value" style="margin-top: 2px;)">Patient ID', '$1 display: none;">Patient ID')

    # Apply 4: Shift Invoice Date to right side
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '<div class="subtitle">Invoice Date: <strong>\$\{today\}</strong></div>', '')
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '<div>\s*<span class="status-badge">\$\{status\}</span>\s*</div>', '<div style="text-align: right;"><div class="subtitle" style="margin-top: 8px;">Invoice Date: <strong>${today}</strong></div></div>')

    # Apply 5: Shift Paid badge under Visit Date
    $billContent = [System.Text.RegularExpressions.Regex]::Replace($billContent, '(<span class="detail-value" style="margin-top: 2px;">Visit Date: \$\{visitDateStr\}</span>)', '$1`n        <div style="margin-top: 10px;"><span class="status-badge">${status}</span></div>')

    $content = $content.Substring(0, $startIndex) + $billContent + $content.Substring($endIndex)
}

[System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)
Write-Output "Bill PDF updated!"
