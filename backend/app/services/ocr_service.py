"""
OCR & Medical Report Extraction Service:
- Supports PDF (PyMuPDF text extraction + rendered-page OCR fallback) and JPG/PNG images
  via RapidOCR (ONNX Runtime) or optional Tesseract binary if TESSERACT_CMD is set.
- Parses key cardiometabolic biomarkers (HbA1c, Fasting/Random Glucose, Total Cholesterol,
  HDL, LDL, Triglycerides, Blood Pressure, BMI, Report Date) along with units, reference ranges,
  confidence score, and missing flags.
- Never invents missing values and never performs unsafe automatic clinical unit conversions.
"""

import os
import re
from typing import Dict, List, Optional, Tuple

import cv2
import fitz  # PyMuPDF
import numpy as np

_rapid_ocr = None


def _get_rapid_ocr():
    global _rapid_ocr
    if _rapid_ocr is None:
        from rapidocr_onnxruntime import RapidOCR
        _rapid_ocr = RapidOCR()
    return _rapid_ocr


def extract_text_from_file(file_path: str, mime_type: str) -> Tuple[str, float, str]:
    """
    Returns (raw_text, mean_confidence_0_to_1, extraction_engine).
    """
    lower = file_path.lower()
    if mime_type == "application/pdf" or lower.endswith(".pdf"):
        doc = fitz.open(file_path)
        text_parts = []
        for page in doc:
            t = page.get_text("text") or ""
            if t.strip():
                text_parts.append(t)
        combined = "\n".join(text_parts).strip()
        if len(combined) >= 40:
            doc.close()
            return combined, 0.96, "pymupdf_text"

        # Scanned PDF fallback: render pages at 2x DPI and run OCR
        ocr_lines = []
        confs = []
        ocr = _get_rapid_ocr()
        for page in doc:
            pix = page.get_pixmap(dpi=200)
            img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
            if pix.n == 4:
                img = cv2.cvtColor(img, cv2.COLOR_RGBA2BGR)
            elif pix.n == 3:
                img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)
            res, _ = ocr(img)
            if res:
                for item in res:
                    ocr_lines.append(str(item[1]))
                    confs.append(float(item[2]))
        doc.close()
        avg_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
        return "\n".join(ocr_lines), avg_conf, "pymupdf_rapidocr"

    # Image file (JPG/PNG)
    img = cv2.imread(file_path)
    if img is None:
        raise ValueError("Unable to decode uploaded image file.")

    # Gentle grayscale + contrast normalization for lab printouts
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    ocr = _get_rapid_ocr()
    res, _ = ocr(gray)
    if not res:
        res, _ = ocr(img)

    if res:
        lines = [str(item[1]) for item in res]
        confs = [float(item[2]) for item in res]
        return "\n".join(lines), round(sum(confs) / len(confs), 2), "rapidocr"

    # Optional Tesseract fallback if explicitly configured on server
    tess_cmd = os.getenv("TESSERACT_CMD", "").strip()
    if tess_cmd and os.path.exists(tess_cmd):
        import pytesseract
        pytesseract.pytesseract.tesseract_cmd = tess_cmd
        text = pytesseract.image_to_string(gray)
        return text, 0.72 if text.strip() else 0.0, "pytesseract"

    return "", 0.0, "ocr_no_text_detected"


BIOMARKER_SPECS = [
    {
        "key": "HbA1c",
        "patterns": [r"(?:hba1c|glycated\s*hemoglobin|a1c)[^\d\n]{0,25}(\d{1,2}(?:\.\d{1,2})?)\s*(%?)"],
        "default_unit": "%",
        "ref_range": "< 5.7% normal; 5.7-6.4% prediabetes; >= 6.5% diabetic range",
        "min": 3.0,
        "max": 20.0,
    },
    {
        "key": "Blood Glucose",
        "patterns": [
            r"(?:fasting\s*(?:blood|plasma)?\s*glucose|fbs|fpg|blood\s*glucose|blood\s*sugar|glucose)[^\d\n]{0,30}(\d{2,3}(?:\.\d{1,2})?)\s*(mg/dl|mmol/l)?",
        ],
        "default_unit": "mg/dL",
        "ref_range": "70-99 mg/dL (fasting)",
        "min": 30.0,
        "max": 600.0,
    },
    {
        "key": "Total Cholesterol",
        "patterns": [
            r"(?:total\s*cholesterol|serum\s*cholesterol|cholesterol(?:\s*total)?)[^\d\n]{0,25}(\d{2,3}(?:\.\d{1,2})?)\s*(mg/dl|mmol/l)?",
        ],
        "default_unit": "mg/dL",
        "ref_range": "< 200 mg/dL (desirable)",
        "min": 50.0,
        "max": 600.0,
    },
    {
        "key": "HDL Cholesterol",
        "patterns": [
            r"(?:hdl(?:\s*cholesterol)?)[^\d\n]{0,25}(\d{1,3}(?:\.\d{1,2})?)\s*(mg/dl|mmol/l)?",
        ],
        "default_unit": "mg/dL",
        "ref_range": ">= 40 mg/dL (Men), >= 50 mg/dL (Women)",
        "min": 10.0,
        "max": 150.0,
    },
    {
        "key": "LDL Cholesterol",
        "patterns": [
            r"(?:ldl(?:\s*cholesterol)?)[^\d\n]{0,25}(\d{1,3}(?:\.\d{1,2})?)\s*(mg/dl|mmol/l)?",
        ],
        "default_unit": "mg/dL",
        "ref_range": "< 100 mg/dL (optimal)",
        "min": 20.0,
        "max": 400.0,
    },
    {
        "key": "Triglycerides",
        "patterns": [
            r"(?:triglycerides|tgl|tg)[^\d\n]{0,25}(\d{2,4}(?:\.\d{1,2})?)\s*(mg/dl|mmol/l)?",
        ],
        "default_unit": "mg/dL",
        "ref_range": "< 150 mg/dL (normal)",
        "min": 20.0,
        "max": 1500.0,
    },
    {
        "key": "BMI",
        "patterns": [
            r"(?:body\s*mass\s*index|\bbmi\b)[^\d\n]{0,20}(\d{2}(?:\.\d{1,2})?)\s*(kg/m2|kg/m²)?",
        ],
        "default_unit": "kg/m2",
        "ref_range": "18.5-24.9 kg/m2",
        "min": 10.0,
        "max": 70.0,
    },
]


