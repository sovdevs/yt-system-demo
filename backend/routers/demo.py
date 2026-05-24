from __future__ import annotations
import datetime
import json
import threading
import time
import uuid
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/api/demo")

SCENARIOS_DIR = Path(__file__).parent.parent.parent / "scenarios"

# ── In-memory state ───────────────────────────────────────────────────────────
_jobs: dict[str, dict] = {}
_logs: dict[str, list[dict]] = {}
_pending: dict[str, dict] = {}
_log_seq = 0
_lock = threading.Lock()


# ── Scenario loading ──────────────────────────────────────────────────────────

def _load_all() -> list[dict]:
    out = []
    for f in sorted(SCENARIOS_DIR.glob("*.json")):
        d = json.loads(f.read_text())
        out.append({
            "id": d["scenario_id"],
            "title": d["title"],
            "description": d["description"],
            "step_count": len(d["steps"]),
        })
    return out


def _load(scenario_id: str) -> dict:
    p = SCENARIOS_DIR / f"{scenario_id}.json"
    if not p.exists():
        raise HTTPException(404, f"Scenario not found: {scenario_id}")
    return json.loads(p.read_text())


# ── Fake job replay engine ────────────────────────────────────────────────────

def _replay(job_id: str, log_entries: list[dict], duration_ms: int) -> None:
    global _log_seq
    _jobs[job_id]["status"] = "running"
    t0 = time.time()

    for entry in log_entries:
        target = entry["delay_ms"] / 1000.0
        elapsed = time.time() - t0
        if target > elapsed:
            time.sleep(target - elapsed)
        with _lock:
            _log_seq += 1
            _logs[job_id].append({
                "id": _log_seq,
                "stream": entry["stream"],
                "line": entry["line"],
            })

    remaining = duration_ms / 1000.0 - (time.time() - t0)
    if remaining > 0:
        time.sleep(remaining)

    with _lock:
        plan = _jobs[job_id]["plan"]
        for step in plan:
            step["status"] = "success"
        _jobs[job_id]["status"] = "success"


def _now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/scenarios")
def list_scenarios():
    return _load_all()


class ChatRequest(BaseModel):
    scenario_id: str
    step: int
    message: str = ""


@router.post("/chat")
def demo_chat(req: ChatRequest):
    scenario = _load(req.scenario_id)
    steps = scenario["steps"]

    if req.step >= len(steps):
        return {
            "reply": "You've completed this demo scenario.",
            "pending_confirmation": False,
            "preview": None,
            "confirm_token": None,
            "completed": True,
        }

    step = steps[req.step]
    token = uuid.uuid4().hex[:12]

    _pending[token] = {
        "scenario_id": req.scenario_id,
        "step_index": req.step,
        "scenario": scenario,
    }

    return {
        "reply": step["assistant_summary"],
        "pending_confirmation": True,
        "preview": {
            "plan": step["plan_preview"],
            "step_count": len(step["plan_preview"]),
        },
        "confirm_token": token,
        "completed": False,
    }


class ConfirmRequest(BaseModel):
    confirm_token: str


@router.post("/confirm")
def demo_confirm(req: ConfirmRequest):
    pending = _pending.pop(req.confirm_token, None)
    if pending is None:
        raise HTTPException(404, "Token not found or expired")

    scenario = pending["scenario"]
    step = scenario["steps"][pending["step_index"]]

    job_id = uuid.uuid4().hex[:8]
    plan = [{**s, "status": "queued"} for s in step["plan_preview"]]

    with _lock:
        _jobs[job_id] = {
            "id": job_id,
            "status": "queued",
            "created_at": _now(),
            "updated_at": _now(),
            "requested_by": "demo",
            "original_message": step["suggested_prompt"],
            "plan": plan,
            "current_step": 0,
            "_reply": step["assistant_reply"],
            "_next_step": pending["step_index"] + 1,
            "_scenario_id": pending["scenario_id"],
            "_is_last": pending["step_index"] == len(scenario["steps"]) - 1,
        }
        _logs[job_id] = []

    threading.Thread(
        target=_replay,
        args=(job_id, step["job_logs"], step["job_duration_ms"]),
        daemon=True,
    ).start()

    return {"job_ids": [job_id]}


@router.get("/jobs/{job_id}")
def get_job(job_id: str):
    job = _jobs.get(job_id)
    if job is None:
        raise HTTPException(404, "Job not found")
    return {k: v for k, v in job.items() if not k.startswith("_")}


@router.get("/jobs/{job_id}/logs")
def get_logs(job_id: str, since_id: int = 0):
    logs = _logs.get(job_id)
    if logs is None:
        raise HTTPException(404, "Job not found")
    with _lock:
        return [l for l in logs if l["id"] > since_id]


@router.get("/jobs/{job_id}/result")
def get_result(job_id: str):
    job = _jobs.get(job_id)
    if job is None:
        raise HTTPException(404, "Job not found")
    if job["status"] != "success":
        raise HTTPException(400, "Job not complete yet")
    return {
        "reply": job["_reply"],
        "next_step": job["_next_step"],
        "scenario_id": job["_scenario_id"],
        "is_last": job["_is_last"],
    }
