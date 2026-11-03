"""60 English-looking non-words for the placement Yes/No stage (PLAN §2.3)."""
import json
import random

from wordfreq import zipf_frequency

from fa import all_keys
from fetch import BUILD, E2P

ONSETS = "b bl br c cl cr d dr f fl fr g gl gr h j l m n p pl pr r s sc sl sn sp st str t tr v w sh th".split()
VOWELS = "a e i o u ai ea ee oa ou".split()
CODAS = "b d ft g l ld m mp n nd nt p rd rn sk st t x nk sh ck".split()
SUFFIXES = "le er ish ent ate ous ive ity".split()


def candidate(rng: random.Random) -> str:
    c = rng.choice
    if rng.random() < 0.5:
        return c(ONSETS) + c(VOWELS) + c(ONSETS) + c(VOWELS) + c(CODAS)
    return c(ONSETS) + c(VOWELS) + c(CODAS) + c(SUFFIXES)


def main(known: set[str], n: int = 60) -> list[str]:
    known = known | all_keys(E2P)
    rng, out = random.Random(504), []
    while len(out) < n:
        w = candidate(rng)
        if 5 <= len(w) <= 9 and w not in out and w not in known and zipf_frequency(w, "en") == 0:
            out.append(w)
    BUILD.mkdir(exist_ok=True)
    (BUILD / "pseudowords.json").write_text(json.dumps(out, indent=1), "utf-8")
    return out
