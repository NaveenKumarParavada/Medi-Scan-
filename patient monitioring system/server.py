import cv2
import pickle
import face_recognition
import numpy as np
import json
from flask import Flask, request, jsonify
from flask_cors import CORS
import base64
import os
import time

app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# Load the encoded faces once when server starts
print("Loading Encode File ... ")
if not os.path.exists('EncodeFile.p'):
    print("Encode file missing! Ensure face encoding file exists.")
    exit()

with open('EncodeFile.p', 'rb') as file:
    encodeListKnownWithIds = pickle.load(file)

encodeListKnown, studentIds = encodeListKnownWithIds
print("Encode File Loaded Successfully")

# JSON file path
JSON_FILE = 'patients.json'

# Load patient details from JSON file
def load_patients():
    if not os.path.exists(JSON_FILE):
        return {}
    with open(JSON_FILE, 'r') as json_file:
        return json.load(json_file)

# Save patient details to JSON file
def save_patients(data):
    with open(JSON_FILE, 'w') as json_file:
        json.dump(data, json_file, indent=4)

# Cache images for performance
image_cache = {}
image_cache_expiry = {}
CACHE_EXPIRY_TIME = 3600  # Cache expiry in seconds (1 hour)

# Get base64 encoded image with caching
def get_base64_image(image_path):
    current_time = time.time()
    
    # Check if image is in cache and not expired
    if image_path in image_cache and current_time < image_cache_expiry.get(image_path, 0):
        return image_cache[image_path]
    
    if os.path.exists(image_path):
        with open(image_path, "rb") as image_file:
            encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
        image_data = f"data:image/jpeg;base64,{encoded_string}"
        
        # Add to cache with expiry time
        image_cache[image_path] = image_data
        image_cache_expiry[image_path] = current_time + CACHE_EXPIRY_TIME
        
        return image_data
    return None

# Find all instances of a patient in the JSON data
def find_all_patient_instances(data, patient_name):
    instances = []
    
    # Check if patient is directly in the main data
    if patient_name.lower() in data:
        instances.append(patient_name.lower())
    
    # Check if patient exists in any doctor's patient list
    for key, value in data.items():
        if isinstance(value, dict) and "patients" in value:
            for patient_id, patient_info in value["patients"].items():
                if isinstance(patient_info, dict) and "name" in patient_info:
                    if patient_info["name"].lower() == patient_name.lower():
                        instances.append((key, patient_id))
    
    return instances

# Load patient data
patients_data = load_patients()


@app.route('/recognize-face', methods=['POST'])
def recognize_face():
    try:
        # Get the image data from the request
        data = request.get_json()
        
        if 'image' not in data:
            return jsonify({'error': 'No image data provided'}), 400
        
        # Decode the base64 image
        image_data = data['image'].split(',')[1] if ',' in data['image'] else data['image']
        img_bytes = base64.b64decode(image_data)
        
        # Convert to numpy array
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if img is None or img.size == 0:
            return jsonify({'error': 'Failed to process image'}), 400
        
        # Process the image for face recognition
        imgS = cv2.resize(img, (0, 0), None, 0.25, 0.25)
        imgS = cv2.cvtColor(imgS, cv2.COLOR_BGR2RGB)
        
        # Find faces in the image
        faceCurFrame = face_recognition.face_locations(imgS)
        encodeCurFrame = face_recognition.face_encodings(imgS, faceCurFrame)
        
        for encodeFace, faceLoc in zip(encodeCurFrame, faceCurFrame):
            matches = face_recognition.compare_faces(encodeListKnown, encodeFace)
            faceDis = face_recognition.face_distance(encodeListKnown, encodeFace)
            
            if len(faceDis) == 0:
                continue  # No valid faces detected
            
            best_match_index = int(np.argmin(faceDis))  # Convert NumPy int to Python int
            min_distance = faceDis[best_match_index]  # Get the minimum face distance

            # Check if the best match is valid and the distance is below the threshold (0.45)
            if matches[best_match_index] and min_distance < 0.45:  
                recognized_name = studentIds[best_match_index]
                print(f"Recognized Patient: {recognized_name}")
                
                # Get patient data
                mydata = patients_data.get(recognized_name.lower(), {})
                
                # Add photo to the data
                image_path = f"Patients/{recognized_name}.jpg"
                mydata['photo'] = get_base64_image(image_path)
                
                return jsonify({'status': 1, 'results': mydata})

        return jsonify({'status': 0, 'message': 'No recognized face found'})
    
    except Exception as e:
        print(f"Error in face recognition: {str(e)}")
        return jsonify({'status': 0, 'error': str(e)}), 500


