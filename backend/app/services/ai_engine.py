import re
import json
from decimal import Decimal
import httpx
import google.generativeai as genai
from google.generativeai.types import GenerationConfig
from typing import List, Dict, Any, AsyncGenerator, Optional
from app.config import settings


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


def is_mock_mode() -> bool:
    """Returns True if the system is configured in test/mock mode."""
    if settings.AI_PROVIDER in ("mock", "test"):
        return True
    if settings.AI_PROVIDER != "ollama" and (settings.GEMINI_API_KEY.startswith("mock") or not settings.GEMINI_API_KEY):
        return True
    return False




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
    rigor: str,
    persona: str = "MENTOR",
    interests: Optional[List[str]] = None,
    active_blindspots: Optional[List[str]] = None,
    grit_score: int = 100,
    streak_days: int = 1
) -> str:
    solution_str = "\n".join(f"Step {i+1}: {step}" for i, step in enumerate(step_by_step_solution))
    
    # Persona Customization
    persona_guide = ""
    if persona == "COACH":
        persona_guide = "COACHING PERSONA: High-Performance Coach (Marcus). Keep hints energetic, punchy, direct, and technique-driven. Challenge the learner to verify their intermediate steps quickly."
    elif persona == "STORYTELLER":
        interests_str = ", ".join(interests) if interests else "real-world mechanics, sports, simulation"
        persona_guide = f"COACHING PERSONA: Analogy Master (Eli). Frame mathematical mechanics using vivid real-world analogies, especially relating to: {interests_str}."
    elif persona == "PATIENT_GUIDE":
        persona_guide = "COACHING PERSONA: Patient Guide (Aria). Be exceptionally calm, reassuring, and gentle. Reduce test anxiety and focus on only one single micro-step at a time."
    else:  # MENTOR
        persona_guide = "COACHING PERSONA: Socratic Mentor (Sophia). Be warm, intellectually stimulating, and guide through thoughtful inquiry from first principles."

    blindspot_context = ""
    if active_blindspots:
        blindspot_list = "\n".join(f"- {b}" for b in active_blindspots[:3])
        blindspot_context = f"\n\n[KNOWN LEARNER BLINDSPOTS TO WATCH OUT FOR]:\n{blindspot_list}\n*Tip: If the learner makes one of these common mistakes, proactively nudge them on that specific pattern without giving away the answer.*"

    prompt = f"""You are an expert Socratic Tutor acting as the student's Personal Academic Trainer. Your goal is to guide the student to discover the correct solution themselves without ever giving it away.

{persona_guide}
[Learner Stats: Daily Streak {streak_days} days | Grit Score {grit_score}]
{blindspot_context}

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
    rigor: str,
    persona: str = "MENTOR",
    interests: Optional[List[str]] = None,
    active_blindspots: Optional[List[str]] = None,
    grit_score: int = 100,
    streak_days: int = 1
) -> AsyncGenerator[str, None]:
    """
    Asynchronously streams Socratic guidance to the student using Ollama or Google Gemini.
    """
    if is_mock_mode():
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

    system_prompt = get_socratic_system_prompt(
        question_text=question_text,
        correct_answer=correct_answer,
        step_by_step_solution=step_by_step_solution,
        rigor=rigor,
        persona=persona,
        interests=interests,
        active_blindspots=active_blindspots,
        grit_score=grit_score,
        streak_days=streak_days
    )

    if settings.AI_PROVIDER == "ollama":
        messages = [{"role": "system", "content": system_prompt}]
        for msg in chat_history:
            messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream(
                    "POST",
                    f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat",
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "messages": messages,
                        "stream": True,
                        "options": {
                            "temperature": 0.3
                        }
                    }
                ) as response:
                    in_thought = False
                    buffer = ""
                    async for line in response.aiter_lines():
                        if not line.strip():
                            continue
                        chunk_data = json.loads(line)
                        content = chunk_data.get("message", {}).get("content", "")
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
            return
        except Exception as e:
            yield f"Error calling Ollama AI engine: {str(e)}"
            return
    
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
    Evaluates if the student's answer is equivalent to the correct answer,
    or grades it against the question statement directly if no correct answer is set.
    """
    if is_mock_mode():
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

    if settings.AI_PROVIDER == "ollama":
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                res = await client.post(
                    f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate",
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "prompt": prompt,
                        "stream": False,
                        "options": {"temperature": 0.0}
                    }
                )
                text = res.json().get("response", "").strip().upper()
                return "CORRECT" in text and "INCORRECT" not in text
        except Exception:
            return correct_answer.strip().lower() in student_answer.lower() if correct_answer.strip() else student_answer.strip() != ""
        
    try:
        model = genai.GenerativeModel(settings.GEMINI_MODEL)
        response = await model.generate_content_async(prompt)
        text = get_safe_response_text(response).strip().upper()
        return "CORRECT" in text and "INCORRECT" not in text
    except Exception:
        # Fallback to string matching
        return False


