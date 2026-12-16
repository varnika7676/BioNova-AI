import re
from typing import Any, Dict, List
import requests
from Bio.Align import PairwiseAligner
from Bio.Seq import Seq
from Bio.SeqUtils import MeltingTemp as mt, gc_fraction
from fastapi import HTTPException

VALID_DNA_RE = re.compile(r"^[ACGTN]+$")

# Curated reference panel of well-documented genomic target sites for local sequence comparison
REFERENCE_PANEL_LOCI = [
    {"gene": "TP53_exon7", "chr": "chr17:7674220", "seq": "ATGGGCGGCATGAACCGGAGGCCCATCCTCACCATCATCACACTGGAAGAC"},
    {"gene": "EGFR_exon21", "chr": "chr7:55191822", "seq": "GATCACAGATTTTGGGCTGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATA"},
    {"gene": "BRAF_exon15", "chr": "chr7:140753336", "seq": "GTCTAGCTACAGTGAAATCTCGATGGAGTGGGTCCCATCAGTTTGAACAGT"},
    {"gene": "BCL11A_enhancer", "chr": "chr2:60495265", "seq": "CTAACAGTTGCTTTTATCACAGGCTCCAGGAAGGGTTTGGCCTCTGATTAG"},
    {"gene": "PCSK9_exon1", "chr": "chr1:55039974", "seq": "ATGGGCACCGTCAGCTCCAGGCGGTCCTGGTGGCCGCTGCCACTGCTGCTG"},
    {"gene": "VEGFA_site1", "chr": "chr6:43770800", "seq": "GGGTGGGGGGAGTTTGCTCCTGGACCCCCGGGCTGCCGGTCGGAGGCAGCC"},
]

CLINVAR_CURATED_NOTES = {
    "EGFR": {
        "L858R": ("Pathogenic (Drug Response)", "ClinVar Variation ID 16609 — Sensitizing exon 21 variant in NSCLC"),
        "T790M": ("Pathogenic / Drug Resistance", "ClinVar Variation ID 16611 — Gatekeeper resistance to 1st-gen EGFR TKIs"),
    },
    "BRAF": {
        "V600E": ("Pathogenic", "ClinVar Variation ID 13961 — Constitutive MAPK pathway activation"),
    },
    "TP53": {
        "R248W": ("Pathogenic", "ClinVar Variation ID 12347 — DNA-binding domain hotspot missense variant"),
    },
    "HBB": {
        "E6V": ("Pathogenic", "ClinVar Variation ID 15333 — Sickle cell beta-globin variant (c.20A>T)"),
    },
}


def _clean_dna(seq_raw: str) -> str:
    lines = [ln.strip() for ln in (seq_raw or "").splitlines() if ln.strip() and not ln.strip().startswith(">")]
    return re.sub(r"\s+", "", "".join(lines)).upper()


def _query_ncbi_clinvar(gene_symbol: str, notation: str) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    if not gene_symbol and not notation:
        return results
    term_parts = []
    if gene_symbol:
        term_parts.append(f"{gene_symbol}[gene]")
    if notation:
        term_parts.append(notation)
    query = " AND ".join(term_parts)
    try:
        esearch = requests.get(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
            params={"db": "clinvar", "term": query, "retmax": 5, "retmode": "json"},
            timeout=4.5,
        )
        if esearch.status_code != 200:
            return results
        ids = esearch.json().get("esearchresult", {}).get("idlist", [])
        if not ids:
            return results
        esum = requests.get(
            "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
            params={"db": "clinvar", "id": ",".join(ids), "retmode": "json"},
            timeout=4.5,
        )
        if esum.status_code != 200:
            return results
        data = esum.json().get("result", {})
        for uid in ids:
            item = data.get(str(uid))
            if not isinstance(item, dict):
                continue
            germline = item.get("germline_classification") or {}
            results.append(
                {
                    "clinvar_id": uid,
                    "title": item.get("title"),
                    "clinical_significance": germline.get("description")
                    or item.get("clinical_significance", {}).get("description")
                    or "Uncertain / Not specified",
                    "url": f"https://www.ncbi.nlm.nih.gov/clinvar/variation/{uid}/",
                    "source": "NCBI ClinVar E-utilities (Live)",
                }
            )
    except Exception:
        return results
    return results


