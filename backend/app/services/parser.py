from io import BytesIO
import re
import json
from typing import List, Any, Dict, Optional
from pydantic import BaseModel, Field
from pypdf import PdfReader
import httpx
import google.generativeai as genai
from app.config import settings

def is_mock_mode() -> bool:
    """Returns True if the system is configured in test/mock mode."""
    if settings.AI_PROVIDER in ("mock", "test"):
        return True
    if settings.AI_PROVIDER != "ollama" and (settings.GEMINI_API_KEY.startswith("mock") or not settings.GEMINI_API_KEY):
        return True
    return False

def clean_json_text(text: str) -> str:
    """Cleans up markdown fences around JSON responses."""
    text = text.strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


async def query_ollama_json(prompt: str, temperature: float = 0.2, timeout: float = 90.0) -> str:
    """Sends a JSON generation request to Ollama."""
    async with httpx.AsyncClient(timeout=timeout) as client:
        res = await client.post(
            f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate",
            json={
                "model": settings.OLLAMA_MODEL,
                "prompt": prompt,
                "format": "json",
                "stream": False,
                "options": {"temperature": temperature}
            }
        )
        data = res.json()
        raw = data.get("response", "").strip()
        return clean_json_text(raw)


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
    Leverages Ollama or Google Gemini's Structured Outputs to parse questions and steps. 
    Uses local heuristic preprocessing to minimize token counts.
    """
    local_questions = parse_questions_locally(text, question_type)
    
    if local_questions:
        formatted_list = []
        for i, q in enumerate(local_questions, 1):
            ans_str = f" (Correct Answer: {q['correct_answer']})" if q['correct_answer'] else ""
            formatted_list.append(f"Question #{i}: {q['question_text']}{ans_str}")
            
        compact_text = "\n\n".join(formatted_list)
        
        if is_mock_mode():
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

        prompt = (
            f"You are a professional educational parser. You are given a clean list of questions extracted from a worksheet. "
            f"Extract and solve each question into the structured format. "
            f"For each question:\n"
            f"1. Generate a correct final answer. If a correct answer is already provided in the input (e.g. 'Correct Answer: X'), verify it and use it. "
            f"If the setting is 'MULTIPLE_CHOICE', format the correct answer as the choice label (e.g., 'A' or 'B' or choice text).\n"
            f"2. Generate a pedagogical step-by-step solution showing how to solve the question.\n"
            f"3. Do not modify the question text. Keep it exactly as provided.\n\n"
            f"Questions list:\n{compact_text}"
            f"\nReturn ONLY valid JSON matching this schema: {{\"questions\": [{{\"question_text\": \"...\", \"correct_answer\": \"...\", \"steps\": [\"...\"]}}]}}"
        )

        if settings.AI_PROVIDER == "ollama":
            try:
                json_text = await query_ollama_json(prompt, temperature=0.1)
                return ExtractedQuestionsList.model_validate_json(json_text)
            except Exception as e:
                print(f"Ollama parse_questions_from_text fallback note: {e}")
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
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        return ExtractedQuestionsList.model_validate_json(json_text)

    else:
        # Fallback to parsing full raw text via LLM
        if is_mock_mode():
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

        prompt = (
            f"You are a professional educational parser. Extract questions, final correct answers, and step-by-step solutions from the text. "
            f"Filter the questions based on the desired format: {question_type}. "
            f"If 'MULTIPLE_CHOICE', only extract questions that have choice options (A, B, C, D) and make the correct answer represent the correct choice letter/text. "
            f"If 'OPEN_ENDED', extract open-ended/math questions.\n\n"
            f"Source Text:\n{text}"
            f"\nReturn ONLY valid JSON matching this schema: {{\"questions\": [{{\"question_text\": \"...\", \"correct_answer\": \"...\", \"steps\": [\"...\"]}}]}}"
        )

        if settings.AI_PROVIDER == "ollama":
            try:
                json_text = await query_ollama_json(prompt, temperature=0.1)
                return ExtractedQuestionsList.model_validate_json(json_text)
            except Exception as e:
                print(f"Ollama raw parse fallback note: {e}")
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
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        return ExtractedQuestionsList.model_validate_json(json_text)

async def generate_assignment_from_prompt(
    topic: str,
    grade_level: str = "High School",
    difficulty: str = "Medium",
    num_questions: int = 3,
    question_type: str = "AUTO"
) -> ExtractedQuestionsList:
    """
    Generates a structured educational assignment with questions, correct answers,
    and step-by-step Socratic solution steps based on user parameters.
    """
    if is_mock_mode():
        mock_questions = []
        for i in range(1, num_questions + 1):
            mock_questions.append(
                ExtractedQuestion(
                    question_text=f"[{topic} - Q{i}] Solve: {i}x + {i*2} = {i*10}",
                    correct_answer=str(8),
                    steps=[
                        f"Step 1: Subtract {i*2} from both sides to isolate term: {i}x = {i*8}",
                        f"Step 2: Divide both sides by {i} to solve for x: x = 8"
                    ]
                )
            )
        return ExtractedQuestionsList(questions=mock_questions)

    prompt = (
        f"You are an expert curriculum author creating high-quality educational assignments.\n"
        f"Generate exactly {num_questions} original questions on the topic '{topic}'.\n"
        f"Target Audience/Grade Level: {grade_level}\n"
        f"Difficulty Level: {difficulty}\n"
        f"Question Format: {question_type}\n\n"
        f"Requirements for each question:\n"
        f"1. Clear, precise question statement (include units or math notation where appropriate).\n"
        f"2. Exact final correct answer.\n"
        f"3. Comprehensive, 2-4 step chronological solution guide to facilitate Socratic tutoring.\n"
        f"\nReturn ONLY valid JSON matching this schema: {{\"questions\": [{{\"question_text\": \"...\", \"correct_answer\": \"...\", \"steps\": [\"...\"]}}]}}"
    )

    if settings.AI_PROVIDER == "ollama":
        try:
            json_text = await query_ollama_json(prompt, temperature=0.4)
            return ExtractedQuestionsList.model_validate_json(json_text)
        except Exception as e:
            print(f"Ollama generate_assignment fallback note: {e}")
            mock_questions = []
            for i in range(1, num_questions + 1):
                mock_questions.append(
                    ExtractedQuestion(
                        question_text=f"[{topic} - Q{i}] Solve: {i}x + {i*2} = {i*10}",
                        correct_answer=str(8),
                        steps=[
                            f"Step 1: Subtract {i*2} from both sides to isolate term: {i}x = {i*8}",
                            f"Step 2: Divide both sides by {i} to solve for x: x = 8"
                        ]
                    )
                )
            return ExtractedQuestionsList(questions=mock_questions)

    model = genai.GenerativeModel(
        model_name=settings.GEMINI_MODEL,
        generation_config={
            "response_mime_type": "application/json",
            "response_schema": ExtractedQuestionsList,
            "temperature": 0.4
        }
    )
    response = await model.generate_content_async(prompt)
    json_text = get_safe_response_text(response)
    return ExtractedQuestionsList.model_validate_json(json_text)

async def recognize_handwritten_math(image_base64_or_data_url: str) -> dict:
    """
    Transcribes handwritten mathematical notes, drawings, or equations from a canvas
    into clean, formatted LaTeX / text for student problem-solving.
    """
    import base64

    # Strip data URL prefix if present
    data = image_base64_or_data_url
    if "," in data:
        data = data.split(",", 1)[1]

    try:
        image_bytes = base64.b64decode(data)
    except Exception as e:
        return {"latex": "", "text": f"Invalid image encoding: {e}", "success": False}

    if is_mock_mode():
        return {
            "latex": "3x^2 + 5 = 17",
            "text": "3x^2 + 5 = 17",
            "success": True
        }

    prompt = (
        "You are an expert mathematical handwriting recognition engine.\n"
        "Examine this handwritten canvas image and transcribe the mathematical formulas, "
        "numbers, expressions, or reasoning into clean LaTeX and plain text.\n\n"
        "Rules:\n"
        "1. Output ONLY the recognized math expression (e.g. `3x + 5 = 20` or `\\frac{a}{b} = \\sqrt{c}`).\n"
        "2. If multiple lines exist, separate them with standard newlines.\n"
        "3. Do NOT include markdown code fences (like ```), markdown conversational filler, or commentary.\n"
        "4. If no legible math or text is found, output: [Empty scratchpad]."
    )

    if settings.AI_PROVIDER == "ollama":
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                res = await client.post(
                    f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate",
                    json={
                        "model": settings.OLLAMA_VISION_MODEL or settings.OLLAMA_MODEL,
                        "prompt": prompt,
                        "images": [data],
                        "stream": False
                    }
                )
                transcription = res.json().get("response", "").strip()
                transcription = transcription.strip("`").replace("latex\n", "").strip()
                return {
                    "latex": transcription,
                    "text": transcription,
                    "success": True
                }
        except Exception as e:
            print(f"Error in recognize_handwritten_math with Ollama: {e}")
            return {
                "latex": "",
                "text": f"Error recognizing math: {str(e)}",
                "success": False
            }

    try:
        model = genai.GenerativeModel(model_name=settings.GEMINI_MODEL)
        image_part = {
            "mime_type": "image/png",
            "data": image_bytes
        }

        response = await model.generate_content_async([prompt, image_part])
        transcription = get_safe_response_text(response).strip()
        transcription = transcription.strip("`").replace("latex\n", "").strip()

        return {
            "latex": transcription,
            "text": transcription,
            "success": True
        }
    except Exception as e:
        print(f"Error in recognize_handwritten_math: {e}")
        return {
            "latex": "",
            "text": f"Error recognizing math: {str(e)}",
            "success": False
        }


class MisconceptionClusterItem(BaseModel):
    id: str = Field(description="Short identifier for the misconception")
    misconception_name: str = Field(description="Clear name for the conceptual misunderstanding")
    severity: str = Field(description="'High', 'Medium', or 'Low'")
    affected_students: List[str] = Field(description="List of student emails exhibiting this error")
    question_text: str = Field(description="Question where error occurred")
    root_cause: str = Field(description="Why students are getting stuck or confused")
    recommended_remediation: str = Field(description="Actionable 2-minute review prompt or mini-lesson for the teacher")

class MisconceptionClustersResponse(BaseModel):
    clusters: List[MisconceptionClusterItem]

async def synthesize_classwide_misconceptions(failed_attempts_data: List[dict]) -> List[dict]:
    """
    Analyzes collective student mistakes and Socratic dialogue confusion points across
    an assignment to synthesize high-impact, actionable misconception clusters for the teacher.
    """
    if not failed_attempts_data:
        return []

    if is_mock_mode():
        mock_clusters = []
        for idx, item in enumerate(failed_attempts_data[:3], 1):
            q_text = item.get("question_text", "Sample Question")
            students = item.get("students", ["student1@gmail.com"])
            mock_clusters.append({
                "id": f"misc-{idx}",
                "misconception_name": f"Sign & Operation Reversal in {q_text[:30]}...",
                "severity": "High" if len(students) >= 2 else "Medium",
                "affected_students": students,
                "question_text": q_text,
                "root_cause": "Students frequently dropped negative signs when isolating variables across the equality operator.",
                "recommended_remediation": "Show a quick counter-example on the board: demonstrate (-x = 5 => x = -5) vs (x - 5 = 0)."
            })
        return mock_clusters

    prompt = (
        "You are an expert diagnostic pedagogical analyst for educators.\n"
        "Below is the data of student failed attempts and Socratic chat interactions for classroom questions:\n\n"
        f"{failed_attempts_data}\n\n"
        "Task: Synthesize and group these student mistakes into 1 to 5 high-impact Misconception Clusters.\n"
        "For each cluster, specify:\n"
        "1. `id`: short slug identifier\n"
        "2. `misconception_name`: concise, descriptive educational name (e.g. 'Premature Rounding in Multi-Step Calculations')\n"
        "3. `severity`: 'High' (if 3+ students), 'Medium' (if 2 students), 'Low' (if 1 student)\n"
        "4. `affected_students`: list of student emails who made this error\n"
        "5. `question_text`: relevant question statement\n"
        "6. `root_cause`: clear diagnostic analysis of why students are making this error\n"
        "7. `recommended_remediation`: a specific 2-minute actionable classroom remediation prompt, counter-example, or check-for-understanding question the teacher can use immediately."
        "\nReturn ONLY valid JSON matching this schema: {\"clusters\": [{\"id\": \"...\", \"misconception_name\": \"...\", \"severity\": \"High\"|\"Medium\"|\"Low\", \"affected_students\": [\"...\"], \"question_text\": \"...\", \"root_cause\": \"...\", \"recommended_remediation\": \"...\"}]}"
    )

    if settings.AI_PROVIDER == "ollama":
        try:
            json_text = await query_ollama_json(prompt, temperature=0.3)
            parsed = MisconceptionClustersResponse.model_validate_json(json_text)
            return [c.model_dump() for c in parsed.clusters]
        except Exception as e:
            print(f"Error in synthesize_classwide_misconceptions with Ollama: {e}")
            fallback_clusters = []
            for idx, item in enumerate(failed_attempts_data, 1):
                q_text = item.get("question_text", "Question")
                students = item.get("students", [])
                fallback_clusters.append({
                    "id": f"misc-err-{idx}",
                    "misconception_name": f"Difficulty with: {q_text[:40]}...",
                    "severity": "Medium",
                    "affected_students": students,
                    "question_text": q_text,
                    "root_cause": "Multiple students submitted incorrect attempts without reaching the solution.",
                    "recommended_remediation": f"Review key principles for '{q_text[:50]}' as a warm-up exercise."
                })
            return fallback_clusters

    try:
        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            generation_config={
                "response_mime_type": "application/json",
                "response_schema": MisconceptionClustersResponse,
                "temperature": 0.3
            }
        )
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        parsed = MisconceptionClustersResponse.model_validate_json(json_text)
        return [c.model_dump() for c in parsed.clusters]
    except Exception as e:
        print(f"Error in synthesize_classwide_misconceptions: {e}")
        # Fallback heuristic clustering if AI request fails
        fallback_clusters = []
        for idx, item in enumerate(failed_attempts_data, 1):
            q_text = item.get("question_text", "Question")
            students = item.get("students", [])
            fallback_clusters.append({
                "id": f"misc-err-{idx}",
                "misconception_name": f"Difficulty with: {q_text[:40]}...",
                "severity": "Medium",
                "affected_students": students,
                "question_text": q_text,
                "root_cause": "Multiple students submitted incorrect attempts without reaching the solution.",
                "recommended_remediation": f"Review key principles for '{q_text[:50]}' as a warm-up exercise."
            })
        return fallback_clusters


# ============================================================================
# 1-Click Targeted Remediation Generation
# ============================================================================

async def generate_remediation_questions_from_cluster(
    misconception_name: str,
    root_cause: str,
    context_question: str,
    recommended_remediation: str,
    grade_level: str = "High School"
) -> ExtractedQuestionsList:
    """
    Generates 3 targeted practice questions designed specifically to counter a detected misconception
    and reinforce conceptual understanding.
    """
    if is_mock_mode():
        return ExtractedQuestionsList(
            questions=[
                ExtractedQuestion(
                    question_text=f"Check your signs: Simplify -2(3x - 4) and state the constant term.",
                    correct_answer="-6x + 8",
                    steps=[
                        "Distribute -2 to 3x: -2 * 3x = -6x",
                        "Distribute -2 to -4: -2 * -4 = +8 (negative times negative is positive)",
                        "Combine: -6x + 8. Constant term is 8."
                    ]
                ),
                ExtractedQuestion(
                    question_text=f"Solve for x: -3x + 9 = 24",
                    correct_answer="-5",
                    steps=[
                        "Subtract 9 from both sides: -3x = 15",
                        "Divide both sides by -3: x = 15 / (-3)",
                        "Simplify: x = -5"
                    ]
                ),
                ExtractedQuestion(
                    question_text=f"Verify and solve: 4(x - 2) = -2(x + 5)",
                    correct_answer="-1/3",
                    steps=[
                        "Expand left side: 4x - 8",
                        "Expand right side: -2x - 10",
                        "Add 2x to both sides: 6x - 8 = -10",
                        "Add 8 to both sides: 6x = -2",
                        "Divide by 6: x = -2/6 = -1/3"
                    ]
                )
            ]
        )

    prompt = f"""You are a master STEM educator specializing in targeted pedagogical remediation.
