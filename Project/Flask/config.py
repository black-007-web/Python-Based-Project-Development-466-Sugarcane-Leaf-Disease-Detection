# ============================================================
# config.py — Central configuration for the Flask app
# ============================================================
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAVED_MODEL_DIR = os.path.join(BASE_DIR, 'saved_model')
CLASS_NAMES_PATH = os.path.join(SAVED_MODEL_DIR, 'class_names.json')
COMPARISON_METRICS_PATH = os.path.join(SAVED_MODEL_DIR, 'comparison_metrics.json')

UPLOAD_FOLDER = os.path.join(BASE_DIR, 'static', 'uploads')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}
MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB max upload size
IMG_SIZE = (224, 224)

os.makedirs(UPLOAD_FOLDER, exist_ok=True)


def _find_model_file(candidates):
    """
    Given a list of possible filenames (in priority order), returns
    the full path of the first one that actually exists in
    saved_model/. This mirrors the auto-detect pattern from before,
    now applied per-architecture since we have 3 separate models.
    """
    for name in candidates:
        path = os.path.join(SAVED_MODEL_DIR, name)
        if os.path.exists(path):
            return path
    # Fall back to the first candidate name even if missing — the
    # loader will raise a clear FileNotFoundError pointing here.
    return os.path.join(SAVED_MODEL_DIR, candidates[0])


# ------------------------------------------------------------
# MODEL REGISTRY — single source of truth for all 3 models.
# Every route, the model loader, and the frontend all read from
# this dict, so adding a 4th model later means editing ONE place.
#
# `preprocess` matches the exact Keras module each architecture
# needs — this MUST match what was used during training in Colab,
# or predictions will be silently wrong.
# ------------------------------------------------------------
MODEL_REGISTRY = {
    "efficientnet": {
        "display_name": "EfficientNetB0",
        "short_name": "EfficientNet",
        "color": "#66bb6a",
        "path": _find_model_file(["model.keras", "best_model.keras"]),
        "preprocess": "efficientnet",
    },
    "densenet201": {
        "display_name": "DenseNet201",
        "short_name": "DenseNet",
        "color": "#42a5f5",
        "path": _find_model_file(["model_densenet201.keras", "best_model_densenet201.keras"]),
        "preprocess": "densenet",
    },
    "mobilenetv3": {
        "display_name": "MobileNetV3Large",
        "short_name": "MobileNet",
        "color": "#ffa726",
        "path": _find_model_file(["model_mobilenetv3.keras", "best_model_mobilenetv3.keras"]),
        "preprocess": "mobilenet_v3",
    },
}

# Order in which models are displayed across the UI (combined view,
# individual door tabs, comparison charts) — keep this consistent
# everywhere so the same model always appears in the same position.
MODEL_ORDER = ["efficientnet", "densenet201", "mobilenetv3"]

# ------------------------------------------------------------
# PUBLIC_MODEL_REGISTRY — safe to send to the browser.
# MODEL_REGISTRY above includes each model's local filesystem `path`,
# which must NEVER reach client-side JS (it leaks server directory
# structure). Templates that do `{{ models | tojson }}` for JS use
# THIS dict instead — everything except `path`.
# ------------------------------------------------------------
PUBLIC_MODEL_REGISTRY = {
    key: {k: v for k, v in entry.items() if k != "path"}
    for key, entry in MODEL_REGISTRY.items()
}
