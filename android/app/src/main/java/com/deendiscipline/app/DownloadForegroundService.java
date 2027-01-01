package com.deendiscipline.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class DownloadForegroundService extends Service {
    public static final String CHANNEL_ID = "deengym_offline_downloads";
    public static final int NOTIFICATION_ID = 9101;
    public static final String ACTION_START = "com.deendiscipline.app.DOWNLOAD_START";
    public static final String ACTION_UPDATE = "com.deendiscipline.app.DOWNLOAD_UPDATE";
    public static final String ACTION_STOP = "com.deendiscipline.app.DOWNLOAD_STOP";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_TEXT = "text";
    public static final String EXTRA_PROGRESS = "progress";
    public static final String EXTRA_MAX = "max";

    private PowerManager.WakeLock wakeLock;
    private NotificationManager notificationManager;

    @Override
    public void onCreate() {
        super.onCreate();
        notificationManager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        createSilentChannel();
    }

    private void createSilentChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && notificationManager != null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Offline Downloads",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows progress while downloading Quran audio or subtitles.");
            channel.setSound(null, null);
            channel.enableVibration(false);
            channel.setShowBadge(false);
            notificationManager.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification(String title, String text, int progress, int max) {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, launchIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title != null ? title : "Downloading Quran Audio")
            .setContentText(text != null ? text : "Preparing download…")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(pendingIntent);

        if (max > 0) {
            builder.setProgress(max, Math.max(0, Math.min(progress, max)), false);
        } else {
            builder.setProgress(0, 0, true);
        }
        return builder.build();
    }

    private void acquireWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) return;
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "DeenGym:OfflineDownloadLock");
                // Safety cap: 60 minutes max
                wakeLock.acquire(60 * 60 * 1000L);
            }
        } catch (Exception ignored) {
            // Safe fallback on restricted OEM ROMs
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // Ignore double-release
        }
        wakeLock = null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            releaseWakeLock();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
            return START_NOT_STICKY;
        }

        String title = intent.getStringExtra(EXTRA_TITLE);
        String text = intent.getStringExtra(EXTRA_TEXT);
        int progress = intent.getIntExtra(EXTRA_PROGRESS, 0);
        int max = intent.getIntExtra(EXTRA_MAX, 114);
        Notification notification = buildNotification(title, text, progress, max);

        if (ACTION_START.equals(action)) {
            acquireWakeLock();
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                    );
                } else {
                    startForeground(NOTIFICATION_ID, notification);
                }
            } catch (Exception ignored) {
                // Gracefully avoid crash if OS blocks foreground start
            }
        } else if (ACTION_UPDATE.equals(action) && notificationManager != null) {
            try {
                notificationManager.notify(NOTIFICATION_ID, notification);
            } catch (Exception ignored) {
                // Ignore if notification permission revoked
            }
        }

        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        releaseWakeLock();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
