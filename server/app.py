"""Training Hub - optional Python file-processing service.

Processes uploaded training material server-side:

- PowerPoint (.pptx, .ppt): python-pptx extracts slide count, titles and
  speaker notes; LibreOffice (headless) converts the deck to PDF; PyMuPDF
  renders every slide to a PNG image.
- PDF: PyMuPDF renders every page to a PNG image and extracts a title line.

The React app calls this service when it is reachable (see src/lib/attachments.ts)
and falls back to fully local browser storage and rendering when it is not,
so the app keeps working offline with no backend at all.

Run:
    pip install -r requirements.txt
    python app.py            # serves http://127.0.0.1:8000

In development the Vite dev server proxies /api to this service automatically.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
import threading
import uuid
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
import pptx
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

APP_VERSION = "1.0.0"
SERVICE_NAME = "training-hub-file-processing"
DATA_DIR = Path(__file__).resolve().parent / "data" / "attachments"
MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # same limit as the frontend
SLIDE_DPI = 110
SOFFICE_TIMEOUT_SECONDS = 180
UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

ALLOWED_EXTENSIONS: dict[str, str] = {
    ".pdf": "application/pdf",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".ppt": "application/vnd.ms-powerpoint",  # legacy decks: LibreOffice can still convert these
}

# LibreOffice must run one conversion at a time per profile; serialise globally.
_soffice_lock = threading.Lock()

app = FastAPI(title="Training Hub file processing service", version=APP_VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------

def _safe_name(name: str) -> str:
    cleaned = Path(name.replace("\\", "/")).name.strip()
    return cleaned or "upload"


def _attachment_dir(attachment_id: str) -> Path:
    if not UUID_RE.match(attachment_id):
        raise HTTPException(status_code=400, detail="Invalid attachment id.")
    path = DATA_DIR / attachment_id
    if not path.is_dir():
        raise HTTPException(status_code=404, detail="Attachment not found.")
    return path


def _load_meta(path: Path) -> dict[str, Any]:
    meta_file = path / "meta.json"
    if not meta_file.is_file():
        raise HTTPException(status_code=404, detail="Attachment not found.")
    try:
        return json.loads(meta_file.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=500, detail="Stored attachment metadata is unreadable.") from exc


def _convert_to_pdf(source: Path, out_dir: Path) -> Path:
    """Convert a PowerPoint file to PDF with headless LibreOffice."""
    with _soffice_lock, tempfile.TemporaryDirectory(prefix="lo-profile-") as profile:
        cmd = [
            "soffice",
            "--headless",
            "--norestore",
            "--nolockcheck",
            f"-env:UserInstallation={Path(profile).as_uri()}",
            "--convert-to",
            "pdf",
            "--outdir",
            str(out_dir),
            str(source),
        ]
        try:
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=SOFFICE_TIMEOUT_SECONDS)
        except subprocess.TimeoutExpired as exc:
            raise HTTPException(status_code=422, detail="PowerPoint conversion timed out on the server.") from exc
    pdf_path = out_dir / (source.stem + ".pdf")
    if result.returncode != 0 or not pdf_path.is_file():
        detail = (result.stderr or result.stdout or "unknown error").strip()[:300]
        raise HTTPException(status_code=422, detail=f"Could not convert this PowerPoint file: {detail}")
    return pdf_path


def _render_pages(pdf_path: Path, out_dir: Path) -> int:
    """Render every PDF page to slides/<n>.png (1-based)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        doc = fitz.open(pdf_path)
    except Exception as exc:  # noqa: BLE001 - surface any parser failure as 422
        raise HTTPException(status_code=422, detail="Could not read the converted document.") from exc
    try:
        for index, page in enumerate(doc, start=1):
            pixmap = page.get_pixmap(dpi=SLIDE_DPI)
            pixmap.save(out_dir / f"{index}.png")
        return len(doc)
    finally:
        doc.close()


def _pptx_metadata(pptx_path: Path) -> tuple[list[str], list[str]]:
    """Slide titles and speaker notes via python-pptx (best effort)."""
    titles: list[str] = []
    notes: list[str] = []
    try:
        deck = pptx.Presentation(str(pptx_path))
    except Exception:  # noqa: BLE001 - legacy .ppt or damaged file: keep empty lists
        return titles, notes
    for slide in deck.slides:
        title = ""
        try:
            shape = slide.shapes.title
            if shape is not None and shape.text:
                title = shape.text.strip()
        except Exception:  # noqa: BLE001
            title = ""
        note = ""
        try:
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
                note = slide.notes_slide.notes_text_frame.text.strip()
        except Exception:  # noqa: BLE001
            note = ""
        titles.append(title)
        notes.append(note)
    return titles, notes


def _pdf_page_titles(pdf_path: Path) -> list[str]:
    """First meaningful text line of each PDF page, as a page title hint."""
    titles: list[str] = []
    try:
        doc = fitz.open(pdf_path)
    except Exception:  # noqa: BLE001
        return titles
    try:
        for page in doc:
            lines = [line.strip() for line in page.get_text().splitlines() if line.strip()]
            titles.append(lines[0][:120] if lines else "")
    finally:
        doc.close()
    return titles


