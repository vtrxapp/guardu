"use client";

import { useEffect, useState } from "react";
import { subscribeToPush, unsubscribeFromPush } from "./actions";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

type Status = "checking" | "unsupported" | "unavailable" | "enabled" | "disabled" | "denied";

// Lets a resident turn on push notifications for their own visitors being
// let in or turned away at the gate. Where the browser can't do that, it
// says so instead of offering a switch that does nothing.
export function PushNotificationsToggle() {
  const [status, setStatus] = useState<Status>("checking");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!cancelled) setStatus(sub ? "enabled" : "disabled");
    }
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setPending(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        return;
      }
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        setStatus("unavailable");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON();
      if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
        await subscribeToPush({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        });
      }
      setStatus("enabled");
    } finally {
      setPending(false);
    }
  }

  async function disable() {
    setPending(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await unsubscribeFromPush(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("disabled");
    } finally {
      setPending(false);
    }
  }

  const working = status === "enabled" || status === "disabled";
  const helperText = {
    checking: "Know when your visitors are let in or turned away.",
    enabled: "Know when your visitors are let in or turned away.",
    disabled: "Know when your visitors are let in or turned away.",
    denied: "Blocked in your browser's settings. Allow notifications for this site to turn them on.",
    unavailable: "Not set up yet. Try again later.",
    unsupported: "This browser can't show them. On an iPhone, add Vaultex to your home screen and open it from there.",
  }[status];

  return (
    <label className={`flex items-center justify-between gap-4 ${working ? "cursor-pointer" : ""}`}>
      <span>
        <span className="block text-lg font-semibold">Visitor notifications</span>
        <span className="mt-0.5 block text-[15px] text-navy/65">{helperText}</span>
      </span>
      <span className={`relative inline-flex h-8 w-14 shrink-0 items-center ${pending || !working ? "opacity-50" : ""}`}>
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={status === "enabled"}
          disabled={pending || !working}
          onChange={(e) => (e.target.checked ? enable() : disable())}
        />
        <span className="absolute inset-0 rounded-full bg-navy/20 transition-colors peer-checked:bg-success-solid peer-focus-visible:ring-2 peer-focus-visible:ring-navy peer-focus-visible:ring-offset-2 ring-offset-card" />
        <span className="absolute left-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(.2,.8,.2,1)] peer-checked:translate-x-6 motion-reduce:transition-none" />
      </span>
    </label>
  );
}
