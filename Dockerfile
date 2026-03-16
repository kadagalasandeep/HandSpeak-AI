FROM python:3.9-slim

# Install system dependencies for OpenCV and MediaPipe
RUN apt-get update && apt-get install -y \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Use 1 worker and eventlet for SocketIO support
CMD ["gunicorn", "--bind", "0.0.0.0:7860", "--worker-class", "eventlet", "-w", "1", "app:app"]
