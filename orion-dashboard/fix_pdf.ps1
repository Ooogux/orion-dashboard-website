$content = [System.IO.File]::ReadAllText('app.js', [System.Text.Encoding]::UTF8)

# Replace ORION with ${escapeHtml(clinicName)} in headers
$content = $content.Replace(
    '<div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">ORION</div>',
    '<div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>'
)

# Replace DENTALS with DENTAL CLINIC
$content = $content.Replace(
    '<div style="font-size: 14px; font-weight: 500; letter-spacing: 7px; color: #1E3A8A;">DENTALS</div>',
    '<div style="font-size: 14px; font-weight: 500; letter-spacing: 7px; color: #1E3A8A;">DENTAL CLINIC</div>'
)

# The footers use em-dash (—) now, so use that in the replace string
$content = $content.Replace(
    '<span>${escapeHtml(clinicName)} — Confidential Patient Records</span>',
    '<span>Powered by Orion Dentals • ${escapeHtml(clinicName)} — Confidential</span>'
)

$content = $content.Replace(
    '<span>${escapeHtml(clinicName)} — Thank you for your business!</span>',
    '<span>Powered by Orion Dentals • ${escapeHtml(clinicName)} — Thank you!</span>'
)

# There might be some other places using Confidential:
$content = $content.Replace(
    '<span>${escapeHtml(clinicName)} — Confidential</span>',
    '<span>Powered by Orion Dentals • ${escapeHtml(clinicName)} — Confidential</span>'
)

# Fix the alt="Orion Dentals" inside images to be dynamic too
$content = $content.Replace('alt="Orion Dentals"', 'alt="${escapeHtml(clinicName)}"')

[System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)
