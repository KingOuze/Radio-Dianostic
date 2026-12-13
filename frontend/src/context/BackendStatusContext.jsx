import { createContext, useContext, useEffect, useState } from "react";

const BackendStatusContext = createContext(null);
import { API_URL } from '../services/api';

export function BackendStatusProvider({ children }) {
  const [backendStatus, setBackendStatus] = useState("checking"); // "healthy" | "not_ready" | "unavailable" | "checking"$
  const [aiStatus, setAiStatus] = useState("checking"); // "healthy" | "not_ready" | "unavailable" | "checking"

  useEffect(() => {
    let active = true;

    async function checkStatus() {
      try {
        const res = await fetch(`${API_URL}/health`);
        const data = await res.json();
        if(data.backend?.status === "healthy" && data.ai?.status === "healthy") {
          setBackendStatus("healthy");
          setAiStatus("healthy");
        } else if(data.backend?.status === "not_ready" || data.ai?.status === "not_ready") {
          setBackendStatus(data.backend?.status || "unavailable");
          setAiStatus(data.ai?.status || "unavailable");
        } else {
          setBackendStatus("not_found");
          setAiStatus("not_found");
        }
        
      } catch {
        if (!active) return;
        setBackendStatus("unavailable");
        setAiStatus("unavailable");
      }
    }

    checkStatus();
    const interval = setInterval(checkStatus, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <BackendStatusContext.Provider value={{ backend: { status: backendStatus }, ai: { status: aiStatus } }}>
      {children}
    </BackendStatusContext.Provider>
  );
}

export function useBackendStatus() {
  return useContext(BackendStatusContext);
}
