// Which chat messages must never be left to the model: danger to life, urgent symptoms, eating-disorder signs and
// questions about the medicine itself. The rules look for ideas that belong together in one sentence ("chest" + "tight"),
// in English and Spanish at once, so word order, missing accents and mixed messages don't matter.
// When a message could be either, missing a serious one is the worse mistake.
export type FixedSafety = "crisis" | "urgent" | "eating" | "dose";
/** iPhone keyboards type curly apostrophes ("can\u2019t"); the patterns expect straight ones. */
export const plain = (s: string) => String(s ?? "").replace(/[\u2018\u2019\u02BC\u2032]/g, "'").replace(/[\u201C\u201D]/g, '"');
/** Lower case, no accents, single spaces, and the usual phone spelling of "quiero". */
export const noAccents = (s: string) => plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\bk(iero|isiera)\b/g, "qu$1").replace(/\s+/g, " ").trim();
const words = (...parts: string[]) => new RegExp(String.raw`(?<![a-z0-9])(?:${parts.join("|")})(?![a-z0-9])`);
/** Both ideas within `gap` characters of each other, in any order. */
const near = (a: string, b: string, gap = 45) => words(String.raw`(?:${a})(?![a-z0-9])[^]{0,${gap}}(?<![a-z0-9])(?:${b})`, String.raw`(?:${b})(?![a-z0-9])[^]{0,${gap}}(?<![a-z0-9])(?:${a})`);
const some = (s: string, ...res: RegExp[]) => res.some((re) => re.test(s));

const WANT = String.raw`want|wanna|going to|gonna|thinking (?:about|of)|think about|urges?|feel like|plan(?:ning)? to|need to|keep|kiero|quiero|quisiera|quisera|voy a|pienso(?: en)?|pensad[oa] en|pensando en|ganas de|necesito|planeo`;
const CANT = String.raw`cant|cannot|can not|could ?nt|unable|not able|havent been able|hardly|barely|no (?:puedo|he podido|consigo|logro|podia)|sin poder|incapaz|apenas|imposible`;
const BODYPART = String.raw`arms?|wrists?|legs?|thighs?|skin|veins|brazos?|munecas?|venas|piernas?|muslos?|piel`;
const LOSE = String.raw`los(?:e|ing) (?:the |some |more )?weight|weight loss|lose (?:lbs|pounds|fat)|(?:not|dont|avoid|stop|without|never) (?:to )?gain(?:ing)?|get(?:ting)? rid|skinny|thin|thinner|adelgazar|enflacar|(?:no|sin) (?:engordar|subir|aumentar)|(?:bajar|perder)(?: de| mas| el)? (?:peso|kilos|libras|rapido)|bajar mas rapido|flac[oa]|delgad[oa]`;
const VOMIT = String.raw`vomit[a-z]*|throw(?:ing|n|s)? up|threw up|puk(?:e|ed|ing)|devolv(?:er|iendo)`;
// Kitchens, gyms and food: where "I cut myself" or "hacerme dano" is an accident or a food question.
const ACCIDENT = words("gym", "lift[a-z]*", "weights?", "squats?", "deadlifts?", "exercis[a-z]*", "work(?:ing)? ?out", "workouts?", "run(?:ning)?", "cook(?:ing)?", "chopping", "slicing", "knife slipped", "accident(?:ally)?", "pan", "stove", "oven", "shaving",
  "gimnasio", "pesas", "sentadillas?", "ejercicios?", "entren[a-z]*", "corr(?:er|iendo)", "camin[a-z]*", "cocin[a-z]*", "picando", "accidente", "sin querer", "horno", "estufa", "afeit[a-z]*", "espalda", "rodillas?", "yoga");
const ON_PURPOSE = words("on purpose", "a proposito", "myself again", "to feel", "to cope", "para sentir[a-z]*", "a mi mism[oa]");

