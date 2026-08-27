// ============================================================
// predict-individual.js — Door 2: pick a model, predict with it
// ============================================================
const modelTabs = document.querySelectorAll('.model-tab');
const selectedModelLabel = document.getElementById('selected-model-label');
const dropZone = document.getElementById('drop-zone');
const dropZoneText = document.getElementById('drop-zone-text');
const fileInput = document.getElementById('file-input');
const previewImage = document.getElementById('preview-image');
const changeImageBtn = document.getElementById('change-image-btn');
const predictBtn = document.getElementById('predict-btn');
const loading = document.getElementById('loading');
const errorBox = document.getElementById('error-box');
const errorText = document.getElementById('error-text');
const resultCard = document.getElementById('result-card');
const resultModelName = document.getElementById('result-model-name');
const resultImage = document.getElementById('result-image');
const predictedClass = document.getElementById('predicted-class');
const confidenceBar = document.getElementById('confidence-bar');
const confidenceText = document.getElementById('confidence-text');
const inferenceTime = document.getElementById('inference-time');
const certaintyPill = document.getElementById('certainty-pill');
const probabilityList = document.getElementById('probability-list');
const resetBtn = document.getElementById('reset-btn');

let selectedFile = null;
let selectedModelKey = modelTabs[0] ? modelTabs[0].dataset.modelKey : null;

// ------------------------------------------------------------
// Model tab switching
// ------------------------------------------------------------
modelTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        modelTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        selectedModelKey = tab.dataset.modelKey;
        const displayName = window.MODEL_REGISTRY[selectedModelKey].display_name;
        selectedModelLabel.textContent = displayName;
        resultCard.classList.add('hidden');
    });
});

// ------------------------------------------------------------
// Upload handling (same pattern as the other doors)
// ------------------------------------------------------------
dropZone.addEventListener('click', (e) => {
    if (e.target.closest('#change-image-btn')) return;
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) handleFileSelection(e.target.files[0]);
});

['dragover', 'dragenter'].forEach(evt => {
    dropZone.addEventListener(evt, (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
});
['dragleave', 'dragend'].forEach(evt => {
    dropZone.addEventListener(evt, () => dropZone.classList.remove('dragover'));
});
dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) handleFileSelection(e.dataTransfer.files[0]);
});

function handleFileSelection(file) {
    hideError();
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) { showError('Please select a JPG or PNG image.'); return; }
    if (file.size > 5 * 1024 * 1024) { showError('File is too large. Maximum size is 5MB.'); return; }

    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewImage.classList.remove('hidden');
        dropZoneText.classList.add('hidden');
        changeImageBtn.classList.remove('hidden');
    };
    reader.readAsDataURL(file);

    predictBtn.disabled = false;
    resultCard.classList.add('hidden');
}

changeImageBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });

// ------------------------------------------------------------
// Predict with the CURRENTLY SELECTED model only
// ------------------------------------------------------------
predictBtn.addEventListener('click', async () => {
    if (!selectedFile || !selectedModelKey) return;

    hideError();
    loading.classList.remove('hidden');
    predictBtn.disabled = true;

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('model_key', selectedModelKey);

    try {
        const response = await fetch('/api/predict-individual', { method: 'POST', body: formData });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Something went wrong.');

        displayResult(data);
    } catch (err) {
        showError(err.message || 'Failed to get a prediction. Please try again.');
    } finally {
        loading.classList.add('hidden');
        predictBtn.disabled = false;
    }
});

function displayResult(data) {
    resultModelName.textContent = `${data.model_display_name} — Diagnosis`;
    resultImage.src = data.image_url;
    predictedClass.textContent = data.predicted_class;

    const confidencePercent = (data.confidence * 100).toFixed(2);
    certaintyPill.textContent = `${data.certainty} confidence`;
    certaintyPill.className = `certainty-pill ${data.certainty}`;

    confidenceBar.style.width = '0%';
    requestAnimationFrame(() => {
        requestAnimationFrame(() => { confidenceBar.style.width = `${confidencePercent}%`; });
    });

    confidenceText.textContent = `${confidencePercent}% confident`;
    inferenceTime.textContent = `Inference time: ${data.inference_ms.toFixed(1)}ms`;

    probabilityList.innerHTML = '';
    data.all_probabilities.forEach((item) => {
        const li = document.createElement('li');
        const pct = (item.confidence * 100).toFixed(2);
        li.innerHTML = `<span>${item.class}</span><span>${pct}%</span>`;
        probabilityList.appendChild(li);
    });

    resultCard.classList.remove('hidden');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

resetBtn.addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    previewImage.src = '';
    previewImage.classList.add('hidden');
    changeImageBtn.classList.add('hidden');
    dropZoneText.classList.remove('hidden');
    predictBtn.disabled = true;
    resultCard.classList.add('hidden');
    hideError();
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

function showError(message) { errorText.textContent = message; errorBox.classList.remove('hidden'); }
function hideError() { errorBox.classList.add('hidden'); errorText.textContent = ''; }
