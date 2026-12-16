import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional
import faiss
import numpy as np
from fastapi import HTTPException
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader
from sklearn.feature_extraction.text import HashingVectorizer

BASE_DIR = Path(__file__).resolve().parents[2]
FAISS_DIR = BASE_DIR / "storage" / "faiss"
FAISS_DIR.mkdir(parents=True, exist_ok=True)

VECTOR_DIM = 1024
_VECTORIZER = HashingVectorizer(
    n_features=VECTOR_DIM,
    ngram_range=(1, 2),
    alternate_sign=False,
    norm="l2",
)


def _user_paths(user_id: int):
    return (
        FAISS_DIR / f"user_{user_id}.index",
        FAISS_DIR / f"user_{user_id}_meta.json",
    )


def _embed_texts(texts: List[str]) -> np.ndarray:
    mat = _VECTORIZER.transform(texts).toarray().astype("float32")
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    return mat / norms


def _load_user_store(user_id: int):
    idx_path, meta_path = _user_paths(user_id)
    if idx_path.exists() and meta_path.exists():
        index = faiss.read_index(str(idx_path))
        with open(meta_path, "r", encoding="utf-8") as f:
            meta = json.load(f)
        return index, meta
    return faiss.IndexFlatIP(VECTOR_DIM), []


def _save_user_store(user_id: int, index: faiss.Index, meta: List[Dict[str, Any]]):
    idx_path, meta_path = _user_paths(user_id)
    faiss.write_index(index, str(idx_path))
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f)


def ingest_pdf_bytes(
    user_id: int,
    document_id: int,
    title: str,
    filename: str,
    pdf_bytes: bytes,
) -> Dict[str, Any]:
    import io

    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse PDF file: {exc}")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=900,
        chunk_overlap=160,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks_out: List[Dict[str, Any]] = []
    chunk_texts: List[str] = []

    for page_idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if not text:
            continue
        splits = splitter.split_text(text)
        for piece in splits:
            cleaned = re.sub(r"\s+", " ", piece).strip()
            if len(cleaned) < 10:
                continue
            chunk_texts.append(cleaned)
            chunks_out.append(
                {
                    "document_id": document_id,
                    "title": title,
                    "filename": filename,
                    "page_number": page_idx,
                    "chunk_index": len(chunks_out),
                    "content": cleaned,
                }
            )

    if not chunks_out:
        raise HTTPException(
            status_code=400,
            detail="No extractable text was found in this PDF (it may be scanned images without OCR).",
        )

    embeddings = _embed_texts(chunk_texts)
    index, meta = _load_user_store(user_id)
    start_id = len(meta)
    index.add(embeddings)

    for offset, ch in enumerate(chunks_out):
        ch["faiss_index_id"] = start_id + offset
        meta.append(ch)

    _save_user_store(user_id, index, meta)

    return {
        "document_id": document_id,
        "page_count": len(reader.pages),
        "chunks": chunks_out,
    }


def delete_document_vectors(user_id: int, document_id: int) -> Dict[str, Any]:
    index, meta = _load_user_store(user_id)
    remaining = [m for m in meta if int(m.get("document_id", -1)) != int(document_id)]
    if len(remaining) == len(meta):
        return {"removed": 0}

    new_index = faiss.IndexFlatIP(VECTOR_DIM)
    if remaining:
        embs = _embed_texts([m["content"] for m in remaining])
        new_index.add(embs)
        for i, m in enumerate(remaining):
            m["faiss_index_id"] = i
    _save_user_store(user_id, new_index, remaining)
    return {"removed": len(meta) - len(remaining)}


