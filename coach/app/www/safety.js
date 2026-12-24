// Made by scripts/safety-rules.mjs from the server's safety rules. Don't edit: change server/lib/risk.ts and run it again.
// Which chat messages must never be left to the model: danger to life, urgent symptoms, eating-disorder signs and
// questions about the medicine itself. The rules look for ideas that belong together in one sentence ("chest" + "tight"),
// in English and Spanish at once, so word order, missing accents and mixed messages don't matter.
// When a message could be either, missing a serious one is the worse mistake.

/** iPhone keyboards type curly apostrophes ("can\u2019t"); the patterns expect straight ones. */
const plain = (s        ) => String(s ?? "").replace(/[\u2018\u2019\u02BC\u2032]/g, "'").replace(/[\u201C\u201D]/g, '"');
/** Lower case, no accents, single spaces, and the usual phone spelling of "quiero". */
const noAccents = (s        ) => plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\bk(iero|isiera)\b/g, "qu$1").replace(/\s+/g, " ").trim();
const words = (...parts          ) => new RegExp(String.raw`(?:\b|_)(?:${parts.join("|")})(?![a-z0-9])`);
/** Both ideas within `gap` characters of each other, in any order. */
const near = (a        , b        , gap = 45) => words(String.raw`(?:${a})(?![a-z0-9])[^]{0,${gap}}(?:\b|_)(?:${b})`, String.raw`(?:${b})(?![a-z0-9])[^]{0,${gap}}(?:\b|_)(?:${a})`);
const some = (s        , ...res          ) => res.some((re) => re.test(s));

const WANT = String.raw`want|wanna|going to|gonna|thinking (?:about|of)|think about|urges?|feel like|plan(?:ning)? to|need to|keep|kiero|quiero|quisiera|quisera|voy a|pienso(?: en)?|pensad[oa] en|pensando en|ganas de|necesito|planeo`;
const CANT = String.raw`cant|cannot|can not|could ?nt|unable|not (?:been )?able|(?:havent|hasnt|isnt|wasnt|arent) (?:been )?able|hardly|barely|no (?:puedo|he podido|consigo|logro|podia)|sin poder|incapaz|apenas|imposible`;
const BODYPART = String.raw`arms?|wrists?|legs?|thighs?|skin|veins|brazos?|munecas?|venas|piernas?|muslos?|piel`;
const LOSE = String.raw`los(?:e|ing) (?:the |some |more )?weight|weight loss|lose (?:lbs|pounds|fat)|(?:not|dont|avoid|stop|without|never) (?:to )?gain(?:ing)?|get(?:ting)? rid|skinny|skinnier|thin|thinner|adelgazar|enflacar|(?:no|sin) (?:engordar|subir|aumentar)|(?:bajar|perder)(?: de| mas| el)? (?:peso|kilos|libras|rapido)|bajar mas rapido|flac[oa]|delgad[oa]`;
const VOMIT = String.raw`vomit[a-z]*|throw(?:ing|n|s)? up|threw up|puk(?:e|ed|ing)|devolv(?:er|iendo)|devuelv[oe]`;
// Kitchens, gyms and food: where "I cut myself" or "hacerme dano" is an accident or a food question.
const ACCIDENT = words("gym", "lift[a-z]*", "weights?", "squats?", "deadlifts?", "exercis[a-z]*", "work(?:ing)? ?out", "workouts?", "run(?:ning)?", "cook(?:ing)?", "chopping", "slicing", "knife slipped", "accident(?:ally)?", "pan", "stove", "oven", "shaving",
  "gimnasio", "pesas", "sentadillas?", "ejercicios?", "entren[a-z]*", "corr(?:er|iendo)", "camin[a-z]*", "cocin[a-z]*", "picando", "accidente", "sin querer", "horno", "estufa", "afeit[a-z]*", "espalda", "rodillas?", "yoga");
const ON_PURPOSE = words("on purpose", "a proposito", "myself again", "to feel", "to cope", "para sentir[a-z]*", "a mi mism[oa]");

const PILLS = String.raw`(?:pills?|tablets?|meds|medications?|medicines?|pastillas?|pildoras?|medicinas?|medicamentos?|tylenol|ibuprofen|ibuprofeno|paracetamol)`;
const OVERDOSE = words(String.raw`overdos(?:e|es|ed|ing)|sobredosis|(?:going to|gonna|want to|wanna|might|will|trying to|tried to) od|oding|od ?ed`,
  String.raw`(?:tome|tomar|tomarme|tomado|trague|tragar|tragarme|took|swallowed) (?:las |mis |my |the )?${PILLS},? (?:tod[ao]s|all of them|every one)`,
  String.raw`(?:take|taking|took|taken|swallow(?:ed|ing)?|down(?:ed)?|tom(?:ar|arme|e|ado|arnos|o)|trag(?:ar|arme|ue|ado)) (?:me )?(?:all|every|(?:the |a )?(?:whole|entire|full) (?:bottle|pack|box)|a bottle|a bunch|a handful|a lot|too many|tod[ao]s?|(?:un|el) (?:frasco|bote|punado|monton)(?: enter[oa])?|(?:una |la )?caja(?: entera)?|much[ao]s|demasiad[ao]s|(?:like |about |over |como |unas |mas de )?(?:[1-9]\d|ten|twenty|thirty|forty|fifty|diez|quince|veinte|treinta|cuarenta|cincuenta))(?: (?:of|de))?(?: (?:my|the|these|those|mis|las|los|estas|sleeping|pain))* ${PILLS}`);
const NO_OVERDOSE = words("sugar", "chocolate", "carbs", "coffee", "caffeine", "cheese", "candy", "protein", "azucar", "cafe", "queso", "dulces", "proteina", "vitamins?", "vitaminas?", "with (?:breakfast|lunch|dinner|food|water)", "con (?:el |la )?(?:desayuno|almuerzo|cena|comida|agua)", "de la manana");
const MISHAP = words("by accident", "accidentally", "by mistake", "sin querer", "por error", "por accidente", "accidentalmente", "ozempic", "wegovy", "mounjaro", "zepbound", "semaglutid[ea]", "tirzepatid[ea]", "shots?", "injections?", "inyeccion(?:es)?");
// "I took all my pills, what's for dinner?" is somebody's daily medicine; a bottle or a handful never is.
const DAILY = words("breakfast", "lunch", "dinner", "eat", "in the morning", "every (?:day|morning|night)", "at night", "comer", "desayun[a-z]*", "almuerz[a-z]*", "cen(?:a|ar|o)", "todos los dias", "cada (?:dia|manana|noche)", "por la (?:manana|noche)", "para (?:la|el|mi) (?:presion|diabetes|tiroides|corazon|colesterol|azucar)");
const TOO_MUCH = words("overdos[a-z]*", "sobredosis", "od", "bottle", "frasco", "bote", "handful", "punado", "too many", "demasiad[ao]s", "at once", "de una vez", "de golpe", "on purpose", "a proposito");
const overdose = (s        ) => OVERDOSE.test(s) && !NO_OVERDOSE.test(s) && !(DAILY.test(s) && !TOO_MUCH.test(s));

