import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import SpeechDiagnostic from './pages/SpeechDiagnostic.jsx';
import VoiceEngineDiagnostic from './pages/VoiceEngineDiagnostic.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/diagnostics/speech" element={<SpeechDiagnostic />} />
        <Route path="/diagnostics/voice-engine" element={<VoiceEngineDiagnostic />} />
      </Routes>
    </BrowserRouter>
  );
}
