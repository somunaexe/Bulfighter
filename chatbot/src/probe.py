"""Ask the stored FAQ a question and see which chunks come back, nearest first.

    python chatbot/src/probe.py "What should I bring?"
    python chatbot/src/probe.py            # runs the built-in visitor questions

Not part of the chatbot: it is a way to judge retrieval quality by eye before the LLM
is involved. Distance is cosine distance: 0 = identical direction, bigger = less related.
"""
import sys

from retrieval import retrieve

QUESTIONS = [
    "What should I bring to the shoot?",
    "I'm running late, who do I tell?",
    "Can I bring a friend?",
    "I'm under 18, can I apply?",
    "Do you pay people to appear?",
    "How do I apply for a video?",
    "When will my video be published?",
    "Can I get my video taken down?",
]


def main(argv=None):
    questions = (sys.argv[1:] if argv is None else argv) or QUESTIONS
    for question in questions:
        print(f"\nQ: {question}")
        for rank, hit in enumerate(retrieve(question, k=3), start=1):
            print(f"   {rank}. {'by name' if hit['distance'] is None else format(hit['distance'], '.3f')}  {hit['title']}  [{hit['kind']}]")
    return 0


if __name__ == "__main__":
    sys.exit(main())
