package com.bilardo.skorboard;

import android.content.Context;
import android.content.res.AssetManager;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class LocalScoreboardServer {

    private final Context context;
    private final int port;
    private ServerSocket serverSocket;
    private volatile boolean running = false;
    private final ExecutorService executor = Executors.newCachedThreadPool();
    private final CopyOnWriteArrayList<OutputStream> sseClients = new CopyOnWriteArrayList<>();

    private JSONObject currentMatchState;

    public LocalScoreboardServer(Context context, int port) {
        this.context = context.getApplicationContext();
        this.port = port;
        this.currentMatchState = createDefaultMatchState();
    }

    public void start() throws IOException {
        if (running) return;
        running = true;
        serverSocket = new ServerSocket(port);

        // Heartbeat thread for SSE clients
        executor.execute(() -> {
            while (running) {
                try {
                    Thread.sleep(15000);
                    for (OutputStream out : sseClients) {
                        try {
                            synchronized (out) {
                                out.write(": heartbeat\n\n".getBytes(StandardCharsets.UTF_8));
                                out.flush();
                            }
                        } catch (Exception e) {
                            sseClients.remove(out);
                        }
                    }
                } catch (InterruptedException ignored) {
                    break;
                }
            }
        });

        // Accept connections loop
        executor.execute(() -> {
            while (running) {
                try {
                    Socket client = serverSocket.accept();
                    executor.execute(() -> handleClient(client));
                } catch (IOException e) {
                    if (running) {
                        e.printStackTrace();
                    }
                }
            }
        });
    }

    public void stop() {
        running = false;
        for (OutputStream out : sseClients) {
            try {
                out.close();
            } catch (Exception ignored) {}
        }
        sseClients.clear();
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {}
        }
        executor.shutdownNow();
    }

    private void handleClient(Socket socket) {
        boolean keepAliveSse = false;
        try {
            BufferedInputStream in = new BufferedInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) {
                socket.close();
                return;
            }

            String[] parts = requestLine.split(" ");
            if (parts.length < 2) {
                socket.close();
                return;
            }

            String method = parts[0].toUpperCase(Locale.US);
            String fullTarget = parts[1];
            String path = fullTarget.split("\\?")[0];

            int contentLength = 0;
            String hostHeader = "";
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                String lower = line.toLowerCase(Locale.US);
                if (lower.startsWith("content-length:")) {
                    try {
                        contentLength = Integer.parseInt(line.substring(15).trim());
                    } catch (NumberFormatException ignored) {}
                } else if (lower.startsWith("host:")) {
                    hostHeader = line.substring(5).trim();
                }
            }

            String body = "";
            if (contentLength > 0) {
                byte[] bodyBytes = new byte[contentLength];
                int readTotal = 0;
                while (readTotal < contentLength) {
                    int n = in.read(bodyBytes, readTotal, contentLength - readTotal);
                    if (n == -1) break;
                    readTotal += n;
                }
                body = new String(bodyBytes, 0, readTotal, StandardCharsets.UTF_8);
            }

            if ("OPTIONS".equals(method)) {
                sendResponse(out, 204, "text/plain", new byte[0]);
                return;
            }

            if ("GET".equals(method) && "/api/ip".equals(path)) {
                List<String> ips = getLocalIPAddresses();
                JSONObject res = new JSONObject();
                res.put("ips", new JSONArray(ips));
                res.put("port", port);
                res.put("detectedHost", hostHeader);
                res.put("isCloudEnv", false);
                String primaryIp = ips.isEmpty() ? "127.0.0.1" : ips.get(0);
                res.put("appUrl", "http://" + primaryIp + ":" + port);
                sendJson(out, 200, res);
                return;
            }

            if ("GET".equals(method) && "/api/tables".equals(path)) {
                JSONArray arr = new JSONArray();
                synchronized (this) {
                    JSONArray players = currentMatchState.getJSONArray("players");
                    JSONObject item = new JSONObject();
                    item.put("id", "default");
                    item.put("player1", players.getJSONObject(0).getString("name"));
                    item.put("player2", players.getJSONObject(1).getString("name"));
                    item.put("score1", players.getJSONObject(0).getInt("score"));
                    item.put("score2", players.getJSONObject(1).getInt("score"));
                    item.put("currentInning", currentMatchState.getInt("currentInning"));
                    item.put("lastUpdated", currentMatchState.optLong("lastUpdated", System.currentTimeMillis()));
                    arr.put(item);
                }
                JSONObject res = new JSONObject();
                res.put("tables", arr);
                sendJson(out, 200, res);
                return;
            }

            if ("GET".equals(method) && "/api/match".equals(path)) {
                JSONObject snapshot;
                synchronized (this) {
                    snapshot = new JSONObject(currentMatchState.toString());
                }
                sendJson(out, 200, snapshot);
                return;
            }

            if ("POST".equals(method) && "/api/match".equals(path)) {
                JSONObject incoming = new JSONObject(body);
                incoming.remove("table");
                synchronized (this) {
                    JSONArray keys = incoming.names();
                    if (keys != null) {
                        for (int i = 0; i < keys.length(); i++) {
                            String k = keys.getString(i);
                            currentMatchState.put(k, incoming.get(k));
                        }
                    }
                    currentMatchState.put("lastUpdated", System.currentTimeMillis());
                }
                broadcastMatchUpdate("sync");
                JSONObject res = new JSONObject();
                res.put("success", true);
                res.put("match", currentMatchState);
                sendJson(out, 200, res);
                return;
            }

            if ("POST".equals(method) && "/api/match/names".equals(path)) {
                JSONObject reqJson = new JSONObject(body);
                String p1 = reqJson.optString("player1Name", "").trim();
                String p2 = reqJson.optString("player2Name", "").trim();
                boolean changed = false;
                synchronized (this) {
                    JSONArray players = currentMatchState.getJSONArray("players");
                    if (!p1.isEmpty()) {
                        players.getJSONObject(0).put("name", p1);
                        changed = true;
                    }
                    if (!p2.isEmpty()) {
                        players.getJSONObject(1).put("name", p2);
                        changed = true;
                    }
                    if (changed) {
                        currentMatchState.put("lastUpdated", System.currentTimeMillis());
                    }
                }
                if (changed) {
                    broadcastMatchUpdate("names_updated");
                }
                JSONObject res = new JSONObject();
                res.put("success", true);
                res.put("player1", currentMatchState.getJSONArray("players").getJSONObject(0).getString("name"));
                res.put("player2", currentMatchState.getJSONArray("players").getJSONObject(1).getString("name"));
                sendJson(out, 200, res);
                return;
            }

            if ("POST".equals(method) && "/api/match/action".equals(path)) {
                JSONObject res = handleMatchAction(new JSONObject(body));
                sendJson(out, 200, res);
                return;
            }

            if ("GET".equals(method) && "/api/events".equals(path)) {
                String headers =
                        "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: text/event-stream; charset=utf-8\r\n" +
                        "Cache-Control: no-cache\r\n" +
                        "Connection: keep-alive\r\n" +
                        "Access-Control-Allow-Origin: *\r\n" +
                        "Access-Control-Allow-Private-Network: true\r\n\r\n";
                out.write(headers.getBytes(StandardCharsets.UTF_8));
                JSONObject initPayload = new JSONObject();
                initPayload.put("action", "init");
                initPayload.put("table", "default");
                synchronized (this) {
                    initPayload.put("match", new JSONObject(currentMatchState.toString()));
                }
                String msg = "event: match_update\ndata: " + initPayload.toString() + "\n\n";
                out.write(msg.getBytes(StandardCharsets.UTF_8));
                out.flush();
                sseClients.add(out);
                keepAliveSse = true;

                // Hold socket open until client disconnects
                while (running && in.read() != -1) {
                    // wait for EOF
                }
                sseClients.remove(out);
                return;
            }

            // Serve static web assets from assets/public/
            serveStaticAsset(out, path);

        } catch (Exception ignored) {
        } finally {
            if (!keepAliveSse) {
                try {
                    socket.close();
                } catch (IOException ignored) {}
            }
        }
    }

    private synchronized JSONObject handleMatchAction(JSONObject req) throws Exception {
        String action = req.optString("action", "");
        JSONArray players = currentMatchState.getJSONArray("players");
        int activeIdx = currentMatchState.getInt("activePlayerIndex");

        if ("add_point".equals(action)) {
            int targetIdx = req.has("playerIndex") ? req.getInt("playerIndex") : activeIdx;
            int delta = req.has("delta") ? req.getInt("delta") : 1;
            JSONObject player = players.getJSONObject(targetIdx);
            int nextRun = Math.max(0, player.getInt("currentRun") + delta);
            player.put("currentRun", nextRun);
            broadcastMatchUpdate("point_added");
        } else if ("end_turn".equals(action)) {
            JSONObject activePlayer = players.getJSONObject(activeIdx);
            int run = activePlayer.getInt("currentRun");
            int newScore = activePlayer.getInt("score") + run;
            activePlayer.put("score", newScore);
            if (run > activePlayer.getInt("highRun")) {
                activePlayer.put("highRun", run);
            }
            activePlayer.getJSONArray("innings").put(run);
            activePlayer.put("currentRun", 0);

            String status = currentMatchState.getString("status");
            JSONObject settings = currentMatchState.getJSONObject("settings");
            int starterIdx = currentMatchState.getInt("starterPlayerIndex");

            if ("equalizing_turn".equals(status)) {
                int s1 = players.getJSONObject(0).getInt("score");
                int s2 = players.getJSONObject(1).getInt("score");
                currentMatchState.put("status", "finished");
                if (s1 == s2) {
                    currentMatchState.put("isDraw", true);
                    currentMatchState.put("winnerIndex", JSONObject.NULL);
                } else {
                    currentMatchState.put("winnerIndex", s1 > s2 ? 0 : 1);
                }
            } else if (newScore >= settings.getInt("targetPoints")) {
                if (activeIdx == starterIdx && settings.getBoolean("equalizingInning")) {
                    currentMatchState.put("status", "equalizing_turn");
                    currentMatchState.put("activePlayerIndex", starterIdx == 0 ? 1 : 0);
                } else {
                    currentMatchState.put("status", "finished");
                    currentMatchState.put("winnerIndex", activeIdx);
                }
            } else {
                boolean isSecondPlayer = activeIdx != starterIdx;
                if (isSecondPlayer) {
                    int nextInning = currentMatchState.getInt("currentInning") + 1;
                    currentMatchState.put("currentInning", nextInning);
                    if (settings.getBoolean("hasInningLimit") && nextInning > settings.getInt("maxInnings")) {
                        int s1 = players.getJSONObject(0).getInt("score");
                        int s2 = players.getJSONObject(1).getInt("score");
                        currentMatchState.put("status", "finished");
                        if (s1 == s2) {
                            currentMatchState.put("isDraw", true);
                            currentMatchState.put("winnerIndex", JSONObject.NULL);
                        } else {
                            currentMatchState.put("winnerIndex", s1 > s2 ? 0 : 1);
                        }
                        broadcastMatchUpdate("turn_ended");
                        JSONObject res = new JSONObject();
                        res.put("success", true);
                        res.put("match", currentMatchState);
                        return res;
                    }
                }
                currentMatchState.put("activePlayerIndex", activeIdx == 0 ? 1 : 0);
            }
            broadcastMatchUpdate("turn_ended");
        } else if ("timeout".equals(action)) {
            int targetIdx = req.has("playerIndex") ? req.getInt("playerIndex") : activeIdx;
            JSONObject player = players.getJSONObject(targetIdx);
            int left = player.getInt("timeoutsLeft");
            if (left > 0) {
                player.put("timeoutsLeft", left - 1);
                broadcastMatchUpdate("timeout_used");
            }
        } else if ("switch_balls".equals(action)) {
            String p1Ball = players.getJSONObject(0).getString("ballColor");
            players.getJSONObject(0).put("ballColor", "white".equals(p1Ball) ? "yellow" : "white");
            players.getJSONObject(1).put("ballColor", "white".equals(p1Ball) ? "white" : "yellow");
            broadcastMatchUpdate("balls_switched");
        } else if ("reset_match".equals(action)) {
            JSONObject settings = currentMatchState.getJSONObject("settings");
            int timeoutsAllowed = settings.getInt("timeoutsAllowed");
            for (int i = 0; i < 2; i++) {
                JSONObject p = players.getJSONObject(i);
                p.put("score", 0);
                p.put("currentRun", 0);
                p.put("highRun", 0);
                p.put("timeoutsLeft", timeoutsAllowed);
                p.put("innings", new JSONArray());
            }
            currentMatchState.put("id", "match_" + System.currentTimeMillis());
            currentMatchState.put("status", "playing");
            currentMatchState.put("currentInning", 1);
            currentMatchState.put("activePlayerIndex", 0);
            currentMatchState.put("starterPlayerIndex", 0);
            currentMatchState.put("winnerIndex", JSONObject.NULL);
            currentMatchState.put("isDraw", false);
            broadcastMatchUpdate("match_reset");
        }

        JSONObject res = new JSONObject();
        res.put("success", true);
        res.put("match", currentMatchState);
        return res;
    }

    private void broadcastMatchUpdate(String actionType) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("action", actionType);
            payload.put("table", "default");
            synchronized (this) {
                currentMatchState.put("lastUpdated", System.currentTimeMillis());
                payload.put("match", new JSONObject(currentMatchState.toString()));
            }
            byte[] bytes = ("event: match_update\ndata: " + payload.toString() + "\n\n")
                    .getBytes(StandardCharsets.UTF_8);
            for (OutputStream out : sseClients) {
                try {
                    synchronized (out) {
                        out.write(bytes);
                        out.flush();
                    }
                } catch (Exception e) {
                    sseClients.remove(out);
                }
            }
        } catch (Exception ignored) {}
    }

    private void serveStaticAsset(OutputStream out, String requestPath) throws IOException {
        String cleanPath = requestPath;
        if ("/".equals(cleanPath) || cleanPath.isEmpty()) {
            cleanPath = "/index.html";
        }
        String assetPath = "public" + cleanPath;
        AssetManager assets = context.getAssets();
        byte[] data;
        String mime = getMimeType(cleanPath);
        try {
            data = readAssetBytes(assets, assetPath);
        } catch (IOException notFound) {
            // SPA fallback to index.html
            data = readAssetBytes(assets, "public/index.html");
            mime = "text/html; charset=utf-8";
        }
        sendResponse(out, 200, mime, data);
    }

    private byte[] readAssetBytes(AssetManager assets, String path) throws IOException {
        try (InputStream is = assets.open(path);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        }
    }

    private String getMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private void sendJson(OutputStream out, int status, JSONObject json) throws IOException {
        sendResponse(out, status, "application/json; charset=utf-8",
                json.toString().getBytes(StandardCharsets.UTF_8));
    }

    private void sendResponse(OutputStream out, int status, String contentType, byte[] body) throws IOException {
        String statusText = status == 200 ? "OK" : status == 204 ? "No Content" : "Error";
        String headers =
                "HTTP/1.1 " + status + " " + statusText + "\r\n" +
                "Content-Type: " + contentType + "\r\n" +
                "Content-Length: " + body.length + "\r\n" +
                "Access-Control-Allow-Origin: *\r\n" +
                "Access-Control-Allow-Private-Network: true\r\n" +
                "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
                "Access-Control-Allow-Headers: Content-Type\r\n" +
                "Connection: close\r\n\r\n";
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        if (body.length > 0) {
            out.write(body);
        }
        out.flush();
    }

    private String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1) {
            if (b == '\n') break;
            if (b != '\r') bos.write(b);
        }
        if (b == -1 && bos.size() == 0) return null;
        return bos.toString("UTF-8");
    }

    public static List<String> getLocalIPAddresses() {
        List<String> ips = new ArrayList<>();
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                for (InetAddress addr : Collections.list(nif.getInetAddresses())) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        String ip = addr.getHostAddress();
                        if (ip != null && !ip.startsWith("169.254.")) {
                            ips.add(ip);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        ips.sort((a, b) -> Integer.compare(scoreIp(b), scoreIp(a)));
        return ips;
    }

    private static int scoreIp(String ip) {
        if (ip.startsWith("192.168.")) return 3;
        if (ip.startsWith("10.")) return 2;
        if (ip.matches("^172\\.(1[6-9]|2\\d|3[0-1])\\..*")) return 1;
        return 0;
    }

    private JSONObject createDefaultMatchState() {
        try {
            JSONObject settings = new JSONObject();
            settings.put("title", "3 Bant Karşılaşması");
            settings.put("targetPoints", 40);
            settings.put("hasInningLimit", false);
            settings.put("maxInnings", 40);
            settings.put("shotClockSeconds", 40);
            settings.put("timeoutsAllowed", 2);
            settings.put("timeoutSeconds", 40);
            settings.put("equalizingInning", true);
            settings.put("soundEnabled", true);
            settings.put("voiceAnnouncements", false);

            JSONObject p1 = new JSONObject();
            p1.put("id", "player_1");
            p1.put("name", "Oyuncu 1");
            p1.put("ballColor", "white");
            p1.put("hasDots", true);
            p1.put("score", 0);
            p1.put("currentRun", 0);
            p1.put("highRun", 0);
            p1.put("timeoutsLeft", 2);
            p1.put("innings", new JSONArray());

            JSONObject p2 = new JSONObject();
            p2.put("id", "player_2");
            p2.put("name", "Oyuncu 2");
            p2.put("ballColor", "yellow");
            p2.put("hasDots", true);
            p2.put("score", 0);
            p2.put("currentRun", 0);
            p2.put("highRun", 0);
            p2.put("timeoutsLeft", 2);
            p2.put("innings", new JSONArray());

            JSONArray players = new JSONArray();
            players.put(p1);
            players.put(p2);

            JSONObject state = new JSONObject();
            state.put("id", "match_" + System.currentTimeMillis());
            state.put("date", "");
            state.put("status", "playing");
            state.put("settings", settings);
            state.put("players", players);
            state.put("activePlayerIndex", 0);
            state.put("currentInning", 1);
            state.put("starterPlayerIndex", 0);
            state.put("winnerIndex", JSONObject.NULL);
            state.put("isDraw", false);
            state.put("shootoutRounds", new JSONArray());
            state.put("shootoutActivePlayerIndex", 0);
            state.put("inningsHistory", new JSONArray());
            state.put("lastUpdated", System.currentTimeMillis());
            return state;
        } catch (Exception e) {
            return new JSONObject();
        }
    }
}
