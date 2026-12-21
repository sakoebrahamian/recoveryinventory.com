package com.recoveryinventory.mobile;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.biometrics.*;
import android.net.Uri;
import android.os.*;
import android.print.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import javax.net.ssl.HttpsURLConnection;

public final class Journal extends Activity {
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final ExecutorService disk = Executors.newSingleThreadExecutor();
    private static final String BASE = "https://recoveryinventory.com";
    private static final Set<String> PATHS = new HashSet<>(Arrays.asList(
        "account/me","account/password/login","account/create","account/recover","account/logout",
        "account/email/start","account/email/verify","account/deletion","inventories","reflections",
        "account/password","analytics/step10","contact","contact/reply","contact/updates",
        "contact/inbox","site-analytics/report","site-analytics/usernames","site-analytics/stripe",
        "step4-workbooks","inventory-guide"));
    private SharedPreferences prefs;
    private PrivateStore store;
    private WebView page;
    private byte[] download;
    private int downloadId;
    private FrameLayout frame;
    private LinearLayout lockView;
    private TextView lockTitle;
    private Button lockButton, passwordButton;
    private JSONObject chrome = new JSONObject();
    private boolean locked, authenticating, autoPrompted;
    private long leftAt;
    // Leaving briefly (to save a PDF, share or open a link) does not lock the journal again.
    private static final long GRACE_MS = 60_000;
    // Class 2 biometrics include face unlock on most Android phones, not only fingerprints.
    private static final int AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_WEAK
        | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
    private int alarmId;
    private String pendingAlarm;

