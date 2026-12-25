#!/usr/bin/env python3
"""
VocalBiomech Full-Stack Server (Zero External Framework Dependencies)
=====================================================================
Serves:
  - GET  /                    -> Web Studio UI (web/index.html)
  - GET  /assets/*            -> Bundled Three.js engine & Blender glTF (.glb)
  - GET  /api/health          -> Engine health & GPU/CLI capabilities
  - GET  /api/songs           -> Song catalog (curated + user-parsed)
  - GET  /api/songs/<song_id> -> Full VocalScore v1.0 JSON
  - POST /api/parse           -> Real Audio-to-VocalScore parsing (JSON base64 or raw WAV)
  - GET/POST /api/profile     -> Persistent user voice profile & mastered sections
"""

import base64
import json
import mimetypes
import os
import re
import shutil
import sys
import tempfile
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT_DIR / "web"
SHARED_SONGS_DIR = ROOT_DIR / "shared" / "songs"
DATA_DIR = ROOT_DIR / "data"
USER_SONGS_DIR = DATA_DIR / "user_songs"
PROFILE_PATH = DATA_DIR / "profile.json"

sys.path.insert(0, str(ROOT_DIR / "server"))
import audio_to_vocalscore as parser_engine  # noqa: E402

USER_SONGS_DIR.mkdir(parents=True, exist_ok=True)
mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("application/javascript", ".js")

DEFAULT_PROFILE = {
    "voiceProfileIndex": 1,
    "transposeShift": -2,
    "passaggioMidi": 64,
    "experienceMode": "beginner",
    "masteredSections": [],
    "baseline": {
        "calibrated": False,
        "f34Neutral": 2960,
        "h1h2Neutral": 3.0,
        "h1h2Breathy": 9.2,
        "h1h2Pressed": -1.8,
    },
    "updatedAt": None,
}


