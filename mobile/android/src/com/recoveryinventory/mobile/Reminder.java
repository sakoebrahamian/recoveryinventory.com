package com.recoveryinventory.mobile;

import android.app.*;
import android.content.*;
import java.util.Calendar;

public final class Reminder extends BroadcastReceiver {
    static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    static void schedule(Context context, String time) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent next = PendingIntent.getBroadcast(context, 8,
            new Intent(context, Reminder.class).setAction("daily"), FLAGS);
        alarms.cancel(next);
        if (time.isEmpty()) return;
        Calendar date = Calendar.getInstance();
        date.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0,2)));
        date.set(Calendar.MINUTE, Integer.parseInt(time.substring(3,5)));
        date.set(Calendar.SECOND, 0);
        if (date.getTimeInMillis() <= System.currentTimeMillis()) date.add(Calendar.DAY_OF_MONTH,1);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, date.getTimeInMillis(), next);
    }

    // The app's own letters in the status bar, with the system bell as a fallback.
    private static int icon(Context context) {
        int id = context.getResources().getIdentifier("ic_stat_ri","drawable",context.getPackageName());
        return id != 0 ? id : android.R.drawable.ic_popup_reminder;
    }
    @Override public void onReceive(Context context, Intent intent) {
        String time = context.getSharedPreferences("settings", 0).getString("alarm", "");
        schedule(context, time);
        if (time.isEmpty() || !"daily".equals(intent.getAction())) return;
        NotificationManager service = context.getSystemService(NotificationManager.class);
        if (!service.areNotificationsEnabled()) return;
        service.createNotificationChannel(new NotificationChannel("daily","Daily check-in",NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(context,Journal.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Notification alarm = new Notification.Builder(context, "daily")
            .setSmallIcon(icon(context)).setColor(0xFF173F3A)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentTitle("A moment for yourself").setContentText("Your daily check-in is ready.")
            .setContentIntent(PendingIntent.getActivity(context, 9, open, FLAGS)).setAutoCancel(true).build();
        service.notify(8,alarm);
    }
}
