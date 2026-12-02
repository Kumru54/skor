package com.bilardo.skorboard;

import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private LocalScoreboardServer localServer;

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
    }

    @Override
    public void onDestroy() {
        if (localServer != null) {
            localServer.stop();
        }
        super.onDestroy();
    }
}
