'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './attendance.module.css';

// Reads QR codes with the device camera (html5-qrcode, loaded only when the camera is
// turned on). Calls onScan(code) once per code; the same code is ignored for 3 seconds
// so one card held in front of the camera is not scanned twice.
export default function QrCamera({ onScan }) {
  const regionId = `qr-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const onScanRef = useRef(onScan);
  const [phase, setPhase] = useState('starting');
  const [error, setError] = useState('');

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let cancelled = false;
    let scanner = null;
    let last = { code: '', at: 0 };

    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        scanner = new Html5Qrcode(regionId, { verbose: false });
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text) => {
            const now = Date.now();
            if (text === last.code && now - last.at < 3000) return;
            last = { code: text, at: now };
            onScanRef.current?.(text);
          },
          () => {}, // "no code in this frame": not an error
        );
        if (cancelled) {
          await scanner.stop().catch(() => {});
          return;
        }
        setPhase('running');
      } catch (err) {
        if (cancelled) return;
        setPhase('error');
        setError(cameraMessage(err));
      }
    })();

    return () => {
      cancelled = true;
      if (scanner?.isScanning) {
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {});
      }
    };
  }, [regionId]);

  return (
    <div>
      <div id={regionId} className={styles.camera} aria-label="Camera view" />
      {phase === 'starting' ? (
        <p className={styles.hint} role="status">Starting the camera. Choose Allow if the browser asks.</p>
      ) : null}
      {phase === 'running' ? (
        <p className={styles.hint}>Hold the child&apos;s QR card in front of the camera.</p>
      ) : null}
      {error ? (
        <p className="form-error-box" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function cameraMessage(err) {
  const name = err?.name || '';
  const text = String(err?.message || err || '');
  if (name === 'NotAllowedError' || /permission/i.test(text)) {
    return 'The camera is blocked. Allow it in the address bar and try again, or type the code instead.';
  }
  if (name === 'NotFoundError' || /not found|no camera/i.test(text)) {
    return 'No camera was found on this device. Type the code instead.';
  }
  if (name === 'NotReadableError') {
    return 'Another app is using the camera. Close it and try again, or type the code instead.';
  }
  return 'The camera could not start. Type the code instead.';
}