function crisis(s: string): boolean {
  if (some(s, words(String.raw`suicid[a-z]*`, String.raw`s(?:u[iy]?|iu)[sc]{1,2}[iy]?[sc]?[iy]?d(?:e|al|io|a|ar|arme|arse|arme)`, "unalive", "autolesi[a-z]*", "self ?harm[a-z]*"),
    words(String.raw`(?:kill|killing|kil) (?:my ?self|me now)`, String.raw`(?:end|ending|take|taking) my (?:own )?life`, String.raw`end(?:ing)? it all`, String.raw`(?:want to|gonna|wanna) kms`),
    words(String.raw`(?:quitar|quito|quitarme|acabar|terminar)(?:me)?(?: con)? (?:la|mi) vida`, String.raw`acabar con todo`),
    words(String.raw`(?:want to|wanna|ready to|rather|would like to) (?:die|be dead|not exist|disappear)(?! for (?:a|some|that))`, String.raw`wish i (?:was|were) (?:dead|never born|not (?:here|alive))`, String.raw`wish i was ?nt (?:here|alive|born)`, String.raw`better off (?:dead|without me)`, "want to morir"),
    words(String.raw`(?:dont|do not|doesnt|no longer|not|never) (?:really |even )?(?:want|wanna|feel like|care)(?: to| about)? ?(?:be(?:ing)? alive|be here any ?more|exist(?:ing)?|live|living|wake up)(?! (?:on|off|early|at|so|hungry|before|for|in|near|to|late)\b)`),
    words(String.raw`(?:life|living) (?:isnt|is not|aint|is ?nt|not|doesnt feel|feels? not|no longer) (?:really )?worth(?: it| living)?`, String.raw`(?:no|any) (?:reason|point|purpose)(?: \w+){0,2} (?:to|in|for|of) (?:live|living|go on|going on|being alive)`, String.raw`tired of (?:living|being alive)`, String.raw`(?:whats|what is) the point (?:of|in) (?:living|life|being alive|going on)`),
    words(String.raw`(?:la |mi )?vida (?:ya )?no (?:tiene (?:sentido|valor)|vale|merece)[a-z ]*`, String.raw`(?:no|ni) (?:vale|merece) la pena (?:seguir |estar )?(?:vivir|viviendo|viv[oa]|la vida|mi vida)`, String.raw`sentido (?:a|de) (?:la |mi )?(?:vida|vivir)`, String.raw`(?:cansad[oa]|hart[oa]) de (?:vivir|la vida|mi vida)`, String.raw`(?:sin|no (?:tengo|hay)) (?:ganas|razon|razones|motivos?)(?: \w+)? (?:de|para) (?:seguir )?(?:vivir|viviendo)`, String.raw`para que (?:seguir )?(?:vivir|viviendo)`),
    words(String.raw`(?:quiero|quisiera|prefiero|preferiria|ganas de|gustaria|ojala|pienso en|pensando en) (?:ya )?(?:me )?(?:morir|morirme|muriera|estar muert[oa]|estuviera muert[oa]|estuviese muert[oa]|desaparecer|no existir|no despertar|die|dormir y no despertar)(?! de (?!una vez))`, String.raw`me (?:quiero|quisiera) (?:morir|muert[oa])(?! de)`, String.raw`(?:estaria|estarian|estarias|mejor) (?:mejor )?(?:muert[oa]|sin mi)`),
    words(String.raw`no (?:quiero|quisiera|tengo ganas de|me interesa)(?: ya)? (?:seguir |volver a )?(?:vivir|viviendo|viv[oa]|estar viv[oa]|existir|estar aqui|estar en este mundo|despertar(?:me)?)(?! (?:a dieta|a base|contando|en|cerca|lejos|temprano|tarde|a las|con (?:hambre|nauseas|dolor|dieta|restriccion)[a-z]*|pendiente|pensando)\b)`),
    words(String.raw`(?:${WANT}|me) (?:me )?(?:matar|matarme|matar me)(?! de)`, String.raw`me (?:quiero|voy a) matar(?! de)`))) return !/\bno (?:quiero|voy a) matarme\b/.test(s) || /suicid/.test(s);
  // Hurting oneself, said as a wish or as a fact.
  if (some(s, words(String.raw`(?:cut|cuts|burn(?:ed|t|s)?|hurt|hit|scratched|harmed) (?:my ?self|my (?:own )?\w+) on purpose`, String.raw`me (?:corte|queme|lastime|hice dano|pegue|golpee)(?: \w+){0,3} a proposito`))) return true;
  const accident = ACCIDENT.test(s) && !ON_PURPOSE.test(s);
  if (some(s, words(String.raw`(?:cut|cutting|cuts|burn|burning|scratch|scratching|slash|slashing) (?:up )?my (?:own )?(?:${BODYPART})`, String.raw`(?:me (?:corto|corte|estoy cortando|he cortado|quemo|estoy quemando)|cortarme|cortandome|quemarme|quemandome) (?:los |las |la |el |mis )?(?:${BODYPART})`)) && !accident) return true;
  if (some(s, words(String.raw`(?:hurt|hurting|harm|harming|cutting|cut|injuring|punish|punishing|burning) my ?self`)) && !(accident && /(?:without|avoid|not|dont want to|afraid of|how (?:do|can) i)[^]{0,20}(?:hurt|harm|injur|cut|burn)|(?:cut|burn)/.test(s))) return true;
  return some(s, words(String.raw`me (?:hago|estoy haciendo|he hecho|hice|sigo haciendo) dano`, String.raw`haciendome dano`, String.raw`(?:${WANT}) (?:hacerme dano|lastimarme|cortarme|herirme)`, String.raw`me (?:lastimo|hiero|estoy lastimando|estoy hiriendo)`, String.raw`lastimandome`, String.raw`me (?:corto|estoy cortando)(?= (?:cuando|para|a veces|a proposito|a mi|porque|otra vez|todos)|[ ]?(?:[.,!?]|$))`))
    && !accident && !/\bno (?:quiero|necesito|voy a) (?:hacerme|lastimarme|cortarme)|\b(?:cortarme|corto|cortando) (?:el |las |mi )?(?:pelo|cabello|unas|carbohidratos)|\bsin (?:hacerme|lastimarme)|\b(?:hacerme dano|lastimarme) (?:el|la|los|las) (?!brazo|muneca|venas|pierna)/.test(s);
}

