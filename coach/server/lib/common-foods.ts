// Plain everyday foods, shown before the packaged ones in food search ("egg" used to start with a Snickers egg).
// Numbers per 100 g and serving sizes: USDA FoodData Central, FNDDS 2021-2023 (public domain). A row whose serving is
// "3 oz" or "1 oz" uses that plain weight, because USDA lists no useful single portion for it; spoonfuls of seeds are
// USDA's cup divided by 16. The order matters: when two foods fit equally well, the one listed first is shown first.
import type { OffProduct } from "./fdc.ts";

// name | FDC id | protein g | fiber g | kcal | serving | serving g | other words people type
const ROWS = `Egg, boiled|2707154|12.4|0|143|1 egg|50|hard poached
Egg, raw|2707152|12.4|0|143|1 egg|50|whole
Scrambled eggs|2707205|12.4|0|143|1 egg|50|omelet
Egg whites, cooked|2707170|10.7|0|52|1 egg white|33|
Banana|2709224|0.74|1.7|97|1 banana|126|
Apple|2709215|0.17|2.1|61|1 medium|200|
Orange|2709171|0.92|2.2|50|1 fruit|154|
Strawberries|2709283|0.64|1.8|36|1 cup|150|berries
Blueberries|2709275|0.7|2.4|64|1 cup|150|berries
Grapes|2709237|0.9|0.9|83|1 cup|150|
Watermelon|2709270|0.61|0.4|30|1 cup|155|
Peach|2709249|0.91|1.5|46|1 fruit|150|
Avocado|2709223|2|6.7|160|1 oz|28|
Chicken breast, cooked|2705956|30.2|0|161|1 medium breast|120|grilled baked roasted
Chicken thigh, cooked|2706030|24.6|0|178|3 oz|85|grilled baked roasted
Ground beef, cooked|2705854|25.6|0|261|3 oz|85|hamburger meat
Steak, cooked|2705824|27|0|229|3 oz|85|beef grilled
Turkey, cooked|2706109|28.8|0|139|3 oz|85|breast roasted
Deli turkey|2706215|14.8|0|106|1 slice|28|breast lunch meat
Ham|2705878|19|0|117|1 slice|60|
Bacon|2705885|37.4|0|484|1 thin slice|5|
Salmon, cooked|2706286|25.4|0|274|1 fillet|140|baked grilled fish
Tuna, canned|2706311|19|0|85|3 oz|85|fish
Tilapia, cooked|2706319|25|0|160|1 fillet|90|baked fish
Cod, cooked|2706241|19|0|126|1 fillet|140|baked fish
Shrimp, cooked|2706363|17.2|0|90|3 oz|85|steamed
Tofu|2707435|7.17|0.2|61|3 oz|85|
Edamame|2707436|11.5|5|140|1 cup|160|
Black beans|2707359|8.23|8.1|181|1 cup|185|
Pinto beans|2707371|8.37|8.4|191|1 cup|185|
Chickpeas|2707414|8.23|7.1|211|1 cup|185|garbanzo beans
Lentils|2707423|8.38|7.3|166|1 cup|185|
Hummus|2707402|7.35|5.4|243|1 tablespoon|15|
Greek yogurt, nonfat, plain|2705424|10.3|0|59|1 container|150|
Greek yogurt, whole milk, plain|2705422|8.78|0|94|1 container|150|
Yogurt|2705414|6.67|0.1|94|1 container|113|
Cottage cheese|2705747|11|0|82|1 cup|210|
Cheddar cheese|2705709|23.3|0|409|1 slice|21|
Mozzarella cheese|2705722|23.7|0|296|1 oz|28|
Milk, whole|2705385|3.27|0|61|1 cup|244|
Milk, 2%|2705386|3.36|0|50|1 cup|244|reduced fat
Milk, skim|2705388|3.43|0|34|1 cup|244|fat free nonfat
Almonds|2707485|21|10.9|598|1 oz|28|nuts
Walnuts|2707531|14.6|5.2|730|1 oz|28|nuts
Cashews|2707493|15.3|3|574|1 oz|28|nuts
Peanut butter|2707537|22.2|5|598|1 tablespoon|16|
White rice, cooked|2708408|2.67|0.4|129|1 cup|158|
Brown rice, cooked|2708414|2.43|1|123|1 cup|195|
Quinoa, cooked|2708400|4.38|2.8|120|1 cup|170|
Oatmeal, cooked|2708380|2.18|1.7|76|1 cup|240|oats porridge
Pasta, cooked|2708357|5.76|1.8|157|1 cup|140|spaghetti noodles
White bread|2707598|9.43|2.3|267|1 thin slice|24|
Whole wheat bread|2707709|12.3|6|254|1 thin slice|24|
Toast, white|2707599|10.4|2.5|293|1 thin slice|22|bread
Potato, baked|2709383|1.95|1.5|93|1 medium|285|
Sweet potato|2709697|1.58|3|115|1 small|80|
Corn|2709910|3.26|2|86|1 cup|165|
Broccoli|2709643|2.57|2.4|39|1 cup|90|
Spinach|2709614|2.85|1.6|27|1 cup|25|
Carrots|2709660|0.87|2.9|44|1 cup|120|
Cucumber|2709784|0.62|0.5|16|1 cup|120|
Tomato|2709719|0.82|1.2|20|1 slice|20|
Green beans, cooked|2709852|2.05|3.1|42|1 cup|140|
Pizza, cheese|2708614|11.4|2.3|266|1 piece|119|
Hamburger|2706920|17.5|0.7|288|1 hamburger|145|burger
Beef jerky|2705860|33.2|1.8|410|1 oz|28|
Fried egg|2707156|12.4|0|143|1 egg|50|
Deviled egg|2707181|11.5|0|198|1 egg|30|
Scrambled eggs with cheese|2707212|13.4|0|171|1 egg|60|omelet cheese
Scrambled eggs with meat|2707213|12.7|0|193|1 egg|75|omelet bacon ham sausage
Egg white omelet|2707289|10.7|0|52|1 egg white|33|scrambled
Chicken salad|2706799|13.9|0.4|235|1/2 cup|113|
Egg burrito|2707343|10.9|1.4|249|1 burrito|180|breakfast
Sausage biscuit|2707339|10.7|1.6|372|1 regular|110|breakfast sandwich
Sausage English muffin|2707341|13.5|1.7|300|1 regular|125|breakfast sandwich egg
Egg sandwich on bagel|2707328|12|0.9|251|1 regular|185|breakfast
Rotisserie chicken breast|2705964|28|0|144|1 breast|120|roast
Fried chicken breast|2705973|21.5|0.2|243|1 medium breast|175|
Chicken drumstick, cooked|2706001|27.7|0|172|1 drumstick|50|leg grilled baked roasted
Chicken wings|2706056|23.4|0|257|1 wing|35|buffalo
Fried chicken wings|2706065|19.4|0.2|289|1 wing|55|
Ground chicken, cooked|2706091|27.1|0|201|3 oz|85|
Chicken nuggets|2706096|13.4|1.8|298|1 nugget|16|
Chicken patty, breaded|2706088|14.8|0.3|287|1 patty|75|
Chicken, canned|2706086|25.3|0|185|3 oz|85|
Ground turkey, cooked|2706133|26.9|0|211|3 oz|85|
Turkey bacon|2706135|29.5|0|368|1 slice|11|
Turkey sausage|2706200|19.6|0|193|1 breakfast link|20|chicken links
Roast beef|2705847|29.1|0|206|3 oz|85|
Pot roast|2705848|28.4|0|251|3 oz|85|beef
Beef brisket|2705851|29.4|0|231|3 oz|85|
Sirloin steak|2705832|27.1|0|239|1 regular steak|160|beef
Ribeye steak|2705828|25|0|260|1 regular steak|240|beef
Beef tenderloin|2705841|30.5|0|196|1 regular steak|160|filet mignon steak
Corned beef|2705850|18.2|0|251|3 oz|85|
Short ribs|2705845|18.2|0.3|253|1 rib|70|beef
Pork chop, cooked|2705866|27.5|0|183|1 regular chop|120|
Pork tenderloin|2705877|24.6|0|134|3 oz|85|
Pork roast|2705882|26.6|0|181|3 oz|85|loin
Carnitas|2705864|24.6|0|271|3 oz|85|pork pulled
Pork ribs|2705894|16.2|0.3|254|1 rib|35|
Ground pork, cooked|2705863|26.9|0|299|3 oz|85|
Pork sausage|2706191|18.5|0|325|1 breakfast link|20|breakfast links patty
Italian sausage|2706189|18.2|0|317|1 link|75|
Chorizo|2706179|19.3|0|341|1 link|75|sausage
Bratwurst|2706174|13.7|0|333|1 link|75|sausage
Hot dog, no bun|2706166|11.7|0|310|1 hot dog|57|frank wiener
Hot dog on a bun|2707056|10.8|0.8|296|1 hot dog|102|
Canadian bacon|2705884|28.3|0|146|1 slice|23|ham
Prosciutto|2705879|27.8|0|195|1 thin slice|9.2|ham
Bologna|2706176|10.3|0|281|1 slice|28|
Lamb chop, cooked|2705906|27.4|0|264|1 chop|90|
Ground lamb, cooked|2705907|24.6|0|281|3 oz|85|
Bison, cooked|2705920|25.2|0|178|3 oz|85|buffalo
Venison, cooked|2705914|30|0|149|3 oz|85|deer steak
Duck, cooked|2706138|23.4|0|200|3 oz|85|
Beef liver, cooked|2706153|26.3|0|174|3 oz|85|
Smoked salmon|2706292|18.3|0|117|3 oz|85|lox fish
Salmon, canned|2706291|24.6|0|136|1 standard can|115|fish
Salmon, raw|2706284|20.4|0|188|3 oz|85|sashimi fish
Tuna steak, cooked|2706310|30.3|0|176|1 steak|135|fish
Sardines, canned|2706293|24.6|0|208|1 standard can|75|fish
Trout, cooked|2706303|24.8|0|216|1 fillet|90|baked fish
Halibut, cooked|2706260|20.7|0.3|175|1 fillet|140|fish
Haddock, cooked|2706255|20.3|0|126|1 fillet|140|baked fish
Catfish, cooked|2706236|19.3|0|171|1 fillet|90|grilled fish
Snapper, cooked|2706283|22.8|0.3|185|1 fillet|90|fish
White fish, cooked|2706324|22|0|143|1 fillet|90|baked
Fish sticks|2706231|11|1.5|277|1 stick|20|
Fried fish|2706227|16|0.5|269|1 fillet|90|
Crab, cooked|2706344|17.9|0|83|3 oz|85|
Imitation crab|2706568|7.62|0.5|95|3 oz|85|surimi
Lobster, cooked|2706349|20.9|0|97|3 oz|85|
Scallops, cooked|2706357|15.3|0|108|3 oz|85|grilled
Mussels, cooked|2706350|15.1|0|109|3 oz|85|
Clams, cooked|2706342|18.6|0|109|3 oz|85|steamed
Fried shrimp|2706364|12.3|0.5|218|3 oz|85|
Grilled shrimp|2706362|17.3|0|110|3 oz|85|
Ceviche|2706463|10.5|0.5|63|1 cup|250|fish
Shrimp salad|2706837|10.7|0.4|196|1/2 cup|91|
Black beans with meat|2707366|10.6|7|177|1 cup|260|
Kidney beans|2707383|8.7|8|135|1 cup|180|
Lima beans|2707369|7.25|6.5|165|1 cup|185|
Fava beans|2707367|7.06|5|161|1 cup|185|
Soybeans, cooked|2707388|16.9|5.6|218|1 cup|185|
Baked beans|2707390|4.52|4.4|105|1 cup|260|
Refried beans|2707396|4.98|3.7|90|1 cup|260|frijoles
Black-eyed peas|2707413|7.18|6|166|1 cup|185|
Dal|2707427|8.6|7.5|145|1 cup|240|lentil
Veggie hot dog|2707470|19.6|3.9|233|1 hot dog|70|vegetarian
Natto|2707440|19.4|5.4|211|1 cup|176|
Chicken soup|2707134|3.44|0.8|40|1 cup|245|
Chicken noodle soup|2709149|3.84|0.7|53|1 cup|245|
Lentil soup|2707462|3.82|3.7|60|1 cup|255|
Bean soup|2707453|3.76|4|67|1 cup|255|
Split pea soup|2707459|3.55|3.8|61|1 cup|255|
Miso soup|2707455|2.21|0.6|24|1 cup|245|
Chili with beans|2706375|9.8|3|118|1 cup|255|beef meat
Chili, no beans|2706377|13.3|0.5|139|1 cup|255|beef meat
White chili|2706427|9.92|2.4|95|1 cup|255|chicken
Vegetarian chili|2707411|6.28|6|119|1 cup|255|
Greek yogurt, low fat, plain|2705423|10.2|0|67|1 container|150|
Greek yogurt with fruit, nonfat|2705432|9.21|0.1|83|1 container|150|
Yogurt, whole milk, plain|2705418|3.82|0|78|1 container|170|
Yogurt, nonfat, plain|2705420|4.23|0|50|1 container|170|
Yogurt parfait|2705450|5.25|1.3|104|1 parfait|150|
Cottage cheese, low fat|2705756|11|0|82|1/2 cup|113|
Kefir|2705394|3.59|0|52|1 cup|244|
Milk, 1%|2705387|3.38|0|43|1 cup|244|low fat
Milk, lactose free|2705392|3.27|0|61|1 cup|244|
Oat milk|2705412|0.66|0.5|45|1 cup|244|
Almond milk, unsweetened|2705409|0.55|0|15|1 cup|244|
Soy milk, unsweetened|2705405|3.55|0|38|1 cup|244|
Coconut milk drink|2705413|0.21|0|31|1 cup|244|
Chocolate milk|2705468|2.99|0.7|76|1 cup|248|
Protein shake, ready to drink|2710726|6.59|0.4|61|1 cup|256|drink
Protein powder|2710741|53.6|0|392|1 scoop|44|whey shake mix
Nutrition bar|2708127|22.4|4.7|386|1 bar|34|meal replacement
Feta cheese|2705714|19.7|0|273|1 oz|28|
Swiss cheese|2705735|27|0|393|1 slice|21|
Parmesan cheese, grated|2705728|29.9|0|412|1 tablespoon|6.2|
Provolone cheese|2705733|23.4|0|357|1 slice|21|
American cheese|2705764|16.8|0|340|1 slice|21|
Goat cheese|2705716|21.6|0|364|1 oz|28|
Ricotta cheese|2705750|9.6|0|148|1/2 cup|123|
Monterey Jack cheese|2705720|22.6|0|392|1 slice|21|
Queso fresco|2705745|18.9|0|298|1 oz|28|cheese
Paneer|2705740|15.9|0|299|1 oz|28|cheese
Cream cheese|2705760|5.79|0|343|1 tablespoon|15|
Sour cream|2705614|3.07|0|196|1 tablespoon|15|
Half and half|2705594|3.13|0|131|2 tablespoons|30|cream creamer
Heavy cream|2705597|2.02|0|343|2 tablespoons|30|whipping
Ice cream|2705629|3.57|0.8|221|1 cup|135|
Frozen yogurt|2705452|3|0|127|1 cup|175|
Mixed nuts|2707484|19.6|7.4|610|1 oz|28|
Peanuts, salted|2707515|28|9.4|599|1 oz|28|nuts roasted
Pistachios|2707528|20.2|9.9|576|1 oz|28|nuts
Pecans|2707522|9.96|5.8|750|1 oz|28|nuts
Hazelnuts|2707502|15|9.7|628|1 oz|28|nuts filberts
Macadamia nuts|2707503|7.79|8|716|1 oz|28|
Almond butter|2707533|20.7|9.6|641|1 tablespoon|16|nut
Pumpkin seeds|2707580|29.5|6.4|567|1 oz|28|pepitas
Sunflower seeds|2707583|19.1|11|575|1 oz|28|
Chia seeds|2707590|16.5|34.4|486|1 tablespoon|10.5|
Flax seeds|2707588|18|23.1|545|1 tablespoon|10.5|flaxseed
Trail mix|2707574|10.9|6.4|454|1 oz|28|nuts
Sourdough bread|2707646|10.8|2.2|272|1 slice|31|sour dough
Rye bread|2707755|8.5|5.8|259|1 slice|32|
Multigrain bread|2707777|13.4|7.4|265|1 slice|36|grain
Gluten free bread|2707797|4.31|4.3|248|1 slice|28|
Naan|2707613|11.1|5.2|311|1/4 large naan|44|bread
Pita bread|2707616|9.1|2.2|275|1 medium pita|57|
Bagel|2707684|10.6|1.6|264|1 regular|105|
English muffin|2707698|8.87|3.5|227|1 muffin|58|bread
Croissant|2707678|8.2|2.6|406|1 medium|57|
Corn tortilla|2707823|5.7|6.3|218|1 medium|28|
Flour tortilla|2707824|8.2|3.5|306|1 medium|45|wrap
Whole wheat tortilla|2707825|9.76|9.8|310|1 medium|45|wrap
Hamburger bun|2707657|9.43|2.3|267|1 bun|52|roll
Cornbread|2707811|6.55|1.5|287|1 piece|65|bread
Toast, whole wheat|2707710|13.5|6.6|279|1 slice|33|bread
Pancakes|2708304|7.41|2.1|282|1 medium pancake|50|
Waffle|2708325|8.7|2.5|373|1 medium waffle|75|
French toast|2708335|10.4|1.2|273|1 slice|65|
Fruit muffin|2707830|4.49|1.1|375|1 medium|130|blueberry
Grits|2708363|1.19|0.7|71|1 cup|240|
Oat ring cereal, honey|2708446|8.62|7.6|385|1 cup|40|
Oat ring cereal, plain|2708448|12.4|10.5|374|1 cup|30|
Corn flakes|2708453|6.4|3.5|365|1 cup|30|cereal
Granola|2708461|9.82|7.4|420|1/2 cup|55|cereal
Wheat bran|2708488|15.6|42.8|216|1/4 cup|15|
Oats, dry|2708489|13.2|10.1|379|1/2 cup|40|raw oatmeal rolled
Granola bar|2708101|10.1|5.3|471|1 bar|43|cereal
Couscous, cooked|2708441|3.77|1.4|111|1 cup|160|
Bulgur, cooked|2708438|3.06|4.5|83|1 cup|140|
Barley, cooked|2708361|2.2|3.7|139|1 cup|170|
Whole wheat pasta, cooked|2708358|5.95|3.9|148|1 cup|140|grain spaghetti
Rice noodles, cooked|2708356|1.78|1|107|1 cup|175|
Wild rice, cooked|2708423|3.86|1.7|122|1 cup|164|
Fried rice|2708952|3.84|1.1|174|1 cup|198|
Spanish rice|2709086|2.91|1.1|101|1 cup|243|mexican
Beans and rice|2708990|6.5|3.7|164|1 cup|170|
Macaroni and cheese|2708811|8.68|1.2|223|1 cup|230|mac
Lasagna with meat|2708750|7.45|1.6|139|1 cup|250|beef
Beef taco|2708515|15.5|2.1|249|1 taco|105|
Beef and bean burrito|2708537|11.1|2.5|219|1 burrito|220|
Chicken burrito|2708543|13.7|2|244|1 burrito|220|
Chicken burrito bowl with rice|2708561|12.5|0.2|155|1 bowl|270|
Chicken enchilada|2708568|10|2.3|178|1 enchilada|150|
Chicken quesadilla|2708593|14.4|1.9|287|1 half circle|70|
Cheese quesadilla|2708591|13.4|2|316|1 half circle|60|
Chicken tamale|2708573|7.38|2.4|174|1 tamale|140|
California roll|2708961|2.92|1|94|1 piece|30|sushi
Salmon roll|2708963|6.88|0.7|103|1 piece|30|sushi
Chicken pad thai|2708806|8.13|1.2|154|1 cup|200|
Beef and broccoli|2706738|10.4|1.3|160|1 cup|217|
Chicken curry|2706437|6.48|1.4|107|1 cup|240|
Chicken stew|2706678|9.24|1.3|84|1 cup|255|
Beef stew|2706592|8.76|1.3|107|1 cup|255|
Cream of tomato soup|2709758|1.21|1|70|1 cup|255|
Vegetable soup|2710113|0.84|1|27|1 cup|245|
Broth|2707132|0.89|0|6|1 cup|240|chicken beef bone
Guacamole|2709307|1.95|6.5|155|1 tablespoon|15|avocado
Applesauce, unsweetened|2709217|0.27|1.1|52|1 cup|245|apple
Pear|2709254|0.37|3.1|59|1 fruit|180|
Kiwi|2709239|1.06|3|64|1 fruit|75|
Mango|2709242|0.82|1.6|60|1 cup|165|
Pineapple|2709260|0.46|0.9|60|1 cup|165|
Raspberries|2709281|1.01|6.5|57|1 cup|150|berries
Blackberries|2709273|1.39|5.3|43|1 cup|150|berries
Cherries|2709231|1.04|2.1|71|1 cup|150|
Grapefruit|2709165|0.77|1.6|42|1 half|154|
Clementine|2709164|0.81|1.8|53|1 fruit|85|mandarin tangerine
Cantaloupe|2709226|0.82|0.8|38|1 cup|155|melon
Honeydew|2709241|0.54|0.8|36|1 cup|155|melon
Plum|2709265|0.7|1.4|46|1 fruit|75|
Nectarine|2709245|1.06|1.5|43|1 fruit|140|
Papaya|2709246|0.47|1.7|43|1 cup|165|
Guava|2709238|2.55|5.4|68|1 fruit|55|
Pomegranate|2709267|1.67|4|83|1 cup|175|
Dates|2709203|2.45|8|282|1 date|8|
Prunes|2709211|2.18|7.1|240|1 prune|8|
Raisins|2709212|3.3|4.5|299|1 small box|43|
Dried cranberries|2709202|0.17|5.3|308|1/4 cup|40|
Dragon fruit|2709234|0.68|1.8|68|1 fruit|75|
Apricot|2709221|1.4|2|48|1 apricot|35|
Fig|2709235|0.75|2.9|74|1 fig|50|
Lemon|2709168|1.1|2.8|29|1 fruit|65|
Lime|2709170|0.7|2.8|30|1 fruit|65|
Plantain, cooked|2709558|1.3|1.7|122|1 cup|200|
Cassava, cooked|2709564|1.42|1.9|191|1 cup|160|yuca
Mashed potatoes|2709496|2.15|1.2|114|1 cup|250|
Roasted potatoes|2709402|1.87|1.4|126|1 medium|170|
Boiled potato|2709385|1.87|1.4|126|1 medium|170|
French fries|2709456|2.5|1.8|225|1 cup|60|potato
Hash browns|2709483|1.94|1.6|190|1 cup|160|potato
Potato chips|2709422|6.39|3.1|532|1 small bag|28|
Sweet potato fries|2709711|2.27|6|192|1 cup|60|
Kale|2709599|2.92|4.1|43|1 cup|25|
Romaine lettuce|2709590|0.98|1.8|21|1 cup|35|salad
Lettuce|2709789|0.92|1.3|20|1 cup|35|iceberg salad
Mixed salad greens|2709792|1.31|1.4|21|1 cup|35|lettuce
Arugula|2709791|2.58|1.6|25|1 cup|20|lettuce
Cauliflower, raw|2709777|1.92|2|25|1 cup|110|
Asparagus, raw|2709767|2.2|2.1|20|1 cup|135|
Brussels sprouts, raw|2709772|3.38|3.8|43|1 cup|90|
Zucchini, raw|2709808|1.21|1|17|1 cup|115|squash
Mushrooms|2709793|2.9|1.7|31|1 cup|70|
Onion|2709795|0.86|1.7|38|1 slice|15|
Red bell pepper|2709801|0.9|1.2|31|1 pepper|120|sweet
Green bell pepper|2709800|0.72|0.9|23|1 pepper|120|sweet
Cabbage|2709773|0.96|2.5|31|1 cup|90|
Celery|2709778|0.49|1.6|17|1 stalk|40|
Beets, raw|2709770|1.61|2.8|43|1 cup|135|
Green peas, raw|2709797|5.42|5.7|81|1 cup|145|
Eggplant, raw|2709785|0.98|3|25|1 cup|80|
Radishes|2709803|0.68|1.6|16|1 cup|115|
Artichoke|2709766|2.89|5.7|53|1 whole|125|
Winter squash, raw|2709693|1|0.5|26|1 cup|140|butternut acorn
Collard greens, raw|2709576|3.02|4|32|1 cup|36|
Snow peas|2709806|2.8|2.6|42|1 cup|65|
Okra, cooked|2709944|2.07|3.4|35|1 cup|160|
Coleslaw|2709815|0.94|1.9|117|1 cup|220|
Sauerkraut|2709982|0.9|2.8|40|1 cup|140|
Kimchi|2710077|1.1|1.6|15|1 cup|150|
Pickles|2710078|0.48|1|14|1 spear|40|dill cucumber
Green olives|2710089|1.03|3.3|145|1 olive|4|
Black olives|2710090|0.84|1.6|116|1 olive|5|
Pico de gallo|2709737|0.71|1.1|17|2 tablespoons|30|salsa tomato
Salsa|2709738|1.44|1.8|34|1 tablespoon|16|tomato
Tomato pasta sauce|2709745|1.41|1.8|51|1/2 cup|130|marinara spaghetti
Tomato juice|2709728|0.86|0.4|23|1 cup|248|
Orange juice|2709188|0.77|0.3|47|1 cup|248|oj
Apple juice|2709320|0.09|0.2|48|1 cup|248|
Popcorn|2708232|10.2|11.4|482|1 cup|11|
Tortilla chips|2708202|7.1|5.4|472|1 small bag|28|corn
Pretzels|2708247|10|3.4|384|1 small bag|28|
Crackers|2708132|6.64|2.3|510|1 cracker|3|
Saltine crackers|2708167|9.46|2.8|418|1 cracker|3|
Graham crackers|2708133|6.69|3.4|430|1 large rectangle|15|
Dark chocolate|2710336|5.09|7.2|550|1 regular bar|45|candy
Milk chocolate|2710328|7.65|3.4|535|1 regular bar|45|candy
Chocolate chip cookie|2707909|5.1|2|492|1 medium cookie|30|
Brownie|2707904|4.8|2.1|405|1 medium|50|cookie
Doughnut|2708062|5.52|1.8|426|1 doughnut|75|donut
Cake|2707853|2.84|1|352|1 slice|175|cupcake
Cheesecake|2707861|5.29|0.5|399|1 slice|175|
Butter|2710155|0.85|0|743|1 tablespoon|14|
Olive oil|2710186|0|0|900|1 tablespoon|14|
Mayonnaise|2710204|0.96|0|680|1 tablespoon|13.8|mayo
Ranch dressing|2710212|1.32|0|430|1 tablespoon|15|
Honey|2710281|0.3|0.2|304|1 tablespoon|20|
Jam|2710301|0.37|1.1|278|1 tablespoon|20|jelly
Ketchup|2709733|1.08|0.3|109|1 tablespoon|17|
Mustard|2710085|4.25|4.3|69|1 tablespoon|15|
Coffee, black|2710375|0.12|0|1|1 cup|240|brewed
Latte|2710386|2.81|0|43|1 cup|240|coffee
Cappuccino|2710472|1.71|0|27|1 cup|240|coffee
Tea|2710488|0|0|1|1 cup|240|black
Sugar free gelatin|2710313|0.83|0|20|1 snack cup|95|jello
Tuna salad|2706828|10.1|0.4|194|1/2 cup|119|
Egg salad|2707182|10.3|0|257|1/2 cup|111|
Caesar salad, no dressing|2709591|4|1.8|77|1 cup|79|romaine`;

