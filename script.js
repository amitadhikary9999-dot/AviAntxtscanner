let cropper;
let finalExtractedText = "";

// Splash Screen Logic (5 Seconds)
setTimeout(() => {
    document.getElementById('splash').classList.add('hidden');
    document.getElementById('app-main').classList.remove('hidden');
}, 5000);

// Input Trigger
function triggerInput(type) {
    document.getElementById(type === 'camera' ? 'cam-input' : 'gal-input').click();
}

// Open Cropper
function openCropper(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = document.getElementById('image-to-crop');
            img.src = e.target.result;
            document.getElementById('crop-modal').classList.remove('hidden');
            document.getElementById('app-main').classList.add('hidden');
            if (cropper) cropper.destroy();
            cropper = new Cropper(img, { viewMode: 1, autoCropArea: 0.9 });
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// Process OCR and Spatial Mapping
async function processOCR() {
    const canvas = cropper.getCroppedCanvas();
    const dataUrl = canvas.toDataURL('image/jpeg');
    document.getElementById('crop-modal').classList.add('hidden');
    document.getElementById('scan-loader').classList.remove('hidden');

    try {
        const worker = await Tesseract.createWorker({
            logger: m => {
                if(m.status === 'recognizing text') {
                    document.getElementById('progress-val').innerText = Math.round(m.progress * 100) + '%';
                }
            }
        });
        await worker.loadLanguage('eng');
        await worker.initialize('eng');
        const { data } = await worker.recognize(canvas);
        
        // Save text for export
        finalExtractedText = data.text;

        const imgDisplay = document.getElementById('output-img');
        imgDisplay.src = dataUrl;
        
        imgDisplay.onload = () => {
            const layer = document.getElementById('overlay-layer');
            layer.innerHTML = '';
            const scaleX = imgDisplay.clientWidth / canvas.width;
            const scaleY = imgDisplay.clientHeight / canvas.height;

            data.words.forEach(word => {
                const span = document.createElement('div');
                span.className = 'ocr-word';
                const w = (word.bbox.x1 - word.bbox.x0) * scaleX;
                const h = (word.bbox.y1 - word.bbox.y0) * scaleY;
                
                span.style.left = (word.bbox.x0 * scaleX) + 'px';
                span.style.top = (word.bbox.y0 * scaleY) + 'px';
                span.style.width = w + 'px';
                span.style.height = h + 'px';
                
                span.style.fontSize = Math.min(h * 0.8, (w / word.text.length) * 1.5) + 'px';
                span.innerText = word.text;
                layer.appendChild(span);
            });
        };

        document.getElementById('scan-loader').classList.add('hidden');
        document.getElementById('app-main').classList.remove('hidden');
        document.getElementById('empty-hint').classList.add('hidden');
        document.getElementById('result-view').classList.remove('hidden');
        document.getElementById('export-bar').classList.remove('hidden');
        document.getElementById('home-actions').classList.add('hidden');
        await worker.terminate();
    } catch (err) {
        alert("Scan failed. Check internet and try again.");
        location.reload();
    }
}

// --- FIXED EXPORT FUNCTIONS ---

function copyAllText() {
    if (!finalExtractedText) return alert("No text to copy!");
    navigator.clipboard.writeText(finalExtractedText).then(() => {
        alert("Copied to clipboard!");
    }).catch(() => {
        const temp = document.createElement("textarea");
        temp.value = finalExtractedText;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
        alert("Text Copied!");
    });
}

function exportToTxt() {
    if (!finalExtractedText) return alert("Nothing to export!");
    const blob = new Blob([finalExtractedText], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "AviAn_Scan_Result.txt";
    link.click();
}

function exportToExcel() {
    if (!finalExtractedText) return alert("Nothing to export!");
    try {
        const rows = finalExtractedText.split('\n').map(r => [r]);
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "AviAnData");
        XLSX.writeFile(wb, "AviAn_Scan_Data.xlsx");
    } catch (e) {
        alert("Excel export error. Make sure you are online to load library.");
    }
}
