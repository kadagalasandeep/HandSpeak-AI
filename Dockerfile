FROM python:3.10-slim

# Install system dependencies for OpenCV and MediaPipe
RUN apt-get update && apt-get install -y \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Folder Fail-Safe: Automatically moves files to their sub-folders if they were uploaded to the root
RUN mkdir -p templates static model && \
    mv -f index.html templates/ 2>/dev/null || true && \
    mv -f script.js static/ 2>/dev/null || true && \
    mv -f style.css static/ 2>/dev/null || true && \
    mv -f labels.json model/ 2>/dev/null || true && \
    mv -f sign_model.h5 model/ 2>/dev/null || true

# Use 1 worker and eventlet for SocketIO support
CMD ["gunicorn", "--bind", "0.0.0.0:7860", "--worker-class", "eventlet", "-w", "1", "app:app"]
