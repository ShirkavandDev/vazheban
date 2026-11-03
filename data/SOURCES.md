# Data sources

All raw inputs are downloaded by `data/scripts/fetch.py` into `data/sources/` (gitignored).
Built outputs in `data/build/` are committed, so the server needs no foreign downloads.
Fetched 2026-11-03.

| Source | What we use | Licence |
|---|---|---|
| [NGSL 1.2](https://www.newgeneralservicelist.com/new-general-service-list): `NGSL_12_stats.csv`, `NGSL_12_lemmatized_for_teaching.csv` | 2,809 lemmas + SFI rank (→ 7 levels of 400), inflected forms (→ `family`) | CC BY-SA 4.0 (Browne, Culligan & Phillips) |
| [shimodii/504_vocab_json](https://github.com/shimodii/504_vocab_json) `504_words.txt` @ `012e034` | The 504 headwords in book order only (lesson = index ÷ 12). Its definitions file is **not** used. | No licence stated. We use only the word list (facts), no text from the book. |
| [VahidN/EnglishToPersianDictionaries](https://github.com/VahidN/EnglishToPersianDictionaries) @ `224f15d` | Persian meanings (priority list in `fa.py`); all dictionaries' headwords for pseudoword checks | Apache-2.0 |
| [English Wiktionary](https://en.wiktionary.org/) (MediaWiki API, 50 pages per request) | IPA, part of speech, first English definition, pronunciation file names (cached in `sources/wiktionary_cache/`). Replaces dictionaryapi.dev, which is down and only scrapes Wiktionary anyway. | CC BY-SA 4.0 |
| [Wikimedia Commons](https://commons.wikimedia.org/) (`upload.wikimedia.org`) | Pronunciation mp3s (Commons' own mp3 transcodes) → `build/audio/<lemma>.mp3` | Per file, mostly CC BY-SA 3.0/4.0. The page is `commons.wikimedia.org/wiki/File:<name>`; names are in the cached wikitext. |
| [wordfreq](https://pypi.org/project/wordfreq/) 3.1 | `freq_rank` (position in top 100k English words); zero-frequency check for pseudowords | Code Apache-2.0, data CC BY-SA 4.0 |