const stem = (w: string) => w === "greens" ? w : w.replace(/ies$/, "y").replace(/(o|sh|ch)es$/, "$1").replace(/([^s])s$/, "$1");
const SMALL = new Set(["a", "an", "and", "of", "on", "the", "with"]); // left out on both sides
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim().split(" ").filter(Boolean).filter((w) => !SMALL.has(w)).map(stem);
const r3 = (n: number) => Math.round(n * 1000) / 1000;

const FOODS = ROWS.split("\n").map((row) => {
  const [name, id, protein, fiber, kcal, serving, grams, also] = row.split("|");
  const g = Number(grams), nutriments: Record<string, number> = {};
  for (const [k, v] of [["proteins", +protein], ["fiber", +fiber], ["energy-kcal", +kcal]] as const) {
    nutriments[`${k}_100g`] = v; nutriments[`${k}_serving`] = r3((v * g) / 100);
  }
  const product: OffProduct = { code: "", product_name: name, brands: "", serving_size: `${serving}, ${g} g`, serving_quantity: g, quantity: null, nutriments, source: "USDA FoodData Central", fdc_id: +id };
  const main = name.split(/,| with | on /)[0]; // "Scrambled eggs with cheese" is eggs, not cheese
  return { main: words(main), name: words(name), all: [...words(name), ...words(also)], product };
});