    private static String readText(InputStream input) throws IOException {
        try(InputStream in = input; ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[16384];
            for(int n; (n = in.read(chunk)) != -1;) buffer.write(chunk,0,n);
            return buffer.toString("UTF-8");
        }
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setDecorFitsSystemWindows(false);
        prefs = getSharedPreferences("settings",MODE_PRIVATE);
        store = new PrivateStore(this);
        locked = lockEnabled();
        try { chrome = new JSONObject(prefs.getString("chrome","{}")); } catch(Exception e) { chrome = new JSONObject(); }
        frame = new FrameLayout(this);
        frame.setOnApplyWindowInsetsListener((v,insets) -> {
            Insets p = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(p.left,p.top,p.right,p.bottom);
            return WindowInsets.CONSUMED;
        });
        page = new WebView(this);
        page.setSaveEnabled(false);
        WebSettings web = page.getSettings();
        web.setJavaScriptEnabled(true);
        web.setAllowContentAccess(false);
        web.setAllowFileAccess(false);
        web.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setBlockNetworkLoads(true);
        web.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setBuiltInZoomControls(true);
        web.setDisplayZoomControls(false);
        page.setWebChromeClient(new WebChromeClient());
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) { return true; }
        });
        page.addJavascriptInterface(new Bridge(), "RI");
        frame.addView(page);
        frame.addView(buildLockScreen(), new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        applyChrome();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        try { page.loadDataWithBaseURL(BASE+"/", readText(getAssets().open("index.html")), "text/html","UTF-8", null); }
        catch(IOException ex) { finish(); }
    }
    private void back() {
        if (locked) { moveTaskToBack(true); return; }
        page.evaluateJavascript("window.riBack?.() === true", answer -> {
            if (!"true".equals(answer)) moveTaskToBack(true);
        });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onStop() {
        leftAt = SystemClock.elapsedRealtime();
        autoPrompted = false;
        super.onStop();
    }
    @Override protected void onStart() {
        super.onStart();
        if(leftAt > 0 && SystemClock.elapsedRealtime() - leftAt > GRACE_MS && lockEnabled()) locked = true;
        showJournal();
    }
    @Override protected void onResume() { super.onResume(); showJournal(); }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        // Ask for the face or fingerprint right away, once each time the app opens.
        if(focused && locked && !authenticating && !autoPrompted) { autoPrompted = true; unlockJournal(); }
    }
    // The lock only guards a signed-in journal. Signed-out screens hold nothing private.
    private boolean lockEnabled() { return prefs.getBoolean("lock",false) && store.has("token"); }
    private void unlockJournal() { authenticate(ok -> { if(ok) { locked = false; showJournal(); } }); }
    private void showJournal() {
        page.setVisibility(locked ? View.INVISIBLE : View.VISIBLE);
        lockView.setVisibility(locked ? View.VISIBLE : View.GONE);
        if(!locked) page.evaluateJavascript("window.riResume?.()",null);
    }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private View buildLockScreen() {
        lockView = new LinearLayout(this);
        lockView.setOrientation(LinearLayout.VERTICAL);
        lockView.setGravity(Gravity.CENTER);
        lockView.setPadding(dp(32),dp(32),dp(32),dp(32));
        lockView.setClickable(true);
        ImageView logo = new ImageView(this);
        int art = getResources().getIdentifier("lock_logo","drawable",getPackageName());
        if(art != 0) logo.setImageResource(art);
        logo.setContentDescription("Recovery Inventory");
        lockView.addView(logo, new LinearLayout.LayoutParams(dp(84),dp(84)));
        lockTitle = new TextView(this);
        lockTitle.setTextSize(22);
        lockTitle.setTypeface(Typeface.SERIF);
        lockTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams title = new LinearLayout.LayoutParams(-1,-2);
        title.topMargin = dp(24);
        lockView.addView(lockTitle, title);
        lockButton = new Button(this);
        lockButton.setAllCaps(false);
        lockButton.setTextSize(17);
        lockButton.setTypeface(Typeface.DEFAULT_BOLD);
        lockButton.setStateListAnimator(null);
        lockButton.setOnClickListener(v -> unlockJournal());
        LinearLayout.LayoutParams main = new LinearLayout.LayoutParams(dp(280),dp(54));
        main.topMargin = dp(32);
        lockView.addView(lockButton, main);
        passwordButton = new Button(this);
        passwordButton.setAllCaps(false);
        passwordButton.setTextSize(15);
        passwordButton.setBackgroundColor(Color.TRANSPARENT);
        passwordButton.setStateListAnimator(null);
        passwordButton.setOnClickListener(v -> page.evaluateJavascript("window.riPasswordInstead?.()",null));
        LinearLayout.LayoutParams other = new LinearLayout.LayoutParams(-2,-2);
        other.topMargin = dp(12);
        lockView.addView(passwordButton, other);
        return lockView;
    }
    private int color(String key, int fallback) {
        try { return Color.parseColor(chrome.optString(key,"")); } catch(Exception e) { return fallback; }
    }
    // Match the status bar, navigation bar and lock screen to the theme chosen in the app.
    private void applyChrome() {
        int paper = color("paper",0xFFF6F2EA), ink = color("ink",0xFF173F3A);
        boolean dark = chrome.optBoolean("dark",false);
        frame.setBackgroundColor(paper);
        lockView.setBackgroundColor(paper);
        lockView.setLayoutDirection(chrome.optBoolean("rtl",false) ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        lockTitle.setTextColor(ink);
        lockTitle.setText(chrome.optString("locked","Your journal is locked"));
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(ink);
        shape.setCornerRadius(dp(27));
        lockButton.setBackground(shape);
        lockButton.setTextColor(paper);
        lockButton.setText(chrome.optString("unlock","Unlock"));
        passwordButton.setTextColor(ink);
        passwordButton.setText(chrome.optString("password","Sign out and log in with password"));
        WindowInsetsController bars = getWindow().getInsetsController();
        if(bars != null) {
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            bars.setSystemBarsAppearance(dark ? 0 : light, light);
        }
    }
    // What this phone can use to unlock: a fingerprint or face, only the screen lock, or nothing.
    private String biometry() {
        BiometricManager manager = getSystemService(BiometricManager.class);
        if(manager == null) return "none";
        if(manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS) return "biometric";
        if(manager.canAuthenticate(BiometricManager.Authenticators.DEVICE_CREDENTIAL) == BiometricManager.BIOMETRIC_SUCCESS) return "passcode";
        return "none";
    }
    @Override protected void onDestroy() {
        network.shutdown(); disk.shutdown();
        if(page!=null) { page.removeJavascriptInterface("RI"); page.destroy(); }
        super.onDestroy();
    }
    private void authenticate(Consumer<Boolean> callback) {
        if(authenticating) { callback.accept(false); return; }
        authenticating=true;
        BiometricPrompt prompt=new BiometricPrompt.Builder(this).setTitle(chrome.optString("reason","Open your private journal"))
            .setAllowedAuthenticators(AUTHENTICATORS).build();
        prompt.authenticate(new CancellationSignal(),getMainExecutor(),new BiometricPrompt.AuthenticationCallback() {
            @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                authenticating=false; callback.accept(true);
            }
            @Override public void onAuthenticationError(int code, CharSequence error) {
                authenticating=false; callback.accept(false);
            }
        });
    }
    private void reply(int id, Object value) {
        try {
            JSONObject result = value==null ? new JSONObject().put("error",true) : new JSONObject().put("result",value);
            String data = Base64.encodeToString(result.toString().getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP);
            runOnUiThread(() -> {
                if (!isDestroyed()) page.evaluateJavascript("window.riReply?.("+id+",'"+data+"')",null);
            });
        } catch(Exception ignored) { }
    }
    private JSONObject api(JSONObject msg) throws Exception {
        String path = msg.getString("path");
        if(!PATHS.contains(path.split("\\?",2)[0])) throw new IOException();
        HttpsURLConnection conn = (HttpsURLConnection)new URL(BASE+"/api/"+path).openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setConnectTimeout(12000); conn.setReadTimeout(35000);
            conn.setRequestProperty("Accept","application/json");
            conn.setRequestProperty("Origin",BASE);
            String token = store.read("token");
            if(!token.isEmpty()) conn.setRequestProperty("Cookie","ri_session="+token);
            if(msg.has("body")) {
                conn.setRequestMethod("POST"); conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=conn.getOutputStream()) { out.write(msg.getString("body").getBytes(StandardCharsets.UTF_8)); }
            }
            int code=conn.getResponseCode();
            String type=conn.getContentType();
            if(type==null || !type.startsWith("application/json") || (code>=300 && code<400)) throw new IOException();
            JSONObject body = new JSONObject(readText(code>=400?conn.getErrorStream():conn.getInputStream()));
            String cookie=conn.getHeaderField("Set-Cookie");
            if(code>=200 && code<300 && cookie!=null && cookie.matches("ri_session=[a-zA-Z0-9_-]+;.*"))
                store.write("token",cookie.substring("ri_session=".length(),cookie.indexOf(';')));
            return new JSONObject().put("status",code).put("body",body);
        } finally { conn.disconnect(); }
    }
    private void alarm(int id, String time) {
        if(!time.isEmpty() && !time.matches("([01][0-9]|2[0-3]):[0-5][0-9]")) { reply(id,null); return; }
        if(!time.isEmpty() && !getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            if(Build.VERSION.SDK_INT>=33) {
                pendingAlarm=time; alarmId=id;
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},19);
            } else reply(id,null);
            return;
        }
        Reminder.schedule(this,time);
        prefs.edit().putString("alarm",time).apply();
        reply(id,true);
    }
    @Override public void onRequestPermissionsResult(int code,String[] p,int[] results) {
        super.onRequestPermissionsResult(code,p,results);
        if(code==19 && pendingAlarm!=null) {
            if(results.length>0 && results[0]==0) alarm(alarmId,pendingAlarm);
            else reply(alarmId,null);
            pendingAlarm=null;
        }
    }
    private void saveDocument(int id,String type,String data) {
        if(download!=null || data.length()>24000000) throw new IllegalArgumentException();
        String suffix=type.equals("application/pdf")?".pdf":type.equals("image/png")?".png":type.equals("text/plain")?".txt":null;
        if(suffix==null) throw new IllegalArgumentException();
        Intent choose = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type).putExtra(Intent.EXTRA_TITLE,"Recovery-Inventory"+suffix);
        downloadId=id;
        download=Base64.decode(data, Base64.NO_WRAP);
        try { startActivityForResult(choose, 41); } catch(Exception e) { download=null; reply(id,null); }
    }
    @Override protected void onActivityResult(int request, int result, Intent target) {
        super.onActivityResult(request,result,target);
        if(request!=41 || download==null) return;
        byte[] bytes=download;
        int id=downloadId;
        download=null;
        if(result!=RESULT_OK || target==null || target.getData()==null) {reply(id,false);return;}
        Uri dest=target.getData();
        disk.execute(()->{
            try(OutputStream out=getContentResolver().openOutputStream(dest,"w")){
                out.write(bytes);out.flush();
            } catch(Exception e){reply(id,null);return;}
            reply(id,true);
        });
    }
    private void external(String value){
        Uri url=Uri.parse(value);
        if(!value.equals("mailto:support@recoveryinventory.com") &&
           !value.equals("https://developers.openai.com/api/docs/guides/your-data") &&
           !value.equals("https://heycatch.ai/privacy") &&
           !("https".equals(url.getScheme()) && url.getUserInfo()==null && url.getPort()==-1 &&
            Arrays.asList("recoveryinventory.com","www.aa.org","na.org","al-anon.org","12steps.io","innerascent.app").contains(url.getHost())))
            throw new IllegalArgumentException();
        startActivity(new Intent(Intent.ACTION_VIEW,url).addCategory(Intent.CATEGORY_BROWSABLE));
    }
    private void printJournal(int id){
        // Keep the report mounted until Android has finished laying out and writing it.
        PrintDocumentAdapter document=page.createPrintDocumentAdapter("Journal");
        PrintDocumentAdapter adapter=new PrintDocumentAdapter(){
            @Override public void onStart(){ document.onStart(); }
            @Override public void onLayout(PrintAttributes old,PrintAttributes next,CancellationSignal signal,
                                            LayoutResultCallback callback,Bundle extras){
                document.onLayout(old,next,signal,callback,extras);
            }
            @Override public void onWrite(PageRange[] pages,ParcelFileDescriptor file,CancellationSignal signal,
                                           WriteResultCallback callback){
                document.onWrite(pages,file,signal,callback);
            }
            @Override public void onFinish(){
                try { document.onFinish(); } finally { reply(id,true); }
            }
        };
        if(getSystemService(PrintManager.class).print("Journal",adapter,null)==null)reply(id,null);
    }
    private final class Bridge {
        @JavascriptInterface public void postMessage(String raw) {
            final JSONObject msg;
            try { msg=new JSONObject(raw); } catch(Exception e) { return; }
            int id=msg.optInt("id");
            String op=msg.optString("op"), value=msg.optString("value");
            if(op.equals("api") || op.equals("forget")) {
                network.execute(() -> {
                    try {
                        if(op.equals("forget")) { store.write("token",""); reply(id,true); }
                        else reply(id,api(msg));
                    } catch(Exception ex) { reply(id,null); }
                });
                return;
            }
            if(op.equals("read") || op.equals("write")) {
                disk.execute(() -> {
                    try {
                        if(op.equals("read")) reply(id,store.read("draft"));
                        else { store.write("draft",value); reply(id,true); }
                    } catch(Exception ex) { reply(id,null); }
                });
                return;
            }
            runOnUiThread(() -> {
                try {
                    switch(op) {
                        case "config":
                            String kind = biometry();
                            disk.execute(() -> {
                                try {
                                    reply(id,new JSONObject().put("prefs",prefs.getString("prefs","{}"))
                                        .put("hasSession",!store.read("token").isEmpty())
                                        .put("lock",prefs.getBoolean("lock",false)).put("alarm",prefs.getString("alarm",""))
                                        .put("biometry",kind).put("platform","android"));
                                } catch(Exception e) { reply(id,null); }
                            }); return;
                        case "chrome":
                            chrome = new JSONObject(value);
                            prefs.edit().putString("chrome",value).apply();
                            applyChrome(); break;
                        case "signedOut":
                            // Leave the lock screen only once this phone holds no session.
                            disk.execute(() -> {
                                boolean out;
                                try { out = store.read("token").isEmpty(); } catch(Exception e) { out = false; }
                                final boolean done = out;
                                runOnUiThread(() -> { if(done) { locked = false; showJournal(); } });
                                reply(id, done ? Boolean.TRUE : null);
                            }); return;
                        case "prefs": prefs.edit().putString("prefs",value).apply(); break;
                        case "external": external(value); break;
                        case "copy":
                            ClipData clip = ClipData.newPlainText("Journal",value);
                            PersistableBundle extra=new PersistableBundle();
                            extra.putBoolean("android.content.extra.IS_SENSITIVE",true);
                            clip.getDescription().setExtras(extra);
                            getSystemService(ClipboardManager.class).setPrimaryClip(clip);
                            break;
                        case "document": saveDocument(id,msg.getString("mime"),value); return;
                        case "sharePDF":
                            if(!"application/pdf".equals(msg.getString("mime")) || value.length()>24000000)
                                throw new IllegalArgumentException();
                            ReportProvider.share(Journal.this,Base64.decode(value,Base64.NO_WRAP));
                            break;
                        case "alarm": alarm(id,value); return;
                        case "lock":
                            authenticate(ok -> {
                                if(ok) prefs.edit().putBoolean("lock","on".equals(value)).apply();
                                reply(id,ok?Boolean.TRUE:null);
                            }); return;
                        case "share":
                            Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,value);
                            startActivity(Intent.createChooser(share,"Share journal")); break;
                        case "printPage": printJournal(id); return;
                        default: throw new IOException();
                    }
                    reply(id,true);
                } catch(Exception e) { reply(id,null); }
            });
        }
    }
}
