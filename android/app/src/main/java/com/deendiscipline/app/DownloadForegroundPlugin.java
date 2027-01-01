package com.deendiscipline.app;

import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DownloadForeground")
public class DownloadForegroundPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        String title = call.getString("title", "Downloading Quran Audio");
        String text = call.getString("text", "Starting…");
        int progress = call.getInt("progress", 0);
        int max = call.getInt("max", 114);

        try {
            Intent intent = new Intent(ctx, DownloadForegroundService.class);
            intent.setAction(DownloadForegroundService.ACTION_START);
            intent.putExtra(DownloadForegroundService.EXTRA_TITLE, title);
            intent.putExtra(DownloadForegroundService.EXTRA_TEXT, text);
            intent.putExtra(DownloadForegroundService.EXTRA_PROGRESS, progress);
            intent.putExtra(DownloadForegroundService.EXTRA_MAX, max);
            ContextCompat.startForegroundService(ctx, intent);
        } catch (Exception ignored) {
            // Safe fallback if system denies background start
        }
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        String title = call.getString("title", "Downloading Quran Audio");
        String text = call.getString("text", "Downloading…");
        int progress = call.getInt("progress", 0);
        int max = call.getInt("max", 114);

        try {
            Intent intent = new Intent(ctx, DownloadForegroundService.class);
            intent.setAction(DownloadForegroundService.ACTION_UPDATE);
            intent.putExtra(DownloadForegroundService.EXTRA_TITLE, title);
            intent.putExtra(DownloadForegroundService.EXTRA_TEXT, text);
            intent.putExtra(DownloadForegroundService.EXTRA_PROGRESS, progress);
            intent.putExtra(DownloadForegroundService.EXTRA_MAX, max);
            ctx.startService(intent);
        } catch (Exception ignored) {
            // Safe fallback
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent = new Intent(ctx, DownloadForegroundService.class);
            intent.setAction(DownloadForegroundService.ACTION_STOP);
            ctx.startService(intent);
        } catch (Exception ignored) {
            // Safe fallback
        }
        call.resolve();
    }
}
