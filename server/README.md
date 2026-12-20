# Training Hub file-processing service (optional Python backend)

This small FastAPI service processes trainer-uploaded material **server-side with Python**
instead of relying only on in-browser JavaScript rendering:

| Input | Python processing pipeline |
| --- | --- |
| `.pptx` | `python-pptx` reads slide count, titles and speaker notes → headless LibreOffice converts the deck to PDF → `PyMuPDF` renders every slide to a PNG |
| `.ppt` (legacy) | headless LibreOffice converts to PDF → `PyMuPDF` renders every slide to a PNG |
| `.pdf` | `PyMuPDF` renders every page to a PNG and extracts a title line per page |

The React app uploads files here automatically whenever the service is reachable
and shows the Python-rendered slides in the **Trainer Presentation View**
(including for participants who open a shared session link, because slides are
served from URLs instead of being locked in the trainer's browser).
When the service is **not** running, the app falls back to the original fully
local behaviour (IndexedDB storage + in-browser rendering), so nothing breaks.

## Run it

```bash
cd server
python -m venv .venv && source .venv/bin/activate   # optional
pip install -r requirements.txt
python app.py        # http://127.0.0.1:8000
```

Requirements: Python 3.10+, `libreoffice` on PATH (for PowerPoint conversion).
Bengali slide text renders correctly when a Bengali-capable font such as
*Noto Sans Bengali* is installed on the server (`apt install fonts-noto-core fonts-noto-ui-core`
or download from notofonts.github.io).

During `npm run dev`, Vite proxies `/api/*` to `http://127.0.0.1:8000`
(see `vite.config.ts`), so no extra configuration is needed.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service status and stored attachment count |
| `POST` | `/api/attachments` | Multipart upload (`file` field). Returns metadata + slide image URLs. Max 25 MB. |
| `GET` | `/api/attachments/{id}` | Stored metadata (name, size, slide count, titles, notes, image URLs) |
| `GET` | `/api/attachments/{id}/slides/{n}` | Rendered slide/page PNG (1-based) |
| `GET` | `/api/attachments/{id}/original` | Original file download |
| `DELETE` | `/api/attachments/{id}` | Delete the attachment and all rendered slides |

Example:

```bash
curl -F "file=@training-deck.pptx" http://127.0.0.1:8000/api/attachments
# → {"id":"…","processed_by":"python","slide_count":12,"slide_image_urls":[…], …}
```

Processed files live under `server/data/attachments/<uuid>/`
(`original.*`, `meta.json`, `slides/1.png …`). The directory is git-ignored.
