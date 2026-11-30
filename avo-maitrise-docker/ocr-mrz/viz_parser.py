import datetime
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

from mrz_parser import ISO3_MAP

MONTHS_MAP: Dict[str, int] = {
    "JAN": 1, "JANV": 1, "JANUARY": 1, "JANVIER": 1,
    "FEB": 2, "FEV": 2, "FEVR": 2, "FEBRUARY": 2, "FEVRIER": 2,
    "MAR": 3, "MARS": 3, "MARCH": 3,
    "APR": 4, "AVR": 4, "APRIL": 4, "AVRIL": 4,
    "MAY": 5, "MAI": 5,
    "JUN": 6, "JUIN": 6, "JUNE": 6,
    "JUL": 7, "JUIL": 7, "JULY": 7, "JUILLET": 7,
    "AUG": 8, "AOU": 8, "AOUT": 8, "AUGUST": 8,
    "SEP": 9, "SEPT": 9, "SEPTEMBER": 9, "SEPTEMBRE": 9,
    "OCT": 10, "OCTOBER": 10, "OCTOBRE": 10,
    "NOV": 11, "NOVEMBER": 11, "NOVEMBRE": 11,
    "DEC": 12, "DECEMBER": 12, "DECEMBRE": 12,
}

NATIONALITY_WORDS: Dict[str, Tuple[str, str, str]] = {
    "FRANCAISE": ("Française", "France", "FRA"),
    "FRANCAIS": ("Française", "France", "FRA"),
    "FRENCH": ("Française", "France", "FRA"),
    "LUXEMBOURGEOISE": ("Luxembourgeoise", "Luxembourg", "LUX"),
    "LUXEMBOURG": ("Luxembourgeoise", "Luxembourg", "LUX"),
    "BELGE": ("Belge", "Belgique", "BEL"),
    "BELGIAN": ("Belge", "Belgique", "BEL"),
    "ALLEMANDE": ("Allemande", "Allemagne", "DEU"),
    "DEUTSCH": ("Allemande", "Allemagne", "DEU"),
    "ESPAGNOLE": ("Espagnole", "Espagne", "ESP"),
    "ESPANOLA": ("Espagnole", "Espagne", "ESP"),
    "ITALIENNE": ("Italienne", "Italie", "ITA"),
    "ITALIANA": ("Italienne", "Italie", "ITA"),
    "PORTUGAISE": ("Portugaise", "Portugal", "PRT"),
    "SUISSE": ("Suisse", "Suisse", "CHE"),
    "MAROCAINE": ("Marocaine", "Maroc", "MAR"),
    "TUNISIENNE": ("Tunisienne", "Tunisie", "TUN"),
    "ALGERIENNE": ("Algérienne", "Algérie", "DZA"),
}

HEADER_COUNTRIES: List[Tuple[str, str, str]] = [
    ("REPUBLIQUEFRANCAISE", "France", "FRA"),
    ("FRANCE", "France", "FRA"),
    ("LUXEMBOURG", "Luxembourg", "LUX"),
    ("LUXEMBURG", "Luxembourg", "LUX"),
    ("LETZEBUERG", "Luxembourg", "LUX"),
    ("BELGIQUE", "Belgique", "BEL"),
    ("BELGIE", "Belgique", "BEL"),
    ("BUNDESREPUBLIKDEUTSCHLAND", "Allemagne", "DEU"),
    ("ESPANA", "Espagne", "ESP"),
    ("REPUBBLICAITALIANA", "Italie", "ITA"),
    ("PORTUGAL", "Portugal", "PRT"),
    ("NEDERLAND", "Pays-Bas", "NLD"),
    ("SCHWEIZ", "Suisse", "CHE"),
    ("SUISSE", "Suisse", "CHE"),
]


def _norm(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"[^A-Z0-9]", "", ascii_str.upper())


