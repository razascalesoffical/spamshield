import html
import re
from nltk.stem import PorterStemmer
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.pipeline import FeatureUnion

stemmer = PorterStemmer()

URL = re.compile(r"(?:https?://\S+|www\.\S+|\b[\w-]+\.(?:com|net|org|co|uk|info|biz|pk)\b\S*)", re.I)
MONEY = re.compile(r"[£$€]|\b(?:rs|pkr)\b\.?", re.I)


def normalize(text):
    # Links, paisay aur numbers ko phenkne ke bajaye placeholder words banao
    text = html.unescape(text)              # "&lt;" -> "<" (dataset artefact fix)
    text = URL.sub(" urltoken ", text)
    text = MONEY.sub(" moneytoken ", text)
    text = re.sub(r"\d{10,}", " phonetoken ", text)   # phone number
    text = re.sub(r"\d{5,9}", " codetoken ", text)    # short code / prize number
    text = re.sub(r"\d+", " numtoken ", text)
    return text.lower()


def steps(text):
    # Step A: normalize + tokenization
    tokens = re.findall(r"[a-z]+", normalize(text))
    # Step B: stopword removal
    no_stop = [t for t in tokens if t not in ENGLISH_STOP_WORDS]
    # Step C: stemming ("winning" -> "win")
    stemmed = [stemmer.stem(t) for t in no_stop]
    return {"tokens": tokens, "no_stopwords": no_stop, "stemmed": stemmed}


def clean(text):
    return " ".join(steps(text)["stemmed"])


def build_features():
    # Word features: matlab. Character features: spelling variations (fr33, pr1ze, txt)
    return FeatureUnion([
        ("word", TfidfVectorizer(preprocessor=clean, ngram_range=(1, 2), min_df=2)),
        ("char", TfidfVectorizer(preprocessor=normalize, analyzer="char_wb",
                                 ngram_range=(3, 5), min_df=2, sublinear_tf=True)),
    ])