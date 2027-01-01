import { useEffect, useState } from 'react';
import { Compass, Navigation } from 'lucide-react';
import { useKeepScreenAwake } from '../utils/keepAwake';
import { getCardinalDirection } from '../utils/prayerEngine';

interface QiblaCompassProps {
  bearing: number | null;
  cityLabel: string;
  lat: number;
  lng: number;
  onOpenSettings: () => void;
}

type OrientationStatus = 'idle' | 'active' | 'unsupported' | 'denied';

interface DeviceOrientationEventWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function QiblaCompass({
  bearing,
  cityLabel,
  lat,
  lng,
  onOpenSettings,
}: QiblaCompassProps) {
  useKeepScreenAwake(true);
  const [heading, setHeading] = useState<number | null>(null);
  const [orientationStatus, setOrientationStatus] =
    useState<OrientationStatus>('idle');

  useEffect(() => {
    if (orientationStatus !== 'active') return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitEvent = event as DeviceOrientationEventWithWebkit;
      if (typeof webkitEvent.webkitCompassHeading === 'number') {
        setHeading(((webkitEvent.webkitCompassHeading % 360) + 360) % 360);
        return;
      }
      if (typeof event.alpha === 'number') {
        const compassHeading = ((360 - event.alpha) % 360 + 360) % 360;
        setHeading(compassHeading);
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [orientationStatus]);

  const handleEnableLiveCompass = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setOrientationStatus('unsupported');
      return;
    }

    const ctor = window.DeviceOrientationEvent as unknown as DeviceOrientationConstructorWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const result = await ctor.requestPermission();
        if (result === 'granted') {
          setOrientationStatus('active');
        } else {
          setOrientationStatus('denied');
        }
      } catch {
        setOrientationStatus('denied');
      }
      return;
    }

    setOrientationStatus('active');
  };

  if (bearing === null) {
    return (
      <div
        className="rounded-xl border p-4 text-center text-xs"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
          color: 'var(--muted)',
        }}
      >
        <p>Qibla bearing unavailable for current coordinates.</p>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-2 font-semibold underline"
          style={{ color: 'var(--accent)' }}
        >
          Update coordinates in Settings
        </button>
      </div>
    );
  }

  const dialRotation = heading !== null ? -heading : 0;
  const qiblaAngle = bearing;
  const cardinal = getCardinalDirection(bearing);

  return (
    <div className="flex flex-col items-center gap-3 pt-1">
      <div className="relative flex h-52 w-52 items-center justify-center">
        <svg
          viewBox="0 0 220 220"
          className="h-full w-full"
          role="img"
          aria-label={`Qibla compass pointing ${bearing.toFixed(1)} degrees ${cardinal}`}
        >
          {/* Outer Ring */}
          <circle
            cx="110"
            cy="110"
            r="98"
            fill="var(--elevated)"
            stroke="var(--border)"
            strokeWidth="2"
          />
          <circle
            cx="110"
            cy="110"
            r="84"
            fill="none"
            stroke="var(--border)"
            strokeDasharray="3 5"
            strokeWidth="1"
          />

          {/* Rotating Dial Group (static North-up unless live orientation is enabled) */}
          <g
            transform={`rotate(${dialRotation} 110 110)`}
            style={{ transition: 'transform 160ms linear' }}
          >
            {/* Tick marks every 30 degrees */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const deg = idx * 30;
              const isMajor = deg % 90 === 0;
              return (
                <line
                  key={deg}
                  x1="110"
                  y1={isMajor ? '14' : '18'}
                  x2="110"
                  y2={isMajor ? '24' : '22'}
                  stroke={isMajor ? 'var(--text)' : 'var(--muted)'}
                  strokeWidth={isMajor ? '2' : '1.2'}
                  transform={`rotate(${deg} 110 110)`}
                />
              );
            })}

            {/* Cardinal Labels */}
            <text
              x="110"
              y="40"
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="var(--danger)"
            >
              N
            </text>
            <text
              x="181"
              y="114"
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--muted)"
            >
              E
            </text>
            <text
              x="110"
              y="188"
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--muted)"
            >
              S
            </text>
            <text
              x="39"
              y="114"
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--muted)"
            >
              W
            </text>

            {/* Qibla Needle pointing toward Kaaba */}
            <g transform={`rotate(${qiblaAngle} 110 110)`}>
              <line
                x1="110"
                y1="110"
                x2="110"
                y2="34"
                stroke="var(--accent)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <polygon
                points="110,20 102,38 118,38"
                fill="var(--accent)"
              />
              {/* Kaaba marker icon dot */}
              <rect
                x="105"
                y="46"
                width="10"
                height="10"
                rx="2"
                fill="var(--bg)"
                stroke="var(--accent)"
                strokeWidth="1.5"
              />
              {/* Tail line */}
              <line
                x1="110"
                y1="110"
                x2="110"
                y2="144"
                stroke="var(--muted)"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.5"
              />
            </g>
          </g>

          {/* Center Pivot */}
          <circle cx="110" cy="110" r="6" fill="var(--accent)" />
          <circle cx="110" cy="110" r="2.5" fill="var(--bg)" />
        </svg>
      </div>

      {/* Bearing Readout */}
      <div className="text-center">
        <p className="text-2xl font-bold tabular-nums tracking-tight">
          {bearing.toFixed(1)}°{' '}
          <span className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
            {cardinal}
          </span>
        </p>
        <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
          {cityLabel} · {lat.toFixed(4)}, {lng.toFixed(4)}
        </p>
      </div>

      {/* Actions */}
      <div className="flex w-full items-center justify-center gap-2">
        {orientationStatus === 'active' ? (
          <button
            type="button"
            onClick={() => {
              setOrientationStatus('idle');
              setHeading(null);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>
              {heading !== null
                ? `Live Compass (${Math.round(heading)}°)`
                : 'Waiting for sensor…'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleEnableLiveCompass()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <Compass className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Enable Live Sensor</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex min-h-[40px] items-center rounded-xl border px-3 text-xs font-medium"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          Edit Coords
        </button>
      </div>

      {orientationStatus === 'unsupported' && (
        <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
          Device compass sensor not available — showing static North-up bearing.
        </p>
      )}
      {orientationStatus === 'denied' && (
        <p className="text-[11px]" style={{ color: 'var(--danger)' }}>
          Compass permission denied — showing static North-up bearing.
        </p>
      )}
    </div>
  );
}
