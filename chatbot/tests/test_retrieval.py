"""Retrieval tests: build a throwaway index from the fixed sample FAQ and ask visitor-style questions.

First run downloads the 79 MB embedding model (cached afterwards), then takes a few seconds.
"""
import sys
from pathlib import Path

import chromadb
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import indexing  # noqa: E402
import probe  # noqa: E402
import retrieval  # noqa: E402


@pytest.fixture(scope="module")
def db_dir(tmp_path_factory):
    path = tmp_path_factory.mktemp("chroma")
    indexing.index_chunks(indexing.build_chunks(), db_dir=path)
    return path


def titles(db_dir, question, k=3):
    return [hit["title"] for hit in probe.retrieve(question, k=k, db_dir=db_dir)]


def test_every_chunk_is_stored_with_flat_metadata(db_dir):
    collection = chromadb.PersistentClient(path=str(db_dir)).get_collection(
        indexing.COLLECTION, embedding_function=indexing.embedding_function()
    )
    assert collection.count() == len(indexing.build_chunks()) == 9
    for metadata in collection.get(include=["metadatas"])["metadatas"]:
        assert all(isinstance(v, (str, int, float, bool)) for v in metadata.values())


@pytest.mark.parametrize(
    "question, expected_top",
    [
        ("How do I apply for a video?", "How do I apply to be on a video?"),
        ("Can I apply if I'm 16?", "Who can apply if I am under 18?"),
        ("Do you pay the people who appear?", "Is it free to appear?"),
        ("What do I need to take with me on the day?", "What should I bring to the shoot?"),
        ("I'm going to be late, who do I tell?", "What if I am running late?"),
        ("How can I email you?", "How do I contact the team?"),
    ],
)
def test_the_right_entry_ranks_first(db_dir, question, expected_top):
    assert titles(db_dir, question, k=3)[0] == expected_top


def test_results_carry_the_fields_the_api_needs(db_dir):
    hit = retrieval.retrieve("Where is the shoot?", db_dir=db_dir)[0]
    assert {"id", "distance", "text", "title", "kind", "section"} <= set(hit)
    assert hit["title"] == "Where is the shoot?" and hit["section"] == "Before the shoot"


def test_k_larger_than_the_document_does_not_fail(db_dir):
    assert len(retrieval.retrieve("anything", k=500, db_dir=db_dir)) == 9


def test_default_k_is_small_enough_to_keep_the_prompt_short(db_dir):
    assert len(retrieval.retrieve("How do I apply?", db_dir=db_dir)) == retrieval.DEFAULT_K == 6
