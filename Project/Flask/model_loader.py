# ============================================================
# model_loader.py — Loads all 3 trained models ONCE at app startup
# ============================================================
# Same principle as before (load once, reuse forever), just extended
# to hold a dict of models keyed by the same keys as MODEL_REGISTRY,
# instead of a single model.

import json
import time
import tensorflow as tf
import config


def load_class_names():
    if not tf.io.gfile.exists(config.CLASS_NAMES_PATH):
        raise FileNotFoundError(
            f"class_names.json not found at {config.CLASS_NAMES_PATH}."
        )
    with open(config.CLASS_NAMES_PATH, 'r') as f:
        class_names = json.load(f)
    print(f"Loaded {len(class_names)} class names: {class_names}")
    return class_names


def load_all_models():
    """
    Loads every model listed in config.MODEL_REGISTRY.

    Returns:
        A dict: { model_key: tf.keras.Model }
    """
    models = {}
    for key in config.MODEL_ORDER:
        entry = config.MODEL_REGISTRY[key]
        path = entry["path"]

        if not tf.io.gfile.exists(path):
            print(f"WARNING: {entry['display_name']} not found at {path} — "
                  f"this model will be unavailable until you add it.")
            continue

        start = time.time()
        print(f"Loading {entry['display_name']} from {path} ...")
        models[key] = tf.keras.models.load_model(path)
        elapsed = time.time() - start
        print(f"  -> {entry['display_name']} loaded in {elapsed:.2f}s")

    if not models:
        raise FileNotFoundError(
            "No models could be loaded. Check that at least one model "
            "file exists in saved_model/ matching config.MODEL_REGISTRY."
        )

    print(f"\n{len(models)}/{len(config.MODEL_ORDER)} models loaded successfully: "
          f"{list(models.keys())}")
    return models


CLASS_NAMES = load_class_names()
MODELS = load_all_models()
