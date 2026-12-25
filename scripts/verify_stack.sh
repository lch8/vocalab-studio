#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT=18881

echo "==> Starting VocalBiomech Full-Stack Server on 127.0.0.1:${PORT}..."
HOST=127.0.0.1 PORT="${PORT}" /usr/bin/python3 "${ROOT_DIR}/server/app.py" >/tmp/vb_verify_server.log 2>&1 &
SERVER_PID=$!
trap 'kill "${SERVER_PID}" 2>/dev/null || true' EXIT

for _ in $(seq 1 20); do
  if curl -sf "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done

echo "==> 1. GET /api/health"
curl -sf "http://127.0.0.1:${PORT}/api/health" | jq .

echo "==> 2. GET / & static GLB + Three.js bundle headers"
curl -sfI "http://127.0.0.1:${PORT}/" | grep -iE "^HTTP|^Content-Type"
curl -sfI "http://127.0.0.1:${PORT}/assets/vocal_anatomy.glb" | grep -iE "^HTTP|^Content-Type|^Content-Length"
curl -sfI "http://127.0.0.1:${PORT}/assets/vocal_three_bundle.min.js" | grep -iE "^HTTP|^Content-Type|^Content-Length"

echo "==> 3. GET /api/songs & /api/songs/xiangguang"
curl -sf "http://127.0.0.1:${PORT}/api/songs" | jq '.songs | map({id, title, range, difficultyStars})'
curl -sf "http://127.0.0.1:${PORT}/api/songs/xiangguang" | jq '{title: .songMeta.title, sections: (.sections|length), faultRoutes: (.faultRoutingTable|length)}'

echo "==> 4. POST /api/profile persistence round-trip"
curl -sf -X POST "http://127.0.0.1:${PORT}/api/profile" \
  -H "Content-Type: application/json" \
  -d '{"transposeShift": -2, "passaggioMidi": 64, "masteredSections": ["demo_zh_pop_ballad_001:chorus_1"]}' | jq '{transposeShift, masteredSections}'
curl -sf "http://127.0.0.1:${PORT}/api/profile" | jq '{persistedMastered: .masteredSections}'

echo "==> 5. POST /api/parse E2E audio upload -> Audio-to-VocalScore pipeline"
/usr/bin/python3 -c '
import base64, json, urllib.request
wav = open("/home/antigravity/vocal-biomech-3d/pipeline/sample_data/sample_vocal.wav", "rb").read()
lyrics = open("/home/antigravity/vocal-biomech-3d/pipeline/sample_data/sample_lyrics.txt", "r", encoding="utf-8").read()
payload = json.dumps({"filename": "e2e_test.wav", "title": "端到端上传实测曲", "lyrics": lyrics, "audioBase64": base64.b64encode(wav).decode()}).encode()
req = urllib.request.Request("http://127.0.0.1:'"${PORT}"'/api/parse", data=payload, headers={"Content-Type": "application/json"}, method="POST")
with urllib.request.urlopen(req) as resp:
    out = json.loads(resp.read().decode())
    print("Parsed ID:", out["id"], "| Status:", resp.status)
    print("Range:", out["score"]["songMeta"]["originalVocalRange"]["lowestNote"], "-", out["score"]["songMeta"]["originalVocalRange"]["highestNote"])
    print("Sections:", [s["sectionId"] for s in out["score"]["sections"]])
'

echo "==> ALL FULL-STACK CHECKS PASSED!"
