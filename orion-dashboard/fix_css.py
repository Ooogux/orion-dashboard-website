import os

filepath = r"C:\Users\garje\.gemini\antigravity-ide\scratch\dentist-portal\index.css"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Lines 365 to 559 are duplicates starting from 365
# Line 364 is "  background: rgba(0, 0, 0, 0.6);\n"
# Line 560 is "  z-index: 99;\n"

# In python, 0-indexed:
# Line 364 is lines[363]
# Line 365 is lines[364]
# Line 559 is lines[558]
# Line 560 is lines[559]

new_lines = lines[:364] + lines[559:]

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Fixed CSS file.")
