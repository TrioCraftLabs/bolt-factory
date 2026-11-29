package com.boltfactory.game;

import android.app.backup.BackupManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONObject;

/** Local app-private saves; only the portable snapshot is eligible for Android backup. */
@CapacitorPlugin(name = "BoltSave")
public class BoltSavePlugin extends Plugin {
    private static final int LIMIT = 1024 * 1024;
    private static final String PORTABLE = "bolt_factory_backup";
    private static final String DEVICE = "bolt_factory_device";

    private SharedPreferences prefs(String name) {
        return getContext().getSharedPreferences(name, Context.MODE_PRIVATE);
    }

    private String deviceKey() throws Exception {
        String id = Settings.Secure.getString(
            getContext().getContentResolver(),
            Settings.Secure.ANDROID_ID
        );
        if (id == null || id.isEmpty()) {
            return null;
        }
        byte[] bytes = MessageDigest
            .getInstance("SHA-256")
            .digest(("bolt-factory:" + id).getBytes(StandardCharsets.UTF_8));
        StringBuilder key = new StringBuilder("save_");
        for (byte b : bytes) {
            key.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
        }
        return key.toString();
    }

    @PluginMethod
    public synchronized void loadSave(PluginCall call) {
        try {
            String key = deviceKey();
            String scoped = key == null ? null : prefs(DEVICE).getString(key, null);
            String portable = prefs(PORTABLE).getString("snapshot", null);
            JSObject out = new JSObject();
            out.put("snapshot", portable != null ? portable : scoped != null ? scoped : "");
            out.put("sameDevice", scoped != null);
            out.put("deviceScoped", key != null);
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Native save could not be read");
        }
    }

    @PluginMethod
    public synchronized void writeSave(PluginCall call) {
        try {
            String text = call.getString("snapshot");
            if (text == null || text.getBytes(StandardCharsets.UTF_8).length > LIMIT) {
                throw new Exception("Invalid size");
            }
            JSONObject parsed = new JSONObject(text);
            if (
                !"bolt-factory-device-save".equals(parsed.optString("format")) ||
                parsed.optInt("version") != 1 ||
                parsed.optLong("revision", -1) < 0 ||
                parsed.optJSONObject("entries") == null
            ) {
                throw new Exception("Invalid snapshot");
            }
            String key = deviceKey();
            String existing = prefs(PORTABLE).getString("snapshot", null);
            if (
                existing != null &&
                new JSONObject(existing).optLong("revision", -1) > parsed.optLong("revision", -1)
            ) {
                throw new Exception("Stale write");
            }
            // Portable is canonical, so a crash between commits cannot roll back a valid save.
            if (!prefs(PORTABLE).edit().putString("snapshot", text).commit()) {
                throw new Exception("Write failed");
            }
            boolean scoped =
                key != null && prefs(DEVICE).edit().clear().putString(key, text).commit();
            new BackupManager(getContext()).dataChanged();
            JSObject out = new JSObject();
            out.put("deviceScoped", scoped);
            call.resolve(out);
        } catch (Exception ex) {
            call.reject("Native save could not be written");
        }
    }
}
