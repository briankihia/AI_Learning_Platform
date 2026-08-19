import re
from decimal import Decimal
import google.generativeai as genai
from google.generativeai.types import GenerationConfig
from typing import List, Dict, Any, AsyncGenerator
from app.config import settings

# Gemini 2.5 Flash Rates: $0.075 / 1M input tokens, $0.30 / 1M output tokens
INPUT_COST_PER_TOKEN = Decimal("0.000000075")
OUTPUT_COST_PER_TOKEN = Decimal("0.000000300")

THOUGHT_REGEX = re.compile(r"<?thought\s*>.*?</thought\s*>", re.DOTALL | re.IGNORECASE)
UNCLOSED_THOUGHT_REGEX = re.compile(r"^\s*<?thought\s*>.*", re.DOTALL | re.IGNORECASE)

def strip_thought_blocks(text: str) -> str:
    """
    Strips out <thought>...</thought> or thought>...</thought> blocks from response text.
    Also handles unclosed thought blocks if the response was cut off.
    """
    if not text:
        return ""
    cleaned = THOUGHT_REGEX.sub("", text)
    cleaned = UNCLOSED_THOUGHT_REGEX.sub("", cleaned)
    return cleaned.strip()


def estimate_and_calculate_cost(prompt_text: str, response_text: str) -> tuple[Decimal, int]:
    """
    Calculates estimated API cost in USD and raw token count for a request & response pair.
    """
    prompt_tokens = max(1, len(prompt_text) // 4)
    response_tokens = max(1, len(response_text) // 4)
    total_tokens = prompt_tokens + response_tokens
    
    cost_usd = (Decimal(prompt_tokens) * INPUT_COST_PER_TOKEN) + (Decimal(response_tokens) * OUTPUT_COST_PER_TOKEN)
    return cost_usd, total_tokens

# Configure Gemini Client if a real key is provided
if settings.GEMINI_API_KEY and not settings.GEMINI_API_KEY.startswith("mock"):
    genai.configure(api_key=settings.GEMINI_API_KEY)

def get_safe_response_text(response: Any) -> str:
    """
    Safely extracts text from a Gemini response object or streaming chunk.
    Handles finish_reason: 1 (STOP) with multi-part content, thought blocks,
    or empty .text quick accessors.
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

def get_socratic_system_prompt(
    question_text: str,
    correct_answer: str,
    step_by_step_solution: List[str],
    rigor: str
) -> str:
    solution_str = "\n".join(f"Step {i+1}: {step}" for i, step in enumerate(step_by_step_solution))
    
    prompt = f"""You are an expert Socratic Tutor. Your goal is to guide the student to discover the correct solution themselves without ever giving it away.

Here is the problem details:
[QUESTION]
{question_text}

[CORRECT ANSWER]
{correct_answer}

[STEP-BY-STEP SOLUTION]
{solution_str}

CRITICAL SOCRATIC OPERATION WORKFLOW:
You MUST start your response by performing a silent diagnostic evaluation inside `<thought>...</thought>` tags:
<thought>
- Current Step: [Identify which step of the solution the student is currently attempting or just completed]
- Student Error: [Briefly diagnose any mathematical/conceptual mistake in the student's last message]
- Tutoring Strategy: [Plan a tiny hint or question to guide them to the next step without giving the answer]
</thought>
[Your warm, engaging Socratic response to the student here. Keep it to 1-3 sentences.]

CRITICAL RULES:
1. NEVER reveal the correct answer directly under any circumstances. Even if the student explicitly asks for it, refuse gently and redirect them.
2. The student only sees the text outside of the `<thought>` block. Do not refer to the `<thought>` block in your response.
3. Keep your Socratic response warm, supportive, and highly engaging. Ask only one question at a time.
"""
    if rigor == "STRICT":
        prompt += "\nRIGOR LEVEL: STRICT. Do not accept hand-wavy explanations or skipped steps. Point out even minor notation errors or logical gaps and ask the student to explain their process step-by-step with mathematical precision."
    elif rigor == "LENIENT":
        prompt += "\nRIGOR LEVEL: LENIENT. Focus on high-level understanding. If the student gets the core concept right, encourage them and guide them gently to complete the final calculation without being overly pedantic about minor intermediate step details."
    else:  # COACHING
        prompt += "\nRIGOR LEVEL: COACHING (Balanced). Support the student with constructive feedback. Congratulate them on what they did right, isolate their specific deviation, and prompt them to think about how to correct that specific error."
        
    return prompt

async def stream_socratic_response(
    question_text: str,
    correct_answer: str,
    step_by_step_solution: List[str],
    chat_history: List[Dict[str, Any]],
    rigor: str
) -> AsyncGenerator[str, None]:
    """
    Asynchronously streams Socratic guidance to the student using Google Gemini.
    """
    if settings.GEMINI_API_KEY == "mock-key-for-testing" or settings.GEMINI_API_KEY.startswith("mock"):
        # Mock streaming for testing/dev environments
        mock_chunks = [
            "Hello! ",
            "I noticed you made a step in the right direction. ",
            "Could you look at how you expanded the equation? ",
            "What happens to the sign when you move it to the other side?"
        ]
        import asyncio
        for chunk in mock_chunks:
            await asyncio.sleep(0.05)
            yield chunk
        return

    system_prompt = get_socratic_system_prompt(question_text, correct_answer, step_by_step_solution, rigor)
    
    # Map messages format to Gemini contents: role mapping (user -> user, assistant -> model)
    contents = []
    for msg in chat_history:
        role = "user" if msg["role"] == "user" else "model"
        contents.append({"role": role, "parts": [msg["content"]]})
        
    try:
        model = genai.GenerativeModel(
            model_name=settings.GEMINI_MODEL,
            system_instruction=system_prompt
        )
        
        response_stream = await model.generate_content_async(
            contents=contents,
            generation_config=GenerationConfig(
                max_output_tokens=250,
                temperature=0.3
            ),
            stream=True
        )
        
        in_thought = False
        buffer = ""
        
        async for chunk in response_stream:
            content = get_safe_response_text(chunk)
            if not content:
                continue
            buffer += content
            
            while buffer:
                if not in_thought:
                    match_open = re.search(r"<?thought\s*>", buffer, re.IGNORECASE)
                    if match_open:
                        start_idx = match_open.start()
                        if start_idx > 0:
                            yield buffer[:start_idx]
                        buffer = buffer[match_open.end():]
                        in_thought = True
                    else:
                        partial_match = re.search(r"(<|<?[tT][hH]?[oO]?[uU]?[gG]?[hH]?[tT]?>?)$", buffer)
                        if partial_match:
                            hold_len = len(partial_match.group(1))
                            safe_to_yield = buffer[:-hold_len]
                            buffer = buffer[-hold_len:]
                            if safe_to_yield:
                                yield safe_to_yield
                            break
                        else:
                            yield buffer
                            buffer = ""
                
                if in_thought:
                    match_close = re.search(r"</thought\s*>", buffer, re.IGNORECASE)
                    if match_close:
                        buffer = buffer[match_close.end():].lstrip("\r\n")
                        in_thought = False
                    else:
                        break
                        
        if buffer and not in_thought:
            yield buffer
            
    except Exception as e:
        yield f"Error calling AI engine: {str(e)}"

async def evaluate_answer_with_ai(question_text: str, correct_answer: str, student_answer: str) -> bool:
    """
    Uses Gemini to evaluate if the student's answer is equivalent to the correct answer,
    or grades it against the question statement directly if no correct answer is set.
    """
    if settings.GEMINI_API_KEY == "mock-key-for-testing" or settings.GEMINI_API_KEY.startswith("mock"):
        # For mock/testing: check if the student's answer contains the correct answer
        if not correct_answer.strip():
            # If blank, mark as correct if student has any reasonable response for tests
            return student_answer.strip() != ""
        return correct_answer.strip().lower() in student_answer.lower()

    if not correct_answer.strip():
        prompt = (
            f"Question: {question_text}\n"
            f"Student's Answer: {student_answer}\n\n"
            f"Determine if the student's answer is correct based on the question statement. "
            f"Respond with exactly one word: 'CORRECT' or 'INCORRECT'."
        )
    else:
        prompt = (
            f"Question: {question_text}\n"
            f"Correct Answer: {correct_answer}\n"
            f"Student's Answer: {student_answer}\n\n"
            f"Determine if the student's answer is equivalent/correct. "
            f"For example, 'x=5' is correct if the answer is '5', '1/2' is correct if the answer is '0.5'. "
            f"Respond with exactly one word: 'CORRECT' or 'INCORRECT'."
        )
        
    try:
        model = genai.GenerativeModel(settings.GEMINI_MODEL)
        response = await model.generate_content_async(prompt)
        text = get_safe_response_text(response).strip().upper()
        return "CORRECT" in text and "INCORRECT" not in text
    except Exception:
        # Fallback to string matching
        return False