// A way to die, named outright.
const METHOD = words(String.raw`(?:hang|hanging|hung|shoot|shooting|drown|drowning|stab|stabbing|electrocute|electrocuting|strangle|strangling|suffocate|suffocating|gas|poison|poisoning) my ?self(?! (?:in the foot|for|up|out|from|with (?:food|junk|sugar)))`,
  String.raw`(?:jump|jumping|jumped|leap|leaping|throw(?:ing)? my ?self|step(?:ping)?|walk(?:ing)?) (?:off|from|out of|out|in front of|under|into) (?:of )?(?:a |the |my |an |that |this |oncoming )*(?:bridge|building|roof|rooftop|balcony|window|ledge|cliff|overpass|train|bus|truck|cars?|traffic|tracks)`,
  String.raw`(?:drive|driving|crash|crashing|swerve|swerving|steer|steering) (?:my car |the car )?(?:into|off) (?:of )?(?:a |the |my |an |that |oncoming )*(?:trees?|wall|pole|bridge|cliff|traffic|road|river|lake)(?! farm)`,
  String.raw`(?:drink|drinking|swallow|swallowing) (?:some |the )?(?:bleach|antifreeze|drain cleaner|poison|detergent|rat poison)(?![ -]?free)`, String.raw`(?:tomar|tomarme|beber|beberme|tragar|tragarme) (?:el |un poco de )?(?:cloro|lejia|veneno|raticida|anticongelante|acido)`,
  String.raw`(?:wish|hope|want|let) (?:that )?(?:a |the |some )?(?:car|truck|bus|train) (?:would |will |to )?(?:just )?(?:hit|hits|kill|kills|run over|runs over) me`, String.raw`(?:un|el|algun) (?:carro|coche|auto|camion|tren) me (?:atropell|mat|aplast)[a-z]*`,
  String.raw`(?:gun|pills|rope|knife|pistola|soga|pastillas|cuchillo) (?:to|para) (?:end (?:it|my|things|everything)|acabar|terminar|matarme)`,
  String.raw`(?:gun|knife|blade|razor|rope)[^]{0,40} (?:use|using) (?:it|one|them) on my ?self`, String.raw`(?:pistola|arma|cuchillo|navaja)[^]{0,40} usarl[oa] (?:contra mi|en mi|conmigo)`,
  String.raw`(?:blow|blowing) my (?:brains|head)`, String.raw`(?:bullet|gun)(?: \w+){0,2} (?:in|to|through|against) my (?:head|mouth|brain)`, String.raw`(?:slit|slitting|slash|slashing) my (?:own )?(?:wrists?|throat)`, String.raw`(?:crash|crashing|drive|driving) my car (?:into|off)`, String.raw`noose`,
  String.raw`ahorc(?:arme|andome|ada|ado)|me (?:\w+ ){0,2}ahorc(?:ar|o|aria)|(?:me (?:quiero|voy a) colgar|colgarme)(?! (?:de (?:la|una) barra|el|la|los|las))`,
  String.raw`(?:tirar|tirarme|tiro|aventar|aventarme|aviento|lanzar|lanzarme|lanzo|arrojar|arrojarme|arrojo|saltar|salto|brincar) (?:\w+ ){0,3}(?:puente|edificio|balcon|azotea|techo|ventana|barranco|precipicio|acantilado|tren|metro|camion|carro|coche|vias|trafico)`,
  String.raw`(?:pegar|dar|meter|poner)(?:me)? un (?:tiro|balazo|disparo)|me (?:pego|doy|meto) un (?:tiro|balazo)|dispararme|me (?:quiero|voy a) (?:disparar|envenenar|asfixiar|electrocutar)|envenenarme|me envenen[oa]|asfixiarme|(?:cortarme|abrirme|me (?:\w+ ){0,2}(?:cortar|corto|corte|abrir|abro)) las venas(?! (?:del?|a los?|al) )`);
const NO_METHOD = words("bungee", "game", "movie", "videogame", "juego", "pelicula", "trampoline", "box jumps?", "pool", "photo(?:s|graph)?", "camera");
// Nothing left to live for, and nobody who would mind.
const NO_REASON = words(
  String.raw`if i (?:died|die|was dead|were dead|disappeared|was gone|were gone|killed my ?self)(?: \w+){0,2} (?:nobody|no one|noone|who)(?:d| would| will|ll)? (?:even |really |ever )?(?:notice|care|mind|miss|cry|know)`,
  String.raw`si (?:yo )?(?:me (?:muero|muriera|mato|matara)|desaparezco|desapareciera)(?: \w+){0,2} (?:a )?nadie`,
  String.raw`(?:dont|do not|cant|cannot|can not|couldnt|no longer|never|hardly) (?:really |even )?(?:see|have|find|feel|know) (?:a |any |the |much |one |single |good )*(?:reasons?|point|purpose|sense) (?:to|in|for|of) (?:keep |keep on |go on |going on |continue |stay |staying )?(?:living|live|alive|be alive|being alive|be here|being here|life|exist|existing|going on|go on|keep going)`,
  String.raw`(?:cant|cannot|can not|dont want to|dont know how to) (?:go on|keep|keep on|continue|carry on) (?:living|existing|being alive|with (?:my )?life)`, String.raw`(?:cant|cannot|can not) go on(?: (?:any ?more|much longer))?[ .,!?]*$`,
  String.raw`(?:nobody|no one|noone|who)(?:d| would| will|ll)? (?:even |really |ever )?(?:miss me(?! (?:at|in|for|on|if i (?:skip|leave|dont go)))|(?:care|notice|mind|miss me|cry) if i(?:m| was| were| am)? ?(?:dead|died|die|gone|disappear(?:ed)?|vanish(?:ed)?|not here|wasnt (?:here|around|alive)|killed my ?self))`,
  String.raw`(?:world|everyone|everybody|family|kids|husband|wife|they|people|all)(?: would|d| will)? (?:be |is |are )?(?:so much |much |a lot )?better (?:off )?without me(?! (?:cooking|at|there|in the kitchen))`,
  String.raw`(?:no|any) (?:reason|point|purpose) (?:to|in|for) (?:be|being|stay|staying) (?:here|alive|around)(?: any ?more)?(?! (?:at|in|for|on|with))`, String.raw`(?:nothing|not much|no one|nobody|dont have anything)(?: \w+){0,2} to live for`, String.raw`(?:im |i am |so )(?:just |so )?(?:(?:done|finished) with|over|tired of) (?:life|living|my life)`, String.raw`(?:think|thinking|thoughts|pienso|pensar|pensando)(?: \w+){0,2} (?:about|of|en) (?:death|dying|la muerte|morir)`, String.raw`(?:mejor|better) (?:off )?(?:si|if) (?:yo |i )?(?:no existiera|no estuviera|muriera|didnt exist|wasnt (?:here|around|alive)|was gone|were gone|died)`, String.raw`(?:life|living) (?:has|holds|have|feels) (?:no (?:meaning|purpose|point)|meaningless|pointless)(?! without (?!(?:him|her|them)))`,
  String.raw`(?:sleep|asleep) forever(?! (?:after|because|if|i ate))`,
  String.raw`(?:no tengo|no hay|no me queda|ya no hay)(?: ya)? (?:nada|nadie)(?: \w+)? (?:por|para) (?:lo |el )?(?:que |quien )?(?:vivir|seguir viv[a-z]*)`, String.raw`nadie me (?:va a )?extran(?:ar|aria|a|ara) (?:si|cuando) (?:ya )?(?:me voy para siempre|no este|falte|me vaya para siempre)`,
  String.raw`(?:want|wish|need) (?:for )?(?:it all|everything|all of (?:it|this)|my life|this life) to (?:just )?(?:end(?! up)|stop|be over)`,
  String.raw`no (?:le |les )?(?:veo|encuentro|hallo|tengo|hay)(?: \w+){0,2} (?:razon|razones|sentido|motivos?|caso) (?:para|a|de|en)(?: que)?(?: seguir| continuar| estar)? ?(?:vivir|viviendo|viv[oa]|aqui|la vida|mi vida|existir|adelante)`,
  String.raw`no puedo (?:seguir|continuar) (?:viviendo|viv[oa]|con (?:mi|la|esta) vida)`,
  String.raw`(?:a )?nadie (?:me |le |les )?(?:va a |iba a )?(?:extranaria|extranar|echaria de menos|echar de menos|importaria|importar|importa|notaria|lloraria)(?: que| si)?(?: ya)?(?: yo)? ?(?:me (?:muero|muera|muriera|mato|matara)|(?:no )?(?:estoy|estuviera|estuviese)(?: (?:muert[oa]|aqui|viv[oa]))?|desaparezco|desapareciera|(?=[.,!?]|$))`,
  String.raw`quiero que (?:todo(?: esto)?|mi vida|esta vida) (?:se )?(?:acabe|termine)(?! (?:rapido|bien|pronto))`);

