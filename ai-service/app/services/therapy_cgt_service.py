from typing import Any, Dict, List
import joblib
import pandas as pd

from app.ml.train_models import DATA_DIR, MODELS_DIR, train_all_models

_TH_CACHE: Dict[str, Any] = {}


def _get_therapy_assets():
    if not _TH_CACHE:
        meta = train_all_models(force=False)
        _TH_CACHE["meta"] = meta
        _TH_CACHE["df"] = pd.read_csv(DATA_DIR / "therapy_biomarker_dataset.csv")
        _TH_CACHE["model"] = joblib.load(MODELS_DIR / "therapy_sensitivity_rf.joblib")
    return _TH_CACHE


def predict_therapy(
    disease_type: str,
    biomarkers: List[str],
    mutations: List[str],
    biological_profile: Dict[str, Any],
) -> Dict[str, Any]:
    assets = _get_therapy_assets()
    df = assets["df"]
    rf_pipe = assets["model"]

    query_terms = [t.strip().lower() for t in [disease_type, *biomarkers, *mutations] if t and t.strip()]
    candidates = []

    for _, row in df.iterrows():
        row_text = (
            f"{row['disease_type']} {row['biomarker']} {row['mutation']} {row['therapy_name']} {row['mechanism']}"
        ).lower()
        disease_match = disease_type.strip().lower() in str(row["disease_type"]).lower() or str(row["disease_type"]).lower() in disease_type.strip().lower()
        biomarker_hits = [b for b in biomarkers if b.strip() and b.strip().lower() in row_text]
        mutation_hits = [m for m in mutations if m.strip() and m.strip().lower() in row_text]
        overlap_score = (2.0 if disease_match else 0.0) + len(biomarker_hits) * 2.5 + len(mutation_hits) * 3.0

        if overlap_score > 0:
            combo_input = f"{disease_type} {' '.join(biomarkers)} {' '.join(mutations)} {row['therapy_name']}"
            ml_prob = float(rf_pipe.predict_proba([combo_input])[0][1])
            ref_score = float(row["response_score"])
            combined_score = round(min(0.99, (0.65 * ref_score + 0.35 * ml_prob)), 3)
            candidates.append(
                {
                    "therapy_name": row["therapy_name"],
                    "mechanism": row["mechanism"],
                    "matched_disease": row["disease_type"],
                    "matched_biomarker": row["biomarker"],
                    "matched_mutation": row["mutation"],
                    "sensitivity_label": row["sensitivity_label"],
                    "predicted_response_score": combined_score,
                    "ml_sensitivity_probability": round(ml_prob, 3),
                    "evidence_source": row["evidence_source"],
                    "limitations": row["limitations"],
                    "match_strength": overlap_score,
                }
            )

    candidates.sort(key=lambda c: (-c["match_strength"], -c["predicted_response_score"]))
    top_candidates = candidates[:6]

    if not top_candidates:
        return {
            "disease_type": disease_type,
            "biomarkers": biomarkers,
            "mutations": mutations,
            "biological_profile": biological_profile,
            "candidate_therapies": [],
            "confidence": "No validated benchmark match found",
            "model_name": "BioNova Biomarker-Therapy RandomForest + Curated FDA/CIViC Evidence",
            "model_version": "1.0.0",
            "supporting_evidence": [
                f"Searched curated FDA/CIViC/DepMap benchmark ({len(df)} entries) for disease '{disease_type}', biomarkers {biomarkers}, mutations {mutations}."
            ],
            "explanation": (
                "No validated biomarker-therapy match was found in the current curated dataset for the supplied combination. "
                "BioNova AI does not fabricate therapy response predictions without supporting dataset evidence."
            ),
            "limitations": (
                "Research support only; NOT clinical treatment advice. Curated benchmark covers selected oncology and monogenic indications."
            ),
        }

    evidence = [
        f"{c['therapy_name']} ({c['matched_biomarker']} / {c['matched_mutation']}): {c['evidence_source']}"
        for c in top_candidates
    ]

    return {
        "disease_type": disease_type,
        "biomarkers": biomarkers,
        "mutations": mutations,
        "biological_profile": biological_profile,
        "candidate_therapies": top_candidates,
        "confidence": f"Benchmark-backed ({len(top_candidates)} matched record(s), RF probability + published score)",
        "model_name": "BioNova Biomarker-Therapy RandomForest + Curated FDA/CIViC Evidence",
        "model_version": "1.0.0",
        "supporting_evidence": evidence,
        "explanation": (
            f"Matched {len(top_candidates)} research therapy candidate(s) for {disease_type} based on biomarkers "
            f"({', '.join(biomarkers) if biomarkers else 'none specified'}) and mutations ({', '.join(mutations) if mutations else 'none specified'}). "
            f"Top-ranked research candidate: {top_candidates[0]['therapy_name']} ({top_candidates[0]['sensitivity_label']})."
        ),
        "limitations": (
            "For biomedical research exploration only—not a clinical treatment recommendation. "
            "Model sensitivity probabilities are derived from a curated benchmark of published trials and DepMap/CIViC records; patient-specific factors and clinical guidelines must govern medical decisions."
        ),
    }


