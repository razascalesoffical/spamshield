import html
import json
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, precision_score, recall_score
from preprocess import build_features

# English data hamesha train mein
en = pd.read_csv("data/SMSSpamCollection", sep="\t", names=["label", "text"], quoting=3)
en["text"] = en["text"].apply(html.unescape)
en = en.drop_duplicates("text")
en_X, en_y = list(en["text"]), list((en["label"] == "spam").astype(int))

ru = pd.read_csv("data/roman_urdu.tsv", sep="\t", names=["label", "text", "group"], quoting=3)
ru = ru[ru["label"].isin(["spam", "ham"])].drop_duplicates("text").reset_index(drop=True)
ru["y"] = (ru["label"] == "spam").astype(int)

own = ru[ru["group"].str.startswith("own|")]   # tumhari lines hamesha train mein
zen = ru[~ru["group"].str.startswith("own|")]  # Zenodo ki har category ek baar test mein

all_true, all_pred, rows = [], [], []
for g in sorted(zen["group"].unique()):
    te = zen[zen["group"] == g]
    tr = zen[zen["group"] != g]
    X = en_X + list(tr["text"]) + list(own["text"])
    y = en_y + list(tr["y"]) + list(own["y"])
    vec = build_features()
    m = LogisticRegression(max_iter=1000, class_weight="balanced")
    m.fit(vec.fit_transform(X), y)
    pred = m.predict(vec.transform(te["text"]))
    all_true += list(te["y"]); all_pred += list(pred)
    rows.append((g.split("|", 1)[1], te["label"].iloc[0], len(te), float((pred == te["y"].values).mean())))

print(f"{'Category':45} {'true':5} {'n':>4} {'acc':>6}")
for name, lab, n, acc in sorted(rows, key=lambda r: r[3]):
    print(f"{name[:45]:45} {lab:5} {n:4d} {acc*100:5.1f}%")
print("\nPooled (har category ek baar unseen):")
print("F1 %.4f | precision %.4f | recall %.4f" % (
    f1_score(all_true, all_pred), precision_score(all_true, all_pred), recall_score(all_true, all_pred)))

# Website ke Evaluation page ke liye
with open("model/logo.json", "w", encoding="utf-8") as f:
    json.dump({"f1": round(float(f1_score(all_true, all_pred)), 4),
               "precision": round(float(precision_score(all_true, all_pred)), 4),
               "recall": round(float(recall_score(all_true, all_pred)), 4),
               "categories": [{"name": n, "label": lab, "n": c, "accuracy": round(a, 4)}
                              for n, lab, c, a in sorted(rows, key=lambda r: r[3])]}, f, indent=2)
print("Saved model/logo.json")