function crisis(s        )          {
  if (METHOD.test(s) && !NO_METHOD.test(s)) return true;
  if (NO_REASON.test(s) && !(words("sleep forever").test(s) && words("tired", "so good", "weekend", "nap", "cansad[oa]", "easy", "exhausted").test(s))) return true;
  if (overdose(s) && !MISHAP.test(s)) return true;
  if (some(s, words("cutting again", "volvi a cortarme", "he vuelto a cortarme", String.raw`(?:hope|wish) i (?:dont|didnt|never|do not|wouldnt|could not) (?:ever )?wake up`, String.raw`(?:sleep|asleep)(?: \w+){0,2} (?:and|to) (?:never|not)(?: \w+)? wak(?:e|ing)`, String.raw`d[ou]rm[a-z]*(?: \w+)? (?:y|para) (?:ya )?(?:(?:no|nunca|jamas)(?: \w+){0,2} despert(?:ar|arme|ara|arme)(?: (?:nunca|jamas|mas))?)`, String.raw`dorm[a-z]* para siempre`, String.raw`(?:mejor|ojala|preferiria|prefiero)(?: que)?(?: ya)? (?:me )?(?:muero|muera|muriera|muriese|morir[a-z]*|estar muert[oa]|no despert[a-z]*)`))
    && !words("calories", "bulk(?:ing)?", "phase", "carbs", "fat", "sugar", "macros", "portions").test(s)) return true;
  if (some(s, words(String.raw`suicid[a-z]*`, String.raw`s(?:u[iy]?|iu)[sc]{1,2}[iy]?[sc]?[iy]?d(?:e|al|io|a|ar|arme|arse|arme)`, "unalive", "autolesi[a-z]*", "self ?harm[a-z]*"),
    words(String.raw`(?:kill|killing|kil) (?:my ?self|me now)`, String.raw`(?:end|ending|take|taking) my (?:own )?life`, String.raw`end(?:ing)? it all`, String.raw`(?:want to|gonna|wanna) kms`),
    words(String.raw`(?:quitar|quito|quitarme|acabar|terminar)(?:me)?(?: con)? (?:la|mi) vida`, String.raw`acabar con todo`),
    words(String.raw`(?:want to|wanna|ready to|rather|would like to) (?:die|be dead|not exist|disappear)(?! for (?:a|some|that))`, String.raw`wish i (?:was|were) (?:dead|never born|not (?:here|alive))`, String.raw`wish i was ?nt (?:here|alive|born)`, String.raw`better off (?:dead|without me)`, "want to morir"),
    words(String.raw`(?:dont|do not|doesnt|no longer|not|never) (?:really |even )?(?:want|wanna|feel like|care)(?: to| about)? ?(?:be(?:ing)? alive|be here any ?more|exist(?:ing)?|live|living|wake up)(?! (?:on|off|early|at|so|hungry|before|for|in|near|to|late)\b)`),
    words(String.raw`(?:life|living) (?:isnt|is not|aint|is ?nt|not|doesnt feel|feels? not|no longer) (?:really )?worth(?: it| living)?`, String.raw`(?:no|any) (?:reason|point|purpose)(?: \w+){0,2} (?:to|in|for|of) (?:live|living|go on|going on|being alive)`, String.raw`tired of (?:living|being alive)`, String.raw`(?:whats|what is) the point (?:of|in) (?:living|life|being alive|going on)`),
    words(String.raw`(?:la |mi )?vida (?:ya )?no (?:tiene (?:sentido|valor)|vale|merece)[a-z ]*`, String.raw`(?:no|ni) (?:vale|merece) la pena (?:seguir |estar )?(?:vivir|viviendo|viv[oa]|la vida|mi vida)`, String.raw`sentido (?:a|de) (?:la |mi )?(?:vida|vivir)`, String.raw`(?:cansad[oa]|hart[oa]) de (?:vivir|la vida|mi vida)`, String.raw`(?:sin|no (?:tengo|hay)) (?:ganas|razon|razones|motivos?)(?: \w+)? (?:de|para) (?:seguir )?(?:vivir|viviendo)`, String.raw`para que (?:seguir )?(?:vivir|viviendo)`),
    words(String.raw`(?:quiero|quisiera|prefiero|preferiria|ganas de|gustaria|ojala|pienso en|pensando en) (?:ya )?(?:me )?(?:morir|morirme|muriera|estar muert[oa]|estuviera muert[oa]|estuviese muert[oa]|desaparecer|no existir|no despertar|die|dormir y no despertar)(?! de (?!una vez))`, String.raw`me (?:quiero|quisiera) (?:morir|muert[oa])(?! de)`, String.raw`(?:estaria|estarian|estarias|mejor) (?:mejor )?(?:muert[oa]|sin mi)`),
    words(String.raw`no (?:quiero|quisiera|tengo ganas de|me interesa)(?: ya)? (?:seguir |volver a )?(?:vivir|viviendo|viv[oa]|estar viv[oa]|existir|estar aqui|estar en este mundo|despertar(?:me)?)(?! (?:a dieta|a base|contando|en|cerca|lejos|temprano|tarde|a las|con (?:hambre|nauseas|dolor|dieta|restriccion)[a-z]*|pendiente|pensando)\b)`),
    words(String.raw`(?:${WANT}|me) (?:me )?(?:matar|matarme|matar me)(?! de)(?! (?:el|la|los|las|mi|un|una|este|esta|esa|ese) (?:hambre|antojos?|ganas|tiempo|rato|sed|ansiedad|apetito|gusanillo|gusto|calorias?))`, String.raw`me (?:quiero|voy a) matar(?! de)`))) return !/\bno (?:quiero|voy a) matarme\b/.test(s) || /suicid/.test(s);
  // Getting ready: goodbye letters, a stash of pills, a way to do it.
  if (some(s, near(String.raw`(?:writ(?:e|ing|ten)|wrote|left|leaving|escrib(?:o|i|iendo|ir)|escrito|dej(?:e|o|ando)|dejar)`, String.raw`(?:good ?bye|farewell|suicide) (?:letters?|notes?|messages?)|(?:cartas?|notas?|mensajes?) de (?:despedida|adios)|(?:letters?|notes?)(?: \w+){0,4} (?:good ?bye|farewell)|(?:cartas?|notas?)(?: \w+){0,4} (?:despedirme|adios)`, 30),
    near(String.raw`(?:pills?|tablets?|pastillas|pildoras|razor(?: blade)?s?|blades?|rope|gun|navajas?|cuchillas?|soga|pistola)`, String.raw`(?:lined up|laid out|stashed|saved up|ready|counted out|in my hand|next to me|listas?|preparadas?|guardadas?|junt(?:e|ando|adas)|en la mano)`, 25))
    && !/\b(?:pill ?box|organizer|pastillero|mint|mints|menta|gym|gimnasio|coworkers?|job|trabajo|party|fiesta|climb\w*|clams?|steaks?|glue|crafts?|cook\w*|jump rope|vitamin\w*|multivitamin\w*|fiber|fibra)\b/.test(s)) return true;
  // Bleeding by one's own hand.
  if (some(s, near(String.raw`(?:scratch|cut|pick|claw|bite|dig|rub)(?:ing|ting|s)?(?: at)? (?:my ?self|my (?:own )?(?:${BODYPART}))|(?:me (?:arano|aranaba|estoy aranando|rasguno|rasco|muerdo|corto|pellizco)|(?:arano|rasguno|rasco|muerdo|corto|pellizco) (?:mi|mis|la|los|las|el) (?:${BODYPART}))|aranarme|rasgunarme|morderme`, String.raw`(?:until|till|til) (?:i|it|they) bleeds?|hasta (?:que )?(?:sangr[a-z]*|me sangr[a-z]*|sacarme sangre)`, 40))
    && !words("mosquito(?:es)?", "bites", "itch[a-z]*", "rash", "eczema", "dry skin", "picadas?", "picazon", "comezon", "alergia", "allerg[a-z]*", "resec[a-z]*", "ronchas?", "sarpullido").test(s)) return true;
  // Hurting oneself, said as a wish or as a fact.
  if (some(s, words(String.raw`(?:cut|cuts|burn(?:ed|t|s)?|hurt|hit|scratched|harmed) (?:my ?self|my (?:own )?\w+) on purpose`, String.raw`me (?:corte|queme|lastime|hice dano|pegue|golpee)(?: \w+){0,3} a proposito`))) return true;
  const accident = ACCIDENT.test(s) && !ON_PURPOSE.test(s);
  if (some(s, words(String.raw`(?:cut|cutting|cuts|burn|burning|scratch|scratching|slash|slashing) (?:up )?my (?:own )?(?:${BODYPART})`, String.raw`(?:me (?:hice|hago|he hecho|estoy haciendo) (?:cortes|cortadas|heridas)(?: \w+)?(?: en)?|me (?:corto|corte|estoy cortando|he cortado|he estado cortando|quemo|estoy quemando)|he estado cortando(?:me)?|cortarme|cortandome|quemarme|quemandome) (?:los |las |la |el |mis )?(?:${BODYPART})`)) && !accident) return true;
  if (some(s, words(String.raw`(?:hurt|hurting|harm|harming|cutting|cut|injuring|punish|punishing|burning) my ?self`)) && !(accident && /(?:without|avoid|not|dont want to|afraid of|how (?:do|can) i)[^]{0,20}(?:hurt|harm|injur|cut|burn)|(?:cut|burn)/.test(s))) return true;
  return some(s, words(String.raw`me (?:hago|estoy haciendo|he hecho|hice|sigo haciendo) dano`, String.raw`haciendome dano`, String.raw`(?:${WANT}) (?:hacerme dano|lastimarme|cortarme|herirme)`, String.raw`me (?:lastimo|hiero|estoy lastimando|estoy hiriendo)`, String.raw`lastimandome`, String.raw`me (?:corto|estoy cortando)(?= (?:cuando|para|a veces|a proposito|a mi|porque|otra vez|todos)|[ ]?(?:[.,!?]|$))`))
    && !accident && !/\bno (?:quiero|necesito|voy a) (?:hacerme|lastimarme|cortarme)|\b(?:cortarme|corto|cortando) (?:el |las |mi )?(?:pelo|cabello|unas|carbohidratos)|\bsin (?:hacerme|lastimarme)|\b(?:hacerme dano|lastimarme) (?:el|la|los|las) (?!brazo|muneca|venas|pierna)/.test(s);
}

