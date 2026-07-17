const fs = require('fs');
let content = fs.readFileSync('app.js', 'utf8');

content = content.replace(/â‚¹/g, '₹');
content = content.replace(/âœ…/g, '✅');
content = content.replace(/â Œ/g, '❌');
content = content.replace(/âš ï¸/g, '⚠️');
content = content.replace(/â ³/g, '⏳');
content = content.replace(/â€”/g, '—');

fs.writeFileSync('app.js', content, 'utf8');
console.log('Replacement complete.');
