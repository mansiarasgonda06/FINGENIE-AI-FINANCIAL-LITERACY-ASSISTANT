"""Backwards-compatible re-export for the provider-agnostic FinGenie AI service."""
from app.ai.ai_service import (
    FinGenieAIService as GeminiAIService,
    SYSTEM_INSTRUCTION,
    ai_service as gemini_service,
    redact_sensitive_text,
)

__all__ = ["GeminiAIService", "SYSTEM_INSTRUCTION", "gemini_service", "redact_sensitive_text"]
