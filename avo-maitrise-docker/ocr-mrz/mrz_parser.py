import datetime
import re
from typing import Any, Dict, List, Optional, Tuple

# Correspondance ISO 3166-1 alpha-3 -> (Nationalité en français, Pays en français)
ISO3_MAP: Dict[str, Tuple[str, str]] = {
    "FRA": ("Française", "France"),
    "BEL": ("Belge", "Belgique"),
    "DEU": ("Allemande", "Allemagne"),
    "D": ("Allemande", "Allemagne"),
    "ESP": ("Espagnole", "Espagne"),
    "ITA": ("Italienne", "Italie"),
    "PRT": ("Portugaise", "Portugal"),
    "NLD": ("Néerlandaise", "Pays-Bas"),
    "LUX": ("Luxembourgeoise", "Luxembourg"),
    "CHE": ("Suisse", "Suisse"),
    "AUT": ("Autrichienne", "Autriche"),
    "POL": ("Polonaise", "Pologne"),
    "ROU": ("Roumaine", "Roumanie"),
    "BGR": ("Bulgare", "Bulgarie"),
    "GRC": ("Grecque", "Grèce"),
    "IRL": ("Irlandaise", "Irlande"),
    "SWE": ("Suédoise", "Suède"),
    "DNK": ("Danoise", "Danemark"),
    "FIN": ("Finlandaise", "Finlande"),
    "NOR": ("Norvégienne", "Norvège"),
    "CZE": ("Tchèque", "République tchèque"),
    "SVK": ("Slovaque", "Slovaquie"),
    "HUN": ("Hongroise", "Hongrie"),
    "HRV": ("Croate", "Croatie"),
    "SVN": ("Slovène", "Slovénie"),
    "EST": ("Estonienne", "Estonie"),
    "LVA": ("Lettone", "Lettonie"),
    "LTU": ("Lituanienne", "Lituanie"),
    "CYP": ("Chypriote", "Chypre"),
    "MLT": ("Maltaise", "Malte"),
    "ISL": ("Islandaise", "Islande"),
    "GBR": ("Britannique", "Royaume-Uni"),
    "MAR": ("Marocaine", "Maroc"),
    "TUN": ("Tunisienne", "Tunisie"),
    "DZA": ("Algérienne", "Algérie"),
    "USA": ("Américaine", "États-Unis"),
    "CAN": ("Canadienne", "Canada"),
    "SEN": ("Sénégalaise", "Sénégal"),
    "CIV": ("Ivoirienne", "Côte d'Ivoire"),
    "CMR": ("Camerounaise", "Cameroun"),
    "LBN": ("Libanaise", "Liban"),
    "TUR": ("Turque", "Turquie"),
}

_TO_DIGIT = str.maketrans({
    "O": "0",
    "Q": "0",
    "D": "0",
    "I": "1",
    "L": "1",
    "Z": "2",
    "S": "5",
    "G": "6",
    "B": "8",
})

_TO_ALPHA = str.maketrans({
    "0": "O",
    "1": "I",
    "2": "Z",
    "5": "S",
    "6": "G",
    "8": "B",
})


def _char_value(ch: str) -> int:
    if ch == "<":
        return 0
    if "0" <= ch <= "9":
        return ord(ch) - ord("0")
    if "A" <= ch <= "Z":
        return ord(ch) - ord("A") + 10
    return 0


def compute_check_digit(data: str) -> str:
    weights = (7, 3, 1)
    total = sum(_char_value(ch) * weights[i % 3] for i, ch in enumerate(data))
    return str(total % 10)


def verify_check_digit(data: str, check_char: str) -> bool:
    digit = check_char.translate(_TO_DIGIT)
    if not digit.isdigit():
        return False
    return compute_check_digit(data) == digit


def _clean_mrz_line(raw: str) -> str:
    s = raw.upper().strip()
    s = s.replace(" ", "").replace("«", "<").replace("‹", "<").replace("(", "<").replace("[", "<")
    s = re.sub(r"[^A-Z0-9<]", "", s)
    return s


def _pad_or_trim(line: str, target_len: int) -> str:
    if len(line) < target_len:
        return line + ("<" * (target_len - len(line)))
    return line[:target_len]


def _parse_yymmdd(raw: str, is_expiry: bool = False) -> Optional[str]:
    digits = raw.translate(_TO_DIGIT)
    if len(digits) != 6 or not digits.isdigit():
        return None
    yy = int(digits[0:2])
    mm = int(digits[2:4])
    dd = int(digits[4:6])
    if not (1 <= mm <= 12 and 1 <= dd <= 31):
        return None

    current_yy = datetime.date.today().year % 100
    if is_expiry:
        year = 2000 + yy
    else:
        year = (1900 + yy) if yy > current_yy else (2000 + yy)

    try:
        return datetime.date(year, mm, dd).isoformat()
    except ValueError:
        return None


