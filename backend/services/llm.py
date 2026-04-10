from __future__ import annotations
import logging
import os
from typing import AsyncGenerator

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are a helpful voice assistant. Keep responses concise and conversational — "
    "suitable for text-to-speech playback. Avoid markdown, bullet points, or any "
    "formatting. Speak in natural, flowing sentences. Aim for 1–3 sentences unless "
    "the question genuinely requires more."
)


class OpenAILLM:
    """Streaming LLM via OpenAI ChatGPT.

    Usage::
        llm = OpenAILLM()
        async for token in llm.stream_response(messages):
            print(token, end="", flush=True)
    """

    def __init__(
        self,
        api_key: str | None = None,
        model: str = "gpt-4o-mini",
    ) -> None:
        self._client = AsyncOpenAI(api_key=api_key or os.getenv("OPENAI_API_KEY"))
        self._model = model

    async def stream_response(
        self,
        messages: list[dict],
        system: str = SYSTEM_PROMPT,
    ) -> AsyncGenerator[str, None]:
        """Yield text tokens from a streaming completion."""
        full_messages = [{"role": "system", "content": system}] + messages
        stream = await self._client.chat.completions.create(
            model=self._model,
            messages=full_messages,
            stream=True,
            max_tokens=512,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                yield delta
