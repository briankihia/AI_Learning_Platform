from io import BytesIO
import re
from typing import List, Any
from pydantic import BaseModel, Field
from pypdf import PdfReader
import google.generativeai as genai
from app.config import settings

def get_safe_response_text(response: Any) -> str:
    """
    Safely extracts text from a Gemini response object.
    Handles finish_reason: 1 (STOP) with multi-part content or empty .text quick accessors.
    """
    if not response:
        return ""
    try:
        if hasattr(response, "text") and response.text:
            return response.text
    except Exception:
        pass

    try:
        if hasattr(response, "candidates") and response.candidates:
            candidate = response.candidates[0]
            if hasattr(candidate, "content") and hasattr(candidate.content, "parts"):
                parts_text = [p.text for p in candidate.content.parts if hasattr(p, "text") and p.text]
                if parts_text:
                    return "".join(parts_text)
    except Exception:
        pass

    try:
        if hasattr(response, "parts") and response.parts:
            parts_text = [p.text for p in response.parts if hasattr(p, "text") and p.text]
            if parts_text:
                return "".join(parts_text)
    except Exception:
        pass

    return ""

# Configure Gemini Client if a real key is provided
if settings.GEMINI_API_KEY and not settings.GEMINI_API_KEY.startswith("mock"):
    genai.configure(api_key=settings.GEMINI_API_KEY)

# Pydantic Schemas for Structured Outputs
class ExtractedQuestion(BaseModel):
    question_text: str = Field(description="The mathematical or textual question statement")
    correct_answer: str = Field(description="The correct final answer")
    steps: List[str] = Field(description="List of chronological steps showing how to solve the question")

class ExtractedQuestionsList(BaseModel):
    questions: List[ExtractedQuestion]

def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """
    Extracts text from binary PDF data using pypdf.
    """
    reader = PdfReader(BytesIO(pdf_bytes))
    text = ""
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text += page_text + "\n"
    return text

def extract_answer_key(text: str) -> dict:
    """
    Scans the end of text to extract answer key mappings (e.g. 1. A, 2. B or 1) 5).
    """
    marker_pattern = r'(?i)(?:answer\s*key|answers|solutions|correct\s*responses)\b'
    markers = list(re.finditer(marker_pattern, text))
    if not markers:
        return {}
        
    last_marker = markers[-1]
    answers_text = text[last_marker.end():]
    
    # Match numbers and their corresponding answer (alphanumeric or single words)
    ans_pattern = r'\b(\d+)[\.\)\:]\s*([A-Ea-e]|\b\d+\b|\S+)'
    matches = re.findall(ans_pattern, answers_text)
    
    answer_map = {}
    for q_num, ans in matches:
        try:
            answer_map[int(q_num)] = ans.strip()
        except ValueError:
            continue
            
    return answer_map

def split_questions_locally(text: str) -> List[str]:
    """
    Split text into individual question blocks based on numbered list patterns.
    """
    pattern = r'(?:\r?\n|^)\s*(?:(?:Q|Question|q|question)\s*)?(\d+)[\.\)\:]\s+'
    matches = list(re.finditer(pattern, text))
    
    if not matches:
        return []
        
    questions = []
    for i in range(len(matches)):
        start = matches[i].start()
        end = matches[i+1].start() if i + 1 < len(matches) else len(text)
        
        q_block = text[start:end].strip()
        if q_block:
            questions.append(q_block)
            
    return questions

