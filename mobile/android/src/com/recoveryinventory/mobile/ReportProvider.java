package com.recoveryinventory.mobile;

import android.app.Activity;
import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;

// Only the currently shared summary is kept in memory. No file or journal directory is exposed.
public final class ReportProvider extends ContentProvider {
    private static final String PDF="application/pdf";
    private static final String NAME="Recovery-Inventory.pdf";
    private static volatile Report active;
    private static final class Report {
        final byte[] bytes;
        final Uri uri;
        Report(String packageName,byte[] value){
            bytes=value;
            uri=Uri.parse("content://"+packageName+".summary/"+UUID.randomUUID()+"/"+NAME);
        }
    }
    static void share(Activity activity,byte[] bytes){
        if(bytes.length<5 || bytes[0]!='%' || bytes[1]!='P' || bytes[2]!='D' || bytes[3]!='F' || bytes[4]!='-')
            throw new IllegalArgumentException();
        Report report=new Report(activity.getPackageName(),bytes);
        active=report;
        final Uri uri=report.uri;
        Context context=activity.getApplicationContext();
        new Handler(Looper.getMainLooper()).postDelayed(()->{
            Report current=active;
            if(current!=null && current.uri.equals(uri))active=null;
            context.revokeUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
        },300000L);
        Intent send=new Intent(Intent.ACTION_SEND).setType(PDF).putExtra(Intent.EXTRA_STREAM,uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(NAME,uri));
        activity.startActivity(Intent.createChooser(send,"Share PDF"));
    }

    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){
        Report report=active;
        return report!=null && report.uri.equals(uri)?PDF:null;
    }
    @Override public Cursor query(Uri uri,String[] fields,String selection,String[] args,String order){
        Report report=active;
        if(report==null || !report.uri.equals(uri))return null;
        if(fields==null)fields=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor cursor=new MatrixCursor(fields);
        MatrixCursor.RowBuilder row=cursor.newRow();
        for(String key:fields){
            if(OpenableColumns.DISPLAY_NAME.equals(key))row.add(NAME);
            else if(OpenableColumns.SIZE.equals(key))row.add(report.bytes.length);
            else row.add(null);
        }
        return cursor;
    }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        Report report=active;
        if(!"r".equals(mode)||report==null||!report.uri.equals(uri))throw new FileNotFoundException();
        return openPipeHelper(uri,PDF,null,report.bytes,(fd,u,m,opts,data)->{
            try(OutputStream output=new ParcelFileDescriptor.AutoCloseOutputStream(fd)){
                output.write(data);
            }catch(IOException ignored){ /* The receiving app can cancel a read. */ }
        });
    }
    @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    @Override public int update(Uri uri,ContentValues values,String where,String[] args){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String where,String[] args){throw new UnsupportedOperationException();}
}
