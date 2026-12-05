import sys
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC))
import indexing  # noqa: E402

REAL_FAQ = Path(__file__).resolve().parents[1] / "data" / "faq.md"


@pytest.fixture(scope="module")
def chunks():
    return indexing.build_chunks()


def test_one_chunk_per_entry_in_document_order(chunks):
    assert [c.title for c in chunks] == [
        "What is Bulfighter?",
        "How do I contact the team?",
        "How do I apply to be on a video?",
        "Who can apply if I am under 18?",
        "Is it free to appear?",
        "What should I bring to the shoot?",
        "Can I bring a friend?",
        "Where is the shoot?",
        "What if I am running late?",
    ]


def test_each_entry_remembers_its_section_even_after_the_next_heading_is_read(chunks):
    sections = {c.title: c.section for c in chunks}
    assert sections["What is Bulfighter?"] == "About"
    assert sections["How do I contact the team?"] == "About"          # last entry of its section
    assert sections["Is it free to appear?"] == "Applying"
    assert sections["What if I am running late?"] == "On the day"


def test_chunk_text_leads_with_section_and_title_so_the_embedding_sees_the_topic(chunks):
    chunk = next(c for c in chunks if c.title == "What should I bring to the shoot?")
    assert chunk.text == "Before the shoot: What should I bring to the shoot?\nBring photo ID and a phone with the apps for your topic."


def test_html_comments_are_not_indexed(chunks):
    assert all("<!--" not in c.text and "fixed FAQ for the tests" not in c.text for c in chunks)


def test_ids_are_unique_and_ordered(chunks):
    ids = [c.id for c in chunks]
    assert ids == sorted(ids) and len(set(ids)) == len(ids)
    assert ids[0] == "01-what-is-bulfighter"


def test_metadata_is_flat(chunks):
    for chunk in chunks:
        assert indexing.chunk_metadata(chunk) == {"kind": "faq", "title": chunk.title, "section": chunk.section}


def test_an_entry_with_a_todo_is_flagged_and_left_out_of_the_index(chunks, tmp_path):
    unfinished = [c.title for c in chunks if indexing.is_unfinished(c)]
    assert unfinished == ["Can I bring a friend?"]
    ready = [c for c in chunks if not indexing.is_unfinished(c)]
    collection = indexing.index_chunks(ready, db_dir=tmp_path)
    assert collection.count() == len(chunks) - 1
    assert "Can I bring a friend?" not in [m["title"] for m in collection.get(include=["metadatas"])["metadatas"]]


def test_strict_mode_refuses_while_any_todo_is_left(capsys, tmp_path, monkeypatch):
    monkeypatch.setattr(indexing, "DB_DIR", tmp_path)
    assert indexing.main(["--index", "--strict"]) == 1
    assert "Refusing to index" in capsys.readouterr().out
    assert not list(tmp_path.iterdir())   # nothing was written


def test_an_entry_before_any_section_is_an_error(tmp_path):
    bad = tmp_path / "faq.md"
    bad.write_text("## Orphan\nText\n", encoding="utf-8")
    with pytest.raises(ValueError, match="before any '# section'"):
        indexing.build_chunks(bad)


def test_an_empty_document_is_an_error(tmp_path):
    empty = tmp_path / "faq.md"
    empty.write_text("# Section only\n", encoding="utf-8")
    with pytest.raises(ValueError, match="No entries"):
        indexing.build_chunks(empty)


def test_the_real_faq_parses_and_has_no_personal_contact_details():
    """Guards the document that actually ships. Phone numbers must not be in a searchable file."""
    import re

    real = indexing.build_chunks(REAL_FAQ)
    assert len(real) >= 10
    assert len({c.id for c in real}) == len(real)
    assert all(not re.search(r"(?<!\d)(?:\+?\d[\s-]?){9,}(?!\d)", c.text) for c in real)