def analyze_mutation(
    gene_symbol: str = "",
    reference_sequence: str = "",
    sample_sequence: str = "",
    mutation_notation: str = "",
) -> Dict[str, Any]:
    ref_clean = _clean_dna(reference_sequence)
    samp_clean = _clean_dna(sample_sequence)
    gene = (gene_symbol or "").strip().upper()
    notation = (mutation_notation or "").strip()

    if ref_clean and not VALID_DNA_RE.match(ref_clean):
        raise HTTPException(status_code=400, detail="Reference DNA sequence contains invalid characters (allowed: A, C, G, T, N).")
    if samp_clean and not VALID_DNA_RE.match(samp_clean):
        raise HTTPException(status_code=400, detail="Sample DNA sequence contains invalid characters (allowed: A, C, G, T, N).")
    if len(ref_clean) > 20000 or len(samp_clean) > 20000:
        raise HTTPException(status_code=400, detail="DNA sequences for pairwise alignment are limited to 20,000 bp per request.")

    variants: List[Dict[str, Any]] = []
    alignment_summary = None

    if ref_clean and samp_clean:
        aligner = PairwiseAligner()
        aligner.mode = "global"
        aligner.match_score = 2.0
        aligner.mismatch_score = -1.0
        aligner.open_gap_score = -2.0
        aligner.extend_gap_score = -0.5
        aln = aligner.align(ref_clean, samp_clean)[0]
        aligned_ref, aligned_samp = aln[0], aln[1]
        alignment_summary = {
            "score": float(aln.score),
            "reference_length": len(ref_clean),
            "sample_length": len(samp_clean),
            "gc_reference_pct": round(gc_fraction(Seq(ref_clean)) * 100, 2),
            "gc_sample_pct": round(gc_fraction(Seq(samp_clean)) * 100, 2),
        }

        ref_pos = 0
        for r_base, s_base in zip(aligned_ref, aligned_samp):
            if r_base != "-":
                ref_pos += 1
            if r_base != s_base:
                v_type = "Insertion" if r_base == "-" else "Deletion" if s_base == "-" else "SNV"
                variants.append(
                    {
                        "position": ref_pos if ref_pos > 0 else 1,
                        "reference_allele": r_base,
                        "alternative_allele": s_base,
                        "variant_type": v_type,
                        "hgvs_like": f"g.{ref_pos}{r_base}>{s_base}",
                    }
                )

    clinvar_hits = _query_ncbi_clinvar(gene, notation)
    curated_note = None
    if gene in CLINVAR_CURATED_NOTES and notation.upper() in CLINVAR_CURATED_NOTES[gene]:
        sig, note = CLINVAR_CURATED_NOTES[gene][notation.upper()]
        curated_note = {"clinical_significance": sig, "note": note, "source": "Curated ClinVar Reference"}

    if clinvar_hits:
        classification = clinvar_hits[0]["clinical_significance"]
        evidence = clinvar_hits
    elif curated_note:
        classification = curated_note["clinical_significance"]
        evidence = [curated_note]
    elif variants:
        classification = "Unannotated Sequence Variant (No ClinVar Match Provided)"
        evidence = [
            {
                "source": "BioPython PairwiseAligner",
                "note": f"Detected {len(variants)} sequence difference(s); submit exact genomic coordinates (VCF/rsID) for definitive ClinVar classification.",
            }
        ]
    else:
        classification = "No Sequence Variants Detected / No External Record Found"
        evidence = []

    if ref_clean and samp_clean:
        explanation = (
            f"BioPython global alignment compared {len(ref_clean)} bp reference vs {len(samp_clean)} bp sample "
            f"and identified {len(variants)} variant position(s). "
        )
    else:
        explanation = f"Evaluated variant query ({gene or 'Unspecified gene'} {notation}). "

    explanation += (
        f"Variant evidence status: {classification}. "
        + (f"Matched {len(clinvar_hits)} live NCBI ClinVar record(s)." if clinvar_hits else "No unverified disease association was inferred.")
    )

    return {
        "gene_symbol": gene,
        "reference_sequence": ref_clean,
        "sample_sequence": samp_clean,
        "mutation_notation": notation,
        "alignment_summary": alignment_summary,
        "variants": variants[:100],
        "classification": classification,
        "supporting_evidence": evidence,
        "model_name": "BioPython PairwiseAligner + NCBI ClinVar Annotator",
        "model_version": "1.0.0",
        "explanation": explanation,
        "limitations": (
            "Raw DNA sequence alignment without chromosome/transcript coordinates (HGVS/GRCh38) cannot definitively assign clinical pathogenicity. "
            "BioNova AI does not invent disease associations when ClinVar evidence is absent."
        ),
    }