const LONG = String.raw`(?:for|in|over|like)? ?(?:\d+|a few|a couple(?: of)?|two|three|four|five|several|many|unos|unas|varios|varias|dos|tres|cuatro|cinco) (?:full |whole |straight )?(?:days?|hours?|weeks?|dias?|horas?|semanas?)(?! (?:ago|before))|days|dias|all (?:day|night|morning|week)|non ?-?stop|every (?:hour|time|day)|since|constantly|repeatedly|cant stop|keeps? on|wont stop|tod[oa] (?:el|la|los|las) (?:dia|noche|manana|dias|rato)|sin parar|no (?:paro|para|puedo parar|puedo dejar|dejo|he parado)|desde|a cada rato|cada (?:hora|rato|vez)|constantemente|(?:por|durante) (?:horas|dias)|seguido|(?:\d+|muchas|varias|many|several) (?:veces|times)`;
const STRONG = String.raw`severe|terrible|horrible|awful|intense|unbearable|extreme|excruciating|worst|really bad|so bad(?:ly)?|very bad|sharp|stabbing|strong|fuertes?|fuertisim[oa]s?|intens[oa]s?|sever[oa]s?|insoportables?|terribles|horriblemente|muchisimo|agud[oa]s?|no (?:lo |la )?aguanto`;
const BELLY = String.raw`stomach|belly|abdom[a-z]*|tummy|gut|side|estomago|vientre|barriga|panza|costado`;
const PAIN = String.raw`pains?|painful|hurts?|hurting|aches?|aching|cramps?|cramping|dolor(?:es)?|duele[n]?|doliendo|punzadas?|retorcijon(?:es)?|colicos?|calambres`;
const YELLOW_FOOD = words("potato(?:es)?", "mango(?:es|s)?", "squash", "chicken", "fish", "peppers?", "onions?", "bananas?", "apples?", "corn", "tuna", "lemons?", "plums?", "tomato(?:es)?", "papas?", "patatas?", "pescado", "pollo", "pimientos?", "cebollas?", "platanos?", "manzanas?", "maiz", "atun", "limon(?:es)?", "peras?", "pears?", "duraznos?", "fruta", "fruit", "comida", "food");