def _meta_payload(attachment_id: str, meta: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": attachment_id,
        "name": meta["name"],
        "type": meta["type"],
        "size": meta["size"],
        "processed_by": "python",
        "processor": f"{SERVICE_NAME} v{APP_VERSION}",
        "slide_count": meta["slide_count"],
        "slide_titles": meta.get("slide_titles", []),
        "slide_notes": meta.get("slide_notes", []),
        "slide_image_urls": [
            f"/api/attachments/{attachment_id}/slides/{n}" for n in range(1, meta["slide_count"] + 1)
        ],
        "download_url": f"/api/attachments/{attachment_id}/original",
    }


# ---------------------------------------------------------------------------
# endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health() -> dict[str, Any]:
    attachments = sum(1 for child in DATA_DIR.iterdir() if child.is_dir()) if DATA_DIR.is_dir() else 0
    return {"status": "ok", "service": SERVICE_NAME, "version": APP_VERSION, "attachments": attachments}


@app.post("/api/attachments")
async def upload_attachment(file: UploadFile = File(...)) -> JSONResponse:
    raw_name = _safe_name(file.filename or "")
    suffix = Path(raw_name).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Only PDF, PowerPoint (.pptx) and legacy PowerPoint (.ppt) files are supported.",
        )

    attachment_id = str(uuid.uuid4())
    work_dir = DATA_DIR / attachment_id
    work_dir.mkdir(parents=True, exist_ok=True)
    original_path = work_dir / f"original{suffix}"

    size = 0
    try:
        with original_path.open("wb") as sink:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="Maximum file size is 25 MB.")
                sink.write(chunk)
    except HTTPException:
        shutil.rmtree(work_dir, ignore_errors=True)
        raise
    except OSError as exc:
        shutil.rmtree(work_dir, ignore_errors=True)
        raise HTTPException(status_code=500, detail="Could not store the uploaded file.") from exc

    try:
        if suffix in (".pptx", ".ppt"):
            slide_titles, slide_notes = _pptx_metadata(original_path)
            with tempfile.TemporaryDirectory(prefix="lo-out-") as tmp_out:
                pdf_path = _convert_to_pdf(original_path, Path(tmp_out))
                slide_count = _render_pages(pdf_path, work_dir / "slides")
                if not any(slide_titles) or len(slide_titles) < slide_count:
                    # no usable title placeholders (or legacy .ppt): fall back to PDF text lines
                    slide_titles = _pdf_page_titles(pdf_path) or [""] * slide_count
                    slide_notes = slide_notes or [""] * slide_count
        else:
            slide_titles = _pdf_page_titles(original_path)
            slide_count = _render_pages(original_path, work_dir / "slides")
            slide_notes = [""] * slide_count
    except HTTPException:
        shutil.rmtree(work_dir, ignore_errors=True)
        raise
    except Exception as exc:  # noqa: BLE001
        shutil.rmtree(work_dir, ignore_errors=True)
        raise HTTPException(status_code=422, detail="Could not process this file on the server.") from exc

    meta = {
        "name": raw_name,
        "type": ALLOWED_EXTENSIONS[suffix],
        "size": size,
        "ext": suffix,
        "slide_count": slide_count,
        "slide_titles": slide_titles[:slide_count],
        "slide_notes": slide_notes[:slide_count],
    }
    (work_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    return JSONResponse(status_code=201, content=_meta_payload(attachment_id, meta))


@app.get("/api/attachments/{attachment_id}")
def get_attachment(attachment_id: str) -> dict[str, Any]:
    path = _attachment_dir(attachment_id)
    meta = _load_meta(path)
    return _meta_payload(attachment_id, meta)


@app.get("/api/attachments/{attachment_id}/slides/{number}")
def get_slide(attachment_id: str, number: int) -> FileResponse:
    path = _attachment_dir(attachment_id)
    meta = _load_meta(path)
    if number < 1 or number > meta["slide_count"]:
        raise HTTPException(status_code=404, detail="Slide number out of range.")
    slide_path = path / "slides" / f"{number}.png"
    if not slide_path.is_file():
        raise HTTPException(status_code=404, detail="Slide image not found.")
    return FileResponse(slide_path, media_type="image/png", headers={"Cache-Control": "public, max-age=86400, immutable"})


@app.get("/api/attachments/{attachment_id}/original")
def get_original(attachment_id: str) -> FileResponse:
    path = _attachment_dir(attachment_id)
    meta = _load_meta(path)
    original_path = path / f"original{meta.get('ext', '.bin')}"
    if not original_path.is_file():
        raise HTTPException(status_code=404, detail="Original file not found.")
    return FileResponse(
        original_path,
        media_type=meta["type"],
        filename=meta["name"],
        headers={"Cache-Control": "public, max-age=86400, immutable"},
    )


@app.delete("/api/attachments/{attachment_id}")
def delete_attachment(attachment_id: str) -> dict[str, str]:
    path = _attachment_dir(attachment_id)
    shutil.rmtree(path, ignore_errors=True)
    return {"status": "deleted", "id": attachment_id}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
