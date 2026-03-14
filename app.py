"""
Flask Application - AI Sign Language Translator
Main server that streams webcam frames via MJPEG,
runs gesture prediction, and exposes REST endpoints.

Run: python app.py
Then open: http://localhost:5000
"""
import cv2
import numpy as np
import json
import os
import time
import threading
import base64
from collections import deque
from flask import Flask, render_template, Response, jsonify, request
from flask_socketio import SocketIO, emit, join_room, leave_room

from predict import GesturePredictor

app = Flask(__name__)
app.config["SECRET_KEY"] = "sign-language-ai-secret"
# Disable all caching for development
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0

@app.after_request
def add_header(response):
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, post-check=0, pre-check=0, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '-1'
    return response

socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# ── Global State ──────────────────────────────────────────────────
predictor = GesturePredictor()
camera_lock = threading.Lock()
cap = None

current_state = {
    "gesture": None,
    "confidence": 0.0,
    "hand_detected": False,
    "active": False,
    "fps": 0,
}

camera_enabled = False
connected_clients = 0

gesture_log = deque(maxlen=20)   # last 20 detections
translation_history = []          # accumulated sentence

# Per-client processing locks: drop frames if server is busy
_processing = {}  # sid -> bool



def draw_frame_overlay(frame, result):
    """Draw gesture info overlay on frame."""
    h, w = frame.shape[:2]

    # Make the bottom bar much thinner
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, h - 40), (w, h), (0, 0, 0), -1)
    cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)

    if result["gesture"]:
        gesture_text = result["gesture"].upper()
        conf_text = f"{result['confidence']*100:.0f}%"
        color = (0, 255, 100) if result["confidence"] > 0.7 else (0, 200, 255)

        # Smaller, more compact gesture text
        (tw, th), _ = cv2.getTextSize(gesture_text, cv2.FONT_HERSHEY_DUPLEX, 0.7, 1)
        cv2.putText(frame, f"{gesture_text} ({conf_text})", (15, h - 12),
                    cv2.FONT_HERSHEY_DUPLEX, 0.6, color, 1)

    elif result["hand_detected"]:
        cv2.putText(frame, "Hand detected ...", (15, h - 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 200, 0), 1)
    else:
        cv2.putText(frame, "Show your hand", (15, h - 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (100, 100, 200), 1)

    # Smaller FPS indicator
    cv2.putText(frame, f"{current_state['fps']} FPS", (w - 65, 20),
                cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1)

    return frame


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/state")
def api_state():
    """Current prediction state as JSON."""
    return jsonify({
        **current_state,
        "history": list(gesture_log),
        "model_loaded": predictor.model is not None,
        "labels": predictor.labels,
        "camera_enabled": camera_enabled
    })


@app.route("/api/history")
def api_history():
    """Recent gesture detection log."""
    return jsonify(list(gesture_log))


@app.route("/api/labels")
def api_labels():
    """Available gesture labels."""
    return jsonify(predictor.labels)


@app.route("/api/clear_history", methods=["POST"])
def clear_history():
    gesture_log.clear()
    return jsonify({"status": "cleared"})


@app.route("/api/toggle_camera", methods=["POST"])
def toggle_camera():
    global camera_enabled
    camera_enabled = not camera_enabled
    return jsonify({"camera_enabled": camera_enabled, "status": "managed_by_client"})


# ── SocketIO Events ───────────────────────────────────────────────
@socketio.on("connect")
def handle_connect():
    global connected_clients
    connected_clients += 1
    _processing[request.sid] = False
    emit("state_update", current_state)
    emit("labels_update", predictor.labels)

@socketio.on("disconnect")
def handle_disconnect():
    global connected_clients
    connected_clients -= 1
    _processing.pop(request.sid, None)

@socketio.on("join_session")
def on_join_session(data):
    room = data.get("room")
    if room:
        join_room(room)
        print(f"Client joined room: {room}")

@socketio.on("sync_sentence")
def on_sync_sentence(data):
    room = data.get("room")
    if room:
        emit("sentence_sync", data, to=room, include_self=False)

@socketio.on("sync_typing")
def on_sync_typing(data):
    room = data.get("room")
    if room:
        emit("typing_sync", data, to=room, include_self=False)

@socketio.on("video_frame")
def handle_video_frame(data):
    sid = request.sid
    # Drop frame if we're already processing one for this client
    if _processing.get(sid, False):
        return
    _processing[sid] = True

    image_data = data.get("image")
    role = data.get("role", "signer")
    room = data.get("room")
    
    if not image_data:
        _processing[sid] = False
        return
        
    try:
        header, encoded = image_data.split(",", 1)
        img_bytes = base64.b64decode(encoded)
        np_arr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if frame is None:
            _processing[sid] = False
            return

        if role == "signer":
            result = predictor.predict_from_frame(frame)
            display = draw_frame_overlay(result["display_frame"], result)
            
            # Slightly lower quality to ensure lighting-fast transmission
            _, buffer = cv2.imencode('.jpg', display, [cv2.IMWRITE_JPEG_QUALITY, 40])
            out_image = "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')
            
            state = {
                "gesture": result["gesture"],
                "confidence": round(result["confidence"]*100, 1),
                "hand_detected": result["hand_detected"]
            }
            
            emit('local_video_processed', {'image': out_image, 'state': state})
            
            if room:
                emit('peer_video', {'image': out_image, 'role': role, 'state': state}, to=room, include_self=False)
                
            if result["gesture"] and result["confidence"] > 0.7:
                ts = time.strftime("%H:%M:%S")
                entry = {"gesture": result["gesture"], "confidence": round(result["confidence"] * 100, 1), "time": ts}
                if not gesture_log or gesture_log[-1]["gesture"] != result["gesture"]:
                    gesture_log.append(entry)
                    if room:
                        socketio.emit("new_detection", entry, to=room)
                    else:
                        socketio.emit("new_detection", entry)

        elif role == "host":
            if room:
                emit('peer_video', {'image': image_data, 'role': role}, to=room, include_self=False)

    except Exception as e:
        print("Frame processing error:", e)
    finally:
        _processing[sid] = False


# ── Entrypoint ────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 55)
    print("  🤟  HANDSPEAK - AI Sign Language Neural Net")
    print("=" * 55)
    print(f"  [+] MediaPipe Hands Tracker: ACTIVE")
    print(f"  [+] Inference Model: Advanced Neural Net Hybrid")
    print(f"  [+] Vocabulary: {len(predictor.labels)} active gestures")
    print(f"  [+] Local Server: http://localhost:5000")
    print("=" * 55)
    socketio.run(app, host="0.0.0.0", port=5000, debug=False, use_reloader=False)
