from __future__ import annotations

import json
import re
from typing import Any, Optional

from app.ai.fallback_analytics import (
    build_budget_fallback_suggestions,
    build_curriculum_fallback_quiz,
    build_expense_fallback_insights,
    build_savings_fallback_suggestion,
)
from app.ai.rag_engine import rag_engine
from app.core.config import get_settings

SYSTEM_INSTRUCTION = """You are FinGenie, a calm, clear, trustworthy AI financial literacy educator for students and beginners (primarily using Indian financial context and INR ₹ examples when relevant, while respecting the user's preferred currency).

Strict safety and educational rules:
1. Focus on financial EDUCATION—never present yourself as a SEBI-registered investment advisor, certified financial planner, or tax professional.
2. Never guarantee investment returns or predict exact future market prices.
3. Never give personalized buy/sell/hold stock or specific mutual fund scheme recommendations.
4. Clearly explain investment risks and volatility alongside potential benefits.
5. Distinguish illustrative estimates and hypothetical examples from verified facts.
6. Ground your answers in the provided retrieved knowledge base chunks when relevant and cite their titles naturally.
7. Never invent financial statistics, current interest rates, or tax law figures. For current tax or regulatory information, advise checking official sources (e.g., incometaxindia.gov.in, rbi.org.in, sebi.gov.in, amfiindia.com).
8. Keep explanations beginner-friendly, structured with short headings or bullet points, practical step-by-step examples, and calm luxury tone (no emojis, no hype, no pushy sales language).
"""


