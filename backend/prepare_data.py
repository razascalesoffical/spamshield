"""Roman Urdu data tayyar karta hai  ->  data/roman_urdu.tsv  (train.py isi ko parhta hai)

Do sources (dono optional):
  1) data/phishing_dataset_1000.xlsx   (Siddiq 2026, Zenodo, CC BY 4.0)
  2) data/roman_urdu_raw.txt           (tumhare apne messages, har line:  s: ...  ya  h: ...)

Output ki har line:  label <TAB> text <TAB> group
"group" train.py ko batata hai ke kaunse messages ek hi template/category ke hain,
taake poori category test mein jaye (warna test score jhoota behtar aata hai).
"""
import os
import re

import pandas as pd

XLSX = "data/phishing_dataset_1000.xlsx"
RAW = "data/roman_urdu_raw.txt"
OUT = "data/roman_urdu.tsv"


def mask(t):
    # Sirf apne raw messages par: public repo mein asli personal data nahi jana chahiye
    t = re.sub(r"[\w.+-]+@[\w-]+\.[\w.]+", "email@example.com", t)
    t = re.sub(r"\b\d{5}-\d{7}-\d\b|\b\d{13}\b", "XXXXXXXXXXXXX", t)
    t = re.sub(r"(?<!\d)(?:\+?92|0)3\d{2}[- ]?\d{7}(?!\d)", "03XXXXXXXXX", t)
    t = re.sub(r"\b\d{12,}\b", "XXXXXXXXXXXX", t)
    return t


def clean(t):
    return re.sub(r"\s+", " ", str(t)).strip()


rows = []  # (label, text, group, source)

# 1) Zenodo dataset (Labels: 1 = phishing -> spam, 0 = legitimate -> ham)
if os.path.exists(XLSX):
    d = pd.read_excel(XLSX)
    for text, lab, cat in zip(d["Raw_text"], d["Labels"], d["Source_Type"]):
        text = clean(text)
        if text and text.lower() != "nan":
            rows.append(("spam" if int(lab) == 1 else "ham", text, "zenodo|" + clean(cat), "zenodo"))
else:
    print("Zenodo xlsx nahi mili, sirf apne messages use honge.")

# 2) Apne raw messages
skipped = []
if os.path.exists(RAW):
    with open(RAW, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            m = re.match(r"^(s|spam|h|ham)\s*:\s*(.+)$", line, re.I)
            if not m:
                skipped.append(n)
                continue
            label = "spam" if m.group(1).lower().startswith("s") else "ham"
            rows.append((label, mask(clean(m.group(2))), f"own|{n}", "own"))

# Duplicate hatao (pehla rakho)
seen, final = set(), []
for r in rows:
    k = r[1].lower()
    if k not in seen:
        seen.add(k)
        final.append(r)

with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    for label, text, group, _ in final:
        f.write(f"{label}\t{text}\t{group}\n")

df = pd.DataFrame(final, columns=["label", "text", "group", "source"])
print(f"Saved {len(df)} rows -> {OUT}")
print(df.groupby(["source", "label"]).size().to_string())
print("Groups (categories):", df.groupby("label")["group"].nunique().to_dict())
if skipped:
    print("Prefix (s: ya h:) nahi mila, in lines ko chhoda:", skipped[:20])
if len(df) < 40 or df["label"].value_counts().min() < 10:
    print("Kam hai: train.py ko kam az kam 40 rows aur har class ki 10 rows chahiye.")