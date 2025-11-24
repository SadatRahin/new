// Configuration: model folder (relative to public/)
const MODEL_URL = 'model/model.json';      // ensure your model file is named model.json
const METADATA_URL = 'model/metadata.json';

let model, webcam, maxPredictions;
let running = false;
const video = document.getElementById('webcam');
const overlay = document.getElementById('overlay');
const ctx = overlay.getContext('2d');

const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const predictionDiv = document.getElementById('prediction');
const confidenceDiv = document.getElementById('confidence');
const historyDiv = document.getElementById('history');
const probSlider = document.getElementById('probThreshold');
const thVal = document.getElementById('thVal');

thVal.textContent = probSlider.value;

probSlider.addEventListener('input', () => {
  thVal.textContent = probSlider.value;
});

async function init() {
  // load Teachable Machine model
  try {
    model = await tmImage.load(MODEL_URL, METADATA_URL);
    maxPredictions = model.getTotalClasses();
    console.log('Model loaded with', maxPredictions, 'classes');
  } catch (err) {
    console.error('Failed to load model. Check model files and paths.', err);
    alert('Failed to load model. Make sure model.json, metadata.json, and weights.bin are in /public/model/');
  }
}

async function startCamera() {
  if (!model) {
    await init();
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    video.srcObject = stream;

    // Wait for video to be ready
    await new Promise((resolve) => video.onloadedmetadata = resolve);

    // match canvas size to video
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;

    running = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;

    runPredictionLoop();
  } catch (err) {
    console.error('Error starting camera:', err);
    alert('Unable to access camera. Allow camera permissions and try again.');
  }
}

function stopCamera() {
  running = false;
  startBtn.disabled = false;
  stopBtn.disabled = true;

  // stop tracks
  const stream = video.srcObject;
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    video.srcObject = null;
  }

  // clear canvas
  ctx.clearRect(0, 0, overlay.width, overlay.height);
}

async function runPredictionLoop() {
  if (!running) return;

  // Use Teachable Machine predict on the video element
  const predictions = await model.predict(video);

  // sort predictions by probability
  predictions.sort((a, b) => b.probability - a.probability);
  const top = predictions[0];
  const threshold = parseFloat(probSlider.value);

  // display prediction
  if (top && top.probability >= threshold) {
    predictionDiv.textContent = top.className;
    confidenceDiv.textContent = 'Confidence: ' + (top.probability * 100).toFixed(1) + '%';
    addToHistory(top.className, top.probability);
  } else {
    predictionDiv.textContent = '—';
    confidenceDiv.textContent = 'Confidence: —';
  }

  // draw simple overlay text and bar
  drawOverlay(predictions);

  // a small delay to avoid excessive CPU use
  await new Promise(r => setTimeout(r, 150));
  if (running) requestAnimationFrame(runPredictionLoop);
}

function drawOverlay(predictions) {
  ctx.clearRect(0, 0, overlay.width, overlay.height);

  // draw a faint rectangle at bottom for text
  const pad = 8;
  const boxHeight = 24 + predictions.length * 18;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, overlay.height - boxHeight - pad, overlay.width, boxHeight + pad);

  // show top 3 classes
  ctx.font = '16px Arial';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'white';
  const show = predictions.slice(0, 3);
  show.forEach((p, i) => {
    const txt = `${p.className} — ${(p.probability * 100).toFixed(1)}%`;
    ctx.fillText(txt, 12, overlay.height - boxHeight - pad + 8 + i * 18);
  });
}

function addToHistory(name, prob) {
  const time = new Date().toLocaleTimeString();
  const item = document.createElement('div');
  item.textContent = `${time} — ${name} (${(prob*100).toFixed(1)}%)`;
  historyDiv.prepend(item);

  // keep only last 40 entries
  while (historyDiv.children.length > 40) historyDiv.removeChild(historyDiv.lastChild);
}

// hook buttons
startBtn.addEventListener('click', startCamera);
stopBtn.addEventListener('click', stopCamera);

// initialize model on load (optional)
window.addEventListener('load', init);
