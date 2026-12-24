from __future__ import annotations

import csv
import io
import math
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Optional

try:
    import pandas as pd

    HAS_PANDAS = True
except ImportError:
    pd = None  # type: ignore[assignment]
    HAS_PANDAS = False

from app.ai.gemini_service import redact_sensitive_text

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Food": [
        "swiggy", "zomato", "restaurant", "cafe", "coffee", "starbucks", "mcdonald",
        "kfc", "domino", "pizza", "burger", "grocery", "groceries", "bigbasket",
        "blinkit", "zepto", "instamart", "dmart", "supermarket", "bakery", "canteen",
        "mess", "food", "dining", "lunch", "dinner", "breakfast", "tea", "chai",
    ],
    "Shopping": [
        "amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa", "shopping", "mall",
        "store", "apparel", "clothing", "nike", "adidas", "zara", "h&m", "croma",
        "reliance digital", "ikea", "decathlon", "electronics", "fashion",
    ],
    "Transportation": [
        "uber", "ola", "rapido", "metro", "bus", "auto", "cab", "taxi", "fuel",
        "petrol", "diesel", "hpcl", "bpcl", "indian oil", "fastag", "toll",
        "parking", "commute", "transport", "railway", "irctc",
    ],
    "Education": [
        "tuition", "college", "university", "school", "course", "udemy", "coursera",
        "book", "books", "stationery", "exam", "fee", "fees", "library", "academy",
        "education", "training", "coaching", "hostel fee",
    ],
    "Healthcare": [
        "pharmacy", "apollo", "medplus", "1mg", "pharmeasy", "hospital", "clinic",
        "doctor", "medical", "health", "lab", "diagnostic", "medicine", "dental",
        "optical", "insurance premium", "health insurance",
    ],
    "Entertainment": [
        "netflix", "spotify", "prime video", "hotstar", "disney", "youtube",
        "bookmyshow", "cinema", "movie", "pvr", "inox", "gaming", "steam",
        "playstation", "concert", "event", "subscription", "entertainment",
    ],
    "Rent": [
        "rent", "landlord", "nobroker", "pg rent", "flat rent", "house rent",
        "lease", "accommodation", "deposit",
    ],
    "Bills": [
        "electricity", "power", "water", "gas", "broadband", "wifi", "jio", "airtel",
        "vi ", "vodafone", "recharge", "mobile bill", "internet", "dth", "utility",
        "utilities", "maintenance", "bill", "emi", "credit card bill",
    ],
    "Travel": [
        "makemytrip", "goibibo", "cleartrip", "yatra", "indigo", "air india",
        "vistara", "spicejet", "flight", "hotel", "airbnb", "oyo", "booking.com",
        "trip", "vacation", "resort", "travel",
    ],
    "Transfers": [
        "neft", "imps", "rtgs", "self transfer", "wallet load", "paytm wallet",
        "transfer to", "bank transfer", "upi/p2p", "remittance", "p2p",
    ],
}

INCOME_KEYWORDS = [
    "salary", "stipend", "payroll", "credit", "refund", "cashback", "interest",
    "dividend", "deposit", "received from", "reimbursement", "scholarship",
    "freelance", "bonus", "allowance", "pocket money",
]

DATE_COL_CANDIDATES = ["date", "txn date", "transaction date", "value date", "posting date", "time"]
DESC_COL_CANDIDATES = [
    "description", "narration", "particulars", "details", "merchant", "remarks",
    "transaction details", "note", "memo", "payee",
]
AMOUNT_COL_CANDIDATES = ["amount", "amt", "transaction amount", "value", "inr", "total"]
DEBIT_COL_CANDIDATES = ["debit", "withdrawal", "dr", "withdrawal amt", "debit amount", "spent", "outflow"]
CREDIT_COL_CANDIDATES = ["credit", "deposit", "cr", "deposit amt", "credit amount", "received", "inflow"]
TYPE_COL_CANDIDATES = ["type", "dr/cr", "cr/dr", "transaction type", "flow", "debit/credit"]
CAT_COL_CANDIDATES = ["category", "tag", "group"]


def _is_nan(val: Any) -> bool:
    if val is None:
        return True
    if isinstance(val, float) and math.isnan(val):
        return True
    if HAS_PANDAS and pd is not None:
        try:
            return bool(pd.isna(val))
        except Exception:
            return False
    return False


def categorize_transaction(description: str, transaction_type: str) -> str:
    lower = description.lower()
    if transaction_type == "income":
        return "Income"
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return category
    return "Other"


def _clean_decimal(val: Any) -> Optional[Decimal]:
    if _is_nan(val):
        return None
    text = str(val).strip()
    if not text or text.lower() in {"nan", "none", "-", "--", "n/a", ""}:
        return None
    negative = False
    if text.startswith("(") and text.endswith(")"):
        negative = True
        text = text[1:-1]
    upper = text.upper()
    if upper.endswith("DR"):
        negative = True
        text = text[:-2]
    elif upper.endswith("CR"):
        text = text[:-2]
    text = re.sub(r"[₹$€£,\s]", "", text)
    text = re.sub(r"(?i)^(inr|rs\.?|usd|eur|gbp)", "", text)
    if not text:
        return None
    try:
        dec = Decimal(text)
        if negative:
            dec = -abs(dec)
        return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except (InvalidOperation, ValueError):
        return None


