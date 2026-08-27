# ============================================================
# preprocess.py — Turns an uploaded image file into model input,
# using the CORRECT preprocessing function per architecture.
# ============================================================
import numpy as np
from PIL import Image

from tensorflow.keras.applications.efficientnet import preprocess_input as _preprocess_efficientnet
from tensorflow.keras.applications.densenet import preprocess_input as _preprocess_densenet
from tensorflow.keras.applications.mobilenet_v3 import preprocess_input as _preprocess_mobilenet_v3

import config

# Maps the "preprocess" key in config.MODEL_REGISTRY to the actual
# Keras preprocessing function. This is the ONE place that decides
# which function runs for which model — app.py and predict.py never
# need to know these details.
PREPROCESS_FUNCTIONS = {
    "efficientnet": _preprocess_efficientnet,
    "densenet": _preprocess_densenet,
    "mobilenet_v3": _preprocess_mobilenet_v3,
}


def load_and_resize_image(image_path):
    """
    Loads an image from disk, forces RGB, and resizes to IMG_SIZE.
    Returns a raw (un-preprocessed) NumPy batch of shape (1, H, W, 3),
    since each model needs a DIFFERENT preprocessing applied on top
    of this same resized array.
    """
    img = Image.open(image_path).convert('RGB')
    img = img.resize(config.IMG_SIZE)
    img_array = np.array(img)
    img_batch = np.expand_dims(img_array, axis=0)
    return img_batch


def preprocess_for_model(raw_batch, model_key):
    """
    Applies the correct preprocess_input for the given model key.

    Args:
        raw_batch: NumPy array from load_and_resize_image(), NOT yet preprocessed.
        model_key: one of config.MODEL_REGISTRY's keys (e.g. "densenet201").
    """
    entry = config.MODEL_REGISTRY[model_key]
    preprocess_fn = PREPROCESS_FUNCTIONS[entry["preprocess"]]
    # .copy() so preprocessing one model's copy never mutates the
    # shared raw_batch used by the other two models in the combined view
    return preprocess_fn(raw_batch.copy())


def allowed_file(filename):
    return (
        '.' in filename
        and filename.rsplit('.', 1)[1].lower() in config.ALLOWED_EXTENSIONS
    )
