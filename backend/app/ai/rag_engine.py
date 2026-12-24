from __future__ import annotations

import json
import math
import os
import re
import tempfile
import threading
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

try:
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    HAS_SKLEARN = True
except ImportError:
    np = None  # type: ignore[assignment]
    TfidfVectorizer = None  # type: ignore[assignment]
    cosine_similarity = None  # type: ignore[assignment]
    HAS_SKLEARN = False

from app.core.config import get_settings

IS_VERCEL = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))
DATA_DIR = (
    Path(tempfile.gettempdir()) / "fingenie" / "rag"
    if IS_VERCEL
    else (Path(__file__).resolve().parents[2] / "data")
)
CUSTOM_DOCS_PATH = DATA_DIR / "rag_custom_docs.json"
DENSE_VECTORS_PATH = DATA_DIR / "rag_dense_vectors.npz"
INDEX_META_PATH = DATA_DIR / "rag_index_meta.json"

_TOKEN_RE = re.compile(r"[a-z0-9]+")
_STOP_WORDS = {
    "a", "an", "the", "and", "or", "of", "to", "in", "for", "on", "with", "at", "by",
    "is", "are", "was", "were", "be", "been", "this", "that", "it", "as", "from", "you",
    "your", "can", "will", "not", "but", "if", "so", "than", "into", "about", "what", "how",
}


def _tokenize(text: str) -> set[str]:
    return set(_TOKEN_RE.findall((text or "").lower()))


def _tokenize_terms(text: str) -> list[str]:
    return [t for t in _TOKEN_RE.findall((text or "").lower()) if len(t) > 1 and t not in _STOP_WORDS]


def chunk_text(text: str, chunk_size: int = 130, overlap: int = 25) -> list[str]:
    """Split text into overlapping word chunks suitable for vector retrieval."""
    cleaned = " ".join((text or "").split())
    if not cleaned:
        return []
    words = cleaned.split(" ")
    if len(words) <= chunk_size:
        return [cleaned]
    chunks: list[str] = []
    step = max(1, chunk_size - overlap)
    for start in range(0, len(words), step):
        slice_words = words[start : start + chunk_size]
        if slice_words:
            chunks.append(" ".join(slice_words))
        if start + chunk_size >= len(words):
            break
    return chunks


def extract_document_text(filename: str, content: bytes) -> str:
    """Extract plain text from PDF, TXT, or MD files strictly in memory."""
    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            import pdfplumber
        except ImportError as exc:
            raise ValueError(
                "PDF text extraction requires pdfplumber (available on the full local/container backend). "
                "On serverless Vercel, please upload TXT or MD study notes instead."
            ) from exc

        import io

        pages: list[str] = []
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            for page in pdf.pages:
                txt = page.extract_text()
                if txt:
                    pages.append(txt.strip())
        combined = "\n\n".join(pages).strip()
        if not combined:
            raise ValueError("Could not extract readable text from this PDF (it may be scanned/image-only).")
        return combined

    if lower.endswith((".txt", ".md")):
        for enc in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                decoded = content.decode(enc).strip()
                if not decoded:
                    raise ValueError("Uploaded document is empty.")
                return decoded
            except UnicodeDecodeError:
                continue
        raise ValueError("Unable to decode text file encoding.")

    raise ValueError("Unsupported file type for Knowledge Base. Upload PDF, TXT, or MD files.")


def _build_builtin_documents() -> list[dict[str, Any]]:
    from app.ai.knowledge_base import KNOWLEDGE_BASE
    from app.services.learning_content import LEARNING_TOPICS

    docs: list[dict[str, Any]] = []

    for entry in KNOWLEDGE_BASE:
        docs.append({
            "doc_id": f"kb:{entry['id']}",
            "title": entry["title"],
            "category": "Foundational Guide",
            "source": entry.get("source", "FinGenie Foundational Curriculum"),
            "tags": list(entry.get("tags", [])),
            "content": entry["content"],
            "user_id": None,
            "is_custom": False,
            "created_at": "2026-01-01T00:00:00+00:00",
        })

    for topic in LEARNING_TOPICS:
        terms = "; ".join(f"{t['term']}: {t['definition']}" for t in topic.get("terminology", []))
        takeaways = "; ".join(topic.get("key_takeaways", []))
        combined = (
            f"{topic['title']}. {topic['summary']} "
            f"Explanation: {topic['explanation']} "
            f"Example: {topic['example']} "
            f"Key terms: {terms}. "
            f"Practical scenario: {topic['scenario']} "
            f"Key takeaways: {takeaways}."
        )
        tag_words = list(_tokenize(f"{topic['title']} {topic['category']} {topic['slug'].replace('-', ' ')}"))
        docs.append({
            "doc_id": f"lesson:{topic['slug']}",
            "title": f"Lesson: {topic['title']}",
            "category": topic.get("category", "Curriculum"),
            "source": "FinGenie 14-Topic Curriculum",
            "tags": tag_words,
            "content": combined,
            "user_id": None,
            "is_custom": False,
            "created_at": "2026-01-01T00:00:00+00:00",
        })

    return docs


