import os
from typing import Any, Dict, List, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

from app.ml.train_models import train_all_models
from app.services.drug_admet_service import analyze_admet, analyze_drug_discovery
from app.services.mutation_crispr_service import analyze_crispr, analyze_mutation
from app.services.rag_service import delete_document_vectors, ingest_pdf_bytes, query_rag
from app.services.therapy_cgt_service import analyze_cell_gene_therapy, predict_therapy

app = FastAPI(
    title="BioNova AI — Biomedical ML & RAG Service",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("ALLOWED_ORIGIN", "http://localhost:5000")],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    train_all_models(force=False)


class DrugDiscoveryRequest(BaseModel):
    compound_name: str = ""
    smiles: str = ""
    protein_target: str = ""
    structure_file_content: Optional[str] = None
    structure_file_ext: Optional[str] = None


class ADMETRequest(BaseModel):
    compound_name: str = ""
    smiles: str = ""
    structure_file_content: Optional[str] = None
    structure_file_ext: Optional[str] = None


class MutationRequest(BaseModel):
    gene_symbol: str = ""
    reference_sequence: str = ""
    sample_sequence: str = ""
    mutation_notation: str = ""


class CRISPRRequest(BaseModel):
    guide_rna: str
    target_sequence: str = ""
    organism: str = "Homo sapiens"
    genome_version: str = "GRCh38"
    pam_site: str = "NGG"


class TherapyRequest(BaseModel):
    disease_type: str
    biomarkers: List[str] = Field(default_factory=list)
    mutations: List[str] = Field(default_factory=list)
    biological_profile: Dict[str, Any] = Field(default_factory=dict)


class CGTRequest(BaseModel):
    therapy_category: str = "combined"
    disease_indication: str
    modality: str = "All modalities"
    biological_profile: Dict[str, Any] = Field(default_factory=dict)
    genetic_info: Dict[str, Any] = Field(default_factory=dict)


class RagQueryRequest(BaseModel):
    user_id: int
    question: str
    document_ids: Optional[List[int]] = None


@app.get("/health")
def health():
    meta = train_all_models(force=False)
    return {
        "status": "ok",
        "service": "bionova-ai-ml",
        "gemini_configured": bool((os.getenv("GEMINI_API_KEY") or "").strip()),
        "models_loaded": list(meta.get("models", {}).keys()),
    }


@app.get("/api/ml/datasets")
def get_datasets():
    meta = train_all_models(force=False)
    return meta


@app.post("/api/ml/drug-discovery/analyze")
def drug_discovery_endpoint(req: DrugDiscoveryRequest):
    return analyze_drug_discovery(
        compound_name=req.compound_name,
        smiles=req.smiles,
        protein_target=req.protein_target,
        structure_file_content=req.structure_file_content,
        structure_file_ext=req.structure_file_ext,
    )


@app.post("/api/ml/admet/analyze")
def admet_endpoint(req: ADMETRequest):
    return analyze_admet(
        compound_name=req.compound_name,
        smiles=req.smiles,
        structure_file_content=req.structure_file_content,
        structure_file_ext=req.structure_file_ext,
    )


@app.post("/api/ml/mutation/analyze")
def mutation_endpoint(req: MutationRequest):
    return analyze_mutation(
        gene_symbol=req.gene_symbol,
        reference_sequence=req.reference_sequence,
        sample_sequence=req.sample_sequence,
        mutation_notation=req.mutation_notation,
    )


@app.post("/api/ml/crispr/analyze")
def crispr_endpoint(req: CRISPRRequest):
    return analyze_crispr(
        guide_rna=req.guide_rna,
        target_sequence=req.target_sequence,
        organism=req.organism,
        genome_version=req.genome_version,
        pam_site=req.pam_site,
    )


@app.post("/api/ml/therapy/predict")
def therapy_endpoint(req: TherapyRequest):
    return predict_therapy(
        disease_type=req.disease_type,
        biomarkers=req.biomarkers,
        mutations=req.mutations,
        biological_profile=req.biological_profile,
    )


@app.post("/api/ml/cell-gene-therapy/analyze")
def cgt_endpoint(req: CGTRequest):
    return analyze_cell_gene_therapy(
        therapy_category=req.therapy_category,
        disease_indication=req.disease_indication,
        modality=req.modality,
        biological_profile=req.biological_profile,
        genetic_info=req.genetic_info,
    )


@app.post("/api/rag/ingest")
async def rag_ingest_endpoint(
    user_id: int = Form(...),
    document_id: int = Form(...),
    title: str = Form(...),
    file: UploadFile = File(...),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
    pdf_bytes = await file.read()
    return ingest_pdf_bytes(
        user_id=user_id,
        document_id=document_id,
        title=title,
        filename=file.filename,
        pdf_bytes=pdf_bytes,
    )


@app.post("/api/rag/query")
def rag_query_endpoint(req: RagQueryRequest):
    return query_rag(
        user_id=req.user_id,
        question=req.question,
        document_ids=req.document_ids,
    )


@app.delete("/api/rag/documents/{document_id}")
def rag_delete_endpoint(document_id: int, user_id: int):
    return delete_document_vectors(user_id=user_id, document_id=document_id)
