import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import Hero from './components/Hero';
import WhatIsThis from './components/WhatIsThis';
import Capabilities from './components/Capabilities';
import Pipeline from './components/Pipeline';
import LatencyBreakdown from './components/LatencyBreakdown';
import EngineeringHighlights from './components/EngineeringHighlights';
import Footer from './components/Footer';

const Divider = () => <div className="section-divider" />;

function App() {
  const assistant = useVoiceAssistant();

  return (
    <div style={{ background: '#080810', minHeight: '100vh' }}>
      <Hero assistant={assistant} />
      <Divider />
      <WhatIsThis />
      <Divider />
      <Capabilities />
      <Divider />
      <Pipeline status={assistant.status} />
      <Divider />
      <LatencyBreakdown metrics={assistant.metrics} />
      <Divider />
      <EngineeringHighlights />
      <Footer />
    </div>
  );
}

export default App;