class RAGEngine:
    """
    Persistent hybrid Retrieval-Augmented Generation (RAG) vector index.

    - Indexes all 10 foundational guides + 14 FinGenie curriculum lessons + user-uploaded docs.
    - Uses scikit-learn sublinear TF-IDF n-gram vectors + cosine similarity when installed (full backend),
      with an automatic pure-Python TF-IDF cosine similarity fallback on lean serverless deployments (Vercel).
    - Optionally fuses dense neural embeddings (OpenAI / Gemini) when requested with an active funded key.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._documents: list[dict[str, Any]] = []
        self._chunks: list[dict[str, Any]] = []
        self._vectorizer: Any = None
        self._tfidf_matrix: Any = None
        self._py_idf: dict[str, float] = {}
        self._py_vectors: list[dict[str, float]] = []
        self._dense_matrix: Any = None
        self._embedding_backend: str = "tfidf-cosine-local" if HAS_SKLEARN else "tfidf-cosine-purepy"
        self._last_rebuilt: Optional[str] = None
        self._last_embedding_error: Optional[str] = None
        self._initialized = False

    def _ensure_data_dir(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)

    def _load_custom_docs(self) -> list[dict[str, Any]]:
        if not CUSTOM_DOCS_PATH.exists():
            return []
        try:
            raw = json.loads(CUSTOM_DOCS_PATH.read_text(encoding="utf-8"))
            return raw if isinstance(raw, list) else []
        except Exception:
            return []

    def _save_custom_docs(self, custom_docs: list[dict[str, Any]]) -> None:
        self._ensure_data_dir()
        CUSTOM_DOCS_PATH.write_text(json.dumps(custom_docs, ensure_ascii=False, indent=2), encoding="utf-8")

    def _compute_pure_python_tfidf(self, corpus_texts: list[str]) -> None:
        n_docs = len(corpus_texts)
        doc_tokens = [_tokenize_terms(t) for t in corpus_texts]
        df: Counter[str] = Counter()
        for tokens in doc_tokens:
            for tok in set(tokens):
                df[tok] += 1
        self._py_idf = {tok: math.log((1 + n_docs) / (1 + count)) + 1.0 for tok, count in df.items()}
        vectors: list[dict[str, float]] = []
        for tokens in doc_tokens:
            tf = Counter(tokens)
            vec = {tok: (1.0 + math.log(freq)) * self._py_idf[tok] for tok, freq in tf.items()}
            norm = math.sqrt(sum(v * v for v in vec.values())) or 1.0
            vectors.append({tok: v / norm for tok, v in vec.items()})
        self._py_vectors = vectors

    def _pure_python_scores(self, query: str) -> list[float]:
        tokens = _tokenize_terms(query)
        if not tokens or not self._py_vectors:
            return [0.0] * len(self._chunks)
        tf = Counter(tokens)
        q_vec: dict[str, float] = {}
        for tok, freq in tf.items():
            idf = self._py_idf.get(tok)
            if idf:
                q_vec[tok] = (1.0 + math.log(freq)) * idf
        q_norm = math.sqrt(sum(v * v for v in q_vec.values()))
        if q_norm == 0:
            return [0.0] * len(self._chunks)
        q_unit = {tok: v / q_norm for tok, v in q_vec.items()}
        return [sum(val * doc_vec.get(tok, 0.0) for tok, val in q_unit.items()) for doc_vec in self._py_vectors]

    def _compute_dense_embeddings(self, texts: list[str]) -> tuple[Any, str, Optional[str]]:
        if not HAS_SKLEARN or np is None:
            return None, "tfidf-cosine-purepy", "Dense vector cache requires numpy/scikit-learn (local backend)."
        settings = get_settings()
        provider = settings.active_ai_provider
        if not provider or not texts:
            return None, "tfidf-cosine-local", None

        try:
            if provider == "openai":
                from openai import OpenAI

                client = OpenAI(api_key=settings.effective_openai_key)
                resp = client.embeddings.create(model="text-embedding-3-small", input=texts)
                vectors = np.array([item.embedding for item in resp.data], dtype=np.float32)
                norms = np.linalg.norm(vectors, axis=1, keepdims=True)
                norms[norms == 0] = 1.0
                return vectors / norms, "hybrid (openai:text-embedding-3-small + tfidf)", None

            if provider == "gemini":
                from google import genai

                client = genai.Client(api_key=settings.effective_gemini_key)
                vecs: list[list[float]] = []
                for t in texts:
                    r = client.models.embed_content(model="text-embedding-004", contents=t)
                    vecs.append(list(r.embeddings[0].values))
                vectors = np.array(vecs, dtype=np.float32)
                norms = np.linalg.norm(vectors, axis=1, keepdims=True)
                norms[norms == 0] = 1.0
                return vectors / norms, "hybrid (gemini:text-embedding-004 + tfidf)", None
        except Exception as exc:
            return None, "tfidf-cosine-local", str(exc)

        return None, "tfidf-cosine-local", None

    def _embed_single_query(self, query: str) -> Any:
        if not HAS_SKLEARN or np is None or self._dense_matrix is None:
            return None
        settings = get_settings()
        provider = settings.active_ai_provider
        if not provider:
            return None
        try:
            if provider == "openai" and "openai:" in self._embedding_backend:
                from openai import OpenAI

                client = OpenAI(api_key=settings.effective_openai_key)
                r = client.embeddings.create(model="text-embedding-3-small", input=[query])
                vec = np.array(r.data[0].embedding, dtype=np.float32)
                norm = np.linalg.norm(vec)
                return vec / norm if norm > 0 else vec
            if provider == "gemini" and "gemini:" in self._embedding_backend:
                from google import genai

                client = genai.Client(api_key=settings.effective_gemini_key)
                r = client.models.embed_content(model="text-embedding-004", contents=query)
                vec = np.array(r.embeddings[0].values, dtype=np.float32)
                norm = np.linalg.norm(vec)
                return vec / norm if norm > 0 else vec
        except Exception:
            return None
        return None

    def _save_index_artifacts(self) -> None:
        try:
            self._ensure_data_dir()
            meta = {
                "total_documents": len(self._documents),
                "total_chunks": len(self._chunks),
                "embedding_backend": self._embedding_backend,
                "last_rebuilt": self._last_rebuilt,
                "last_embedding_error": self._last_embedding_error,
            }
            INDEX_META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
            if HAS_SKLEARN and np is not None and self._dense_matrix is not None:
                np.savez_compressed(DENSE_VECTORS_PATH, vectors=self._dense_matrix)
            elif DENSE_VECTORS_PATH.exists():
                DENSE_VECTORS_PATH.unlink()
        except OSError:
            pass

    def _try_load_cached_dense(self, expected_count: int) -> bool:
        if not HAS_SKLEARN or np is None or not DENSE_VECTORS_PATH.exists() or not INDEX_META_PATH.exists():
            return False
        try:
            meta = json.loads(INDEX_META_PATH.read_text(encoding="utf-8"))
            if meta.get("total_chunks") != expected_count:
                return False
            data = np.load(DENSE_VECTORS_PATH)
            vecs = data["vectors"]
            if vecs.shape[0] != expected_count:
                return False
            self._dense_matrix = vecs
            self._embedding_backend = str(meta.get("embedding_backend", "tfidf-cosine-local"))
            self._last_rebuilt = meta.get("last_rebuilt")
            return True
        except Exception:
            return False

    def ensure_initialized(self) -> None:
        if not self._initialized:
            self.rebuild_index(attempt_neural_embeddings=False)

    def rebuild_index(self, attempt_neural_embeddings: bool = False) -> dict[str, Any]:
        with self._lock:
            builtin = _build_builtin_documents()
            custom = self._load_custom_docs()
            self._documents = builtin + custom

            chunks: list[dict[str, Any]] = []
            corpus_texts: list[str] = []
            for doc in self._documents:
                doc_chunks = chunk_text(doc["content"], chunk_size=130, overlap=25)
                for idx, chunk_str in enumerate(doc_chunks):
                    searchable = f"{doc['title']} {doc.get('category', '')} {' '.join(doc.get('tags', []))} {chunk_str}"
                    chunks.append({
                        "chunk_id": f"{doc['doc_id']}::c{idx}",
                        "doc_id": doc["doc_id"],
                        "title": doc["title"],
                        "category": doc.get("category", "General"),
                        "source": doc.get("source", "FinGenie Knowledge Base"),
                        "tags": doc.get("tags", []),
                        "user_id": doc.get("user_id"),
                        "is_custom": bool(doc.get("is_custom", False)),
                        "text": chunk_str,
                        "chunk_index": idx,
                    })
                    corpus_texts.append(searchable)

            self._chunks = chunks
            if corpus_texts:
                if HAS_SKLEARN and TfidfVectorizer is not None:
                    self._vectorizer = TfidfVectorizer(
                        ngram_range=(1, 2),
                        sublinear_tf=True,
                        stop_words="english",
                        max_features=8000,
                    )
                    self._tfidf_matrix = self._vectorizer.fit_transform(corpus_texts)
                else:
                    self._compute_pure_python_tfidf(corpus_texts)
            else:
                self._vectorizer = None
                self._tfidf_matrix = None
                self._py_vectors = []

            self._last_embedding_error = None
            if attempt_neural_embeddings and chunks:
                dense, backend, err = self._compute_dense_embeddings([c["text"] for c in chunks])
                self._dense_matrix = dense
                self._embedding_backend = backend
                self._last_embedding_error = err
            elif not self._try_load_cached_dense(len(chunks)):
                self._dense_matrix = None
                self._embedding_backend = "tfidf-cosine-local" if HAS_SKLEARN else "tfidf-cosine-purepy"

            self._last_rebuilt = datetime.now(timezone.utc).isoformat()
            self._save_index_artifacts()
            self._initialized = True
            return self.get_status()

    def get_status(self, user_id: Optional[str] = None) -> dict[str, Any]:
        with self._lock:
            self.ensure_initialized()
            visible_docs = [
                d for d in self._documents if d.get("user_id") is None or (user_id and d.get("user_id") == user_id)
            ]
            custom_docs = [
                {
                    "doc_id": d["doc_id"],
                    "title": d["title"],
                    "category": d.get("category", "Custom Upload"),
                    "source": d.get("source", "Uploaded Document"),
                    "created_at": d.get("created_at"),
                    "word_count": len((d.get("content") or "").split()),
                    "chunk_count": sum(1 for c in self._chunks if c["doc_id"] == d["doc_id"]),
                }
                for d in visible_docs
                if d.get("is_custom")
            ]
            visible_chunks = sum(
                1 for c in self._chunks if c.get("user_id") is None or (user_id and c.get("user_id") == user_id)
            )
            builtin_count = sum(1 for d in visible_docs if not d.get("is_custom"))
            return {
                "total_documents": len(visible_docs),
                "builtin_documents": builtin_count,
                "custom_documents_count": len(custom_docs),
                "total_chunks": visible_chunks,
                "embedding_backend": self._embedding_backend,
                "dense_vectors_active": self._dense_matrix is not None,
                "last_rebuilt": self._last_rebuilt,
                "last_embedding_error": self._last_embedding_error,
                "custom_documents": custom_docs,
                "builtin_catalog": [
                    {
                        "doc_id": d["doc_id"],
                        "title": d["title"],
                        "category": d.get("category", "General"),
                        "source": d.get("source", "FinGenie"),
                    }
                    for d in visible_docs
                    if not d.get("is_custom")
                ],
            }

    def add_custom_document(
        self,
        user_id: str,
        title: str,
        content: str,
        source_filename: str,
        category: str = "Custom Upload",
    ) -> dict[str, Any]:
        with self._lock:
            custom_docs = self._load_custom_docs()
            doc_id = f"custom:{uuid.uuid4().hex[:12]}"
            new_doc = {
                "doc_id": doc_id,
                "title": title.strip()[:160] or source_filename[:160],
                "category": category.strip()[:60] or "Custom Upload",
                "source": f"Uploaded: {source_filename[:120]}",
                "tags": list(_tokenize(f"{title} {category}"))[:15],
                "content": content.strip(),
                "user_id": user_id,
                "is_custom": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            custom_docs.append(new_doc)
            self._save_custom_docs(custom_docs)
            self.rebuild_index(attempt_neural_embeddings=False)
            chunk_count = sum(1 for c in self._chunks if c["doc_id"] == doc_id)
            return {
                "doc_id": doc_id,
                "title": new_doc["title"],
                "category": new_doc["category"],
                "source": new_doc["source"],
                "word_count": len(new_doc["content"].split()),
                "chunk_count": chunk_count,
                "created_at": new_doc["created_at"],
            }

    def delete_custom_document(self, user_id: str, doc_id: str) -> bool:
        with self._lock:
            custom_docs = self._load_custom_docs()
            remaining = [d for d in custom_docs if not (d["doc_id"] == doc_id and d.get("user_id") == user_id)]
            if len(remaining) == len(custom_docs):
                return False
            self._save_custom_docs(remaining)
            self.rebuild_index(attempt_neural_embeddings=False)
            return True

    def retrieve(
        self,
        query: str,
        top_k: int = 3,
        user_id: Optional[str] = None,
        min_score: float = 0.06,
        diverse_docs: bool = True,
    ) -> list[dict[str, Any]]:
        """Retrieve top-k semantically relevant chunks with cosine similarity scores."""
        with self._lock:
            self.ensure_initialized()
            if not query or not query.strip() or not self._chunks:
                return []

            if HAS_SKLEARN and self._vectorizer is not None and self._tfidf_matrix is not None and cosine_similarity is not None:
                query_vec = self._vectorizer.transform([query])
                tfidf_scores = [float(x) for x in cosine_similarity(query_vec, self._tfidf_matrix).ravel()]
            else:
                tfidf_scores = self._pure_python_scores(query)

            dense_scores = None
            q_dense = self._embed_single_query(query)
            if q_dense is not None and self._dense_matrix is not None and np is not None:
                dense_scores = [float(x) for x in np.dot(self._dense_matrix, q_dense)]

            q_tokens = _tokenize(query)
            candidates: list[tuple[float, dict[str, Any], float, str]] = []

            for i, chunk in enumerate(self._chunks):
                owner = chunk.get("user_id")
                if owner is not None and owner != user_id:
                    continue

                t_score = max(0.0, tfidf_scores[i])
                tag_tokens = _tokenize(" ".join(chunk.get("tags", [])))
                title_tokens = _tokenize(chunk.get("title", ""))
                lexical_boost = 0.0
                if q_tokens:
                    overlap = len(q_tokens & tag_tokens) * 1.5 + len(q_tokens & title_tokens) * 2.0
                    lexical_boost = min(1.0, overlap / max(3.0, len(q_tokens) * 1.5))

                if dense_scores is not None:
                    d_score = max(0.0, dense_scores[i])
                    combined = 0.55 * d_score + 0.35 * t_score + 0.10 * lexical_boost
                    mode = "hybrid-dense+tfidf"
                else:
                    combined = 0.72 * t_score + 0.28 * lexical_boost
                    mode = "tfidf-cosine" if HAS_SKLEARN else "tfidf-cosine-purepy"

                if combined >= min_score:
                    candidates.append((combined, chunk, t_score, mode))

            candidates.sort(key=lambda item: item[0], reverse=True)

            selected: list[dict[str, Any]] = []
            seen_docs: set[str] = set()
            for score, chunk, t_score, mode in candidates:
                if diverse_docs and chunk["doc_id"] in seen_docs and len(candidates) > top_k:
                    continue
                seen_docs.add(chunk["doc_id"])
                selected.append({
                    "id": chunk["chunk_id"],
                    "doc_id": chunk["doc_id"],
                    "title": chunk["title"],
                    "category": chunk["category"],
                    "source": chunk["source"],
                    "content": chunk["text"],
                    "snippet": chunk["text"][:260] + ("..." if len(chunk["text"]) > 260 else ""),
                    "score": round(min(1.0, score), 4),
                    "similarity_pct": round(min(99.9, score * 100), 1),
                    "tfidf_score": round(t_score, 4),
                    "retrieval_mode": mode,
                    "is_custom": chunk["is_custom"],
                })
                if len(selected) >= top_k:
                    break

            if len(selected) < top_k:
                selected_ids = {s["id"] for s in selected}
                for score, chunk, t_score, mode in candidates:
                    if chunk["chunk_id"] in selected_ids:
                        continue
                    selected.append({
                        "id": chunk["chunk_id"],
                        "doc_id": chunk["doc_id"],
                        "title": chunk["title"],
                        "category": chunk["category"],
                        "source": chunk["source"],
                        "content": chunk["text"],
                        "snippet": chunk["text"][:260] + ("..." if len(chunk["text"]) > 260 else ""),
                        "score": round(min(1.0, score), 4),
                        "similarity_pct": round(min(99.9, score * 100), 1),
                        "tfidf_score": round(t_score, 4),
                        "retrieval_mode": mode,
                        "is_custom": chunk["is_custom"],
                    })
                    if len(selected) >= top_k:
                        break

            return selected


rag_engine = RAGEngine()
