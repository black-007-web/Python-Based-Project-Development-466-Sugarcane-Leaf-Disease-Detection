# ============================================================
# app.py — Main Flask application: landing page + 3 "doors"
# ============================================================
import os
import time
import json
from flask import Flask, request, jsonify, render_template
from werkzeug.utils import secure_filename

import config
from model_loader import MODELS, CLASS_NAMES
from preprocess import allowed_file
from predict import predict_single, predict_all

app = Flask(
    __name__,
    template_folder=os.path.join(config.BASE_DIR, 'templates'),
    static_folder=os.path.join(config.BASE_DIR, 'static')
)
app.config['MAX_CONTENT_LENGTH'] = config.MAX_CONTENT_LENGTH


def _save_upload(file):
    """Shared upload-validation + save logic used by both predict routes."""
    if 'file' not in request.files:
        return None, ({"error": "No file part in the request."}, 400)

    if file.filename == '':
        return None, ({"error": "No file selected."}, 400)

    if not allowed_file(file.filename):
        return None, ({
            "error": f"Invalid file type. Allowed types: {sorted(config.ALLOWED_EXTENSIONS)}"
        }, 400)

    filename = f"{int(time.time() * 1000)}_{secure_filename(file.filename)}"
    save_path = os.path.join(config.UPLOAD_FOLDER, filename)
    file.save(save_path)
    return (save_path, filename), None


# ------------------------------------------------------------
# LANDING PAGE — the "3 doors"
# ------------------------------------------------------------
@app.route('/')
def index():
    return render_template('index.html', models=config.PUBLIC_MODEL_REGISTRY, model_order=config.MODEL_ORDER)


@app.route('/about')
def about():
    return render_template('about.html')


# ------------------------------------------------------------
# DOOR 1 — Combined prediction (all models, one page)
# ------------------------------------------------------------
@app.route('/predict-all')
def predict_all_page():
    return render_template('predict_all.html', models=config.PUBLIC_MODEL_REGISTRY, model_order=config.MODEL_ORDER)


@app.route('/api/predict-all', methods=['POST'])
def api_predict_all():
    if 'file' not in request.files:
        return jsonify({"error": "No file part in the request."}), 400
    file = request.files['file']

    saved, error = _save_upload(file)
    if error:
        body, status = error
        return jsonify(body), status

    save_path, filename = saved

    try:
        result = predict_all(save_path, MODELS, CLASS_NAMES)
    except Exception as e:
        return jsonify({"error": f"Prediction failed: {str(e)}"}), 500

    result["image_url"] = f"/static/uploads/{filename}"
    return jsonify(result), 200


# ------------------------------------------------------------
# DOOR 2 — Individual prediction (pick one model)
# ------------------------------------------------------------
@app.route('/predict-individual')
def predict_individual_page():
    return render_template('predict_individual.html', models=config.PUBLIC_MODEL_REGISTRY, model_order=config.MODEL_ORDER)


@app.route('/api/predict-individual', methods=['POST'])
def api_predict_individual():
    if 'file' not in request.files:
        return jsonify({"error": "No file part in the request."}), 400
    file = request.files['file']

    model_key = request.form.get('model_key')
    if model_key not in config.MODEL_REGISTRY:
        return jsonify({
            "error": f"Invalid model_key. Must be one of: {list(config.MODEL_REGISTRY.keys())}"
        }), 400
    if model_key not in MODELS:
        return jsonify({"error": f"{config.MODEL_REGISTRY[model_key]['display_name']} is not loaded on the server."}), 503

    saved, error = _save_upload(file)
    if error:
        body, status = error
        return jsonify(body), status

    save_path, filename = saved

    try:
        result = predict_single(save_path, model_key, MODELS, CLASS_NAMES)
    except Exception as e:
        return jsonify({"error": f"Prediction failed: {str(e)}"}), 500

    result["image_url"] = f"/static/uploads/{filename}"
    return jsonify(result), 200


# ------------------------------------------------------------
# DOOR 3 — Comparison + charts
# ------------------------------------------------------------
@app.route('/compare')
def compare_page():
    # Metrics come from your Colab notebook's Milestone 11 comparison
    # cell (accuracy/precision/recall/f1 per model), exported as JSON.
    # If that file doesn't exist yet, the page still renders with a
    # friendly "run the export cell" notice instead of crashing.
    metrics = None
    if os.path.exists(config.COMPARISON_METRICS_PATH):
        with open(config.COMPARISON_METRICS_PATH, 'r') as f:
            metrics = json.load(f)

    return render_template(
        'compare.html',
        models=config.PUBLIC_MODEL_REGISTRY,
        model_order=config.MODEL_ORDER,
        metrics_json=json.dumps(metrics) if metrics else 'null'
    )


@app.route('/api/benchmark', methods=['POST'])
def api_benchmark():
    """
    Live inference-speed benchmark: runs each loaded model N times on
    a throwaway random image and reports average ms/image. This is
    what powers the "Prediction Rate" chart on the Compare page —
    it measures YOUR actual machine's speed, not a claimed number.
    """
    import numpy as np
    from preprocess import preprocess_for_model

    N_RUNS = 5
    dummy_image = np.random.randint(0, 255, (1, 224, 224, 3), dtype=np.uint8).astype('float32')

    benchmark_results = {}
    for model_key in config.MODEL_ORDER:
        if model_key not in MODELS:
            continue
        preprocessed = preprocess_for_model(dummy_image, model_key)

        # One warmup run (first call is always slower — graph building, etc.)
        MODELS[model_key].predict(preprocessed, verbose=0)

        times = []
        for _ in range(N_RUNS):
            start = time.perf_counter()
            MODELS[model_key].predict(preprocessed, verbose=0)
            times.append((time.perf_counter() - start) * 1000)

        benchmark_results[model_key] = {
            "display_name": config.MODEL_REGISTRY[model_key]["display_name"],
            "avg_ms": round(sum(times) / len(times), 2),
            "min_ms": round(min(times), 2),
            "max_ms": round(max(times), 2),
        }

    return jsonify(benchmark_results), 200


@app.errorhandler(413)
def file_too_large(e):
    return jsonify({"error": "File too large. Maximum size is 5MB."}), 413


if __name__ == '__main__':
    print("\nWorking Backend API — 3-model app")
    print(f"  Loaded models: {list(MODELS.keys())}")
    print(f"  Classes: {CLASS_NAMES}")
    print("  Starting Flask server at http://127.0.0.1:5000 ...\n")
    app.run(debug=True, host='0.0.0.0', port=5000)
