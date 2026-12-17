import html, json, os, re, joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                             f1_score, confusion_matrix, roc_curve, roc_auc_score)
from preprocess import build_features

# 1. Data (quoting=3: warna quote wale messages aapas mein jur jate hain)
df = pd.read_csv("data/SMSSpamCollection", sep="\t", names=["label", "text"], quoting=3)
df["text"] = df["text"].apply(html.unescape)
raw_rows = len(df)
df = df.drop_duplicates("text")          # duplicate train aur test dono mein na jayen
df["y"] = (df["label"] == "spam").astype(int)

# 2. Split (stratified, wahi seed)
X_tr, X_te, y_tr, y_te = train_test_split(
    df["text"], df["y"], test_size=0.2, stratify=df["y"], random_state=42)
X_tr, y_tr = list(X_tr), list(y_tr)

# 2b. Roman Urdu / Pakistani data (data/roman_urdu.tsv: label<TAB>text<TAB>group)
# Template wale data mein ek hi template ke messages train aur test dono mein aa jayen to score
# jhoota behtar aata hai. Is liye poori "group" (category) test mein jati hai.
ru = None
ru_held = []
if os.path.exists("data/roman_urdu.tsv"):
    ru = pd.read_csv("data/roman_urdu.tsv", sep="\t", names=["label", "text", "group"], quoting=3)
    ru = ru[ru["label"].isin(["spam", "ham"])].drop_duplicates("text").reset_index(drop=True)
    ru["group"] = ru["group"].fillna(pd.Series(ru.index.astype(str), index=ru.index))  # group nahi to har row apna group
    ru_y = (ru["label"] == "spam").astype(int)
    if len(ru) >= 40 and ru_y.value_counts().min() >= 10:
        gen = np.random.default_rng(42)
        test_groups = set()
        for lab in ("spam", "ham"):
            groups = sorted(ru.loc[ru["label"] == lab, "group"].unique())
            k = max(1, round(len(groups) * 0.25))
            test_groups |= set(gen.choice(groups, size=k, replace=False))
        is_te = ru["group"].isin(test_groups)
        ru_tr, ru_te = ru[~is_te], ru[is_te]
        ru_ytr, ru_yte = ru_y[~is_te], ru_y[is_te]
        if len(ru_te) and ru_yte.nunique() == 2:
            X_tr += list(ru_tr["text"]); y_tr += list(ru_ytr)
            ru_te = ru_te["text"]
            ru_held = sorted(str(g) for g in test_groups if not str(g).startswith("own|"))
            print(f"Roman Urdu: train {len(ru_tr)}, test {len(ru_te)} (poori categories test mein)")
        else:
            print("Roman Urdu test set mein dono class nahi aayi. Skip.")
            ru = None
    else:
        print("Roman Urdu data kam hai (kam az kam 40 rows, har class 10). Skip.")
        ru = None

# 3. Features (fit sirf train pe)
vec = build_features()
Xtr = vec.fit_transform(X_tr)
Xte = vec.transform(X_te)

# 4. Chaar models (pehle jaise)
models = {
    "Naive Bayes": MultinomialNB(),
    "Logistic Regression": LogisticRegression(max_iter=1000, class_weight="balanced"),
    "Linear SVM": CalibratedClassifierCV(LinearSVC(class_weight="balanced"), cv=3),
    "Random Forest": RandomForestClassifier(n_estimators=200, class_weight="balanced",
                                            random_state=42, n_jobs=-1),
}

skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

results, rocs = {}, {}
best_name, best_f1, best_model = None, -1, None
trained = {}

