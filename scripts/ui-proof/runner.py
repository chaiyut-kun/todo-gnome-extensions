#!/usr/bin/env python3
"""
Reusable headless GNOME Shell 50 visual & video proof runner.

Usage:
  python3 scripts/ui-proof/runner.py --scenario 003_status_move [--mode proof|fast] [--out-dir DIR]
  python3 scripts/ui-proof/runner.py --all [--mode proof|fast] [--out-dir DIR]
"""

import argparse
import importlib.util
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
EXT_SRC = REPO_ROOT / "extension"
SCENARIOS_DIR = REPO_ROOT / "tests" / "ui"
DEFAULT_OUT_ROOT = REPO_ROOT / "proof-out"
UUID = "simple-todo@chaiyut-kun"

sys.path.insert(0, str(SCRIPT_DIR))
from driver import DEFAULT_STAGE_H, DEFAULT_STAGE_W, ProofContext  # noqa: E402


def load_scenario_module(scenario_path: Path):
    spec = importlib.util.spec_from_file_location(scenario_path.stem, scenario_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Cannot load scenario module: {scenario_path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not hasattr(mod, "run") or not callable(mod.run):
        raise RuntimeError(f"Scenario {scenario_path} must define a callable run(ctx)")
    return mod


def resolve_scenarios(scenario_arg: str | None, run_all: bool) -> list[Path]:
    if run_all:
        paths = sorted(
            p for p in SCENARIOS_DIR.glob("*.py")
            if not p.name.startswith("_")
        )
        if not paths:
            raise SystemExit(f"No scenario files found in {SCENARIOS_DIR}")
        return paths

    if not scenario_arg:
        raise SystemExit("Specify --scenario <name> or --all")

    candidate = Path(scenario_arg)
    if candidate.is_file():
        return [candidate.resolve()]

    stem = scenario_arg[:-3] if scenario_arg.endswith(".py") else scenario_arg
    by_name = SCENARIOS_DIR / f"{stem}.py"
    if by_name.is_file():
        return [by_name.resolve()]

    available = ", ".join(p.stem for p in sorted(SCENARIOS_DIR.glob("*.py")) if not p.name.startswith("_"))
    raise SystemExit(f"Scenario '{scenario_arg}' not found. Available: {available or '(none)'}")


def wait_for_shell(ctx: ProofContext, timeout: int = 25):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            if ctx.eval_js("1+1") == "2":
                return
        except Exception:
            time.sleep(0.5)
    raise TimeoutError("GNOME Shell did not respond to Eval within timeout")


def ensure_schemas_compiled():
    schemas_dir = EXT_SRC / "schemas"
    if schemas_dir.is_dir() and any(schemas_dir.glob("*.gschema.xml")):
        subprocess.run(["glib-compile-schemas", "--strict", str(schemas_dir)], check=True)


def run_worker(scenario_path: Path, mode: str, out_dir: Path) -> int:
    mod = load_scenario_module(scenario_path)
    seed_store = getattr(mod, "SEED_STORE", None)
    stage_w = int(getattr(mod, "STAGE_W", DEFAULT_STAGE_W))
    stage_h = int(getattr(mod, "STAGE_H", DEFAULT_STAGE_H))

    out_dir.mkdir(parents=True, exist_ok=True)
    frames_dir = out_dir / "_frames"
    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True, exist_ok=True)
    gs_log_path = out_dir / "gnome-shell.log"

    tmp_root = Path(tempfile.mkdtemp(prefix=f"todo-ui-proof-{scenario_path.stem}-"))
    xdg_data = tmp_root / "data"
    xdg_config = tmp_root / "config"
    xdg_runtime = tmp_root / "runtime"
    store_path = xdg_data / "simple-todo" / "todos.json"

    for d in (xdg_data, xdg_config, xdg_runtime):
        d.mkdir(parents=True, exist_ok=True)
    os.chmod(xdg_runtime, 0o700)

    ext_dir = xdg_data / "gnome-shell" / "extensions"
    ext_dir.mkdir(parents=True, exist_ok=True)
    os.symlink(str(EXT_SRC), str(ext_dir / UUID))

    if seed_store is not None:
        store_path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(seed_store, str):
            store_path.write_text(seed_store, encoding="utf-8")
        else:
            store_path.write_text(json.dumps(seed_store, indent=2) + "\n", encoding="utf-8")

    env = os.environ.copy()
    env["XDG_DATA_HOME"] = str(xdg_data)
    env["XDG_CONFIG_HOME"] = str(xdg_config)
    env["XDG_RUNTIME_DIR"] = str(xdg_runtime)

    subprocess.run(
        ["gsettings", "set", "org.gnome.shell", "welcome-dialog-last-shown-version", "99.0"],
        env=env,
        check=False,
    )

    started = time.time()
    report = {
        "scenario": scenario_path.stem,
        "mode": mode,
        "passed": False,
        "duration_s": 0.0,
        "keyframes": [],
        "video": None,
        "assertions": [],
        "error": None,
    }

    gs_log = open(gs_log_path, "w", encoding="utf-8")
    gs_proc = subprocess.Popen(
        [
            "gnome-shell",
            "--wayland",
            "--headless",
            "--no-x11",
            "--virtual-monitor",
            f"{stage_w}x{stage_h}",
            "--unsafe-mode",
        ],
        env=env,
        stdout=gs_log,
        stderr=subprocess.STDOUT,
    )

    ctx = None
    try:
        ctx = ProofContext(
            mode=mode,
            out_dir=out_dir,
            frames_dir=frames_dir,
            store_path=store_path,
        )
        print(f"[{scenario_path.stem}] Waiting for headless GNOME Shell 50 ({mode} mode)...")
        wait_for_shell(ctx, timeout=25)
        ctx.init_helpers()

        for _ in range(15):
            r = subprocess.run(["gnome-extensions", "list"], env=env, capture_output=True, text=True)
            if UUID in r.stdout:
                break
            time.sleep(0.5)
        subprocess.run(["gnome-extensions", "enable", UUID], env=env, check=True)

        ind = None
        for _ in range(20):
            ind = ctx.get_indicator_rect()
            if ind:
                break
            time.sleep(0.3)
        if not ind:
            raise RuntimeError("Panel Indicator 'To-Do' did not appear after enabling extension")
        time.sleep(1.0)

        # Exit Activities Overview so we get a clean desktop + top bar
        ctx.press_escape()
        time.sleep(0.8)

        # Execute scenario
        mod.run(ctx)

        video_path = ctx.encode_video("proof.mp4")
        report["passed"] = True
        report["keyframes"] = ctx.keyframes
        report["video"] = video_path.name if video_path else None
        report["assertions"] = ctx.assertions
        return 0

    except Exception as exc:
        report["error"] = f"{type(exc).__name__}: {exc}"
        traceback.print_exc(file=sys.stdout)
        if ctx is not None:
            fail_png = ctx.capture_failure()
            report["keyframes"] = ctx.keyframes
            report["assertions"] = ctx.assertions
            if fail_png:
                print(f"  [FAIL PNG] Saved failure screenshot: {out_dir / fail_png}")
        return 1

    finally:
        report["duration_s"] = round(time.time() - started, 2)
        (out_dir / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

        gs_proc.send_signal(signal.SIGTERM)
        try:
            gs_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            gs_proc.kill()
        gs_log.close()
        shutil.rmtree(frames_dir, ignore_errors=True)
        shutil.rmtree(tmp_root, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Headless GNOME Shell 50 UI visual/video proof runner")
    parser.add_argument("--scenario", help="Scenario name (e.g. 003_status_move) or path")
    parser.add_argument("--all", action="store_true", help="Run all scenarios in tests/ui/")
    parser.add_argument("--mode", choices=["proof", "fast"], default="proof",
                        help="proof: capture PNG keyframes + MP4; fast: assertions + failure PNG only")
    parser.add_argument("--out-dir", help="Output directory (defaults to proof-out/<scenario>/)")
    parser.add_argument("--_worker", help=argparse.SUPPRESS)
    args = parser.parse_args()

    if args._worker:
        sys.exit(run_worker(Path(args._worker), args.mode, Path(args.out_dir)))

    ensure_schemas_compiled()
    scenarios = resolve_scenarios(args.scenario, args.all)

    results = []
    for scenario_path in scenarios:
        if args.out_dir:
            base = Path(args.out_dir)
            out_dir = base / scenario_path.stem if len(scenarios) > 1 else base
        else:
            out_dir = DEFAULT_OUT_ROOT / scenario_path.stem

        out_dir.mkdir(parents=True, exist_ok=True)
        dbus_log_path = out_dir / "dbus.log"
        print(f"\n=== Running UI scenario: {scenario_path.stem} (mode={args.mode}) ===")
        with dbus_log_path.open("w", encoding="utf-8") as dbus_log:
            proc = subprocess.run(
                [
                    "dbus-run-session",
                    "--",
                    sys.executable,
                    str(Path(__file__).resolve()),
                    "--_worker",
                    str(scenario_path),
                    "--mode",
                    args.mode,
                    "--out-dir",
                    str(out_dir),
                ],
                stderr=dbus_log,
            )
        ok = proc.returncode == 0
        results.append((scenario_path.stem, ok, out_dir))

    print("\n=== UI Proof Summary ===")
    failed = 0
    for name, ok, out_dir in results:
        status = "PASS" if ok else "FAIL"
        print(f"  [{status}] {name} -> {out_dir}")
        if not ok:
            failed += 1

    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