def _prettify_name(text: str) -> str:
    # Sépare "SophieMarie" -> "Sophie Marie" et "Maelys-Gaelle,Marie" -> "Maelys-Gaelle, Marie"
    s = re.sub(r",(?=\S)", ", ", text.strip())
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _parse_date_viz(text: str) -> Optional[str]:
    raw = text.strip().upper()
    # 1. DD.MM.YYYY / DD/MM/YYYY / DD-MM-YYYY / DD MM YYYY
    m = re.search(r"(\d{2})[.\-/ ](\d{2})[.\-/ ](\d{4})", raw)
    if m:
        dd, mm, yyyy = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            return datetime.date(yyyy, mm, dd).isoformat()
        except ValueError:
            pass

    # 2. 8 chiffres collés DDMMYYYY (ex: 13071990)
    m = re.search(r"(?<!\d)(\d{2})(\d{2})(\d{4})(?!\d)", raw)
    if m:
        dd, mm, yyyy = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1900 <= yyyy <= 2100:
            try:
                return datetime.date(yyyy, mm, dd).isoformat()
            except ValueError:
                pass

    # 3. DD MMM YYYY (ex: 14MAY1991, 14 MAY 1991, 13 MAI 2031)
    m = re.search(r"(\d{1,2})\s*([A-ZÉÛÀ]{3,9})\s*(\d{4})", raw)
    if m:
        dd = int(m.group(1))
        mon_key = _norm(m.group(2))
        yyyy = int(m.group(3))
        mm = MONTHS_MAP.get(mon_key) or MONTHS_MAP.get(mon_key[:3])
        if mm:
            try:
                return datetime.date(yyyy, mm, dd).isoformat()
            except ValueError:
                pass

    return None


def _classify_label(norm_text: str) -> Optional[str]:
    if not norm_text:
        return None
    if any(k in norm_text for k in ("NOMDUSAGE", "ALTERNATE", "LIEU", "PLACEOFBIRTH", "SIGNATURE", "TITULAIRE", "HOLDER", "HEIGHT", "TAILLE")):
        return "OTHER_LABEL"
    if any(k in norm_text for k in ("PRENOM", "PRENON", "GIVENNAME", "GNENNAE", "VORNAME", "FIRSTNAME")):
        return "PRENOM"
    if norm_text in ("NOM", "NAME", "SURNAME", "NOMNAME", "NOMNANE", "NOMSURNAME") or (
        ("SURNAME" in norm_text or "FAMILIENNAME" in norm_text or "APELLIDO" in norm_text or "COGNOME" in norm_text)
        and "GIVEN" not in norm_text
    ):
        return "NOM"
    if any(k in norm_text for k in ("DATEDENAISS", "DATEOENAISS", "DATEDENNSS", "DATENAISS", "DATEOFBIRTH", "OFBIRTH", "DATEOFSRT", "GEBURTSDATUM", "FECHADENAC")):
        return "DOB"
    if any(k in norm_text for k in ("DATEDEXPIR", "EXPIR", "VALIDEJUSQU", "VALIDUNTIL", "YUIDENSAU", "VILIDUNT")):
        return "EXPIRY"
    if any(k in norm_text for k in ("NATIONALIT", "NATONALITY", "STAATSANG", "NACIONALIDAD")):
        return "NATIONALITE"
    if any(k in norm_text for k in ("NDUDOCUMENT", "DOCUMENTNO", "NCARTEDIDENTIT", "IDENTITYCARDNB", "CARDID", "NUMERODOC", "AUSWEISNR")):
        return "DOC_NUM"
    if norm_text in ("SEXE", "SEX", "SEXESEX", "101S0X") or (norm_text.startswith("SEX") and len(norm_text) <= 8):
        return "SEXE"
    return None


