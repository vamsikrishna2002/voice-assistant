import React from 'react';

const Footer: React.FC = () => (
  <footer
    className="py-10 px-4 text-center"
    style={{ background: '#080810', borderTop: '1px solid rgba(255,255,255,0.06)' }}
  >
    <p className="text-slate-300 font-semibold text-base mb-1">Created by B. VAMSI KRISHNA</p>
    <p className="text-slate-600 text-sm">
      Built for real-time AI, streaming systems, and latency-aware voice interaction.
    </p>
  </footer>
);

export default Footer;
