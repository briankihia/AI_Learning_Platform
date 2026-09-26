import pytest
from app.services.ai_engine import strip_thought_blocks, stream_socratic_response

def test_strip_thought_blocks_standard():
    text = "<thought>\n- Current Step: 1\n- Student Error: None\n</thought>\nGreat job! What is the next step?"
    assert strip_thought_blocks(text) == "Great job! What is the next step?"

def test_strip_thought_blocks_missing_leading_bracket():
    text = "thought>\n- Current Step: 2\n- Tutoring Strategy: Ask question\n</thought>\nExactly! It forms a right angle."
    assert strip_thought_blocks(text) == "Exactly! It forms a right angle."

def test_strip_thought_blocks_no_thought():
    text = "You're right, it's a triangle!"
    assert strip_thought_blocks(text) == "You're right, it's a triangle!"

def test_strip_thought_blocks_unclosed():
    text = "<thought>\n- Current Step: 3\n- Student Error: None"
    assert strip_thought_blocks(text) == ""

@pytest.mark.asyncio
async def test_stream_socratic_response_filters_thought(monkeypatch):
    from unittest.mock import AsyncMock, MagicMock
    from app.config import settings

    # Ensure real key logic branch is triggered by mocking settings
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "real-test-key")
    monkeypatch.setattr(settings, "AI_PROVIDER", "gemini")

    mock_stream = [
        MagicMock(text="<thought>\n- Current Step: 1\n"),
        MagicMock(text="- Tutoring Strategy: Confirm\n</thought>\n\n"),
        MagicMock(text="That's correct! "),
        MagicMock(text="What is your next calculation?")
    ]

    async def mock_async_gen():
        for chunk in mock_stream:
            yield chunk

    mock_model_instance = AsyncMock()
    mock_model_instance.generate_content_async.return_value = mock_async_gen()

    monkeypatch.setattr("google.generativeai.GenerativeModel", lambda model_name, system_instruction=None: mock_model_instance)

    chunks = []
    async for chunk in stream_socratic_response("Solve 3x=9", "3", ["x=3"], [{"role": "user", "content": "4"}], "COACHING"):
        chunks.append(chunk)

    full_output = "".join(chunks)
    assert "<thought>" not in full_output
    assert "</thought>" not in full_output
    assert "Current Step" not in full_output
    assert "That's correct! What is your next calculation?" in full_output