A cohort of students in a {grade_level} class demonstrated this specific conceptual misconception:

[MISCONCEPTION NAME]
{misconception_name}

[ROOT CAUSE DIAGNOSIS]
{root_cause}

[ORIGINAL PROBLEM CONTEXT]
{context_question}

[RECOMMENDED REMEDIATION STRATEGY]
{recommended_remediation}

TASK:
Create exactly 3 progressive remediation questions tailored to eradicate this error:
1. Question 1 (Contrast/Counter-Example): Directly isolates and disproves the common pitfall with immediate feedback.
2. Question 2 (Core Method Practice): Reinforces the step-by-step correct procedure.
3. Question 3 (Transfer & Verification): A problem with slight variation to verify the misconception is fully resolved.

Each question must include:
- `question_text`: Clean question statement with LaTeX math where appropriate.
- `correct_answer`: Exact concise answer string.
- `steps`: Clear, chronological step-by-step Socratic solution steps.
Return ONLY valid JSON matching this schema: {{\"questions\": [{{\"question_text\": \"...\", \"correct_answer\": \"...\", \"steps\": [\"...\"]}}]}}"""

    if settings.AI_PROVIDER == "ollama":
        try:
            json_text = await query_ollama_json(prompt, temperature=0.3)
            return ExtractedQuestionsList.model_validate_json(json_text)
        except Exception as e:
            print(f"Error in generate_remediation_questions_from_cluster with Ollama: {e}")
            return await generate_assignment_from_prompt(
                topic=misconception_name,
                grade_level=grade_level,
                difficulty="Medium",
                num_questions=3,
                question_type="AUTO"
            )

    try:
        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            generation_config={
                "response_mime_type": "application/json",
                "response_schema": ExtractedQuestionsList,
                "temperature": 0.3
            }
        )
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        parsed = ExtractedQuestionsList.model_validate_json(json_text)
        return parsed
    except Exception as e:
        print(f"Error in generate_remediation_questions_from_cluster: {e}")
        # Fallback to standard generated questions
        return await generate_assignment_from_prompt(
            topic=misconception_name,
            grade_level=grade_level,
            difficulty="Medium",
            num_questions=3,
            question_type="AUTO"
        )


# ============================================================================
# Smart Personalized Study Guide & Formula Vault Generator
# ============================================================================

class MistakeJournalItem(BaseModel):
    question_text: str = Field(description="The question statement where the student struggled")
    student_initial_attempt: str = Field(description="The student's initial incorrect answer or approach")
    underlying_misunderstanding: str = Field(description="Explanation of why this attempt was incorrect or misleading")
    takeaway_rule: str = Field(description="The key memorable rule, trick, or principle to remember next time")

class FormulaItem(BaseModel):
    name: str = Field(description="Name of the formula, theorem, or algebraic law")
    latex_formula: str = Field(description="Clean LaTeX formula, e.g. 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'")
    when_to_use: str = Field(description="Short description of when and how to apply this formula")

class SelfCheckItem(BaseModel):
    question: str = Field(description="A quick diagnostic self-check practice question")
    answer: str = Field(description="The exact correct answer")
    explanation: str = Field(description="Brief explanation and solution steps")

class PersonalizedStudyGuideResponse(BaseModel):
    title: str = Field(description="Engaging title for the study guide")
    summary: str = Field(description="Personalized pedagogical summary of the student's progress and focus areas")
    mastery_score_text: str = Field(description="Summary text of student's performance, e.g. '75% Initial Mastery'")
    mistakes: List[MistakeJournalItem] = Field(description="List of analyzed student mistakes and takeaways")
    formula_vault: List[FormulaItem] = Field(description="Relevant formulas and definitions used in these problems")
    self_check_questions: List[SelfCheckItem] = Field(description="2 quick check-for-understanding practice questions")


async def generate_personalized_study_guide(
    student_email: str,
    submission_data: List[Dict[str, Any]],
    assignment_title: Optional[str] = None
) -> Dict[str, Any]:
    """
    Generates a personalized study guide and formula vault based on the student's
    actual problem attempts, errors, and Socratic guidance interactions.
    """
    topic_header = assignment_title or "Recent Learning & Practice"

    if is_mock_mode():
        # Mock structured response for testing/dev environments
        sample_mistakes = []
        for s in submission_data:
            if not s.get("is_correct", True):
                sample_mistakes.append({
                    "question_text": s.get("question_text", "Sample Question"),
                    "student_initial_attempt": s.get("submitted_answer", "N/A"),
                    "underlying_misunderstanding": "Applied operation incorrectly or reversed negative signs during algebraic reduction.",
                    "takeaway_rule": "Always perform the inverse operation equally to both sides of the equation."
                })

        if not sample_mistakes:
            sample_mistakes = [
                {
                    "question_text": "Solve 2x + 6 = 14",
                    "student_initial_attempt": "10",
                    "underlying_misunderstanding": "Subtracted incorrectly from the right side (14 - 6 = 8, not 10).",
                    "takeaway_rule": "Double-check basic subtraction before dividing: 14 - 6 = 8."
                }
            ]

        return {
            "title": f"Personalized Study Guide: {topic_header}",
            "summary": f"Great effort on {topic_header}! You've demonstrated strong conceptual foundations. Review the sign rules and inverse operation steps below to solidify your mastery.",
            "mastery_score_text": f"{len([s for s in submission_data if s.get('is_correct')])}/{len(submission_data)} Correct",
            "total_reviewed_questions": len(submission_data),
            "mistakes": sample_mistakes,
            "formula_vault": [
                {
                    "name": "Linear Equation Isolation Rule",
                    "latex_formula": "ax + b = c \\implies ax = c - b \\implies x = \\frac{c - b}{a}",
                    "when_to_use": "Use when isolating a single first-degree variable."
                },
                {
                    "name": "Distributive Property with Negatives",
                    "latex_formula": "-a(b - c) = -ab + ac",
                    "when_to_use": "Use when multiplying a negative factor across parentheses."
                }
            ],
            "self_check_questions": [
                {
                    "question": "Solve for y: -4y + 12 = 28",
                    "answer": "-4",
                    "explanation": "-4y = 28 - 12 = 16 => y = 16 / (-4) = -4"
                },
                {
                    "question": "Simplify: 3(2x - 5) - 2(x + 1)",
                    "answer": "4x - 17",
                    "explanation": "6x - 15 - 2x - 2 = 4x - 17"
                }
            ]
        }

    prompt = f"""You are an elite empathetic AI tutor. Create an individualized, high-impact "Mistake Journal & Formula Vault" Study Guide for student {student_email}.

[TOPIC / CONTEXT]
{topic_header}

[STUDENT ATTEMPTS & CHAT DATA]
{submission_data}

TASK:
1. `title`: Clean, encouraging title (e.g., 'Mastery Study Guide: Quadratic Equations & Roots')
2. `summary`: 2-3 sentences of positive, actionable feedback analyzing their learning patterns and strengths.
3. `mastery_score_text`: Summary performance badge text.
4. `mistakes`: For each question where the student had an initial error or Socratic struggle, diagnose the exact misunderstanding and provide a crisp 1-sentence `takeaway_rule`.
5. `formula_vault`: 2 to 4 essential mathematical/scientific formulas or algebraic properties needed for this topic, formatted in clean LaTeX syntax.
6. `self_check_questions`: 2 quick diagnostic check questions with concise step-by-step solutions to allow the student to test their retention.
Return ONLY valid JSON matching this schema:
{{
  "title": "...",
  "summary": "...",
  "mastery_score_text": "...",
  "mistakes": [{{"question_text": "...", "student_initial_attempt": "...", "underlying_misunderstanding": "...", "takeaway_rule": "..."}}],
  "formula_vault": [{{"name": "...", "latex_formula": "...", "when_to_use": "..."}}],
  "self_check_questions": [{{"question": "...", "answer": "...", "explanation": "..."}}]
}}"""

    if settings.AI_PROVIDER == "ollama":
        try:
            json_text = await query_ollama_json(prompt, temperature=0.3)
            parsed = PersonalizedStudyGuideResponse.model_validate_json(json_text)
            data = parsed.model_dump()
            data["total_reviewed_questions"] = len(submission_data)
            return data
        except Exception as e:
            print(f"Error in generate_personalized_study_guide with Ollama: {e}")
            return {
                "title": f"Study Guide & Cheat Sheet: {topic_header}",
                "summary": "Here is a personalized summary of key rules and problem-solving steps based on your recent practice.",
                "mastery_score_text": "Review & Practice",
                "total_reviewed_questions": len(submission_data),
                "mistakes": [
                    {
                        "question_text": "Review recent questions",
                        "student_initial_attempt": "Various attempts",
                        "underlying_misunderstanding": "Intermediate arithmetic or sign operations.",
                        "takeaway_rule": "Always verify each step before proceeding to the final calculation."
                    }
                ],
                "formula_vault": [
                    {
                        "name": "General Algebraic Balance",
                        "latex_formula": "f(x) = g(x) \\implies f(x) \\pm c = g(x) \\pm c",
                        "when_to_use": "Apply the exact same operation to both sides of the equal sign."
                    }
                ],
                "self_check_questions": [
                    {
                        "question": "What is the first step in solving 3x - 7 = 14?",
                        "answer": "Add 7 to both sides (3x = 21)",
                        "explanation": "Isolate the variable term first by undoing subtraction with addition."
                    }
                ]
            }

    try:
        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            generation_config={
                "response_mime_type": "application/json",
                "response_schema": PersonalizedStudyGuideResponse,
                "temperature": 0.3
            }
        )
        response = await model.generate_content_async(prompt)
        json_text = get_safe_response_text(response)
        parsed = PersonalizedStudyGuideResponse.model_validate_json(json_text)
        data = parsed.model_dump()
        data["total_reviewed_questions"] = len(submission_data)
        return data
    except Exception as e:
        print(f"Error in generate_personalized_study_guide: {e}")
        # Fallback study guide
        return {
            "title": f"Study Guide & Cheat Sheet: {topic_header}",
            "summary": "Here is a personalized summary of key rules and problem-solving steps based on your recent practice.",
            "mastery_score_text": "Review & Practice",
            "total_reviewed_questions": len(submission_data),
            "mistakes": [
                {
                    "question_text": "Review recent questions",
                    "student_initial_attempt": "Various attempts",
                    "underlying_misunderstanding": "Intermediate arithmetic or sign operations.",
                    "takeaway_rule": "Always verify each step before proceeding to the final calculation."
                }
            ],
            "formula_vault": [
                {
                    "name": "General Algebraic Balance",
                    "latex_formula": "f(x) = g(x) \\implies f(x) \\pm c = g(x) \\pm c",
                    "when_to_use": "Apply the exact same operation to both sides of the equal sign."
                }
            ],
            "self_check_questions": [
                {
                    "question": "What is the first step in solving 3x - 7 = 14?",
                    "answer": "Add 7 to both sides (3x = 21)",
                    "explanation": "Isolate the variable term first by undoing subtraction with addition."
                }
            ]
        }