def _find_value_for_label(label_item: Dict[str, Any], all_items: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    lx1, ly1, lx2, ly2 = label_item["x1"], label_item["y1"], label_item["x2"], label_item["y2"]
    lh = max(label_item["h"], 10.0)
    l_width = max(lx2 - lx1, 20.0)

    best = None
    best_dist = 1e9

    for cand in all_items:
        if cand is label_item or cand["label"] is not None:
            continue
        # Doit être sous le libellé
        dy = cand["y1"] - ly1
        if dy < lh * 0.45 or dy > max(lh * 3.4, 55.0):
            continue

        # Alignement horizontal : le début du champ est proche du début du libellé OU chevauchement horizontal
        dx_left = abs(cand["x1"] - lx1)
        overlap = min(lx2, cand["x2"]) - max(lx1, cand["x1"])
        if overlap < -l_width * 0.15 and dx_left > max(l_width * 0.6, 55.0):
            continue

        dist = dy + dx_left * 0.7
        if dist < best_dist:
            best_dist = dist
            best = cand

    return best


def _extract_inline_after_colon(text: str) -> Optional[str]:
    if ":" in text:
        right = text.split(":", 1)[1].strip()
        if right:
            return right
    return None


def _resolve_nationality(raw: str) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    key = _norm(raw)
    if key in ISO3_MAP:
        nat, pays = ISO3_MAP[key]
        return nat, pays, key
    if key in NATIONALITY_WORDS:
        return NATIONALITY_WORDS[key]
    return raw.strip() or None, None, None


def parse_viz_from_ocr(ocr_result: List[Any]) -> Optional[Dict[str, Any]]:
    """Extrait les champs d'identité depuis le RECTO (Visual Inspection Zone) d'une carte d'identité UE."""
    if not ocr_result:
        return None

    items: List[Dict[str, Any]] = []
    full_norm = ""
    for entry in ocr_result:
        box, txt = entry[0], str(entry[1]).strip()
        if not txt:
            continue
        xs = [float(pt[0]) for pt in box]
        ys = [float(pt[1]) for pt in box]
        norm_txt = _norm(txt)
        full_norm += " " + norm_txt
        items.append({
            "text": txt,
            "norm": norm_txt,
            "x1": min(xs),
            "y1": min(ys),
            "x2": max(xs),
            "y2": max(ys),
            "h": max(ys) - min(ys),
            "label": _classify_label(norm_txt),
        })

    nom: Optional[str] = None
    prenom: Optional[str] = None
    dob: Optional[str] = None
    expiry: Optional[str] = None
    sexe: Optional[str] = None
    nationalite: Optional[str] = None
    nationalite_code: Optional[str] = None
    pays: Optional[str] = None
    pays_code: Optional[str] = None
    doc_num: Optional[str] = None

    for item in items:
        lbl = item["label"]
        if not lbl or lbl == "OTHER_LABEL":
            continue

        inline = _extract_inline_after_colon(item["text"])
        val_item = _find_value_for_label(item, items) if not inline else None
        val_text = inline if inline else (val_item["text"] if val_item else None)
        if not val_text:
            continue

        if lbl == "NOM" and not nom:
            nom = _prettify_name(val_text)
        elif lbl == "PRENOM" and not prenom:
            prenom = _prettify_name(val_text)
        elif lbl == "DOB" and not dob:
            dob = _parse_date_viz(val_text)
        elif lbl == "EXPIRY" and not expiry:
            expiry = _parse_date_viz(val_text)
        elif lbl == "SEXE" and not sexe:
            clean_s = _norm(val_text)
            if clean_s in ("M", "F"):
                sexe = clean_s
        elif lbl == "NATIONALITE" and not nationalite:
            nat, p, code = _resolve_nationality(val_text)
            nationalite = nat
            nationalite_code = code
            if p and not pays:
                pays = p
                pays_code = code
        elif lbl == "DOC_NUM" and not doc_num:
            clean_doc = re.sub(r"[^A-Z0-9]", "", val_text.upper())
            if len(clean_doc) >= 6:
                doc_num = clean_doc

    # Fallbacks légers pour images basse résolution (ex. libellé flou sur carte 500px)
    if not nationalite:
        for item in items:
            if item["norm"] in ISO3_MAP and len(item["norm"]) == 3:
                nat, p = ISO3_MAP[item["norm"]]
                nationalite = nat
                nationalite_code = item["norm"]
                if not pays:
                    pays = p
                    pays_code = item["norm"]
                break

    if not pays:
        for token, p_label, p_code in HEADER_COUNTRIES:
            if token in full_norm:
                pays = p_label
                pays_code = p_code
                break

    if not doc_num:
        # Cherche un identifiant alphanumérique typique de CNI (8 à 12 chars contenant au moins 2 chiffres)
        for item in items:
            if item["label"] is not None:
                continue
            cand = item["norm"]
            if 8 <= len(cand) <= 12 and sum(c.isdigit() for c in cand) >= 2 and not _parse_date_viz(item["text"]):
                if cand != _norm(nom or "") and cand != _norm(prenom or ""):
                    doc_num = cand
                    break

    # Vérifier qu'on a bien reconnu une pièce d'identité (au moins 2 champs utiles dont Nom ou N° document ou DOB)
    found_count = sum(1 for v in (nom, prenom, dob, doc_num, nationalite) if v)
    if found_count < 2 or not (nom or doc_num):
        return None

    return {
        "success": True,
        "format": "VIZ_RECTO",
        "nom": nom,
        "prenom": prenom,
        "dateNaissance": dob,
        "sexe": sexe,
        "nationalite": nationalite,
        "nationaliteCode": nationalite_code,
        "pays": pays,
        "paysCode": pays_code,
        "numeroDocument": doc_num,
        "dateExpiration": expiry,
        "checksumValid": False,
        "mrzLines": [],
    }