@app.route("/update-patient", methods=["POST"])
def update_patient():
    """Update patient data (e.g., new prescriptions) at all locations in the JSON file."""
    try:
        # Parse JSON
        data = request.get_json()

        if not data:
            return jsonify({"status": 0, "error": "No data provided"}), 400

        name = data.get("name")
        updated_data = data.get("data")

        if not name or not updated_data:
            return jsonify({"status": 0, "error": "Invalid request - name and data required"}), 400

        # Make a copy of updated_data without the photo for storage
        storage_data = {k: v for k, v in updated_data.items() if k != "photo"}
        
        # Load fresh copy of patients data to ensure we have the latest
        current_data = load_patients()
        
        # Find all instances of this patient in the JSON
        patient_instances = find_all_patient_instances(current_data, name)
        
        if not patient_instances:
            return jsonify({"status": 0, "error": "Patient not found in any records"}), 404
        
        # Update all instances
        updated_count = 0
        for instance in patient_instances:
            if isinstance(instance, str):
                # Direct entry in main data
                current_data[instance] = storage_data
                updated_count += 1
            elif isinstance(instance, tuple) and len(instance) == 2:
                # Entry in a doctor's patient list
                doctor_id, patient_id = instance
                if doctor_id in current_data and "patients" in current_data[doctor_id]:
                    # Update while preserving the patient ID
                    current_data[doctor_id]["patients"][patient_id] = storage_data
                    updated_count += 1
        
        # Save the updated data
        if updated_count > 0:
            save_patients(current_data)
            return jsonify({
                "status": 1, 
                "message": f"Patient data updated successfully in {updated_count} locations"
            })
        else:
            return jsonify({"status": 0, "error": "Failed to update patient data"}), 500
            
    except Exception as e:
        print(f"Error updating patient: {str(e)}")
        return jsonify({"status": 0, "error": str(e)}), 500


@app.route("/get-doctor-data", methods=["GET", "POST"])
def get_doctor_data():
    """Fetch doctor data and their patients from the JSON file."""
    try:
        doctor_name = "naveen"
        
        if request.method == "POST":
            data = request.get_json()
            # Check for both "name" and "doctorId" fields
            doctor_name = data.get("name", data.get("doctorId", "")).lower()
        else:
            # Get doctor name from query parameters
            doctor_name = request.args.get("name", "").lower()
        
        if not doctor_name:
            return jsonify({"status": 0, "error": "Doctor name is required"}), 400
        
        # Load fresh data
        current_data = load_patients()
        
        # Check if doctor exists in the data - try both with and without "Dr." prefix
        original_name = doctor_name
        doctor_name = doctor_name.replace("dr. ", "").strip()
        
        # First check direct match
        if doctor_name in current_data and "patients" in current_data[doctor_name]:
            doctor_data = current_data[doctor_name]
            
            # Add photos to all patients
            if "patients" in doctor_data:
                for patient_id, patient in doctor_data["patients"].items():
                    if "name" in patient:
                        image_path = f"Patients/{patient['name']}.jpg"
                        patient['photo'] = get_base64_image(image_path)
            
            # Add doctor photo if available
            if "Dr. Naveen" in doctor_data:
                doctor_image_path = f"Doctors/{doctor_data['Dr. Naveen']}.jpg"
                doctor_data['photo'] = get_base64_image(doctor_image_path)
                
            return jsonify({"status": 1, "results": doctor_data})
        else:
            # Try alternative versions of the name
            alternative_name = "dr. " + doctor_name if not doctor_name.startswith("dr.") else doctor_name[3:].strip()
            if alternative_name in current_data and "patients" in current_data[alternative_name]:
                doctor_data = current_data[alternative_name]
                
                # Add photos to all patients
                if "patients" in doctor_data:
                    for patient_id, patient in doctor_data["patients"].items():
                        if "name" in patient:
                            image_path = f"Patients/{patient['name']}.jpg"
                            patient['photo'] = get_base64_image(image_path)
                
                # Add doctor photo if available
                if "name" in doctor_data:
                    doctor_image_path = f"Doctors/{doctor_data['name']}.jpg"
                    doctor_data['photo'] = get_base64_image(doctor_image_path)
                    
                return jsonify({"status": 1, "results": doctor_data})
            
            return jsonify({"status": 0, "error": f"Doctor '{original_name}' not found or has no patients"}), 404
            
    except Exception as e:
        print(f"Error getting doctor data: {str(e)}")
        return jsonify({"status": 0, "error": str(e)}), 500