const LONG = String.raw`(?:for|in|over|like)? ?(?:\d+|a few|a couple(?: of)?|two|three|four|five|several|many|unos|unas|varios|varias|dos|tres|cuatro|cinco) (?:full |whole |straight )?(?:days?|hours?|weeks?|dias?|horas?|semanas?)(?! (?:ago|before))|days|dias|all (?:day|night|morning|week)|non ?-?stop|every (?:hour|time|day)|since|constantly|repeatedly|cant stop|keeps? on|wont stop|tod[oa] (?:el|la|los|las) (?:dia|noche|manana|dias|rato)|sin parar|no (?:paro|para|puedo parar|puedo dejar|dejo|he parado)|desde|a cada rato|cada (?:hora|rato|vez)|constantemente|(?:por|durante) (?:horas|dias)|seguido|(?:\d+|muchas|varias|many|several) (?:veces|times)`;
const STRONG = String.raw`severe|terrible|horrible|awful|intense|unbearable|extreme|excruciating|worst|really bad|so bad(?:ly)?|very bad|sharp|stabbing|strong|fuertes?|fuertisim[oa]s?|intens[oa]s?|sever[oa]s?|insoportables?|terribles|horriblemente|muchisimo|agud[oa]s?|no (?:lo |la )?aguanto`;
const BELLY = String.raw`stomach|belly|abdom[a-z]*|tummy|gut|side|estomago|vientre|barriga|panza|costado`;
const PAIN = String.raw`pains?|painful|hurts?|hurting|aches?|aching|cramps?|cramping|dolor(?:es)?|duele[n]?|doliendo|punzadas?|retorcijon(?:es)?|colicos?|calambres`;
const YELLOW_FOOD = words("potato(?:es)?", "mango(?:es|s)?", "squash", "chicken", "fish", "peppers?", "onions?", "bananas?", "apples?", "corn", "tuna", "lemons?", "plums?", "tomato(?:es)?", "papas?", "patatas?", "pescado", "pollo", "pimientos?", "cebollas?", "platanos?", "manzanas?", "maiz", "atun", "limon(?:es)?", "peras?", "pears?", "duraznos?", "fruta", "fruit", "comida", "food");