CGT_KNOWLEDGE_BASE = [
    {
        "category": "cell_therapy",
        "modality": "CAR-T Cell Therapy",
        "target_antigens_or_genes": ["CD19", "BCMA", "CD22", "B-ALL", "DLBCL", "MYELOMA", "LEUKEMIA", "LYMPHOMA"],
        "indications": ["Acute Lymphoblastic Leukemia", "Diffuse Large B-Cell Lymphoma", "Multiple Myeloma", "B-Cell Malignancy"],
        "approach_name": "Autologous / Allogeneic CAR-T Engineering",
        "mechanism": "T cells engineered with chimeric antigen receptors (scFv + CD3zeta + 4-1BB/CD28 costimulatory domain) for MHC-independent target lysis.",
        "delivery_or_platform": "Lentiviral or gammaretroviral ex vivo transduction (or CRISPR knock-in at TRAC locus)",
        "key_examples": "Tisagenlecleucel (CD19), Axicabtagene ciloleucel (CD19), Ciltacabtagene autoleucel (BCMA)",
        "risks_and_limitations": "Cytokine release syndrome (CRS), ICANS neurotoxicity, antigen-loss relapse, manufacturing turnaround time.",
        "evidence": "FDA-approved CAR-T trials (ELIANA, ZUMA-1, CARTITUDE-1)",
    },
    {
        "category": "cell_therapy",
        "modality": "Stem Cell Therapy (HSC / iPSC)",
        "target_antigens_or_genes": ["HBB", "BCL11A", "WAS", "ADA", "RPE", "DOPAMINERGIC", "BETA CELL", "SICKLE", "THALASSEMIA"],
        "indications": ["Sickle Cell Disease", "Beta-Thalassemia", "Primary Immunodeficiency", "Retinal Degeneration", "Neurodegenerative Research"],
        "approach_name": "Autologous CD34+ HSC / iPSC-Derived Regenerative Cell Therapy",
        "mechanism": "Engraftment of multipotent hematopoietic stem cells or lineage-differentiated iPSC derivatives to reconstitute functional cell populations.",
        "delivery_or_platform": "Ex vivo CD34+ mobilization, conditioning, and ex vivo modification or directed iPSC differentiation",
        "key_examples": "Exagamglogene autotemcel (BCL11A-edited HSCs), Lovotibeglogene autotemcel",
        "risks_and_limitations": "Myeloablative conditioning toxicity, engraftment failure, tumorigenicity QC requirements for iPSC products.",
        "evidence": "CLIMB SCD-121 & HGB-206 published clinical studies",
    },
    {
        "category": "gene_therapy",
        "modality": "AAV Gene Replacement",
        "target_antigens_or_genes": ["SMN1", "RPE65", "F8", "F9", "DMD", "GAA", "SMA", "HEMOPHILIA", "RETINAL"],
        "indications": ["Spinal Muscular Atrophy", "RPE65 Retinal Dystrophy", "Hemophilia A/B", "Duchenne Muscular Dystrophy"],
        "approach_name": "Recombinant AAV Episomal Gene Replacement",
        "mechanism": "Non-integrating adeno-associated virus (AAV2, AAV5, AAV8, AAV9) delivers functional cDNA driven by tissue-specific promoters.",
        "delivery_or_platform": "In vivo systemic or localized vector administration (<=4.7 kb packaging limit)",
        "key_examples": "Onasemnogene abeparvovec (AAV9-SMN1), Voretigene neparvovec (AAV2-RPE65), Valoctocogene roxaparvovec (AAV5-F8)",
        "risks_and_limitations": "Pre-existing neutralizing anti-AAV antibodies, hepatotoxicity, dorsal root ganglion toxicity, ~4.7 kb cargo limit.",
        "evidence": "STR1VE, NCT00999609, GENEr8-1 clinical trials",
    },
    {
        "category": "gene_therapy",
        "modality": "CRISPR / Base & Prime Gene Editing",
        "target_antigens_or_genes": ["BCL11A", "TTR", "PCSK9", "HBB", "KLKB1", "SERPINA1", "ATTR", "TRANSTHYRETIN"],
        "indications": ["Sickle Cell Disease", "Transthyretin Amyloidosis (ATTR)", "Hereditary Angioedema", "Monogenic Disorders"],
        "approach_name": "CRISPR-Cas9 / Base Editing Targeted Sequence Correction",
        "mechanism": "Programmable RNA-guided nuclease or deaminase induces targeted indels (NHEJ), HDR correction, or single-base conversion without DSBs.",
        "delivery_or_platform": "LNP-encapsulated mRNA + sgRNA (liver in vivo) or RNP electroporation (ex vivo HSCs/T cells)",
        "key_examples": "Exagamglogene autotemcel (ex vivo Cas9), NTLA-2001 (in vivo LNP-CRISPR for TTR)",
        "risks_and_limitations": "Off-target DNA/RNA editing, chromosomal translocations/large deletions on DSBs, LNP extra-hepatic delivery limits.",
        "evidence": "Gillmore et al. NEJM (NTLA-2001); Frangoul et al. NEJM (CTX001/Casgevy)",
    },
    {
        "category": "gene_therapy",
        "modality": "Lentiviral Ex Vivo Gene Addition",
        "target_antigens_or_genes": ["ABCD1", "ARSA", "WAS", "HBB", "ADA", "FANCA", "ALD", "MLD"],
        "indications": ["Beta-Thalassemia", "Cerebral Adrenoleukodystrophy", "Metachromatic Leukodystrophy", "Wiskott-Aldrich Syndrome"],
        "approach_name": "Self-Inactivating (SIN) Lentiviral Ex Vivo Gene Addition",
        "mechanism": "Stable genomic integration of therapeutic transgene into autologous HSCs, supporting durable daughter-cell expression.",
        "delivery_or_platform": "Ex vivo transduction of CD34+ HSPCs with SIN lentiviral vector",
        "key_examples": "Betibeglogene autotemcel, Elivaldogene autotemcel, Atidarsagene autotemcel",
        "risks_and_limitations": "Insertional oncogenesis surveillance required (long-term FDA follow-up), vector copy number variability.",
        "evidence": "HGB-207/212 & Starbeam/OTL-200 clinical literature",
    },
]


