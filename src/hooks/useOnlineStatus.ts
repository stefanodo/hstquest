import { useEffect, useState } from "react";

/*
 * useOnlineStatus: conectividad del navegador en tiempo real.
 * La raíz lo usa para avisar con un toast si se pierde la conexión
 * (el guardado en el servidor fallaría) y para celebrarlo al volver.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  return online;
}