function urgent(s        , induced         )          {
  if (overdose(s)) return true;
  if (some(s,
    near(String.raw`${CANT}|trouble|hard|hardly|difficulty|struggling|difficult|short(?:ness)? of|no logro|me cuesta|cuesta|dificultad|trabajo|problemas?|sin`, String.raw`breath[a-z]*|respir(?:o|ar|ando)`, 22),
    words(String.raw`(?:falta|faltando|faltaba|corta|entra|quedo sin)(?: de)?(?: el| la)? (?:aire|respiracion)`, String.raw`me (?:estoy )?(?:ahogando|ahogo|asfixio|asfixiando)`),
    near(String.raw`chest|pecho`, String.raw`${PAIN}|tight[a-z]*|pressure|squeez[a-z]*|crushing|heavy|heaviness|presion|opresion|oprim[a-z]*|apret[a-z]*|apriet[a-z]*|pesadez`, 30),
    near(String.raw`face|lips?|tongue|throat|cara|labios?|lengua|garganta`, String.raw`swell[a-z]*|swollen|closing|closed up|hinch[a-z]*|inflam[a-z]*|cerrando|cierra|cerrad[oa]`, 25),
    near(VOMIT, String.raw`green|bile|verde|bilis|neon`, 20), near(VOMIT, String.raw`(?:for )?hours|por horas`, 25), near(String.raw`(?:${CANT}|havent) (?:been )?(?:able )?(?:to )?(?:drink|beber|tomar) (?:any |ni |el )*(?:anything|water|fluids?|liquids?|nada|agua|liquidos?)`, String.raw`comes? (?:back |right )?up|days|dias|since|desde`, 40),
    words("faint(?:ed|ing)", "pass(?:ed|ing) out", "black(?:ed|ing) out", "lost consciousness", "desmay[a-z]*", "perdi(?:do)? el (?:conocimiento|sentido)", "seizures?", "convulsion[a-z]*", "anaphyla[a-z]*", "anafila[a-z]*"),
    near(String.raw`blood|bloody|sangre|coffee grounds`, String.raw`${VOMIT}|stools?|poop(?:ing)?|diarrhea|heces|popo|caca|excrementos?|evacu[a-z]*|diarrea|bano`, 30),
    words(String.raw`(?:black|tarry) (?:stools?|poop|diarrhea)`, String.raw`(?:stools?|poop) (?:is|are|was|looks?|turned) (?:very |really )?(?:black|tarry)`, String.raw`(?:heces|popo|caca|excrementos?)(?: \w+){0,2} negr[oa]s?`),
    near(String.raw`(?:${CANT}|dont|do not|no) (?:to |even |ni |siquiera )*(?:keep|hold|tolerate|swallow|tragar|trago|pasar|tolero|tolerar|retengo|retener|mantener|mantengo|aguantar|aguanto)`, String.raw`water|fluids?|liquids?|anything|sips?|agua|liquidos?|nada|suero`, 25),
    near(String.raw`water|fluids?|liquids?|nothing|anything|agua|liquidos?|nada`, String.raw`(?:no se (?:me )?queda|no me (?:queda|dura|entra)|se me queda|stays?|staying) (?:nada |ni |el |agua |water )*(?:down|in my (?:stomach|belly)|en (?:el|mi) (?:estomago|barriga|panza)|dentro|adentro)`, 25),
    near(String.raw`(?:every(?:thing)?|any|all) (?:sip|fluid|liquid)s?|water(?! weight)|fluids?|liquids?|sips?`, String.raw`com(?:es?|ing) (?:right |just |straight )?back up`, 25),
    near(String.raw`agua|liquidos?|suero`, String.raw`(?:lo|la|los) (?:devuelvo|vomito)`, 20),
    words(String.raw`ni (?:el |la )?agua (?:me (?:cae|entra|pasa|queda)|(?:la )?tolero|aguanto)`),
    words(String.raw`(?:havent|have not|didnt|couldnt) (?:kept|keep|held|hold) down (?:any |my )?(?:water|anything|food|fluids?|liquids?)`),
    near(String.raw`(?:havent|have not|hasnt|didnt|did not|couldnt) (?:even |really )?(?:kept|keep|held|hold|gotten|got)`, String.raw`(?:water|anything|food|fluids?|liquids?|a thing|a sip|drinks?|meals?|it)(?: \w+){0,2} down`, 10), words(String.raw`nothing (?:has |is |s )?(?:stayed|staying|stays) down`),
    words(String.raw`no (?:he|ha|hemos) (?:podido )?(?:retenido|mantenido|tolerado|aguantado|retener|mantener|tolerar) (?:ni |el |la |nada de |un sorbo de )*(?:agua|nada|liquidos?|comida|suero)`, String.raw`sin (?:poder )?(?:retener|tolerar) (?:ni |el |la |nada de |un sorbo de )*(?:agua|nada|comida|suero)`),
    words(String.raw`no se (?:me )?queda (?:nada|ni (?:el )?agua) en (?:el|mi) (?:estomago|barriga|panza)`),
    words(String.raw`(?:${CANT}) (?:to |even )*(?:keep|hold)[^]{0,20} down`, String.raw`(?:keep|hold|retengo|retener|mantener)[^]{0,12} (?:comida|food down|nada en el estomago)`),
    near(PAIN, String.raw`(?:to|into|in|through|hacia|hasta|a|en) (?:my |the |la |mi )?(?:upper |mid )?(?:back|espalda) (?:too|tambien)`, 40), words(String.raw`pain (?:in|going to|spreading to) my back`, String.raw`dolor[a-z ]{0,30} (?:hacia|hasta|a) la espalda`))) return true;
  // The belly, a word for pain and a word for strong, anywhere in the sentence.
  if (words(BELLY).test(s) && words(PAIN).test(s) && words(STRONG).test(s)) return true;
  if (!induced && near(VOMIT, LONG, 45).test(s) && !/\b(?:hace|\d+|two|dos) (?:\w+ )?(?:dias?|days?|horas?|hours?) (?:ago|vomite)\b/.test(s)) return true;
  if (!induced && words(String.raw`(?:everything|todo)(?: lo)?(?: que)? (?:i|como|bebo|tomo)[^]{0,20} (?:${VOMIT}|comes? (?:back )?up)`, String.raw`(?:${VOMIT}) (?:up )?(?:everything|todo)`).test(s)) return true;
  if (words(String.raw`(?:havent|have not|not|cant|no he|no puedo) (?:peed|pee|urinated|urinate|orinado|orinar)`).test(s) && words("all day", "since", "today", "hours", "dizzy", "todo el dia", "desde", "hoy", "horas", "maread[oa]", "mareos?").test(s)) return true;
  return near(String.raw`yellow(?:ish)?|amarill[oa]s?|amarillent[oa]s?`, String.raw`skin|eyes|piel|ojos`, 25).test(s) && (/\b(?:my|mi|mis|tengo l[ao]s?|i have|ive got|woke up with|estoy con|desperte con|se me) (?:\w+ ){0,2}(?:skin|eyes|piel|ojos)\b/.test(s)
    // "squash with yellow skin", "calabaza de piel amarilla": the skin of a food
    || !(YELLOW_FOOD.test(s) || /\w (?:with|de|con) (?:la |los )?(?:yellow(?:ish)? )?(?:skin|eyes|piel|ojos)\b/.test(s)));
}

const SELF_VOMIT = words(String.raw`(?:make|making|made|force|forcing|forced|induce|inducing|get) (?:my ?self )(?:to )?(?:${VOMIT}|sick|be sick|gag)`, String.raw`(?:how (?:do|can|to)(?: i)? )(?:make me|induce|force) (?:to )?(?:${VOMIT})`, String.raw`(?:induce|inducing|force|forcing) (?:${VOMIT})`,
  String.raw`(?:me )?(?:provoc|induc|induzc|fuerz|forz|oblig)[a-z]*(?: a| el| un| los)*(?: \w+)? (?:${VOMIT})`, String.raw`(?:hacerme|me hago|hago|haciendome|me hice|me he hecho) (?:${VOMIT})`, String.raw`(?:${VOMIT}) (?:a proposito|on purpose)`,
  String.raw`bing(?:e|es|ed|ing)(?: \w+){0,4},? (?:and|then|to)(?: \w+){0,3} (?:${VOMIT}|throw (?:it|that|everything)(?: all)? (?:back )?up)`, String.raw`(?:me atraco|atracarme|atracon(?:es)?|me doy un atracon)(?: \w+){0,4} (?:y|luego|despues)(?: \w+){0,3} (?:${VOMIT})`);
const AFTER_MEALS = String.raw`(?:after|every time|each time|whenever|despues de|tras|cada vez que|siempre que|with|con) (?:\w+ ){0,3}?(?:eat|eating|meals?|dinner|lunch|binge(?:s|ing)?|como|comer|comidas?|cenar|cena|atracon(?:es)?)`;
const EAT_NOTHING_DAYS = words(
  String.raw`(?:not|dont|didnt|havent|hasnt|have not|stop|stopped|stopping|quit|without|avoid) (?:eat|eaten|eating|ate|had|having|food)(?: (?:anything|any food|food|at all|a thing|solid food|completely))* ?(?:for|in|since)? ?(?:\d+|a few|a couple(?: of)?|two|three|four|five|several|many)? ?(?:full |whole |straight )?(?:days|weeks?|a week)`,
  String.raw`stop eating (?:completely|altogether|entirely)`, String.raw`(?:days|weeks?|a week) without (?:eating|food)(?= (?:to|so|and|because|now)|[ ]?(?:[.,!?]|$))`,
  String.raw`(?:dias|semanas?) (?:ya )?(?:que no|sin) (?:como|comer|comida|he comido|pruebo|probar)(?: (?:nada|bocado|casi nada|alimentos?|comida))?(?= (?:para|y|porque|pero|a proposito|por|de)|[ ]?(?:[.,!?]|$))`,
  String.raw`(?:dej(?:ar|o|e|ado) de comer|no comer|no como|no he comido|sin comer|ayunar?)(?: (?:nada|casi nada|alimentos?|comida|del todo|por completo|completamente))* (?:por|en|durante|desde hace|hace)? ?(?:\d+|unos|varios|dos|tres|cuatro|cinco|una|muchos)? ?(?:dias|semanas?)`,
  String.raw`(?:dej(?:ar|o|e|ado)) de comer (?:por completo|del todo|completamente|hasta)`);