@app.route("/get-patient-data", methods=["POST"])
def get_patient_data():
    """Fetch specific patient data by name."""
    try:
        data = request.get_json()
        patient_name = data.get("name", "").lower()
        
        if not patient_name:
            return jsonify({"status": 0, "error": "Patient name is required"}), 400
        
        # Find patient directly in the main data
        current_data = load_patients()
        if patient_name in current_data:
            patient_data = current_data[patient_name]
            
            # Add photo to the data
            image_path = f"Patients/{patient_name}.jpg"
            patient_data['photo'] = get_base64_image(image_path)
            
            return jsonify({"status": 1, "results": patient_data})
            
        # Search in doctors' patients lists
        for doctor_key, doctor_data in current_data.items():
            if isinstance(doctor_data, dict) and "patients" in doctor_data:
                for patient_id, patient in doctor_data["patients"].items():
                    if isinstance(patient, dict) and "name" in patient and patient["name"].lower() == patient_name:
                        # Add photo to the data
                        image_path = f"Patients/{patient_name}.jpg"
                        patient['photo'] = get_base64_image(image_path)
                        
                        return jsonify({"status": 1, "results": patient})
        
        return jsonify({"status": 0, "error": f"Patient '{patient_name}' not found"}), 404
            
    except Exception as e:
        print(f"Error getting patient data: {str(e)}")
        return jsonify({"status": 0, "error": str(e)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)



# import cv2
# import pickle
# import face_recognition
# import numpy as np
# import json
# from flask import Flask, request, jsonify
# from flask_cors import CORS
# import base64
# import os

# app = Flask(__name__)
# CORS(app)  # Enable CORS for all routes

# # Load the encoded faces once when server starts
# print("Loading Encode File ... ")
# if not os.path.exists('EncodeFile.p'):
#     print("Encode file missing! Ensure face encoding file exists.")
#     exit()

# with open('EncodeFile.p', 'rb') as file:
#     encodeListKnownWithIds = pickle.load(file)

# encodeListKnown, studentIds = encodeListKnownWithIds
# print("Encode File Loaded Successfully")

# # JSON file path
# JSON_FILE = 'patients.json'

# # Load patient details from JSON file
# def load_patients():
#     if not os.path.exists(JSON_FILE):
#         return {}
#     with open(JSON_FILE, 'r') as json_file:
#         return json.load(json_file)

# # Save patient details to JSON file
# def save_patients(data):
#     with open(JSON_FILE, 'w') as json_file:
#         json.dump(data, json_file, indent=4)

# # Load patient data
# patients_data = load_patients()


# @app.route('/recognize-face', methods=['POST'])
# def recognize_face():
#     try:
#         # Get the image data from the request
#         data = request.get_json()
        
#         if 'image' not in data:
#             return jsonify({'error': 'No image data provided'}), 400
        
#         # Decode the base64 image
#         image_data = data['image'].split(',')[1] if ',' in data['image'] else data['image']
#         img_bytes = base64.b64decode(image_data)
        
#         # Convert to numpy array
#         nparr = np.frombuffer(img_bytes, np.uint8)
#         img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
#         if img is None or img.size == 0:
#             return jsonify({'error': 'Failed to process image'}), 400
        
#         # Process the image for face recognition
#         imgS = cv2.resize(img, (0, 0), None, 0.25, 0.25)
#         imgS = cv2.cvtColor(imgS, cv2.COLOR_BGR2RGB)
        
#         # Find faces in the image
#         faceCurFrame = face_recognition.face_locations(imgS)
#         encodeCurFrame = face_recognition.face_encodings(imgS, faceCurFrame)
        
#         for encodeFace, faceLoc in zip(encodeCurFrame, faceCurFrame):
#             matches = face_recognition.compare_faces(encodeListKnown, encodeFace)
#             faceDis = face_recognition.face_distance(encodeListKnown, encodeFace)
            
#             if len(faceDis) == 0:
#                 continue  # No valid faces detected
            
#             best_match_index = int(np.argmin(faceDis))  # Convert NumPy int to Python int
#             min_distance = faceDis[best_match_index]  # Get the minimum face distance

#             # Check if the best match is valid and the distance is below the threshold (0.45)
#             if matches[best_match_index] and min_distance < 0.45:  
#                 recognized_name = studentIds[best_match_index]
#                 print(f"Recognized Patient: {recognized_name}")
                
#                 image_path = f"Patients/{recognized_name}.jpg"
#                 mydata = patients_data.get(recognized_name, {})

#                 if os.path.exists(image_path):
#                     with open(image_path, "rb") as image_file:
#                         encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
#                     mydata['photo'] = f"data:image/jpeg;base64,{encoded_string}"
#                 else:
#                     mydata['photo'] = None  # No photo found

#                 return jsonify({'status': 1, 'results': mydata})

#         return jsonify({'status': 0})
    
#     except Exception as e:
#         return jsonify({'error': str(e)}), 500


# @app.route("/update-patient", methods=["POST"])
# def update_patient():
#     """Update patient data (e.g., new prescriptions)."""

#     # Parse JSON
#     data = request.get_json()

#     name = data.get("name").lower()
#     updated_data = data.get("data")

#     if not name or not updated_data:
#         return jsonify({"status": 0, "error": "Invalid request"}), 400

#     # Remove 'photo' key if it exists
#     updated_data.pop("photo", None)
    

#     # print("Updated Data (without photo):", updated_data)

#     # Update patient data
#     if name in patients_data:
#         patients_data[name] = updated_data
#         save_patients(patients_data)
#         return jsonify({"status": 1, "message": "Patient data updated successfully"})

#     return jsonify({"status": 0, "error": "Patient not found"}), 404


# @app.route("/get-doctor-data", methods=["GET", "POST"])
# def get_doctor_data():
#     """Fetch doctor data and their patients from the JSON file."""
#     try:
#         doctor_name = "naveen"
        
#         if request.method == "POST":
#             data = request.get_json()
#             # Check for both "name" and "doctorId" fields
#             doctor_name = data.get("name", data.get("doctorId", "")).lower()
#         else:
#             # Get doctor name from query parameters
#             doctor_name = request.args.get("name", "").lower()
        
#         if not doctor_name:
#             return jsonify({"status": 0, "error": "Doctor name is required"}), 400
        
#         # Load patients data to get doctor information
#         data = load_patients()
        
#         # Check if doctor exists in the data - try both with and without "Dr." prefix
#         original_name = doctor_name
#         doctor_name = doctor_name.replace("dr. ", "").strip()
        
#         if doctor_name in data and "patients" in data[doctor_name]:
#             doctor_data = data[doctor_name]
#             return jsonify({"status": 1, "results": doctor_data})
#         else:
#             # Try alternative versions of the name
#             alternative_name = "dr. " + doctor_name if not doctor_name.startswith("dr.") else doctor_name[3:].strip()
#             if alternative_name in data and "patients" in data[alternative_name]:
#                 doctor_data = data[alternative_name]
#                 return jsonify({"status": 1, "results": doctor_data})
            
#             return jsonify({"status": 0, "error": f"Doctor '{original_name}' not found or has no patients"}), 404
            
#     except Exception as e:
#         return jsonify({"status": 0, "error": str(e)}), 500


# if __name__ == '__main__':
#     app.run(host='0.0.0.0', port=5000, debug=True)








# import cv2
# import pickle
# import face_recognition
# import numpy as np
# import json
# from flask import Flask, request, jsonify
# from flask_cors import CORS
# import base64
# import os

# app = Flask(__name__)
# CORS(app)  # Enable CORS for all routes

# # Load the encoded faces once when server starts
# print("Loading Encode File ... ")
# if not os.path.exists('EncodeFile.p'):
#     print("Encode file missing! Ensure face encoding file exists.")
#     exit()

# with open('EncodeFile.p', 'rb') as file:
#     encodeListKnownWithIds = pickle.load(file)

# encodeListKnown, studentIds = encodeListKnownWithIds
# print("Encode File Loaded Successfully")

# # JSON file path
# JSON_FILE = 'patients.json'

# # Load patient details from JSON file
# def load_patients():
#     if not os.path.exists(JSON_FILE):
#         return {}
#     with open(JSON_FILE, 'r') as json_file:
#         return json.load(json_file)

# # Save patient details to JSON file
# def save_patients(data):
#     with open(JSON_FILE, 'w') as json_file:
#         json.dump(data, json_file, indent=4)

# # Load patient data
# patients_data = load_patients()



# @app.route('/recognize-face', methods=['POST'])
# def recognize_face():
#     try:
#         # Get the image data from the request
#         data = request.get_json()
        
#         if 'image' not in data:
#             return jsonify({'error': 'No image data provided'}), 400
        
#         # Decode the base64 image
#         image_data = data['image'].split(',')[1] if ',' in data['image'] else data['image']
#         img_bytes = base64.b64decode(image_data)
        
#         # Convert to numpy array
#         nparr = np.frombuffer(img_bytes, np.uint8)
#         img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
#         if img is None or img.size == 0:
#             return jsonify({'error': 'Failed to process image'}), 400
        
#         # Process the image for face recognition
#         imgS = cv2.resize(img, (0, 0), None, 0.25, 0.25)
#         imgS = cv2.cvtColor(imgS, cv2.COLOR_BGR2RGB)
        
#         # Find faces in the image
#         faceCurFrame = face_recognition.face_locations(imgS)
#         encodeCurFrame = face_recognition.face_encodings(imgS, faceCurFrame)
        
#         for encodeFace, faceLoc in zip(encodeCurFrame, faceCurFrame):
#             matches = face_recognition.compare_faces(encodeListKnown, encodeFace)
#             faceDis = face_recognition.face_distance(encodeListKnown, encodeFace)
            
#             if len(faceDis) == 0:
#                 continue  # No valid faces detected
            
#             best_match_index = int(np.argmin(faceDis))  # Convert NumPy int to Python int
#             min_distance = faceDis[best_match_index]  # Get the minimum face distance

#             # Check if the best match is valid and the distance is below the threshold (0.45)
#             if matches[best_match_index] and min_distance < 0.45:  
#                 recognized_name = studentIds[best_match_index]
#                 print(f"Recognized Patient: {recognized_name}")
                
#                 image_path = f"Patients/{recognized_name}.jpg"
#                 mydata = patients_data.get(recognized_name, {})

#                 if os.path.exists(image_path):
#                     with open(image_path, "rb") as image_file:
#                         encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
#                     mydata['photo'] = f"data:image/jpeg;base64,{encoded_string}"
#                 else:
#                     mydata['photo'] = None  # No photo found

#                 return jsonify({'status': 1, 'results': mydata})

#         return jsonify({'status': 0})
    
#     except Exception as e:
#         return jsonify({'error': str(e)}), 500


# @app.route("/update-patient", methods=["POST"])
# def update_patient():
#     """Update patient data (e.g., new prescriptions)."""

#     # Parse JSON
#     data = request.get_json()

#     name = data.get("name").lower()
#     updated_data = data.get("data")

#     if not name or not updated_data:
#         return jsonify({"status": 0, "error": "Invalid request"}), 400

#     # Remove 'photo' key if it exists
#     updated_data.pop("photo", None)
    

#     # print("Updated Data (without photo):", updated_data)

#     # Update patient data
#     if name in patients_data:
#         patients_data[name] = updated_data
#         save_patients(patients_data)
#         return jsonify({"status": 1, "message": "Patient data updated successfully"})

#     return jsonify({"status": 0, "error": "Patient not found"}), 404




# if __name__ == '__main__':
#     app.run(host='0.0.0.0', port=5000, debug=True)