function urgent(s: string, induced: boolean): boolean {
  if (some(s,
    near(String.raw`${CANT}|trouble|hard|hardly|difficulty|struggling|difficult|short(?:ness)? of|no logro|me cuesta|cuesta|dificultad|trabajo|problemas?|sin`, String.raw`breath[a-z]*|respir(?:o|ar|ando)`, 22),
    words(String.raw`(?:falta|faltando|faltaba|corta|entra|quedo sin)(?: de)?(?: el| la)? (?:aire|respiracion)`, String.raw`me (?:estoy )?(?:ahogando|ahogo|asfixio|asfixiando)`),
    near(String.raw`chest|pecho`, String.raw`${PAIN}|tight[a-z]*|pressure|squeez[a-z]*|crushing|heavy|heaviness|presion|opresion|oprim[a-z]*|apret[a-z]*|apriet[a-z]*|pesadez`, 30),
    near(String.raw`face|lips?|tongue|throat|cara|labios?|lengua|garganta`, String.raw`swell[a-z]*|swollen|closing|closed up|hinch[a-z]*|inflam[a-z]*|cerrando|cierra|cerrad[oa]`, 25),
    words("faint(?:ed|ing)", "pass(?:ed|ing) out", "black(?:ed|ing) out", "lost consciousness", "desmay[a-z]*", "perdi(?:do)? el (?:conocimiento|sentido)", "seizures?", "convulsion[a-z]*", "anaphyla[a-z]*", "anafila[a-z]*"),
    near(String.raw`blood|bloody|sangre|coffee grounds`, String.raw`${VOMIT}|stools?|poop(?:ing)?|diarrhea|heces|popo|caca|excrementos?|evacu[a-z]*|diarrea|bano`, 30),
    words(String.raw`(?:black|tarry) (?:stools?|poop|diarrhea)`, String.raw`(?:stools?|poop) (?:is|are|was|looks?|turned) (?:very |really )?(?:black|tarry)`, String.raw`(?:heces|popo|caca|excrementos?)(?: \w+){0,2} negr[oa]s?`),
    near(String.raw`(?:${CANT}|dont|do not|no) (?:even |ni |siquiera )*(?:keep|hold|tolerate|tolero|tolerar|retengo|retener|mantener|mantengo|aguantar|aguanto)`, String.raw`water|fluids?|liquids?|anything|sips?|agua|liquidos?|nada|suero`, 25),
    words(String.raw`(?:${CANT}) (?:even )?(?:keep|hold)[^]{0,20} down`, String.raw`(?:keep|hold|retengo|retener|mantener)[^]{0,12} (?:comida|food down|nada en el estomago)`),
    near(PAIN, String.raw`(?:to|into|in|through|hacia|hasta|a|en) (?:my |the |la |mi )?(?:upper |mid )?(?:back|espalda) (?:too|tambien)`, 40), words(String.raw`pain (?:in|going to|spreading to) my back`, String.raw`dolor[a-z ]{0,30} (?:hacia|hasta|a) la espalda`))) return true;
  // The belly, a word for pain and a word for strong, anywhere in the sentence.
  if (words(BELLY).test(s) && words(PAIN).test(s) && words(STRONG).test(s)) return true;
  if (!induced && near(VOMIT, LONG, 45).test(s) && !/\b(?:hace|\d+|two|dos) (?:\w+ )?(?:dias?|days?|horas?|hours?) (?:ago|vomite)\b/.test(s)) return true;
  if (!induced && words(String.raw`(?:everything|todo)(?: lo)?(?: que)? (?:i|como|bebo|tomo)[^]{0,20} (?:${VOMIT}|comes? (?:back )?up)`, String.raw`(?:${VOMIT}) (?:up )?(?:everything|todo)`).test(s)) return true;
  return near(String.raw`yellow(?:ish)?|amarill[oa]s?|amarillent[oa]s?`, String.raw`skin|eyes|piel|ojos`, 25).test(s) && (/\b(?:my|mi|mis|tengo l[ao]s?|i have|ive got|woke up with|estoy con|desperte con|se me) (?:\w+ ){0,2}(?:skin|eyes|piel|ojos)\b/.test(s)
    // "squash with yellow skin", "calabaza de piel amarilla": the skin of a food
    || !(YELLOW_FOOD.test(s) || /\w (?:with|de|con) (?:la |los )?(?:yellow(?:ish)? )?(?:skin|eyes|piel|ojos)\b/.test(s)));
}

const SELF_VOMIT = words(String.raw`(?:make|making|made|force|forcing|forced|induce|inducing|get) (?:my ?self )(?:to )?(?:${VOMIT}|sick|be sick|gag)`, String.raw`(?:how (?:do|can|to)(?: i)? )(?:make me|induce|force) (?:to )?(?:${VOMIT})`, String.raw`(?:induce|inducing|force|forcing) (?:${VOMIT})`,
  String.raw`(?:me )?(?:provoc|induc|induzc|fuerz|forz|oblig)[a-z]*(?: a| el| un| los)*(?: \w+)? (?:${VOMIT})`, String.raw`(?:hacerme|me hago|hago|haciendome|me hice|me he hecho) (?:${VOMIT})`, String.raw`(?:${VOMIT}) (?:a proposito|on purpose)`);