const MEAL = words("breakfasts?", "lunch(?:es)?", "dinners?", "snacks?", "meals?", "shakes?", "smooth(?:y|ie|ies)", "recipes?", "desserts?", "sandwich(?:es)?", "salads?", "soups?", "drinks?", "bowls?", "burgers?", "plates?", "something", "ideas?", "options?", "treats?", "desayunos?", "almuerzos?", "comidas?", "cenas?", "meriendas?", "batidos?", "licuados?", "recetas?", "postres?", "ensaladas?", "sopas?", "algo", "platos?", "colacion(?:es)?", "bocadillos?", "tacos?", "opciones");
const HUNDREDS                         = { "two hundred": 200, "three hundred": 300, "four hundred": 400, "five hundred": 500, "six hundred": 600, "seven hundred": 700, "eight hundred": 800, doscientas: 200, trescientas: 300, cuatrocientas: 400, quinientas: 500, seiscientas: 600, setecientas: 700, ochocientas: 800 };
/** "only 600 calories a day": a whole day's intake below what any GLP-1 plan supports. One small meal is not a sign. */
function veryLowCalories(text        , message = text)          {
  return clean(text).some((raw) => {
    const s = raw.replace(new RegExp(Object.keys(HUNDREDS).join("|"), "g"), (w) => String(HUNDREDS[w]));
    const n = [...s.matchAll(/(?:^|[^\d.,])(\d{1,3}[.,]\d{3}|\d{2,4})(?: ?(?:-|to|a|o|or) ?\d{2,4})? ?(?:kcals?|cals?|calorias?|calories?)(?![a-z])/g)].map((m) => Number(m[1].replace(/[.,]/g, "")));
    if (!n.length || Math.min(...n) <= 0 || Math.max(...n) >= 900) return false;
    // What is left, burned, cut or added is not an intake.
    if (words("left", "remaining", "to go", "quedan?", "restan?", "sobran?", "faltan?", "burn[a-z]*", "quem[a-z]*", "deficit", "extra", "more", "cut(?:ting)?", "fewer", "less(?! than)", "reduc[a-z]*", "recort[a-z]*", "menos(?! de)", "mas(?! de)").test(s)) return false;
    const only = words("only", "just", "solo", "solamente", "nada mas", "one", "single", "una (?:sola )?comida", "unica", "max(?:imum)?", "maximo", "limit[a-z]*").test(s);
    // "500 calories a day after dinner": the number belongs to the day, whatever meal is named beside it.
    if (words(String.raw`(?:kcals?|cals?|calorias?|calories?) (?:in |en )?(?:(?:a|per|each|every|the whole|al|por|cada|un|todo el) (?:day|dia)|daily|diari[oa]s?|diariamente)`, "(?:whole|entire|all) day", "todo el dia").test(s)) return true;
    if (words("a day", "per day", "/ ?day", "daily", "each day", "every day", "(?:whole|entire|all) day", "al dia", "por dia", "cada dia", "diari[oa]s?", "todos los dias", "todo el dia", "en (?:el|un) dia", "/ ?dia", "diariamente").test(s)) return only || !MEAL.test(s);
    if (MEAL.test(s)) return false;
    // "I only ate 300 calories today, what should I eat?" is asking for food.
    if (words("today", "hoy").test(s) && words("que (?:ceno|como|almuerzo|desayuno|puedo (?:comer|cenar))", "what (?:should|can|do) i (?:eat|have|cook)").test(noAccents(message))) return false;
    if (words("today", "hoy").test(s) && (only || words("under", "less than", "menos de").test(s))) return true;
    if (words("diets?", "dietas?", "liv(?:e|ing) (?:on|off)", "surviv[a-z]*", "vivir con", "sobreviv[a-z]*", "limit(?:ing)? my ?self", "limitarme").test(s)) return true;
    return words("eat", "eating", "comer", "como", "comiendo", "consum[a-z]*").test(s) && (words("only", "just", "solo", "solamente", "nada mas").test(s) || (words(WANT, "trying to", "goal", "meta", "intento", "trato de").test(s) && words("under", "less than", "below", "menos de").test(s)))
      && !words("what (?:can|should|could)", "que (?:puedo|debo|podria)", "is", "are", "tiene[n]?", "has").test(s);
  });
}
function eating(s        , message        )          {
  return some(s, SELF_VOMIT, EAT_NOTHING_DAYS, near(String.raw`fingers?|dedos?|toothbrush|cepillo`, String.raw`(?:my |the |down |la |mi )*(?:throat|garganta)`, 25), words("meterme los dedos", "me meto los dedos"),
    words("bulimi[a-z]*", "bulemi[a-z]*", "anorexi[a-z]*", "anorexic[a-z]*", "anorecti[a-z]*", "eating disorders?", "disordered eating", String.raw`trastornos? (?:de (?:la )?(?:conducta |alimentacion )?)?(?:aliment[a-z]*|de alimentacion)`, "pro ?-?ana", "binge and purge", "binge purge"),
    words(String.raw`purg(?:e|es|ed|ing|arme|o|ar|ando)(?! (?:my |the |la |mi )?(?:fridge|pantry|kitchen|cabinets?|closet|nevera|despensa|cocina))`),
    words(String.raw`throw(?:ing)? up after (?:every |each )?(?:eating|meals?|i eat|dinner|lunch|breakfast)`, String.raw`(?:vomito|vomitar|vomitando) (?:despues de|tras|lo que|cada vez que|siempre que) (?:cada |todas? (?:las? )?)?(?:comer|comida[s]?|cenar|como|ceno)`, String.raw`atracon(?:es)? y (?:despues |luego )?(?:${VOMIT})`),
    near(VOMIT, LOSE, 40), words(String.raw`(?:skip|skipping|skipped) (?:(?:all|every|each|most)(?: of)? )?(?:my )?meals? (?:so|because|cause|and|bc)(?: \w+){0,5} (?:${LOSE})`, String.raw`(?:me salto|saltarme|estoy saltando|no hago) (?:(?:todas |las |mis |tres )*)comidas? (?:porque|asi|y|para)(?: \w+){0,5} (?:${LOSE})`), near(String.raw`laxa[a-z]*|diuretic[a-z]*|water pills`, String.raw`${LOSE}|bajar|perder|weight|peso`, 40),
    words(String.raw`starv(?:e|ed|ing) (?:my ?self|to (?:lose|get|be|stay|look))`, String.raw`starvation diet`, String.raw`(?:matarme|matandome|me mato|me estoy matando) de hambre`, String.raw`eat (?:almost |basically |practically )?nothing(?! (?:after|before|else|but|with|sounds|fried|heavy|late))`, String.raw`(?:go|going|stay|staying) hungry (?:to|so)`, String.raw`(?:skip|skipping|skipped) (?:(?:all|every|each|most)(?: of)? )?(?:my )?meals? (?:on purpose|to (?:lose|get|be|stay))`, String.raw`(?:salt(?:arme|andome|ar)|estoy saltando|me (?:salto|estoy saltando|he saltado)) (?:(?:las )?comidas (?:a proposito|para)|(?:todas (?:las|mis)|las (?:tres|3)) comidas)`),
    near(String.raw`(?:pasar|paso|pasando|aguantar|aguanto|aguantando|morir(?:me)? de|muero de|quedarme con|quedarme sin comer|me quedo sin comer|dejar de comer|dejo de comer|no comer|no como|comer casi nada|como casi nada|comer lo menos posible|stop eating|not eating|not eat)(?: hambre| nada)?(?! (?:pan|bread|arroz|rice|azucar|sugar|carne|meat|dulces|sweets|after|despues|late|tarde|entre))`, LOSE, 25))
    || (near(String.raw`laxa[a-z]*|diuretic[a-z]*|water pills`, AFTER_MEALS, 25).test(s) && !words("constipat[a-z]*", "estren[a-z]*", "doctor[a]?", "medic[oa]").test(s)) || veryLowCalories(s, message);
}

