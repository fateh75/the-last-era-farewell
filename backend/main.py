import base64
import hashlib
import hmac
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

ORGANIZER_PIN = os.getenv("ORGANIZER_PIN", "0526")
SIGNING_SECRET = os.getenv("PASS_SIGNING_SECRET", "dev-secret-change-in-production")
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

SQLITE_PATH = (
    Path("/tmp/passes.db")
    if os.getenv("VERCEL")
    else Path(__file__).parent / "passes.db"
)
_DB_INITIALIZED = False

app = FastAPI(title="The Last Era Farewell — Pass Desk API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS if "*" not in CORS_ORIGINS else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def is_postgres() -> bool:
    return DATABASE_URL.startswith("postgres://") or DATABASE_URL.startswith("postgresql://")


@contextmanager
def get_db():
    if is_postgres():
        import psycopg2
        import psycopg2.extras

        conn = psycopg2.connect(DATABASE_URL)
        try:
            yield conn, "%s"
            conn.commit()
        finally:
            conn.close()
    else:
        conn = sqlite3.connect(SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        try:
            yield conn, "?"
            conn.commit()
        finally:
            conn.close()


def init_db():
    global _DB_INITIALIZED
    if _DB_INITIALIZED:
        return
    with get_db() as (conn, _):
        cur = conn.cursor()
        if is_postgres():
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS passes (
                    id SERIAL PRIMARY KEY,
                    serial TEXT UNIQUE NOT NULL,
                    name TEXT NOT NULL,
                    purchase_date TEXT NOT NULL,
                    signature TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'valid',
                    checked_in_at TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
        else:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS passes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    serial TEXT UNIQUE NOT NULL,
                    name TEXT NOT NULL,
                    purchase_date TEXT NOT NULL,
                    signature TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'valid',
                    checked_in_at TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
    _DB_INITIALIZED = True


@app.middleware("http")
async def ensure_db_ready(request, call_next):
    if request.url.path not in ("/", "/api/health"):
        init_db()
    return await call_next(request)


def compute_signature(serial: str, name: str, purchase_date: str) -> str:
    payload = f"{serial}|{name}|{purchase_date}".encode("utf-8")
    return hmac.new(SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def make_qr_payload(serial: str, name: str, purchase_date: str, signature: str) -> str:
    return json.dumps(
        {
            "v": 1,
            "s": serial,
            "n": name,
            "d": purchase_date,
            "sig": signature,
        },
        separators=(",", ":"),
    )


def row_to_dict(row, cursor) -> dict:
    if isinstance(row, sqlite3.Row):
        data = dict(row)
    else:
        cols = [desc[0] for desc in cursor.description]
        data = dict(zip(cols, row))
    data["qr_payload"] = make_qr_payload(
        data["serial"], data["name"], data["purchase_date"], data["signature"]
    )
    return data


def create_session_token() -> str:
    exp = int(time.time()) + 60 * 60 * 24 * 7  # 7 days
    payload = str(exp).encode("utf-8")
    sig = hmac.new(SIGNING_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    raw = f"{exp}.{sig}".encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii")


def verify_session_token(token: str) -> bool:
    try:
        decoded = base64.urlsafe_b64decode(token.encode("ascii")).decode("utf-8")
        exp_str, sig = decoded.split(".", 1)
        if int(exp_str) < int(time.time()):
            return False
        expected = hmac.new(
            SIGNING_SECRET.encode("utf-8"), exp_str.encode("utf-8"), hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(sig, expected)
    except Exception:
        return False


def require_organizer(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Organizer authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    if not verify_session_token(token):
        raise HTTPException(status_code=401, detail="Invalid or expired organizer session")
    return token


class PinRequest(BaseModel):
    pin: str = Field(..., min_length=4, max_length=8)


class CreatePassRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    purchase_date: str = Field(..., min_length=4, max_length=40)


class ScanRequest(BaseModel):
    code: str = Field(..., min_length=1)


@app.get("/")
def root():
    return {"status": "ok", "service": "the-last-era-farewell-api"}


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database": "postgres" if is_postgres() else "sqlite",
    }


@app.post("/api/auth/login")
def login(body: PinRequest):
    if not hmac.compare_digest(body.pin.strip(), ORGANIZER_PIN):
        raise HTTPException(status_code=401, detail="Incorrect organizer PIN")
    token = create_session_token()
    return {"token": token, "message": "Welcome, organizer"}


@app.post("/api/auth/logout")
def logout(_: str = Depends(require_organizer)):
    return {"ok": True}


def get_next_serial_value(cur) -> str:
    cur.execute("SELECT serial FROM passes ORDER BY id DESC LIMIT 1")
    row = cur.fetchone()
    if not row:
        return "TLE-0001"
    last_serial = row[0] if not isinstance(row, sqlite3.Row) else row["serial"]
    try:
        num = int(last_serial.split("-")[1])
        return f"TLE-{num + 1:04d}"
    except (IndexError, ValueError):
        cur.execute("SELECT COUNT(*) FROM passes")
        count = cur.fetchone()[0]
        return f"TLE-{count + 1:04d}"


@app.get("/api/passes")
def list_passes(_: str = Depends(require_organizer)):
    with get_db() as (conn, _):
        cur = conn.cursor()
        cur.execute("SELECT * FROM passes ORDER BY id DESC")
        rows = cur.fetchall()
        passes = [row_to_dict(r, cur) for r in rows]
        next_serial = get_next_serial_value(cur)

    issued = len(passes)
    checked_in = sum(1 for p in passes if p["status"] == "used")
    yet_to_arrive = sum(1 for p in passes if p["status"] == "valid")
    revoked = sum(1 for p in passes if p["status"] == "revoked")

    return {
        "passes": passes,
        "next_serial": next_serial,
        "stats": {
            "issued": issued,
            "checked_in": checked_in,
            "yet_to_arrive": yet_to_arrive,
            "revoked": revoked,
        },
    }


@app.post("/api/passes")
def create_pass(body: CreatePassRequest, _: str = Depends(require_organizer)):
    clean_name = body.name.strip()
    clean_date = body.purchase_date.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Attendee name is required")

    now_iso = datetime.now(timezone.utc).isoformat()
    with get_db() as (conn, ph):
        cur = conn.cursor()
        serial = get_next_serial_value(cur)
        signature = compute_signature(serial, clean_name, clean_date)
        cur.execute(
            f"""
            INSERT INTO passes (serial, name, purchase_date, signature, status, checked_in_at, created_at)
            VALUES ({ph}, {ph}, {ph}, {ph}, 'valid', NULL, {ph})
            """,
            (serial, clean_name, clean_date, signature, now_iso),
        )
        cur.execute(f"SELECT * FROM passes WHERE serial = {ph}", (serial,))
        created = row_to_dict(cur.fetchone(), cur)
        next_serial = get_next_serial_value(cur)

    return {"pass": created, "next_serial": next_serial}


@app.post("/api/passes/{serial}/revoke")
def revoke_pass(serial: str, _: str = Depends(require_organizer)):
    clean_serial = serial.strip().upper()
    with get_db() as (conn, ph):
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM passes WHERE serial = {ph}", (clean_serial,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Pass not found")
        cur.execute(
            f"UPDATE passes SET status = 'revoked' WHERE serial = {ph}",
            (clean_serial,),
        )
        cur.execute(f"SELECT * FROM passes WHERE serial = {ph}", (clean_serial,))
        updated = row_to_dict(cur.fetchone(), cur)

    return {"pass": updated}


@app.post("/api/scan")
def scan_pass(body: ScanRequest, _: str = Depends(require_organizer)):
    raw = body.code.strip()
    scanned_serial = None
    scanned_sig = None
    scanned_name = None
    scanned_date = None

    # Support both full signed QR JSON payload and manual serial entry (e.g. TLE-0006)
    if raw.startswith("{"):
        try:
            parsed = json.loads(raw)
            scanned_serial = str(parsed.get("s", "")).strip().upper()
            scanned_name = str(parsed.get("n", ""))
            scanned_date = str(parsed.get("d", ""))
            scanned_sig = str(parsed.get("sig", ""))
        except json.JSONDecodeError:
            return {
                "result": "fake",
                "title": "INVALID · FAKE PASS",
                "message": "QR payload is malformed or forged — do not admit.",
            }
    else:
        scanned_serial = raw.upper()

    if not scanned_serial:
        return {
            "result": "fake",
            "title": "INVALID · FAKE PASS",
            "message": "Missing pass serial — do not admit.",
        }

    with get_db() as (conn, ph):
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM passes WHERE serial = {ph}", (scanned_serial,))
        row = cur.fetchone()
        if not row:
            return {
                "result": "fake",
                "title": "INVALID · FAKE PASS",
                "message": "Pass not found in register — do not admit.",
                "serial": scanned_serial,
            }

        record = row_to_dict(row, cur)

        # If scanned via QR JSON, verify cryptographic HMAC signature and fields
        if scanned_sig is not None:
            expected_sig = compute_signature(
                record["serial"], record["name"], record["purchase_date"]
            )
            if (
                scanned_name != record["name"]
                or scanned_date != record["purchase_date"]
                or not hmac.compare_digest(scanned_sig, expected_sig)
            ):
                return {
                    "result": "fake",
                    "title": "FORGED SIGNATURE",
                    "message": "QR signature does not match server key — do not admit.",
                    "serial": scanned_serial,
                }

        if record["status"] == "revoked":
            return {
                "result": "revoked",
                "title": "REVOKED",
                "message": "Pass revoked — do not admit.",
                "pass": record,
            }

        if record["status"] == "used":
            return {
                "result": "used",
                "title": "ALREADY USED",
                "message": "Already used — do not admit again.",
                "pass": record,
            }

        checked_in_iso = datetime.now(timezone.utc).isoformat()
        cur.execute(
            f"UPDATE passes SET status = 'used', checked_in_at = {ph} WHERE serial = {ph}",
            (checked_in_iso, scanned_serial),
        )
        cur.execute(f"SELECT * FROM passes WHERE serial = {ph}", (scanned_serial,))
        updated = row_to_dict(cur.fetchone(), cur)

        return {
            "result": "admitted",
            "title": "VALID · ADMITTED",
            "message": "Valid pass — admitted.",
            "pass": updated,
        }
