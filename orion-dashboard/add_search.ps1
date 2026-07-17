$indexFile = 'index.html'
$appFile = 'app.js'

# Update index.html
$indexContent = [System.IO.File]::ReadAllText($indexFile, [System.Text.Encoding]::UTF8)
$indexTarget = '          <div class="custom-select" id="apptPatientSelector">
            <div class="custom-select-trigger" id="apptPatientTrigger">
              <span id="apptPatientDisplay">Select a patient...</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"></path></svg>
            </div>
            <div class="custom-select-options" id="apptPatientOptions">
              <!-- Dynamically populated -->
            </div>
          </div>'

$indexReplace = '          <div class="custom-select" id="apptPatientSelector">
            <div class="custom-select-trigger" id="apptPatientTrigger">
              <span id="apptPatientDisplay">Select a patient...</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"></path></svg>
            </div>
            <div class="custom-select-options" id="apptPatientOptions" style="padding: 0;">
              <div style="padding: 8px; position: sticky; top: 0; background: var(--bg-card); z-index: 2; border-bottom: 1px solid var(--border);">
                <input type="text" id="apptPatientSearchInput" placeholder="Search name or phone..." style="width: 100%; padding: 6px 10px; border: 1px solid var(--border); border-radius: 6px; outline: none; font-size: 13px; font-family: inherit; background: var(--bg-body); color: var(--text-primary);" autocomplete="off" onclick="event.stopPropagation()" oninput="filterApptPatients(this.value)" />
              </div>
              <div id="apptPatientOptionsList" style="max-height: 200px; overflow-y: auto;">
                <!-- Dynamically populated -->
              </div>
            </div>
          </div>'

$indexTargetStr = $indexTarget.Replace("`r`n", "`n")
$indexReplaceStr = $indexReplace.Replace("`r`n", "`n")
$indexContent = $indexContent.Replace("`r`n", "`n")
$indexContent = $indexContent.Replace($indexTargetStr, $indexReplaceStr)
[System.IO.File]::WriteAllText($indexFile, $indexContent, [System.Text.Encoding]::UTF8)
Write-Output "Updated index.html"

# Update app.js
$appContent = [System.IO.File]::ReadAllText($appFile, [System.Text.Encoding]::UTF8)

$appTarget = '    // Populate patient custom dropdown
    const patientOptions = $(''#apptPatientOptions'');
    if (patientOptions) {
      patientOptions.innerHTML = patients.map(p => 
        `<div class="custom-option" data-value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.phone || ''No phone'')})</div>`
      ).join('''');
    }'

$appReplace = '    // Populate patient custom dropdown
    const patientOptionsList = $(''#apptPatientOptionsList'');
    if (patientOptionsList) {
      patientOptionsList.innerHTML = patients.map(p => 
        `<div class="custom-option appt-patient-option" data-value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.phone || ''No phone'')})</div>`
      ).join('''');
    }
    const searchInput = $(''#apptPatientSearchInput'');
    if (searchInput) searchInput.value = '''';'

$appTargetStr = $appTarget.Replace("`r`n", "`n")
$appReplaceStr = $appReplace.Replace("`r`n", "`n")
$appContent = $appContent.Replace("`r`n", "`n")
$appContent = $appContent.Replace($appTargetStr, $appReplaceStr)

# Add the filter function to global scope at the end of the file
$filterFunction = @"

// Global function for filtering appointment patients
window.filterApptPatients = function(query) {
  query = query.toLowerCase();
  const options = document.querySelectorAll('#apptPatientOptionsList .appt-patient-option');
  options.forEach(opt => {
    if (opt.textContent.toLowerCase().includes(query)) {
      opt.style.display = 'block';
    } else {
      opt.style.display = 'none';
    }
  });
};
"@

if (-not $appContent.Contains("window.filterApptPatients")) {
    $appContent += $filterFunction
}

[System.IO.File]::WriteAllText($appFile, $appContent, [System.Text.Encoding]::UTF8)
Write-Output "Updated app.js"
