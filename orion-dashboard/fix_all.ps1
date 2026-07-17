$content = [System.IO.File]::ReadAllText('app.js', [System.Text.Encoding]::UTF8)

$initialLength = $content.Length
$fixes = @()

# ============================
# FIX 1: Remove duplicate const clinicName lines
# ============================
# Each PDF function has TWO identical `const clinicName = ...` lines back to back.
# We need to remove ONE of them from each pair.

$duplicateLine = "    const clinicName = document.getElementById('personalHospitalName') && document.getElementById('personalHospitalName').value ? document.getElementById('personalHospitalName').value : 'My Clinic';"
$doubledLine = $duplicateLine + "`n" + $duplicateLine

$countBefore = ([regex]::Matches($content, [regex]::Escape($duplicateLine))).Count
$content = $content.Replace($doubledLine, $duplicateLine)
$countAfter = ([regex]::Matches($content, [regex]::Escape($duplicateLine))).Count
$fixes += "FIX 1: Removed $($countBefore - $countAfter) duplicate 'const clinicName' lines (had $countBefore, now $countAfter)"

# ============================
# FIX 2: Fix generatePDF corrupted header (around line 1434)
# ============================
# The CSS block `thead th { ... }` is immediately followed by raw HTML (docAvatar div)
# instead of closing the style tag and opening the HTML body properly.
# Pattern: `thead th { ... }\n        <div style="width: 40px...` through `  </div>\n\n  <div class="content">`
# We need to insert: `</style></head><body><div class="pdf-container"><div class="header"><brand>...</brand><center>...</center><header-right>...</header-right></div><div class="content">`

$pattern1Target = 'thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">'

