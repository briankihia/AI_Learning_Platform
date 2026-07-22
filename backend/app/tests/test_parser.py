import pytest
from app.services.parser import (
    split_questions_locally,
    extract_answer_key,
    parse_questions_locally,
    parse_questions_from_text
)

def test_split_questions_locally():
    text = (
        "Calculus Worksheet\n"
        "1. Solve 2x + 5 = 15.\n"
        "This is some extra info about question 1.\n"
        "Q2) Find the derivative of x^2.\n"
        "Question 3: Calculate the integral of 1/x dx."
    )
    questions = split_questions_locally(text)
    assert len(questions) == 3
    assert questions[0].startswith("1. Solve 2x + 5 = 15.")
    assert "extra info" in questions[0]
    assert questions[1].startswith("Q2) Find the derivative of x^2.")
    assert questions[2].startswith("Question 3: Calculate the integral of 1/x dx.")

def test_extract_answer_key():
    text = (
        "Questions...\n"
        "Answer Key:\n"
        "1. A\n"
        "2) 5\n"
        "3: B"
    )
    ans_map = extract_answer_key(text)
    assert ans_map == {1: "A", 2: "5", 3: "B"}

def test_parse_questions_locally_auto():
    text = (
        "Worksheet\n"
        "1. What is 2 + 2?\n"
        "A) 3\n"
        "B) 4\n"
        "2. Solve 3x = 9.\n"
        "Answer Key:\n"
        "1. B\n"
        "2. 3"
    )
    questions = parse_questions_locally(text, "AUTO")
    assert len(questions) == 2
    assert questions[0]["question_text"] == "What is 2 + 2?\nA) 3\nB) 4"
    assert questions[0]["correct_answer"] == "B"
    assert questions[0]["has_choices"] is True
    
    assert questions[1]["question_text"] == "Solve 3x = 9."
    assert questions[1]["correct_answer"] == "3"
    assert questions[1]["has_choices"] is False

def test_parse_questions_locally_filtered():
    text = (
        "Worksheet\n"
        "1. What is 2 + 2?\n"
        "A) 3\n"
        "B) 4\n"
        "2. Solve 3x = 9."
    )
    # Filter for multiple choice only
    mc_questions = parse_questions_locally(text, "MULTIPLE_CHOICE")
    assert len(mc_questions) == 1
    assert mc_questions[0]["question_text"].startswith("What is 2 + 2?")

@pytest.mark.asyncio
async def test_parse_questions_from_text_mock():
    text = (
        "Worksheet\n"
        "1. Solve 2x = 10.\n"
        "Answer Key:\n"
        "1. 5"
    )
    # Under mock key settings it should return the ExtractedQuestionsList
    res = await parse_questions_from_text(text, "AUTO")
    assert len(res.questions) == 1
    assert res.questions[0].question_text == "Solve 2x = 10."
    assert res.questions[0].correct_answer == "5"

@pytest.mark.asyncio
async def test_evaluate_answer_with_ai_mock():
    from app.services.ai_engine import evaluate_answer_with_ai
    
    # 1. Test standard match
    assert await evaluate_answer_with_ai("What is 2+2?", "4", "4") is True
    
    # 2. Test equivalent match in mock mode (e.g. contains correct answer)
    assert await evaluate_answer_with_ai("Solve 2x = 10", "5", "x = 5") is True
    assert await evaluate_answer_with_ai("Solve 2x = 10", "5", "6") is False
    
    # 3. Test empty answer key grading (any non-empty response correct in mock)
    assert await evaluate_answer_with_ai("Explain photosynthesis.", "", "Plants use sunlight to make food.") is True
    assert await evaluate_answer_with_ai("Explain photosynthesis.", "", "") is False
