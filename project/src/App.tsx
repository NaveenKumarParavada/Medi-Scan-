

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Login from './components/Login';
import { AuthProvider} from './context/AuthContext';
import Meow from './components/Meow';
import Doctor from './components/doctor';

function App() {
  return (
    // <FaceRecognition/>
    <AuthProvider>
      <Router>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100"
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/dashboard"
              element={
                  <Meow />
              }
            />
            <Route path="/doctor" element={<Doctor />} />
            <Route path="/" element={<Navigate to="/login" />} />
          </Routes>
        </motion.div>
      </Router>
    </AuthProvider>
  );
}

export default App;