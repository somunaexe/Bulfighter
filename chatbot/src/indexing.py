"""Split the FAQ document into retrieval chunks, embed them and store them in a local Chroma database.

Reads chatbot/data/faq.md, a Markdown file with two heading levels:

    # Before the shoot            <- a section (groups entries, shown in the answer's sources)
    ## What should I bring?       <- ONE entry = ONE chunk (the heading is the title, the text below is the body)

Text before the first "##" under a "#" belongs to no entry and is ignored, and so is any <!-- comment -->.

    python chatbot/src/indexing.py              # prints a summary of the chunks
    python chatbot/src/indexing.py --index      # ...and embeds + stores them (rebuilds from scratch)
    python chatbot/src/indexing.py --index --strict   # ...but refuses if any "TODO:" line is left

An entry that still contains a "TODO:" line is NOT indexed (a placeholder must never be repeated to a visitor as if
it were an answer). The chatbot then says it doesn't have that information, which is the honest answer until the
team fills it in.
"""
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

import chromadb
from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2

FAQ_PATH = Path(__file__).resolve().parents[1] / "data" / "faq.md"

DB_DIR = Path(__file__).resolve().parents[1] / "chroma_db"
COLLECTION = "bulfighter_faq"

TODO = re.compile(r"^\s*TODO\b", re.IGNORECASE | re.MULTILINE)


@dataclass
class Chunk:
    title: str
    section: str
    id: str = ""                   # assigned in a final pass, once every title is known
    kind: str = "faq"
    lines: list[str] = field(default_factory=list)

    @property
    def text(self):
        return "\n".join([f"{self.section}: {self.title}", *self.lines])


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def build_chunks(path=None):
    path = path or FAQ_PATH   # looked up at call time, so tests can point it at a fixed sample
    source = re.sub(r"<!--.*?-->", "", Path(path).read_text(encoding="utf-8"), flags=re.DOTALL)
    chunks, section, current = [], None, None

    def flush():
        nonlocal current
        if current is not None and current.lines:
            chunks.append(current)
        current = None

    for raw in source.splitlines():
        line = raw.strip()
        if line.startswith("## "):
            flush()
            if section is None:
                raise ValueError(f"Entry {line!r} comes before any '# section' heading")
            current = Chunk(title=line[3:].strip(), section=section)
        elif line.startswith("# "):
            flush()
            section = line[2:].strip()
        elif line and current is not None:
            current.lines.append(line)

    flush()
    if not chunks:
        raise ValueError(f"No entries found in {path}: expected '# section' and '## entry' headings")
    for number, chunk in enumerate(chunks, start=1):
        chunk.id = f"{number:02d}-{slug(chunk.title)}"
    return chunks


def is_unfinished(chunk):
    return bool(TODO.search("\n".join(chunk.lines)))


def embedding_function():
    """The ONE embedding model, defined in a single place.

    Stored chunk vectors and later query vectors must come from the same model, so anything that embeds
    text (indexing now, retrieval later) must call this. all-MiniLM-L6-v2 runs locally via ONNX:
    384 dimensions, no API key.
    """
    return ONNXMiniLM_L6_V2()


def chunk_metadata(chunk):
    """Chroma metadata must be flat str/int/float/bool."""
    return {"kind": chunk.kind, "title": chunk.title, "section": chunk.section}


def index_chunks(chunks, db_dir=DB_DIR):
    """Embed and store every chunk. Rebuilds the collection so stale chunks never linger."""
    client = chromadb.PersistentClient(path=str(db_dir))
    existing = [c if isinstance(c, str) else c.name for c in client.list_collections()]
    if COLLECTION in existing:
        client.delete_collection(COLLECTION)
    collection = client.create_collection(
        COLLECTION,
        embedding_function=embedding_function(),
        configuration={"hnsw": {"space": "cosine"}},
    )
    collection.add(
        ids=[chunk.id for chunk in chunks],
        documents=[chunk.text for chunk in chunks],
        metadatas=[chunk_metadata(chunk) for chunk in chunks],
    )
    return collection


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    chunks = build_chunks()
    todo = [chunk for chunk in chunks if is_unfinished(chunk)]
    ready = [chunk for chunk in chunks if not is_unfinished(chunk)]
    print(f"{len(ready)} entries ready, {len(todo)} waiting on a TODO, from {FAQ_PATH.name}\n")
    for chunk in chunks:
        flag = "  <- TODO, not indexed" if chunk in todo else ""
        print(f"{chunk.id:<58} {len(chunk.text):>5} chars  {chunk.section}{flag}")
    if todo and "--strict" in argv:
        print("\nRefusing to index (--strict). Fill in or delete those entries in chatbot/data/faq.md.")
        return 1
    if "--index" in argv:
        collection = index_chunks(ready)
        print(f"\nStored {collection.count()} chunks in {DB_DIR} (collection {COLLECTION!r}, cosine distance)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
