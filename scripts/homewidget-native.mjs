// Membuat widget LAYAR UTAMA Android (App Widget) untuk Buku Kas.
// Dipanggil dari patch-android.mjs setelah `cap add android`. Idempoten.
//   - BkWidgetPlugin  : jembatan Capacitor (update data + minta pasang widget)
//   - BkWidgetBase    : penyimpanan data, logika streak/jam, jam alarm tiap jam
//   - StreakWidget    : api di kanan atas, mengecil tiap jam, padam saat ganti hari tanpa setoran
//   - SaldoWidget     : "mood" berubah (hijau/kuning/merah) mengikuti jatah harian
//   - RingkasWidget   : bar rasio pengeluaran vs pemasukan + chip streak
import fs from 'node:fs';
import path from 'node:path';

const FLAME = {
  out: 'M32,4C35,18 50,26 50,46C50,62 42,74 32,74C22,74 14,62 14,46C14,36 20,30 24,24C25,30 28,32 30,32C28,22 28,12 32,4Z',
  mid: 'M32,26C34,34 42,40 42,52C42,62 38,68 32,68C26,68 22,62 22,52C22,44 27,40 29,35C30,38 31,38 32,38C31,33 31,30 32,26Z',
  inn: 'M32,46C34,50 37,54 37,59C37,63 35,66 32,66C29,66 27,63 27,59C27,54 30,50 32,46Z'
};
const SCALES = { 5: 1.0, 4: 0.86, 3: 0.72, 2: 0.58, 1: 0.44 };

const XML = '<?xml version="1.0" encoding="utf-8"?>\n';

function flameVector(scale, off) {
  const c = off ? ['#FF8A93A0', '#FFB4BCC6', '#FFE3E8EE'] : ['#FFFF7A1A', '#FFFFB703', '#FFFFF3C4'];
  return `${XML}<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="60dp" android:viewportWidth="64" android:viewportHeight="80">
    <group android:pivotX="32" android:pivotY="74" android:scaleX="${scale}" android:scaleY="${scale}">
        <path android:fillColor="${c[0]}" android:pathData="${FLAME.out}" />
        <path android:fillColor="${c[1]}" android:pathData="${FLAME.mid}" />
        <path android:fillColor="${c[2]}" android:pathData="${FLAME.inn}" />
    </group>
</vector>
`;
}
function gradient(a, b, angle, r = 24) {
  return `${XML}<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:startColor="${a}" android:endColor="${b}" android:angle="${angle}" />
    <corners android:radius="${r}dp" />
</shape>
`;
}
const info = (cells, w, h, layout, desc) => `${XML}<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="${w}dp"
    android:minHeight="${h}dp"
    android:targetCellWidth="${cells[0]}"
    android:targetCellHeight="${cells[1]}"
    android:updatePeriodMillis="1800000"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:initialLayout="@layout/${layout}"
    android:description="@string/${desc}" />
`;

const LAYOUT_STREAK = `${XML}<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bk_wbg_fire"
    android:padding="12dp">
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical">
        <TextView
            android:id="@+id/w_label"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginRight="52dp"
            android:text="STREAK NABUNG"
            android:textColor="#CCFFFFFF"
            android:textSize="10sp"
            android:textStyle="bold"
            android:singleLine="true" />
        <TextView
            android:id="@+id/w_num"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="0"
            android:textColor="#FFFFFFFF"
            android:textSize="40sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/w_unit"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="hari beruntun"
            android:textColor="#FFFFFFFF"
            android:textSize="12sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/w_line"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:maxLines="3"
            android:ellipsize="end"
            android:text=""
            android:textColor="#E6FFFFFF"
            android:textSize="11sp" />
    </LinearLayout>
    <ImageView
        android:id="@+id/w_flame"
        android:layout_width="48dp"
        android:layout_height="60dp"
        android:layout_gravity="top|right"
        android:scaleType="fitCenter"
        android:src="@drawable/bk_flame_5" />
</FrameLayout>
`;

