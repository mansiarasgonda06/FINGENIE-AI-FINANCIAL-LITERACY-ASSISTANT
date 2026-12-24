from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import ai, auth, budgets, dashboard, expenses, learning, rag, savings
from app.ai.rag_engine import rag_engine
from app.core.config import get_settings
from app.database.session import init_db

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    rag_engine.ensure_initialized()
    yield


app = FastAPI(
    title="FinGenie API",
    description="AI-Powered Financial Literacy Platform Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    if settings.APP_DEBUG:
        return JSONResponse(status_code=500, content={"detail": str(exc)})
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})


@app.get("/api/health", tags=["Health"])
def health_check() -> dict:
    rag_status = rag_engine.get_status()
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database_dialect": settings.DATABASE_URL.split("://")[0].split("+")[0],
        "ai_configured": settings.is_ai_configured,
        "ai_provider": settings.active_ai_provider,
        "ai_model": settings.active_ai_model,
        "rag_documents": rag_status["builtin_documents"],
        "rag_chunks": rag_status["total_chunks"],
        "rag_backend": rag_status["embedding_backend"],
    }


app.include_router(auth.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
app.include_router(budgets.router, prefix="/api")
app.include_router(expenses.router, prefix="/api")
app.include_router(savings.router, prefix="/api")
app.include_router(learning.router, prefix="/api")
app.include_router(rag.router, prefix="/api")
