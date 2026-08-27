// ============================================================
// predict-all.js — Door 1: combined prediction across all models
// ============================================================
const dropZone = document.getElementById('drop-zone');
const dropZoneText = document.getElementById('drop-zone-text');
const fileInput = document.getElementById('file-input');
const previewImage = document.getElementById('preview-image');
const changeImageBtn = document.getElementById('change-image-btn');
const predictBtn = document.getElementById('predict-btn');
const loading = document.getElementById('loading');
const errorBox = document.getElementById('error-box');
const errorText = document.getElementById('error-text');
const resultSection = document.getElementById('result-section');
const consensusBanner = document.getElementById('consensus-banner');
const consensusIcon = document.getElementById('consensus-icon');
const consensusTitle = document.getElementById('consensus-title');
const consensusSub = document.getElementById('consensus-sub');
const consensusTiming = document.getElementById('consensus-timing');
const modelResultsGrid = document.getElementById('model-results-grid');

let selectedFile = null;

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
    resultSection.classList.add('hidden');
}

changeImageBtn.addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });

predictBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    hideError();
    loading.classList.remove('hidden');
    predictBtn.disabled = true;

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
        const response = await fetch('/api/predict-all', { method: 'POST', body: formData });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || 'Something went wrong.');

        displayResults(data);
    } catch (err) {
        showError(err.message || 'Failed to get predictions. Please try again.');
    } finally {
        loading.classList.add('hidden');
        predictBtn.disabled = false;
    }
});

function displayResults(data) {
    // --- Consensus banner ---
    consensusBanner.className = `consensus-banner ${data.unanimous ? 'unanimous' : 'split'}`;
    consensusIcon.innerHTML = data.unanimous
        ? '<svg viewBox="0 0 24 24" fill="none"><path d="M5 13L9 17L19 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none"><path d="M12 9V13M12 16.5V16.51" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/></svg>';

    consensusTitle.textContent = data.unanimous
        ? `All 3 models agree: ${data.consensus_class}`
        : `Models split — majority says ${data.consensus_class}`;
    consensusSub.textContent = `Agreement: ${data.consensus_agreement} models`;
    consensusTiming.textContent = `${data.total_inference_ms.toFixed(0)}ms total`;

    // --- Per-model cards ---
    modelResultsGrid.innerHTML = '';
    Object.values(data.results).forEach((r) => {
        const card = document.createElement('div');
        card.className = 'model-result-card';
        card.style.setProperty('--model-color', r.color);

        const confidencePercent = (r.confidence * 100).toFixed(2);

        card.innerHTML = `
            <div class="model-result-header">
                <span class="model-result-name">${r.model_display_name}</span>
                <span class="certainty-pill ${r.certainty}">${r.certainty}</span>
            </div>
            <img src="${data.image_url}" class="model-result-image" alt="Leaf">
            <p class="result-label">Predicted Class</p>
            <h3 class="predicted-class model-result-class">${r.predicted_class}</h3>
            <div class="confidence-bar-track">
                <div class="confidence-bar-fill model-result-bar" style="width:0%"></div>
            </div>
            <p class="confidence-text">${confidencePercent}% confident · ${r.inference_ms.toFixed(1)}ms</p>
        `;
        modelResultsGrid.appendChild(card);

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                card.querySelector('.model-result-bar').style.width = `${confidencePercent}%`;
            });
        });
    });

    resultSection.classList.remove('hidden');
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showError(message) { errorText.textContent = message; errorBox.classList.remove('hidden'); }
function hideError() { errorBox.classList.add('hidden'); errorText.textContent = ''; }
