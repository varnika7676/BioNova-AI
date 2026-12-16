import json
from pathlib import Path
from typing import Any, Dict, Optional
import joblib
import numpy as np
from fastapi import HTTPException

from app.ml.chemistry import (
    compute_descriptors,
    descriptors_to_feature_vector,
    parse_molecule_input,
    render_molecule_svg,
)
from app.ml.train_models import MODELS_DIR, train_all_models

_MODELS_CACHE: Dict[str, Any] = {}


def _get_models():
    if not _MODELS_CACHE:
        meta = train_all_models(force=False)
        _MODELS_CACHE["meta"] = meta
        _MODELS_CACHE["esol"] = joblib.load(MODELS_DIR / "esol_solubility_xgb.joblib")
        _MODELS_CACHE["bbbp"] = joblib.load(MODELS_DIR / "bbbp_classifier_xgb.joblib")
        _MODELS_CACHE["cyp3a4"] = joblib.load(MODELS_DIR / "cyp3a4_classifier_rf.joblib")
        _MODELS_CACHE["toxicity"] = joblib.load(MODELS_DIR / "toxicity_classifier_xgb.joblib")
    return _MODELS_CACHE


def analyze_drug_discovery(
    compound_name: str = "",
    smiles: str = "",
    protein_target: str = "",
    structure_file_content: Optional[str] = None,
    structure_file_ext: Optional[str] = None,
) -> Dict[str, Any]:
    mol, canonical_smiles, resolved_name, ext_meta = parse_molecule_input(
        compound_name=compound_name,
        smiles=smiles,
        structure_file_content=structure_file_content,
        structure_file_ext=structure_file_ext,
    )
    if mol is None:
        raise HTTPException(
            status_code=400,
            detail=(
                "Could not parse molecular structure. Provide a valid SMILES string, "
                "supported .smi/.mol/.sdf file, or a known compound name."
            ),
        )

    models = _get_models()
    desc = compute_descriptors(mol)
    X = np.array([descriptors_to_feature_vector(desc)], dtype=float)

    pred_logs = round(float(models["esol"].predict(X)[0]), 3)
    bbb_prob = round(float(models["bbbp"].predict_proba(X)[0][1]), 3)
    tox_prob = round(float(models["toxicity"].predict_proba(X)[0][1]), 3)
    svg = render_molecule_svg(mol)

    # Composite drug-likeness & physicochemical research score (0-100), not clinical efficacy
    sol_component = max(0.0, min(1.0, (pred_logs + 7.0) / 7.0))
    qed_component = desc["qed"]
    lipinski_penalty = desc["lipinski_violations"] * 0.12
    safety_component = 1.0 - tox_prob
    candidate_score = round(
        max(0.0, min(100.0, (0.45 * qed_component + 0.30 * sol_component + 0.25 * safety_component - lipinski_penalty) * 100)),
        1,
    )

    esol_meta = models["meta"]["models"]["esol_solubility_xgb"]
    tox_meta = models["meta"]["models"]["toxicity_classifier_xgb"]

    ranking_tier = (
        "High Physicochemical Priority"
        if candidate_score >= 70
        else "Moderate Physicochemical Priority"
        if candidate_score >= 45
        else "Low Physicochemical Priority"
    )

    evidence = [
        f"RDKit computed exact descriptors for canonical SMILES: {canonical_smiles}",
        f"Lipinski Rule of 5 violations: {desc['lipinski_violations']} (MW={desc['molecular_weight']} Da, LogP={desc['logp']})",
        f"XGBoost ESOL model (5-fold CV R²={esol_meta['cv_r2']}, RMSE={esol_meta['cv_rmse']}) predicted LogS={pred_logs} mol/L",
    ]
    if ext_meta.get("pubchem"):
        evidence.append(f"PubChem CID {ext_meta['pubchem']['cid']} verified ({ext_meta['pubchem']['url']})")
    if ext_meta.get("chembl"):
        evidence.append(
            f"ChEMBL {ext_meta['chembl']['chembl_id']} (Max clinical phase: {ext_meta['chembl'].get('max_phase')})"
        )

    explanation = (
        f"{resolved_name} (MW {desc['molecular_weight']} Da, QED {desc['qed']}, LogP {desc['logp']}, TPSA {desc['tpsa']} Å²) "
        f"achieved a computational drug-likeness research score of {candidate_score}/100 ({ranking_tier}). "
        f"Predicted aqueous solubility is LogS {pred_logs} mol/L and structural toxicity alert probability is {round(tox_prob * 100, 1)}%."
    )
    if protein_target:
        explanation += f" Evaluated as a screening candidate against target context: {protein_target} (structure-based docking is not performed by this descriptor model)."

    return {
        "compound_name": resolved_name,
        "smiles": canonical_smiles,
        "protein_target": protein_target,
        "molecular_weight": desc["molecular_weight"],
        "structure_svg": svg,
        "descriptors": desc,
        "predicted_properties": {
            "predicted_logs_mol_l": pred_logs,
            "solubility_class": "Soluble" if pred_logs > -2 else "Moderately Soluble" if pred_logs > -4 else "Poorly Soluble",
            "bbb_permeability_prob": bbb_prob,
            "toxicity_alert_prob": tox_prob,
            "lipinski_pass": desc["lipinski_violations"] <= 1,
            "ranking_tier": ranking_tier,
        },
        "candidate_score": candidate_score,
        "confidence": f"CV R² {esol_meta['cv_r2']} (Solubility) | CV Acc {tox_meta['cv_accuracy']} (Toxicity Alert)",
        "model_name": f"{esol_meta['name']} + RDKit QED/Descriptors",
        "model_version": esol_meta["version"],
        "data_source": ext_meta["source"],
        "external_links": {
            "pubchem": ext_meta.get("pubchem"),
            "chembl": ext_meta.get("chembl"),
        },
        "supporting_evidence": evidence,
        "explanation": explanation,
        "limitations": (
            "Computational predictions reflect physicochemical descriptors and small-molecule benchmark models only. "
            "They do NOT measure target binding affinity, in vivo efficacy, or clinical safety and cannot claim a compound is an effective medicine."
        ),
    }


