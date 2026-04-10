import asyncio
import os
import tempfile

from core.events import EventLogger, EventType


def test_event_logger_writes_to_file():
    session_id = "test-session"
    logger = EventLogger(session_id)
    assert logger.session_id == session_id

    loop = asyncio.get_event_loop()
    loop.run_until_complete(logger.log(EventType.AUDIO_CHUNK_RECEIVED, {"bytes": 0}))
    path = f"../logs/session_{session_id}.jsonl"
    assert os.path.exists(path)
    with open(path, "r") as f:
        assert "audio_chunk_received" in f.read()

    loop.run_until_complete(logger.close())