const LAYOUT_SALDO = `${XML}<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bk_wbg_green"
    android:orientation="vertical"
    android:padding="12dp">
    <TextView
        android:id="@+id/w_label"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="SALDO"
        android:textColor="#CCFFFFFF"
        android:textSize="10sp"
        android:textStyle="bold" />
    <TextView
        android:id="@+id/w_saldo"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:singleLine="true"
        android:text="Rp 0"
        android:textColor="#FFFFFFFF"
        android:textSize="22sp"
        android:textStyle="bold" />
    <TextView
        android:id="@+id/w_mood"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:text="😎"
        android:textSize="26sp" />
    <TextView
        android:id="@+id/w_jatah"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:singleLine="true"
        android:text=""
        android:textColor="#FFFFFFFF"
        android:textSize="12sp"
        android:textStyle="bold" />
    <TextView
        android:id="@+id/w_line"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:maxLines="2"
        android:ellipsize="end"
        android:text=""
        android:textColor="#E6FFFFFF"
        android:textSize="11sp" />
</LinearLayout>
`;

const LAYOUT_RINGKAS = `${XML}<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/bk_wbg_blue"
    android:orientation="vertical"
    android:padding="12dp">
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal">
        <TextView
            android:id="@+id/w_label"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:singleLine="true"
            android:text="BULAN INI"
            android:textColor="#CCFFFFFF"
            android:textSize="10sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/w_chip"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="🔥 0"
            android:textColor="#FFFFFFFF"
            android:textSize="12sp"
            android:textStyle="bold" />
    </LinearLayout>
    <TextView
        android:id="@+id/w_saldo"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:singleLine="true"
        android:text="Rp 0"
        android:textColor="#FFFFFFFF"
        android:textSize="24sp"
        android:textStyle="bold" />
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:orientation="horizontal">
        <TextView
            android:id="@+id/w_in"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:singleLine="true"
            android:text="Masuk"
            android:textColor="#FFB9F6CA"
            android:textSize="12sp"
            android:textStyle="bold" />
        <TextView
            android:id="@+id/w_out"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="right"
            android:singleLine="true"
            android:text="Keluar"
            android:textColor="#FFFFCDD2"
            android:textSize="12sp"
            android:textStyle="bold" />
    </LinearLayout>
    <ProgressBar
        android:id="@+id/w_bar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="8dp"
        android:layout_marginTop="6dp"
        android:max="100"
        android:progress="0"
        android:progressDrawable="@drawable/bk_wbar" />
    <TextView
        android:id="@+id/w_line"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:maxLines="2"
        android:ellipsize="end"
        android:text=""
        android:textColor="#E6FFFFFF"
        android:textSize="11sp" />
</LinearLayout>
`;

const BAR = `${XML}<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@android:id/background">
        <shape android:shape="rectangle">
            <solid android:color="#33FFFFFF" />
            <corners android:radius="4dp" />
        </shape>
    </item>
    <item android:id="@android:id/progress">
        <clip>
            <shape android:shape="rectangle">
                <solid android:color="#FFFFE082" />
                <corners android:radius="4dp" />
            </shape>
        </clip>
    </item>
</layer-list>
`;

const STRINGS = `${XML}<resources>
    <string name="bk_w_streak">Buku Kas · Streak</string>
    <string name="bk_w_saldo">Buku Kas · Saldo</string>
    <string name="bk_w_ringkas">Buku Kas · Ringkasan</string>
    <string name="bk_w_streak_d">Api streak menabung: mengecil tiap jam kalau belum menabung, padam kalau streak putus.</string>
    <string name="bk_w_saldo_d">Saldo dan jatah harian dengan mood yang berubah.</string>
    <string name="bk_w_ringkas_d">Pemasukan, pengeluaran, dan bar rasio bulan ini.</string>
</resources>
`;