def analyze_admet(
    compound_name: str = "",
    smiles: str = "",
    structure_file_content: Optional[str] = None,
    structure_file_ext: Optional[str] = None,
) -> Dict[str, Any]:
    mol, canonical_smiles, resolved_name, ext_meta = parse_molecule_input(
        compound_name=compound_name,
        smiles=smiles,
        structure_file_content=structure_file_content,
        structure_file_ext=structure_file_ext,
    )
    if mol is None:
        raise HTTPException(
            status_code=400,
            detail="Invalid molecule input. Supply a valid SMILES string, structure file, or recognized compound name.",
        )

    models = _get_models()
    desc = compute_descriptors(mol)
    X = np.array([descriptors_to_feature_vector(desc)], dtype=float)

    pred_logs = round(float(models["esol"].predict(X)[0]), 3)
    bbb_prob = round(float(models["bbbp"].predict_proba(X)[0][1]), 3)
    cyp_prob = round(float(models["cyp3a4"].predict_proba(X)[0][1]), 3)
    tox_prob = round(float(models["toxicity"].predict_proba(X)[0][1]), 3)
    svg = render_molecule_svg(mol)

    # Absorption: Veber + Lipinski + LogS
    hia_favorable = desc["tpsa"] <= 140 and desc["rotatable_bonds"] <= 10 and desc["lipinski_violations"] <= 1
    absorption_score = round(max(0.05, min(0.98, (0.85 if hia_favorable else 0.40) + 0.03 * min(pred_logs + 4, 2))), 3)

    # Excretion heuristic indicator based on MW & LogP renal/hepatic clearance balance
    renal_clearance_favorable = desc["molecular_weight"] < 450 and desc["logp"] < 3.5
    excretion_score = round(0.76 if renal_clearance_favorable else 0.48, 3)

    risk_flags = sum(
        [
            not hia_favorable,
            cyp_prob >= 0.6,
            tox_prob >= 0.5,
            desc["lipinski_violations"] >= 2,
        ]
    )
    overall_risk = "High" if risk_flags >= 3 or tox_prob >= 0.65 else "Moderate" if risk_flags >= 1 else "Low"

    meta = models["meta"]["models"]
    confidence = (
        f"BBBP Acc {meta['bbbp_classifier_xgb']['cv_accuracy']} | "
        f"CYP3A4 Acc {meta['cyp3a4_classifier_rf']['cv_accuracy']} | "
        f"Tox Acc {meta['toxicity_classifier_xgb']['cv_accuracy']}"
    )

    return {
        "compound_name": resolved_name,
        "smiles": canonical_smiles,
        "structure_svg": svg,
        "descriptors": desc,
        "absorption": {
            "predicted_logs_mol_l": pred_logs,
            "oral_absorption_probability": absorption_score,
            "veber_rule_pass": desc["tpsa"] <= 140 and desc["rotatable_bonds"] <= 10,
            "risk": "Low" if hia_favorable else "Moderate",
            "summary": f"TPSA={desc['tpsa']} Å², Rotatable Bonds={desc['rotatable_bonds']}, Predicted LogS={pred_logs} mol/L.",
        },
        "distribution": {
            "bbb_penetration_probability": bbb_prob,
            "bbb_class": "BBB+" if bbb_prob >= 0.5 else "BBB-",
            "lipophilicity_logp": desc["logp"],
            "risk": "Moderate" if (desc["logp"] > 5 or desc["logp"] < -1) else "Low",
            "summary": f"XGBoost BBBP model predicts {round(bbb_prob * 100, 1)}% CNS permeability probability (LogP={desc['logp']}).",
        },
        "metabolism": {
            "cyp3a4_interaction_probability": cyp_prob,
            "cyp3a4_flag": "Likely Substrate/Inhibitor" if cyp_prob >= 0.5 else "Low CYP3A4 Liability",
            "risk": "High" if cyp_prob >= 0.7 else "Moderate" if cyp_prob >= 0.5 else "Low",
            "summary": f"RandomForest CYP3A4 model estimates {round(cyp_prob * 100, 1)}% CYP3A4 interaction likelihood.",
        },
        "excretion": {
            "clearance_balance_score": excretion_score,
            "primary_route_hint": "Renal-favorable physicochemical range" if renal_clearance_favorable else "Likely hepatic/biliary clearance",
            "risk": "Low" if renal_clearance_favorable else "Moderate",
            "summary": f"MW={desc['molecular_weight']} Da, LogP={desc['logp']} (lower MW and polarity favor renal elimination).",
        },
        "toxicity": {
            "toxicity_alert_probability": tox_prob,
            "alert_class": "Alert Flagged" if tox_prob >= 0.5 else "No Benchmark Alert",
            "risk": "High" if tox_prob >= 0.65 else "Moderate" if tox_prob >= 0.45 else "Low",
            "summary": f"XGBoost ClinTox/FDA alert model estimates {round(tox_prob * 100, 1)}% toxicity alert probability.",
        },
        "overall_risk": overall_risk,
        "confidence": confidence,
        "model_name": "BioNova ADMET Ensemble (XGBoost + RandomForest + RDKit)",
        "model_version": "1.0.0",
        "data_source": ext_meta["source"],
        "supporting_evidence": [
            f"RDKit canonical SMILES: {canonical_smiles}",
            f"Trained on {meta['bbbp_classifier_xgb']['n_samples']} curated MoleculeNet/ChEMBL benchmark compounds.",
            f"5-fold cross-validation accuracies: BBBP={meta['bbbp_classifier_xgb']['cv_accuracy']}, CYP3A4={meta['cyp3a4_classifier_rf']['cv_accuracy']}, Toxicity={meta['toxicity_classifier_xgb']['cv_accuracy']}.",
        ],
        "explanation": (
            f"ADMET screening of {resolved_name} indicates an overall {overall_risk} computational risk profile. "
            f"Oral absorption indicators are {'favorable' if hia_favorable else 'borderline'}, BBB probability is {round(bbb_prob * 100, 1)}%, "
            f"CYP3A4 interaction probability is {round(cyp_prob * 100, 1)}%, and toxicity alert probability is {round(tox_prob * 100, 1)}%."
        ),
        "limitations": (
            "ADMET outputs are derived from curated small-molecule benchmark models (n=40 reference drugs) and RDKit physicochemical rules. "
            "Excretion clearance route is a physicochemical heuristic. Experimental ADME assays (Caco-2, microsomal stability, hERG, Ames) are required."
        ),
    }
