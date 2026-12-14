'use client';

import { useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import styles from '@/features/attendance/attendance.module.css';

// Shows a child's QR card, ready to print and give to the parent.
// The QR code holds the child's code (e.g. "WWS-0001"), which the teacher scans.
export default function ChildQrDialog({ child, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className={styles.dialogBackdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="qr-dialog-title">{child.name}</h2>
        <p>
          {child.code} · {child.classroom}
        </p>
        <QRCodeSVG value={child.code} size={220} level="H" marginSize={2} title={`QR code for ${child.name}`} />
        <p className="page-sub">Print this card for the parent. The teacher scans it at drop-off and pick-up.</p>
        <div className="row-actions">
          <button type="button" className="button button-primary button-small" onClick={() => window.print()}>
            Print
          </button>
          <button ref={closeRef} type="button" className="button button-secondary button-small" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
