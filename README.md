---
title: HandSpeak AI
emoji: 🤟
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
---

<div align="center">

# 🤟 HandSpeak AI
### Real-Time Sign Language Translator Powered by AI

[![Live Demo](https://img.shields.io/badge/🤗%20Hugging%20Face-Live%20Demo-blue?style=for-the-badge)](https://huggingface.co/spaces/aasdafgdhtfy6/HandSpeak-Ai)
[![Python](https://img.shields.io/badge/Python-3.10-blue?style=for-the-badge&logo=python)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.0-black?style=for-the-badge&logo=flask)](https://flask.palletsprojects.com)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-0.10-orange?style=for-the-badge)](https://mediapipe.dev)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker)](https://docker.com)

*Breaking the silence through the power of AI.*

</div>

---

## 🌟 What is HandSpeak?

HandSpeak is an advanced AI-powered accessibility platform designed to bridge the communication gap between the **Deaf and Mute community** and the rest of the world. By combining real-time **Neural Hand Tracking** with **Deep Learning gesture classification**, HandSpeak translates sign language into spoken words and text — instantly.

> **Mission:** To empower social inclusion by providing a seamless, real-time communication interface for individuals who use sign language as their primary mode of expression.

---

## 🚀 Live Demo

👉 **Try it now:** [https://huggingface.co/spaces/aasdafgdhtfy6/HandSpeak-Ai](https://huggingface.co/spaces/aasdafgdhtfy6/HandSpeak-Ai)

> Allow camera access when prompted. Show your hand in the frame and see the AI recognize your gestures in real-time!

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 🧠 **Hybrid Neural Mesh** | MediaPipe's high-fidelity hand tracking for sub-millimeter gesture precision |
| 🤝 **Expression Bridge** | Real-time translation from Sign Language ➔ Spoken Audio |
| 📝 **Communication Builder** | Build complex sentences naturally through signing |
| ⌨️ **Silent Bridge** | Type text which is instantly translated into voice |
| 🚪 **Interaction Rooms** | Multi-device rooms for Interview/Signer remote interaction |
| 📊 **Real-Time Analytics** | Live confidence metrics and hand tracking status |

---

## 🛠️ Tech Stack

```
Frontend   →  HTML5 · Vanilla JavaScript · CSS3 (Glassmorphism)
Backend    →  Flask · Flask-SocketIO (WebSocket streaming)
AI Engine  →  MediaPipe (Hand Tracking) · TensorFlow/CNN (Classifier)
Deployment →  Docker · Hugging Face Spaces · Gunicorn
```

---

## 📦 Run Locally

```bash
# 1. Clone the repo
git clone https://github.com/YOUR_USERNAME/HandSpeak-AI.git
cd HandSpeak-AI

# 2. Install dependencies
pip install -r requirements.txt

# 3. Initialize the model
python create_demo_model.py

# 4. Run the app
python app.py
```

Then open: **[http://localhost:5000](http://localhost:5000)**

---

## 🤖 Recognized Gestures

| Gesture | Sign | Gesture | Sign |
|---|---|---|---|
| ✋ Hello | Open palm | 👍 Yes | Thumbs up |
| ✊ A | Fist | ✌️ Peace | V sign |
| 🤙 ILoveYou | Pinky + thumb | 🤏 OK | OK sign |
| 🛑 Stop | Flat hand | 🍽️ Eat | All fingers pinched |

---

## 🗺️ Roadmap

- ✅ **Phase 1** — Real-time gesture recognition + multi-room communication
- 🔜 **Phase 2** — LSTM for continuous sentence translation
- 🔜 **Phase 3** — 100+ gesture vocabulary + multi-hand support

---

## 📷 Train Your Own Model

```bash
# Collect gesture data
python collect_data.py --gesture hello --count 500

# Train the classifier
python train_model.py
```

---

<div align="center">

Made with ❤️ for accessibility and inclusion

</div>
