"""
Model Training Script
Trains a CNN model on the collected gesture dataset.
Saves the trained model to model/sign_model.h5

Usage:
    python train_model.py
"""
import os
import numpy as np
import cv2
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import json

# Try to import tensorflow
try:
    import tensorflow as tf
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import (Conv2D, MaxPooling2D, Flatten,
                                          Dense, Dropout, BatchNormalization)
    from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau, ModelCheckpoint
    from tensorflow.keras.preprocessing.image import ImageDataGenerator
    from tensorflow.keras.utils import to_categorical
    print(f"TensorFlow version: {tf.__version__}")
except ImportError:
    print("❌ TensorFlow not found. Run: pip install tensorflow")
    exit()

DATASET_PATH = "dataset"
MODEL_PATH = "model/sign_model.h5"
LABELS_PATH = "model/labels.json"
IMG_SIZE = 64
BATCH_SIZE = 32
EPOCHS = 50


def load_dataset():
    """Load images and labels from dataset folder."""
    images = []
    labels = []

    gesture_folders = sorted([
        f for f in os.listdir(DATASET_PATH)
        if os.path.isdir(os.path.join(DATASET_PATH, f))
    ])

    if not gesture_folders:
        print("❌ No gesture folders found in dataset/")
        print("Run: python collect_data.py --gesture hello")
        return None, None, None

    print(f"Found gestures: {gesture_folders}")

    for gesture in gesture_folders:
        gesture_path = os.path.join(DATASET_PATH, gesture)
        files = [f for f in os.listdir(gesture_path)
                 if f.lower().endswith(('.jpg', '.jpeg', '.png'))]

        print(f"  Loading '{gesture}': {len(files)} images")

        for filename in files:
            img_path = os.path.join(gesture_path, filename)
            img = cv2.imread(img_path)
            if img is None:
                continue
            img = cv2.resize(img, (IMG_SIZE, IMG_SIZE))
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            images.append(img)
            labels.append(gesture)

    if not images:
        print("❌ No images found! Collect data first.")
        return None, None, None

    print(f"\nTotal images loaded: {len(images)}")
    return np.array(images), np.array(labels), gesture_folders


def build_model(num_classes):
    """Build a CNN model for gesture classification."""
    model = Sequential([
        # Block 1
        Conv2D(32, (3, 3), activation='relu', padding='same',
               input_shape=(IMG_SIZE, IMG_SIZE, 3)),
        BatchNormalization(),
        Conv2D(32, (3, 3), activation='relu', padding='same'),
        MaxPooling2D(2, 2),
        Dropout(0.25),

        # Block 2
        Conv2D(64, (3, 3), activation='relu', padding='same'),
        BatchNormalization(),
        Conv2D(64, (3, 3), activation='relu', padding='same'),
        MaxPooling2D(2, 2),
        Dropout(0.25),

        # Block 3
        Conv2D(128, (3, 3), activation='relu', padding='same'),
        BatchNormalization(),
        MaxPooling2D(2, 2),
        Dropout(0.25),

        # Classifier
        Flatten(),
        Dense(256, activation='relu'),
        BatchNormalization(),
        Dropout(0.5),
        Dense(128, activation='relu'),
        Dropout(0.3),
        Dense(num_classes, activation='softmax')
    ])

    model.compile(
        optimizer='adam',
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    return model


def train():
    """Main training function."""
    print("=" * 50)
    print("  AI Sign Language Model Training")
    print("=" * 50)

    # Load data
    X, y_raw, gesture_labels = load_dataset()
    if X is None:
        return

    # Encode labels
    le = LabelEncoder()
    y_encoded = le.fit_transform(y_raw)
    y_categorical = to_categorical(y_encoded)
    num_classes = len(gesture_labels)

    # Save label mapping
    label_map = {i: label for i, label in enumerate(le.classes_)}
    os.makedirs("model", exist_ok=True)
    with open(LABELS_PATH, "w") as f:
        json.dump(label_map, f, indent=2)
    print(f"\nLabel map saved: {label_map}")

    # Normalize pixel values
    X = X.astype("float32") / 255.0

    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y_categorical, test_size=0.2, random_state=42, stratify=y_encoded
    )
    print(f"\nTraining: {len(X_train)} | Validation: {len(X_test)}")

    # Data augmentation
    datagen = ImageDataGenerator(
        rotation_range=15,
        width_shift_range=0.1,
        height_shift_range=0.1,
        horizontal_flip=True,
        zoom_range=0.1,
        brightness_range=[0.8, 1.2],
        fill_mode='nearest'
    )
    datagen.fit(X_train)

    # Build model
    model = build_model(num_classes)
    model.summary()

    # Callbacks
    callbacks = [
        EarlyStopping(patience=10, restore_best_weights=True, verbose=1),
        ReduceLROnPlateau(factor=0.5, patience=5, min_lr=1e-6, verbose=1),
        ModelCheckpoint(MODEL_PATH, save_best_only=True, verbose=1)
    ]

    print(f"\nStarting training for {EPOCHS} epochs...")
    history = model.fit(
        datagen.flow(X_train, y_train, batch_size=BATCH_SIZE),
        epochs=EPOCHS,
        validation_data=(X_test, y_test),
        callbacks=callbacks,
        verbose=1
    )

    # Evaluate
    loss, acc = model.evaluate(X_test, y_test, verbose=0)
    print(f"\n{'='*50}")
    print(f"✅ Training Complete!")
    print(f"   Test Accuracy: {acc*100:.2f}%")
    print(f"   Test Loss:     {loss:.4f}")
    print(f"   Model saved:   {MODEL_PATH}")
    print(f"{'='*50}")


if __name__ == "__main__":
    train()
