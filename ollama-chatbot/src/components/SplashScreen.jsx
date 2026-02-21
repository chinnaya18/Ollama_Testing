import ollamaLogo from "/ollama.svg";

export default function SplashScreen({ fading }) {
  return (
    <div className={`splash-screen ${fading ? "fade-out" : ""}`}>
      <div className="logo-container">
        <div className="logo-glow" />
        <img src={ollamaLogo} alt="Ollama" className="logo-img" />
      </div>
      <h1>Ollama</h1>
      <p>Your Local AI Assistant</p>
      <div className="splash-loading-dots">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