def parse_medical_parameters(raw_text: str, base_conf: float) -> dict:
    """
    Extract structured clinical parameters cleanly. Unmatched parameters are explicitly marked missing
    (never invented). Units are preserved as observed.
    """
    extracted: List[dict] = []
    missing_params: List[str] = []

    for spec in BIOMARKER_SPECS:
        matched = False
        for pat in spec["patterns"]:
            m = re.search(pat, raw_text, flags=re.IGNORECASE)
            if m:
                val_str = m.group(1)
                unit_str = (m.group(2) if m.lastindex and m.lastindex >= 2 and m.group(2) else "") or spec["default_unit"]
                try:
                    num = float(val_str)
                    if spec["min"] <= num <= spec["max"]:
                        extracted.append({
                            "parameter_name": spec["key"],
                            "extracted_value": val_str,
                            "unit": unit_str,
                            "confidence": round(min(max(base_conf, 0.55), 0.99), 2),
                            "reference_range": spec["ref_range"],
                            "status": "extracted",
                        })
                        matched = True
                        break
                except ValueError:
                    pass
        if not matched:
            missing_params.append(spec["key"])
            extracted.append({
                "parameter_name": spec["key"],
                "extracted_value": "",
                "unit": spec["default_unit"],
                "confidence": 0.0,
                "reference_range": spec["ref_range"],
                "status": "missing",
            })

    # Blood Pressure systolic/diastolic pattern (e.g., BP: 132/84 mmHg)
    bp_match = re.search(
        r"(?:blood\s*pressure|\bbp\b)[^\d\n]{0,20}(\d{2,3})\s*/\s*(\d{2,3})\s*(mmhg)?",
        raw_text,
        flags=re.IGNORECASE,
    )
    if bp_match:
        sys_v, dia_v = int(bp_match.group(1)), int(bp_match.group(2))
        if 60 <= sys_v <= 250 and 40 <= dia_v <= 150:
            extracted.append({
                "parameter_name": "Systolic BP",
                "extracted_value": str(sys_v),
                "unit": "mmHg",
                "confidence": round(min(max(base_conf, 0.6), 0.99), 2),
                "reference_range": "< 120 mmHg normal",
                "status": "extracted",
            })
            extracted.append({
                "parameter_name": "Diastolic BP",
                "extracted_value": str(dia_v),
                "unit": "mmHg",
                "confidence": round(min(max(base_conf, 0.6), 0.99), 2),
                "reference_range": "< 80 mmHg normal",
                "status": "extracted",
            })
        else:
            missing_params.extend(["Systolic BP", "Diastolic BP"])
    else:
        missing_params.extend(["Systolic BP", "Diastolic BP"])
        extracted.append({
            "parameter_name": "Systolic BP",
            "extracted_value": "",
            "unit": "mmHg",
            "confidence": 0.0,
            "reference_range": "< 120 mmHg normal",
            "status": "missing",
        })
        extracted.append({
            "parameter_name": "Diastolic BP",
            "extracted_value": "",
            "unit": "mmHg",
            "confidence": 0.0,
            "reference_range": "< 80 mmHg normal",
            "status": "missing",
        })

    # Report date detection
    date_match = re.search(
        r"(?:report\s*date|date|collected)[^\d\n]{0,18}(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})",
        raw_text,
        flags=re.IGNORECASE,
    )
    report_date: Optional[str] = date_match.group(1) if date_match else None

    return {
        "extracted": extracted,
        "missing_parameters": missing_params,
        "report_date": report_date,
    }
