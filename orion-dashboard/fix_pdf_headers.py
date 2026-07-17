import re

with open('app.js', 'r', encoding='utf-8') as f:
    content = f.read()

# We have 5 PDF generation functions:
# generatePDF, generateBillPDF, generateWishlistPDF, generateAnalyticsPDF, generateInventoryPDF

# We will replace everything from `</style>` (or whatever precedes it in corrupted ones)
# up to the end of `<div class="header">` (i.e. `  </div>\n\n  <div class="content">`)
# with a standardized, unified header that has the logo ad and removes the sub-text.

# Wait, the `docAvatar` background gradient is different in each PDF. I can just use a unified one: `#9DD2FA, #1E3A8A`.
# Also the corrupted PDFs are missing </style></head><body><div class="pdf-container"><div class="header">

# For `generatePDF`:
pattern1 = re.compile(r'thead th \{[^}]+\}\n\s*<div style="width: 40px; height: 40px[^>]+>\$\{docAvatar\}</div>\n.*?\s+</div>\n\s+</div>\n\s+</div>', re.DOTALL)

replacement1 = r'''thead th { background:#f8fafc; color:#475569; padding:12px 16px; text-align:left; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid #e2e8f0; }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 12px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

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
  </div>'''

content = pattern1.sub(replacement1, content)


# For `generateAnalyticsPDF`:
pattern2 = re.compile(r'\.summary-card \.value \{[^}]+\}\n\s*<div style="font-size:11px;color:#64748b;">Dental Surgeon</div>\n.*?\s+</div>\n\s+</div>\n\s+</div>', re.DOTALL)

replacement2 = r'''.summary-card .value { font-family:'Poppins',sans-serif; font-size:26px; font-weight:700; margin-top:6px; color:#0f172a; letter-spacing:-0.5px; }
</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 12px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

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
  </div>'''

content = pattern2.sub(replacement2, content)


# For the other 3 PDFs (generateBillPDF, generateWishlistPDF, generateInventoryPDF), they HAVE </style> and <div class="header">!
# So we can just replace everything from `</style>\n</head>\n<body>\n<div class="pdf-container">\n  <div class="header">` 
# up to `  <div class="content">` with the new header.
# Actually, it's safer to use regex that matches `</style>.*?<div class="content">`
pattern3 = re.compile(r'</style>\n</head>\n<body>\n<div class="pdf-container">\n  <div class="header">.*?\n  <div class="content">', re.DOTALL)

replacement3 = r'''</style>
</head>
<body>
<div class="pdf-container">
  <div class="header">
    <div class="brand" style="display: flex; align-items: center; gap: 10px;">
      <img class="sidebar-logo" src="${window.location.origin}/logo-light.jpg?v=6" alt="${escapeHtml(clinicName)}" onerror="this.style.display='none'" />
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column; justify-content: center;">
        <span style="font-size: 8px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Powered by</span>
        <span style="font-size: 12px; font-weight: 700; color: #0f172a; letter-spacing: 0.5px;">Orion Dentals</span>
      </div>
    </div>

    <div style="position: absolute; left: 50%; transform: translateX(-50%); text-align: center; font-family: 'Poppins', sans-serif;">
      <div style="font-size: 26px; font-weight: 700; letter-spacing: 5px; color: #0f172a; margin-bottom: 2px;">${escapeHtml(clinicName)}</div>
    </div>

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

  <div class="content">'''

content = pattern3.sub(replacement3, content)

with open('app.js', 'w', encoding='utf-8') as f:
    f.write(content)

print("PDF Headers updated!")
