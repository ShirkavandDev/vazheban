from fa import ZWNJ, normalise, split


def test_arabic_letters_and_spaces():
    assert normalise(" كتاب  علي ") == "کتاب علی"


def test_zwnj_cleanup():
    assert normalise("ترک" + ZWNJ + ZWNJ + "ها" + ZWNJ) == "ترک" + ZWNJ + "ها"  # collapse + strip edge
    assert normalise("دو" + ZWNJ + "ست") == "دوست"  # after non-joining و
    assert normalise("می شود") == "می" + ZWNJ + "شود"


def test_split_filters_and_cleans():
    assert split("ترک کردن ، رها کردن; vapour بخار، (قدیمی) مه") == ["ترک کردن", "رها کردن", "مه"]
    assert split("م. م. مسیله بغرنج") == ["مسیله بغرنج"]
    assert split("ساده. ساده") == ["ساده", "ساده"]  # dedupe happens in Lookup
    assert split("و") == ["و"] and split("ج. ش. مهمان") == ["مهمان"]


def test_wiki_fields():
    from build_words import wiki_fields
    en = ("===Pronunciation===\n* {{IPA|en|/əˈbæn.dən/|a=RP}}\n* {{audio|en|en-uk-abandon.ogg|a=UK}}\n"
          "* {{audio|en|en-us-abandon.ogg|a=US}}\n===Verb===\n{{en-verb}}\n"
          "# {{lb|en|transitive}} To [[give up]] or [[relinquish|let go]] of.<ref name=x>src</ref>\n")
    fields, files = wiki_fields(en)
    assert fields == {"pos": "verb", "ipa": "/əˈbæn.dən/", "en_definition": "To give up or let go of."}
    assert files == ["en-uk-abandon.ogg", "en-us-abandon.ogg"]


def test_ipa_after_named_args():
    from build_words import wiki_fields
    assert wiki_fields("* {{IPA|en|a=GA|/ˈsɜɹkəl/}}")[0]["ipa"] == "/ˈsɜɹkəl/"
