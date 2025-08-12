import React, { useState, useEffect } from 'react';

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

interface DoctorData {
  name: string;
  age: number;
  specialization: string;
  patients: Record<string, PatientData>;
  photo?: string; // Added doctor photo
}

const DoctorInterface: React.FC = () => {
  const [doctorData, setDoctorData] = useState<DoctorData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<PatientData | null>(null);
  const [newPrescription, setNewPrescription] = useState<string>('');
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);

  // Fetch doctor data on component mount
  useEffect(() => {
    const fetchDoctorData = async () => {
      setLoading(true);
      try {
        // Use the same endpoint structure as in the patient interface
        const response = await fetch('http://localhost:5000/get-doctor-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ doctorId: 'Dr. Naveen' }) // Since we know it's Dr. Naveen
        });
        
        const data = await response.json();
        if (data.status === 1 && data.results) {
          setDoctorData(data.results);
        } else {
          setError("Failed to fetch doctor data");
        }
      } catch (err) {
        setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setLoading(false);
      }
    };

    fetchDoctorData();
  }, []);

  // Show success message temporarily
  const showSuccessMessage = (message: string) => {
    setUpdateSuccess(message);
    setTimeout(() => {
      setUpdateSuccess(null);
    }, 3000);
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    try {
      // Check if the date is already in a readable format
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

  // Handle adding a new prescription
  const handleAddPrescription = async () => {
    if (selectedPatient && newPrescription.trim()) {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
      
      const updatedPrescriptions = {
        ...selectedPatient.pastPrescriptions,
        [today]: newPrescription
      };
      
      const updatedPatient = { 
        ...selectedPatient, 
        pastPrescriptions: updatedPrescriptions 
      };
      
      // Update local state first
      setSelectedPatient(updatedPatient);
      
      // Also update the patient in the doctor's patients list
      if (doctorData) {
        const patientKey = Object.keys(doctorData.patients).find(
          key => doctorData.patients[key].name === selectedPatient.name
        );
        
        if (patientKey) {
          const updatedDoctorData = {
            ...doctorData,
            patients: {
              ...doctorData.patients,
              [patientKey]: updatedPatient
            }
          };
          
          setDoctorData(updatedDoctorData);
        }
      }
      
      setNewPrescription('');

      try {
        // Send update to server
        const updateData = { 
          name: selectedPatient.name, 
          data: updatedPatient 
        };
        
        const response = await fetch('http://localhost:5000/update-patient', {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updateData)
        });

        const result = await response.json();
        console.log("Server Response:", result);
        
        if (result.status === 1) {
          showSuccessMessage("Prescription added successfully!");
        }
      } catch (error) {
        console.error("Error sending data:", error);
        setError("Failed to update prescription. Network or server error.");
      }
    }
  };

  // Handle logout
  const handleLogout = () => {
    console.log("Logging out...");
    window.location.href = "/login"; // Redirect to login
  };

  // Return to patient list
  const handleBack = () => {
    setSelectedPatient(null);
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
              Doctor Dashboard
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

        {/* Error Display */}
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="font-medium">{error}</p>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#aad8d7] mb-2"></div>
            <p className="text-gray-600 font-medium">Loading doctor data...</p>
          </div>
        )}

        {/* Main Content - Show either patient list or selected patient details */}
        {!loading && doctorData && !selectedPatient && (
          <div>
            {/* Doctor Profile */}
            <div className="mb-6 bg-[#eef7f7] rounded-lg p-4 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
                Doctor Profile
              </h2>
              
              <div className="flex items-center mb-4">
                <div className="w-24 h-24 bg-gray-300 rounded-full flex items-center justify-center mr-4 text-gray-600 text-3xl border-2 border-[#aad8d7] overflow-hidden">
                  {/* Here's the fixed part - directly using the image path */}
                  <img
                    src="/naveen.jpg"
                    alt="Doctor Naveen"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#5a8c8b]">{doctorData.name}</h3>
                  <p className="text-gray-600">Age: {doctorData.age}</p>
                  <p className="text-gray-600">Specialization: {doctorData.specialization}</p>
                  <div className="flex items-center mt-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-500 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm text-green-600 font-medium">Verified Medical Professional</span>
                  </div>
                </div>
                <div className="ml-auto">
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
              
              {/* Summary Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                <div className="bg-white rounded-lg p-3 shadow-sm border border-[#aad8d7] flex items-center">
                  <div className="bg-blue-100 p-2 rounded-full mr-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total Patients</p>
                    <p className="font-bold text-lg">{Object.keys(doctorData.patients).length}</p>
                  </div>
                </div>
                
                <div className="bg-white rounded-lg p-3 shadow-sm border border-[#aad8d7] flex items-center">
                  <div className="bg-green-100 p-2 rounded-full mr-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-600" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total Consultations</p>
                    <p className="font-bold text-lg">
                      {Object.values(doctorData.patients).reduce((total, patient) => 
                        total + Object.keys(patient.pastPrescriptions || {}).length, 0
                      )}
                    </p>
                  </div>
                </div>
                
                <div className="bg-white rounded-lg p-3 shadow-sm border border-[#aad8d7] flex items-center">
                  <div className="bg-purple-100 p-2 rounded-full mr-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-600" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Today's Date</p>
                    <p className="font-bold text-lg">{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Patient List */}
            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-4 text-[#5a8c8b] border-b pb-2 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                </svg>
                My Patients
              </h3>

              {/* Patient Cards - Improved Grid Layout */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(doctorData.patients).map(([key, patient]) => (
                  <div 
                    key={key}
                    className="bg-white rounded-lg shadow-md border border-gray-200 hover:shadow-lg transition-shadow cursor-pointer transform hover:scale-105 transition-transform duration-200"
                    onClick={() => setSelectedPatient(patient)}
                  >
                    {/* Patient Card Header with Photo */}
                    <div className="relative h-24 bg-gradient-to-r from-[#aad8d7] to-[#86b0af] rounded-t-lg">
                      <div className="absolute -bottom-10 left-4">
                        <div className="w-20 h-20 bg-white rounded-full p-1 shadow-md overflow-hidden">
                          {patient.photo ? (
                            <img 
                              src={patient.photo} 
                              alt={patient.name} 
                              className="w-full h-full rounded-full object-cover" 
                            />
                          ) : (
                            <div className="w-full h-full bg-gray-200 rounded-full flex items-center justify-center text-gray-500">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                              </svg>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="absolute right-3 top-3">
                        <span className="bg-white px-2 py-1 rounded-full text-xs font-medium text-[#5a8c8b] shadow-sm">
                          Age: {patient.age}
                        </span>
                      </div>
                    </div>
                    
                    {/* Patient Card Content */}
                    <div className="pt-12 p-4">
                      <h4 className="font-bold text-lg text-[#5a8c8b]">{patient.name}</h4>
                      
                      <div className="mt-3 text-sm text-gray-600 line-clamp-2 h-10 overflow-hidden">
                        {patient.medicalHistory}
                      </div>
                      
                      <div className="mt-4 pt-2 border-t border-gray-100 flex justify-between items-center">
                        <div className="flex items-center text-gray-600 text-sm">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {formatDate(patient.lastVisit)}
                        </div>
                        
                        <div className="bg-blue-100 px-2 py-1 rounded-full text-xs text-blue-700 flex items-center">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                          {Object.keys(patient.pastPrescriptions || {}).length} prescriptions
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Selected Patient Details View */}
        {selectedPatient && (
          <div className="rounded-lg bg-white shadow-lg p-6 max-w-3xl mx-auto">
            {/* Section Header with Back Button */}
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
                    Back to Patients
                  </button>
                  <h2 className="text-xl font-bold text-gray-800">
                    Patient Details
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
            
            {/* Patient Summary */}
            <div className="mb-6 bg-[#eef7f7] rounded-lg p-4 shadow-md">
              <h2 className="text-2xl font-bold mb-4 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
                Patient Profile
              </h2>
              
              <div className="flex flex-col md:flex-row gap-6">
                {/* Photo Section - Enhanced */}
                <div className="flex-shrink-0 flex justify-center">
                  <div className="relative">
                    {selectedPatient.photo ? (
                      <img 
                        src={selectedPatient.photo} 
                        alt={selectedPatient.name} 
                        className="w-40 h-40 rounded-lg object-cover border-2 border-[#aad8d7] shadow-md" 
                      />
                    ) : (
                      <div className="w-40 h-40 bg-gray-200 rounded-lg flex items-center justify-center border-2 border-[#aad8d7] shadow-md">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                    )}
                    <div className="absolute -bottom-2 -right-2 bg-[#aad8d7] text-gray-800 rounded-full px-2 py-1 text-xs font-bold">
                      Verified
                    </div>
                  </div>
                </div>
                
                {/* Personal Details Section */}
                <div className="flex-grow">
                  <div className="mb-4">
                    <h3 className="text-xl font-bold text-[#5a8c8b] mb-2">
                      {selectedPatient.name}
                    </h3>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Age</p>
                      <p className="font-bold text-lg">{selectedPatient.age} years</p>
                    </div>
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Doctor</p>
                      <p className="font-bold text-lg">{selectedPatient.doctor}</p>
                    </div>
                    <div className="bg-white rounded-lg p-3 shadow-sm">
                      <p className="text-gray-600 text-sm font-medium">Last Visit</p>
                      <p className="font-bold text-lg">{formatDate(selectedPatient.lastVisit)}</p>
                    </div>
                  </div>
                  
                  <div className="bg-white rounded-lg p-3 shadow-sm">
                    <p className="text-gray-600 text-sm font-medium mb-1">Medical History</p>
                    <p className="p-2 bg-gray-50 rounded border">{selectedPatient.medicalHistory}</p>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Prescriptions Section - Enhanced UI */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm3 1h6v4H7V5zm8 8V7H5v6h10zM7 15h6v-2H7v2z" clipRule="evenodd" />
                </svg>
                Past Prescriptions
              </h3>
              <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
                {selectedPatient.pastPrescriptions && Object.entries(selectedPatient.pastPrescriptions).length > 0 ? (
                  <ul className="divide-y divide-gray-200">
                    {Object.entries(selectedPatient.pastPrescriptions)
                      .sort((a, b) => {
                        // Parse dates and sort in descending order (newest first)
                        const dateA = new Date(a[0]);
                        const dateB = new Date(b[0]);
                        return dateB.getTime() - dateA.getTime();
                      })
                      .map(([date, prescription]) => (
                        <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
                          <div className="flex flex-col sm:flex-row">
                          <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">
                              {formatDate(date)}:
                            </span>
                            <span className="text-sm text-gray-600 flex-grow ml-0 sm:ml-2">
                              {prescription}
                            </span>
                          </div>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="text-center py-4 text-gray-500 italic">No past prescriptions available</p>
                )}
              </div>

              {/* Add New Prescription Section */}
              <div className="bg-[#eef7f7] rounded-lg p-4 shadow-md">
                <h3 className="text-lg font-semibold mb-3 text-[#5a8c8b] flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                  </svg>
                  Add New Prescription
                </h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    value={newPrescription}
                    onChange={(e) => setNewPrescription(e.target.value)}
                    className="flex-grow p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#aad8d7] text-sm"
                    placeholder="Enter detailed prescription including medication, dosage, and instructions..."
                    rows={3}
                  />
                  <div className="flex items-end">
                    <button
                      onClick={handleAddPrescription}
                      disabled={!newPrescription.trim()}
                      className={`px-4 py-2 ${!newPrescription.trim() ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#5a8c8b] hover:bg-[#4a7c7b]'} text-white rounded transition duration-300 h-10 flex items-center justify-center min-w-24`}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                      </svg>
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Caregiver Monitoring Section */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                </svg>
                Caregiver Monitoring
              </h3>
              
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                {selectedPatient.caregiverMonitoring && Object.entries(selectedPatient.caregiverMonitoring).length > 0 ? (
                  <div className="grid grid-cols-1 gap-3">
                    {Object.entries(selectedPatient.caregiverMonitoring)
                      .sort((a, b) => {
                        // Parse dates and sort in descending order (newest first)
                        const dateA = new Date(a[0]);
                        const dateB = new Date(b[0]);
                        return dateB.getTime() - dateA.getTime();
                      })
                      .map(([date, notes]) => (
                        <div key={date} className="bg-white p-3 rounded-md shadow-sm">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-semibold text-[#5a8c8b]">{formatDate(date)}</span>
                            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                              Caregiver Report
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                            {notes}
                          </p>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-center py-4 text-gray-500 italic">No caregiver monitoring data available</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorInterface;








// import React, { useState, useEffect } from 'react';

// interface PatientData {
//   name: string;
//   age: number;
//   medicalHistory: string;
//   doctor: string;
//   lastVisit: string;
//   pastPrescriptions: Record<string, string>;
//   caregiverMonitoring: Record<string, string>;
//   photo?: string;
// }

// interface DoctorData {
//   name: string;
//   age: number;
//   specialization: string;
//   patients: Record<string, PatientData>;
// }

// const DoctorInterface: React.FC = () => {
//   const [doctorData, setDoctorData] = useState<DoctorData | null>(null);
//   const [loading, setLoading] = useState<boolean>(true);
//   const [error, setError] = useState<string | null>(null);
//   const [selectedPatient, setSelectedPatient] = useState<PatientData | null>(null);
//   const [newPrescription, setNewPrescription] = useState<string>('');
//   const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);

//   // Fetch doctor data on component mount
//   useEffect(() => {
//     const fetchDoctorData = async () => {
//       setLoading(true);
//       try {
//         // Use the same endpoint structure as in the patient interface
//         const response = await fetch('http://localhost:5000/get-doctor-data', {
//           method: 'POST',
//           headers: { 'Content-Type': 'application/json' },
//           body: JSON.stringify({ doctorId: 'Dr. Naveen' }) // Since we know it's Dr. Naveen
//         });
        
//         const data = await response.json();
//         if (data.status === 1 && data.results) {
//           setDoctorData(data.results);
//         } else {
//           setError("Failed to fetch doctor data");
//         }
//       } catch (err) {
//         setError(`Error: ${err instanceof Error ? err.message : String(err)}`);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchDoctorData();
//   }, []);

//   // Show success message temporarily
//   const showSuccessMessage = (message: string) => {
//     setUpdateSuccess(message);
//     setTimeout(() => {
//       setUpdateSuccess(null);
//     }, 3000);
//   };

//   // Format date for display
//   const formatDate = (dateString: string) => {
//     try {
//       // Check if the date is already in a readable format
//       if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateString)) {
//         return dateString;
//       }
      
//       return new Date(dateString).toLocaleDateString('en-US', {
//         year: 'numeric',
//         month: 'short',
//         day: 'numeric'
//       });
//     } catch {
//       return dateString; // Return as is if parsing fails
//     }
//   };

//   // Handle adding a new prescription
//   const handleAddPrescription = async () => {
//     if (selectedPatient && newPrescription.trim()) {
//       const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
      
//       const updatedPrescriptions = {
//         ...selectedPatient.pastPrescriptions,
//         [today]: newPrescription
//       };
      
//       const updatedPatient = { 
//         ...selectedPatient, 
//         pastPrescriptions: updatedPrescriptions 
//       };
      
//       // Update local state first
//       setSelectedPatient(updatedPatient);
      
//       // Also update the patient in the doctor's patients list
//       if (doctorData) {
//         const patientKey = Object.keys(doctorData.patients).find(
//           key => doctorData.patients[key].name === selectedPatient.name
//         );
        
//         if (patientKey) {
//           const updatedDoctorData = {
//             ...doctorData,
//             patients: {
//               ...doctorData.patients,
//               [patientKey]: updatedPatient
//             }
//           };
          
//           setDoctorData(updatedDoctorData);
//         }
//       }
      
//       setNewPrescription('');

//       try {
//         // Send update to server
//         const updateData = { 
//           name: selectedPatient.name, 
//           data: updatedPatient 
//         };
        
//         const response = await fetch('http://localhost:5000/update-patient', {
//           method: "POST",
//           headers: { "Content-Type": "application/json" },
//           body: JSON.stringify(updateData)
//         });

//         const result = await response.json();
//         console.log("Server Response:", result);
        
//         if (result.status === 1) {
//           showSuccessMessage("Prescription added successfully!");
//         }
//       } catch (error) {
//         console.error("Error sending data:", error);
//         setError("Failed to update prescription. Network or server error.");
//       }
//     }
//   };

//   // Handle logout
//   const handleLogout = () => {
//     console.log("Logging out...");
//     window.location.href = "/login"; // Redirect to login
//   };

//   // Return to patient list
//   const handleBack = () => {
//     setSelectedPatient(null);
//   };

//   return (
//     <div 
//       className="min-h-screen flex flex-col items-center justify-start w-full p-4 pb-16" 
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
//         {/* App Header */}
//         <div className="bg-[#aad8d7] rounded-lg p-4 mb-6 shadow-lg">
//           <h1 className="text-4xl font-bold text-center text-gray-800 tracking-wide">
//             MediScan
//             <span className="block text-3xl mt-1 text-gray-700">
//               Doctor Dashboard
//             </span>
//           </h1>
//         </div>

//         {/* Success Message */}
//         {updateSuccess && (
//           <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4 rounded flex items-center">
//             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
//             </svg>
//             <p className="font-medium">{updateSuccess}</p>
//           </div>
//         )}

//         {/* Error Display */}
//         {error && (
//           <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded flex items-center">
//             <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
//             </svg>
//             <p className="font-medium">{error}</p>
//           </div>
//         )}

//         {/* Loading Indicator */}
//         {loading && (
//           <div className="flex flex-col items-center justify-center py-4">
//             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#aad8d7] mb-2"></div>
//             <p className="text-gray-600 font-medium">Loading doctor data...</p>
//           </div>
//         )}

//         {/* Main Content - Show either patient list or selected patient details */}
//         {!loading && doctorData && !selectedPatient && (
//           <div>
//             {/* Doctor Profile */}
//             <div className="mb-6 bg-[#eef7f7] rounded-lg p-4 shadow-md">
//               <h2 className="text-2xl font-bold mb-4 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
//                 Doctor Profile
//               </h2>
              
//               <div className="flex items-center mb-4">
//                 <div className="w-24 h-24 bg-gray-300 rounded-full flex items-center justify-center mr-4 text-gray-600 text-3xl border-2 border-[#aad8d7]">
//                   <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
//                   </svg>
//                 </div>
//                 <div>
//                   <h3 className="text-xl font-bold text-[#5a8c8b]">{doctorData.name}</h3>
//                   <p className="text-gray-600">Age: {doctorData.age}</p>
//                   <p className="text-gray-600">Specialization: {doctorData.specialization}</p>
//                 </div>
//                 <div className="ml-auto">
//                   <button 
//                     onClick={handleLogout} 
//                     className="px-4 py-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition duration-300 flex items-center text-sm"
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V4a1 1 0 00-1-1H3zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
//                     </svg>
//                     Logout
//                   </button>
//                 </div>
//               </div>
//             </div>

//             {/* Patient List */}
//             <div className="mb-6">
//               <h3 className="text-xl font-semibold mb-4 text-[#5a8c8b] border-b pb-2 flex items-center">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
//                 </svg>
//                 My Patients
//               </h3>

//               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
//                 {Object.entries(doctorData.patients).map(([key, patient]) => (
//                   <div 
//                     key={key}
//                     className="bg-white rounded-lg p-4 shadow-md border border-gray-200 hover:shadow-lg transition-shadow cursor-pointer"
//                     onClick={() => setSelectedPatient(patient)}
//                   >
//                     <div className="flex items-center">
//                       <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mr-3 text-gray-500">
//                         {patient.photo ? (
//                           <img 
//                             src={patient.photo} 
//                             alt={patient.name} 
//                             className="w-16 h-16 rounded-full object-cover" 
//                           />
//                         ) : (
//                           <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
//                           </svg>
//                         )}
//                       </div>
//                       <div>
//                         <h4 className="font-semibold text-lg">{patient.name}</h4>
//                         <p className="text-sm text-gray-500">Age: {patient.age}</p>
//                         <p className="text-xs text-gray-500 mt-1">{patient.medicalHistory}</p>
//                       </div>
//                     </div>
//                     <div className="mt-3 text-sm">
//                       <p className="flex items-center text-gray-600">
//                         <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
//                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
//                         </svg>
//                         Last Visit: {formatDate(patient.lastVisit)}
//                       </p>
//                     </div>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           </div>
//         )}

//         {/* Selected Patient Details View */}
//         {selectedPatient && (
//           <div className="rounded-lg bg-white shadow-lg p-6 max-w-3xl mx-auto">
//             {/* Section Header with Back Button */}
//             <div className="bg-[#aad8d7] rounded-lg p-3 mb-4 shadow-md">
//               <div className="flex justify-between items-center">
//                 <div className="flex items-center">
//                   <button 
//                     onClick={handleBack} 
//                     className="mr-3 px-3 py-1 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition duration-300 flex items-center text-sm"
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
//                     </svg>
//                     Back to Patients
//                   </button>
//                   <h2 className="text-xl font-bold text-gray-800">
//                     Patient Details
//                   </h2>
//                 </div>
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
            
//             {/* Patient Summary */}
//             <div className="mb-6 bg-[#eef7f7] rounded-lg p-4 shadow-md">
//               <h2 className="text-2xl font-bold mb-4 text-[#5a8c8b] border-b border-[#aad8d7] pb-2">
//                 Patient Profile
//               </h2>
              
//               <div className="flex flex-col md:flex-row gap-6">
//                 {/* Photo Section */}
//                 {selectedPatient.photo && (
//                   <div className="flex-shrink-0 flex justify-center">
//                     <div className="relative">
//                       <img 
//                         src={selectedPatient.photo} 
//                         alt={selectedPatient.name} 
//                         className="w-40 h-40 rounded-lg object-cover border-2 border-[#aad8d7] shadow-md" 
//                       />
//                       <div className="absolute -bottom-2 -right-2 bg-[#aad8d7] text-gray-800 rounded-full px-2 py-1 text-xs font-bold">
//                         Verified
//                       </div>
//                     </div>
//                   </div>
//                 )}
                
//                 {/* Personal Details Section */}
//                 <div className="flex-grow">
//                   <div className="mb-4">
//                     <h3 className="text-xl font-bold text-[#5a8c8b] mb-2">
//                       {selectedPatient.name}
//                     </h3>
//                   </div>
                  
//                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
//                     <div className="bg-white rounded-lg p-3 shadow-sm">
//                       <p className="text-gray-600 text-sm font-medium">Age</p>
//                       <p className="font-bold text-lg">{selectedPatient.age} years</p>
//                     </div>
//                     <div className="bg-white rounded-lg p-3 shadow-sm">
//                       <p className="text-gray-600 text-sm font-medium">Doctor</p>
//                       <p className="font-bold text-lg">{selectedPatient.doctor}</p>
//                     </div>
//                     <div className="bg-white rounded-lg p-3 shadow-sm">
//                       <p className="text-gray-600 text-sm font-medium">Last Visit</p>
//                       <p className="font-bold text-lg">{formatDate(selectedPatient.lastVisit)}</p>
//                     </div>
//                   </div>
                  
//                   <div className="bg-white rounded-lg p-3 shadow-sm">
//                     <p className="text-gray-600 text-sm font-medium mb-1">Medical History</p>
//                     <p className="p-2 bg-gray-50 rounded border">{selectedPatient.medicalHistory}</p>
//                   </div>
//                 </div>
//               </div>
//             </div>
            
//             {/* Prescriptions Section */}
//             <div className="mb-6">
//               <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm3 1h6v4H7V5zm8 8V7H5v6h10zM7 15h6v-2H7v2z" clipRule="evenodd" />
//                 </svg>
//                 Past Prescriptions
//               </h3>
//               <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
//                 {selectedPatient.pastPrescriptions && Object.entries(selectedPatient.pastPrescriptions).length > 0 ? (
//                   <ul className="divide-y divide-gray-200">
//                     {Object.entries(selectedPatient.pastPrescriptions)
//                       .sort((a, b) => {
//                         // Parse dates and sort in descending order (newest first)
//                         const dateA = new Date(a[0]);
//                         const dateB = new Date(b[0]);
//                         return dateB.getTime() - dateA.getTime();
//                       })
//                       .map(([date, prescription]) => (
//                         <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
//                           <div className="flex flex-col sm:flex-row">
//                             <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">{formatDate(date)}:</span>
//                             <span className="flex-1">{prescription}</span>
//                           </div>
//                         </li>
//                       ))}
//                   </ul>
//                 ) : (
//                   <p className="text-gray-500 italic">No past prescriptions found</p>
//                 )}
//               </div>
              
//               {/* Add New Prescription */}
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
//                     disabled={!newPrescription.trim()}
//                     className={`px-4 py-2 text-white rounded flex items-center justify-center transition duration-300 ${newPrescription.trim() ? 'bg-green-500 hover:bg-green-600' : 'bg-gray-400 cursor-not-allowed'}`}
//                   >
//                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
//                       <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
//                     </svg>
//                     Add
//                   </button>
//                 </div>
//               </div>
//             </div>
            
//             {/* Caregiver Monitoring Section - Read-only for doctor */}
//             <div className="mb-6">
//               <h3 className="text-lg font-semibold my-3 text-[#5a8c8b] border-b pb-2 flex items-center">
//                 <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
//                   <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2h-1V9a1 1 0 00-1-1z" clipRule="evenodd" />
//                 </svg>
//                 Caregiver Monitoring Notes
//               </h3>
//               <div className="bg-gray-50 rounded-lg p-3 mb-4 max-h-60 overflow-y-auto border border-gray-200">
//                 {selectedPatient.caregiverMonitoring && Object.entries(selectedPatient.caregiverMonitoring).length > 0 ? (
//                   <ul className="divide-y divide-gray-200">
//                     {Object.entries(selectedPatient.caregiverMonitoring)
//                       .sort((a, b) => {
//                         // Parse dates and sort in descending order (newest first)
//                         const dateA = new Date(a[0]);
//                         const dateB = new Date(b[0]);
//                         return dateB.getTime() - dateA.getTime();
//                       })
//                       .map(([date, observation]) => (
//                         <li key={date} className="py-2 hover:bg-gray-100 px-2 rounded">
//                           <div className="flex flex-col sm:flex-row">
//                             <span className="text-sm font-semibold text-[#5a8c8b] sm:w-24 mb-1 sm:mb-0">{date}:</span>
//                             <span className="flex-1">{observation}</span>
//                           </div>
//                         </li>
//                       ))}
//                   </ul>
//                 ) : (
//                   <p className="text-gray-500 italic">No monitoring notes found</p>
//                 )}
//               </div>
//             </div>
            
//             {/* Footer */}
//             <div className="mt-8 pt-4 border-t text-center text-sm text-gray-500">
//               <p>© 2025 MediScan - Doctor Portal</p>
//             </div>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default DoctorInterface;