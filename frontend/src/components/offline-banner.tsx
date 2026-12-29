"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();

    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-center text-xs font-bold text-white shadow-sm sm:text-sm"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>ইন্টারনেট সংযোগ নেই। সংযোগ ফিরে এলে অ্যাপটি আবার স্বাভাবিকভাবে কাজ করবে।</span>
    </div>
  );
}