def analyze_cell_gene_therapy(
    therapy_category: str,
    disease_indication: str,
    modality: str,
    biological_profile: Dict[str, Any],
    genetic_info: Dict[str, Any],
) -> Dict[str, Any]:
    text_blob = " ".join(
        [
            disease_indication or "",
            modality or "",
            str(genetic_info or {}),
            str(biological_profile or {}),
        ]
    ).upper()

    scored = []
    for entry in CGT_KNOWLEDGE_BASE:
        if therapy_category in ("cell_therapy", "gene_therapy") and entry["category"] != therapy_category:
            continue
        keyword_hits = [kw for kw in entry["target_antigens_or_genes"] if kw in text_blob]
        indication_hits = [ind for ind in entry["indications"] if ind.upper() in text_blob or any(w in text_blob for w in ind.upper().split() if len(w) > 4)]
        modality_hit = 1 if modality and modality != "All modalities" and modality.lower() in entry["modality"].lower() else 0
        relevance = len(keyword_hits) * 3 + len(indication_hits) * 2 + modality_hit * 2
        scored.append((relevance, keyword_hits, indication_hits, entry))

    scored.sort(key=lambda x: -x[0])
    # Always return comparative candidates within the selected category, clearly flagging direct keyword match vs exploratory comparison
    candidates = []
    for relevance, kw_hits, ind_hits, entry in scored:
        fit_label = (
            "Strong Research Alignment"
            if relevance >= 4
            else "Moderate / Exploratory Alignment"
            if relevance >= 1
            else "General Modality Comparison"
        )
        candidates.append(
            {
                "category": entry["category"],
                "modality": entry["modality"],
                "approach_name": entry["approach_name"],
                "alignment_level": fit_label,
                "matched_markers": kw_hits + ind_hits,
                "mechanism": entry["mechanism"],
                "delivery_or_platform": entry["delivery_or_platform"],
                "documented_examples": entry["key_examples"],
                "risks_and_limitations": entry["risks_and_limitations"],
                "supporting_evidence": entry["evidence"],
            }
        )

    return {
        "therapy_category": therapy_category,
        "disease_indication": disease_indication,
        "modality": modality,
        "biological_profile": biological_profile,
        "genetic_info": genetic_info,
        "candidate_approaches": candidates,
        "confidence": "Literature & FDA-Benchmark Comparative Planning",
        "model_name": "BioNova Cell & Gene Therapy Evidence Comparator",
        "model_version": "1.0.0",
        "supporting_evidence": [c["supporting_evidence"] for c in candidates],
        "explanation": (
            f"Evaluated {len(candidates)} cell and/or gene therapy research modalities for '{disease_indication}'. "
            f"Top alignment: {candidates[0]['modality']} ({candidates[0]['alignment_level']})."
            if candidates
            else "No matching modality entries found."
        ),
        "limitations": (
            "This module provides structured scientific comparisons of cell & gene therapy modalities for research planning ONLY. "
            "It does NOT generate personalized clinical treatment decisions; vector eligibility, serostatus, conditioning tolerance, and regulatory trial criteria require specialist medical evaluation."
        ),
    }
