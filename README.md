# 🤟 HandSpeak — AI Sign Language Translator

A real-time AI-powered sign language translator using MediaPipe + CNN + Flask.

## 🚀 Quick Start

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Test Your Webcam
```bash
python camera_test.py
```

### 3. Test Hand Detection
```bash
python hand_detection.py
```

### 4. Create a Demo Model (for testing the website before training)
```bash
python create_demo_model.py
```

### 5. Launch the Website
```bash
python app.py
```
Then open **http://localhost:5000** in your browser.

---

## 📷 Collect Real Training Data

```bash
# Collect 500 images for each gesture
python collect_data.py --gesture hello --count 500
python collect_data.py --gesture yes --count 500
python collect_data.py --gesture no --count 500
python collect_data.py --gesture thanks --count 500
python collect_data.py --gesture stop --count 500
python collect_data.py --gesture iloveyou --count 500
python collect_data.py --gesture peace --count 500

# Or collect all at once
python collect_data.py --all --count 500
```

**Instructions:**
- Press **SPACE** to start/pause collection
- Press **ESC** to move to next gesture
- Show your hand clearly in the frame
- Vary lighting and hand position

---

## 🧠 Train the Model

```bash
python train_model.py
```

This trains a CNN model and saves it to `model/sign_model.h5`.

---

## 📁 Project Structure

```
sign-language-ai/
│
├── app.py                  ← Flask server (main entry point)
├── predict.py              ← Gesture prediction module
├── train_model.py          ← CNN model training
├── collect_data.py         ← Dataset collection from webcam
├── camera_test.py          ← Webcam test
├── hand_detection.py       ← MediaPipe hand detection test
├── create_demo_model.py    ← Create untrained demo model
├── requirements.txt
│
├── model/
│   ├── sign_model.h5       ← Trained model (after training)
│   └── labels.json         ← Gesture labels
│
├── static/
│   ├── style.css           ← Beautiful dark UI
│   └── script.js           ← Frontend logic
│
├── templates/
│   └── index.html          ← Main web interface
│
└── dataset/
    ├── hello/
    ├── yes/
    ├── no/
    ├── thanks/
    ├── stop/
    ├── iloveyou/
    └── peace/
```

---

## 🌐 Website Features

| Feature | Description |
|---|---|
| 📷 Live Camera | MJPEG streamed webcam with MediaPipe hand overlay |
| 🤖 AI Detection | CNN model predicts gesture in real-time |
| 📊 Confidence Bar | Visual confidence indicator |
| 🔊 Voice Output | Browser Web Speech API speaks detected gesture |
| 📝 Sentence Builder | Chain gestures into a sentence |
| ⚡ Detection Log | History of all detections with timestamps |
| 📖 Gesture Guide | Visual reference of all available gestures |
| 📸 Screenshot | Capture current camera frame |
| 🔄 WebSocket | Real-time state updates via Socket.IO |

---

## 🎯 Supported Gestures (Default)

| Gesture | Sign | Description |
|---|---|---|
| Hello | 👋 | Open hand wave |
| Yes | ✅ | Thumbs up / nodding fist |
| No | ❌ | Waving index finger |
| Thanks | 🙏 | Flat hand from chin forward |
| Stop | ✋ | Open palm facing forward |
| I Love You | 🤟 | Pinky + index + thumb extended |
| Peace | ✌️ | Index + middle fingers V shape |

---

## 💡 Tips for Better Accuracy

1. **Lighting** — Use good, even lighting. Avoid back-lighting.
2. **Background** — Plain, contrasting background works best.
3. **Distance** — Keep hand 30–60 cm from camera.
4. **Collect variety** — Vary angles and lighting during data collection.
5. **More data** — 500–1000 images per gesture yields best accuracy.

---

## 🛠️ Technologies

| Component | Technology |
|---|---|
| Language | Python 3.11+ |
| Hand Detection | MediaPipe |
| AI Model | TensorFlow/Keras CNN |
| Web Server | Flask + Flask-SocketIO |
| Frontend | HTML5, CSS3, Vanilla JS |
| Video Stream | MJPEG over HTTP |
| Voice Output | Web Speech API |
| Communication | WebSocket (Socket.IO) |

---

## 📈 Phase Roadmap

- ✅ Phase 1 – MVP (Camera → AI → Text → Voice)
- 🔲 Phase 2 – ASL Alphabet (A–Z detection)
- 🔲 Phase 3 – Word-level recognition
- 🔲 Phase 4 – Sentence-level ASL translation
