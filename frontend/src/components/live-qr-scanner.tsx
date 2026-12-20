import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { CameraOff, ImageUp, RefreshCw } from "lucide-react";
import { tr, useAppLanguage } from "@/lib/i18n";

type LiveQrScannerProps = {
  onScan: (decodedText: string) => void;
  /** Keep camera running after a scan (true for attendance, false for login/lookup) */
  continuous?: boolean;
  /** Optional hint shown below the live camera feed */
  hint?: string;
};

type CameraInfo = {
  id: string;
  label: string;
};

export function LiveQrScanner({
  onScan,
  continuous = true,
  hint,
}: LiveQrScannerProps) {
  const { lang } = useAppLanguage();
  const effectiveHint = hint ?? tr(lang, "Point your camera at a student QR card", "विद्यार्थी QR कार्डकडे कॅमेरा धरा");
  const rawId = useId();
  const containerId = `live-qr-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
    scanFile: (file: File, showImage?: boolean) => Promise<string>;
    isScanning: boolean;
  } | null>(null);

  const lastScanRef = useRef<{ text: string; time: number }>({ text: "", time: 0 });

  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [activeCamIndex, setActiveCamIndex] = useState(0);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [flash, setFlash] = useState(false);

  const triggerScan = (decodedText: string) => {
    const now = Date.now();
    // Prevent duplicate rapid triggers for the same QR within 2.5 seconds
    if (decodedText === lastScanRef.current.text && now - lastScanRef.current.time < 2500) {
      return;
    }
    lastScanRef.current = { text: decodedText, time: now };

    setFlash(true);
    setTimeout(() => setFlash(false), 320);

    try {
      navigator.vibrate?.(120);
    } catch {
      // Ignore if vibration API unavailable
    }

    onScanRef.current(decodedText);
  };

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      setStatus("starting");
      setErrorMsg("");

      // Check insecure context on mobile browsers (camera API requires HTTPS or localhost)
      if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        setStatus("error");
        setErrorMsg(
          tr(
            lang,
            "Live camera requires HTTPS on phones. Open via https:// (or localhost on PC), or use Upload QR Image below.",
            "फोनवर थेट कॅमेरा वापरण्यासाठी HTTPS आवश्यक आहे. https:// (किंवा PC वर localhost) वापरा, किंवा खालील QR प्रतिमा अपलोड करा."
          )
        );
        return;
      }

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setErrorMsg(
          tr(
            lang,
            "Camera API is not supported in this browser. Try Chrome/Safari or Upload QR Image.",
            "या ब्राउझरमध्ये कॅमेरा समर्थित नाही. Chrome/Safari वापरा किंवा QR प्रतिमा अपलोड करा."
          )
        );
        return;
      }

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        // Discover available cameras (labels appear after permission)
        let discovered: CameraInfo[] = [];
        try {
          discovered = await Html5Qrcode.getCameras();
          if (!cancelled) setCameras(discovered);
        } catch {
          discovered = [];
        }

        const instance = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = instance;

        // Prefer back/rear camera on phones
        let cameraConfig: string | MediaTrackConstraints = { facingMode: "environment" };
        if (discovered.length > 0) {
          const picked = discovered[activeCamIndex % discovered.length];
          if (picked?.id) {
            cameraConfig = picked.id;
          }
        }

        const config = {
          fps: 15,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(180, Math.min(280, Math.floor(minEdge * 0.72)));
            return { width: size, height: size };
          },
          aspectRatio: 1.0,
        };

        await instance.start(
          cameraConfig,
          config,
          (decodedText) => {
            triggerScan(decodedText);
            if (!continuous) {
              instance.stop().catch(() => {});
            }
          },
          () => {
            // Frame had no QR code; normal in continuous scanning
          }
        );

        if (!cancelled) {
          setStatus("scanning");
        } else {
          await instance.stop().catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err ?? "");
        setStatus("error");
        if (/notallowed|permission/i.test(msg)) {
          setErrorMsg(
            tr(
              lang,
              "Camera permission denied. Allow camera access in your browser address bar settings and try again.",
              "कॅमेरा परवानगी नाकारली आहे. ब्राउझर सेटिंग्जमध्ये कॅमेरा परवानगी द्या आणि पुन्हा प्रयत्न करा."
            )
          );
        } else if (/notfound|requested device not found/i.test(msg)) {
          setErrorMsg(
            tr(lang, "No camera found on this device. Use Upload QR Image below.", "या डिव्हाइसवर कॅमेरा आढळला नाही. खालील QR प्रतिमा अपलोड करा.")
          );
        } else {
          setErrorMsg(
            msg || tr(lang, "Could not start the camera. Try Upload QR Image below.", "कॅमेरा सुरू करता आला नाही. खालील QR प्रतिमा अपलोड करा.")
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        Promise.resolve()
          .then(() => (inst.isScanning ? inst.stop() : undefined))
          .catch(() => {})
          .finally(() => {
            try {
              inst.clear();
            } catch {
              // Ignore clear errors after unmount
            }
          });
      }
    };
  }, [activeCamIndex, containerId, continuous]);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const tempId = `${containerId}-file`;
      let tempDiv = document.getElementById(tempId);
      if (!tempDiv) {
        tempDiv = document.createElement("div");
        tempDiv.id = tempId;
        tempDiv.style.display = "none";
        document.body.appendChild(tempDiv);
      }
      const fileScanner = new Html5Qrcode(tempId, { verbose: false });
      const decoded = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      triggerScan(decoded);
    } catch {
      setErrorMsg(tr(lang, "No QR code detected in that image. Please try a clearer photo.", "त्या प्रतिमेमध्ये QR कोड आढळला नाही. कृपया स्पष्ट फोटो वापरून पहा."));
    }
  }

  return (
    <div className="live-qr-wrapper">
      <div className={`live-qr-viewport${flash ? " is-flash" : ""}`}>
        <div id={containerId} className="live-qr-video" />
        {status === "scanning" ? (
          <div className="live-qr-overlay" aria-hidden="true">
            <span className="live-qr-laser" />
          </div>
        ) : null}
        {status === "starting" ? (
          <div className="live-qr-state">{tr(lang, "Opening live camera…", "थेट कॅमेरा उघडत आहे…")}</div>
        ) : null}
        {status === "error" ? (
          <div className="live-qr-state is-error">
            <CameraOff size={28} />
            <span>{errorMsg}</span>
          </div>
        ) : null}
      </div>

      <div className="live-qr-toolbar">
        <span className="live-qr-hint">
          {status === "scanning" ? `● ${tr(lang, "Live", "थेट")} · ${effectiveHint}` : effectiveHint}
        </span>
        <div className="live-qr-actions">
          {cameras.length > 1 ? (
            <button
              type="button"
              className="soft-button"
              onClick={() => setActiveCamIndex((i) => (i + 1) % cameras.length)}
            >
              <RefreshCw size={15} /> {tr(lang, "Switch camera", "कॅमेरा बदला")}
            </button>
          ) : null}
          <label className="soft-button" style={{ cursor: "pointer" }}>
            <ImageUp size={15} /> {tr(lang, "Upload QR image", "QR प्रतिमा अपलोड करा")}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              style={{ display: "none" }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
