package io.github.eomm.travelguide;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Opens the PDFs of the app (e.g. the downloaded PDF resources, data/<slug>/offline-pdf/*.pdf) with the system
 * PDF viewer: the WebView can't show a PDF, so a link to one would do nothing. The file is copied from the APK
 * assets to the cache and shared through the FileProvider.
 */
@CapacitorPlugin(name = "PdfOpener")
public class PdfOpenerPlugin extends Plugin {

    private static final String TAG = "PdfOpener";

    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        Uri appUrl = Uri.parse(getBridge().getAppUrl());
        String path = url.getPath();
        boolean local = appUrl.getHost() != null && appUrl.getHost().equals(url.getHost()) && appUrl.getScheme().equals(url.getScheme());
        if (!local || path == null || !path.toLowerCase().endsWith(".pdf")) return null;
        try {
            open(copyToCache(path));
        } catch (IOException | ActivityNotFoundException e) {
            Log.e(TAG, "cannot open " + path, e);
        }
        return true;
    }

    private File copyToCache(String path) throws IOException {
        File file = new File(new File(getContext().getCacheDir(), "pdf"), path.replaceAll("^/+", ""));
        File dir = file.getParentFile();
        if (dir != null && !dir.isDirectory() && !dir.mkdirs()) throw new IOException("cannot create " + dir);
        try (InputStream in = getContext().getAssets().open("public" + path); OutputStream out = new FileOutputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        }
        return file;
    }

    private void open(File file) {
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/pdf")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(intent);
    }
}
