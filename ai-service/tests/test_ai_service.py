import unittest
from fastapi.testclient import TestClient
from app.main import app


def build_minimal_pdf(text: str) -> bytes:
    stream = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode("latin-1")
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("latin-1")
        + stream
        + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return bytes(out)


class TestBioNovaAiService(unittest.TestCase):
    def test_health_and_datasets(self):
        with TestClient(app) as c:
            res = c.get("/health")
            self.assertEqual(res.status_code, 200)
            data = res.json()
            self.assertEqual(data["status"], "ok")
            self.assertIn("esol_solubility_xgb", data["models_loaded"])

            ds = c.get("/api/ml/datasets")
            self.assertEqual(ds.status_code, 200)
            self.assertEqual(len(ds.json()["datasets"]), 2)

    def test_drug_discovery_and_admet(self):
        with TestClient(app) as c:
            dd = c.post(
                "/api/ml/drug-discovery/analyze",
                json={
                    "compound_name": "Aspirin",
                    "smiles": "CC(=O)OC1=CC=CC=C1C(=O)O",
                    "protein_target": "COX-1",
                },
            )
            self.assertEqual(dd.status_code, 200)
            body = dd.json()
            self.assertEqual(body["compound_name"], "Aspirin")
            self.assertTrue(175 < body["molecular_weight"] < 185)
            self.assertIn("<svg", body["structure_svg"])

            admet = c.post(
                "/api/ml/admet/analyze",
                json={"compound_name": "Aspirin", "smiles": "CC(=O)OC1=CC=CC=C1C(=O)O"},
            )
            self.assertEqual(admet.status_code, 200)
            abody = admet.json()
            for key in ("absorption", "distribution", "metabolism", "excretion", "toxicity"):
                self.assertIn(key, abody)

    def test_mutation_and_crispr(self):
        with TestClient(app) as c:
            mut = c.post(
                "/api/ml/mutation/analyze",
                json={
                    "gene_symbol": "EGFR",
                    "mutation_notation": "L858R",
                    "reference_sequence": "GATCACAGATTTTGGGCTGGCCAAACTGCTGGGT",
                    "sample_sequence": "GATCACAGATTTTGGGCGGGCCAAACTGCTGGGT",
                },
            )
            self.assertEqual(mut.status_code, 200)
            mbody = mut.json()
            self.assertGreaterEqual(len(mbody["variants"]), 1)
            self.assertEqual(mbody["variants"][0]["reference_allele"], "T")
            self.assertEqual(mbody["variants"][0]["alternative_allele"], "G")

            crispr = c.post(
                "/api/ml/crispr/analyze",
                json={
                    "guide_rna": "CTAACAGTTGCTTTTATCAC",
                    "target_sequence": "TTTCTAACAGTTGCTTTTATCACAGGCTCCAGGAAG",
                    "organism": "Homo sapiens",
                    "genome_version": "GRCh38",
                    "pam_site": "NGG",
                },
            )
            self.assertEqual(crispr.status_code, 200)
            cbody = crispr.json()
            self.assertEqual(len(cbody["intended_target_matches"]), 1)
            self.assertTrue(0 < cbody["specificity_score"] <= 100)

    def test_therapy_and_cell_gene_therapy(self):
        with TestClient(app) as c:
            th = c.post(
                "/api/ml/therapy/predict",
                json={
                    "disease_type": "Non-Small Cell Lung Cancer",
                    "biomarkers": ["EGFR"],
                    "mutations": ["EGFR L858R"],
                    "biological_profile": {},
                },
            )
            self.assertEqual(th.status_code, 200)
            tbody = th.json()
            self.assertGreaterEqual(len(tbody["candidate_therapies"]), 1)
            self.assertEqual(tbody["candidate_therapies"][0]["therapy_name"], "Osimertinib")

            cgt = c.post(
                "/api/ml/cell-gene-therapy/analyze",
                json={
                    "therapy_category": "gene_therapy",
                    "disease_indication": "Sickle Cell Disease",
                    "modality": "All modalities",
                    "biological_profile": {},
                    "genetic_info": {"gene": "BCL11A"},
                },
            )
            self.assertEqual(cgt.status_code, 200)
            self.assertGreaterEqual(len(cgt.json()["candidate_approaches"]), 1)

    def test_rag_pdf_ingest_query_delete(self):
        pdf_bytes = build_minimal_pdf(
            "EGFR L858R sensitizing kinase mutation responds to Osimertinib and CRISPR-Cas9 targets BCL11A."
        )
        with TestClient(app) as c:
            ing = c.post(
                "/api/rag/ingest",
                data={"user_id": "9999", "document_id": "101", "title": "EGFR Study"},
                files={"file": ("egfr_study.pdf", pdf_bytes, "application/pdf")},
            )
            self.assertEqual(ing.status_code, 200)
            self.assertEqual(ing.json()["page_count"], 1)
            self.assertGreaterEqual(len(ing.json()["chunks"]), 1)

            q = c.post(
                "/api/rag/query",
                json={
                    "user_id": 9999,
                    "question": "What is EGFR L858R?",
                    "document_ids": [101],
                },
            )
            self.assertEqual(q.status_code, 200)
            qbody = q.json()
            self.assertGreaterEqual(len(qbody["citations"]), 1)
            self.assertEqual(qbody["citations"][0]["document_title"], "EGFR Study")

            d = c.delete("/api/rag/documents/101?user_id=9999")
            self.assertEqual(d.status_code, 200)
            self.assertGreaterEqual(d.json()["removed"], 1)


if __name__ == "__main__":
    unittest.main()
