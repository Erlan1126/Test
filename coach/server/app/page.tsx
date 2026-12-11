import { BRAND } from "@/lib/brand.ts";

export default function Home() {
  return (
    <main className="wrap">
      <p className="muted">{BRAND}</p>
      <h1>Snap your plate. Hit your protein. Feel better on your GLP-1.</h1>
      <p>On Ozempic, Wegovy, Mounjaro or Zepbound you eat less, so every bite counts. {BRAND} looks at a photo of your meal,
        tells you the protein and fiber in it, and suggests easy foods that fit how you feel today.</p>
      <div className="card"><b>Photo check:</b> protein, fiber and calories from one picture.</div>
      <div className="card"><b>Feel-better ideas:</b> small meals for nausea, constipation or no appetite.</div>
      <div className="card"><b>Shot day, water and side effects</b> in one place, with a summary to show your doctor.</div>
      <p><b>Coming soon to the App Store.</b></p>
      <p className="muted small">{BRAND} is a food and habit tracker, not medical advice. Talk to your doctor about your medicine.
        {" "}<a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
    </main>
  );
}
