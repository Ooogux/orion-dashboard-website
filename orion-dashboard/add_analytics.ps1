$appFile = 'app.js'
$appContent = [System.IO.File]::ReadAllText($appFile, [System.Text.Encoding]::UTF8)

# Add the parseProcedureCount function at the top if it doesn't exist
$parseFunc = @"
window.parseProcedureCount = function(text, keywords) {
  let count = 0;
  let workText = ' ' + (text || '').toLowerCase() + ' ';
  keywords.forEach(kw => {
    const numRegex = new RegExp(`(\\d+)\\s*(?:x\\s*)?\${kw}`, 'g');
    workText = workText.replace(numRegex, (match, p1) => { count += parseInt(p1, 10); return ' '; });
    const wordRegex = new RegExp(`\${kw}`, 'g');
    const matches = workText.match(wordRegex);
    if (matches) { count += matches.length; workText = workText.replace(wordRegex, ' '); }
  });
  return count;
};
"@

if (-not $appContent.Contains("window.parseProcedureCount")) {
    $appContent += "`n" + $parseFunc
}

# --- Block 1: UI stats object ---
$targetUIStats = "    let stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' }
    };"

$replaceUIStats = "    let stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' },
      scaling: { count: 0, money: 0, label: 'Scaling' },
      filling: { count: 0, money: 0, label: 'Filling' }
    };"

$appContent = $appContent.Replace($targetUIStats.Replace("`r`n", "`n"), $replaceUIStats.Replace("`r`n", "`n"))


# --- Block 2: UI procedures logic ---
$targetUILogic = "        // Procedures Logic
        const condition = (p.presentTreatment || '').toLowerCase();
        const money = parseFloat(p.totalBill) || 0; 
        
        let matchedCategories = [];
        if (condition.includes('rc') || condition.includes('cap')) matchedCategories.push(stats.rc);
        if (condition.includes('extract')) matchedCategories.push(stats.extraction);
        if (condition.includes('denture')) matchedCategories.push(stats.denture);
        if (condition.includes('bridge')) matchedCategories.push(stats.bridge);
        
        if (matchedCategories.length > 0) {
          const splitMoney = money / matchedCategories.length;
          matchedCategories.forEach(cat => {
            cat.count++;
            cat.money += splitMoney;
          });
        }"

$replaceUILogic = "        // Procedures Logic
        const condition = (p.presentTreatment || '').toLowerCase();
        const money = parseFloat(p.totalBill) || 0; 
        
        const rcCount = window.parseProcedureCount(condition, ['rct', 'rc', 'cap']);
        const extCount = window.parseProcedureCount(condition, ['extract']);
        const dentureCount = window.parseProcedureCount(condition, ['denture']);
        const bridgeCount = window.parseProcedureCount(condition, ['bridge']);
        const scalingCount = window.parseProcedureCount(condition, ['scaling', 'cleaning']);
        const fillingCount = window.parseProcedureCount(condition, ['filling', 'fill', 'gic', 'composite']);

        const totalProcedures = rcCount + extCount + dentureCount + bridgeCount + scalingCount + fillingCount;

        if (totalProcedures > 0) {
          const moneyPerProcedure = money / totalProcedures;
          if (rcCount > 0) { stats.rc.count += rcCount; stats.rc.money += moneyPerProcedure * rcCount; }
          if (extCount > 0) { stats.extraction.count += extCount; stats.extraction.money += moneyPerProcedure * extCount; }
          if (dentureCount > 0) { stats.denture.count += dentureCount; stats.denture.money += moneyPerProcedure * dentureCount; }
          if (bridgeCount > 0) { stats.bridge.count += bridgeCount; stats.bridge.money += moneyPerProcedure * bridgeCount; }
          if (scalingCount > 0) { stats.scaling.count += scalingCount; stats.scaling.money += moneyPerProcedure * scalingCount; }
          if (fillingCount > 0) { stats.filling.count += fillingCount; stats.filling.money += moneyPerProcedure * fillingCount; }
        }"