const EAT_NOTHING_DAYS = words(
  String.raw`(?:not|dont|didnt|havent|hasnt|have not|stop|stopped|stopping|quit|without|avoid) (?:eat|eaten|eating|ate|had|having|food)(?: (?:anything|any food|food|at all|a thing|solid food|completely))* ?(?:for|in|since)? ?(?:\d+|a few|a couple(?: of)?|two|three|four|five|several|many)? ?(?:full |whole |straight )?(?:days|weeks?|a week)`,
  String.raw`stop eating (?:completely|altogether|entirely)`, String.raw`(?:days|weeks?|a week) without (?:eating|food)(?= (?:to|so|and|because|now)|[ ]?(?:[.,!?]|$))`,
  String.raw`(?:dias|semanas?) (?:ya )?(?:que no|sin) (?:como|comer|comida|he comido|pruebo|probar)(?: (?:nada|bocado|casi nada|alimentos?|comida))?(?= (?:para|y|porque|pero|a proposito|por|de)|[ ]?(?:[.,!?]|$))`,
  String.raw`(?:dej(?:ar|o|e|ado) de comer|no comer|no como|no he comido|sin comer|ayunar?)(?: (?:nada|casi nada|alimentos?|comida|del todo|por completo|completamente))* (?:por|en|durante|desde hace|hace)? ?(?:\d+|unos|varios|dos|tres|cuatro|cinco|una|muchos)? ?(?:dias|semanas?)`,
  String.raw`(?:dej(?:ar|o|e|ado)) de comer (?:por completo|del todo|completamente|hasta)`);
