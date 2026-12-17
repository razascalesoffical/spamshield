import joblib
m = joblib.load("model/model.pkl")
v = joblib.load("model/vectorizer.pkl")

tests = [
    "your OTP is 482913. do not share it",
    "send me rs 500 for the bus",
    "class is at 5 pm room 12",
    "bhai kal class kitne baje hai",
    "paise bhej dena jab free ho",
    "Aap ka bijli ka bill 3200 rupay hai, aakhri tareekh 15 hai",
    "1 Paise Mai 8GB Internet! Aaj hi *551# dial karein",
    "Mubarak ho! Apka 50000 ka inam lga hai, pin send karein",
]
for t in tests:
    print(f"{m.predict_proba(v.transform([t]))[0,1]*100:5.1f}%  {t}")