for name, m in models.items():
    # Features har fold ke andar fit hote hain (leak nahi)
    cv = cross_val_score(make_pipeline(build_features(), m), X_tr, y_tr,
                         cv=skf, scoring="f1", n_jobs=1)

    m.fit(Xtr, y_tr)
    trained[name] = m
    pred = m.predict(Xte)
    proba = m.predict_proba(Xte)[:, 1]
    f1 = f1_score(y_te, pred)
    fpr, tpr, _ = roc_curve(y_te, proba)

    results[name] = {
        "accuracy": round(accuracy_score(y_te, pred), 4),
        "precision": round(precision_score(y_te, pred), 4),
        "recall": round(recall_score(y_te, pred), 4),
        "f1": round(f1, 4),
        "auc": round(roc_auc_score(y_te, proba), 4),
        "cv_f1_mean": round(float(cv.mean()), 4),
        "cv_f1_std": round(float(cv.std()), 4),
        "confusion_matrix": confusion_matrix(y_te, pred).tolist(),
    }
    idx = np.linspace(0, len(fpr) - 1, min(60, len(fpr))).astype(int)
    rocs[name] = {"fpr": [round(float(fpr[i]), 4) for i in idx],
                  "tpr": [round(float(tpr[i]), 4) for i in idx]}
    print(name, results[name])

    if name == "Logistic Regression":   # explainable model hamesha deploy hoga
        best_name, best_f1, best_model = name, f1, m

overall = max(results, key=lambda k: results[k]["f1"])

# 5. NAYA: deployed model ke liye threshold vs precision/recall (test set par)
p_best = best_model.predict_proba(Xte)[:, 1]
y_arr = np.asarray(y_te)
curve = []
for t in np.arange(0.10, 0.951, 0.05):
    pr = (p_best >= t).astype(int)
    tp = int(((pr == 1) & (y_arr == 1)).sum())
    fp = int(((pr == 1) & (y_arr == 0)).sum())
    fn = int(((pr == 0) & (y_arr == 1)).sum())
    tn = int(((pr == 0) & (y_arr == 0)).sum())
    prec = tp / (tp + fp) if (tp + fp) else 1.0
    rec = tp / (tp + fn) if (tp + fn) else 0.0
    curve.append({"threshold": round(float(t), 2),
                  "precision": round(prec, 4), "recall": round(rec, 4),
                  "tp": tp, "fp": fp, "fn": fn, "tn": tn})

# 5b. 95% confidence interval (bootstrap, 2000 resamples)
rng = np.random.default_rng(42)
pred_best = best_model.predict(Xte)
boot = []
for _ in range(2000):
    i = rng.integers(0, len(y_arr), len(y_arr))
    boot.append((f1_score(y_arr[i], pred_best[i]), recall_score(y_arr[i], pred_best[i])))
lo, hi = np.percentile(np.array(boot), [2.5, 97.5], axis=0)
ci = {"f1": [round(float(lo[0]), 4), round(float(hi[0]), 4)],
      "recall": [round(float(lo[1]), 4), round(float(hi[1]), 4)]}
print("95% CI:", ci)

# 5c. Error analysis: deployed model ne test set mein kahan ghalti ki
errors = []
for text, truth, p in zip(X_te, y_arr, p_best):
    if int(p >= 0.5) != truth:
        errors.append({
            "text": text[:300],
            "actual": "spam" if truth == 1 else "ham",
            "spam_probability": round(float(p) * 100, 1),
            "words": len(text.split()),
        })
errors.sort(key=lambda e: abs(e["spam_probability"] - 50), reverse=True)
print("Errors:", len(errors))

ru_result = None
if ru is not None:
    ru_pred = best_model.predict(vec.transform(ru_te))
    ru_result = {"test_size": len(ru_te), "f1": round(float(f1_score(ru_yte, ru_pred)), 4),
                 "held_out_groups": ru_held,
                 "confusion_matrix": confusion_matrix(ru_yte, ru_pred).tolist()}
    print("Roman Urdu:", ru_result)

# 6. Save
os.makedirs("model", exist_ok=True)
joblib.dump(best_model, "model/model.pkl")
joblib.dump(vec, "model/vectorizer.pkl")

# NAYA: baaqi models "compare" feature ke liye (ye GitHub par nahi jayenge, Render build mein ban jayenge)
os.makedirs("model/extra", exist_ok=True)
for name, m in trained.items():
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    joblib.dump(m, f"model/extra/{slug}.pkl", compress=3)

with open("model/metrics.json", "w") as f:
    json.dump({"best_model": best_name, "overall_best": overall,
               "train_size": len(X_tr), "test_size": len(X_te),
               "raw_rows": raw_rows, "unique_rows": len(df), "ci95": ci, "errors": errors, "roman_urdu": ru_result,
               "models": results, "roc": rocs, "threshold_curve": curve}, f, indent=2)

print("Deployed model (explainable):", best_name, "| Best F1 overall:", overall)
print("Threshold curve points:", len(curve))