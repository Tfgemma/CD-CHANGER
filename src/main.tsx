import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-mono/400.css";
import "@fontsource/space-mono/400-italic.css";
import "@fontsource/space-mono/700.css";
import "@fontsource/orbitron/700.css";
import "./index.css";
import App from "./App";
import { useStore } from "./store";

const Init = () => {
  const init = useStore((s) => s.init);
  useEffect(() => {
    init();
  }, [init]);
  return null;
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Init />
  </StrictMode>
);
