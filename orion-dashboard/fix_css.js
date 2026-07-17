const fs = require('fs');
const filepath = "C:\\Users\\garje\\.gemini\\antigravity-ide\\scratch\\dentist-portal\\index.css";
const lines = fs.readFileSync(filepath, 'utf8').split('\n');

// The file has newlines preserved from split except the \n itself.
// 0-indexed:
// lines[363] is background: rgba(...)
// lines[364] is .brand-icon {
// lines[558] is background: rgba(...)
// lines[559] is z-index: 99;

const new_lines = [...lines.slice(0, 364), ...lines.slice(559)];
fs.writeFileSync(filepath, new_lines.join('\n'));
console.log("Fixed CSS file.");
