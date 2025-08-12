import os
import cv2
import pickle
import face_recognition

# Define folder containing images
folderpath = "Patients"  # Update this to your actual folder path

# Allowed image extensions
valid_image_extensions = {".jpg", ".jpeg", ".png"}

# Lists to store image encodings and patient names
imagelist = []
studentslist = []

# Read images from the parent folder (not subfolders)
for file_name in os.listdir(folderpath):
    img_path = os.path.join(folderpath, file_name)

    # Process only image files
    if os.path.isfile(img_path) and any(file_name.lower().endswith(ext) for ext in valid_image_extensions):
        img = cv2.imread(img_path)
        if img is not None:
            imagelist.append(img)
            student_name = os.path.splitext(file_name)[0]  # Remove extension for patient ID
            studentslist.append(student_name)
        else:
            print(f"Warning: Could not read image '{img_path}'.")
    else:
        print(f"Skipping non-image file: '{img_path}'")
        
print(studentslist)

# Ensure valid images exist
if not imagelist:
    raise Exception("No valid images found. Ensure the 'Patients' folder contains image files.")

# Encode all images
def find_encodings(images):
    encodelist = []
    for img in images:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        encode = face_recognition.face_encodings(img)
        if encode:
            encodelist.append(encode[0])
        else:
            print("Warning: No face found in an image, skipping.")
    return encodelist

# Generate encodings
print("Encoding faces...")
encodeListKnown = find_encodings(imagelist)
print("Encoding Complete!")

# Save encodings
with open("EncodeFile.p", "wb") as file:
    pickle.dump((encodeListKnown, studentslist), file)

print("Encodings saved successfully.")