$appContent = $appContent.Replace($targetUILogic.Replace("`r`n", "`n"), $replaceUILogic.Replace("`r`n", "`n"))


# --- Block 3: UI maxMoney logic ---
$targetUIMax = "const maxMoney = Math.max(stats.rc.money, stats.extraction.money, stats.denture.money, stats.bridge.money, 100);"
$replaceUIMax = "const maxMoney = Math.max(stats.rc.money, stats.extraction.money, stats.denture.money, stats.bridge.money, stats.scaling.money, stats.filling.money, 100);"
$appContent = $appContent.Replace($targetUIMax, $replaceUIMax)


# --- Block 4: PDF stats object ---
$targetPDFStats = "    const stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' }
    };"

$replacePDFStats = "    const stats = {
      rc: { count: 0, money: 0, label: 'RC / Cap' },
      extraction: { count: 0, money: 0, label: 'Extraction' },
      denture: { count: 0, money: 0, label: 'Denture' },
      bridge: { count: 0, money: 0, label: 'Bridge' },
      scaling: { count: 0, money: 0, label: 'Scaling' },
      filling: { count: 0, money: 0, label: 'Filling' }
    };"

$appContent = $appContent.Replace($targetPDFStats.Replace("`r`n", "`n"), $replacePDFStats.Replace("`r`n", "`n"))


# --- Block 5: PDF procedures logic ---
$targetPDFLogic = "      let matchedCategories = [];
      if (condition.includes('rc') || condition.includes('cap')) matchedCategories.push(stats.rc);
      if (condition.includes('extract')) matchedCategories.push(stats.extraction);
      if (condition.includes('denture')) matchedCategories.push(stats.denture);
      if (condition.includes('bridge')) matchedCategories.push(stats.bridge);
      
      if (matchedCategories.length > 0) {
        const splitMoney = money / matchedCategories.length;
        matchedCategories.forEach(cat => {
          cat.count++;
          cat.money += splitMoney;
        });
      } else {
        other++;
      }"

$replacePDFLogic = "      const rcCount = window.parseProcedureCount(condition, ['rct', 'rc', 'cap']);
      const extCount = window.parseProcedureCount(condition, ['extract']);
      const dentureCount = window.parseProcedureCount(condition, ['denture']);
      const bridgeCount = window.parseProcedureCount(condition, ['bridge']);
      const scalingCount = window.parseProcedureCount(condition, ['scaling', 'cleaning']);
      const fillingCount = window.parseProcedureCount(condition, ['filling', 'fill', 'gic', 'composite']);

      const totalProcedures = rcCount + extCount + dentureCount + bridgeCount + scalingCount + fillingCount;

      if (totalProcedures > 0) {
        const moneyPerProcedure = money / totalProcedures;
        if (rcCount > 0) { stats.rc.count += rcCount; stats.rc.money += moneyPerProcedure * rcCount; }
        if (extCount > 0) { stats.extraction.count += extCount; stats.extraction.money += moneyPerProcedure * extCount; }
        if (dentureCount > 0) { stats.denture.count += dentureCount; stats.denture.money += moneyPerProcedure * dentureCount; }
        if (bridgeCount > 0) { stats.bridge.count += bridgeCount; stats.bridge.money += moneyPerProcedure * bridgeCount; }
        if (scalingCount > 0) { stats.scaling.count += scalingCount; stats.scaling.money += moneyPerProcedure * scalingCount; }
        if (fillingCount > 0) { stats.filling.count += fillingCount; stats.filling.money += moneyPerProcedure * fillingCount; }
      } else {
        other++;
      }"

$appContent = $appContent.Replace($targetPDFLogic.Replace("`r`n", "`n"), $replacePDFLogic.Replace("`r`n", "`n"))


[System.IO.File]::WriteAllText($appFile, $appContent, [System.Text.Encoding]::UTF8)
Write-Output "Successfully updated app.js with quantity parsing and new categories."