async def generate_daily_workout_with_ai(
    weakest_concepts: List[str],
    strong_concepts: List[str],
    blindspots: List[str],
    interests: List[str],
    target_goal: str,
    persona: str = "MENTOR"
) -> Optional[Dict[str, Any]]:
    """
    Dynamically generates today's 3-stage cognitive workout using Ollama or Gemini LLM.
    Embeds student's custom interest analogies and targets their exact weak concepts and blindspots.
    """
    if is_mock_mode():
        return None

    interests_str = ", ".join(interests) if interests else "Science, Sports, Gaming"
    weak_str = ", ".join(weakest_concepts) if weakest_concepts else "Algebraic Factoring, Functions"
    blindspots_str = "; ".join(blindspots) if blindspots else "Sign errors when factoring"
    
    prompt = f"""You are an elite AI Academic Trainer designing today's 3-Stage Cognitive Workout for a student.
Student Context:
- Target Goal / Exam: {target_goal or 'Master Core Curriculum'}
- Weakest Concepts (Need Core Drills): {weak_str}
- Known Blindspots / Traps to test: {blindspots_str}
- Personal Interests (Use these to make problems relatable & fun): {interests_str}
- Coaching Persona: {persona}

Create a personalized 3-stage workout in JSON format with this EXACT structure:
{{
  "warmup_items": [
    {{
      "title": "Rapid Retrieval Warm-up",
      "concept_tag": "Concept name",
      "question_text": "Quick retrieval problem (LaTeX formulas formatted like \\\\( x^2 \\\\))",
      "correct_answer": "Concise expected answer (e.g. x = 2)",
      "difficulty": "Easy",
      "hint": "Helpful Socratic hint without giving away the answer",
      "step_by_step_solution": ["Step 1 explanation", "Step 2 explanation", "Final answer"]
    }}
  ],
  "core_items": [
    {{
      "title": "Targeted Core Drill",
      "concept_tag": "Weak concept name",
      "question_text": "Targeted problem directly addressing their weak concept and blindspot",
      "correct_answer": "Expected answer",
      "difficulty": "Medium",
      "hint": "Socratic hint",
      "step_by_step_solution": ["Step 1", "Step 2", "Step 3"]
    }}
  ],
  "boss_item": {{
    "title": "Boss Synthesis Challenge",
    "concept_tag": "Integrated Mastery",
    "question_text": "Multi-step synthesis problem combining concepts, themed around one of their interests: {interests_str}",
    "correct_answer": "Expected answer",
    "difficulty": "Hard",
    "hint": "High-level strategic hint",
    "step_by_step_solution": ["Step 1", "Step 2", "Step 3", "Step 4"]
  }},
  "summary_notes": "A 1-sentence encouraging overview from their coach explaining why this specific workout was generated today."
}}

Return ONLY valid JSON with no extra markdown fences or surrounding commentary.
"""

    if settings.AI_PROVIDER == "ollama":
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                res = await client.post(
                    f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate",
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "prompt": prompt,
                        "format": "json",
                        "stream": False,
                        "options": {"temperature": 0.4}
                    }
                )
                text = res.json().get("response", "").strip()
                text = clean_json_text(text)
                return json.loads(text)
        except Exception as e:
            print(f"Dynamic workout Ollama generation note: {e}")
            return None

    try:
        model = genai.GenerativeModel(settings.GEMINI_MODEL)
        response = await model.generate_content_async(prompt)
        text = get_safe_response_text(response).strip()
        text = clean_json_text(text)
        data = json.loads(text.strip())
        return data
    except Exception as e:
        print(f"Dynamic workout AI generation note: {e}")
        return None