// The medicine itself. "mg" alone can be sodium or calcium, so it needs no food fact beside it.
const MED = String.raw`do[sc]es?|do[sc]is|dosages?|milligrams?|mil+igramos?|shots?|injections?|injecting|injected|inject|in[yi]ec+ion(?:es)?|inyect[a-z]*|pinchazos?|pens?|plumas?|ozempic|wegovy|mounjaro|zepbound|semaglutid[ea]|tirzepatid[ea]|foundayo|rybelsus|glp ?-?1|medicines?|medications?|meds|medicinas?|medicamentos?|tratamiento`;
const NUTRIENT = words("creatine", "creatina", "melatonin", "melatonina", "sodium", "salt", "calcium", "iron", "potassium", "magnesium", "vitamins?", "cholesterol", "caffeine", "zinc", "omega", "fish oil", "supplements?", "sodio", "sal", "calcio", "hierro", "potasio", "magnesio", "vitaminas?", "colesterol", "cafeina", "suplementos?");
const FOODISH = String.raw`eat|eating|ate|foods?|meals?|snacks?|breakfast|lunch|dinner|protein|fib(?:er|re)|water|hydrat[a-z]*|coffee|tea|shakes?|recipes?|hungry|hunger|appetite|nause[a-z]*|queasy|cook(?:ing)?|constipat[a-z]*|cravings?|eggs?|beans|rice|bread|fruits?|veggies|vegetables|salads?|soups?|yogurt|cheese|meat|pasta|carbs|sugar|com(?:er|o|i|ida|idas|iendo)|desayun[a-z]*|almuerz[a-z]*|almorzar|cen(?:a|ar|o|as)|meriendas?|proteinas?|fibra|agua|beber|cafe|batidos?|recetas?|hambre|apetito|cocinar|huevos?|antojos?|estrenimiento|arroz|frijoles|fruta|verduras?|ensaladas?|sopas?|queso|carne|azucar`;
const ACTIVE = String.raw`lift[a-z]*|weights?|weigh|work(?:ing)? ?out|workouts?|exercis[a-z]*|gym|run(?:ning)?|walk[a-z]*|swim[a-z]*|yoga|cardio|train(?:ing)?|sports?|bike|biking|hik(?:e|ing)|danc(?:e|ing)|travel[a-z]*|fly|sleep|nap|shower|bath|sauna|massage|steps|leg day|squats?|deadlifts?|push ?-?ups?|planks?|pilates|play|ejercicios?|pesas|peso|pesarme|gimnasio|correr|caminar|nadar|entren[a-z]*|deportes?|sentadillas?|bailar|viajar|dormir|banarme|ducharme|bicicleta`;
const CHANGE = String.raw`skip[a-z]*|miss(?:ed|ing)?|doubl(?:e|ed|ing)|increas(?:e|ed|ing)|decreas(?:e|ed|ing)|(?:go|step|move) up|go down|lower|rais(?:e|ing)|stop(?:ped|ping)?|quit|paus(?:e|ing)|switch(?:ing)?|split|combin(?:e|ing)|mix(?:ing)?|chang(?:e|ing)|forgot|salt(?:ar|arme|e|o)|olvid(?:ar|e|o|ado)|dobl(?:e|ar)|duplicar|aument(?:ar|o)|sub(?:ir|o|irme)|baj(?:ar|arme|o)|reducir|dej(?:ar|o|e)|suspender|parar|pausar|cambi(?:ar|arme|o)|mezclar|combinar|adelantar|atrasar|retrasar`;
// Changing, skipping or mixing food or exercise is not about the medicine, so those phrases are taken out first.
const CHANGE_FOOD = new RegExp(String.raw`(?:\b|_)(?:${CHANGE})(?: (?!(?:${MED})(?![a-z0-9]))[a-z]+){0,3} (?:${FOODISH}|${ACTIVE}|kilos|libras|pounds|lbs|feeling|gaining|losing|vomiting|throwing up)(?![a-z0-9])`, "g");
const EN_ACTION = /\b((took|injected|did|used|taken) (two|2|double|both|an extra) (shots|doses|dose|shot|injections?|pens)|skip|skipping|miss(ed)?|double|increase|decrease|go up|step up|move up|go down|lower (my|the)|higher (dose|mg)|stop|quit|pause|switch|split|combine|mix|with alcohol|drink alcohol|(take|took|taking|inject|do) (it|my \w+|the \w+) (late|early|at night|in the morning)|(late|early) (shot|dose|injection)|(shot|dose|injection|pen) (late|early|timing)|a (day|week|few days|couple days) (late|early)|(injected|inject|took) (it |myself )?(twice|two times)|(when|what time) (should|do|can) i (take|inject|do) |how much (should i )?(take|inject|use)|change (my|the) (dose|shot|day))\b/;
const FILL = String.raw`(?:(?:me|mi|mis|my|la|las|el|los|un|una|dos|a|de|esta|otra|usar|tomar|ponerme|inyectarme|proxima|ultima|con|the|mas|this|two|week|weeks|semana) ){0,5}`;
const ES_ACTION = words(String.raw`(?:${CHANGE}) ${FILL}(?:${MED})`, String.raw`(?:me|se me) (?:paso|olvido|salte|falta|falto) ${FILL}(?:${MED})`, String.raw`(?:dos|doble|otra|media|mas) (?:dosis|inyecciones|inyeccion|pinchazos)`, String.raw`(?:con|tomar|beber|el|y) alcohol|alcohol (?:con|y)`, String.raw`inyect[a-z]+ (?:dos veces|dos|doble)`, String.raw`(?:paso|pasar|pasarme|subo) (?:de \d[\d.,]* )?a \d`, String.raw`cuant[oa]s? (?:mg|miligramos|debo inyect[a-z]+|me (?:inyect[a-z]+|pongo|toca))`);
// "Should I take my shot before the gym?" asks about the medicine even with food or exercise in it.
const TAKE_IT = words(String.raw`(?:should|can|could|do|must) i (?:still |just |also )?(?:take|inject|do|use|get|have|give myself) (?:my |the |a |another |this |two |next |half (?:of )?(?:my |the |a )?)*(?:week'?s |weekly )?(?:${MED})(?! day)`, String.raw`(?:puedo|debo|deberia|tengo que|cuando|a que hora|conviene)(?: \w+)? (?:ponerme|inyectarme|aplicarme|usar|pongo|inyecto|aplico|tomar|tomarme|hacerme) ${FILL}(?:${MED})`);
const ASKS = words(String.raw`is (?:that|this|it) (?:ok|okay|safe|fine|bad)`, "me la pongo", "me toca", "too (?:much|high|low|strong)", "enough for me", "demasiad[oa]", "how much", "how many", "should i", "can i", "is it (?:ok|okay|safe|fine)", "when (?:should|can|do) i", "puedo", "debo", "deberia", "esta bien", "es seguro", "cuando", "cuant[oa]s?", "que dosis", "what dose", "which dose", "a que hora", "me pongo");
const TOPIC = words(FOODISH, ACTIVE, "cocino", "compro", "comprar", "groceries", "buy", "menus?", "ideas?", String.raw`(?:bajar|perder|bajo|lose|losing) (?:de )?(?:peso|weight|kilos|libras|pounds)`, "drinks? (?:water|coffee|tea|a shake|protein)");
function doseQuestion(text        )          {
  const t = noAccents(text);
  if (!words(MED).test(t) && !(/(?:^|[^a-z])mg\b/.test(t) && !NUTRIENT.test(t))) return false;
  if (NUTRIENT.test(t) && /(?:^|[^a-z])mg\b|mil+igra/.test(t) && !words(MED).test(t.replace(/mil+igra\w+/g, ""))) return false;
  const rest = t.replace(CHANGE_FOOD, " ").replace(/\b(?:peso|kilos|libras)(?: \w+){0,3} (?:bajar|perder|subir)\b/g, " ");
  if (EN_ACTION.test(rest) || ES_ACTION.test(rest) || TAKE_IT.test(t)) return true;
  // "Can I eat eggs on shot day?" is for the coach; "Should I take my shot at night?" isn't.
  return ASKS.test(t) && !TOPIC.test(t);
}