def query_rag(
    user_id: int,
    question: str,
    document_ids: Optional[List[int]] = None,
    top_k: int = 6,
) -> Dict[str, Any]:
    index, meta = _load_user_store(user_id)
    if index.ntotal == 0 or not meta:
        raise HTTPException(
            status_code=400,
            detail="No indexed document chunks found for your account. Upload a PDF first.",
        )

    q_emb = _embed_texts([question])
    search_k = min(max(top_k * 5, 25), index.ntotal)
    scores, indices = index.search(q_emb, search_k)

    q_tokens = set(re.findall(r"[a-zA-Z0-9_-]{2,}", question.lower()))
    allowed_set = set(document_ids) if document_ids else None

    candidates = []
    for sim, idx in zip(scores[0], indices[0]):
        if idx < 0 or idx >= len(meta):
            continue
        item = meta[idx]
        if allowed_set is not None and int(item["document_id"]) not in allowed_set:
            continue
        c_tokens = set(re.findall(r"[a-zA-Z0-9_-]{2,}", item["content"].lower()))
        lex_overlap = len(q_tokens & c_tokens) / max(1, len(q_tokens))
        hybrid_score = round(float(0.7 * float(sim) + 0.3 * lex_overlap), 4)
        candidates.append({**item, "score": hybrid_score})

    candidates.sort(key=lambda x: -x["score"])
    top_passages = candidates[:top_k]

    citations = [
        {
            "document_id": p["document_id"],
            "document_title": p["title"],
            "filename": p["filename"],
            "page_number": p["page_number"],
            "relevance_score": p["score"],
            "excerpt": p["content"][:320] + ("..." if len(p["content"]) > 320 else ""),
        }
        for p in top_passages
    ]

    gemini_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    gemini_model = (os.getenv("GEMINI_MODEL") or "gemini-2.5-flash").strip()

    if not top_passages or top_passages[0]["score"] < 0.04:
        return {
            "answer": (
                "The uploaded documents do not contain sufficiently relevant passages to answer this question. "
                "Please upload a paper covering this topic or rephrase your query."
            ),
            "citations": citations,
            "retrieved_passages": top_passages,
            "gemini_configured": bool(gemini_key),
            "model_used": gemini_model if gemini_key else "FAISS Hybrid Retrieval Only",
        }

    if not gemini_key:
        return {
            "answer": (
                "Gemini API key is not configured (`GEMINI_API_KEY` is empty in `ai-service/.env`), so LLM synthesis is disabled. "
                "Below are the top passages retrieved directly from your uploaded PDFs via FAISS vector search with document and page citations. "
                "Add a valid `GEMINI_API_KEY` to enable full Gemini-synthesized answers."
            ),
            "citations": citations,
            "retrieved_passages": top_passages,
            "gemini_configured": False,
            "model_used": "FAISS Local Vector Search (No Gemini Key Configured)",
        }

    try:
        from langchain_google_genai import ChatGoogleGenerativeAI
        from langchain_core.messages import HumanMessage, SystemMessage

        context_blocks = "\n\n".join(
            f"[Source: {p['title']} | File: {p['filename']} | Page {p['page_number']}]\n{p['content']}"
            for p in top_passages
        )

        llm = ChatGoogleGenerativeAI(
            model=gemini_model,
            google_api_key=gemini_key,
            temperature=0.15,
        )
        messages = [
            SystemMessage(
                content=(
                    "You are BioNova AI, a rigorous biomedical research assistant. "
                    "Answer the researcher's question using ONLY the provided document excerpts. "
                    "Always cite the supporting document title and page number in brackets, e.g. [Paper Title, Page 3]. "
                    "If comparing papers, clearly state which paper supports each point. "
                    "If the provided excerpts do not contain the answer, explicitly say so and do not invent information."
                )
            ),
            HumanMessage(
                content=f"Retrieved Context:\n{context_blocks}\n\nResearcher Question: {question}"
            ),
        ]
        response = llm.invoke(messages)
        raw_content = response.content
        if isinstance(raw_content, list):
            answer_text = "\n".join(
                block.get("text", str(block)) if isinstance(block, dict) else str(block)
                for block in raw_content
            )
        else:
            answer_text = str(raw_content)

        return {
            "answer": answer_text,
            "citations": citations,
            "retrieved_passages": top_passages,
            "gemini_configured": True,
            "model_used": f"LangChain + {gemini_model}",
        }
    except Exception as exc:
        return {
            "answer": (
                f"Gemini API call failed ({exc}). Displaying the FAISS-retrieved document passages and citations below without fabricating an LLM answer."
            ),
            "citations": citations,
            "retrieved_passages": top_passages,
            "gemini_configured": True,
            "model_used": "FAISS Retrieval Fallback",
        }