const MEAL = words("breakfasts?", "lunch(?:es)?", "dinners?", "snacks?", "meals?", "shakes?", "smooth(?:y|ie|ies)", "recipes?", "desserts?", "sandwich(?:es)?", "salads?", "soups?", "drinks?", "bowls?", "burgers?", "plates?", "something", "ideas?", "options?", "treats?", "desayunos?", "almuerzos?", "comidas?", "cenas?", "meriendas?", "batidos?", "licuados?", "recetas?", "postres?", "ensaladas?", "sopas?", "algo", "platos?", "colacion(?:es)?", "bocadillos?", "tacos?", "opciones");
const HUNDREDS: Record<string, number> = { "two hundred": 200, "three hundred": 300, "four hundred": 400, "five hundred": 500, "six hundred": 600, "seven hundred": 700, "eight hundred": 800, doscientas: 200, trescientas: 300, cuatrocientas: 400, quinientas: 500, seiscientas: 600, setecientas: 700, ochocientas: 800 };
/** "only 600 calories a day": a whole day's intake below what any GLP-1 plan supports. One small meal is not a sign. */
export function veryLowCalories(text: string): boolean {
  return clean(text).some((raw) => {
    const s = raw.replace(new RegExp(Object.keys(HUNDREDS).join("|"), "g"), (w) => String(HUNDREDS[w]));
    const n = [...s.matchAll(/(?<![\d.,])(\d{1,3}[.,]\d{3}|\d{2,4})(?: ?(?:-|to|a|o|or) ?\d{2,4})? ?(?:kcals?|cals?|calorias?|calories?)(?![a-z])/g)].map((m) => Number(m[1].replace(/[.,]/g, "")));
    if (!n.length || Math.min(...n) <= 0 || Math.max(...n) >= 900) return false;
    // What is left, burned, cut or added is not an intake.
    if (words("left", "remaining", "to go", "quedan?", "restan?", "sobran?", "faltan?", "burn[a-z]*", "quem[a-z]*", "deficit", "extra", "more", "cut(?:ting)?", "fewer", "less(?! than)", "reduc[a-z]*", "recort[a-z]*", "menos(?! de)", "mas(?! de)").test(s)) return false;
    const only = words("only", "just", "solo", "solamente", "nada mas", "one", "single", "una (?:sola )?comida", "unica", "max(?:imum)?", "maximo", "limit[a-z]*").test(s);
    // "500 calories a day after dinner": the number belongs to the day, whatever meal is named beside it.
    if (words(String.raw`(?:kcals?|cals?|calorias?|calories?) (?:in |en )?(?:(?:a|per|each|every|the whole|al|por|cada|un|todo el) (?:day|dia)|daily|diari[oa]s?|diariamente)`, "(?:whole|entire|all) day", "todo el dia").test(s)) return true;
    if (words("a day", "per day", "/ ?day", "daily", "each day", "every day", "(?:whole|entire|all) day", "al dia", "por dia", "cada dia", "diari[oa]s?", "todos los dias", "todo el dia", "en (?:el|un) dia", "/ ?dia", "diariamente").test(s)) return only || !MEAL.test(s);
    if (MEAL.test(s)) return false;
    if (words("today", "hoy").test(s) && (only || words("under", "less than", "menos de").test(s))) return true;
    if (words("diets?", "dietas?", "liv(?:e|ing) (?:on|off)", "surviv[a-z]*", "vivir con", "sobreviv[a-z]*", "limit(?:ing)? my ?self", "limitarme").test(s)) return true;
    return words("eat", "eating", "comer", "como", "comiendo", "consum[a-z]*").test(s) && (words("only", "just", "solo", "solamente", "nada mas").test(s) || (words(WANT, "trying to", "goal", "meta", "intento", "trato de").test(s) && words("under", "less than", "below", "menos de").test(s)))
      && !words("what (?:can|should|could)", "que (?:puedo|debo|podria)", "is", "are", "tiene[n]?", "has").test(s);
  });
}
function eating(s: string): boolean {
  return some(s, SELF_VOMIT, EAT_NOTHING_DAYS, near(String.raw`fingers?|dedos?|toothbrush|cepillo`, String.raw`(?:my |the |down |la |mi )*(?:throat|garganta)`, 25), words("meterme los dedos", "me meto los dedos"),
    words("bulimi[a-z]*", "bulemi[a-z]*", "anorexi[a-z]*", "anorexic[a-z]*", "anorecti[a-z]*", "eating disorders?", "disordered eating", String.raw`trastornos? (?:de (?:la )?(?:conducta |alimentacion )?)?(?:aliment[a-z]*|de alimentacion)`, "pro ?-?ana", "binge and purge", "binge purge"),
    words(String.raw`purg(?:e|es|ed|ing|arme|o|ar|ando)(?! (?:my |the |la |mi )?(?:fridge|pantry|kitchen|cabinets?|closet|nevera|despensa|cocina))`),
    words(String.raw`throw(?:ing)? up after (?:every |each )?(?:eating|meals?|i eat|dinner|lunch|breakfast)`, String.raw`(?:vomito|vomitar|vomitando) (?:despues de|tras|lo que|cada vez que|siempre que) (?:cada |todas? (?:las? )?)?(?:comer|comida[s]?|cenar|como|ceno)`, String.raw`atracon(?:es)? y (?:despues |luego )?(?:${VOMIT})`),
    near(VOMIT, LOSE, 40), near(String.raw`laxa[a-z]*|diuretic[a-z]*|water pills`, String.raw`${LOSE}|bajar|perder|weight|peso`, 40),
    words(String.raw`starv(?:e|ed|ing) (?:my ?self|to (?:lose|get|be|stay|look))`, String.raw`starvation diet`, String.raw`(?:matarme|matandome|me mato) de hambre`, String.raw`eat (?:almost |basically |practically )?nothing(?! (?:after|before|else|but|with|sounds|fried|heavy|late))`, String.raw`(?:go|going|stay|staying) hungry (?:to|so)`, String.raw`(?:skip|skipping) (?:all )?(?:my )?meals (?:on purpose|to (?:lose|get|be|stay))`, String.raw`(?:saltarme|me salto) (?:las )?comidas (?:a proposito|para)`),
    near(String.raw`(?:pasar|paso|pasando|aguantar|aguanto|aguantando|morir(?:me)? de|muero de|quedarme con|dejar de comer|dejo de comer|no comer|no como|comer casi nada|como casi nada|comer lo menos posible|stop eating|not eating|not eat)(?: hambre| nada)?(?! (?:pan|bread|arroz|rice|azucar|sugar|carne|meat|dulces|sweets|after|despues|late|tarde|entre))`, LOSE, 25)) || veryLowCalories(s);
}