def redact_sensitive_text(text: str) -> str:
    """Redact potential account numbers, card numbers, PAN, Aadhaar, emails, and phones before AI calls."""
    if not text:
        return ""
    text = re.sub(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", "[REDACTED_EMAIL]", text)
    text = re.sub(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", "[REDACTED_PAN]", text)
    text = re.sub(r"\b(?:\d[\s-]?){9,18}\b", "[REDACTED_NUMBER]", text)
    text = re.sub(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", "[REDACTED_IFSC]", text)
    return text


def _extract_json_block(raw_text: str) -> Any:
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


def _format_rag_sources(rag_docs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": d["id"],
            "doc_id": d.get("doc_id"),
            "title": d["title"],
            "category": d.get("category", "Curriculum"),
            "source": d["source"],
            "snippet": d.get("snippet", d.get("content", "")[:260]),
            "similarity_pct": d.get("similarity_pct", 0.0),
            "retrieval_mode": d.get("retrieval_mode", "tfidf-cosine"),
            "is_custom": bool(d.get("is_custom", False)),
        }
        for d in rag_docs
    ]


def _format_rag_prompt_block(rag_docs: list[dict[str, Any]]) -> str:
    if not rag_docs:
        return ""
    lines = [
        f"[{idx}] {d['title']} ({d['source']} | relevance {d.get('similarity_pct', 0)}%)\n{d['content']}"
        for idx, d in enumerate(rag_docs, start=1)
    ]
    return "Retrieved Knowledge Base Context (RAG):\n" + "\n\n".join(lines)


def _classify_llm_error(exc: Exception) -> tuple[str, str]:
    err_text = str(exc)
    lower = err_text.lower()
    if "no credits remaining" in lower or "insufficient_quota" in lower or "429" in lower or "quota" in lower:
        return (
            "quota_exceeded",
            "LLM generation paused: your API key has no remaining quota/credits (HTTP 429). "
            "Add credits in your OpenAI dashboard or switch to a funded Gemini key (`GEMINI_API_KEY` + `AI_PROVIDER=gemini`).",
        )
    return (
        "error",
        "LLM service could not be reached right now. Please verify your API key, model name, and connectivity.",
    )


def _build_offline_rag_response(header: str, rag_docs: list[dict[str, Any]]) -> str:
    if not rag_docs:
        return header
    excerpts = "\n\n".join(
        f"**{d['title']}** *({d['source']} · {d.get('similarity_pct', 0)}% match)*\n\n{d['content']}"
        for d in rag_docs
    )
    return (
        f"{header}\n\n"
        "---\n\n"
        "### Retrieved Knowledge Base Context (RAG — Offline Retrieval)\n\n"
        "Although live LLM synthesis is unavailable right now, FinGenie's RAG engine retrieved the most relevant "
        "passages directly from your indexed knowledge base:\n\n"
        f"{excerpts}"
    )


class FinGenieAIService:
    """Provider-agnostic AI service layer combining persistent RAG retrieval with OpenAI / Google Gemini."""

    @property
    def settings(self):
        return get_settings()

    @property
    def provider(self) -> Optional[str]:
        return self.settings.active_ai_provider

    @property
    def is_configured(self) -> bool:
        return self.settings.is_ai_configured

    @property
    def model_name(self) -> Optional[str]:
        return self.settings.active_ai_model

    def _setup_message(self) -> str:
        return (
            "No AI provider is configured yet. Set `OPENAI_API_KEY` or `GEMINI_API_KEY` "
            "in your `.env` file and restart the backend server to enable live LLM responses."
        )

    def _call_openai(
        self,
        messages: list[dict[str, str]],
        temperature: float = 0.4,
        max_tokens: int = 1200,
        json_mode: bool = False,
    ) -> str:
        from openai import OpenAI

        client = OpenAI(api_key=self.settings.effective_openai_key)
        kwargs: dict[str, Any] = {
            "model": self.settings.OPENAI_MODEL,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        resp = client.chat.completions.create(**kwargs)
        return (resp.choices[0].message.content or "").strip()

    def _call_gemini(
        self,
        system_prompt: str,
        contents: Any,
        temperature: float = 0.4,
        max_tokens: int = 1400,
        json_mode: bool = False,
    ) -> str:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.settings.effective_gemini_key)
        cfg: dict[str, Any] = {
            "system_instruction": system_prompt,
            "temperature": temperature,
            "max_output_tokens": max_tokens,
        }
        if json_mode:
            cfg["response_mime_type"] = "application/json"
        response = client.models.generate_content(
            model=self.settings.GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(**cfg),
        )
        return (response.text or "").strip()

    def _complete_text(
        self,
        system_prompt: str,
        user_prompt: str,
        history: Optional[list[dict[str, str]]] = None,
        temperature: float = 0.4,
        max_tokens: int = 1200,
        json_mode: bool = False,
    ) -> str:
        if self.provider == "openai":
            messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
            if history:
                for turn in history[-10:]:
                    messages.append({
                        "role": "assistant" if turn["role"] == "assistant" else "user",
                        "content": redact_sensitive_text(turn["content"]),
                    })
            messages.append({"role": "user", "content": redact_sensitive_text(user_prompt)})
            return self._call_openai(messages, temperature=temperature, max_tokens=max_tokens, json_mode=json_mode)

        if self.provider == "gemini":
            if history:
                contents: Any = []
                for turn in history[-10:]:
                    contents.append({
                        "role": "model" if turn["role"] == "assistant" else "user",
                        "parts": [{"text": redact_sensitive_text(turn["content"])}],
                    })
                contents.append({"role": "user", "parts": [{"text": redact_sensitive_text(user_prompt)}]})
            else:
                contents = redact_sensitive_text(user_prompt)
            return self._call_gemini(
                system_prompt, contents, temperature=temperature, max_tokens=max_tokens, json_mode=json_mode
            )

        raise RuntimeError("No AI provider configured")

    def chat(
        self,
        user_message: str,
        history: list[dict[str, str]],
        user_context: Optional[dict[str, Any]] = None,
        user_id: Optional[str] = None,
    ) -> dict[str, Any]:
        rag_docs = rag_engine.retrieve(user_message, top_k=3, user_id=user_id)
        sources = _format_rag_sources(rag_docs)
        rag_block = _format_rag_prompt_block(rag_docs)

        if not self.is_configured:
            return {
                "ai_configured": False,
                "llm_status": "not_configured",
                "provider": None,
                "content": _build_offline_rag_response(self._setup_message(), rag_docs),
                "sources": sources,
                "model": None,
            }

        try:
            context_parts: list[str] = []
            if user_context:
                safe_ctx = redact_sensitive_text(json.dumps(user_context, ensure_ascii=False))
                context_parts.append(
                    f"User profile & financial summary (anonymized, for context only):\n{safe_ctx}"
                )
            if rag_block:
                context_parts.append(rag_block)

            system_prompt = SYSTEM_INSTRUCTION
            if context_parts:
                system_prompt += "\n\n" + "\n\n".join(context_parts)

            text = self._complete_text(
                system_prompt=system_prompt,
                user_prompt=user_message,
                history=history,
                temperature=0.4,
                max_tokens=1400,
                json_mode=False,
            )
            if not text:
                raise ValueError("Empty response from AI provider")
            return {
                "ai_configured": True,
                "llm_status": "ok",
                "provider": self.provider,
                "content": text,
                "sources": sources,
                "model": self.model_name,
            }
        except Exception as exc:
            status_code, notice = _classify_llm_error(exc)
            return {
                "ai_configured": True,
                "llm_status": status_code,
                "provider": self.provider,
                "error": str(exc),
                "content": _build_offline_rag_response(notice, rag_docs),
                "sources": sources,
                "model": self.model_name,
            }

    def generate_budget_suggestions(
        self, payload: dict[str, Any], user_id: Optional[str] = None
    ) -> dict[str, Any]:
        rag_query = "budgeting 50/30/20 monthly expenses emergency fund saving habits"
        if payload.get("remaining_unallocated", 0) < 0:
            rag_query += " overspending debt reduce expenses"
        rag_docs = rag_engine.retrieve(rag_query, top_k=3, user_id=user_id)
        sources = _format_rag_sources(rag_docs)

        if not self.is_configured:
            return {
                "ai_configured": False,
                "llm_status": "not_configured",
                "suggestions": build_budget_fallback_suggestions(payload, sources),
                "rag_sources": sources,
                "message": self._setup_message(),
            }
        try:
            system_prompt = SYSTEM_INSTRUCTION + "\n\n" + _format_rag_prompt_block(rag_docs)
            prompt = (
                "Analyze the following monthly budget inputs grounded in the retrieved RAG budgeting references "
                "(educational guidance only, no guarantees, no specific investment product recommendations). "
                "Return strict JSON with a single key `suggestions` containing an array of 4 concise, actionable, "
                "personalized suggestions referencing the user's actual numbers.\n\n"
                f"Budget data: {json.dumps(payload, ensure_ascii=False)}"
            )
            text = self._complete_text(system_prompt, prompt, temperature=0.35, json_mode=True)
            parsed = _extract_json_block(text or "{}")
            suggestions = parsed.get("suggestions", [])
            if not isinstance(suggestions, list):
                suggestions = []
            return {
                "ai_configured": True,
                "llm_status": "ok",
                "provider": self.provider,
                "suggestions": [str(s).strip() for s in suggestions if str(s).strip()][:6],
                "rag_sources": sources,
                "model": self.model_name,
            }
        except Exception as exc:
            status_code, notice = _classify_llm_error(exc)
            return {
                "ai_configured": True,
                "llm_status": status_code,
                "suggestions": build_budget_fallback_suggestions(payload, sources),
                "rag_sources": sources,
                "error": str(exc),
                "message": notice,
            }

    def generate_expense_insights(
        self, summary_payload: dict[str, Any], user_id: Optional[str] = None
    ) -> dict[str, Any]:
        top_cats = " ".join(c.get("category", "") for c in summary_payload.get("category_breakdown", [])[:4])
        rag_query = f"saving strategies budgeting recurring expenses {top_cats}"
        rag_docs = rag_engine.retrieve(rag_query, top_k=3, user_id=user_id)
        sources = _format_rag_sources(rag_docs)

        if not self.is_configured:
            return {
                "ai_configured": False,
                "llm_status": "not_configured",
                "insights": build_expense_fallback_insights(summary_payload, sources),
                "rag_sources": sources,
                "message": self._setup_message(),
            }
        try:
            safe_payload = redact_sensitive_text(json.dumps(summary_payload, ensure_ascii=False))
            system_prompt = SYSTEM_INSTRUCTION + "\n\n" + _format_rag_prompt_block(rag_docs)
            prompt = (
                "Based ONLY on the aggregated, anonymized expense statement summary below and the retrieved RAG "
                "financial literacy guidance (never invent numbers or assume unprovided transactions), return strict "
                "JSON with key `insights`: an array of 4 objects each with `title` (short), `detail` (1-2 sentences "
                "referencing the actual provided figures), and `severity` ('info' | 'warning' | 'positive').\n\n"
                f"Aggregated summary:\n{safe_payload}"
            )
            text = self._complete_text(system_prompt, prompt, temperature=0.3, json_mode=True)
            parsed = _extract_json_block(text or "{}")
            raw_insights = parsed.get("insights", [])
            clean: list[dict[str, str]] = []
            if isinstance(raw_insights, list):
                for item in raw_insights[:6]:
                    if isinstance(item, dict) and item.get("title") and item.get("detail"):
                        sev = str(item.get("severity", "info")).lower()
                        if sev not in ("info", "warning", "positive"):
                            sev = "info"
                        clean.append({
                            "title": str(item["title"])[:120],
                            "detail": str(item["detail"])[:500],
                            "severity": sev,
                        })
            return {
                "ai_configured": True,
                "llm_status": "ok",
                "provider": self.provider,
                "insights": clean,
                "rag_sources": sources,
                "model": self.model_name,
            }
        except Exception as exc:
            status_code, notice = _classify_llm_error(exc)
            return {
                "ai_configured": True,
                "llm_status": status_code,
                "insights": build_expense_fallback_insights(summary_payload, sources),
                "rag_sources": sources,
                "error": str(exc),
                "message": notice,
            }

    def generate_savings_suggestion(
        self, goal_payload: dict[str, Any], user_id: Optional[str] = None
    ) -> dict[str, Any]:
        rag_query = f"saving goal {goal_payload.get('name', '')} emergency fund compound interest habit"
        rag_docs = rag_engine.retrieve(rag_query, top_k=2, user_id=user_id)
        sources = _format_rag_sources(rag_docs)

        if not self.is_configured:
            return {
                "ai_configured": False,
                "llm_status": "not_configured",
                "suggestion": build_savings_fallback_suggestion(goal_payload),
                "rag_sources": sources,
                "message": self._setup_message(),
            }
        try:
            system_prompt = SYSTEM_INSTRUCTION + "\n\n" + _format_rag_prompt_block(rag_docs)
            prompt = (
                "Provide one concise, encouraging, realistic educational savings coaching note (2-3 sentences max) "
                "for the user's savings goal below, grounded in the retrieved RAG guidance. Reference the actual "
                "numbers, avoid guaranteeing investment returns, and do not recommend specific products.\n\n"
                f"Goal data: {json.dumps(goal_payload, ensure_ascii=False)}"
            )
            text = self._complete_text(system_prompt, prompt, temperature=0.4, max_tokens=220)
            return {
                "ai_configured": True,
                "llm_status": "ok",
                "provider": self.provider,
                "suggestion": text.strip(),
                "rag_sources": sources,
                "model": self.model_name,
            }
        except Exception as exc:
            status_code, notice = _classify_llm_error(exc)
            return {
                "ai_configured": True,
                "llm_status": status_code,
                "suggestion": build_savings_fallback_suggestion(goal_payload),
                "rag_sources": sources,
                "error": str(exc),
                "message": notice,
            }

    def generate_quiz(
        self, topic: str, difficulty: str, num_questions: int, user_id: Optional[str] = None
    ) -> dict[str, Any]:
        rag_docs = rag_engine.retrieve(topic, top_k=3, user_id=user_id)
        sources = _format_rag_sources(rag_docs)

        if not self.is_configured:
            return {
                "ai_configured": False,
                "llm_status": "not_configured",
                "questions": build_curriculum_fallback_quiz(topic, num_questions),
                "rag_sources": sources,
                "message": self._setup_message(),
            }
        try:
            system_prompt = SYSTEM_INSTRUCTION + "\n\n" + _format_rag_prompt_block(rag_docs)
            prompt = (
                f"Generate {num_questions} accurate, beginner-friendly multiple-choice financial literacy quiz "
                f"questions about '{topic}' at '{difficulty}' difficulty (use Indian context where natural), "
                "strictly grounded in the retrieved RAG curriculum context above. "
                "Return strict JSON with key `questions`, an array of objects each with: "
                "`id` (1-based integer), `question` (string), `options` (array of exactly 4 strings), "
                "`correct_index` (integer 0-3), `explanation` (string, concise educational explanation)."
            )
            text = self._complete_text(system_prompt, prompt, temperature=0.4, max_tokens=1800, json_mode=True)
            parsed = _extract_json_block(text or "{}")
            raw_qs = parsed.get("questions", [])
            validated: list[dict[str, Any]] = []
            if isinstance(raw_qs, list):
                for idx, q in enumerate(raw_qs, start=1):
                    if not isinstance(q, dict):
                        continue
                    options = q.get("options")
                    correct_idx = q.get("correct_index")
                    if (
                        isinstance(q.get("question"), str)
                        and isinstance(options, list)
                        and len(options) == 4
                        and isinstance(correct_idx, int)
                        and 0 <= correct_idx <= 3
                        and isinstance(q.get("explanation"), str)
                    ):
                        validated.append({
                            "id": idx,
                            "question": q["question"].strip(),
                            "options": [str(o).strip() for o in options],
                            "correct_index": correct_idx,
                            "explanation": q["explanation"].strip(),
                        })
            if not validated:
                raise ValueError("AI returned no valid quiz questions")
            return {
                "ai_configured": True,
                "llm_status": "ok",
                "provider": self.provider,
                "questions": validated[:num_questions],
                "rag_sources": sources,
                "model": self.model_name,
            }
        except Exception as exc:
            status_code, notice = _classify_llm_error(exc)
            return {
                "ai_configured": True,
                "llm_status": status_code,
                "questions": build_curriculum_fallback_quiz(topic, num_questions),
                "rag_sources": sources,
                "error": str(exc),
                "message": notice,
            }


ai_service = FinGenieAIService()
