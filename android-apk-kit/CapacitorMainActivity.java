package com.bilardo.skorboard;

import android.annotation.SuppressLint;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private LocalScoreboardServer localServer;
    private volatile boolean interceptRemoteKeys = true;
    private volatile boolean modalOpen = false;
    private boolean remoteBridgeAttached = false;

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

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Cihaz içinde 3000 portunda yerel Wi-Fi sunucusunu başlat
        localServer = new LocalScoreboardServer(this, 3000);
        try {
            localServer.start();
        } catch (Exception e) {
            e.printStackTrace();
        }

        super.onCreate(savedInstanceState);

        // Maç sırasında ekranın uyku moduna geçmesini engelle
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        attachRemoteBridge();
    }

    @Override
    public void onStart() {
        super.onStart();
        attachRemoteBridge();
    }

    @SuppressLint("AddJavascriptInterface")
    private void attachRemoteBridge() {
        if (remoteBridgeAttached || getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
        if (webView == null) {
            return;
        }
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.requestFocus();
        webView.addJavascriptInterface(new AndroidRemoteBridge(), "AndroidRemote");
        remoteBridgeAttached = true;
    }

    private void sendRemoteActionToWeb(final String action) {
        if (getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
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
                return "ADD_POINT";

            case KeyEvent.KEYCODE_VOLUME_DOWN:
            case KeyEvent.KEYCODE_CHANNEL_DOWN:
            case KeyEvent.KEYCODE_PAGE_DOWN:
            case KeyEvent.KEYCODE_DPAD_LEFT:
                return "SUB_POINT";

            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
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

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int keyCode = event.getKeyCode();
        int action = event.getAction();

        // TV Stick Menü / Ayarlar / Bilgi tuşları her ekranda ayarlar penceresini aç/kapat yapar
        if (keyCode == KeyEvent.KEYCODE_MENU
                || keyCode == KeyEvent.KEYCODE_SETTINGS
                || keyCode == KeyEvent.KEYCODE_INFO) {
            if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                sendRemoteActionToWeb("TOGGLE_SETTINGS");
            }
            return true;
        }

        // Açık bir pencere (Ayarlar, Skor Kağıdı vb.) varsa Geri tuşu uygulamadan çıkmak yerine pencereyi kapatır
        if (modalOpen && keyCode == KeyEvent.KEYCODE_BACK) {
            if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                sendRemoteActionToWeb("CLOSE_MODAL");
            }
            return true;
        }

        // Ana skorboard ekranındayken (modal veya metin kutusu açık değilken) TV Stick kumanda tuşlarını yakala
        if (interceptRemoteKeys) {
            String remoteAction = resolveScoreboardAction(keyCode);
            if (remoteAction != null) {
                if (action == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                    sendRemoteActionToWeb(remoteAction);
                }
                // Hem ACTION_DOWN hem ACTION_UP tüketilir; böylece Android sistem ses çubuğu açılmaz ve D-Pad odağı kaçmaz
                return true;
            }
        }

        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onDestroy() {
        if (localServer != null) {
            localServer.stop();
        }
        super.onDestroy();
    }
}