$pattern1Replace = 'thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight: 500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  tbody tr:last-child td { border-bottom:none; }
  tfoot td { padding:14px 16px; background:#f8fafc; font-weight:700; border-top:1px solid #e2e8f0; font-size:13px; color:#0f172a; }
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight: 500; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#3b82f6,#8b5cf6); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(59,130,246,0.35); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); box-shadow:0 6px 28px rgba(59,130,246,0.45); }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display=''none''" />
      <div style="font-family: ''Plus Jakarta Sans'', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: ''Poppins'', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 13px; font-weight: 600; color: #0f172a;">${docName}</span>
          <span style="font-size: 11px; color: #64748b;">Dental Surgeon</span>
          <span style="font-size: 10px; color: #94a3b8; margin-top: 2px;">${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class="content">'

if ($content.Contains($pattern1Target)) {
    $content = $content.Replace($pattern1Target, $pattern1Replace)
    $fixes += "FIX 2: Fixed generatePDF corrupted header (missing </style>, </head>, <body>, etc.)"
} else {
    $fixes += "FIX 2: SKIPPED - generatePDF corrupted header pattern not found"
}

# ============================
# FIX 3: Fix generateAnalyticsPDF corrupted header (around line 3307)
# ============================
$pattern3Target = "  .summary-card .value { font-family:'Poppins',sans-serif; font-size:26px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing:-0.5px; }
          <div style=""font-size:11px;color:#64748b;"">Dental Surgeon</div>
          <div style=""font-size:10px;color:#94a3b8;"">`${today}</div>
        </div>
      </div>
    </div>
  </div>

  <div class=""content"">"

$pattern3Replace = "  .summary-card .value { font-family:'Poppins',sans-serif; font-size:26px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing:-0.5px; }
  .summary-card .sub { font-size:11px; color:#94a3b8; margin-top:4px; }
  .section-title { font-family:'Poppins',sans-serif; font-size:16px; font-weight:700; color:#0f172a; margin-bottom:16px; }
  table { width:100%; border-collapse:separate; border-spacing:0; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom:24px; }
  thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
  tbody td { padding:12px 16px; border-bottom:1px solid #f1f5f9; vertical-align:middle; color:#334155; font-weight:500; }
  tbody tr:nth-child(even) { background:#fbfcfd; }
  .footer { margin-top:32px; padding-top:16px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; font-size:10px; color:#94a3b8; font-weight:500; }
  .footer-text { color:#94a3b8; }
  .print-btn { position:fixed; bottom:24px; right:24px; background:linear-gradient(135deg,#9DD2FA,#1E3A8A); color:#fff; border:none; padding:14px 28px; border-radius:12px; font-family:inherit; font-size:15px; font-weight:600; cursor:pointer; box-shadow:0 4px 20px rgba(30,58,138,0.3); z-index:100; transition:transform 0.15s; }
  .print-btn:hover { transform:translateY(-2px); }
</style>
</head>
<body>
<div class=""pdf-container"">
  <div class=""header"">
    <div class=""brand"" style=""display: flex; align-items: center; gap: 10px;"">
      <img class=""sidebar-logo"" style=""max-height: 40px;"" src=""`${window.location.origin}/logo-light.jpg?v=6"" alt=""`${escapeHtml(clinicName)}"" onerror=""this.style.display='none'"" />
      <div style=""font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;"">
        <span style=""font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;"">Powered by</span>
        <span style=""font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;"">Orion Dentals</span>
      </div>
    </div>

    <div style=""position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;"">
      <div style=""font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;"">`${escapeHtml(clinicName)}</div>
    </div>

    <div class=""header-right"">
      <div style=""display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;"">
        <div style=""width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;"">`${docAvatar}</div>
        <div style=""display: flex; flex-direction: column;"">
          <span style=""font-size: 13px; font-weight: 600; color: #0f172a;"">`${docName}</span>
          <span style=""font-size: 11px; color: #64748b;"">Dental Surgeon</span>
          <span style=""font-size: 10px; color: #94a3b8; margin-top: 2px;"">`${today}</span>
        </div>
      </div>
    </div>
  </div>

  <div class=""content"">"

if ($content.Contains($pattern3Target)) {
    $content = $content.Replace($pattern3Target, $pattern3Replace)
    $fixes += "FIX 3: Fixed generateAnalyticsPDF corrupted header"
} else {
    $fixes += "FIX 3: SKIPPED - analytics header pattern not found"
}

# ============================
# FIX 4: Fix Wishlist PDF header - replace ORION with clinicName and add Powered by
# ============================
$wishlistTarget = '    <div class="brand">
      <img class="sidebar-logo" src="${window.location.origin}/logo-light.jpg?v=6" alt="Orion Dentals" onerror="this.style.display=''none''" />
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: ''Poppins'', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">ORION</div>
      
      
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white; display: none;">${docAvatar}</div>'

$wishlistReplace = '    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display=''none''" />
      <div style="font-family: ''Plus Jakarta Sans'', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: ''Poppins'', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left; justify-content: flex-end;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #9DD2FA, #1E3A8A); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>'

if ($content.Contains($wishlistTarget)) {
    $content = $content.Replace($wishlistTarget, $wishlistReplace)
    $fixes += "FIX 4: Fixed Wishlist PDF header (added Powered by, replaced ORION with clinicName)"
} else {
    $fixes += "FIX 4: SKIPPED - Wishlist header pattern not found"
}

# ============================
# FIX 5: Fix Inventory PDF header - replace ORION with clinicName and add Powered by
# ============================
$inventoryTarget = '    <div class="brand">
      <img class="sidebar-logo" src="${window.location.origin}/logo-light.jpg?v=6" alt="Orion Dentals" />
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: ''Poppins'', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">ORION</div>
      
      
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>'

$inventoryReplace = '    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" style="max-height: 40px;" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display=''none''" />
      <div style="font-family: ''Plus Jakarta Sans'', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 11px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: ''Poppins'', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

    <div class="header-right">
      <div style="display: flex; align-items: center; gap: 12px; text-align: left;">
        <div style="width: 40px; height: 40px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; color: white;">${docAvatar}</div>'

if ($content.Contains($inventoryTarget)) {
    $content = $content.Replace($inventoryTarget, $inventoryReplace)
    $fixes += "FIX 5: Fixed Inventory PDF header (added Powered by, replaced ORION with clinicName)"
} else {
    $fixes += "FIX 5: SKIPPED - Inventory header pattern not found"
}

# Write back
[System.IO.File]::WriteAllText('app.js', $content, [System.Text.Encoding]::UTF8)

Write-Output "=== FIX RESULTS ==="
$fixes | ForEach-Object { Write-Output $_ }
Write-Output ""
Write-Output "File size: $initialLength -> $($content.Length) bytes"
