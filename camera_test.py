"""
Camera Test Script
Run this first to verify your webcam is working.
Press ESC to exit.
"""
import cv2

print("Testing webcam... Press ESC to exit.")
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("❌ ERROR: Cannot open webcam. Check if it's connected properly.")
    exit()

print("✅ Webcam detected successfully!")

while True:
    ret, frame = cap.read()
    if not ret:
        print("❌ Failed to grab frame")
        break

    cv2.putText(frame, "Camera OK - Press ESC to exit", (10, 30),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
    cv2.imshow("Camera Test", frame)

    if cv2.waitKey(1) == 27:  # ESC
        break

cap.release()
cv2.destroyAllWindows()
print("Camera test complete.")
