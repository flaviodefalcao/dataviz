package br.leituras;
import android.app.Activity; import android.os.Bundle; import android.webkit.*; import android.content.Intent; import android.net.Uri;
import java.io.*; import java.net.*; import android.speech.tts.*; import java.util.Locale;
public class Main extends Activity {
  private WebView web; private TextToSpeech tts; private boolean ttsReady = false;
  private void js(final String code) { runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(code, null); } }); }
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); requestWindowFeature(1);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); s.setAllowFileAccess(true); s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); String sc = u.getScheme();
        if ("http".equals(sc) || "https".equals(sc)) { try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {} return true; }
        return false;
      }
    });
    tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() { public void onInit(int st) { ttsReady = st == TextToSpeech.SUCCESS; } });
    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      public void onStart(String id) {}
      public void onDone(String id) { if ("u".equals(id)) js("window.ttsDone && window.ttsDone()"); }
      public void onError(String id) { js("window.ttsDone && window.ttsDone()"); }
    });
    setContentView(web);
    web.loadUrl("file:///android_asset/index.html");
  }
  @Override public void onBackPressed() {
    web.evaluateJavascript("window.appBack ? window.appBack() : false", new ValueCallback<String>() {
      public void onReceiveValue(String v) { if (!"true".equals(v)) Main.super.onBackPressed(); }
    });
  }
  @Override protected void onDestroy() { if (tts != null) { tts.stop(); tts.shutdown(); } super.onDestroy(); }
  public class Bridge {
    @JavascriptInterface public String voices() {
      StringBuilder sb = new StringBuilder("[");
      try { for (Voice v : tts.getVoices()) { Locale l = v.getLocale(); String lg = l.getLanguage();
        if (!"pt".equals(lg) && !"en".equals(lg)) continue;
        java.util.Set<String> f = v.getFeatures(); if (f != null && f.contains("notInstalled")) continue;
        if (sb.length() > 1) sb.append(",");
        sb.append("{\"n\":\"").append(v.getName()).append("\",\"l\":\"").append(lg).append("-").append(l.getCountry()).append("\",\"q\":").append(v.getQuality()).append(",\"net\":").append(v.isNetworkConnectionRequired()).append("}"); } } catch (Exception e) {}
      return sb.append("]").toString();
    }
    @JavascriptInterface public void speak(String text, String lang, float rate) { speakV(text, lang, rate, ""); }
    @JavascriptInterface public void speakV(String text, String lang, float rate, String voice) {
      if (!ttsReady) { js("window.ttsDone && setTimeout(window.ttsDone, 800)"); return; }
      tts.setLanguage("pt-BR".equals(lang) ? new Locale("pt", "BR") : Locale.US);
      if (voice != null && voice.length() > 0) { try { for (Voice v : tts.getVoices()) if (voice.equals(v.getName())) { tts.setVoice(v); break; } } catch (Exception e) {} }
      tts.setSpeechRate(rate);
      tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "u");
    }
    @JavascriptInterface public void stopSpeak() { tts.stop(); }
    @JavascriptInterface public String fetch(String url) {
      try {
        String cur = url;
        for (int i = 0; i < 6; i++) {
          HttpURLConnection c = (HttpURLConnection) new URL(cur).openConnection();
          c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(20000);
          c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36");
          int code = c.getResponseCode();
          if (code >= 300 && code < 400) { cur = new URL(new URL(cur), c.getHeaderField("Location")).toString(); continue; }
          InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
          ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
          while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
          return code >= 400 ? "" : out.toString("UTF-8");
        }
      } catch (Exception e) {}
      return "";
    }
  }
}