def _parse_date(val: Any) -> Optional[date]:
    if _is_nan(val):
        return None
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    text = str(val).strip()
    if not text:
        return None
    formats = [
        "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%m/%d/%Y",
        "%d-%m-%y", "%d/%m/%y", "%d %b %Y", "%d %B %Y",
        "%d-%b-%Y", "%d-%b-%y", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S",
        "%d/%m/%Y %H:%M:%S", "%d-%m-%Y %H:%M:%S",
    ]
    for fmt in formats:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    if HAS_PANDAS and pd is not None:
        try:
            parsed = pd.to_datetime(text, dayfirst=True, errors="coerce")
            if pd.notna(parsed):
                return parsed.date()
        except Exception:
            pass
    return None


def _find_column(columns: list[str], candidates: list[str]) -> Optional[str]:
    normalized = {c: re.sub(r"[^a-z0-9/ ]", " ", str(c).lower()).strip() for c in columns}
    for cand in candidates:
        for orig, norm in normalized.items():
            if norm == cand:
                return orig
    for cand in candidates:
        for orig, norm in normalized.items():
            if cand in norm:
                return orig
    return None


def _normalize_rows(columns: list[str], rows: list[list[Any]]) -> list[dict[str, Any]]:
    cleaned_rows = [r for r in rows if any(not _is_nan(v) and str(v).strip() != "" for v in r)]
    if not cleaned_rows:
        return []

    cols = [str(c).strip() for c in columns]
    if not _find_column(cols, DATE_COL_CANDIDATES) or not (
        _find_column(cols, AMOUNT_COL_CANDIDATES)
        or _find_column(cols, DEBIT_COL_CANDIDATES)
        or _find_column(cols, CREDIT_COL_CANDIDATES)
    ):
        for idx in range(min(15, len(cleaned_rows))):
            row_vals = [str(v).strip() if not _is_nan(v) else "" for v in cleaned_rows[idx]]
            if _find_column(row_vals, DATE_COL_CANDIDATES) and (
                _find_column(row_vals, AMOUNT_COL_CANDIDATES)
                or _find_column(row_vals, DEBIT_COL_CANDIDATES)
                or _find_column(row_vals, CREDIT_COL_CANDIDATES)
            ):
                cols = row_vals
                cleaned_rows = cleaned_rows[idx + 1 :]
                break

    date_col = _find_column(cols, DATE_COL_CANDIDATES)
    desc_col = _find_column(cols, DESC_COL_CANDIDATES)
    amount_col = _find_column(cols, AMOUNT_COL_CANDIDATES)
    debit_col = _find_column(cols, DEBIT_COL_CANDIDATES)
    credit_col = _find_column(cols, CREDIT_COL_CANDIDATES)
    type_col = _find_column(cols, TYPE_COL_CANDIDATES)
    cat_col = _find_column(cols, CAT_COL_CANDIDATES)

    if not date_col or not (amount_col or debit_col or credit_col):
        return []

    col_idx = {c: i for i, c in enumerate(cols)}

    def cell(row: list[Any], name: Optional[str]) -> Any:
        if not name:
            return None
        pos = col_idx.get(name)
        if pos is None or pos >= len(row):
            return None
        return row[pos]

    results: list[dict[str, Any]] = []
    for row in cleaned_rows:
        tx_date = _parse_date(cell(row, date_col))
        if not tx_date:
            continue

        raw_desc_val = cell(row, desc_col)
        raw_desc = "" if _is_nan(raw_desc_val) else str(raw_desc_val).strip()
        if not raw_desc or raw_desc.lower() == "nan":
            raw_desc = "Transaction"
        clean_desc = redact_sensitive_text(raw_desc)[:500]

        tx_type = "expense"
        tx_amount: Optional[Decimal] = None

        if debit_col or credit_col:
            deb = _clean_decimal(cell(row, debit_col))
            cred = _clean_decimal(cell(row, credit_col))
            if deb is not None and abs(deb) > 0:
                tx_amount = abs(deb)
                tx_type = "expense"
            elif cred is not None and abs(cred) > 0:
                tx_amount = abs(cred)
                tx_type = "income"
        if tx_amount is None and amount_col:
            amt_raw = cell(row, amount_col)
            amt = _clean_decimal(amt_raw)
            if amt is None or amt == 0:
                continue
            raw_type = "" if _is_nan(cell(row, type_col)) else str(cell(row, type_col)).strip().lower()
            raw_amt_str = "" if _is_nan(amt_raw) else str(amt_raw).strip().lower()
            if raw_type in {"cr", "credit", "income", "deposit", "in"} or "cr" in raw_amt_str:
                tx_type = "income"
            elif raw_type in {"dr", "debit", "expense", "withdrawal", "out"} or "dr" in raw_amt_str:
                tx_type = "expense"
            elif amt < 0:
                tx_type = "expense"
            else:
                tx_type = "income" if any(kw in clean_desc.lower() for kw in INCOME_KEYWORDS) else "expense"
            tx_amount = abs(amt)

        if tx_amount is None or tx_amount <= 0:
            continue

        cat_val = cell(row, cat_col)
        provided_cat = "" if _is_nan(cat_val) else str(cat_val).strip()
        if provided_cat and provided_cat.lower() not in {"nan", "none", ""}:
            category = provided_cat[:60]
        else:
            category = categorize_transaction(clean_desc, tx_type)

        results.append({
            "transaction_date": tx_date,
            "description": clean_desc,
            "amount": tx_amount,
            "transaction_type": tx_type,
            "category": category,
        })
    return results


