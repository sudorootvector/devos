import React, { useState } from 'react';
import { Rocket, FolderKanban, Code2, Sparkles, CheckCircle2 } from 'lucide-react';
import { useApp } from '../store/useAppStore';

const STEPS = [
  {
    icon: Rocket,
    title: 'Welcome to DevOS',
    body: 'DevOS brings your projects, VS Code, OpenCode AI, APIs, databases, testing, and automations into one clean workspace. You can learn the core workflow in under 5 minutes.',
  },
  {
    icon: FolderKanban,
    title: '1. Create or open your Sample Project',
    body: 'DevOS already created a safe "Welcome Sample App" for you. Open Projects anytime to create new apps from templates or import existing folders.',
  },
  {
    icon: Code2,
    title: '2. Open in Code Studio & Run',
    body: 'Browse project files, launch Visual Studio Code with one click, start your local development server, and view live output directly inside DevOS.',
  },
  {
    icon: Sparkles,
    title: '3. Ask OpenCode for Help',
    body: 'Open AI Sessions to chat with your AI coding assistant. Destructive actions, API calls, and file modifications always ask for your permission first.',
  },
];

export function OnboardingModal() {
  const { onboardingOpen, setOnboardingOpen, updateSettings, setSection } = useApp();
  const [step, setStep] = useState(0);

  if (!onboardingOpen) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  const finish = async (goTo?: 'projects' | 'code-studio' | 'learning') => {
    await updateSettings({ onboardingCompleted: true });
    setOnboardingOpen(false);
    setStep(0);
    if (goTo) setSection(goTo);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal" style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <div className="row">
            <span className="badge badge-accent">5-Minute Guide</span>
            <span className="muted" style={{ fontSize: 12 }}>Step {step + 1} of {STEPS.length}</span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => finish()}>Skip</button>
        </div>
        <div className="modal-body" style={{ textAlign: 'center', padding: '28px 28px 20px' }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', placeItems: 'center', margin: '0 auto 6px' }}>
            <Icon size={26} />
          </div>
          <h2 style={{ margin: 0, fontSize: 20 }}>{current.title}</h2>
          <p className="secondary" style={{ margin: 0, lineHeight: 1.6 }}>{current.body}</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                style={{
                  width: idx === step ? 22 : 8,
                  height: 6,
                  borderRadius: 99,
                  background: idx === step ? 'var(--accent)' : 'var(--border)',
                  transition: 'all 0.2s',
                }}
              />
            ))}
          </div>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
            Back
          </button>
          <div className="row">
            {isLast ? (
              <>
                <button type="button" className="btn" onClick={() => finish('learning')}>Open Tutorials</button>
                <button type="button" className="btn btn-primary" onClick={() => finish('code-studio')}>
                  <CheckCircle2 size={14} /> Open Sample Project
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
