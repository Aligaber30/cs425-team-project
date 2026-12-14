'use client';

import { QRCodeSVG } from 'qrcode.react';
import styles from '@/features/attendance/attendance.module.css';

// A child's QR code, small enough for a card. The teacher scans it at drop-off and pick-up.
export default function ChildQr({ code, name, size = 140 }) {
  return (
    <div className={styles.qrBox}>
      <QRCodeSVG value={code} size={size} level="H" marginSize={1} title={`QR code for ${name}`} />
      <p>{code}</p>
    </div>
  );
}
