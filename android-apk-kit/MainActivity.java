package com.bilardo.skorboard;

import android.annotation.SuppressLint;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {

    private static final String TAG = "SkorboardRemote";
    private LocalScoreboardServer localServer;
    private WebView webView;
    private volatile boolean interceptRemoteKeys = true;
    private volatile boolean modalOpen = false;

    public class AndroidRemoteBridge {
        @JavascriptInterface
        public void setInterceptRemoteKeys(boolean intercept) {
            interceptRemoteKeys = intercept;
        }

        @JavascriptInterface
        public void setModalOpen(boolean isOpen) {
            modalOpen = isOpen;
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Ekranın maç sırasında kapanmasını engelle
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Cihaz içinde 3000 portunda yerel Wi-Fi sunucusunu başlat
        localServer = new LocalScoreboardServer(this, 3000);
        try {
            localServer.start();
        } catch (Exception e) {
            e.printStackTrace();
        }

        webView = new WebView(this);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.requestFocus();

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new AndroidRemoteBridge(), "AndroidRemote");
        webView.setOnKeyListener(new View.OnKeyListener() {
            @Override
            public boolean onKey(View v, int keyCode, KeyEvent event) {
                return handleInterceptedKeyEvent(event);
            }
        });
        webView.setWebViewClient(new WebViewClient());
        setContentView(webView);

        // Uygulama kendi yerel sunucusuna bağlanır -> /api/ip cihazın gerçek 192.168.x.x IP'sini döner
        webView.loadUrl("http://127.0.0.1:3000/");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.requestFocus();
        }
    }

    private void sendRemoteActionToWeb(final String action) {
        if (webView == null) {
            return;
        }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                webView.evaluateJavascript(
                    "if (window.__handleTvRemoteKey) { window.__handleTvRemoteKey('" + action + "'); }",
                    null
                );
            }
        });
    }

    private String resolveScoreboardAction(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_VOLUME_UP:
            case KeyEvent.KEYCODE_CHANNEL_UP:
            case KeyEvent.KEYCODE_PAGE_UP:
            case KeyEvent.KEYCODE_DPAD_RIGHT:
            case KeyEvent.KEYCODE_PLUS:
            case KeyEvent.KEYCODE_NUMPAD_ADD:
            case KeyEvent.KEYCODE_EQUALS:
            case KeyEvent.KEYCODE_SPACE:
            case KeyEvent.KEYCODE_MEDIA_NEXT:
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:
            case KeyEvent.KEYCODE_PROG_GREEN:
                return "ADD_POINT";

            case KeyEvent.KEYCODE_VOLUME_DOWN:
            case KeyEvent.KEYCODE_CHANNEL_DOWN:
            case KeyEvent.KEYCODE_PAGE_DOWN:
            case KeyEvent.KEYCODE_DPAD_LEFT:
            case KeyEvent.KEYCODE_MINUS:
            case KeyEvent.KEYCODE_NUMPAD_SUBTRACT:
            case KeyEvent.KEYCODE_DEL:
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS:
            case KeyEvent.KEYCODE_MEDIA_REWIND:
            case KeyEvent.KEYCODE_PROG_RED:
                return "SUB_POINT";

            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_BUTTON_SELECT:
            case KeyEvent.KEYCODE_PROG_BLUE:
                return "OK";

            case KeyEvent.KEYCODE_DPAD_DOWN:
                return "UNDO";

            case KeyEvent.KEYCODE_DPAD_UP:
                return "REDO";

            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
                return "TOGGLE_CLOCK";

            default:
                return null;
        }
    }

    private boolean handleInterceptedKeyEvent(KeyEvent event) {
        int keyCode = event.getKeyCode();
        int action = event.getAction();

        if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
            Log.d(TAG, "KeyDown keyCode=" + keyCode + " intercept=" + interceptRemoteKeys + " modalOpen=" + modalOpen);
        }

        if (keyCode == KeyEvent.KEYCODE_MENU
                || keyCode == KeyEvent.KEYCODE_SETTINGS
                || keyCode == KeyEvent.KEYCODE_INFO
                || keyCode == KeyEvent.KEYCODE_BOOKMARK
                || keyCode == KeyEvent.KEYCODE_GUIDE) {
            if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                sendRemoteActionToWeb("TOGGLE_SETTINGS");
            }
            return true;
        }

        if (modalOpen && keyCode == KeyEvent.KEYCODE_BACK) {
            if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                sendRemoteActionToWeb("CLOSE_MODAL");
            }
            return true;
        }

        if (interceptRemoteKeys) {
            String remoteAction = resolveScoreboardAction(keyCode);
            if (remoteAction != null) {
                if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                    sendRemoteActionToWeb(remoteAction);
                }
                return true;
            }
        }

        return false;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (handleInterceptedKeyEvent(event)) {
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (handleInterceptedKeyEvent(event)) {
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    public boolean onKeyUp(int keyCode, KeyEvent event) {
        if (handleInterceptedKeyEvent(event)) {
            return true;
        }
        return super.onKeyUp(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        if (localServer != null) {
            localServer.stop();
        }
        super.onDestroy();
    }
}
