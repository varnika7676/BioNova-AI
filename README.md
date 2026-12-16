# BioNova AI — AI for Drug Discovery and Cell & Gene Therapies

Tagline: *Accelerating Biomedical Discovery Through Artificial Intelligence.*

## Architecture
- `frontend/` — React 18 + Vite + Tailwind CSS + Recharts + Lucide React + Axios
- `backend/` — Node.js + Express REST API + JWT Auth + PostgreSQL (`pg`) + PDFKit Report Export
- `database/` — Normalized PostgreSQL relational schema (`schema.sql` for `bionova_db`)
- `ai-service/` — Python FastAPI + RDKit + BioPython + Scikit-learn + XGBoost + FAISS + LangChain/Gemini RAG

## Modules Implemented
1. **Authentication & Account Management** (`/register`, `/login`, `/settings`)
2. **Dynamic Research Dashboard** (`/dashboard`) — Live PostgreSQL stats & Recharts analytics
3. **AI Drug Discovery** (`/drug-discovery`) — RDKit descriptors, 2D SVG depiction, PubChem/ChEMBL lookup, XGBoost ESOL & drug-likeness ranking
4. **Mutation Analysis** (`/mutation-analysis`) — BioPython sequence validation, pairwise alignment, variant calling, NCBI ClinVar query
5. **AI Therapy Prediction** (`/therapy-prediction`) — RandomForest + curated FDA/CIViC/DepMap biomarker matching
6. **ADMET Analysis** (`/admet`) — 5-category ADMET ML evaluation + risk charts
7. **CRISPR Safety Analysis** (`/crispr-safety`) — Guide RNA GC/Tm validation, PAM check, seed-weighted off-target scoring
8. **Cell & Gene Therapy Planning** (`/cell-gene-therapy`) — CAR-T, stem cell, AAV, lentiviral, and CRISPR editing comparator
9. **AI Biomedical Research Assistant** (`/assistant`) — PDF ingestion, chunking, FAISS vector search, Gemini RAG synthesis
10. **Centralized Reports & PDF Export** (`/reports`) — Search, filter, inspect, and download PDF reports

## Environment Configuration
1. **PostgreSQL**: Create database `bionova_db`, run `database/schema.sql` (or let `backend` auto-apply it on startup), and set `PGPASSWORD` (or `DATABASE_URL`) in `backend/.env`.
2. **Gemini API (Optional for local FAISS retrieval, required for Gemini LLM synthesis)**: Set `GEMINI_API_KEY` in `ai-service/.env`.

## Running Locally
```powershell
# 1. Start Python AI/ML Service (port 8000)
cd ai-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Start Node.js Backend (port 5000)
cd backend
npm start

# 3. Start React Frontend (port 5173)
cd frontend
npm run dev
```
