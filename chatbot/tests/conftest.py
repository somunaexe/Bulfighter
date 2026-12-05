"""Shared fixtures. Memory tests run against a REAL redis-server when one is installed (so WATCH,
TTL and JSON behave exactly as in production), and fall back to fakeredis when it is not."""
import shutil
import sys
import socket
import subprocess
from pathlib import Path
import time

import pytest
import redis

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import indexing  # noqa: E402

SAMPLE_FAQ = Path(__file__).parent / "fixtures" / "faq_sample.md"


@pytest.fixture(scope="session", autouse=True)
def sample_faq():
    """Every test indexes a small fixed FAQ, never the real (and changing) chatbot/data/faq.md."""
    original = indexing.FAQ_PATH
    indexing.FAQ_PATH = SAMPLE_FAQ
    yield SAMPLE_FAQ
    indexing.FAQ_PATH = original


def _free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@pytest.fixture(scope="session")
def redis_backend():
    binary = shutil.which("redis-server")
    if binary is None:
        import fakeredis

        yield "fakeredis", fakeredis.FakeRedis(decode_responses=True)
        return
    port = _free_port()
    process = subprocess.Popen(
        [binary, "--port", str(port), "--bind", "127.0.0.1", "--save", "", "--appendonly", "no"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    client = redis.Redis(port=port, decode_responses=True)
    for _ in range(50):
        try:
            client.ping()
            break
        except redis.ConnectionError:
            time.sleep(0.1)
    else:
        process.terminate()
        pytest.fail("redis-server did not start")
    yield "redis-server", client
    process.terminate()
    process.wait(timeout=5)


@pytest.fixture
def redis_client(redis_backend):
    _, client = redis_backend
    client.flushall()
    return client
