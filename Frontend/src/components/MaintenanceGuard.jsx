import React, { useState, useEffect, useContext } from 'react';
import { useLocation } from 'react-router-dom';
import MaintenanceScreen from "./MaintenanceScreen";
import { AuthContext } from "../context/AuthContext";
import { API_URL } from "../config.js";

const MaintenanceGuard = ({ children }) => {
  const { isLoaded, isAdmin } = useContext(AuthContext) || {};
  const { pathname } = useLocation();
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const checkMaintenance = async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      try {
        const res = await fetch(`${API_URL}/api/settings`, { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          if (isMounted) setIsMaintenanceMode(Boolean(data.maintenance_mode));
        }
      } catch (err) {
        if (err.name !== 'AbortError') console.error("Failed to check maintenance mode:", err);
      } finally {
        clearTimeout(timeoutId);
      }
    };

    checkMaintenance();
    const intervalId = setInterval(checkMaintenance, 300000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  if (isMaintenanceMode && isLoaded && !isAdmin && pathname !== "/login") {
    return <MaintenanceScreen />;
  }

  return children;
};

export default MaintenanceGuard;