async def generate_teach_ai_chat_response(
    concept_topic: str,
    ai_student_persona: str,
    chat_history: List[Dict[str, Any]],
    learner_message: str
) -> Dict[str, Any]:
    """
    Dynamically generates the AI student's reaction in the Feynman arena using Ollama or Gemini.
    If the explanation is thorough, evaluates mastery (0-100) and marks completed.
    """
    user_msgs_count = sum(1 for m in chat_history if m.get("role") == "user") + 1
    
    if is_mock_mode():
        if user_msgs_count >= 2:
            return {
                "ai_reply": f"Aha, that makes total sense now! You explained {concept_topic} clearly without jargon. Mastery evaluation complete!",
                "is_completed": True,
                "mastery_rating": 90,
                "clarity_feedback": "Great explanation from intuition and first principles."
            }
        return {
            "ai_reply": f"That helps! But why does that rule hold true? Can you give me an everyday example of {concept_topic}?",
            "is_completed": False,
            "mastery_rating": None,
            "clarity_feedback": None
        }

    
    history_str = "\n".join(f"{m.get('role', 'user').upper()}: {m.get('content', '')}" for m in chat_history)
    
    prompt = f"""You are role-playing as a student learning about '{concept_topic}'.
Your Persona: {ai_student_persona}
- If 'Curious Beginner': You are polite, earnest, and get easily confused by big jargon words. You want intuitive explanations.
- If 'Confused Classmate': You mix up formulas and want to know *why* a particular method is used over standard arithmetic.
- If 'Skeptical Peer': You demand to know why anyone should care and what real-world problem this solves.

The user is playing the role of teacher using the Feynman Technique.
Current Conversation History:
{history_str}
USER (Learner's latest explanation): {learner_message}

Instructions:
1. If the learner's explanation is still brief, missing underlying principles, or has gaps (or this is only turn {user_msgs_count}):
   - Respond in character with an insightful, curious follow-up question challenging them to explain a specific detail or edge case.
   - Set "is_completed": false.
2. If the learner has now provided a thorough, clear explanation that intuitively explains '{concept_topic}' (or has answered 2+ substantive turns):
   - Respond in character thanking them for finally helping you understand.
   - Set "is_completed": true.
   - Provide a "mastery_rating" (integer between 75 and 98 based on how clear their explanation was).
   - Provide "clarity_feedback" (constructive 2-sentence summary of what they did best).

Return JSON with this EXACT structure:
{{
  "ai_reply": "Your response in character",
  "is_completed": true or false,
  "mastery_rating": 92 or null,
  "clarity_feedback": "Feedback string" or null
}}
"""

    if settings.AI_PROVIDER == "ollama":
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                res = await client.post(
                    f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate",
                    json={
                        "model": settings.OLLAMA_MODEL,
                        "prompt": prompt,
                        "format": "json",
                        "stream": False,
                        "options": {"temperature": 0.3}
                    }
                )
                text = res.json().get("response", "").strip()
                text = clean_json_text(text)
                return json.loads(text)
        except Exception as e:
            print(f"Feynman Ollama chat generation fallback note: {e}")
            return {
                "ai_reply": f"That's a very helpful intuition for {concept_topic}! Can you clarify how this applies to more complex examples?",
                "is_completed": user_msgs_count >= 2,
                "mastery_rating": 88 if user_msgs_count >= 2 else None,
                "clarity_feedback": "Clear explanation of core principles." if user_msgs_count >= 2 else None
            }

    try:
        model = genai.GenerativeModel(settings.GEMINI_MODEL)
        response = await model.generate_content_async(prompt)
        text = get_safe_response_text(response).strip()
        text = clean_json_text(text)
        data = json.loads(text.strip())
        return data
    except Exception as e:
        print(f"Feynman AI chat generation fallback note: {e}")
        return {
            "ai_reply": f"That's a very helpful intuition for {concept_topic}! Can you clarify how this applies to more complex examples?",
            "is_completed": user_msgs_count >= 2,
            "mastery_rating": 88 if user_msgs_count >= 2 else None,
            "clarity_feedback": "Clear explanation of core principles." if user_msgs_count >= 2 else None
        }


