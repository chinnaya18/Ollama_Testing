import { useState, useEffect } from "react";
import SplashScreen from "./components/SplashScreen";
import ChatApp from "./components/ChatApp";
import "./App.css";

function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [appVisible, setAppVisible] = useState(false);

  useEffect(() => {
    // Start fading the splash after 1.8 seconds
    const fadeTimer = setTimeout(() => {
      setSplashFading(true);
    }, 1800);

    // Remove splash and show app after 2.3 seconds
    const removeTimer = setTimeout(() => {
      setShowSplash(false);
      setAppVisible(true);
    }, 2300);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  return (
    <>
      {showSplash && <SplashScreen fading={splashFading} />}
      <ChatApp visible={appVisible} />
    </>
  );
}

export default App;
