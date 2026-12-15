package com.recoveryinventory.mobile;

import android.content.Context;
import android.security.keystore.*;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

final class PrivateStore {
    private final File dir;
    private static final String ALIAS = "private-journal-v1";
    PrivateStore(Context context) { dir = context.getNoBackupFilesDir(); }
    private SecretKey key() throws Exception {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        if (keys.containsAlias(ALIAS)) return (SecretKey)keys.getKey(ALIAS,null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    // Whether a value is stored, without decrypting it.
    synchronized boolean has(String name) { return new File(dir,name).exists(); }
    synchronized String read(String name) throws Exception {
        File target = new File(dir,name);
        if (!target.exists()) return "";
        byte[] data = new AtomicFile(target).readFully();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128,Arrays.copyOf(data,12)));
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        return new String(cipher.doFinal(data,12,data.length-12), StandardCharsets.UTF_8);
    }
    synchronized void write(String name, String value) throws Exception {
        AtomicFile item = new AtomicFile(new File(dir,name));
        if (value.isEmpty()) { item.delete(); return; }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key());
        cipher.updateAAD(name.getBytes(StandardCharsets.UTF_8));
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        if (cipher.getIV().length != 12) throw new IOException();
        FileOutputStream out = item.startWrite();
        try {
            out.write(cipher.getIV());
            out.write(encrypted);
            item.finishWrite(out);
        } catch (IOException ex) { item.failWrite(out); throw ex; }
    }
}
