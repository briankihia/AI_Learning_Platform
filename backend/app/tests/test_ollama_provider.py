import json
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from app.config import settings
from app.services.ai_engine import (
    stream_socratic_response,
    evaluate_answer_with_ai,
    generate_daily_workout_with_ai,
    generate_teach_ai_chat_response,
)

@pytest.mark.asyncio
async def test_ollama_stream_socratic_response(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    
    mock_lines = [
        json.dumps({"message": {"content": "<thought>\n- Current Step: 1\n</thought>\n"}}) + "\n",
        json.dumps({"message": {"content": "Great start! "}}) + "\n",
        json.dumps({"message": {"content": "What is the next step?"}}) + "\n",
    ]

    class MockStreamResponse:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_val, exc_tb):
            pass

        async def aiter_lines(self):
            for line in mock_lines:
                yield line

    class MockClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc_val, exc_tb):
            pass

        def stream(self, method, url, **kwargs):
            return MockStreamResponse()

    with patch("httpx.AsyncClient", return_value=MockClient()):
        chunks = []
        async for chunk in stream_socratic_response(
            question_text="Solve 2x = 6",
            correct_answer="3",
            step_by_step_solution=["Divide by 2: x = 3"],
            chat_history=[{"role": "user", "content": "I divided by 2"}],
            rigor="COACHING"
        ):
            chunks.append(chunk)

        result = "".join(chunks)
        assert "<thought>" not in result
        assert "Great start! What is the next step?" in result

@pytest.mark.asyncio
async def test_ollama_evaluate_answer_with_ai(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")

    mock_resp = MagicMock()
    mock_resp.json.return_value = {"response": "CORRECT"}

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp

    class MockClientContext:
        async def __aenter__(self):
            return mock_client

        async def __aexit__(self, *args):
            pass

    with patch("httpx.AsyncClient", return_value=MockClientContext()):
        is_correct = await evaluate_answer_with_ai(
            question_text="Solve 2x = 6",
            correct_answer="3",
            student_answer="x = 3"
        )
        assert is_correct is True

@pytest.mark.asyncio
async def test_ollama_generate_daily_workout(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")

    workout_json = {
        "warmup_items": [{
            "title": "Warmup",
            "concept_tag": "Algebra",
            "question_text": "2+2",
            "correct_answer": "4",
            "difficulty": "Easy",
            "hint": "Add",
            "step_by_step_solution": ["2+2=4"]
        }],
        "core_items": [{
            "title": "Core",
            "concept_tag": "Algebra",
            "question_text": "2x=4",
            "correct_answer": "2",
            "difficulty": "Medium",
            "hint": "Divide",
            "step_by_step_solution": ["x=2"]
        }],
        "boss_item": {
            "title": "Boss",
            "concept_tag": "Algebra",
            "question_text": "3x+1=7",
            "correct_answer": "2",
            "difficulty": "Hard",
            "hint": "Isolate x",
            "step_by_step_solution": ["3x=6", "x=2"]
        },
        "summary_notes": "Great daily workout plan."
    }

    mock_resp = MagicMock()
    mock_resp.json.return_value = {"response": json.dumps(workout_json)}

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp

    class MockClientContext:
        async def __aenter__(self):
            return mock_client

        async def __aexit__(self, *args):
            pass

    with patch("httpx.AsyncClient", return_value=MockClientContext()):
        res = await generate_daily_workout_with_ai(
            weakest_concepts=["Algebra"],
            strong_concepts=["Arithmetic"],
            blindspots=["Sign errors"],
            interests=["Gaming"],
            target_goal="SAT Prep"
        )
        assert res is not None
        assert res["boss_item"]["title"] == "Boss"

@pytest.mark.asyncio
async def test_ollama_teach_ai_chat_response(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")

    feynman_json = {
        "ai_reply": "That makes so much sense now!",
        "is_completed": True,
        "mastery_rating": 95,
        "clarity_feedback": "Excellent explanation."
    }

    mock_resp = MagicMock()
    mock_resp.json.return_value = {"response": json.dumps(feynman_json)}

    mock_client = AsyncMock()
    mock_client.post.return_value = mock_resp

    class MockClientContext:
        async def __aenter__(self):
            return mock_client

        async def __aexit__(self, *args):
            pass

    with patch("httpx.AsyncClient", return_value=MockClientContext()):
        res = await generate_teach_ai_chat_response(
            concept_topic="Pythagorean Theorem",
            ai_student_persona="Curious Beginner",
            chat_history=[{"role": "user", "content": "a^2 + b^2 = c^2"}],
            learner_message="The squares of two legs equal the square of the hypotenuse."
        )
        assert res["is_completed"] is True
        assert res["mastery_rating"] == 95
