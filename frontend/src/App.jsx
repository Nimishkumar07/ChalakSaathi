import { BrowserRouter, Routes, Route } from 'react-router-dom';
import ExpenseDiagnostic from './pages/ExpenseDiagnostic.jsx';
import LandingPage from './pages/LandingPage.jsx';
import SpeechDiagnostic from './pages/SpeechDiagnostic.jsx';
import VoiceEngineDiagnostic from './pages/VoiceEngineDiagnostic.jsx';
import { ProductProviders } from './context/ProductContext.jsx';
import { ProductErrorBoundary } from './components/ProductUI.jsx';
import DriverLayout from './layouts/DriverLayout.jsx';
import DriverHome from './pages/DriverHome.jsx';
import DriverExpenses from './pages/DriverExpenses.jsx';
import DriverTrip from './pages/DriverTrip.jsx';
import DriverSettings from './pages/DriverSettings.jsx';
import OwnerPreview from './pages/OwnerPreview.jsx';

export default function App() {
  return (
    <ProductProviders><BrowserRouter><ProductErrorBoundary>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<DriverLayout />}>
          <Route path="/driver" element={<DriverHome />} />
          <Route path="/driver/expenses" element={<DriverExpenses />} />
          <Route path="/driver/trip" element={<DriverTrip />} />
          <Route path="/settings" element={<DriverSettings />} />
        </Route>
        <Route path="/owner" element={<OwnerPreview />} />
        <Route path="/diagnostics/expenses" element={<ExpenseDiagnostic />} />
        <Route path="/diagnostics/speech" element={<SpeechDiagnostic />} />
        <Route path="/diagnostics/voice-engine" element={<VoiceEngineDiagnostic />} />
      </Routes>
    </ProductErrorBoundary></BrowserRouter></ProductProviders>
  );
}
