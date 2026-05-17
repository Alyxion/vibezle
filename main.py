"""Vibezle — SPA app shell for the long-agent-wait era."""

from __future__ import annotations

import random
from pathlib import Path

from starlette.responses import FileResponse

from llming_stage import Stage

ROOT = Path(__file__).resolve().parent

stage = Stage(title="Vibezle", root=ROOT)
app = stage.app  # uvicorn reload mode imports `main:app`
sessions = stage.session(app_name="vibezle")
games = sessions.add_router("games")


# Shared 3D scaffolding for game views — see views/three3d.js. Served as
# a real ES module so any view can `await import('/_lib/three3d.js')`
# without going through the SPA router. Registered before `add_view` so
# Stage's catch-all shell handler doesn't shadow it.
@app.get("/_lib/three3d.js")
async def _serve_three3d_lib() -> FileResponse:
    return FileResponse(ROOT / "views" / "three3d.js", media_type="application/javascript")


@games.handler("ping")
async def ping(session) -> dict:
    """Round-trip latency check used by the agent-status footer."""
    return {"ok": True}


@games.handler("agent_event")
async def agent_event(session, kind: str = "info", text: str = "") -> dict:
    """Persist a fake agent event onto the session state for replay."""
    log = session.state.setdefault("agent_events", []) if hasattr(session, "state") else []
    log.append({"kind": kind, "text": text})
    return {"stored": True}


@games.handler("scramble")
async def scramble(session, count: int = 20) -> dict:
    """Generate a random Rubik's cube scramble sequence."""
    faces = ["U", "D", "L", "R", "F", "B"]
    suffixes = ["", "'", "2"]
    moves: list[str] = []
    last_face = ""
    for _ in range(max(1, min(count, 60))):
        face = random.choice([f for f in faces if f != last_face])
        moves.append(face + random.choice(suffixes))
        last_face = face
    await session.call("cubicle.applyScramble", moves)
    return {"moves": moves}


# Wildcard route — every path serves the home shell. The shell reads the URL
# itself to decide which game to mount, so a hard reload at /play/cubicle
# restores the active game.
stage.add_view("/*", "views/home.vue", name="home")


if __name__ == "__main__":
    # 1982 = year Rubik's cube went viral, +8 for "cube". Distinct from
    # llming-stage's default 8765 so samples can run in parallel.
    stage.run(port=19828)