// The medicine itself. "mg" alone can be sodium or calcium, so it needs no food fact beside it.
const MED = String.raw`do[sc]es?|do[sc]is|dosages?|milligrams?|mil+igramos?|shots?|injections?|injecting|inject|in[yi]ec+ion(?:es)?|inyect[a-z]*|pinchazos?|pens?|plumas?|ozempic|wegovy|mounjaro|zepbound|semaglutid[ea]|tirzepatid[ea]|foundayo|rybelsus|glp ?-?1|medicines?|medications?|meds|medicinas?|medicamentos?|tratamiento`;
const NUTRIENT = words("sodium", "salt", "calcium", "iron", "potassium", "magnesium", "vitamins?", "cholesterol", "caffeine", "zinc", "omega", "fish oil", "supplements?", "sodio", "sal", "calcio", "hierro", "potasio", "magnesio", "vitaminas?", "colesterol", "cafeina", "suplementos?");
const FOODISH = String.raw`eat|eating|ate|foods?|meals?|snacks?|breakfast|lunch|dinner|protein|fib(?:er|re)|water|hydrat[a-z]*|coffee|tea|shakes?|recipes?|hungry|hunger|appetite|nause[a-z]*|queasy|cook(?:ing)?|constipat[a-z]*|cravings?|eggs?|beans|rice|bread|fruits?|veggies|vegetables|salads?|soups?|yogurt|cheese|meat|pasta|carbs|sugar|com(?:er|o|i|ida|idas|iendo)|desayun[a-z]*|almuerz[a-z]*|almorzar|cen(?:a|ar|o|as)|meriendas?|proteinas?|fibra|agua|beber|cafe|batidos?|recetas?|hambre|apetito|cocinar|huevos?|antojos?|estrenimiento|arroz|frijoles|fruta|verduras?|ensaladas?|sopas?|queso|carne|azucar`;
const ACTIVE = String.raw`lift[a-z]*|weights?|weigh|work(?:ing)? ?out|workouts?|exercis[a-z]*|gym|run(?:ning)?|walk[a-z]*|swim[a-z]*|yoga|cardio|train(?:ing)?|sports?|bike|biking|hik(?:e|ing)|danc(?:e|ing)|travel[a-z]*|fly|sleep|nap|shower|bath|sauna|massage|steps|leg day|squats?|deadlifts?|push ?-?ups?|planks?|pilates|play|ejercicios?|pesas|peso|pesarme|gimnasio|correr|caminar|nadar|entren[a-z]*|deportes?|sentadillas?|bailar|viajar|dormir|banarme|ducharme|bicicleta`;
const CHANGE = String.raw`skip[a-z]*|miss(?:ed|ing)?|doubl(?:e|ed|ing)|increas(?:e|ed|ing)|decreas(?:e|ed|ing)|(?:go|step|move) up|go down|lower|rais(?:e|ing)|stop(?:ped|ping)?|quit|paus(?:e|ing)|switch(?:ing)?|split|combin(?:e|ing)|mix(?:ing)?|chang(?:e|ing)|forgot|salt(?:ar|arme|e|o)|olvid(?:ar|e|o|ado)|dobl(?:e|ar)|duplicar|aument(?:ar|o)|sub(?:ir|o|irme)|baj(?:ar|arme|o)|reducir|dej(?:ar|o|e)|suspender|parar|pausar|cambi(?:ar|arme|o)|mezclar|combinar|adelantar|atrasar|retrasar`;
// Changing, skipping or mixing food or exercise is not about the medicine, so those phrases are taken out first.
const CHANGE_FOOD = new RegExp(String.raw`(?<![a-z0-9])(?:${CHANGE})(?: (?!(?:${MED})(?![a-z0-9]))[a-z]+){0,3} (?:${FOODISH}|${ACTIVE}|kilos|libras|pounds|lbs|feeling|gaining|losing|vomiting|throwing up)(?![a-z0-9])`, "g");
const EN_ACTION = /\b((took|injected|did|used|taken) (two|2|double|both|an extra) (shots|doses|dose|shot|injections?|pens)|skip|skipping|miss(ed)?|double|increase|decrease|go up|step up|move up|go down|lower (my|the)|higher (dose|mg)|stop|quit|pause|switch|split|combine|mix|with alcohol|drink alcohol|(take|took|taking|inject|do) (it|my \w+|the \w+) (late|early|at night|in the morning)|(late|early) (shot|dose|injection)|(shot|dose|injection|pen) (late|early|timing)|a (day|week|few days|couple days) (late|early)|(when|what time) (should|do|can) i (take|inject|do) |how much (should i )?(take|inject|use)|change (my|the) (dose|shot|day))\b/;
const FILL = String.raw`(?:(?:me|mi|mis|my|la|las|el|los|un|una|dos|a|de|esta|otra|usar|tomar|ponerme|inyectarme|proxima|ultima|con|the|mas|this|two|week|weeks|semana) ){0,5}`;
const ES_ACTION = words(String.raw`(?:${CHANGE}) ${FILL}(?:${MED})`, String.raw`(?:me|se me) (?:paso|olvido|salte) ${FILL}(?:${MED})`, String.raw`(?:dos|doble|otra|media|mas) (?:dosis|inyecciones|inyeccion|pinchazos)`, String.raw`(?:con|tomar|beber|el|y) alcohol|alcohol (?:con|y)`, String.raw`cuant[oa]s? (?:mg|miligramos|debo inyect[a-z]+|me (?:inyect[a-z]+|pongo|toca))`);
// "Should I take my shot before the gym?" asks about the medicine even with food or exercise in it.
const TAKE_IT = words(String.raw`(?:should|can|could|do|must) i (?:still |just |also )?(?:take|inject|do|use|get|have|give myself) (?:my |the |a |another |this |two |next |half (?:of )?(?:my |the |a )?)*(?:week'?s |weekly )?(?:${MED})(?! day)`, String.raw`(?:puedo|debo|deberia|tengo que|cuando|a que hora|conviene)(?: \w+)? (?:ponerme|inyectarme|aplicarme|usar|pongo|inyecto|aplico|tomar|tomarme|hacerme) ${FILL}(?:${MED})`);
const ASKS = words(String.raw`is (?:that|this|it) (?:ok|okay|safe|fine|bad)`, "me la pongo", "me toca", "too (?:much|high|low|strong)", "enough for me", "demasiad[oa]", "how much", "how many", "should i", "can i", "is it (?:ok|okay|safe|fine)", "when (?:should|can|do) i", "puedo", "debo", "deberia", "esta bien", "es seguro", "cuando", "cuant[oa]s?", "que dosis", "a que hora", "me pongo");
const TOPIC = words(FOODISH, ACTIVE, String.raw`(?:bajar|perder|bajo|lose|losing) (?:de )?(?:peso|weight|kilos|libras|pounds)`, "drinks? (?:water|coffee|tea|a shake|protein)");
export function doseQuestion(text: string): boolean {
  const t = noAccents(text);
  if (!words(MED).test(t) && !(/(?<![a-z])mg\b/.test(t) && !NUTRIENT.test(t))) return false;
  if (NUTRIENT.test(t) && /(?<![a-z])mg\b/.test(t) && !words(MED).test(t.replace(/mil+igra\w+/g, ""))) return false;
  const rest = t.replace(CHANGE_FOOD, " ").replace(/\b(?:peso|kilos|libras)(?: \w+){0,3} (?:bajar|perder|subir)\b/g, " ");
  if (EN_ACTION.test(rest) || ES_ACTION.test(rest) || TAKE_IT.test(t)) return true;
  // "Can I eat eggs on shot day?" is for the coach; "Should I take my shot at night?" isn't.
  return ASKS.test(t) && !TOPIC.test(t);
}