def analyze_crispr(
    guide_rna: str,
    target_sequence: str = "",
    organism: str = "Homo sapiens",
    genome_version: str = "GRCh38",
    pam_site: str = "NGG",
) -> Dict[str, Any]:
    sgrna = re.sub(r"\s+", "", guide_rna or "").upper().replace("U", "T")
    if not re.match(r"^[ACGT]{17,30}$", sgrna):
        raise HTTPException(
            status_code=400,
            detail="Guide RNA must be 17–30 nucleotides using valid bases (A, C, G, T/U).",
        )

    protospacer = sgrna[:20] if len(sgrna) >= 20 else sgrna
    gc_pct = round(gc_fraction(Seq(protospacer)) * 100, 2)
    tm_c = round(float(mt.Tm_NN(Seq(protospacer))), 2)

    poly_t = "TTTT" in protospacer
    gc_optimal = 40.0 <= gc_pct <= 65.0

    # Scan user target sequence + curated panel for potential off-target windows (up to 4 mismatches)
    scan_pool = list(REFERENCE_PANEL_LOCI)
    target_clean = _clean_dna(target_sequence)
    if target_clean:
        if not VALID_DNA_RE.match(target_clean):
            raise HTTPException(status_code=400, detail="Target sequence contains invalid DNA bases.")
        scan_pool.insert(0, {"gene": "Provided_Target_DNA", "chr": "User_Target", "seq": target_clean})

    off_targets: List[Dict[str, Any]] = []
    intended_matches = []
    L = len(protospacer)

    for locus in scan_pool:
        seq = locus["seq"]
        if len(seq) < L:
            continue
        for i in range(0, len(seq) - L + 1):
            window = seq[i : i + L]
            mismatches = [idx for idx in range(L) if protospacer[idx] != window[idx]]
            mm_count = len(mismatches)
            if mm_count <= 4:
                # Seed region = last 10 bases nearest PAM
                seed_mismatches = sum(1 for m in mismatches if m >= max(0, L - 10))
                similarity = round(((L - mm_count) / L) * 100, 1)
                pam_downstream = seq[i + L : i + L + 3] if i + L + 3 <= len(seq) else "N/A"
                if mm_count == 0 and locus["gene"] == "Provided_Target_DNA":
                    intended_matches.append({"position": i + 1, "sequence": window, "pam_downstream": pam_downstream})
                else:
                    # CFD-inspired mismatch penalty heuristic
                    off_target_risk = round(
                        max(0.02, min(0.99, (1.0 - mm_count * 0.22) * (1.0 if seed_mismatches == 0 else 0.55 ** seed_mismatches))),
                        3,
                    )
                    off_targets.append(
                        {
                            "locus": locus["gene"],
                            "coordinates": f"{locus['chr']}+pos{i + 1}",
                            "sequence": window,
                            "mismatches": mm_count,
                            "seed_mismatches": seed_mismatches,
                            "similarity_pct": similarity,
                            "pam_downstream": pam_downstream,
                            "off_target_score": off_target_risk,
                        }
                    )

    off_targets.sort(key=lambda x: (-x["similarity_pct"], x["mismatches"]))
    high_risk_ot = sum(1 for ot in off_targets if ot["mismatches"] <= 2)

    specificity_score = 92.0
    if not gc_optimal:
        specificity_score -= 10.0
    if poly_t:
        specificity_score -= 12.0
    specificity_score -= high_risk_ot * 18.0
    specificity_score -= max(0, len(off_targets) - high_risk_ot) * 4.0
    specificity_score = round(max(10.0, min(99.0, specificity_score)), 1)

    risk_level = "High" if specificity_score < 55 or high_risk_ot >= 2 else "Moderate" if specificity_score < 80 or poly_t else "Low"

    return {
        "guide_rna": protospacer,
        "length": len(protospacer),
        "organism": organism,
        "genome_version": genome_version,
        "pam_site": pam_site,
        "gc_content_pct": gc_pct,
        "melting_temp_c": tm_c,
        "poly_t_termination_warning": poly_t,
        "gc_optimal": gc_optimal,
        "intended_target_matches": intended_matches,
        "specificity_score": specificity_score,
        "off_target_sites": off_targets[:25],
        "risk_level": risk_level,
        "model_name": "BioPython Seed-Weighted CRISPR Specificity Analyzer",
        "model_version": "1.0.0",
        "supporting_evidence": [
            f"Protospacer GC content: {gc_pct}% (recommended 40–65%), Tm: {tm_c}°C.",
            f"Scanned provided target sequence and {len(REFERENCE_PANEL_LOCI)} reference loci for <=4 mismatch alignments.",
            "Seed-region mismatches (PAM-proximal 10 nt) weighted per SpCas9 cleavage specificity literature.",
        ],
        "explanation": (
            f"Guide RNA {protospacer} ({len(protospacer)} nt, GC {gc_pct}%, Tm {tm_c}°C) achieved a local specificity score "
            f"of {specificity_score}/100 ({risk_level} risk) with {len(off_targets)} candidate off-target match(es) in the scanned sequence panel."
            + (" Warning: Contains poly-T (TTTT) Pol-III termination motif." if poly_t else "")
        ),
        "limitations": (
            f"Local scan checks only the provided target DNA and a small reference panel, NOT the complete {organism} ({genome_version}) genome. "
            "Comprehensive genome-wide safety requires full-genome alignment (e.g., CRISPOR or Cas-OFFinder against full GRCh38 FASTA) plus GUIDE-seq/CIRCLE-seq validation."
        ),
    }
