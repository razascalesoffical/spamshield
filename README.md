# SpamShield: NLP Spam vs Ham Classifier

An end-to-end NLP application that classifies SMS messages as **spam** or **ham**, with a FastAPI backend and a custom web frontend that explains every decision. Trained on English SMS plus an early-stage Roman Urdu / Pakistani SMS set.

**Live demo:** https://spamshield-k6xd.onrender.com/ (free hosting: first load may take 30-50 seconds)

## Features

- **Live analysis** with spam probability and confidence meter
- **Explainability:** words that pushed the verdict are highlighted (red = spam, green = ham), with per-word contribution bars
- **NLP pipeline view:** tokenization, stopword removal, stemming
- **Threshold slider:** adjust spam strictness and see the precision/recall trade-off live
- **Batch check:** paste lines or upload CSV/TXT (max 200 messages)
- **Evaluation dashboard:** 4 models, 5-fold cross-validation, ROC curves with AUC, interactive confusion matrix
- **"What the model learned":** strongest spam and ham words across the whole model
- REST API with auto-generated docs at `/docs`

## Architecture

```
Browser (HTML/CSS/JS)
      |  fetch() JSON
      v
FastAPI backend
  POST /predict    text + threshold -> label, probability, explanation, pipeline steps
  GET  /metrics    evaluation results (4 models, CV, ROC)
  GET  /top-words  strongest spam/ham terms
  GET  /health     health check
      |
      v
preprocess.py -> word + character TF-IDF -> Logistic Regression
```

## NLP Pipeline

1. **Normalization:** links, money amounts and numbers become special tokens, then text is lowercased and split into words
2. **Stopword removal:** drop common words ("the", "is")
3. **Stemming:** Porter Stemmer ("claiming" becomes "claim")
4. **Features:** word TF-IDF (unigrams + bigrams) combined with character TF-IDF, which helps with spelling variations
5. **Classification:** Logistic Regression (probability output)

## Data

- **English:** SMS Spam Collection, 5,100+ unique messages after de-duplication.
- **Roman Urdu:** Siddiq, G. (2026). *Roman Urdu Phishing SMS Dataset for Smishing Detection Research* (v1.0.0) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.21810885 (CC BY 4.0), plus 84 hand-written examples (66 ham, 18 spam) in `backend/data/roman_urdu_raw.txt`.
- Labels for the Roman Urdu set: phishing = spam, legitimate = ham.

## Results

### English (held-out 20% test set, 1,035 unique messages, stratified)

| Model | Accuracy | Precision | Recall | F1 | AUC | 5-fold CV F1 |
|---|---|---|---|---|---|---|
| Naive Bayes | 98.07% | 97.44% | 87.02% | 91.94% | 0.9899 | 93.2 ± 1.5 |
| Logistic Regression (deployed) | 99.13% | 98.41% | 94.66% | 96.50% | 0.9961 | 96.3 ± 0.5 |
| Linear SVM | 99.03% | 98.40% | 93.89% | 96.09% | 0.9974 | 97.0 ± 0.5 |
| Random Forest | 98.84% | 98.37% | 92.37% | 95.28% | 0.9927 | 96.2 ± 1.2 |

Logistic Regression: F1 0.965, 95% bootstrap CI [0.940, 0.986].

**Why Logistic Regression is deployed:** Linear SVM scores similarly, but Logistic Regression exposes per-word coefficients, which powers the explainability feature. Accuracy alone is misleading (most messages are ham), so precision, recall, F1 and AUC are reported.

### Roman Urdu (leave-one-category-out CV)

The Roman Urdu data is template-based: many messages differ only in a number or name. A random split would put near-copies on both sides and inflate the score. Instead, each of the 16 public message categories is held out once (the model never sees it in training), and predictions are pooled.

| Setup | F1 | Precision | Recall |
|---|---|---|---|
| With 35 hand-written lines | 0.834 | 0.748 | 0.943 |
| With 84 hand-written lines (final) | **0.888** | 0.814 | 0.975 |

Run it with `python logo_cv.py`. Weakest held-out categories: Utility Bill Reminder (28% accuracy), Bank Tax Deduction (66%), Salary Credit (72%), Wrong Number Refund Scam (9%, only 11 messages).

## Tech Stack

Python, FastAPI, Uvicorn, scikit-learn, NLTK, pandas, joblib, HTML/CSS/vanilla JavaScript.

## Project Structure

```
spamshield/
├── backend/
│   ├── app.py              # API + serves frontend
│   ├── preprocess.py       # NLP preprocessing + feature builder
│   ├── prepare_data.py     # builds data/roman_urdu.tsv (Zenodo + own lines, masked, de-duplicated)
│   ├── train.py            # training, CV, ROC, bootstrap CI, model export
│   ├── logo_cv.py          # leave-one-category-out evaluation (Roman Urdu)
│   ├── test_msgs.py        # quick sanity check on sample messages
│   ├── requirements.txt
│   ├── data/               # SMS Spam Collection, Zenodo xlsx, roman_urdu_raw.txt, roman_urdu.tsv
│   └── model/              # trained model, vectorizer, metrics
└── frontend/
    ├── index.html          # analyzer + batch check
    ├── metrics.html        # evaluation
    ├── style.css
    └── script.js
```

## Run Locally

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python prepare_data.py
python train.py
uvicorn app:app --reload
```

Open http://127.0.0.1:8000

## Browser Extension

1. Open `chrome://extensions` and turn on Developer mode.
2. Click Load unpacked and select the `extension/` folder.
3. Select text on any page and click the shield button, or click the toolbar icon to paste a message.

The extension sends only the selected text to the SpamShield API (`/predict`) and stores nothing. The free server may need up to a minute to wake after being idle.

## Limitations

- Roman Urdu data is template-based and public; the 84 added examples are hand-written, not real SMS. The model has **not been validated on real-world SMS**.
- The Roman Urdu F1 of 0.888 is optimistic: the hand-written lines resemble some held-out categories, and the small number of categories makes the estimate noisy.
- Precision is weaker than recall on Roman Urdu: genuine bank, bill and salary notifications are sometimes flagged as spam.
- "Wrong number refund" scams are rarely detected (only 11 training examples).
- Casual English messages mentioning money (e.g. "send me rs 500 for the bus") can still be misclassified as spam, because the English training data links money words to spam.
- English data is UK/Singapore SMS from the 2000s; modern scam styles are only partly covered.
- Very short messages give low-confidence predictions. 
- Only English and Roman Urdu are supported; Urdu or Hindi script (e.g. Devanagari) is not.

## Future Work

- Collect real, consented Roman Urdu SMS (telecom promos, bank alerts, casual chat) to replace hand-written examples
- User feedback loop to grow the dataset
- Browser extension: right-click any selected text to check it
- API keys and rate limiting

## Citation

Siddiq, G. (2026). Roman Urdu Phishing SMS Dataset for Smishing Detection Research (v1.0.0) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.21810885