def _parse_names(name_field: str) -> Tuple[str, str]:
    cleaned = name_field.translate(_TO_ALPHA)
    parts = cleaned.split("<<", 1)
    surname = parts[0].replace("<", " ").strip()
    given = parts[1].replace("<", " ").strip() if len(parts) > 1 else ""
    surname = re.sub(r"\s+", " ", surname)
    given = re.sub(r"\s+", " ", given)
    return surname, given


def _resolve_iso3(code: str) -> Tuple[str, str, str]:
    clean_code = code.replace("<", "").translate(_TO_ALPHA).strip()
    if clean_code in ISO3_MAP:
        nat, pays = ISO3_MAP[clean_code]
        return nat, pays, clean_code
    return clean_code, clean_code, clean_code


def _extract_td1(lines: List[str]) -> Optional[Dict[str, Any]]:
    """ICAO 9303 TD1 : 3 lignes de 30 caractères (nouvelles cartes d'identité UE)."""
    l1 = _pad_or_trim(lines[0], 30)
    l2 = _pad_or_trim(lines[1], 30)
    l3 = _pad_or_trim(lines[2], 30)

    if l1[0] not in ("I", "A", "C"):
        return None

    issuing = l1[2:5]
    doc_num_raw = l1[5:14]
    doc_check = l1[14]
    doc_num = doc_num_raw.replace("<", "").strip()

    dob_raw = l2[0:6].translate(_TO_DIGIT)
    dob_check = l2[6]
    sex = l2[7] if l2[7] in ("M", "F") else ""
    exp_raw = l2[8:14].translate(_TO_DIGIT)
    exp_check = l2[14]
    nationality_raw = l2[15:18]

    nom, prenom = _parse_names(l3)
    dob = _parse_yymmdd(dob_raw, is_expiry=False)
    exp = _parse_yymmdd(exp_raw, is_expiry=True)

    if not nom and not doc_num:
        return None

    checks = [
        verify_check_digit(doc_num_raw, doc_check),
        verify_check_digit(dob_raw, dob_check),
        verify_check_digit(exp_raw, exp_check),
    ]
    nat_label, _, nat_code = _resolve_iso3(nationality_raw)
    _, pays_label, pays_code = _resolve_iso3(issuing)

    return {
        "success": True,
        "format": "TD1",
        "nom": nom,
        "prenom": prenom,
        "dateNaissance": dob,
        "sexe": sex,
        "nationalite": nat_label,
        "nationaliteCode": nat_code,
        "pays": pays_label,
        "paysCode": pays_code,
        "numeroDocument": doc_num,
        "dateExpiration": exp,
        "checksumValid": all(checks),
        "validChecks": sum(checks),
        "mrzLines": [l1, l2, l3],
    }


def _extract_french_old_cni(lines: List[str]) -> Optional[Dict[str, Any]]:
    """Ancienne CNI française (2 lignes de 36 caractères commençant par IDFRA)."""
    l1 = _pad_or_trim(lines[0], 36)
    l2 = _pad_or_trim(lines[1], 36)

    if not l1.startswith("IDFRA"):
        return None

    nom = l1[5:30].translate(_TO_ALPHA).replace("<", " ").strip()
    nom = re.sub(r"\s+", " ", nom)

    doc_num_raw = l2[0:12]
    doc_check = l2[12]
    doc_num = doc_num_raw.replace("<", "").strip()

    prenom = l2[13:27].translate(_TO_ALPHA).replace("<", " ").strip()
    prenom = re.sub(r"\s+", " ", prenom)

    dob_raw = l2[27:33].translate(_TO_DIGIT)
    dob_check = l2[33]
    sex = l2[34] if l2[34] in ("M", "F") else ""

    dob = _parse_yymmdd(dob_raw, is_expiry=False)
    checks = [
        verify_check_digit(doc_num_raw, doc_check),
        verify_check_digit(dob_raw, dob_check),
    ]

    return {
        "success": True,
        "format": "TD2_FR",
        "nom": nom,
        "prenom": prenom,
        "dateNaissance": dob,
        "sexe": sex,
        "nationalite": "Française",
        "nationaliteCode": "FRA",
        "pays": "France",
        "paysCode": "FRA",
        "numeroDocument": doc_num,
        "dateExpiration": None,
        "checksumValid": all(checks),
        "validChecks": sum(checks),
        "mrzLines": [l1, l2],
    }


