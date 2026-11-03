"""Placement estimator (PLAN §2.3), pure functions."""
import random

import pytest

from app.services import placement as pe


def stage1(real_yes: bool, pseudo_yes: bool) -> pe.Stage1Score:
    answers = [pe.YesNo(b, real_yes) for b, k in pe.PER_BAND.items() for _ in range(k)]
    answers += [pe.YesNo(None, pseudo_yes)] * pe.PSEUDO_COUNT
    return pe.score_stage1(answers)


def run_stage2(score: pe.Stage1Score, answer_correct: bool) -> list[pe.McAnswer]:
    band, out = pe.start_band(score.p), []
    for _ in range(pe.stage2_length(score.false_alarm)):
        out.append(pe.McAnswer(band, answer_correct))
        band = pe.next_band(band, answer_correct)
    return out


def test_perfect_answers_hit_the_upper_bound():
    score = stage1(real_yes=True, pseudo_yes=False)
    assert score.false_alarm == 0 and score.reliable
    assert pe.start_band(score.p) == 7  # nothing below 50%
    p, n = pe.combine(score, run_stage2(score, True))
    v, _, high = pe.estimate(p, n)
    assert v == high == pe.MAX_VOCAB == 10_000
    assert pe.level(v) == "advanced"


def test_all_no_is_near_zero():
    score = stage1(real_yes=False, pseudo_yes=False)
    p, n = pe.combine(score, run_stage2(score, False))  # every MC answer is "idk"
    v, low, _ = pe.estimate(p, n)
    assert v <= 300 and low == 0
    assert pe.level(v) == "beginner"


def test_all_yes_including_pseudowords_is_unreliable():
    score = stage1(real_yes=True, pseudo_yes=True)
    assert score.false_alarm == 1
    assert not score.reliable
    assert all(p == 0 for p in score.p.values())  # no division by zero
    assert pe.stage2_length(score.false_alarm) == pe.STAGE2_ITEMS_LONG


def test_false_alarm_correction():
    assert pe.corrected(0.8, 0.0) == 0.8
    assert pe.corrected(0.8, 0.2) == pytest.approx(0.75)
    assert pe.corrected(0.1, 0.2) == 0  # never negative
    assert pe.stage2_length(0.25) == pe.STAGE2_ITEMS  # the limit itself is still fine


def test_bands_and_levels():
    assert [pe.band_of(r) for r in (1, 1000, 1001, 5000, 5001, 8000, 8001, 10_000, 10_001)] == \
        [1, 1, 2, 5, 6, 6, 7, 7, None]
    assert pe.next_band(7, True) == 7 and pe.next_band(1, False) == 1
    assert pe.next_band(3, True) == 4 and pe.next_band(3, False) == 2
    assert pe.start_band({1: 0.9, 2: 0.6, 3: 0.4, 4: 0.1, 5: 0, 6: 0, 7: 0}) == 3
    assert [pe.level(v) for v in (900, 1000, 2500, 4000, 6000)] == \
        ["beginner", "elementary", "intermediate", "upper_intermediate", "advanced"]


def test_range_contains_estimate_and_rounds_to_100():
    p = {1: 0.9, 2: 0.7, 3: 0.5, 4: 0.3, 5: 0.2, 6: 0.1, 7: 0.0}
    n = {b: 10 for b in pe.BAND_NOS}
    v, low, high = pe.estimate(p, n)
    assert low < v < high
    assert v % 100 == low % 100 == high % 100 == 0


def test_mc_evidence_pulls_a_band_down():
    score = stage1(real_yes=True, pseudo_yes=False)
    p, _ = pe.combine(score, [pe.McAnswer(4, False)] * 3)
    assert p[4] == pytest.approx(0.5) and p[3] == 1


def cand(i: int, band: int, pos: str, meaning: str) -> pe.Candidate:
    return pe.Candidate(i, f"w{i}", band, pos, (meaning,))


def test_options_unique_same_pos_and_never_the_answer_twice():
    target = pe.Candidate(1, "abandon", 4, "verb", ("رها کردن", "ترک کردن"))
    pool = [target, cand(2, 4, "verb", "ترک کردن"),  # a synonym: must not appear
            cand(3, 4, "verb", "نوشتن"), cand(4, 4, "verb", "نوشتن"),  # duplicate text
            cand(5, 4, "verb", "خوردن"), cand(6, 4, "noun", "میز"), cand(7, 2, "verb", "رفتن")]
    for seed in range(20):
        options = pe.make_options(target, pool, random.Random(seed))
        texts = [o.meaning for o in options]
        assert len(options) == pe.OPTIONS and len(set(texts)) == pe.OPTIONS
        assert texts.count("رها کردن") == 1 and "ترک کردن" not in texts
        assert all(o.pos == "verb" for o in options)  # enough same-POS words exist


def test_pick_mc_word_prefers_yes_words_and_falls_back_to_near_bands():
    by_band = {3: [cand(1, 3, "noun", "a"), cand(2, 3, "noun", "b")], 5: [cand(3, 5, "noun", "c")]}
    rng = random.Random(0)
    assert pe.pick_mc_word(3, by_band, {2}, set(), rng).word_id == 2
    assert pe.pick_mc_word(3, by_band, set(), {1, 2}, rng).word_id == 3  # band 3 used up
    assert pe.pick_mc_word(3, by_band, set(), {1, 2, 3}, rng) is None


def test_sample_stage1_counts():
    by_band = {b: list(range(b * 100, b * 100 + 20)) for b in pe.BAND_NOS}
    items = pe.sample_stage1(by_band, [f"p{i}" for i in range(60)], random.Random(1))
    assert sum(i.pseudo is not None for i in items) == pe.PSEUDO_COUNT
    assert sum(i.word_id is not None for i in items) == sum(pe.PER_BAND.values()) == 60


def test_known_words():
    assert pe.known_words({1, 2, 3}, {2, 9}) == {1, 3}
