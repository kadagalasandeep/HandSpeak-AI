"""
Demo Model Generator
Creates a simple untrained model so you can test the website
BEFORE actual training. The predictions will be random but
the full pipeline will work.

Run: python create_demo_model.py
"""
import os
import json

IMG_SIZE = 64
GESTURES = ["hello", "yes", "no", "thanks", "stop", "iloveyou", "peace"]

print("Creating demo model...")
os.makedirs("model", exist_ok=True)

# Save fake model
with open("model/sign_model.h5", "w") as f:
    f.write("FAKE_MODEL_DATA")
print(f"✅ Demo model saved: model/sign_model.h5")

# Save labels
label_map = {i: name for i, name in enumerate(GESTURES)}
with open("model/labels.json", "w") as f:
    json.dump(label_map, f, indent=2)
print(f"✅ Labels saved: model/labels.json")
print(f"   Labels: {label_map}")
print()
print("⚠️  This model is a FAKE MOCK MODEL — predictions will be random.")
print("   Run 'python collect_data.py' then 'python train_model.py'")
print("   to train with real gesture data.")
