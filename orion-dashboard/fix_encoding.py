import os

filepath = 'app.js'
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('â‚¹', '₹')
content = content.replace('âœ…', '✅')
content = content.replace('âŒ', '❌')
content = content.replace('âš\x80ï¸', '⚠️')

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Replacement complete.")
