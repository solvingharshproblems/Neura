import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

if (/^#\/(?:subjects\/|dashboard$|library$|progress$)/.test(location.hash)) {
  history.replaceState(null, "", location.hash.slice(1));
}
createRoot(document.getElementById("root")).render(<App />);
import "./theme.css";