function javaSources(pkg) {
  const head = `package ${pkg};\n\n`;
  const base = `${head}import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Penyimpanan data + logika bersama untuk semua widget layar utama. */
public final class BkWidgetBase {
    static final String PREFS = "bk_widget";
    static final String KEY = "data";
    static final String ACTION_TICK = "${pkg}.WIDGET_TICK";

    private BkWidgetBase() {}

    static JSONObject load(Context c) {
        try {
            SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String s = sp.getString(KEY, null);
            if (s != null && s.length() > 0) return new JSONObject(s);
        } catch (Exception e) { /* data rusak: pakai kosong */ }
        return new JSONObject();
    }

    static void save(Context c, String json) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply();
    }

    static boolean hasData(JSONObject d) { return d != null && d.has("t"); }

    static String ymd(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static boolean hasDay(JSONArray days, int d) {
        if (days == null) return false;
        for (int i = 0; i < days.length(); i++) if (days.optInt(i, -1) == d) return true;
        return false;
    }

    /** Keadaan api: lit/padam, level 5..1 (besar..kecil), sudah menabung hari ini, hari libur. */
    static final class Flame {
        int n = 0;
        boolean lit = false, done = false, offDay = false, broken = false;
        int level = 5;
    }

    static Flame flame(JSONObject d, Calendar now) {
        Flame f = new Flame();
        JSONObject s = d.optJSONObject("streak");
        if (s == null) return f;
        int n = s.optInt("n", 0);
        String last = s.optString("last", "");
        JSONArray days = s.optJSONArray("days");
        String today = ymd(now);
        boolean schedToday = hasDay(days, now.get(Calendar.DAY_OF_WEEK) - 1);
        f.done = today.equals(last);
        f.offDay = !schedToday;
        boolean alive = n > 0;
        if (alive && !f.done) {
            Calendar c = (Calendar) now.clone();
            String prev = null;
            for (int i = 0; i < 7; i++) {
                c.add(Calendar.DATE, -1);
                if (hasDay(days, c.get(Calendar.DAY_OF_WEEK) - 1)) { prev = ymd(c); break; }
            }
            if (prev != null && last.compareTo(prev) < 0) alive = false;
        }
        f.broken = n > 0 && !alive;
        f.lit = alive;
        f.n = alive ? n : 0;
        if (alive && !f.done && !f.offDay) {
            int h = now.get(Calendar.HOUR_OF_DAY);
            f.level = 5 - h / 5;
            if (f.level < 1) f.level = 1;
        }
        return f;
    }

    static String rp(long v) {
        boolean neg = v < 0;
        long a = Math.abs(v);
        String s = Long.toString(a);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (i > 0 && (s.length() - i) % 3 == 0) b.append('.');
            b.append(s.charAt(i));
        }
        return (neg ? "-Rp " : "Rp ") + b;
    }

    /** Ringkas untuk ruang sempit: 1,25 jt / 2,4 M. */
    static String rpShort(long v) {
        long a = Math.abs(v);
        String sign = v < 0 ? "-" : "";
        if (a >= 1000000000L) return sign + "Rp " + String.format(Locale.forLanguageTag("id-ID"), "%.1f", a / 1e9) + " M";
        if (a >= 1000000L) return sign + "Rp " + String.format(Locale.forLanguageTag("id-ID"), "%.2f", a / 1e6) + " jt";
        return rp(v);
    }

    static PendingIntent launch(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i == null) i = new Intent();
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) fl |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, 0, i, fl);
    }

    static boolean anyWidget(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        Class<?>[] all = new Class<?>[] { StreakWidget.class, SaldoWidget.class, RingkasWidget.class };
        for (Class<?> k : all) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids != null && ids.length > 0) return true;
        }
        return false;
    }

    static PendingIntent tickIntent(Context c) {
        Intent i = new Intent(c, StreakWidget.class);
        i.setAction(ACTION_TICK);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) fl |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, 7, i, fl);
    }

    /** Alarm berikutnya tepat di awal jam (00:00, 01:00, ...) supaya api menyusut tiap jam. */
    static void scheduleTick(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = tickIntent(c);
            if (!anyWidget(c)) { am.cancel(pi); return; }
            Calendar t = Calendar.getInstance();
            t.add(Calendar.HOUR_OF_DAY, 1);
            t.set(Calendar.MINUTE, 0);
            t.set(Calendar.SECOND, 2);
            t.set(Calendar.MILLISECOND, 0);
            long at = t.getTimeInMillis();
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi);
            else am.set(AlarmManager.RTC, at, pi);
        } catch (Exception e) { /* alarm gagal: update 30 menit tetap jalan */ }
    }

    static void refreshAll(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            JSONObject d = load(c);
            Calendar now = Calendar.getInstance();
            refreshOne(c, m, new StreakWidget(), StreakWidget.class, d, now);
            refreshOne(c, m, new SaldoWidget(), SaldoWidget.class, d, now);
            refreshOne(c, m, new RingkasWidget(), RingkasWidget.class, d, now);
        } catch (Exception e) { /* abaikan */ }
        scheduleTick(c);
    }

    private static void refreshOne(Context c, AppWidgetManager m, BkWidgetProvider p, Class<?> k, JSONObject d, Calendar now) {
        int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
        if (ids == null) return;
        for (int id : ids) {
            try { m.updateAppWidget(id, p.build(c, d, now)); } catch (Exception e) { /* satu widget gagal, lanjut */ }
        }
    }
}
`;
  const provider = `${head}import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.appwidget.AppWidgetProvider;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

public abstract class BkWidgetProvider extends AppWidgetProvider {
    abstract RemoteViews build(Context c, JSONObject d, Calendar now);

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = BkWidgetBase.load(c);
        Calendar now = Calendar.getInstance();
        for (int id : ids) {
            try { m.updateAppWidget(id, build(c, d, now)); } catch (Exception e) { /* lanjut */ }
        }
        BkWidgetBase.scheduleTick(c);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (BkWidgetBase.ACTION_TICK.equals(a)
                || Intent.ACTION_DATE_CHANGED.equals(a)
                || Intent.ACTION_TIME_CHANGED.equals(a)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(a)
                || Intent.ACTION_BOOT_COMPLETED.equals(a)) {
            BkWidgetBase.refreshAll(c);
            return;
        }
        super.onReceive(c, i);
    }

    @Override
    public void onEnabled(Context c) { BkWidgetBase.scheduleTick(c); }

    @Override
    public void onDisabled(Context c) { BkWidgetBase.scheduleTick(c); }
}
`;
  const streak = `${head}import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** Api di kanan atas: besar di pagi hari, menyusut tiap jam, padam kalau streak putus. */
public class StreakWidget extends BkWidgetProvider {
    @Override
    RemoteViews build(Context c, JSONObject d, Calendar now) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_streak);
        v.setOnClickPendingIntent(R.id.w_root, BkWidgetBase.launch(c));
        if (!BkWidgetBase.hasData(d)) {
            v.setTextViewText(R.id.w_num, "0");
            v.setTextViewText(R.id.w_unit, "hari beruntun");
            v.setTextViewText(R.id.w_line, "Buka Buku Kas dulu biar apinya nyala.");
            v.setImageViewResource(R.id.w_flame, R.drawable.bk_flame_off);
            v.setInt(R.id.w_root, "setBackgroundResource", R.drawable.bk_wbg_off);
            return v;
        }
        BkWidgetBase.Flame f = BkWidgetBase.flame(d, now);
        int h = now.get(Calendar.HOUR_OF_DAY);
        v.setTextViewText(R.id.w_num, Integer.toString(f.n));
        v.setTextViewText(R.id.w_unit, f.n == 1 ? "hari beruntun" : "hari beruntun");
        String line;
        int flame;
        int bg;
        if (!f.lit) {
            flame = R.drawable.bk_flame_off;
            bg = R.drawable.bk_wbg_off;
            line = f.broken ? "Yah, apinya padam. Nabung hari ini buat mulai lagi, gas!" : "Belum ada api. Setor tabungan sekali aja, langsung nyala!";
        } else {
            switch (f.level) {
                case 5: flame = R.drawable.bk_flame_5; break;
                case 4: flame = R.drawable.bk_flame_4; break;
                case 3: flame = R.drawable.bk_flame_3; break;
                case 2: flame = R.drawable.bk_flame_2; break;
                default: flame = R.drawable.bk_flame_1; break;
            }
            bg = R.drawable.bk_wbg_fire;
            if (f.done) line = "Aman bro, hari ini udah nabung. Api ngegas lagi! 🔥";
            else if (f.offDay) line = "Hari santai, api tetap nyala. Mau nabung juga boleh.";
            else if (h < 12) line = "Api masih gede. Sebelum ngecil, nabung dikit yuk.";
            else if (h < 18) line = "Apinya mulai nyusut nih… selamatin sebelum malam!";
            else line = "Tinggal secuil! Nabung sekarang atau padam jam 00:00.";
        }
        v.setImageViewResource(R.id.w_flame, flame);
        v.setInt(R.id.w_root, "setBackgroundResource", bg);
        v.setTextViewText(R.id.w_line, line);
        return v;
    }
}
`;
  const saldo = `${head}import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** Mood widget berubah mengikuti jatah harian: santai / hati-hati / darurat. */
public class SaldoWidget extends BkWidgetProvider {
    @Override
    RemoteViews build(Context c, JSONObject d, Calendar now) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_saldo);
        v.setOnClickPendingIntent(R.id.w_root, BkWidgetBase.launch(c));
        int h = now.get(Calendar.HOUR_OF_DAY);
        String sapa = h < 11 ? "PAGI" : h < 15 ? "SIANG" : h < 18 ? "SORE" : "MALAM";
        v.setTextViewText(R.id.w_label, "SALDO · " + sapa);
        if (!BkWidgetBase.hasData(d)) {
            v.setTextViewText(R.id.w_saldo, "Rp –");
            v.setTextViewText(R.id.w_mood, "👋");
            v.setTextViewText(R.id.w_jatah, "");
            v.setTextViewText(R.id.w_line, "Buka Buku Kas sekali biar datanya muncul.");
            v.setInt(R.id.w_root, "setBackgroundResource", R.drawable.bk_wbg_off);
            return v;
        }
        long saldo = d.optLong("saldo", 0);
        long jatah = d.optLong("jatah", -1);
        v.setTextViewText(R.id.w_saldo, BkWidgetBase.rpShort(saldo));
        String mood, line, jt;
        int bg;
        if (saldo < 0) {
            mood = "😱"; bg = R.drawable.bk_wbg_red; jt = "Saldo minus";
            line = "Waduh, saldo minus. Rem dulu jajannya, bro.";
        } else if (jatah < 0) {
            mood = "🧐"; bg = R.drawable.bk_wbg_blue; jt = "Jatah belum diatur";
            line = "Atur anggaran biar ada jatah harian.";
        } else if (jatah == 0) {
            mood = "🥶"; bg = R.drawable.bk_wbg_red; jt = "Jatah hari ini habis";
            line = "Puasa jajan dulu ya, dompet lagi napas.";
        } else if (jatah < 30000) {
            mood = "😬"; bg = R.drawable.bk_wbg_amber; jt = "Jatah " + BkWidgetBase.rp(jatah) + "/hari";
            line = "Pas-pasan nih. Pilih yang penting aja.";
        } else {
            mood = "😎"; bg = R.drawable.bk_wbg_green; jt = "Jatah " + BkWidgetBase.rp(jatah) + "/hari";
            line = "Aman jaya! Boleh ngopi, tapi jangan kalap.";
        }
        v.setTextViewText(R.id.w_mood, mood);
        v.setTextViewText(R.id.w_jatah, jt);
        v.setTextViewText(R.id.w_line, line);
        v.setInt(R.id.w_root, "setBackgroundResource", bg);
        return v;
    }
}
`;
  const ringkas = `${head}import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** Bar rasio pengeluaran terhadap pemasukan: makin penuh, makin merah (Android 12+). */
public class RingkasWidget extends BkWidgetProvider {
    @Override
    RemoteViews build(Context c, JSONObject d, Calendar now) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_ringkas);
        v.setOnClickPendingIntent(R.id.w_root, BkWidgetBase.launch(c));
        if (!BkWidgetBase.hasData(d)) {
            v.setTextViewText(R.id.w_saldo, "Rp –");
            v.setTextViewText(R.id.w_in, "Masuk");
            v.setTextViewText(R.id.w_out, "Keluar");
            v.setTextViewText(R.id.w_line, "Buka Buku Kas sekali biar datanya muncul.");
            v.setProgressBar(R.id.w_bar, 100, 0, false);
            return v;
        }
        long saldo = d.optLong("saldo", 0);
        long masuk = d.optLong("masuk", 0);
        long keluar = d.optLong("keluar", 0);
        BkWidgetBase.Flame f = BkWidgetBase.flame(d, now);
        v.setTextViewText(R.id.w_saldo, BkWidgetBase.rpShort(saldo));
        v.setTextViewText(R.id.w_in, "↑ " + BkWidgetBase.rpShort(masuk));
        v.setTextViewText(R.id.w_out, "↓ " + BkWidgetBase.rpShort(keluar));
        v.setTextViewText(R.id.w_chip, (f.lit ? "🔥 " : "💤 ") + f.n);
        int pct = masuk > 0 ? (int) Math.min(100L, Math.round(keluar * 100.0 / masuk)) : (keluar > 0 ? 100 : 0);
        v.setProgressBar(R.id.w_bar, 100, pct, false);
        int tint = pct >= 90 ? Color.parseColor("#FF8A80") : pct >= 70 ? Color.parseColor("#FFD180") : Color.parseColor("#B9F6CA");
        if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.w_bar, "setProgressTintList", ColorStateList.valueOf(tint));
        String line;
        if (masuk <= 0 && keluar <= 0) line = "Bulan ini masih sepi. Catat transaksi pertamamu!";
        else if (pct >= 100) line = "Pengeluaran udah lewat pemasukan. Awas boncos!";
        else if (pct >= 70) line = "Udah kepake " + pct + "% dari pemasukan. Pelan-pelan ya.";
        else line = "Baru " + pct + "% kepake. Hemat banget, mantap!";
        v.setTextViewText(R.id.w_line, line);
        return v;
    }
}
`;
  const plugin = `${head}import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BkWidget")
public class BkWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        try {
            Context c = getContext();
            BkWidgetBase.save(c, call.getData().toString());
            BkWidgetBase.refreshAll(c);
            call.resolve();
        } catch (Exception e) {
            call.reject("Gagal memperbarui widget");
        }
    }

    @PluginMethod
    public void pin(PluginCall call) {
        JSObject r = new JSObject();
        try {
            Context c = getContext();
            String kind = call.getString("kind", "streak");
            Class<?> k = "saldo".equals(kind) ? SaldoWidget.class : "ringkas".equals(kind) ? RingkasWidget.class : StreakWidget.class;
            boolean ok = false;
            if (Build.VERSION.SDK_INT >= 26) {
                AppWidgetManager m = AppWidgetManager.getInstance(c);
                if (m.isRequestPinAppWidgetSupported()) {
                    ok = m.requestPinAppWidget(new ComponentName(c, k), null, null);
                }
            }
            r.put("supported", ok);
            call.resolve(r);
        } catch (Exception e) {
            r.put("supported", false);
            call.resolve(r);
        }
    }
}
`;
  return { BkWidgetBase: base, BkWidgetProvider: provider, StreakWidget: streak, SaldoWidget: saldo, RingkasWidget: ringkas, BkWidgetPlugin: plugin };
}