def load_profile() -> dict:
    if PROFILE_PATH.exists():
        try:
            with open(PROFILE_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            return {**DEFAULT_PROFILE, **data}
        except Exception:
            pass
    return dict(DEFAULT_PROFILE)


def save_profile(update: dict) -> dict:
    cur = load_profile()
    for k in ("voiceProfileIndex", "transposeShift", "passaggioMidi", "experienceMode", "masteredSections", "baseline"):
        if k in update:
            cur[k] = update[k]
    cur["updatedAt"] = int(time.time())
    PROFILE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(PROFILE_PATH, "w", encoding="utf-8") as f:
        json.dump(cur, f, ensure_ascii=False, indent=2)
    return cur


def iter_song_files():
    seen = set()
    for directory, source in [(SHARED_SONGS_DIR, "curated"), (USER_SONGS_DIR, "user_parsed")]:
        if not directory.exists():
            continue
        for p in sorted(directory.glob("*.json")):
            sid = p.stem
            if sid in seen:
                continue
            seen.add(sid)
            yield sid, p, source


def list_song_catalog() -> list:
    catalog = []
    for sid, path, source in iter_song_files():
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            meta = data.get("songMeta", {})
            rng = meta.get("originalVocalRange", {})
            catalog.append({
                "id": sid,
                "source": source,
                "title": meta.get("title", sid),
                "style": meta.get("style", "Pop"),
                "originalKey": meta.get("originalKey", "C Major"),
                "range": f"{rng.get('lowestNote', '?')}–{rng.get('highestNote', '?')}",
                "difficultyStars": meta.get("difficultyStars", 3.0),
                "sectionCount": len(data.get("sections", [])),
            })
        except Exception:
            continue
    return catalog


def find_song_path(song_id: str) -> Path | None:
    safe_id = re.sub(r"[^a-zA-Z0-9_-]", "", song_id)
    for directory in (SHARED_SONGS_DIR, USER_SONGS_DIR):
        candidate = directory / f"{safe_id}.json"
        if candidate.exists():
            return candidate
    return None


class VocalBiomechHandler(BaseHTTPRequestHandler):
    server_version = "VocalBiomechStudio/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write(f"[VocalBiomech] {self.address_string()} - {fmt % args}\n")

    def _send_json(self, obj: dict | list, status: int = HTTPStatus.OK):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _send_file(self, file_path: Path, head_only: bool = False):
        if not file_path.exists() or not file_path.is_file():
            self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)
            return
        mime, _ = mimetypes.guess_type(str(file_path))
        if file_path.suffix == ".glb":
            mime = "model/gltf-binary"
        elif file_path.suffix == ".html":
            mime = "text/html; charset=utf-8"
        elif not mime:
            mime = "application/octet-stream"
        data = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        cache = "public, max-age=3600" if file_path.suffix in (".glb", ".js") else "no-cache"
        self.send_header("Cache-Control", cache)
        self.end_headers()
        if not head_only:
            self.wfile.write(data)

    def do_HEAD(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        target = (WEB_DIR / rel).resolve()
        if not str(target).startswith(str(WEB_DIR.resolve())):
            self.send_response(HTTPStatus.FORBIDDEN)
            self.end_headers()
            return
        self._send_file(target, head_only=True)

    def _read_body(self, max_bytes: int = 35 * 1024 * 1024) -> bytes:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > max_bytes:
            raise ValueError(f"Invalid payload length: {length} bytes (max {max_bytes})")
        return self.rfile.read(length)

    def do_GET(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        if path == "/api/health":
            glb_path = WEB_DIR / "assets" / "vocal_anatomy.glb"
            self._send_json({
                "status": "ok",
                "service": "VocalBiomech Full-Stack Studio",
                "glbReady": glb_path.exists(),
                "glbBytes": glb_path.stat().st_size if glb_path.exists() else 0,
                "capabilities": {
                    "wavNativeParse": True,
                    "ffmpegMultiFormat": bool(shutil.which("ffmpeg")),
                    "htdemucsSeparation": bool(shutil.which("demucs")),
                },
                "songCount": len(list_song_catalog()),
            })
            return

        if path == "/api/songs":
            self._send_json({"songs": list_song_catalog()})
            return

        if path.startswith("/api/songs/"):
            song_id = path[len("/api/songs/"):].strip("/")
            sp = find_song_path(song_id)
            if not sp:
                self._send_json({"error": f"Song '{song_id}' not found"}, HTTPStatus.NOT_FOUND)
                return
            self._send_json(json.loads(sp.read_text(encoding="utf-8")))
            return

        if path == "/api/profile":
            self._send_json(load_profile())
            return

        # Static web files (with strict path traversal protection)
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        target = (WEB_DIR / rel).resolve()
        if not str(target).startswith(str(WEB_DIR.resolve())):
            self._send_json({"error": "Forbidden"}, HTTPStatus.FORBIDDEN)
            return
        self._send_file(target)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        if path == "/api/profile":
            try:
                body = json.loads(self._read_body(256 * 1024).decode("utf-8"))
                saved = save_profile(body)
                self._send_json(saved)
            except Exception as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/parse":
            tmp_dir = None
            try:
                raw = self._read_body()
                ctype = (self.headers.get("Content-Type") or "").lower()
                if "application/json" in ctype:
                    payload = json.loads(raw.decode("utf-8"))
                    filename = payload.get("filename") or "uploaded.wav"
                    title = payload.get("title") or Path(filename).stem
                    lyrics_text = payload.get("lyrics") or ""
                    audio_bytes = base64.b64decode(payload["audioBase64"])
                else:
                    filename = self.headers.get("X-Filename") or "uploaded.wav"
                    title = unquote(self.headers.get("X-Title") or Path(filename).stem)
                    lyrics_b64 = self.headers.get("X-Lyrics-B64") or ""
                    lyrics_text = base64.b64decode(lyrics_b64).decode("utf-8") if lyrics_b64 else ""
                    audio_bytes = raw

                ext = Path(filename).suffix.lower() or ".wav"
                tmp_dir = tempfile.mkdtemp(prefix="vb_upload_")
                audio_path = Path(tmp_dir) / f"input{ext}"
                audio_path.write_bytes(audio_bytes)

                lyrics_lines = [ln.strip() for ln in lyrics_text.splitlines() if ln.strip()] or None
                score = parser_engine.compile_vocalscore(
                    str(audio_path),
                    title=title,
                    lyrics_lines=lyrics_lines,
                    use_demucs=bool(shutil.which("demucs")),
                )

                safe_slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", Path(filename).stem.lower()).strip("_") or "song"
                song_id = f"user_{safe_slug}_{int(time.time())}"
                score["songMeta"]["songId"] = song_id
                out_file = USER_SONGS_DIR / f"{song_id}.json"
                out_file.write_text(json.dumps(score, ensure_ascii=False, indent=2), encoding="utf-8")

                self._send_json({"id": song_id, "score": score}, HTTPStatus.CREATED)
            except Exception as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            finally:
                if tmp_dir:
                    shutil.rmtree(tmp_dir, ignore_errors=True)
            return

        self._send_json({"error": "Endpoint not found"}, HTTPStatus.NOT_FOUND)


def main():
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8080"))
    httpd = ThreadingHTTPServer((host, port), VocalBiomechHandler)
    print(f"VocalBiomech Full-Stack Studio listening on http://{host}:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