def _parse_pdf_text_fallback(text: str) -> list[dict[str, Any]]:
    """Regex fallback for PDF bank statements without structured table borders."""
    results: list[dict[str, Any]] = []
    line_pattern = re.compile(
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\s+(.+?)\s+"
        r"([+-]?[₹$]?\s*\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+\.\d{2})\s*(CR|DR)?\s*$",
        re.IGNORECASE,
    )
    for raw_line in text.splitlines():
        line = " ".join(raw_line.split())
        if len(line) < 10:
            continue
        match = line_pattern.search(line)
        if not match:
            continue
        tx_date = _parse_date(match.group(1))
        if not tx_date:
            continue
        desc = redact_sensitive_text(match.group(2).strip(" -|"))[:500]
        if not desc or desc.lower().startswith(("opening balance", "closing balance", "total")):
            continue
        amt = _clean_decimal(match.group(3))
        if amt is None or amt == 0:
            continue
        suffix = (match.group(4) or "").upper()
        tx_type = "income" if suffix == "CR" or any(kw in desc.lower() for kw in INCOME_KEYWORDS) else "expense"
        results.append({
            "transaction_date": tx_date,
            "description": desc,
            "amount": abs(amt),
            "transaction_type": tx_type,
            "category": categorize_transaction(desc, tx_type),
        })
    return results


def parse_statement_bytes(filename: str, content: bytes) -> list[dict[str, Any]]:
    """Parse PDF, CSV, or XLSX expense statement strictly in memory without persisting raw bank files."""
    lower = filename.lower()
    if lower.endswith(".csv"):
        decoded_text: Optional[str] = None
        for encoding in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                decoded_text = content.decode(encoding)
                break
            except Exception:
                continue
        if decoded_text is None:
            raise ValueError("Unable to read CSV file. Please verify the file encoding and format.")
        reader = list(csv.reader(io.StringIO(decoded_text)))
        if not reader:
            raise ValueError("CSV file is empty.")
        transactions = _normalize_rows(reader[0], reader[1:])
        if not transactions:
            raise ValueError(
                "Could not locate recognizable Date and Amount/Debit/Credit columns in the CSV file."
            )
        return transactions

    if lower.endswith(".xlsx"):
        try:
            import openpyxl
        except ImportError as exc:
            raise ValueError("XLSX support requires openpyxl.") from exc
        try:
            wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True, read_only=True)
        except Exception as exc:
            raise ValueError(f"Unable to read XLSX spreadsheet: {exc}") from exc
        all_tx: list[dict[str, Any]] = []
        for ws in wb.worksheets:
            raw_rows = [list(r) for r in ws.iter_rows(values_only=True)]
            if len(raw_rows) >= 2:
                all_tx.extend(_normalize_rows([str(c or "") for c in raw_rows[0]], raw_rows[1:]))
        wb.close()
        if not all_tx:
            raise ValueError(
                "Could not locate recognizable transaction rows (Date + Amount/Debit/Credit) in the XLSX file."
            )
        return all_tx

    if lower.endswith(".pdf"):
        try:
            import pdfplumber
        except ImportError as exc:
            raise ValueError(
                "PDF statement parsing requires pdfplumber (available on the full local/container backend). "
                "On serverless Vercel, please upload CSV or XLSX statements."
            ) from exc

        extracted_rows: list[list[Any]] = []
        text_chunks: list[str] = []
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables() or []
                for table in tables:
                    for row in table:
                        if row and any(cell for cell in row):
                            extracted_rows.append([cell if cell is not None else "" for cell in row])
                page_text = page.extract_text()
                if page_text:
                    text_chunks.append(page_text)

        transactions: list[dict[str, Any]] = []
        if len(extracted_rows) >= 2:
            max_cols = max(len(r) for r in extracted_rows)
            padded = [r + [""] * (max_cols - len(r)) for r in extracted_rows]
            transactions = _normalize_rows([str(c).strip() for c in padded[0]], padded[1:])

        if not transactions and text_chunks:
            transactions = _parse_pdf_text_fallback("\n".join(text_chunks))

        if not transactions:
            raise ValueError(
                "Could not extract structured transactions from this PDF. "
                "Please ensure it is a text-based bank statement (not a scanned image) or upload CSV/XLSX."
            )
        return transactions

    raise ValueError("Unsupported file format. Only PDF, CSV, and XLSX files are accepted.")
