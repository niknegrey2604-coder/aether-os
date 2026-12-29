package os.aether.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    WebView web;
    ExecutorService pool = Executors.newFixedThreadPool(6);
    TextToSpeech tts;
    boolean ttsReady, torchOn;
    SpeechRecognizer rec;
    int recId = -1, permId = -1;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.rgb(16, 18, 28));
        getWindow().setNavigationBarColor(Color.rgb(16, 18, 28));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(16, 18, 28));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath().substring(1);
                String mime = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "application/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".png") ? "image/png" : "text/plain";
                try { return new WebResourceResponse(mime, "utf-8", getAssets().open(p)); } catch (Exception e) { return null; }
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try { openUrl(r.getUrl().toString()); } catch (Exception e) { }
                return true;
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
        tts = new TextToSpeech(this, st -> {
            if (st == TextToSpeech.SUCCESS) { tts.setLanguage(new Locale("ru", "RU")); ttsReady = true; }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            public void onStart(String id) { }
            public void onDone(String id) { ok(Integer.parseInt(id), true); }
            public void onError(String id) { ok(Integer.parseInt(id), false); }
            public void onStop(String id, boolean i) { ok(Integer.parseInt(id), false); }
        });
    }

    void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }
    void ok(int id, Object v) {
        String d = v == null ? "null" : v instanceof String ? JSONObject.quote((String) v) : String.valueOf(v);
        js("window.__native(" + id + ",true," + d + ")");
    }
    void err(int id, String m) { js("window.__native(" + id + ",false," + JSONObject.quote(m == null ? "Ошибка" : m) + ")"); }

    void openUrl(String u) {
        Uri uri = Uri.parse(u);
        String sc = uri.getScheme();
        if (!"https".equals(sc) && !"http".equals(sc)) throw new IllegalArgumentException("Недопустимая ссылка");
        startActivity(new Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    JSONObject http(JSONObject a) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(a.getString("url")).openConnection();
        c.setRequestMethod(a.optString("method", "GET"));
        c.setConnectTimeout(15000);
        c.setReadTimeout(a.optInt("timeout", 20000));
        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AetherOS/2.0");
        JSONObject h = a.optJSONObject("headers");
        if (h != null) for (Iterator<String> it = h.keys(); it.hasNext(); ) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
        String body = a.optString("body", "");
        if (!body.isEmpty()) { c.setDoOutput(true); try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); } }
        int code = c.getResponseCode();
        InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        if (in != null) { byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); in.close(); }
        c.disconnect();
        return new JSONObject().put("status", code).put("text", out.toString("UTF-8"));
    }

    class Bridge {
        @JavascriptInterface
        public void call(int id, String m, String json) {
            final JSONObject a;
            try { a = (JSONObject) new JSONTokener(json).nextValue(); } catch (Exception e) { err(id, e.getMessage()); return; }
            if (m.equals("http")) {
                pool.execute(() -> { try { ok(id, http(a)); } catch (Exception e) { err(id, "fetch failed: " + e.getMessage()); } });
                return;
            }
            runOnUiThread(() -> { try { handle(id, m, a); } catch (Exception e) { err(id, e.getMessage()); } });
        }
    }

    void handle(int id, String m, JSONObject a) throws Exception {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        switch (m) {
            case "open": openUrl(a.getString("url")); ok(id, true); return;
            case "copy": cm.setPrimaryClip(ClipData.newPlainText("Aether", a.getString("text"))); ok(id, true); return;
            case "paste": {
                ClipData c = cm.getPrimaryClip();
                ok(id, c != null && c.getItemCount() > 0 ? String.valueOf(c.getItemAt(0).coerceToText(this)) : "");
                return;
            }
            case "apps": {
                PackageManager pm = getPackageManager();
                JSONArray l = new JSONArray();
                for (ResolveInfo r : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0))
                    l.put(new JSONObject().put("n", r.loadLabel(pm).toString()).put("id", r.activityInfo.packageName));
                ok(id, l); return;
            }
            case "launch": startActivity(getPackageManager().getLaunchIntentForPackage(a.getString("id"))); ok(id, true); return;
            case "settings": {
                String k = a.optString("k");
                String act = k.equals("wifi") ? Settings.ACTION_WIFI_SETTINGS : k.equals("bluetooth") ? Settings.ACTION_BLUETOOTH_SETTINGS : k.equals("sound") ? Settings.ACTION_SOUND_SETTINGS : k.equals("display") ? Settings.ACTION_DISPLAY_SETTINGS : Settings.ACTION_SETTINGS;
                startActivity(new Intent(act)); ok(id, true); return;
            }
            case "device": {
                BatteryManager bm = (BatteryManager) getSystemService(BATTERY_SERVICE);
                ConnectivityManager c = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                NetworkCapabilities nc = c.getNetworkCapabilities(c.getActiveNetwork());
                ok(id, new JSONObject().put("battery", bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)).put("charging", bm.isCharging())
                        .put("wifi", nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)).put("online", nc != null));
                return;
            }
            case "torch": {
                CameraManager cam = (CameraManager) getSystemService(CAMERA_SERVICE);
                for (String cid : cam.getCameraIdList()) {
                    Boolean f = cam.getCameraCharacteristics(cid).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                    if (f != null && f) { cam.setTorchMode(cid, !torchOn); torchOn = !torchOn; ok(id, torchOn); return; }
                }
                throw new Exception("Фонарик недоступен");
            }
            case "vol": {
                int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                if (a.has("v")) am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(Math.max(0, Math.min(100, a.getInt("v"))) * max / 100f), 0);
                ok(id, new JSONObject().put("v", Math.round(am.getStreamVolume(AudioManager.STREAM_MUSIC) * 100f / max)).put("mute", false));
                return;
            }
            case "media": {
                String c = a.optString("c");
                int k = c.equals("next") ? KeyEvent.KEYCODE_MEDIA_NEXT : c.equals("prev") ? KeyEvent.KEYCODE_MEDIA_PREVIOUS : c.equals("play") ? KeyEvent.KEYCODE_MEDIA_PLAY : c.equals("pause") ? KeyEvent.KEYCODE_MEDIA_PAUSE : KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, k));
                am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, k));
                ok(id, true); return;
            }
            case "say": {
                if (!ttsReady) { ok(id, false); return; }
                tts.setPitch("altron".equals(a.optString("voice")) ? 0.8f : 1f);
                tts.speak(a.getString("text"), TextToSpeech.QUEUE_FLUSH, null, String.valueOf(id));
                return;
            }
            case "hush": tts.stop(); ok(id, true); return;
            case "listen":
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    permId = id; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1); return;
                }
                listen(id); return;
            case "unlisten": if (rec != null && recId >= 0) rec.stopListening(); ok(id, true); return;
        }
        ok(id, null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        int id = permId; permId = -1;
        if (id < 0) return;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) listen(id); else err(id, "Permission denied");
    }

    void finishRec(String t) { if (recId >= 0) { ok(recId, t); recId = -1; } }

    void listen(int id) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { err(id, "На телефоне нет службы распознавания речи. Установите приложение Google."); return; }
        finishRec("");
        if (rec != null) rec.destroy();
        rec = SpeechRecognizer.createSpeechRecognizer(this);
        recId = id;
        rec.setRecognitionListener(new RecognitionListener() {
            public void onReadyForSpeech(Bundle b) { }
            public void onBeginningOfSpeech() { }
            public void onRmsChanged(float v) { }
            public void onBufferReceived(byte[] b) { }
            public void onEndOfSpeech() { }
            public void onPartialResults(Bundle b) { }
            public void onEvent(int t, Bundle b) { }
            public void onError(int e) { finishRec(""); }
            public void onResults(Bundle b) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                finishRec(l != null && !l.isEmpty() ? l.get(0) : "");
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ru-RU");
        rec.startListening(i);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("(function(){if(S.tab==='home'&&over.hidden&&!document.querySelector('.menu'))return 1;window.__nativeEvent('back');return 0})()", v -> { if ("1".equals(v)) moveTaskToBack(true); });
    }

    @Override
    protected void onDestroy() {
        if (rec != null) rec.destroy();
        tts.shutdown();
        pool.shutdownNow();
        super.onDestroy();
    }
}
