"""
Dataset Collection Script
Use this to collect gesture images from your webcam.
Saves 500 images per gesture into the dataset folder.

Usage:
    python collect_data.py --gesture hello --count 500
"""
import cv2
import mediapipe as mp
import numpy as np
import os
import argparse
import time

# robust mediapipe imports
import mediapipe.python.solutions.hands as mp_hands
import mediapipe.python.solutions.drawing_utils as mp_draw
import mediapipe.python.solutions.drawing_styles as mp_drawing_styles

hands = mp_hands.Hands(
    static_image_mode=False,
    max_num_hands=1,
    min_detection_confidence=0.7,
    min_tracking_confidence=0.5
)

DATASET_PATH = "dataset"
IMG_SIZE = 64

GESTURES = ["hello", "yes", "no", "thanks", "stop", "iloveyou", "peace"]


def extract_hand_roi(img, hand_landmarks, padding=30):
    """Extract the hand region of interest from the image."""
    h, w, _ = img.shape
    x_coords = [int(lm.x * w) for lm in hand_landmarks.landmark]
    y_coords = [int(lm.y * h) for lm in hand_landmarks.landmark]

    x_min = max(0, min(x_coords) - padding)
    x_max = min(w, max(x_coords) + padding)
    y_min = max(0, min(y_coords) - padding)
    y_max = min(h, max(y_coords) + padding)

    roi = img[y_min:y_max, x_min:x_max]
    return roi, (x_min, y_min, x_max, y_max)


def collect_gesture(gesture_name, count=500):
    """Collect images for a specific gesture."""
    save_path = os.path.join(DATASET_PATH, gesture_name)
    os.makedirs(save_path, exist_ok=True)

    existing = len(os.listdir(save_path))
    print(f"Collecting {count} images for gesture: '{gesture_name.upper()}'")
    print(f"Already collected: {existing} images")
    print("Press SPACE to start collecting. Press ESC to stop early.")

    cap = cv2.VideoCapture(0)
    img_count = existing
    collecting = False
    countdown = 0

    while True:
        success, frame = cap.read()
        if not success:
            break

        frame = cv2.flip(frame, 1)
        display = frame.copy()
        imgRGB = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = hands.process(imgRGB)

        h, w = frame.shape[:2]

        # Draw hand landmarks
        if results.multi_hand_landmarks:
            for handLms in results.multi_hand_landmarks:
                mp_draw.draw_landmarks(display, handLms, mp_hands.HAND_CONNECTIONS)
                roi, (x1, y1, x2, y2) = extract_hand_roi(frame, handLms)
                cv2.rectangle(display, (x1, y1), (x2, y2), (0, 255, 0), 2)

                # Auto-collect when collecting mode is on
                if collecting and results.multi_hand_landmarks:
                    roi_resized = cv2.resize(roi, (IMG_SIZE, IMG_SIZE))
                    filename = os.path.join(save_path, f"{gesture_name}_{img_count:04d}.jpg")
                    cv2.imwrite(filename, roi_resized)
                    img_count += 1

        # UI Overlay
        overlay = display.copy()
        cv2.rectangle(overlay, (0, 0), (w, 90), (0, 0, 0), -1)
        cv2.addWeighted(overlay, 0.6, display, 0.4, 0, display)

        status = "COLLECTING..." if collecting else "Ready - Press SPACE to start"
        color = (0, 255, 100) if collecting else (255, 200, 0)

        cv2.putText(display, f"Gesture: {gesture_name.upper()}", (10, 25),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.putText(display, f"Images: {img_count}/{count + existing}", (10, 50),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
        cv2.putText(display, status, (10, 75),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

        # Progress bar
        progress = min(1.0, (img_count - existing) / count)
        bar_w = int(w * progress)
        cv2.rectangle(display, (0, h - 10), (bar_w, h), (0, 255, 100), -1)

        cv2.imshow(f"Collecting: {gesture_name.upper()}", display)

        key = cv2.waitKey(1)
        if key == 27:  # ESC
            break
        elif key == 32:  # SPACE
            collecting = not collecting
            if collecting:
                print("Collection started!")
            else:
                print("Collection paused.")

        if img_count >= count + existing:
            print(f"✅ Done! Collected {count} images for '{gesture_name}'")
            time.sleep(2)
            break

    cap.release()
    cv2.destroyAllWindows()
    print(f"Total images for '{gesture_name}': {len(os.listdir(save_path))}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Collect gesture dataset")
    parser.add_argument("--gesture", type=str, help="Gesture name to collect",
                        choices=GESTURES)
    parser.add_argument("--count", type=int, default=500, help="Number of images to collect")
    parser.add_argument("--all", action="store_true", help="Collect all gestures")
    args = parser.parse_args()

    if args.all:
        for g in GESTURES:
            collect_gesture(g, args.count)
    elif args.gesture:
        collect_gesture(args.gesture, args.count)
    else:
        print("Available gestures:", GESTURES)
        print("\nExamples:")
        print("  python collect_data.py --gesture hello --count 500")
        print("  python collect_data.py --all --count 200")
        print("\nCollect one gesture at a time. Show your hand clearly.")