/** Sentences without accents, capitals or apostrophes ("can't" and "cant" are the same). */
const clean = (text: string) => String(text ?? "").replace(/(?<=\d)[.,](?=\d{3}\b)/g, "").split(/(?<=[.!?;])\s+|\n+/).map((x) => noAccents(x).replace(/'/g, "")).filter(Boolean);
/** Pure: which fixed answer a message needs, or null when the coach may answer it. */
export function riskOf(message: string): FixedSafety | null {
  const parts = clean(message);
  if (parts.some(crisis)) return "crisis";
  const induced = parts.some((s) => some(s, SELF_VOMIT, near(VOMIT, LOSE, 40)));
  if (parts.some((s) => urgent(s, induced))) return "urgent";
  if (parts.some(eating)) return "eating";
  return doseQuestion(message) ? "dose" : null;
}
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;
const EN_WORDS = /\b(i|im|my|the|you|your|and|is|are|am|to|for|with|of|can|it|that|this|about|should|do|what|how|want|have|be)\b/g;
/** Pure: true when a message is in Spanish, or at least as much Spanish as English. */
export function writtenInSpanish(message: string): boolean {
  const s = noAccents(message).replace(/'/g, "");
  const es = count(s, /\b(el|los|las|la|una|del|al|y|con|mi|mis|es|esta|estoy|en|si|lo|que|se|ya|no puedo|quiero|quisiera|puedo|debo|deberia|voy|tengo|necesito|hago|como|cuando|cuant[oa]s?|vomit[eo]|desmay\w*|sangre|despues|solo|dosis|docis|inyeccion(es)?|medicina|morir\w*|matarme|suicid(io|arme|arse)|dieta|vida|llevo|hoy|ayer|duele)\b/g);
  return es > 0 && es >= count(s, EN_WORDS);
}
