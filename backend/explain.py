"""Linear model ke score ko message ke asal words mein taqseem karta hai."""
from collections import Counter

import numpy as np

from preprocess import normalize, steps


def word_scores(text, features, weights):
    parts = text.split()
    scores = np.zeros(len(parts))
    if not parts:
        return []
    X = features.transform([text]).tocoo()
    value = {j: weights[j] * v for j, v in zip(X.col, X.data)}

    word_vec = features.transformer_list[0][1]
    char_vec = features.transformer_list[1][1]
    offset = len(word_vec.vocabulary_)
    char_ngrams = char_vec.build_analyzer()

    owners = {}  # feature index -> Counter(word position)

    def own(j, pos, share=1.0):
        owners.setdefault(j, Counter())[pos] += share

    stems = []  # (stem, word position)
    for pos, part in enumerate(parts):
        stems += [(s, pos) for s in steps(part)["stemmed"]]
        for gram in char_ngrams(part):
            j = char_vec.vocabulary_.get(gram)
            if j is not None:
                own(offset + j, pos)

    # sklearn ka word analyzer 1-letter tokens chhor deta hai
    stems = [(s, p) for s, p in stems if len(s) > 1]
    for i, (s, pos) in enumerate(stems):
        j = word_vec.vocabulary_.get(s)
        if j is not None:
            own(j, pos)
        if i + 1 < len(stems):
            s2, pos2 = stems[i + 1]
            j = word_vec.vocabulary_.get(f"{s} {s2}")
            if j is not None:
                own(j, pos, 0.5)
                own(j, pos2, 0.5)

    for j, v in value.items():
        c = owners.get(j)
        if c:
            total = sum(c.values())
            for pos, share in c.items():
                scores[pos] += v * share / total
    return [{"text": p, "score": round(float(s), 4)} for p, s in zip(parts, scores)]