package com.erlanandco.goodserving;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.agesignals.*;
import com.google.android.play.agesignals.model.*;

/**
 * Some US states make apps ask the phone for the person's age range (California from January 1, 2027, Texas already).
 * SatelyAge.check() asks Google Play only when Play says a law here requires it. It answers with one word, nothing else:
 *   "notRequired"  no law asks for it here
 *   "adult"        18 or older
 *   "minor"        under 18
 *   "none"         no answer: not shared, not verified yet, an error, or a phone without Google Play
 * The age range itself never leaves this file: it isn't saved, logged or handed to the app's own code.
 * The iPhone half is ios/App/App/SatelyAge.swift.
 */
@CapacitorPlugin(name = "SatelyAge")
public class AgePlugin extends Plugin {

    @PluginMethod
    public void check(PluginCall call) {
        try {
            AgeSignalsManager ages = AgeSignalsManagerFactory.create(getContext().getApplicationContext());
            ages.getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
                .addOnFailureListener(e -> answer(call, "none"))
                .addOnSuccessListener(laws -> {
                    if (laws.features().contains(ApplicableAgeFeature.MANDATORY_SHARING)) ask(call, ages);
                    else answer(call, "notRequired");
                });
        } catch (Exception e) {
            answer(call, "none");
        }
    }

    private void ask(PluginCall call, AgeSignalsManager ages) {
        try {
            ages.requestAgeSignalsAccess(AgeSignalsAccessRequest.builder().setActivity(getActivity()).build())
                .addOnFailureListener(e -> answer(call, "none"))
                .addOnSuccessListener(access -> {
                    Integer status = access.ageSignalsStatus();
                    if (status == null || status != AgeSignalsStatus.SHARED) { answer(call, "none"); return; }
                    read(call, ages);
                });
        } catch (Exception e) {
            answer(call, "none");
        }
    }

    private void read(PluginCall call, AgeSignalsManager ages) {
        try {
            ages.checkAgeSignals(AgeSignalsRequest.builder().build())
                .addOnFailureListener(e -> answer(call, "none"))
                .addOnSuccessListener(r -> answer(call, word(r.ageLower(), r.ageUpper())));
        } catch (Exception e) {
            answer(call, "none");
        }
    }

    /** A range on both sides of 18, or no range at all, says nothing: never guess. */
    static String word(Integer from, Integer to) {
        if (from != null && from >= 18) return "adult";
        if (to != null && to <= 18) return "minor";
        return "none";
    }

    private static void answer(PluginCall call, String word) {
        JSObject out = new JSObject();
        out.put("answer", word);
        call.resolve(out);
    }
}