/** The whole list, for the tests that check every row. */
export const allCommonFoods = (): OffProduct[] => FOODS.map((f) => f.product);

/** Pure: up to 4 plain foods for typed words. Every word must match; the last may be half typed ("chicken br"). A brand or
 * any word the list doesn't know gives nothing, so "chobani greek yogurt" stays a search for the package. */
export function commonFoods(query: string, max = 4): OffProduct[] {
  const want = words(query);
  if (!want.length) return [];
  const last = want.length - 1;
  const half = (w: string, k: number, x: string) => k === last && w.length >= (last > 0 ? 2 : 3) && x.startsWith(w);
  const whole = FOODS.filter((f) => want.every((w) => f.all.includes(w)));
  // Whole words win: "egg" doesn't offer eggplant. Half-typed words count only while nothing fits whole.
  const found = whole.length ? whole : FOODS.filter((f) => want.every((w, k) => f.all.some((x) => x === w || half(w, k, x))));
  const count = (list: string[]) => want.filter((w, k) => list.some((x) => x === w || (!whole.length && half(w, k, x)))).length;
  const score = (f: (typeof FOODS)[number]) => count(f.main) * 4 + count(f.name) * 4
    + (f.name.join(" ") === want.join(" ") ? 3 : 0);
  return found.map((f) => ({ f, s: score(f) })).sort((a, b) => b.s - a.s).slice(0, max).map((x) => x.f.product);
}
