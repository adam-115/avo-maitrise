import io
import time
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import pypdfium2 as pdfium
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, ImageOps
from rapidocr_onnxruntime import RapidOCR

from mrz_parser import parse_mrz_from_lines
from viz_parser import parse_viz_from_ocr

app = FastAPI(title="Avo OCR-MRZ Service", version="1.1.0")

# Initialisé une seule fois au démarrage (modèles ONNX chargés en mémoire)
ocr_engine = RapidOCR()

MIN_WIDTH = 900
MAX_WIDTH = 1600
MAX_FILE_BYTES = 15 * 1024 * 1024  # 15 Mo


def _decode_upload_to_bgr(content: bytes, filename: str, content_type: str) -> np.ndarray:
    is_pdf = content_type == "application/pdf" or filename.lower().endswith(".pdf") or content[:4] == b"%PDF"
    if is_pdf:
        pdf = pdfium.PdfDocument(content)
        if len(pdf) == 0:
            raise HTTPException(status_code=400, detail="Le fichier PDF est vide.")
        page = pdf[0]
        pil_img = page.render(scale=2.5).to_pil()
        page.close()
        pdf.close()
    else:
        pil_img = Image.open(io.BytesIO(content))
        pil_img = ImageOps.exif_transpose(pil_img)

    rgb = pil_img.convert("RGB")
    w, h = rgb.size
    if w > MAX_WIDTH:
        ratio = MAX_WIDTH / float(w)
        rgb = rgb.resize((MAX_WIDTH, int(h * ratio)), Image.Resampling.LANCZOS)
    elif w < MIN_WIDTH:
        # Agrandir les vignettes basse résolution améliore nettement la lecture des petits libellés et MRZ
        ratio = MIN_WIDTH / float(w)
        rgb = rgb.resize((MIN_WIDTH, int(h * ratio)), Image.Resampling.BICUBIC)

    arr = np.array(rgb)
    return cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)


def _group_ocr_boxes_into_lines(ocr_result: List[Any]) -> List[str]:
    """Regroupe les fragments détectés sur une même ligne horizontale sans jamais fusionner deux lignes empilées."""
    if not ocr_result:
        return []

    items = []
    for entry in ocr_result:
        box, text = entry[0], entry[1]
        if not text:
            continue
        ys = [float(pt[1]) for pt in box]
        xs = [float(pt[0]) for pt in box]
        y_center = sum(ys) / len(ys)
        height = max(ys) - min(ys)
        x_min, x_max = min(xs), max(xs)
        items.append((y_center, x_min, x_max, height, str(text)))

    items.sort(key=lambda t: t[0])

    rows: List[List[Any]] = []
    for item in items:
        y_center, x_min, x_max, height, _ = item
        placed = False
        for row in rows:
            avg_y = sum(r[0] for r in row) / len(row)
            avg_h = sum(r[3] for r in row) / len(row)
            # Même ligne uniquement si y très proche ET aucun chevauchement horizontal fort
            if abs(y_center - avg_y) <= max(avg_h * 0.50, 2.0):
                overlaps_horizontally = any(
                    (min(x_max, r[2]) - max(x_min, r[1])) > min(x_max - x_min, r[2] - r[1]) * 0.3
                    for r in row
                )
                if not overlaps_horizontally:
                    row.append(item)
                    placed = True
                    break
        if not placed:
            rows.append([item])

    lines: List[str] = []
    for row in rows:
        row.sort(key=lambda t: t[1])
        lines.append("".join(r[4] for r in row))
    return lines


def _extract_from_image(img_bgr: np.ndarray) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
    """Retourne (mrz_result, viz_result)."""
    result, _ = ocr_engine(img_bgr)
    if not result:
        return None, None

    # 1. Essai MRZ sur lignes brutes PUIS sur lignes regroupées
    raw_lines = [str(r[1]) for r in result if r and r[1]]
    mrz = parse_mrz_from_lines(raw_lines)
    if not mrz:
        grouped = _group_ocr_boxes_into_lines(result)
        mrz = parse_mrz_from_lines(grouped)
    if mrz:
        return mrz, None

    # 2. Essai VIZ (Recto de carte d'identité européenne)
    viz = parse_viz_from_ocr(result)

    # 3. Second essai MRZ avec amélioration de contraste (utile si reflets sur la zone MRZ)
    if not viz:
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)
        result2, _ = ocr_engine(clahe)
        if result2:
            mrz2 = parse_mrz_from_lines([str(r[1]) for r in result2 if r and r[1]])
            if not mrz2:
                mrz2 = parse_mrz_from_lines(_group_ocr_boxes_into_lines(result2))
            if mrz2:
                return mrz2, None
            viz = parse_viz_from_ocr(result2)

    return None, viz


@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "engine": "rapidocr-onnxruntime", "modes": "mrz+viz"}


@app.post("/extract-mrz")
async def extract_mrz(file: UploadFile = File(...)) -> Dict[str, Any]:
    start = time.perf_counter()

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Fichier vide.")
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Fichier trop volumineux (max 15 Mo).")

    try:
        img = _decode_upload_to_bgr(content, file.filename or "", file.content_type or "")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Format d'image ou PDF non lisible : {exc}")

    # 1. Orientation normale en priorité (rapide), puis rotations uniquement si rien trouvé
    rotations = [
        img,
        cv2.rotate(img, cv2.ROTATE_180),
        cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE),
        cv2.rotate(img, cv2.ROTATE_90_COUNTERCLOCKWISE),
    ]

    parsed: Optional[Dict[str, Any]] = None
    for candidate_img in rotations:
        mrz, viz = _extract_from_image(candidate_img)
        if mrz:
            parsed = mrz
            break
        if viz:
            parsed = viz
            break

    elapsed_ms = int((time.perf_counter() - start) * 1000)

    if not parsed:
        return {
            "success": False,
            "format": None,
            "nom": None,
            "prenom": None,
            "dateNaissance": None,
            "sexe": None,
            "nationalite": None,
            "nationaliteCode": None,
            "pays": None,
            "paysCode": None,
            "numeroDocument": None,
            "dateExpiration": None,
            "checksumValid": False,
            "processingTimeMs": elapsed_ms,
            "mrzLines": [],
            "message": "Impossible d'extraire les champs de cette pièce d'identité. Vérifiez que la photo est nette et lisible (recto ou verso avec bande MRZ).",
        }

    parsed["processingTimeMs"] = elapsed_ms
    parsed["message"] = None
    return parsed
