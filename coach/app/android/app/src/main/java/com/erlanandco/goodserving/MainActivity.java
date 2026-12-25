package com.erlanandco.goodserving;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AgePlugin.class); // the app's own plugin: before super, or the web side never sees it
        super.onCreate(savedInstanceState);
    }
}
