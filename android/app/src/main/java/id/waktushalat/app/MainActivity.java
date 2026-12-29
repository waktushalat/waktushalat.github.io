package id.waktushalat.app;

import android.os.Bundle;
import android.net.Uri;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import id.waktushalat.app.widget.WidgetPlugin;
import id.waktushalat.app.notification.PrayerNotificationPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetPlugin.class);
        registerPlugin(PrayerNotificationPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onBackPressed() {
        WebView webView = getBridge().getWebView();
        webView.evaluateJavascript(
            "(function(){const d=document.getElementById('pengaturan');if(d&&d.open){d.close();return true;}return false;})()",
            value -> {
                if ("true".equals(value)) return;

                String url = webView.getUrl();
                String path = url == null ? "/" : Uri.parse(url).getPath();
                boolean onMainPage = isMainPage(path);

                if (!onMainPage) {
                    webView.loadUrl("https://localhost/index.html");
                    webView.post(webView::clearHistory);
                } else {
                    webView.clearHistory();
                    finish();
                }
            }
        );
    }

    static boolean isMainPage(String path) {
        return path == null || "/".equals(path) || "/index.html".equals(path) || "/posisi-matahari.html".equals(path);
    }
}
