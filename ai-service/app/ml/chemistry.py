import os
from typing import Any, Dict, Optional, Tuple
import requests
from rdkit import Chem
from rdkit.Chem import Descriptors, QED, rdMolDescriptors
from rdkit.Chem.Draw import rdMolDraw2D


def parse_molecule_input(
    compound_name: str = "",
    smiles: str = "",
    structure_file_content: Optional[str] = None,
    structure_file_ext: Optional[str] = None,
) -> Tuple[Optional[Chem.Mol], str, str, Dict[str, Any]]:
    """
    Resolve a molecule from SMILES, uploaded structure file (.mol/.sdf/.smi), or PubChem/ChEMBL lookup.
    Returns (mol, canonical_smiles, resolved_name, external_metadata).
    """
    external_meta: Dict[str, Any] = {"source": "RDKit Direct Input", "pubchem": None, "chembl": None}
    resolved_smiles = (smiles or "").strip()
    resolved_name = (compound_name or "").strip()

    if structure_file_content:
        ext = (structure_file_ext or "").lower()
        if ext in ("mol", "sdf"):
            mol = Chem.MolFromMolBlock(structure_file_content)
            if mol is not None:
                canonical = Chem.MolToSmiles(mol)
                if not resolved_name:
                    resolved_name = mol.GetProp("_Name") if mol.HasProp("_Name") else "Uploaded Molecule"
                return mol, canonical, resolved_name, external_meta
        else:
            first_line = structure_file_content.strip().splitlines()[0].strip() if structure_file_content.strip() else ""
            tokens = first_line.split()
            if tokens:
                resolved_smiles = tokens[0]
                if len(tokens) > 1 and not resolved_name:
                    resolved_name = " ".join(tokens[1:])

    if not resolved_smiles and resolved_name:
        pubchem_info = lookup_pubchem_by_name(resolved_name)
        if pubchem_info:
            external_meta["pubchem"] = pubchem_info
            external_meta["source"] = "PubChem PUG REST + RDKit"
            resolved_smiles = pubchem_info.get("smiles", "")
        if not resolved_smiles:
            chembl_info = lookup_chembl_by_name(resolved_name)
            if chembl_info:
                external_meta["chembl"] = chembl_info
                external_meta["source"] = "ChEMBL REST API + RDKit"
                resolved_smiles = chembl_info.get("smiles", "")

    if not resolved_smiles:
        return None, "", resolved_name or "Unknown", external_meta

    mol = Chem.MolFromSmiles(resolved_smiles)
    if mol is None:
        return None, resolved_smiles, resolved_name or "Invalid SMILES", external_meta

    canonical_smiles = Chem.MolToSmiles(mol)
    if resolved_name and not external_meta["pubchem"]:
        pubchem_info = lookup_pubchem_by_name(resolved_name)
        if pubchem_info:
            external_meta["pubchem"] = pubchem_info
            external_meta["source"] = "PubChem PUG REST + RDKit"
    if resolved_name and not external_meta["chembl"]:
        chembl_info = lookup_chembl_by_name(resolved_name)
        if chembl_info:
            external_meta["chembl"] = chembl_info
            if external_meta["source"] == "RDKit Direct Input":
                external_meta["source"] = "ChEMBL REST API + RDKit"

    if not resolved_name:
        resolved_name = canonical_smiles[:36]

    return mol, canonical_smiles, resolved_name, external_meta


def lookup_pubchem_by_name(name: str) -> Optional[Dict[str, Any]]:
    try:
        url = (
            f"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/"
            f"{requests.utils.quote(name)}/property/"
            f"CanonicalSMILES,IsomericSMILES,MolecularFormula,MolecularWeight,IUPACName/JSON"
        )
        resp = requests.get(url, timeout=4.5)
        if resp.status_code != 200:
            return None
        props = resp.json().get("PropertyTable", {}).get("Properties", [])
        if not props:
            return None
        p = props[0]
        return {
            "cid": p.get("CID"),
            "smiles": p.get("CanonicalSMILES") or p.get("IsomericSMILES") or p.get("ConnectivitySMILES") or "",
            "molecular_formula": p.get("MolecularFormula"),
            "iupac_name": p.get("IUPACName"),
            "url": f"https://pubchem.ncbi.nlm.nih.gov/compound/{p.get('CID')}",
        }
    except Exception:
        return None


def lookup_chembl_by_name(name: str) -> Optional[Dict[str, Any]]:
    try:
        url = (
            f"https://www.ebi.ac.uk/chembl/api/data/molecule/search.json"
            f"?q={requests.utils.quote(name)}&limit=1"
        )
        resp = requests.get(url, timeout=4.5)
        if resp.status_code != 200:
            return None
        mols = resp.json().get("molecules", [])
        if not mols:
            return None
        m = mols[0]
        structs = m.get("molecule_structures") or {}
        return {
            "chembl_id": m.get("molecule_chembl_id"),
            "pref_name": m.get("pref_name"),
            "max_phase": m.get("max_phase"),
            "smiles": structs.get("canonical_smiles") or "",
            "url": f"https://www.ebi.ac.uk/chembl/compound_report_card/{m.get('molecule_chembl_id')}/",
        }
    except Exception:
        return None


def compute_descriptors(mol: Chem.Mol) -> Dict[str, Any]:
    mw = round(float(Descriptors.MolWt(mol)), 3)
    logp = round(float(Descriptors.MolLogP(mol)), 3)
    tpsa = round(float(rdMolDescriptors.CalcTPSA(mol)), 3)
    hbd = int(rdMolDescriptors.CalcNumHBD(mol))
    hba = int(rdMolDescriptors.CalcNumHBA(mol))
    rot_bonds = int(rdMolDescriptors.CalcNumRotatableBonds(mol))
    rings = int(rdMolDescriptors.CalcNumRings(mol))
    aromatic_rings = int(rdMolDescriptors.CalcNumAromaticRings(mol))
    fcsp3 = round(float(rdMolDescriptors.CalcFractionCSP3(mol)), 3)
    heavy_atoms = int(mol.GetNumHeavyAtoms())
    qed_score = round(float(QED.qed(mol)), 4)
    formula = rdMolDescriptors.CalcMolFormula(mol)

    lipinski_violations = sum(
        [
            mw > 500,
            logp > 5,
            hbd > 5,
            hba > 10,
        ]
    )

    return {
        "molecular_weight": mw,
        "molecular_formula": formula,
        "logp": logp,
        "tpsa": tpsa,
        "hbd": hbd,
        "hba": hba,
        "rotatable_bonds": rot_bonds,
        "ring_count": rings,
        "aromatic_rings": aromatic_rings,
        "fraction_csp3": fcsp3,
        "heavy_atoms": heavy_atoms,
        "qed": qed_score,
        "lipinski_violations": lipinski_violations,
    }


def descriptors_to_feature_vector(desc: Dict[str, Any]) -> list:
    return [
        desc["molecular_weight"],
        desc["logp"],
        desc["tpsa"],
        desc["hbd"],
        desc["hba"],
        desc["rotatable_bonds"],
        desc["ring_count"],
        desc["aromatic_rings"],
        desc["fraction_csp3"],
        desc["heavy_atoms"],
        desc["qed"],
    ]


def render_molecule_svg(mol: Chem.Mol, width: int = 340, height: int = 220) -> str:
    drawer = rdMolDraw2D.MolDraw2DSVG(width, height)
    drawer.drawOptions().addStereoAnnotation = True
    drawer.DrawMolecule(mol)
    drawer.FinishDrawing()
    return drawer.GetDrawingText()
