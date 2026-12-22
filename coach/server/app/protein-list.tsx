// The free gift: shown on the landing page right after someone joins the waitlist (?joined=1 or 2).
// Amounts are rounded from hospital and brand tables (sources: sately/growth/landing/protein-list-sources.md).
const GROUPS: { title: string; note: string; foods: [string, string, string][] }[] = [
  { title: "Drink it", note: "For when food sounds awful", foods: [
    ["Bottled protein shake", "1 bottle", "20 to 30 g"], ["Ultra-filtered milk", "1 cup", "about 13 g"], ["Plain kefir", "1 cup", "about 9 g"],
    ["Bone broth", "1 cup", "about 9 g"], ["Regular milk", "1 cup", "about 8 g"], ["Soy milk", "1 cup", "7 to 10 g"]] },
  { title: "Eat it cold", note: "No cooking when you feel rough", foods: [
    ["Cooked shrimp", "3 oz", "17 to 19 g"], ["Greek yogurt", "1 small tub", "about 15 g"], ["String cheese", "2 sticks", "about 14 g"],
    ["Cottage cheese", "½ cup", "about 12 g"], ["Boiled eggs", "2 eggs", "about 12 g"], ["Turkey slices", "3 oz", "11 to 14 g"]] },
  { title: "Keep it soft", note: "When chewing feels like work", foods: [
    ["Tofu", "½ cup", "10 to 20 g"], ["Part-skim ricotta", "½ cup", "about 14 g"], ["Scrambled eggs", "2 eggs", "about 12 g"],
    ["Lentil soup", "1 cup", "about 9 g"], ["Black beans", "½ cup", "about 8 g"], ["Refried beans", "½ cup", "about 7 g"]] },
  { title: "Keep it in your bag", note: "For when you forget to eat", foods: [
    ["Tuna pouch", "1 pouch", "about 15 g"], ["Protein bar", "1 bar", "10 to 20 g"], ["Beef jerky", "1 oz", "about 9 g"],
    ["Pumpkin seeds", "1 oz", "about 8 g"], ["Peanut butter", "2 tbsp", "about 7 g"], ["Almonds", "1 oz", "about 6 g"]] },
  { title: "Make a small dinner", note: "A few bites still count", foods: [
    ["Chicken breast", "3 oz", "21 to 26 g"], ["Sardines", "3 oz", "about 21 g"], ["Pork tenderloin", "3 oz", "about 21 g"],
    ["Baked cod", "3 oz", "about 19 g"], ["Canned salmon", "3 oz", "16 to 19 g"], ["Shelled edamame", "½ cup", "9 to 12 g"]] },
];

export function ProteinList() {
  return (
    <section className="gift" id="list" aria-labelledby="gift-h">
      <h2 id="gift-h">30 easy protein foods</h2>
      <p className="giftlede">Your free list, for the days you can barely eat. Bookmark this page to keep it.</p>
      <div className="giftgrid">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h3>{g.title}</h3>
            <p className="src">{g.note}</p>
            <ul>
              {g.foods.map(([food, size, grams]) => (
                <li key={food}><span>{food} <small>{size}</small></span><b>{grams}</b></li>
              ))}
            </ul>
          </div>
        ))}
        <div className="gifttip">
          <h3>How to use it</h3>
          <p>Pick one food from the list each time you eat, and have it first. 3 oz is about the size of a deck of cards.</p>
          <p>Amounts are estimates and vary by brand, so check the label. Not medical advice. Can&apos;t keep fluids down? Call your doctor.</p>
        </div>
      </div>
    </section>
  );
}