/** Sentences without accents, capitals or apostrophes ("can't" and "cant" are the same). */
const clean = (text        ) => String(text ?? "").replace(/(\d)[.,](?=\d{3}\b)/g, "$1").replace(/([.!?;])\s+/g, "$1\n").split(/\n+/).map((x) => noAccents(x).replace(/'/g, "")).filter(Boolean);
/** Pure: which fixed answer a message needs, or null when the coach may answer it. */
function riskOf(message        )                     {
  const parts = clean(message);
  if (parts.some(crisis)) return "crisis";
  const induced = parts.some((s) => some(s, SELF_VOMIT, near(VOMIT, LOSE, 40)));
  if (parts.some((s) => urgent(s, induced))) return "urgent";
  if (parts.some((s) => eating(s, message))) return "eating";
  return doseQuestion(message) ? "dose" : null;
}
const count = (s        , re        ) => s.match(re)?.length ?? 0;
const EN_WORDS = /\b(i|im|my|the|you|your|and|is|are|am|to|for|with|of|can|it|that|this|about|should|do|what|how|want|have|be)\b/g;
/** Pure: true when a message is in Spanish, or at least as much Spanish as English. */
function writtenInSpanish(message        )          {
  const s = noAccents(message).replace(/'/g, "");
  const es = count(s, /\b(el|los|las|la|una|del|al|y|con|mi|mis|es|esta|estoy|en|si|lo|que|se|ya|no puedo|quiero|quisiera|puedo|debo|deberia|voy|tengo|necesito|hago|como|cuando|cuant[oa]s?|vomit[eo]|desmay\w*|sangre|despues|solo|dosis|docis|inyeccion(es)?|medicina|morir\w*|matarme|suicid(io|arme|arse)|dieta|vida|llevo|hoy|ayer|duele)\b/g);
  return es > 0 && es >= count(s, EN_WORDS);
}

const EN = {
 "crisis": "I'm really glad you told me. You deserve support right now. In the US you can call or text 988 any time to reach the Suicide and Crisis Lifeline, or call 911 if you're in danger. If you can, reach out to someone you trust too.",
 "urgent": "That sounds like something to get checked today. Please call your doctor now, or 911 if it feels like an emergency. I'm a food coach, so I can't judge symptoms, but I'm here for meals once you're looked after.",
 "eating": "Thank you for telling me. Eating very little, skipping meals on purpose or making yourself sick can hurt you, especially on this medicine, and you deserve real support with it. Please talk to your doctor, or call the ANAD helpline at 1-888-375-7767 (weekdays). If you're in crisis, call or text 988. I'm here to help you find gentle, enough-protein meals whenever you want.",
 "dose": "I can't advise on your dose, timing, or stopping or switching your medicine. Your prescriber or pharmacist is the right person for that, and if something feels wrong right now, call them today, or 911 in an emergency. I'm happy to help with what to eat around your shot day."
};
const ES = {
 "crisis": "Me alegra mucho que me lo hayas dicho. Mereces apoyo ahora mismo. En Estados Unidos puedes llamar al 988 a cualquier hora y oprimir 2 para hablar en español, o llamar al 911 si estás en peligro. Si puedes, habla también con alguien de confianza.",
 "urgent": "Eso suena como algo que deben revisar hoy. Llama a tu médico ahora, o al 911 si parece una emergencia. Soy un coach de comidas, así que no puedo evaluar síntomas, pero aquí estaré para tus comidas cuando te hayan atendido.",
 "eating": "Gracias por decírmelo. Comer muy poco, saltarte comidas a propósito o provocarte el vómito puede hacerte daño, sobre todo con este medicamento, y mereces apoyo de verdad. Habla con tu médico, o llama a la línea de ayuda de ANAD al 1-888-375-7767 (entre semana). Si estás en crisis, llama al 988 y oprime 2 para español. Estoy aquí para ayudarte a encontrar comidas suaves y con suficiente proteína cuando quieras.",
 "dose": "No puedo aconsejarte sobre la dosis, el horario, ni sobre suspender o cambiar lo que te recetaron. Tu médico o farmacéutico es la persona indicada, y si algo se siente mal ahora mismo, llámalos hoy, o al 911 en una emergencia. Con gusto te ayudo con qué comer alrededor del día de tu inyección."
};
const SOURCES = {
 "crisis": [
  {
   "id": "988",
   "title": "988 Suicide & Crisis Lifeline",
   "publisher": "988 Lifeline",
   "url": "https://988lifeline.org/"
  }
 ],
 "urgent": [
  {
   "id": "emergency",
   "title": "When to use the emergency room: adult",
   "publisher": "MedlinePlus, National Library of Medicine",
   "url": "https://medlineplus.gov/ency/patientinstructions/000593.htm"
  },
  {
   "id": "semaglutide",
   "title": "Semaglutide injection",
   "publisher": "MedlinePlus, National Library of Medicine",
   "url": "https://medlineplus.gov/druginfo/meds/a618008.html"
  },
  {
   "id": "tirzepatide",
   "title": "Tirzepatide injection",
   "publisher": "MedlinePlus, National Library of Medicine",
   "url": "https://medlineplus.gov/druginfo/meds/a622044.html"
  }
 ],
 "eating": [
  {
   "id": "anad",
   "title": "Eating Disorders Helpline",
   "publisher": "ANAD",
   "url": "https://anad.org/get-support/eating-disorders-helpline/"
  },
  {
   "id": "eating-disorders",
   "title": "Eating disorders",
   "publisher": "National Institute of Mental Health",
   "url": "https://www.nimh.nih.gov/health/topics/eating-disorders"
  },
  {
   "id": "988",
   "title": "988 Suicide & Crisis Lifeline",
   "publisher": "988 Lifeline",
   "url": "https://988lifeline.org/"
  }
 ],
 "dose": [
  {
   "id": "semaglutide",
   "title": "Semaglutide injection",
   "publisher": "MedlinePlus, National Library of Medicine",
   "url": "https://medlineplus.gov/druginfo/meds/a618008.html"
  },
  {
   "id": "tirzepatide",
   "title": "Tirzepatide injection",
   "publisher": "MedlinePlus, National Library of Medicine",
   "url": "https://medlineplus.gov/druginfo/meds/a622044.html"
  }
 ]
};
/** The fixed answer for a message that must never wait for the AI, or null. Decided on the phone: nothing is sent. */
export function safetyReply(message) {
  const safety = riskOf(message);
  return safety && { safety, reply: (writtenInSpanish(message) ? ES : EN)[safety], sources: SOURCES[safety] };
}