export function generateHomeWidgets(root) {
  const main = path.join(root, 'app/src/main');
  const res = path.join(main, 'res');
  const manP = path.join(main, 'AndroidManifest.xml');
  // cari MainActivity.java -> paket
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const mainAct = walk(path.join(main, 'java')).find((f) => f.endsWith('MainActivity.java'));
  if (!mainAct) throw new Error('MainActivity.java tidak ditemukan');
  let act = fs.readFileSync(mainAct, 'utf8');
  const pkg = (act.match(/^\s*package\s+([\w.]+)\s*;/m) || [])[1];
  if (!pkg) throw new Error('paket MainActivity tidak terbaca');
  const dir = path.dirname(mainAct);

  for (const [name, src] of Object.entries(javaSources(pkg))) fs.writeFileSync(path.join(dir, name + '.java'), src);

  // MainActivity: daftarkan plugin sebelum super.onCreate
  if (!/BkWidgetPlugin/.test(act)) {
    act = `package ${pkg};

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BkWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
    fs.writeFileSync(mainAct, act);
  } else if (!/registerPlugin\(BkWidgetPlugin\.class\)/.test(act)) {
    throw new Error('MainActivity sudah dimodifikasi tapi tanpa registerPlugin BkWidgetPlugin');
  }

  // resource
  const w = (rel, txt) => { const p = path.join(res, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, txt); };
  w('layout/widget_streak.xml', LAYOUT_STREAK);
  w('layout/widget_saldo.xml', LAYOUT_SALDO);
  w('layout/widget_ringkas.xml', LAYOUT_RINGKAS);
  w('xml/bk_widget_streak_info.xml', info([2, 2], 110, 110, 'widget_streak', 'bk_w_streak_d'));
  w('xml/bk_widget_saldo_info.xml', info([2, 2], 110, 110, 'widget_saldo', 'bk_w_saldo_d'));
  w('xml/bk_widget_ringkas_info.xml', info([4, 2], 250, 110, 'widget_ringkas', 'bk_w_ringkas_d'));
  w('values/bk_widgets.xml', STRINGS);
  w('drawable/bk_wbar.xml', BAR);
  w('drawable/bk_wbg_fire.xml', gradient('#FF2B1B14', '#FF1A110C', 315, 30));
  w('drawable/bk_wbg_off.xml', gradient('#FF7B8494', '#FF69727F', 315, 30));
  w('drawable/bk_wbg_green.xml', gradient('#FF16B184', '#FF0E9F76', 315, 26));
  w('drawable/bk_wbg_amber.xml', gradient('#FFFFB02E', '#FFF59E0B', 315, 26));
  w('drawable/bk_wbg_red.xml', gradient('#FFFF6B5E', '#FFFF5A4E', 315, 26));
  w('drawable/bk_wbg_blue.xml', gradient('#FF1B2340', '#FF141B34', 315, 20));
  for (const [lv, sc] of Object.entries(SCALES)) w(`drawable/bk_flame_${lv}.xml`, flameVector(sc, false));
  w('drawable/bk_flame_off.xml', flameVector(0.8, true));

  // manifest
  let man = fs.readFileSync(manP, 'utf8');
  if (!man.includes(pkg + '.StreakWidget')) {
    const rcv = (cls, label, info, extra) => `
        <receiver android:name="${pkg}.${cls}" android:exported="true" android:label="@string/${label}">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />${extra}
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/${info}" />
        </receiver>`;
    const sysActs = `
                <action android:name="${pkg}.WIDGET_TICK" />
                <action android:name="android.intent.action.DATE_CHANGED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
                <action android:name="android.intent.action.BOOT_COMPLETED" />`;
    const block = rcv('StreakWidget', 'bk_w_streak', 'bk_widget_streak_info', sysActs)
      + rcv('SaldoWidget', 'bk_w_saldo', 'bk_widget_saldo_info', '')
      + rcv('RingkasWidget', 'bk_w_ringkas', 'bk_widget_ringkas_info', '') + '\n';
    if (!man.includes('</application>')) throw new Error('manifest tanpa </application>');
    man = man.replace('</application>', block + '    </application>');
    fs.writeFileSync(manP, man);
  }
  return pkg;
}
