
import React, { useState, useRef } from 'react';

interface PatientData {
  name: string;
  age: number;
  medicalHistory: string;
  doctor: string;
  lastVisit: string;
  pastPrescriptions: Record<string, string>;
  caregiverMonitoring: Record<string, string>;
  photo?: string;
}

interface RecognitionResponse {
  status: number;
  results?: PatientData;
  error?: string;
}

const FaceRecognition: React.FC = () => {
  const [results, setResults] = useState<PatientData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [newPrescription, setNewPrescription] = useState<string>('');
  const [newMonitoring, setNewMonitoring] = useState<string>('');
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);

  const startCamera = async (): Promise<void> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch (err) {
      setError(`Error accessing camera: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const stopCamera = (): void => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setCameraActive(false);
    }
  };

  const captureAndSend = async (): Promise<void> => {
    if (!videoRef.current) return;
    
    setLoading(true);
    setError(null);
    setResults(null);
    setConfirmed(false);
    
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const imageData = canvas.toDataURL('image/jpeg');
        
        const response = await fetch('http://localhost:5000/recognize-face', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: imageData })
        });
        
        const data: RecognitionResponse = await response.json();

        console.log(data);
  
        if (data.status === 1 && data.results) {
          // Check if recognized person is Naveen (the doctor)
          if (data.results.name === "Dr. Naveen") {
            console.log("Doctor identified, redirecting to doctor portal");
            // Use React Router navigate if available
            if (window.location.pathname !== "/doctor") {
              window.location.href = "/doctor"; 
            }
            return; // Exit function early after redirect
          }
          
          // For other patients, continue with normal flow
          if (!data.results.caregiverMonitoring) {
            data.results.caregiverMonitoring = {};
          }
          if (!data.results.pastPrescriptions) {
            data.results.pastPrescriptions = {};
          }
          setResults(data.results);
        } else {
          setError("No match found. Try again.");
        }
      }
    } catch (err) {
      setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    setConfirmed(true);
    stopCamera();
  };

  const handleBack = () => {
    setConfirmed(false);
    setResults(null);
    startCamera();
  };

  // Modified function with consistent date format
  const handleAddPrescription = async () => {
    if (results && newPrescription) {
      const updatedPrescriptions = {
        ...results.pastPrescriptions,
        [new Date().toLocaleDateString()]: newPrescription
      };
      const updatedResults = { ...results, pastPrescriptions: updatedPrescriptions };
      setResults(updatedResults);
      setNewPrescription('');

      try {
        const updateData = { name: results.name, data: updatedResults };
        const response = await fetch('http://localhost:5000/update-patient', {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updateData)
        });

        const result = await response.json();
        console.log("Server Response:", result);
      } catch (error) {
        console.error("Error sending data:", error);
      }
    }
  };

  // Modified function with consistent date format
  const handleAddMonitoring = async () => {
    if (results && newMonitoring.trim()) {
      // Use a consistent date format (YYYY-MM-DD)
      const today = new Date().toISOString().split('T')[0];
      
      // Ensure caregiverMonitoring exists
      const currentMonitoring = results.caregiverMonitoring || {};
      
      // Create a copy of the monitoring data with the new entry
      const updatedMonitoring = {
        ...currentMonitoring,
        [today]: newMonitoring
      };
      
      // Create a complete updated patient data object
      const updatedResults = { 
        ...results, 
        caregiverMonitoring: updatedMonitoring 
      };
      
      // Update the state first
      setResults(updatedResults);
      setNewMonitoring('');

      try {
        // Send the complete updated patient data to the server
        const updateData = { 
          name: results.name, 
          data: updatedResults 
        };
        
        const response = await fetch('http://localhost:5000/update-patient', {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updateData)
        });

        const result = await response.json();
        console.log("Monitoring Update Response:", result);
        
        if (result.status === 1) {
          showSuccessMessage("Monitoring note added successfully!");
        } 
      } catch (error) {
        console.error("Error sending monitoring data:", error);
        
      }
    }
  };

  const handleLogout = () => {
    console.log("Logging out...");
    window.location.href = "/login"; // Example redirect
  };

  // Improved date formatting function that handles different date formats
  const formatDate = (dateString: string) => {
    try {
      // Check if the date is already in a readable format (like "3/30/2025")
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
        return dateString;
      }
      
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateString; // Return as is if parsing fails
    }
  };

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-start w-full p-4 pb-16" 
      style={{
        backgroundColor: '#aad8d7', 
        backgroundImage: 'url("/background1.jpeg")', 
        backgroundSize: 'cover', 
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        width: '100vw',
        height: '100vh',
        overflowY: 'auto'
      }}
    >
      <div className="w-full max-w-4xl bg-white bg-opacity-90 rounded-lg shadow-2xl p-6 mb-8">
        {/* App Header */}
        <div className="bg-[#aad8d7] rounded-lg p-4 mb-6 shadow-lg">
          <h1 className="text-4xl font-bold text-center text-gray-800 tracking-wide">
            MediScan
            <span className="block text-3xl mt-1 text-gray-700">
              Patient Details and Monitoring
            </span>
          </h1>
        </div>

        {/* Success Message */}
        {updateSuccess && (
          <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4 rounded flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <p className="font-medium">{updateSuccess}</p>
          </div>
        )}

        {/* Camera and Recognition UI */}
        {!confirmed && (
          <div className="mb-6 flex flex-col items-center">
            <h2 className="text-2xl font-semibold mb-4 text-center text-[#5a8c8b]">
              Identify Patient with Facial Recognition
            </h2>
            <div className="flex flex-col items-center mb-4 w-full">
              {!cameraActive ? (
                <button 
                  onClick={startCamera} 
                  className="px-6 py-3 bg-[#aad8d7] text-gray-800 rounded-full hover:bg-[#8dc6c5] shadow-lg transition duration-300 flex items-center"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                  </svg>
                  Start Camera
                </button>
              ) : (
                <div className="flex gap-3 mb-4">
                  <button 
                    onClick={stopCamera} 
                    className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition duration-300 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1zm4 0a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Stop
                  </button>
                  <button 
                    onClick={captureAndSend} 
                    className="px-4 py-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition duration-300 flex items-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                    </svg>
                    Capture & Recognize
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <video 
                ref={videoRef} 
                autoPlay 
                className={`border-2 border-[#aad8d7] rounded-lg shadow-md ${cameraActive ? 'block' : 'hidden'}`} 
                width={460} 
                height={345} 
              />
              {cameraActive && (
                <div className="absolute top-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                  Live Camera
                </div>
              )}
            </div>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#aad8d7] mb-2"></div>
            <p className="text-gray-600 font-medium">Processing image...</p>
          </div>
        )}
        
        {/* Error Display */}
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="font-medium">{error}</p>
          </div>
        )}

        {/* Patient Confirmation */}
        {results && !confirmed && (
          <div className="border p-6 rounded-lg bg-[#eef7f7] shadow-md mx-auto max-w-md">
            <h2 className="text-xl font-semibold mb-4 text-[#5a8c8b] border-b pb-2">Patient Identification</h2>
            <div className="flex items-center space-x-4 mb-4">
              {results.photo && (
                <div className="relative">
                  <img 
                    src={results.photo} 
                    alt={results.name} 
                    className="w-24 h-24 rounded-full object-cover border-2 border-[#aad8d7]" 
                  />
                  <div className="absolute -bottom-1 -right-1 bg-green-500 rounded-full p-1 border-2 border-white">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                </div>
              )}
              <div>
                <p className="text-lg font-medium">{results.name}</p>
                <p className="text-sm text-gray-600">ID: {results.name.replace(/\s+/g, '').toLowerCase()}</p>
              </div>
            </div>
            <p className="mb-4 text-gray-700">Is this the correct patient?</p>
            <div className="flex justify-center">
              <button 
                onClick={handleConfirm} 
                className="px-6 py-2 bg-[#aad8d7] text-gray-800 rounded-full hover:bg-[#8dc6c5] transition duration-300 flex items-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Confirm Identity
              </button>
            </div>
          </div>
        )}

        {/* Patient Details and Monitoring Section */}
        {confirmed && results && (
          <div className="rounded-lg bg-white shadow-lg p-6 max-w-3xl mx-auto">
            {/* Section Header with Back Button and Logout */}
            <div className="bg-[#aad8d7] rounded-lg p-3 mb-4 shadow-md">
              <div className="flex justify-between items-center">
                <div className="flex items-center">
                  <button 
                    onClick={handleBack} 
                    className="mr-3 px-3 py-1 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition duration-300 flex items-center text-sm"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                    </svg>
                    Back
                  </button>
                  <h2 className="text-xl font-bold text-gray-800">
                    Patient Monitoring Details
                  </h2>
                </div>
                <button 
                  onClick={handleLogout} 
                  className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition duration-300 flex items-center text-sm"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V4a1 1 0 00-1-1H3zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
                  </svg>
                  Logout
                </button>
              </div>
            </div>
            
            {/* Patient Summary - IMPROVED TO ENSURE VISIBILITY */}
            <div className="mb-6 bg-[#eef7f7] rounded-lg p-4 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
                Patient Profile
              </h2>
              
              <div className="flex flex-col md:flex-row gap-6">
                {/* Photo Section */}
                {results.photo && (
                  <div className="flex-shrink-0 flex justify-center">
                    <div className="relative">
                      <img 
                        src={results.photo} 
                        alt={results.name} 
                        className="w-40 h-40 rounded-lg object-cover border-2 border-[#aad8d7] shadow-md" 
                      />
                      <div className="absolute -bottom-2 -right-2 bg-[#aad8d7] text-gray-800 rounded-full px-2 py-1 text-xs font-bold">
                        Verified
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Personal Details Section */}
                <div className="flex-grow">
                  <div className="mb-4">
                    <h3 className="text-xl font-bold text-[#5a8c8b] mb-2">
                      {results.name}
                    </h3>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Age</p>
                      <p className="font-bold text-lg">{results.age} years</p>
                    </div>
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Doctor</p>
                      <p className="font-bold text-lg">{results.doctor}</p>
                    </div>
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Last Visit</p>
                      <p className="font-bold text-lg">{formatDate(results.lastVisit)}</p>
                    </div>
                  </div>
                  
                  <div className="bg-white rounded-lg p-3 shadow-sm">
                    <p className="text-gray-600 text-sm font-medium mb-1">Medical History</p>
                    <p className="p-2 bg-gray-50 rounded border">{results.medicalHistory}</p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Prescriptions Section */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm3 1h6v4H7V5zm8 8V7H5v6h10zM7 15h6v-2H7v2z" clipRule="evenodd" />
                </svg>
                Past Prescriptions
              </h3>
              <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
                {results.pastPrescriptions && Object.entries(results.pastPrescriptions).length > 0 ? (
                  <ul className="divide-y divide-gray-200">
                    {Object.entries(results.pastPrescriptions)
                      .sort((a, b) => {
                        // Parse dates and sort in descending order (newest first)
                        const dateA = new Date(a[0]);
                        const dateB = new Date(b[0]);
                        return dateB.getTime() - dateA.getTime();
                      })
                      .map(([date, prescription]) => (
                        <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
                          <div className="flex flex-col sm:flex-row">
                            <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">{formatDate(date)}:</span>
                            <span className="flex-1">{prescription}</span>
                          </div>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-gray-500 italic">No past prescriptions found</p>
                )}
              </div>
              
              {/* Add New Prescription */}
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM14 11a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" />
                </svg>
                Add New Prescription
              </h3>
              <div className="bg-[#eef7f7] p-4 rounded-lg border border-[#aad8d7]">
                <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
                  <input 
                    type="text" 
                    value={newPrescription} 
                    onChange={(e) => setNewPrescription(e.target.value)} 
                    className="border border-gray-300 p-2 rounded flex-1 focus:outline-none focus:ring-2 focus:ring-[#aad8d7] shadow-sm" 
                    placeholder="Enter new prescription details"
                  />
                  <button 
                    onClick={handleAddPrescription} 
                    disabled={!newPrescription.trim()}
                    className={`px-4 py-2 text-white rounded flex items-center justify-center transition duration-300 ${newPrescription.trim() ? 'bg-green-500 hover:bg-green-600' : 'bg-gray-400 cursor-not-allowed'}`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                    Add
                  </button>
                </div>
              </div>
            </div>
              
            {/* Caregiver Monitoring Section */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2h-1V9a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                  Caregiver Monitoring Notes
              </h3>
              <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
                {results.caregiverMonitoring && Object.entries(results.caregiverMonitoring).length > 0 ? (
                  <ul className="divide-y divide-gray-200">
                    {Object.entries(results.caregiverMonitoring)
                      .sort((a, b) => {
                        // Parse dates and sort in descending order (newest first)
                        const dateA = new Date(a[0]);
                        const dateB = new Date(b[0]);
                        return dateB.getTime() - dateA.getTime();
                      })
                      .map(([date, observation]) => (
                        <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
                          <div className="flex flex-col sm:flex-row">
                            <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">{date}:</span>
                            <span className="flex-1">{observation}</span>
                          </div>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-gray-500 italic">No monitoring notes found</p>
                )}
              </div>
              
              {/* Add New Monitoring Note */}
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM14 11a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" />
                </svg>
                Add New Monitoring Note
              </h3>
              <div className="bg-[#eef7f7] p-4 rounded-lg border border-[#aad8d7]">
                <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
                  <textarea 
                    value={newMonitoring} 
                    onChange={(e) => setNewMonitoring(e.target.value)} 
                    className="border border-gray-300 p-2 rounded flex-1 focus:outline-none focus:ring-2 focus:ring-[#aad8d7] shadow-sm h-24" 
                    placeholder="Enter new observation or monitoring note"
                  />
                  <button 
                    onClick={handleAddMonitoring} 
                    disabled={!newMonitoring.trim()}
                    className={`px-4 py-2 text-white rounded flex items-center justify-center transition duration-300 ${newMonitoring.trim() ? 'bg-green-500 hover:bg-green-600' : 'bg-gray-400 cursor-not-allowed'}`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                    Add
                  </button>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="mt-8 pt-4 border-t text-center text-sm text-gray-500">
              <p>© 2025 MediScan - Patient Verification System</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FaceRecognition;


















// import React, { useState, useRef } from 'react';

// interface PatientData {
//   name: string;
//   age: number;
//   medicalHistory: string;
//   doctor: string;
//   lastVisit: string;
//   pastPrescriptions: Record<string, string>;
//   photo?: string;
// }

// interface RecognitionResponse {
//   status: number;
//   results?: PatientData;
//   error?: string;
// }

// const FaceRecognition: React.FC = () => {
//   const [results, setResults] = useState<PatientData | null>(null);
//   const [loading, setLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string | null>(null);
//   const [confirmed, setConfirmed] = useState<boolean>(false);
//   const [newPrescription, setNewPrescription] = useState<string>('');
//   const videoRef = useRef<HTMLVideoElement>(null);
//   const [cameraActive, setCameraActive] = useState<boolean>(false);

//   const startCamera = async (): Promise<void> => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({ video: true });
//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         setCameraActive(true);
//       }
//     } catch (err) {
//       setError(`Error accessing camera: ${err instanceof Error ? err.message : String(err)}`);
//     }
//   };

//   const stopCamera = (): void => {
//     if (videoRef.current && videoRef.current.srcObject) {
//       const stream = videoRef.current.srcObject as MediaStream;
//       stream.getTracks().forEach(track => track.stop());
//       videoRef.current.srcObject = null;
//       setCameraActive(false);
//     }
//   };

//   const captureAndSend = async (): Promise<void> => {
//     if (!videoRef.current) return;
    
//     setLoading(true);
//     setError(null);
//     setResults(null);
//     setConfirmed(false);
    
//     try {
//       const canvas = document.createElement('canvas');
//       canvas.width = videoRef.current.videoWidth;
//       canvas.height = videoRef.current.videoHeight;
//       const ctx = canvas.getContext('2d');
//       if (ctx) {
//         ctx.drawImage(videoRef.current, 0, 0);
//         const imageData = canvas.toDataURL('image/jpeg');
        
//         const response = await fetch('http://localhost:5000/recognize-face', {
//           method: 'POST',
//           headers: { 'Content-Type': 'application/json' },
//           body: JSON.stringify({ image: imageData })
//         });
        
//         const data: RecognitionResponse = await response.json();

//         if (data.status === 1 && data.results) {
//           setResults(data.results);
//         } else {
//           setError("No match found. Try again.");
//         }
//       }
//     } catch (err) {
//       setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleConfirm = () => {
//     setConfirmed(true);
//     stopCamera();
//   };

//   const handleBack = () => {
//     setConfirmed(false);
//     setResults(null);
//     startCamera();
//   };

//   const handleAddPrescription = async () => {
//     if (results && newPrescription) {
//       const updatedPrescriptions = {
//         ...results.pastPrescriptions,
//         [new Date().toLocaleDateString()]: newPrescription
//       };
//       const updatedResults = { ...results, pastPrescriptions: updatedPrescriptions };
//       setResults(updatedResults);
//       setNewPrescription('');

//       try {
//         const updateData = { name: results.name, data: updatedResults };
//         const response = await fetch('http://localhost:5000/update-patient', {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify(updateData)
//         });

//         const result = await response.json();
//         console.log("Server Response:", result);
//       } catch (error) {
//         console.error("Error sending data:", error);
//       }
//     }
//   };

//   const handleLogout = () => {
//     // Placeholder for logout functionality
//     console.log("Logging out...");
//     // You could redirect to login page or clear session data here
//     window.location.href = "/login"; // Example redirect
//   };

//   return (
//     <div 
//       className="p-4 min-h-screen flex flex-col items-center justify-center w-full" 
//       style={{
//         backgroundColor: '#aad8d7', 
//         backgroundImage: 'url("/background1.jpeg")', 
//         backgroundSize: 'cover', 
//         backgroundPosition: 'center',
//         backgroundRepeat: 'no-repeat',
//         width: '100vw',
//         height: '100vh',
//         overflowY: 'auto'
//       }}
//     >
//       <div className="w-full max-w-4xl bg-white bg-opacity-90 rounded-lg shadow-2xl p-6 mb-8">
//         {/* Updated heading with requested color */}
//         <div className="bg-[#aad8d7] rounded-lg p-4 mb-6 shadow-lg">
//           <h1 className="text-4xl font-bold text-center text-gray-800 tracking-wide">
//             MediScan
//             <span className="block text-3xl mt-1 text-gray-700">
//               Patient Details and Monitoring
//             </span>
//           </h1>
//         </div>

//         {!confirmed && (
//           <div className="mb-6 flex flex-col items-center">
//             <h2 className="text-2xl font-semibold mb-4 text-center text-[#5a8c8b]">
//               Identify Patient with Facial Recognition
//             </h2>
//             <div className="flex flex-col items-center mb-4 w-full">
//               {!cameraActive ? (
//                 <button 
//                   onClick={startCamera} 
//                   className="px-6 py-3 bg-[#aad8d7] text-gray-800 rounded-full hover:bg-[#8dc6c5] shadow-lg transition duration-300 flex items-center"
//                 >
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                     <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
//                   </svg>
//                   Start Camera
//                 </button>
//               ) : (
//                 <div className="flex gap-3 mb-4">
//                   <button 
//                     onClick={stopCamera} 
//                     className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition duration-300 flex items-center"
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1zm4 0a1 1 0 00-1 1v4a1 1 0 002 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
//                     </svg>
//                     Stop
//                   </button>
//                   <button 
//                     onClick={captureAndSend} 
//                     className="px-4 py-2 bg-green-500 text-white rounded-full hover:bg-green-600 transition duration-300 flex items-center"
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
//                     </svg>
//                     Capture & Recognize
//                   </button>
//                 </div>
//               )}
//             </div>
//             <div className="relative">
//               <video 
//                 ref={videoRef} 
//                 autoPlay 
//                 className={`border-2 border-[#aad8d7] rounded-lg shadow-md ${cameraActive ? 'block' : 'hidden'}`} 
//                 width={460} 
//                 height={345} 
//               />
//               {cameraActive && (
//                 <div className="absolute top-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
//                   Live Camera
//                 </div>
//               )}
//             </div>
//           </div>
//         )}

//         {loading && (
//           <div className="flex flex-col items-center justify-center py-4">
//             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#aad8d7] mb-2"></div>
//             <p className="text-gray-600 font-medium">Processing image...</p>
//           </div>
//         )}
        
//         {error && (
//           <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded flex items-center">
//             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
//             </svg>
//             <p className="font-medium">{error}</p>
//           </div>
//         )}

//         {results && !confirmed && (
//           <div className="border p-6 rounded-lg bg-[#eef7f7] shadow-md mx-auto max-w-md">
//             <h2 className="text-xl font-semibold mb-4 text-[#5a8c8b] border-b pb-2">Patient Identification</h2>
//             <div className="flex items-center space-x-4 mb-4">
//               {results.photo && (
//                 <div className="relative">
//                   <img 
//                     src={results.photo} 
//                     alt={results.name} 
//                     className="w-24 h-24 rounded-full object-cover border-2 border-[#aad8d7]" 
//                   />
//                   <div className="absolute -bottom-1 -right-1 bg-green-500 rounded-full p-1 border-2 border-white">
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
//                     </svg>
//                   </div>
//                 </div>
//               )}
//               <div>
//                 <p className="text-lg font-medium">{results.name}</p>
//                 <p className="text-sm text-gray-600">ID: {results.name.replace(/\s+/g, '').toLowerCase()}</p>
//               </div>
//             </div>
//             <p className="mb-4 text-gray-700">Is this the correct patient?</p>
//             <div className="flex justify-center">
//               <button 
//                 onClick={handleConfirm} 
//                 className="px-6 py-2 bg-[#aad8d7] text-gray-800 rounded-full hover:bg-[#8dc6c5] transition duration-300 flex items-center"
//               >
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
//                 </svg>
//                 Confirm Identity
//               </button>
//             </div>
//           </div>
//         )}

//         {confirmed && results && (
//           <div className="rounded-lg bg-white shadow-lg p-6 max-w-3xl mx-auto">
//             {/* Added Patient Monitoring Details heading */}
//             <div className="bg-[#aad8d7] rounded-lg p-3 mb-4 shadow-md">
//               <div className="flex justify-between items-center">
//                 <h2 className="text-xl font-bold text-gray-800">
//                   Patient Monitoring Details
//                 </h2>
//                 {/* Added Logout button */}
//                 <button 
//                   onClick={handleLogout} 
//                   className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition duration-300 flex items-center text-sm"
//                 >
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                     <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V4a1 1 0 00-1-1H3zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
//                   </svg>
//                   Logout
//                 </button>
//               </div>
//             </div>
            
//             <div className="flex flex-col md:flex-row md:items-start">
//               {results.photo && (
//                 <div className="mr-0 md:mr-6 mb-4 md:mb-0 flex justify-center">
//                   <div className="relative">
//                     <img 
//                       src={results.photo} 
//                       alt={results.name} 
//                       className="w-32 h-32 rounded-lg object-cover border-2 border-[#aad8d7] shadow-md" 
//                     />
//                     <div className="absolute -bottom-2 -right-2 bg-[#aad8d7] text-gray-800 rounded-full px-2 py-1 text-xs font-bold">
//                       Verified
//                     </div>
//                   </div>
//                 </div>
//               )}
//               <div className="flex-1">
//                 <div className="bg-[#eef7f7] rounded-lg p-3 mb-4">
//                   <h2 className="text-2xl font-bold mb-2 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
//                     {results.name}
//                   </h2>
//                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
//                     <div className="bg-white rounded-lg p-2 shadow-sm">
//                       <p className="text-gray-600 text-sm">Age</p>
//                       <p className="font-medium">{results.age} years</p>
//                     </div>
//                     <div className="bg-white rounded-lg p-2 shadow-sm">
//                       <p className="text-gray-600 text-sm">Doctor</p>
//                       <p className="font-medium">{results.doctor}</p>
//                     </div>
//                     <div className="bg-white rounded-lg p-2 shadow-sm">
//                       <p className="text-gray-600 text-sm">Last Visit</p>
//                       <p className="font-medium">{results.lastVisit}</p>
//                     </div>
//                   </div>
//                   <div className="mb-4">
//                     <p className="text-gray-600 text-sm mb-1">Medical History</p>
//                     <p className="p-2 bg-white rounded border mt-1 shadow-sm">{results.medicalHistory}</p>
//                   </div>
//                 </div>
//               </div>
//             </div>
            
//             <div>
//               <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm3 1h6v4H7V5zm8 8V7H5v6h10zM7 15h6v-2H7v2z" clipRule="evenodd" />
//                 </svg>
//                 Past Prescriptions
//               </h3>
//               <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
//                 {Object.entries(results.pastPrescriptions).length > 0 ? (
//                   <ul className="divide-y divide-gray-200">
//                     {Object.entries(results.pastPrescriptions)
//                       .sort((a, b) => {
//                         // Parse dates and sort in descending order (newest first)
//                         const dateA = new Date(a[0]);
//                         const dateB = new Date(b[0]);
//                         return dateB.getTime() - dateA.getTime();
//                       })
//                       .map(([date, prescription]) => (
//                         <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
//                           <div className="flex flex-col sm:flex-row">
//                             <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">{date}:</span>
//                             <span className="flex-1">{prescription}</span>
//                           </div>
//                         </li>
//                       ))}
//                   </ul>
//                 ) : (
//                   <p className="text-gray-500 italic">No past prescriptions found</p>
//                 )}
//               </div>
              
//               <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] flex items-center">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM14 11a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" />
//                 </svg>
//                 Add New Prescription
//               </h3>
//               <div className="bg-[#eef7f7] p-4 rounded-lg border border-[#aad8d7]">
//                 <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
//                   <input 
//                     type="text" 
//                     value={newPrescription} 
//                     onChange={(e) => setNewPrescription(e.target.value)} 
//                     className="border border-gray-300 p-2 rounded flex-1 focus:outline-none focus:ring-2 focus:ring-[#aad8d7] shadow-sm" 
//                     placeholder="Enter new prescription details"
//                   />
//                   <button 
//                     onClick={handleAddPrescription} 
//                     className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition duration-300 flex items-center justify-center"
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
//                     </svg>
//                     Add
//                   </button>
//                 </div>
//               </div>
              
//               <div className="flex justify-center mt-6">
//                 <button 
//                   onClick={handleBack} 
//                   className="px-6 py-2 bg-gray-600 text-white rounded-full hover:bg-gray-700 transition duration-300 flex items-center"
//                 >
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                     <path fillRule="evenodd" d="M9.707 14.707a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 1.414L7.414 9H15a1 1 0 110 2H7.414l2.293 2.293a1 1 0 010 1.414z" clipRule="evenodd" />
//                   </svg>
//                   Back to Camera
//                 </button>
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default FaceRecognition;





// import React, { useState, useRef } from 'react';

// interface PatientData {
//   name: string;
//   age: number;
//   medicalHistory: string;
//   doctor: string;
//   lastVisit: string;
//   pastPrescriptions: Record<string, string>;
//   photo?: string;
// }

// interface RecognitionResponse {
//   status: number;
//   results?: PatientData;
//   error?: string;
// }

// const FaceRecognition: React.FC = () => {
//   const [results, setResults] = useState<PatientData | null>(null);
//   const [loading, setLoading] = useState<boolean>(false);
//   const [error, setError] = useState<string | null>(null);
//   const [confirmed, setConfirmed] = useState<boolean>(false);
//   const [newPrescription, setNewPrescription] = useState<string>('');
//   const videoRef = useRef<HTMLVideoElement>(null);
//   const [cameraActive, setCameraActive] = useState<boolean>(false);

//   const startCamera = async (): Promise<void> => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({ video: true });
//       if (videoRef.current) {
//         videoRef.current.srcObject = stream;
//         setCameraActive(true);
//       }
//     } catch (err) {
//       setError(`Error accessing camera: ${err instanceof Error ? err.message : String(err)}`);
//     }
//   };

//   const stopCamera = (): void => {
//     if (videoRef.current && videoRef.current.srcObject) {
//       const stream = videoRef.current.srcObject as MediaStream;
//       stream.getTracks().forEach(track => track.stop());
//       videoRef.current.srcObject = null;
//       setCameraActive(false);
//     }
//   };

//   const captureAndSend = async (): Promise<void> => {
//     if (!videoRef.current) return;
    
//     setLoading(true);
//     setError(null);
//     setResults(null);
//     setConfirmed(false);
    
//     try {
//       const canvas = document.createElement('canvas');
//       canvas.width = videoRef.current.videoWidth;
//       canvas.height = videoRef.current.videoHeight;
//       const ctx = canvas.getContext('2d');
//       if (ctx) {
//         ctx.drawImage(videoRef.current, 0, 0);
//         const imageData = canvas.toDataURL('image/jpeg');
        
//         const response = await fetch('http://localhost:5000/recognize-face', {
//           method: 'POST',
//           headers: { 'Content-Type': 'application/json' },
//           body: JSON.stringify({ image: imageData })
//         });
        
//         const data: RecognitionResponse = await response.json();

//         if (data.status === 1 && data.results) {
//           setResults(data.results);
//         } else {
//           setError("No match found. Try again.");
//         }
//       }
//     } catch (err) {
//       setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleConfirm = () => {
//     setConfirmed(true);
//     stopCamera();
//   };

//   const handleBack = () => {
//     setConfirmed(false);
//     setResults(null);
//     startCamera();
//   };

//   const handleAddPrescription = async () => {
//     if (results && newPrescription) {
//       const updatedPrescriptions = {
//         ...results.pastPrescriptions,
//         [new Date().toLocaleDateString()]: newPrescription
//       };
//       const updatedResults = { ...results, pastPrescriptions: updatedPrescriptions };
//       setResults(updatedResults);
//       setNewPrescription('');

//       try {
//         const updateData = { name: results.name, data: updatedResults };
//         const response = await fetch('http://localhost:5000/update-patient', {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify(updateData)
//         });

//         const result = await response.json();
//         console.log("Server Response:", result);
//       } catch (error) {
//         console.error("Error sending data:", error);
//       }
//     }
//   };

//   return (
//     <div className="p-4 max-w-4xl mx-auto">
//       <h1 className="text-2xl font-bold mb-4">Face Recognition</h1>
//       {!confirmed && (
//         <div className="mb-6">
//           <div className="flex gap-2 mb-4">
//             {!cameraActive ? (
//               <button onClick={startCamera} className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">Start Camera</button>
//             ) : (
//               <>
//                 <button onClick={stopCamera} className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600">Stop Camera</button>
//                 <button onClick={captureAndSend} className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600">Capture & Recognize</button>
//               </>
//             )}
//           </div>
//           <video ref={videoRef} autoPlay className={`border-2 border-gray-300 ${cameraActive ? 'block' : 'hidden'}`} width={640} height={480} />
//         </div>
//       )}
//       {loading && <p className="text-gray-600">Processing...</p>}
//       {error && <p className="text-red-500">{error}</p>}
//       {results && !confirmed && (
//         <div className="border p-4 rounded bg-gray-50">
//           <h2 className="text-xl font-semibold mb-2">Is this the correct patient?</h2>
//           {results.photo && <img src={results.photo} alt={results.name} className="w-32 h-32 mb-4 rounded" />}
//           <p><strong>Name:</strong> {results.name}</p>
//           <button onClick={handleConfirm} className="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">Confirm</button>
//         </div>
//       )}
//       {confirmed && results && (
//         <div className="border p-4 rounded bg-gray-50">
//           <h2 className="text-xl font-semibold mb-2">Patient Details</h2>
//           {results.photo && <img src={results.photo} alt={results.name} className="w-32 h-32 mb-4 rounded" />}
//           <p><strong>Name:</strong> {results.name}</p>
//           <p><strong>Age:</strong> {results.age}</p>
//           <p><strong>Medical History:</strong> {results.medicalHistory}</p>
//           <p><strong>Doctor:</strong> {results.doctor}</p>
//           <p><strong>Last Visit:</strong> {results.lastVisit}</p>
//           <h3 className="text-lg font-semibold mt-2">Past Prescriptions:</h3>
//           <ul className="list-disc pl-5">
//             {Object.entries(results.pastPrescriptions).map(([date, prescription]) => (
//               <li key={date}><strong>{date}:</strong> {prescription}</li>
//             ))}
//           </ul>
//           <h3 className="text-lg font-semibold mt-2">Add New Prescription</h3>
//           <input type="text" value={newPrescription} onChange={(e) => setNewPrescription(e.target.value)} className="border p-2 w-full rounded" />
//           <button onClick={handleAddPrescription} className="mt-2 px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600">Add Prescription</button>
//           <button onClick={handleBack} className="mt-2 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 ml-2">Back</button>
//         </div>
//       )}
//     </div>
//   );
// };

// export default FaceRecognition;
