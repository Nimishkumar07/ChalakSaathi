import { Link } from 'react-router-dom';
import { Mic, TruckIcon, BarChart3, ArrowRight, Volume2 } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero */}
      <section className="bg-navy text-off-white flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="max-w-2xl mx-auto">
          {/* Logo / Brand */}
          <div className="mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-amber/15 mb-4">
              <TruckIcon className="w-10 h-10 text-amber" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
              Chalak<span className="text-amber">Saathi</span>
            </h1>
            <p className="mt-2 text-lg text-amber font-medium">
              हर सफ़र का साथी
            </p>
          </div>

          {/* Tagline */}
          <p className="text-xl sm:text-2xl font-semibold text-off-white/90 mb-3">
            Speak. Track. Settle.
          </p>
          <p className="text-base sm:text-lg text-slate-muted max-w-lg mx-auto leading-relaxed">
            Voice-first expense tracking for truck drivers and fleet owners.
            Record fuel, tolls, food and repairs by speaking — in Hindi or English.
          </p>

          <Link to="/diagnostics/expenses" className="btn-primary">Expense verification (M2)</Link>
          {/* Speech & Voice Engine diagnostic CTAs */}
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/diagnostics/speech"
              className="inline-flex items-center gap-2 bg-amber hover:bg-amber-dark text-navy font-semibold
                         px-6 py-3.5 rounded-2xl text-base transition-colors duration-200 shadow-lg shadow-amber/20"
            >
              <Volume2 className="w-5 h-5" />
              Speech Diagnostic (M0)
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/diagnostics/voice-engine"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-off-white font-semibold
                         px-6 py-3.5 rounded-2xl text-base transition-colors duration-200 border border-white/15"
            >
              <Mic className="w-5 h-5 text-amber" />
              Voice Engine Diagnostic (M1)
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
          <p className="mt-3 text-sm text-slate-muted">
            Verify browser Hindi STT/TTS and test the M1 voice intelligence engine
          </p>
        </div>
      </section>

      {/* Feature preview cards */}
      <section className="bg-off-white px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-navy text-center mb-10">
            How it works
          </h2>
          <div className="grid sm:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Mic className="w-7 h-7 text-amber" />}
              title="Speak"
              description="Record expenses with your voice in Hindi or English while safely parked."
            />
            <FeatureCard
              icon={<TruckIcon className="w-7 h-7 text-amber" />}
              title="Track"
              description="See fuel, tolls, food and repair costs against your trip advance in real time."
            />
            <FeatureCard
              icon={<BarChart3 className="w-7 h-7 text-amber" />}
              title="Settle"
              description="Fleet owners see the same records instantly — settle trips without disputes."
            />
          </div>
        </div>
      </section>

      {/* Demo entry (placeholder for future milestones) */}
      <section className="bg-navy/5 px-6 py-14 border-t border-navy/10">
        <div className="max-w-md mx-auto text-center">
          <h3 className="text-lg font-semibold text-navy mb-6">
            Try the demo
          </h3>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <DemoButton
              label="🚛 Driver Demo"
              sublabel="Coming in M2"
              disabled
            />
            <DemoButton
              label="📊 Owner Demo"
              sublabel="Coming in M4"
              disabled
            />
          </div>
          <p className="mt-4 text-xs text-slate-muted">
            Demo mode — no signup required. All data is isolated and temporary.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy text-slate-muted text-center py-6 text-sm">
        <p>
          ChalakSaathi — Scaler × Wispr Hackathon 2026
        </p>
        <p className="mt-1 text-xs">
          React 19 · Tailwind v4 · Express · MongoDB
        </p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-navy/5 text-center">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-amber/10 mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-navy mb-2">{title}</h3>
      <p className="text-sm text-slate-muted leading-relaxed">{description}</p>
    </div>
  );
}

function DemoButton({ label, sublabel, disabled }) {
  return (
    <button
      disabled={disabled}
      className="flex-1 px-6 py-3 rounded-xl font-medium transition-colors duration-200
                 disabled:opacity-50 disabled:cursor-not-allowed
                 bg-white border border-navy/15 text-navy hover:bg-navy/5"
    >
      <span className="block text-base">{label}</span>
      {sublabel && (
        <span className="block text-xs text-slate-muted mt-0.5">{sublabel}</span>
      )}
    </button>
  );
}