def parse_questions_locally(text: str, question_type: str = "AUTO") -> List[dict]:
    """
    Heuristically parses questions and answers locally using regex.
    """
    answer_map = extract_answer_key(text)
    
    # Remove answer key section to avoid treating it as questions
    marker_pattern = r'(?i)(?:answer\s*key|answers|solutions|correct\s*responses)\b'
    markers = list(re.finditer(marker_pattern, text))
    if markers:
        questions_text = text[:markers[-1].start()]
    else:
        questions_text = text
        
    raw_questions = split_questions_locally(questions_text)
    if not raw_questions:
        return []
        
    parsed_questions = []
    for i, q in enumerate(raw_questions, 1):
        cleaned_q = re.sub(r'^\s*(?:(?:Q|Question|q|question)\s*)?\d+[\.\)\:]\s*', '', q).strip()
        if not cleaned_q:
            continue
            
        # Check if it has multiple choice options (like A. or (B))
        has_choices = bool(re.search(r'\b[A-Ea-e][\.\)]\s+', cleaned_q)) or bool(re.search(r'\([A-Ea-e]\)\s+', cleaned_q))
        
        if question_type == "OPEN_ENDED" and has_choices:
            pass
        elif question_type == "MULTIPLE_CHOICE" and not has_choices:
            continue
            
        correct_answer = answer_map.get(i, "")
        
        parsed_questions.append({
            "question_text": cleaned_q,
            "correct_answer": correct_answer,
            "has_choices": has_choices
        })
        
    return parsed_questions

async def parse_questions_from_text(text: str, question_type: str = "AUTO") -> ExtractedQuestionsList:
    """
    Leverages Google Gemini's Structured Outputs to parse questions and steps. 
    Uses local heuristic preprocessing to minimize token counts.
    """
    local_questions = parse_questions_locally(text, question_type)
    
    if local_questions:
        formatted_list = []
        for i, q in enumerate(local_questions, 1):
            ans_str = f" (Correct Answer: {q['correct_answer']})" if q['correct_answer'] else ""
            formatted_list.append(f"Question #{i}: {q['question_text']}{ans_str}")
            
        compact_text = "\n\n".join(formatted_list)
        
        if settings.GEMINI_API_KEY == "mock-key-for-testing" or settings.GEMINI_API_KEY.startswith("mock"):
            return ExtractedQuestionsList(
                questions=[
                    ExtractedQuestion(
                        question_text=q["question_text"],
                        correct_answer=q["correct_answer"] or "5",
                        steps=[
                            "Step 1: Simplify locally extracted terms",
                            "Step 2: Solve to find final result"
                        ]
                    )
                    for q in local_questions
                ]
            )

        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            generation_config={
                "response_mime_type": "application/json",
                "response_schema": ExtractedQuestionsList,
                "temperature": 0.1
            }
        )
        
        prompt = (
            f"You are a professional educational parser. You are given a clean list of questions extracted from a worksheet. "
            f"Extract and solve each question into the structured format. "
            f"For each question:\n"
            f"1. Generate a correct final answer. If a correct answer is already provided in the input (e.g. 'Correct Answer: X'), verify it and use it. "
            f"If the setting is 'MULTIPLE_CHOICE', format the correct answer as the choice label (e.g., 'A' or 'B' or choice text).\n"
            f"2. Generate a pedagogical step-by-step solution showing how to solve the question.\n"
            f"3. Do not modify the question text. Keep it exactly as provided.\n\n"
            f"Questions list:\n{compact_text}"
        )
        
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        return ExtractedQuestionsList.model_validate_json(json_text)

    else:
        # Fallback to parsing full raw text via LLM
        if settings.GEMINI_API_KEY == "mock-key-for-testing" or settings.GEMINI_API_KEY.startswith("mock"):
            return ExtractedQuestionsList(
                questions=[
                    ExtractedQuestion(
                        question_text="Solve for x: 2x + 5 = 15",
                        correct_answer="5",
                        steps=[
                            "Subtract 5 from both sides: 2x = 10",
                            "Divide by 2: x = 5"
                        ]
                    )
                ]
            )

        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            generation_config={
                "response_mime_type": "application/json",
                "response_schema": ExtractedQuestionsList,
                "temperature": 0.1
            }
        )
        
        prompt = (
            f"You are a professional educational parser. Extract questions, final correct answers, and step-by-step solutions from the text. "
            f"Filter the questions based on the desired format: {question_type}. "
            f"If 'MULTIPLE_CHOICE', only extract questions that have choice options (A, B, C, D) and make the correct answer represent the correct choice letter/text. "
            f"If 'OPEN_ENDED', extract open-ended/math questions.\n\n"
            f"Source Text:\n{text}"
        )

        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        return ExtractedQuestionsList.model_validate_json(json_text)
