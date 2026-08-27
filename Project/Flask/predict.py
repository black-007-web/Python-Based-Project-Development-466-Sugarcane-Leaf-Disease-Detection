# ============================================================
# predict.py — Runs inference for one model or all models at once
# ============================================================
import time
import numpy as np

import config
from preprocess import load_and_resize_image, preprocess_for_model


def _certainty(confidence):
    return "high" if confidence >= 0.75 else "medium" if confidence >= 0.45 else "low"


def _format_prediction(predictions, class_names, elapsed_ms):
    """
    Shared formatting logic for a single model's raw prediction array
    (whatever model produced it), so /predict-all and
    /predict-individual return identically-shaped JSON.
    """
    predicted_index = int(np.argmax(predictions))
    predicted_class = class_names[predicted_index]
    confidence = float(predictions[predicted_index])

    all_probabilities = [
        {"class": class_names[i], "confidence": float(predictions[i])}
        for i in range(len(class_names))
    ]
    all_probabilities.sort(key=lambda x: x["confidence"], reverse=True)

    return {
        "predicted_class": predicted_class,
        "confidence": confidence,
        "confidence_percent": f"{confidence * 100:.2f}%",
        "certainty": _certainty(confidence),
        "inference_ms": round(elapsed_ms, 2),
        "all_probabilities": all_probabilities,
    }


def predict_single(image_path, model_key, models, class_names):
    """
    Runs inference with ONE specific model (Door 2 — individual prediction).
    """
    if model_key not in models:
        raise ValueError(f"Model '{model_key}' is not loaded.")

    raw_batch = load_and_resize_image(image_path)
    preprocessed = preprocess_for_model(raw_batch, model_key)

    start = time.perf_counter()
    predictions = models[model_key].predict(preprocessed, verbose=0)[0]
    elapsed_ms = (time.perf_counter() - start) * 1000

    result = _format_prediction(predictions, class_names, elapsed_ms)
    result["model_key"] = model_key
    result["model_display_name"] = config.MODEL_REGISTRY[model_key]["display_name"]
    return result


def predict_all(image_path, models, class_names):
    """
    Runs inference with EVERY loaded model on the same image
    (Door 1 — combined prediction), plus a simple "consensus" check:
    do all models agree on the predicted class?
    """
    raw_batch = load_and_resize_image(image_path)

    results = {}
    total_start = time.perf_counter()

    for model_key in config.MODEL_ORDER:
        if model_key not in models:
            continue  # skip any model that failed to load

        preprocessed = preprocess_for_model(raw_batch, model_key)

        start = time.perf_counter()
        predictions = models[model_key].predict(preprocessed, verbose=0)[0]
        elapsed_ms = (time.perf_counter() - start) * 1000

        result = _format_prediction(predictions, class_names, elapsed_ms)
        result["model_key"] = model_key
        result["model_display_name"] = config.MODEL_REGISTRY[model_key]["display_name"]
        result["color"] = config.MODEL_REGISTRY[model_key]["color"]
        results[model_key] = result

    total_elapsed_ms = (time.perf_counter() - total_start) * 1000

    predicted_classes = [r["predicted_class"] for r in results.values()]
    unanimous = len(set(predicted_classes)) == 1 if predicted_classes else False

    # Majority vote (breaks ties by highest average confidence)
    from collections import Counter
    vote_counts = Counter(predicted_classes)
    top_class, top_count = vote_counts.most_common(1)[0] if vote_counts else (None, 0)

    return {
        "results": results,
        "unanimous": unanimous,
        "consensus_class": top_class,
        "consensus_agreement": f"{top_count}/{len(results)}" if results else "0/0",
        "total_inference_ms": round(total_elapsed_ms, 2),
    }