def _extract_td2_standard(lines: List[str]) -> Optional[Dict[str, Any]]:
    """ICAO 9303 TD2 standard : 2 lignes de 36 caractères."""
    l1 = _pad_or_trim(lines[0], 36)
    l2 = _pad_or_trim(lines[1], 36)

    if l1[0] not in ("I", "A", "C"):
        return None

    issuing = l1[2:5]
    nom, prenom = _parse_names(l1[5:36])

    doc_num_raw = l2[0:9]
    doc_check = l2[9]
    doc_num = doc_num_raw.replace("<", "").strip()
    nationality_raw = l2[10:13]
    dob_raw = l2[13:19].translate(_TO_DIGIT)
    dob_check = l2[19]
    sex = l2[20] if l2[20] in ("M", "F") else ""
    exp_raw = l2[21:27].translate(_TO_DIGIT)
    exp_check = l2[27]

    dob = _parse_yymmdd(dob_raw, is_expiry=False)
    exp = _parse_yymmdd(exp_raw, is_expiry=True)
    checks = [
        verify_check_digit(doc_num_raw, doc_check),
        verify_check_digit(dob_raw, dob_check),
        verify_check_digit(exp_raw, exp_check),
    ]
    nat_label, _, nat_code = _resolve_iso3(nationality_raw)
    _, pays_label, pays_code = _resolve_iso3(issuing)

    return {
        "success": True,
        "format": "TD2",
        "nom": nom,
        "prenom": prenom,
        "dateNaissance": dob,
        "sexe": sex,
        "nationalite": nat_label,
        "nationaliteCode": nat_code,
        "pays": pays_label,
        "paysCode": pays_code,
        "numeroDocument": doc_num,
        "dateExpiration": exp,
        "checksumValid": all(checks),
        "validChecks": sum(checks),
        "mrzLines": [l1, l2],
    }


def _extract_td3(lines: List[str]) -> Optional[Dict[str, Any]]:
    """ICAO 9303 TD3 : 2 lignes de 44 caractères (passeports)."""
    l1 = _pad_or_trim(lines[0], 44)
    l2 = _pad_or_trim(lines[1], 44)

    if l1[0] != "P":
        return None

    issuing = l1[2:5]
    nom, prenom = _parse_names(l1[5:44])

    doc_num_raw = l2[0:9]
    doc_check = l2[9]
    doc_num = doc_num_raw.replace("<", "").strip()
    nationality_raw = l2[10:13]
    dob_raw = l2[13:19].translate(_TO_DIGIT)
    dob_check = l2[19]
    sex = l2[20] if l2[20] in ("M", "F") else ""
    exp_raw = l2[21:27].translate(_TO_DIGIT)
    exp_check = l2[27]

    dob = _parse_yymmdd(dob_raw, is_expiry=False)
    exp = _parse_yymmdd(exp_raw, is_expiry=True)
    checks = [
        verify_check_digit(doc_num_raw, doc_check),
        verify_check_digit(dob_raw, dob_check),
        verify_check_digit(exp_raw, exp_check),
    ]
    nat_label, _, nat_code = _resolve_iso3(nationality_raw)
    _, pays_label, pays_code = _resolve_iso3(issuing)

    return {
        "success": True,
        "format": "TD3",
        "nom": nom,
        "prenom": prenom,
        "dateNaissance": dob,
        "sexe": sex,
        "nationalite": nat_label,
        "nationaliteCode": nat_code,
        "pays": pays_label,
        "paysCode": pays_code,
        "numeroDocument": doc_num,
        "dateExpiration": exp,
        "checksumValid": all(checks),
        "validChecks": sum(checks),
        "mrzLines": [l1, l2],
    }


def parse_mrz_from_lines(raw_lines: List[str]) -> Optional[Dict[str, Any]]:
    """Détecte et parse la meilleure bande MRZ (TD1, TD2_FR, TD2, TD3) parmi les lignes OCR."""
    candidates: List[str] = []
    for line in raw_lines:
        cleaned = _clean_mrz_line(line)
        # Une ligne MRZ contient au moins 24 caractères alphanumériques/'<' et souvent plusieurs '<'
        if len(cleaned) >= 24 and ("<" in cleaned or re.search(r"^(I|ID|P|AC|C)[A-Z<]", cleaned)):
            candidates.append(cleaned)

    if len(candidates) < 2:
        return None

    best_result: Optional[Dict[str, Any]] = None
    best_score = -1

    def consider(res: Optional[Dict[str, Any]]) -> None:
        nonlocal best_result, best_score
        if not res:
            return
        score = (10 if res["checksumValid"] else 0) + res.get("validChecks", 0) * 3
        if res.get("nom"):
            score += 2
        if res.get("dateNaissance"):
            score += 2
        if res.get("numeroDocument"):
            score += 2
        if score > best_score:
            best_score = score
            best_result = res

    # Essai TD1 (3 lignes consécutives de ~30 chars)
    for i in range(len(candidates) - 2):
        triplet = candidates[i : i + 3]
        if all(24 <= len(x) <= 34 for x in triplet):
            consider(_extract_td1(triplet))

    # Essai TD2 / TD2_FR (2 lignes consécutives de ~36 chars)
    for i in range(len(candidates) - 1):
        pair = candidates[i : i + 2]
        if all(30 <= len(x) <= 40 for x in pair):
            if pair[0].startswith("IDFRA"):
                consider(_extract_french_old_cni(pair))
            else:
                consider(_extract_td2_standard(pair))

    # Essai TD3 Passeport (2 lignes consécutives de ~44 chars)
    for i in range(len(candidates) - 1):
        pair = candidates[i : i + 2]
        if all(38 <= len(x) <= 48 for x in pair):
            consider(_extract_td3(pair))

    if best_result:
        best_result.pop("validChecks", None)
    return best_result
