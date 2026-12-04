#!/usr/bin/env python3
"""Write a cooking method for every recipe in data/recipes.json.

The Mob data carries ingredients, nutrition and dish type but no method, so this
builds one from what the recipe contains: it sorts each ingredient into a role
(protein, grain, veg, aromatic, spice, sauce, herb, finish...), works out the dish
type from the title (traybake, curry, stir-fry, salad...), then writes steps that
name the actual ingredients. Steps are stored as `k` on each recipe.

Re-run any time:  python3 scripts/write_methods.py
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "recipes.json"

OVEN = "200°C (180°C fan)"

# ---------------------------------------------------------------- text helpers
PROPER = {"greek": "Greek", "dijon": "Dijon", "thai": "Thai", "parmesan": "Parmesan", "korean": "Korean",
          "japanese": "Japanese", "chinese": "Chinese", "cajun": "Cajun", "kalamata": "Kalamata",
          "sichuan": "Sichuan", "worcestershire": "Worcestershire", "lebanese": "Lebanese", "italian": "Italian",
          "mexican": "Mexican", "moroccan": "Moroccan", "indian": "Indian", "turkish": "Turkish", "aleppo": "Aleppo",
          "urfa": "Urfa", "kashmiri": "Kashmiri", "manchego": "Manchego", "maris": "Maris", "piper": "Piper",
          "puy": "Puy", "english": "English", "padrón": "Padrón", "shaoxing": "Shaoxing", "madras": "Madras",
          "lurpak": "Lurpak", "brussels": "Brussels", "marmite": "Marmite", "biscoff": "Biscoff", "tabasco": "Tabasco"}


def clean_name(n):
    n = n.replace("⁣", "").replace("’", "'")
    n = re.sub(r"\(.*?\)", "", n)
    n = re.sub(r"\b\d+% fat\b", "", n, flags=re.I)
    n = re.sub(r"\s+", " ", n).strip(" ,")
    words = []
    for w in n.lower().split(" "):
        words.append(PROPER.get(w, w))
    return " ".join(words)


def plural(n):
    """Readable plural for countable items ('garlic clove' -> 'garlic cloves')."""
    if re.search(r"(s|sauce|oil|rice|milk|water|stock|paste|purée|juice|vinegar|yoghurt|cheese|cream|butter|honey|"
                 r"syrup|sugar|salt|pepper|flour|mince|tofu|tempeh|halloumi|feta|parmesan|spinach|kale|broccoli|"
                 r"fish|cod|salmon|tuna|hake|mackerel|bass|bream|chorizo|bacon|ham|coriander|parsley|mint|basil|dill|"
                 r"thyme|rosemary|oregano|sage|tarragon|ginger|garlic|lemongrass|quinoa|couscous|bulgur|"
                 r"freekeh|barley|polenta|pasta|orzo|spaghetti|linguine|gnocchi|noodle|sweetcorn|corn|cabbage|"
                 r"lettuce|rocket|watercress|hummus|pesto|tahini|miso|gochujang|harissa|kimchi|mayonnaise|"
                 r"granola|oats|beef|pork|lamb|chicken|turkey|duck|steak|squash|cauliflower|fennel|celery|"
                 r"cucumber|seaweed|nori|edamame|chilli|paprika|cumin|turmeric|masala|powder|seasoning|spice|"
                 r"mix|leaf|leaves|beansprouts|pak choi|aubergine|courgette|avocado|mango|pineapple|melon)$", n):
        if n.endswith("chilli") or n.endswith("leaf") or n.endswith("aubergine") or n.endswith("courgette") \
                or n.endswith("avocado") or n.endswith("mango") or n.endswith("noodle"):
            pass
        else:
            return n
    if n.endswith("leaf"):
        return n[:-4] + "leaves"
    if n.endswith("chilli"):
        return n + "es"
    if n.endswith("potato") or n.endswith("tomato") or n.endswith("mango"):
        return n + "es"
    if n.endswith("y") and not n.endswith(("ey", "ay", "oy")):
        return n[:-1] + "ies"
    if n.endswith(("sh", "ch")):
        return n + "es"
    return n + "s"


SMALL_COUNTABLE = r"(bean|pea|noodle|breadcrumb|crumb|lentil|almond|peanut|cashew|walnut|pistachio|hazelnut|pecan|seed|olive|caper|prawn|shrimp|tomato|radish|mushroom|grape|berry|chickpea|new potato|baby potato|sprout|flake|pod|oat|raisin|sultana|cornichon|gherkin|chip|crouton|date|apricot|cranberr|pine nut|clove|anchovy|tortilla|wrap|meatball|sausage|bun|bagel|leaf|chilli|shallot|spring onion|onion|carrot|pepper|egg yolk|lime wedge|lemon wedge|cherry|plum|nectarine|peach|fig|thigh|drumstick|wing|chop|fillet|breast|leg|steak|pitta|flatbread|naan|tostada|paratha|roti|cracker|tenderstem|asparagus spear|sugar snap pea|mangetout|baby corn|cucumber)$"


def display(n, q, rl):
    """The name as it reads in a step: 'garlic cloves' for 4, 'green beans' for 200g."""
    n2 = re.sub(r"^fresh ", "", n) if rl in ("herb", "hherb", "aromatic") else n
    if rl == "legume":
        n2 = re.sub(r"^(drained )?(cooked )?", "", n2)
    q = (q or "").strip().lower()
    m = re.match(r"^(\d+(?:\.\d+)?|\.\d+|[½¼¾])", q)
    many = False
    if re.match(r"^\d+\s*x\b", q):
        many = True
    elif m:
        try:
            v = float(m.group(1).replace("½", ".5").replace("¼", ".25").replace("¾", ".75"))
        except ValueError:
            v = 1
        unit = q[m.end():].strip()
        if unit == "" and v > 1:
            many = True
        elif v > 1 and re.match(r"^(thighs?|fillets?|breasts?|legs?|sticks?|heads?|stalks?|pieces?|slices?|rashers?|pods?)\b", unit):
            many = True
        elif re.match(r"^(g|kg|ml|cups?|handfuls?|bunch|pack|bag|tin|can|jar)\b", unit) and re.search(SMALL_COUNTABLE, n2):
            many = True
    if many and not re.search(r"(oil|sauce|paste|purée|powder|milk|stock|water|garlic|ginger|cheese|yoghurt|rice|pasta|tofu|mince|salmon|cod|chicken|tuna|spinach|kale|broccoli|coriander|parsley|mint|basil|dill|pesto|hummus|butter|cream|lettuce|rocket|feta|halloumi)$", n2):
        return plural(n2)
    return n2


def join(xs):
    xs = [x for x in xs if x]
    seen, out = set(), []
    for x in xs:
        if x not in seen:
            seen.add(x); out.append(x)
    if not out:
        return ""
    if len(out) == 1:
        return out[0]
    return ", ".join(out[:-1]) + " and " + out[-1]


def cap(s):
    return s[:1].upper() + s[1:] if s else s


def has(name, *words):
    return any(re.search(r"\b" + w + r"\b", name) for w in words)


# ---------------------------------------------------------------- ingredient roles
STAPLE = r"^(fine |flaky |sea |fine sea |flaky sea |coarse sea |coarse |table )?salt$|^(sea salt|black pepper|ground black pepper|white pepper|ground white pepper|pepper|whole black peppercorns|water|cold water|warm water|boiling water|ice|ice cube|ice cubes)$"
COOK_OIL = r"^(extra virgin )?olive oil$|^(vegetable|neutral|sunflower|rapeseed|coconut|groundnut|light olive|mustard) oil$|^oil$|spray|^ghee$"

PROTEIN_WORDS = [
    ("chicken", r"chicken(?! stock| bouillon| bone broth| sausage| powder| gravy| seasoning| salt| fat)|poussin"),
    ("turkey", r"turkey"),
    ("duck", r"\bduck"),
    ("beefmince", r"beef mince|minced beef|soy mince"),
    ("porkmince", r"pork mince|minced pork"),
    ("lambmince", r"lamb mince|minced lamb"),
    ("tunasteak", r"tuna steak|fresh tuna"),
    ("steak", r"steak(?! seasoning)|bavette|sirloin|ribeye|rump|beef fillet|flank|onglet"),
    ("beef", r"\bbeef(?! stock)|brisket|short rib|beef meatball"),
    ("porkchop", r"pork chop|pork loin|pork steak"),
    ("porkfillet", r"pork fillet|pork tenderloin|tenderloin"),
    ("pork", r"\bpork(?! mince)|pork belly"),
    ("lambchop", r"lamb chop|lamb cutlet|lamb leg steak|lamb steak"),
    ("lamb", r"\blamb(?! mince)|lamb shoulder|lamb leg"),
    ("sausage", r"sausage"),
    ("smokedfish", r"smoked salmon|hot smoked|hot-smoked|smoked mackerel|smoked trout"),
    ("tinnedfish", r"tinned tuna|tuna in|canned tuna|tinned salmon|tinned mackerel|sardine"),
    ("tunasteak", r"tuna steak|fresh tuna"),
    ("salmon", r"salmon|trout"),
    ("whitefish", r"\bcod\b|cod fillet|cod loin|haddock|hake|sea bass|seabass|sea bream|monkfish|white fish|pollock|basa|plaice|fish fillet|mackerel fillet|mackerel"),
    ("prawn", r"prawn(?! crackers)|shrimp|king prawns"),
    ("mussel", r"mussel|clam"),
    ("silken", r"silken tofu"),
    ("tofu", r"tofu"),
    ("tempeh", r"tempeh"),
    ("halloumi", r"halloumi"),
    ("paneer", r"paneer"),
]
CURED = r"chorizo|bacon|pancetta|nduja|'nduja|serrano|jamón|jamon|prosciutto|parma ham|\bham\b|mortadella|salami"

GRAINS = [
    ("rice_cooked", r"(cooked|microwave|microwaveable|microwavable|pouch|leftover|day-old).*\brice\b|\brice\b.*pouch"),
    ("rice", r"\brice\b(?! vinegar| wine| noodle| paper| flour| cake)"),
    ("noodle", r"noodle|udon|soba|ramen|vermicelli|glass noodle|pad thai"),
    ("gnocchi", r"gnocchi"),
    ("orzo", r"\borzo\b|risoni|pastina|ditalini|fregola"),
    ("pasta", r"spaghetti|linguine|penne|rigatoni|orecchiette|fusilli|macaroni|tagliatelle|pappardelle|conchiglie|farfalle|\bpasta\b|lasagne|paccheri|casarecce|mafaldine|bucatini"),
    ("gcouscous", r"giant couscous|pearl couscous|wholewheat giant couscous"),
    ("couscous", r"couscous"),
    ("grain_cooked", r"(cooked|pouch|microwaveable|ready).*(quinoa|grains|spelt|lentil|freekeh|bulgur|barley|farro)|mixed cooked grains"),
    ("quinoa", r"quinoa"),
    ("bulgur", r"bulgur|bulghur"),
    ("freekeh", r"freekeh"),
    ("barley", r"barley|spelt|farro"),
    ("buckwheat", r"buckwheat"),
    ("polenta", r"polenta"),
    ("sweetpot", r"sweet potato"),
    ("chips", r"french fries|oven chips"),
    ("potato", r"potato|maris piper|jersey royal"),
    ("oats", r"\boats?\b|rolled oat|porridge"),
]
LEGUME = r"chickpea|butter bean|cannellini|black bean|kidney bean|borlotti|haricot|white bean|pinto|flageolet|broad bean|refried|baked beans|\bbeans\b(?! sprout)"
LENTIL_DRY = r"(red|green|black|beluga|puy|brown).*lentil|lentils?$|dried .*lentil|split pea"
BREAD = r"bread|sourdough|tortilla(?! chips)|\bwraps?\b|flatbread|pitta|pita|naan|bagel|\bbuns?\b|brioche|ciabatta|baguette|\btoast\b|tostada|taco shell|paratha|\broti\b|\brye\b|crumpet|english muffin|focaccia|wonton wrapper|filo|pastry|lettuce cups"
AROMATIC = r"^(red |white |brown |yellow |spanish )?onion$|onions?$|shallot|garlic(?! powder| granules| purée| paste| salt)|ginger(?! paste| powder|$ground)|lemongrass|leek|^celery|fresh chilli|red chilli|green chilli|bird's eye|scotch bonnet|^chilli$|finger chilli|thai red chilli|fresh jalapeño|^jalapeño$|spring onion|sofrito"
AROMA_PASTE = r"garlic purée|garlic paste|ginger paste|ginger & garlic paste|ginger and garlic paste"
VEG_HARD = r"butternut|squash|pumpkin|carrot|parsnip|beetroot(?! cooked)|celeriac|swede|cauliflower|sweet potato|fennel(?! seed)"
VEG_MED = r"pepper(?!corn| flakes)|courgette|aubergine|mushroom|broccoli|tenderstem|asparagus|green bean|runner bean|fine bean|sugar snap|mangetout|corn on the cob|baby corn|okra|artichoke|brussels|leek|cabbage|hispi|sweetheart|savoy|pak choi|bok choy|tomato(?!.*(purée|paste|ketchup|passata|chopped|tinned|sun-dried|pesto|salsa))|cherry tomato|vine tomato|plum tomato|padrón|radicchio|chicory|tomatillo"
VEG_GREEN = r"spinach|kale|cavolo nero|chard|greens|watercress(?!.*salad)|peas?$|petit pois|frozen peas|edamame|broad bean|sweetcorn|stir-fry vegetable|beansprouts|bean sprouts"
RAW = r"cucumber|lettuce|little gem|baby gem|romaine|iceberg|rocket|salad leaf|salad leaves|mixed leaves|watercress|radish|avocado|mango|apple|pear|pomegranate seed|grapefruit|orange(?! juice)|pineapple|peach|nectarine|watermelon|melon|strawberr|blueberr|raspberr|berries|banana|grape|cherry$|plum$|cherries|kiwi|green salad|celery|red cabbage|white cabbage|beetroot|cooked beetroot|sauerkraut|kimchi|pickle|cornichon|gherkin|pickled|caper|olive(?! oil)|sun-dried tomato|roasted red pepper|jarred red pepper|artichoke|dried apricot|sultana|raisin|dried cranberr|date"
HERB_SOFT = r"coriander(?! seed| ground|$ground)|parsley|mint(?!.*dried)|basil|dill|chive|tarragon|chervil|thai basil|fresh herbs|soft herbs|mixed herb|shiso|lime leaf|makrut"
HERB_HARD = r"thyme|rosemary|sage|bay leaf|curry leaf|curry leaves|oregano(?!.*dried)|lemongrass stalk"
SPICE = r"ground |powder|paprika|cumin|turmeric|garam masala|curry powder|chilli flakes|red pepper flakes|cayenne|five-spice|five spice|za'atar|zaatar|sumac|ras el hanout|baharat|7-spice|seven spice|cinnamon|cardamom|clove$|cloves$|nutmeg|allspice|seed$|seeds$|nigella|dried oregano|dried mint|dried thyme|dried basil|mixed herbs|italian seasoning|seasoning|cajun|piri piri seasoning|jerk|tandoori masala|bagel seasoning|everything seasoning|star anise|peppercorn|msg|saffron|pul biber|aleppo|urfa|togarashi|shichimi|spice mix|garlic granules|garlic powder|onion powder|stock powder|bouillon|tajin|chaat|fenugreek|asafoetida|amchur"
LIQUID = r"stock|broth|coconut milk|coconut cream|chopped tomatoes|tinned tomatoes|plum tomatoes|passata|tomato purée|tomato paste|white wine|red wine|dry white wine|sake|shaoxing|dashi|beer|cider$|vodka"
SAUCE = r"curry paste|harissa|gochujang|miso|soy sauce|\bsoy\b(?! milk)|tamari|fish sauce|oyster sauce|hoisin|sriracha|hot sauce|chipotle|pesto|tahini|peanut butter|almond butter|cashew butter|honey|maple|agave|\bsugar\b|vinegar|mirin|mustard|mayonnaise|mayo|ketchup|worcestershire|sesame oil|chilli oil|chilli crisp|crispy chilli|tamarind|pomegranate molasses|kecap manis|sweet chilli|lime pickle|chutney|nduja|anchov|tapenade|jam|teriyaki|sambal|chilli paste|chilli jam|marmalade|horseradish|lemon juice|lime juice|brine|ponzu|black vinegar|tzatziki|hummus|salsa|peri peri sauce|tikka|tandoori paste|korma|madras|katsu|nutritional yeast|marmite|yuzu|espresso"
DAIRY = r"yoghurt|yogurt|feta|parmesan|cheddar|mozzarella|ricotta|cream cheese|crème fraîche|creme fraiche|\bbutter\b(?! bean)|cottage cheese|blue cheese|goat|manchego|kefir|sour cream|labneh|burrata|skyr|double cream|single cream|cheese|milk$|whole milk|oat milk|almond milk|soya milk|skimmed milk|semi-skimmed"
CRUNCH = r"peanut(?! butter)|cashew(?! butter)|almond(?! butter| milk)|walnut|pistachio|hazelnut|pine nut|pecan|macadamia|mixed nuts|sesame seed|pumpkin seed|sunflower seed|mixed seeds|chia|flax|linseed|poppy|hemp|crispy fried onion|crispy onion|crispy shallot|fried shallot|croutons|granola|prawn crackers|tortilla chips|nori|seaweed|coconut flake|desiccated coconut|toasted coconut"
CITRUS = r"^lemons?$|^limes?$|^oranges?$|lemon wedge|lime wedge|preserved lemon|yuzu|lemon zest|lime zest"
COATING = r"flour|cornflour|cornstarch|panko|breadcrumb|baking powder|bicarbonate|protein powder|cocoa|vanilla|chocolate|egg yolk"


def role(n):
    if re.search(STAPLE, n):
        return "staple"
    if re.search(COOK_OIL, n):
        return "oil"
    if re.search(r"^eggs?$|free-range egg|large egg|medium egg", n):
        return "egg"
    if re.search(r"cottage cheese", n):
        return "dairy"
    if re.search(r"breadcrumb|panko", n):
        return "coating"
    if re.search(r"protein powder|baking powder|bicarbonate|cocoa|vanilla|chocolate|^(plain |self[- ]raising |strong |wholemeal )?flour$|cornflour|cornstarch", n):
        return "coating"
    if re.search(r"egg yolk|tapenade", n):
        return "sauce"
    if re.search(r"sugar snap|mangetout", n):
        return "vmed"
    if re.search(r"garlic|ginger|lemongrass", n) and not re.search(r"powder|granules|purée|paste|salt|ground|pickled|oil", n):
        return "aromatic"
    if re.search(CURED, n):
        return "cured"
    if re.search(r"stock cube|stock pot|bouillon|stock powder|chicken powder|gravy", n):
        return "liquid"
    if re.search(LIQUID, n) and not re.search(r"vinegar", n):
        return "liquid"
    if re.search(AROMA_PASTE, n):
        return "aromapaste"
    if re.search(r"hummus|tzatziki", n):
        return "sauce"
    for key, pat in PROTEIN_WORDS:
        if re.search(pat, n):
            return "protein:" + key
    if re.search(r"(cooked|drained|tinned|jarred|canned|pouch).*lentil|lentil.*(pouch|tin)", n):
        return "legume"
    if re.search(LENTIL_DRY, n) or re.search(r"^lentils$", n):
        return "lentil"
    if re.search(r"tortilla chips|prawn crackers", n):
        return "crunch"
    for key, pat in GRAINS:
        if re.search(pat, n):
            return "grain:" + key
    if re.search(BREAD, n):
        return "bread"
    if re.search(r"edamame|broad bean", n):
        return "vgreen"
    if re.search(LEGUME, n):
        return "legume"
    if re.search(r"seed|nigella", n) and re.search(r"cumin|fennel|coriander|mustard|nigella|caraway|fenugreek|celery seed", n):
        return "spice"
    if re.search(CRUNCH, n):
        return "crunch"
    if re.search(CITRUS, n):
        return "citrus"
    if re.search(r"roasted red pepper|jarred red pepper|sun-dried|pickled|cornichon|gherkin|caper|olive(?! oil)|kimchi|sauerkraut|artichoke", n):
        return "raw"
    if re.search(SPICE, n) and not re.search(r"chilli oil|crispy chilli|chilli crisp", n):
        return "spice"
    if re.search(SAUCE, n):
        return "sauce"
    if re.search(DAIRY, n):
        return "dairy"
    if re.search(AROMATIC, n):
        return "aromatic"
    if re.search(HERB_HARD, n):
        return "hherb"
    if re.search(HERB_SOFT, n):
        return "herb"
    if re.search(RAW, n) and not re.search(r"pak choi", n):
        return "raw"
    if re.search(VEG_GREEN, n):
        return "vgreen"
    if re.search(VEG_HARD, n):
        return "vhard"
    if re.search(VEG_MED, n):
        return "vmed"
    if re.search(COATING, n):
        return "coating"
    return "other"


# ---------------------------------------------------------------- dish type
def dish_type(r, title, roles):
    t = title.lower()
    ty = " ".join(r.get("ty") or []).lower()
    ml = " ".join(r.get("ml") or []).lower()
    pro = [k for k in roles if k.startswith("protein:")]
    if re.search(r"baked oats|overnight oats|\boats\b|porridge|granola(?! .*salad)|smoothie|mousse|date balls|energy balls|protein balls|tiramisu|french toast|yoghurt bowl|chia pudding", t) or \
            (re.search(r"pancake", t) and not re.search(r"duck|spanakopita|chicken|savoury|scallion|spring onion", t)):
        return "sweet"
    if re.search(r"shakshuka|turkish eggs|çılbır|cilbir|cılbır|baked eggs|eggs in purgatory|huevos", t):
        return "eggs_baked"
    if re.search(r"frittata", t):
        return "frittata"
    if re.search(r"omelette", t) and not re.search(r"rice omelette", t):
        return "omelette"
    if re.search(r"scramble", t):
        return "scramble"
    if re.search(r"egg mayo|egg salad", t):
        return "eggmayo"
    if re.search(r"\bsoup\b|\bbroth\b|ramen|\bpho\b|laksa|congee|minestrone|ribollita|pozole|chowder|hot ?pot|tantanmen|green tea with rice|noodle soup", t) and not re.search(r"brothy rice", t):
        return "soup"
    if re.search(r"brothy rice|one[- ]pot.*rice|rice bake|baked rice|biryani|paella|orzotto|risotto|pilaf|pilau|jollof|kedgeree|kitchari|one[- ]pot hainanese|brothy greens", t):
        return "onepot_rice"
    if re.search(r"orzo", t) and re.search(r"one[- ]pan|one[- ]pot|baked|creamy", t) and not re.search(r"salad", t):
        return "onepot_orzo"
    if re.search(r"fried rice|stir[- ]?fry|stir[- ]fried|pad thai|yaki udon|mee goreng|chow mein|lo mein|mapo|three cup|kung pao|wok", t):
        return "stirfry"
    if re.search(r"curry|\bdal\b|dahl|dhal|daal|korma|masala|saag|makhani|butter chicken|tikka masala|vindaloo|rendang|jalfrezi", t) and not re.search(r"salad|skewer|wrap|naan|enchilada|curried|traybake|tray bake|noodles|curry rice|crispy rice", t):
        return "curry"
    if re.search(r"traybake|tray bake|one[- ]tray|sheet[- ]pan|curry traybake", t):
        return "traybake"
    if re.search(r"\bstew\b|chilli con carne|bean chilli|turkey.*chilli|beef chilli|veg chilli|meatball.*chilli|chicken chilli$|chilli$|ragu|ragù|tagine|casserole|cassoulet|braised|braise|puttanesca|fattet|fatteh|caponata|alla norma|stew", t) and not re.search(r"salad|pasta|spaghetti|tacos?|nachos|lentils with pasta", t):
        if re.search(r"puttanesca|ragu|ragù", t) and roles.get("grain:pasta"):
            return "pasta"
        return "stew"
    if re.search(r"meatball|kofta|kofte|keftedes|patties|burger|fishcake|fish cakes?|arayes|fritter|croquette|wonton", t):
        return "formed"
    is_salad = re.search(r"salad|slaw|tabbouleh|panzanella|fattoush|ceviche|poke|remoulade|tonnato|tataki|chopped", t)
    if re.search(r"pasta|spaghetti|linguine|orzo|gnocchi|orecchiette|mac(aroni)? |mac cheese|mac & cheese|penne|rigatoni|fusilli|pastina|fregola|tagliatelle|ditalini|conchiglie|farfalle", t) or "pasta" in ty:
        if is_salad:
            return "pasta_salad"
        if re.search(r"\bbake\b|baked", t):
            return "pasta_bake"
        return "pasta"
    if re.search(r"tacos?|wraps?\b|flatbreads?|sandwich|sando|on toast|toast$|toastie|quesadilla|gyros|burrito|tostadas?|nachos|lettuce cups|bagels?|naan|enchilada|summer rolls|rolls|jacket|loaded|pancakes|pitta|kebab$|melt", t):
        return "build"
    if re.search(r"noodle", t) and not is_salad:
        return "noodles"
    if is_salad:
        return "salad"
    if re.search(r"air[- ]?fry|air[- ]?fried", t) or "airfryer" in ty:
        return "airfryer"
    if re.search(r"roast|roasted|baked|bake\b|parcel|en croûte|en croute|gratin|spatchcock|whole grilled|salt[- ]baked|slow[- ]roast", t):
        return "oven"
    if re.search(r"smash|smoosh|scoop|cottage cheese pot|\bpot\b", t):
        return "smash"
    if roles.get("_saucy") and not re.search(r"salad|bowl", t):
        return "stew"
    if re.search(r"bowl|rice box|lunch ?box|plate|grains|rice$|with rice|with .*rice", t):
        return "bowl"
    return "pan"


# ---------------------------------------------------------------- protein cooking
def p_name(items):
    return join([x["n"] for x in items])


def protein_cook(kind, names, ctx):
    """One or two sentences for cooking the main protein, by kind and dish style."""
    style = ctx["style"]
    if re.search(r"\bcooked\b|leftover|rotisserie", names) and kind not in ("prawn",):
        return f"Shred or slice the {names}."
    if re.search(r"air[- ]?fr", ctx["title"]):
        style = "airfryer"
    t = ctx["title"]
    crispy = has(t, "crispy", "crunchy", "schnitzel", "katsu", "milanese", "breaded", "crusted")
    coated = ctx.get("coating")
    nm = names
    if kind == "chicken":
        if re.search(r"whole chicken|spatchcock|poussin", nm):
            return f"Sit the {nm} in a roasting tin, rub with oil, salt and pepper, and roast at {OVEN} for about 1 hr 15 min (or until the juices run clear when you pierce the thickest part of the thigh). Rest for 15 min before carving."
        if nm.strip() in ("chicken", "whole chicken", "large whole chicken"):
            return f"Sit the {nm} in a roasting tin, rub with oil, salt and pepper, and roast at {OVEN} for about 1 hr 15 min (or until the juices run clear when you pierce the thickest part of the thigh). Rest for 15 min, then carve or tear into pieces."
        if re.search(r"\broast(ed)?\b", t) and "mince" not in nm and style not in ("stirfry", "noodles"):
            style = "oven"
        if "mince" in nm:
            return f"Heat a drizzle of oil in a large frying pan over a high heat. Add the {nm} and cook for 6–8 min, breaking it up with a spoon, until browned and a little crispy at the edges."
        if re.search(r"leg|drumstick|bone-in|wing", nm):
            if style in ("oven", "traybake"):
                return f"Season the {nm} well and roast at {OVEN} for 40–45 min until the skin is crisp and the meat is cooked through."
            return f"Season the {nm} and cook skin-side down in a large ovenproof pan over a medium heat for 10 min until golden, then flip and finish in the oven at {OVEN} for 25–30 min until cooked through."
        if has(t, "poached", "steamed", "poach") or style in ("soup",) or re.search(r"shredded|pulled", t):
            if style == "soup":
                return f"Lower the {nm} into the simmering broth and poach gently for 12–15 min until cooked through. Lift out, shred with two forks and return to the pot."
            return f"Put the {nm} in a pan, cover with cold salted water (or stock), bring to a gentle simmer and poach for 12–15 min until cooked through. Leave to rest, then shred or slice."
        if style == "airfryer":
            return f"Air-fry the {nm} at 200°C for 15–20 min, turning halfway, until golden and cooked through (no pink inside)."
        if style in ("oven", "traybake"):
            return f"Roast the {nm} at {OVEN} for 25–30 min until golden and cooked through."
        if style in ("stirfry", "noodles"):
            return f"Cut the {nm} into bite-sized pieces. Get the wok or a large frying pan really hot with a little oil, add the chicken and stir-fry for 5–6 min until golden and cooked through, then tip onto a plate."
        if crispy and coated:
            return f"Flatten the {nm} to an even thickness, then coat in the {coated}. Shallow-fry in a few tablespoons of oil over a medium-high heat for 3–4 min each side until deep golden and cooked through. Drain on kitchen paper."
        if "breast" in nm:
            return f"Bash the {nm} to an even thickness between two sheets of baking paper. Cook in a hot, lightly oiled frying pan for 4–5 min each side until golden and cooked through, then rest for 5 min and slice."
        return f"Cook the {nm} in a hot, lightly oiled frying pan for 5–6 min each side (skin-side down first if they have skin) until golden and cooked through. Rest for a few minutes, then slice."
    if kind == "turkey":
        if "mince" in nm:
            return f"Brown the {nm} in a hot, lightly oiled pan for 6–8 min, breaking it up as it cooks."
        return f"Cook the {nm} in a hot, lightly oiled pan until golden and cooked through, then slice."
    if kind == "duck":
        return f"Score the skin of the {nm}, season, and roast at {OVEN} for 1 hr 30 min until the skin is crisp and the meat pulls apart. Shred with two forks."
    if kind in ("beefmince", "porkmince", "lambmince"):
        return f"Heat a drizzle of oil in a large pan over a high heat. Add the {nm} and cook for 6–8 min, breaking it up, until browned all over. Spoon off any excess fat."
    if kind == "steak":
        return f"Bring the {nm} to room temperature and season well. Sear in a very hot, lightly oiled pan for 2–3 min each side for medium-rare (longer if you like it more done). Rest for 5 min, then slice against the grain."
    if kind == "beef":
        if "meatball" in nm:
            return f"Brown the {nm} in a hot, lightly oiled pan for 6–8 min, turning, until coloured all over."
        return f"Slice the {nm} thinly and sear in a very hot pan in batches for 1–2 min until browned."
    if kind == "porkchop":
        return f"Season the {nm} and cook in a hot, lightly oiled pan for 4–5 min each side until golden and just cooked through. Rest for 5 min."
    if kind == "porkfillet":
        return f"Season the {nm}, sear all over in a hot ovenproof pan for 4–5 min, then roast at {OVEN} for 15–18 min until just cooked through. Rest for 5 min, then slice."
    if kind == "pork":
        return f"Cook the {nm} in a hot, lightly oiled pan until browned and cooked through."
    if kind == "lambchop":
        return f"Season the {nm} and cook in a hot griddle or frying pan for 3–4 min each side for pink. Rest for 5 min."
    if kind == "lamb":
        if re.search(r"shoulder|leg", nm) and not "steak" in nm:
            return f"Rub the {nm} with oil, salt and pepper, sit it in a roasting tin and slow-roast at 160°C (140°C fan), covered, for 4 hrs until it pulls apart. Rest, then shred."
        return f"Cook the {nm} in a hot, lightly oiled pan until browned."
    if kind == "sausage":
        if style in ("pasta", "stew", "onepot_rice", "soup") or has(t, "crumbled", "crumble"):
            return f"Squeeze the {nm} meat out of the skins and fry in a little oil over a medium-high heat for 6–8 min, breaking it into chunks, until browned."
        return f"Cook the {nm} in a lightly oiled pan over a medium heat for 12–15 min, turning, until browned and cooked through."
    if kind == "smokedfish":
        return f"Flake the {nm} into large pieces, removing any skin."
    if kind == "tinnedfish":
        return f"Drain the {nm} and flake it with a fork."
    if kind == "tunasteak":
        return f"Season the {nm} and sear in a very hot pan for 1–2 min each side so it stays pink in the middle. Rest briefly, then slice."
    if kind == "salmon":
        if re.search(r"\broast(ed)?\b", t):
            style = "oven"
        if style == "airfryer":
            return f"Air-fry the {nm} at 200°C for 8–10 min until just cooked and flaking."
        if style in ("oven", "traybake") or has(t, "baked", "parcel"):
            return f"Roast the {nm} at {OVEN} for 12–15 min until it flakes easily."
        if has(t, "steamed"):
            return f"Steam the {nm} over a pan of simmering water (or on top of the rice for the last 8–10 min) until just cooked."
        if style in ("bowl", "salad") and has(t, "bites", "cubes"):
            return f"Cut the {nm} into bite-sized cubes and fry in a hot, lightly oiled pan for 3–4 min, turning, until golden."
        if "skinless" in nm:
            return f"Pat the {nm} dry and season. Cook in a hot, lightly oiled pan for 3–4 min each side until golden and just cooked through."
        return f"Pat the {nm} dry and season. Cook skin-side down in a hot, lightly oiled pan for 4–5 min until the skin is crisp, then flip for 1–2 min until just cooked."
    if kind == "whitefish":
        if style in ("oven", "traybake") or has(t, "baked", "parcel"):
            return f"Roast the {nm} at {OVEN} for 10–12 min until the flesh is opaque and flakes easily."
        if style == "airfryer":
            return f"Air-fry the {nm} at 200°C for 8–10 min until it flakes easily."
        if has(t, "steamed", "poached"):
            return f"Steam or gently poach the {nm} for 6–8 min until opaque and just flaking."
        if crispy and coated:
            return f"Coat the {nm} in the {coated}, then shallow-fry in a few tablespoons of oil for 3 min each side until golden and cooked through."
        return f"Pat the {nm} dry and season. Cook in a hot, lightly oiled pan for 3–4 min each side until golden and just flaking."
    if kind == "prawn":
        if "cooked" in nm:
            return f"Pat the {nm} dry; they only need warming through at the end."
        return f"Cook the {nm} in a hot pan with a little oil for 2–3 min, turning once, until pink all over. Don't overcook them."
    if kind == "mussel":
        return f"Clean the {nm}, discarding any that stay open when tapped. Add to the pan, cover with a lid and steam for 4–5 min until they open. Throw away any that stay shut."
    if kind == "silken":
        return f"Drain the {nm} carefully and cut into large cubes (it's soft, so handle it gently)."
    if kind in ("tofu",):
        cf = " Toss in the cornflour with a pinch of salt." if coated and "corn" in coated else ""
        if style in ("oven", "traybake"):
            return f"Press the {nm} between kitchen paper, cut into cubes{',' if cf else ' and'} toss with oil and salt{'' if not cf else ', dust with the cornflour'} and roast at {OVEN} for 25 min, turning halfway, until crisp."
        if style == "airfryer":
            return f"Press the {nm}, cut into cubes and air-fry at 200°C for 15–18 min, shaking halfway, until crisp."
        return f"Press the {nm} between kitchen paper to get the water out, then tear or cut into bite-sized pieces.{cf} Fry in a few tablespoons of oil over a medium-high heat for 8–10 min, turning, until golden and crisp all over."
    if kind == "tempeh":
        return f"Slice or crumble the {nm} and fry in a little oil over a medium-high heat for 6–8 min until golden."
    if kind == "halloumi":
        return f"Slice the {nm} and fry in a dry non-stick pan for 2 min each side until golden."
    if kind == "paneer":
        return f"Cube the {nm} and fry in a little oil for 4–5 min, turning, until golden on most sides."
    return f"Cook the {nm} until done."


def egg_cook(t, style):
    if has(t, "jammy", "soft-boiled", "soft boiled", "fudgy", "boiled") or style in ("salad", "bowl", "soup", "smash", "onepot_rice", "pasta_salad") and not has(t, "fried"):
        return "Lower the eggs into a pan of boiling water and cook for 6½ min for jammy yolks, then plunge into cold water. Peel and halve."
    if has(t, "poached"):
        return "Poach the eggs in a pan of barely simmering water for 3 min, then lift out with a slotted spoon."
    if has(t, "scrambled"):
        return "Whisk the eggs with a pinch of salt and scramble gently in a little butter or oil over a low heat until just set."
    return "Fry the eggs in a little oil until the whites are set and crispy at the edges but the yolks are still runny."


# ---------------------------------------------------------------- grains
def grain_cook(kind, nm, style):
    if kind == "rice_cooked":
        if style == "stirfry":
            return f"Break up the {nm} with your fingers so there are no clumps (cold, cooked rice fries best)."
        return f"Heat the {nm} according to the packet."
    if kind == "rice":
        if re.search(r"brown|wholegrain|wild|red", nm):
            return f"Rinse the {nm}, then simmer in plenty of salted water for 25–30 min until tender. Drain and leave to steam in the pan with the lid on."
        if "sushi" in nm or "sticky" in nm or "short grain" in nm:
            return f"Rinse the {nm} until the water runs clear, then cook with 1¼ times its volume of water, covered, for 12 min. Leave to steam off the heat for 10 min."
        return f"Rinse the {nm} until the water runs clear. Put it in a pan with 1½ times its volume of water and a pinch of salt, bring to the boil, cover and cook on the lowest heat for 10–12 min. Leave to steam, lid on, for 5 min, then fluff with a fork."
    if kind == "noodle":
        if style in ("salad", "pasta_salad"):
            return f"Cook the {nm} according to the packet, then drain and rinse under cold water. Toss with a few drops of oil so they don't stick."
        return f"Cook the {nm} according to the packet, then drain."
    if kind == "gnocchi":
        return f"Boil the {nm} in salted water for 2–3 min until they float, then drain (or fry them in a little oil until golden, if you like them crisp)."
    if kind in ("orzo", "pasta"):
        if style == "pasta_salad":
            return f"Cook the {nm} in a big pan of well-salted boiling water until al dente, then drain and rinse under cold water to cool."
        return f"Cook the {nm} in a big pan of well-salted boiling water until al dente. Scoop out a mugful of the cooking water before draining."
    if kind == "gcouscous":
        return f"Simmer the {nm} in salted water (or stock) for 8–10 min until tender, then drain."
    if kind == "couscous":
        return f"Put the {nm} in a bowl with a pinch of salt and a drizzle of oil, pour over just enough boiling water (or stock) to cover by 1cm, then cover and leave for 5–10 min. Fluff up with a fork."
    if kind == "grain_cooked":
        return f"Warm the {nm} according to the packet (or use them at room temperature)."
    if kind == "quinoa":
        return f"Rinse the {nm}, then simmer in twice its volume of salted water for 12–15 min until the water's absorbed and the grains have little tails. Fluff with a fork."
    if kind == "bulgur":
        return f"Cover the {nm} with boiling salted water (or simmer for 10–12 min) until tender, then drain well."
    if kind == "freekeh":
        return f"Rinse the {nm}, then simmer in salted water for 15–20 min until tender. Drain."
    if kind == "barley":
        return f"Simmer the {nm} in salted water for 25–30 min until tender but still chewy. Drain."
    if kind == "buckwheat":
        return f"Toast the {nm} in a dry pan for 2 min, then simmer in salted water for 10–12 min until tender. Drain."
    if kind == "polenta":
        return f"Bring a pan of salted water (or stock) to the boil and whisk in the {nm} in a steady stream. Cook, stirring, for 5 min (quick-cook) until thick and smooth, then stir in a knob of butter."
    if kind == "sweetpot":
        if style in ("build",) and "jacket" in nm:
            return f"Bake the {nm} at {OVEN} for 45–50 min until soft."
        return f"Cut the {nm} into chunks, toss with oil and salt and roast at {OVEN} for 25–30 min until soft inside and caramelised at the edges."
    if kind == "chips":
        return f"Cook the {nm} in the oven or air fryer according to the packet until crisp."
    if kind == "potato":
        if re.search(r"baking|jacket", nm) and style not in ("oven", "traybake"):
            return f"Prick the {nm} and bake at {OVEN} for 1 hr until crisp outside and fluffy inside."
        if style in ("oven", "traybake"):
            return f"Halve the {nm} (quarter any big ones), toss with oil and salt and roast at {OVEN} for 35–40 min, shaking once, until golden and crisp."
        return f"Boil the {nm} in salted water for 15–20 min until tender to the point of a knife. Drain and leave to steam dry."
    if kind == "oats":
        return f"Simmer the {nm} with the milk for 4–5 min, stirring, until creamy."
    return ""


def veg_style(n, style):
    """How to cook a non-raw veg for salads, bowls and plain plates."""
    if style in ("salad", "build", "pasta_salad") and re.search(r"kale|cavolo nero|cabbage|hispi|sweetheart|savoy", n):
        return "shred"
    if style in ("salad", "build", "pasta_salad") and re.search(r"spinach|watercress", n):
        return "raw"
    if style in ("salad", "build", "pasta_salad", "bowl") and re.search(r"chicory|radicchio|fennel|tomatillo", n):
        return "slice"
    if re.search(r"broccoli|tenderstem|green bean|runner bean|fine bean|asparagus|sugar snap|mangetout|peas?$|petit pois|edamame|broad bean", n):
        return "blanch"
    if re.search(r"spinach|kale|cavolo nero|chard|pak choi|bok choy|greens|cabbage|hispi|sweetheart|savoy|leek", n):
        return "wilt"
    if re.search(r"corn on the cob|sweetcorn|baby corn|padrón|tomatillo", n):
        return "char"
    if re.search(r"cherry tomato|vine tomato|plum tomato|^tomato|tomatoes", n):
        return "rawtom"
    if re.search(r"beansprout", n):
        return "raw"
    return "roast"


# ---------------------------------------------------------------- the writer
def rs(p, x):
    return re.search(p, x, re.I)


def build(r):
    title = r["t"]
    t = title.lower()
    items = []
    for x in r["i"]:
        n = clean_name(x[1])
        if not n:
            continue
        rl = role(n.lower())
        if rl in ("vmed", "raw") and re.search(r"tomato", n, re.I) and re.search(r"\b(can|tin|tins|cans|jar)\b", (x[0] or "").lower()):
            rl = "liquid"
        serve_ = bool(len(x) > 2 and x[2])
        dn = display(n, x[0], rl)
        dup = next((it for it in items if it["serve"] == serve_ and it["role"] == rl and (it["n"] == dn or plural(it["n"]) == dn or it["n"] == plural(dn) or re.sub("^fresh ", "", it["n"]) == re.sub("^fresh ", "", dn))), None)
        if dup:
            continue
        items.append({"n": dn, "q": x[0], "serve": serve_, "role": rl})

    serve = [x for x in items if x["serve"]]
    main = [x for x in items if not x["serve"]]
    by = {}
    for x in main:
        by.setdefault(x["role"], []).append(x)
    roles = {k: True for k in by}
    if any(re.search(r"coconut milk|chopped tomatoes|tinned tomatoes|passata|stock|cherry tomatoes", x["n"], re.I) and x["role"] == "liquid" for x in main):
        roles["_saucy"] = True
    style = dish_type(r, title, roles)

    def take(*keys):
        out = []
        for k in keys:
            out += by.pop(k, [])
        return out

    def names(xs, pl=True):
        return join([(plural(x["n"]) if pl and re.match(r"^\d+(\.\d+)?$|^\d+ x|^[½¼¾]", x["q"].strip()) and not re.match(r"^1(\.0)?$", x["q"].strip()) else x["n"]) for x in xs])

    proteins = []
    for k in list(by):
        if k.startswith("protein:"):
            proteins.append((k.split(":")[1], by.pop(k)))
    cured = take("cured")
    eggs = take("egg")
    grains = []
    for k in list(by):
        if k.startswith("grain:"):
            grains.append((k.split(":")[1], by.pop(k)))
    legumes = take("legume")
    lentils = take("lentil")
    bread = take("bread")
    arom = take("aromatic")
    apaste = take("aromapaste")
    vhard = take("vhard")
    vmed = take("vmed")
    vgreen = take("vgreen")
    raw = take("raw")
    herbs = take("herb")
    hherbs = take("hherb")
    spices = take("spice")
    liquids = take("liquid")
    sauces = take("sauce")
    dairy = take("dairy")
    crunch = take("crunch")
    citrus = take("citrus")
    coating = take("coating")
    oils = take("oil")
    other = take("other")
    raw += other
    take("staple")

    flours = [c["n"] for c in coating if rs(r"flour|cornstarch", c["n"])]
    crumbs = [c["n"] for c in coating if rs(r"panko|breadcrumb", c["n"])]
    crispy_t = has(t, "crispy", "crunchy", "schnitzel", "katsu", "milanese", "breaded", "crusted", "fried", "parm", "parmesan", "cornflake", "popcorn", "nuggets", "goujons", "tempura")
    coat_names = ""
    if style not in ("formed", "sweet") and crispy_t and (crumbs or flours):
        seq = []
        if flours:
            seq.append(join(flours))
        if eggs and crumbs:
            seq.append("beaten egg")
        if crumbs:
            seq.append(join(crumbs))
        coat_names = ", then ".join(seq) if len(seq) > 1 else seq[0]
        if eggs and crumbs:
            eggs = []
        coating = [c for c in coating if c["n"] not in flours + crumbs]
        crumbs = []
    crumb_top = crumbs if style not in ("formed", "sweet", "pasta_bake") else []
    ctx = {"style": style, "title": t, "coating": coat_names}
    steps = []
    oven = style in ("oven", "traybake", "pasta_bake", "frittata") or any(k in ("sweetpot", "potato") and style not in ("soup", "stew", "curry", "onepot_rice") and not rs(r"canned|tinned", names(v)) for k, v in grains)

    # ---------- shared phrases
    def prep_phrase(include_veg=True):
        bits = []
        on = [a["n"] for a in arom if rs(r"onion|shallot|leek|sofrito", a["n"]) and "spring onion" not in a["n"]]
        if on:
            bits.append(f"finely slice the {join([plural(o) if not o.endswith('s') else o for o in on]) if len(on) > 1 else on[0]}")
        gg = [a["n"] for a in arom if rs(r"garlic|ginger|lemongrass", a["n"])]
        if gg:
            bits.append(f"grate or finely chop the {join(gg)}")
        ch = [a["n"] for a in arom if rs(r"chilli|scotch bonnet|jalapeño|bird's eye", a["n"])]
        if ch:
            bits.append(f"finely chop the {join(ch)} (deseed for less heat)")
        so = [a["n"] for a in arom if "spring onion" in a["n"]]
        if so:
            bits.append("thinly slice the spring onions")
        ce = [a["n"] for a in arom if a["n"].startswith("celery")]
        if ce:
            bits.append("chop the celery")
        if include_veg:
            vv = [v["n"] for v in vhard + vmed if not rs(r"tomato|cabbage|hispi|sweetheart|savoy|kale|chicory|radicchio|fennel|spinach|pak choi|bok choy|broccoli|tenderstem|green bean|sugar snap|mangetout|asparagus|corn", v["n"]) or (style in ("stirfry", "noodles", "curry", "stew", "soup") and not rs(r"tomato|spinach", v["n"]))]
            if vv:
                bits.append(f"cut the {join(vv)} into bite-sized pieces")
        return bits

    def sauce_phrase(xs, what="dressing", extra_citrus=True, how="Whisk together"):
        oil = [x["n"] for x in xs if x["n"].startswith("a good glug")]
        parts = [x["n"] for x in xs if not x["n"].startswith("a good glug")]
        juice = [re.sub(r"s$", "", c["n"]) for c in citrus if not rs(r"wedge|preserved|zest", c["n"])]
        if not parts and not juice:
            return ""
        bits = parts + ([join(juice) + " juice"] if extra_citrus and juice else []) + oil
        txt = f"{how} the {join(bits)}"
        if any(rs(r"tahini|peanut butter|almond butter|cashew butter", p) for p in parts):
            txt += ", loosening with a splash of water until pourable"
        return txt + f", then season with a pinch of salt to make the {what}."

    def finish_phrase(extra=None, verb="Finish with", plain="Divide between plates and serve."):
        bits = []
        if herbs:
            bits.append("the " + join([h["n"] for h in herbs]) + (" leaves" if len(herbs) == 1 and rs(r"coriander|parsley|mint|basil", herbs[0]["n"]) and not herbs[0]["n"].endswith("s") else ""))
        if dairy_finish:
            bits.append(join(dairy_finish))
        if crunch:
            bits.append("the " + join([c["n"] for c in crunch]))
        if crumb_top:
            bits.append("the crispy " + join(crumb_top))
        if extra:
            bits += extra
        sv = [x["n"] for x in serve]
        s = ""
        if bits:
            s = f"{verb} " + join(bits) + "."
        else:
            s = plain
        cit = [c["n"] for c in citrus if c not in used_citrus]
        if cit:
            s += f" Squeeze over a little {join([c.rstrip('s') for c in cit])} juice."
        if sv:
            s += f" Serve with {join(sv)}."
        return s.strip()

    def toast_crunch():
        tc = [c["n"] for c in crunch if rs(r"seed|nut|almond|cashew|walnut|pistachio|hazelnut|pecan|peanut", c["n"]) and not rs(r"roasted|toasted|salted|crispy|fried", c["n"])]
        out = ""
        if crumb_top:
            out = f"Fry the {join(crumb_top)} in a little oil with a pinch of salt for 3–4 min, stirring, until golden and crisp. "
        if tc:
            nuts = any(rs(r"nut|almond|cashew|walnut|pistachio|hazelnut|pecan|peanut", x) for x in tc)
            return out + f"Toast the {join(tc)} in a dry pan for 2–3 min until golden{', then roughly chop' if nuts else ''}."
        return out.strip()

    used_citrus = []
    # dairy roles: finish (crumbled/grated) vs sauce (yoghurt, cream etc)
    dairy_finish, dairy_sauce, dairy_cook = [], [], []
    for d in dairy:
        n = d["n"]
        if rs(r"feta|parmesan|blue cheese|goat|manchego|ricotta|burrata|cheddar|mozzarella", n):
            verb = "crumbled " if rs(r"feta|goat|blue", n) else "grated " if rs(r"parmesan|cheddar|manchego", n) else "torn " if rs(r"burrata|mozzarella", n) else ""
            dairy_finish.append(verb + n)
        elif rs(r"butter", n):
            dairy_cook.append(d)
        else:
            dairy_sauce.append(d)

    # Pastes and seasonings for the protein vs the sauce
    glaze_words = r"harissa|gochujang|miso|curry paste|tandoori|tikka|chipotle|jerk|piri|honey|maple|soy|tamari|hoisin|oyster|teriyaki|pomegranate molasses|kecap|sriracha|hot honey|nduja|marmalade|jam|sweet chilli|korma|madras|katsu"
    marinade = []
    sauce_rest = []
    for s in sauces:
        if rs(glaze_words, s["n"]) and len(marinade) < 3:
            marinade.append(s)
        else:
            sauce_rest.append(s)

    creamy = [x for x in sauce_rest + dairy_sauce if rs(r"mayo|yoghurt|yogurt|sour cream|crème|tahini", x["n"])]
    if creamy:
        hot = [m for m in marinade if rs(r"sriracha|hot sauce|chipotle|gochujang|sweet chilli|harissa", m["n"])]
        if hot and len(marinade) > len(hot):
            marinade = [m for m in marinade if m not in hot]
            sauce_rest = hot + sauce_rest
    pro_items = [x for _, xs in proteins for x in xs]
    pro_kind = proteins[0][0] if proteins else None
    pro_nm = names(pro_items, pl=False) if proteins else ""
    if pro_kind in ("smokedfish", "tinnedfish", "silken") or rs(r"\bcooked\b|leftover|rotisserie", pro_nm):
        needs_cook = False
    else:
        needs_cook = bool(proteins)

    yog_marinade = [d for d in dairy_sauce if rs(r"yoghurt|yogurt|kefir", d["n"])] if rs(r"tandoori|tikka|shawarma|yoghurt|yogurt|souvlaki|kebab|gyros|marinated", t) else []

    def marinade_step(spice_list, paste_list, extra_dairy=None, target=None):
        target = target or pro_nm
        bits = [x["n"] for x in (extra_dairy or [])] + [x["n"] for x in paste_list] + [x["n"] for x in spice_list]
        if apaste:
            bits += [a["n"] for a in apaste]
        if not bits:
            return f"Season the {target} with salt, pepper and a drizzle of oil."
        return f"Mix the {join(bits)} with a drizzle of oil and a good pinch of salt. Add the {target} and turn to coat (if you've time, leave it for 15 min or overnight in the fridge)."

    # ==================================================== templates
    if style == "sweet":
        allx = [x["n"] for x in main if x["role"] not in ("staple", "oil")]
        topp = [x["n"] for x in serve] + [x["n"] for x in raw if not rs(r"frozen", x["n"]) and rs(r"berr|banana|apple|pear|mango|fruit|cherr|strawberr|date|raisin|sultana|cranberr|apricot|plum|peach|grape", x["n"])] + [c["n"] for c in crunch]
        core = [n for n in allx if n not in topp]
        if rs(r"baked oats", t):
            steps = [f"Heat the oven to 180°C (160°C fan).",
                     f"Blitz or mix the {join(core)} together until smooth, then pour into a small baking dish (or two ramekins).",
                     "Bake for 20–25 min until risen and just set in the middle, with a slight wobble.",
                     f"Leave to cool for 5 min, then top with {join(topp) if topp else 'a dollop of yoghurt'}."]
        elif rs(r"overnight", t):
            steps = [f"Stir together the {join(core)} in a jar or bowl until well combined.",
                     "Cover and chill overnight (or for at least 4 hrs) so the oats soften.",
                     f"In the morning, loosen with a splash of milk if needed and top with {join(topp) if topp else 'fruit'}."]
        elif rs(r"pancake", t):
            steps = [f"Blitz the {join(core)} in a blender (or whisk well) to a smooth, thick batter. Leave it to sit for 5 min.",
                     "Heat a non-stick frying pan over a medium heat and lightly oil it. Add 2–3 tbsp of batter per pancake and cook for 1–2 min until bubbles appear on the surface, then flip and cook for 1 min more.",
                     "Keep the pancakes warm in a low oven while you cook the rest.",
                     f"Stack them up and serve with {join(topp) if topp else 'yoghurt and fruit'}."]
        elif rs(r"granola", t):
            steps = [f"Heat the oven to 160°C (140°C fan) and line a baking tray.",
                     f"Mix the {join(core)} together until everything is coated, then spread out in a thin, even layer.",
                     "Bake for 20–25 min, stirring halfway, until golden and toasty (or air-fry at 160°C for 10–12 min, shaking often).",
                     "Leave to cool completely on the tray; it crisps up as it cools. Store in an airtight jar."]
        elif rs(r"mousse|tiramisu", t):
            steps = [f"Blitz the {join(core)} in a blender until completely smooth.",
                     "Spoon into glasses or small bowls and chill for at least 30 min to firm up.",
                     f"Top with {join(topp) if topp else 'a little grated chocolate'} just before serving."]
        elif rs(r"balls", t):
            steps = [f"Blitz the {join(core)} in a food processor until it comes together into a sticky dough.",
                     "Roll into walnut-sized balls with damp hands.",
                     f"{'Roll in the ' + join(topp) + ', then c' if topp else 'C'}hill for 30 min to firm up. They keep in the fridge for a week."]
        elif rs(r"smoothie", t):
            steps = [f"Blitz the {join(core)} in a blender until thick and smooth, adding a splash more liquid only if it won't blend.",
                     f"Spoon into bowls and top with {join(topp) if topp else 'fruit and seeds'}."]
        elif rs(r"french toast", t):
            steps = [f"Whisk together the {join([n for n in core if not rs(BREAD, n)])} in a shallow dish.",
                     f"Soak the {join([n for n in core if rs(BREAD, n)]) or 'bread'} in the mixture for 30 seconds each side.",
                     "Cook in a buttered non-stick pan over a medium heat for 2–3 min each side until golden.",
                     f"Serve with {join(topp) if topp else 'fruit and yoghurt'}."]
        elif rs(r"porridge|oats", t):
            steps = [f"Put the {join(core)} in a pan and bring to a gentle simmer.",
                     "Cook for 4–5 min, stirring often, until thick and creamy. Add a splash more milk if it gets too thick.",
                     f"Spoon into bowls and top with {join(topp) if topp else 'fruit'}."]
        else:
            steps = [f"Mix together the {join(core)}.",
                     f"Spoon into bowls and top with {join(topp) if topp else 'fruit and seeds'}."]
        return steps

    prep = prep_phrase()
    first = []
    if oven:
        first.append(f"Heat the oven to {OVEN}.")

    if style in ("eggs_baked",):
        base = [x["n"] for x in liquids + vhard + vmed + vgreen + legumes]
        if rs(r"turkish|çılbır|cilbir|cılbır", t):
            yo = [d["n"] for d in dairy_sauce] or ["yoghurt"]
            butt = [d["n"] for d in dairy_cook] or ["butter"]
            steps = [cap(join(prep)) + "." if prep else "",
                     f"Mix the {join(yo)} with {('the ' + join([a['n'] for a in arom if 'garlic' in a['n']])) if any('garlic' in a['n'] for a in arom) else 'a little grated garlic'} and a pinch of salt, then spread over two plates.",
                     (f"Cook the {join([x['n'] for x in legumes + lentils + vgreen + vmed])} with a little oil and seasoning until warmed through, then spoon over the yoghurt." if legumes or lentils or vgreen or vmed else ""),
                     "Poach the eggs in a pan of barely simmering water for 3 min, then lift out with a slotted spoon and sit them on top.",
                     f"Melt the {join(butt)} in a small pan with the {join([s['n'] for s in spices]) or 'chilli flakes'} until sizzling, then spoon over the eggs.",
                     finish_phrase()]
        else:
            steps = [cap(join(prep)) + "." if prep else "",
                     f"Heat a drizzle of oil in a large frying pan over a medium heat. Add the {join([a['n'] for a in arom if not 'spring' in a['n']]) or 'onion'} and cook for 8 min until soft.",
                     (f"Stir in the {join([s['n'] for s in spices + marinade])} and cook for 1 min until fragrant." if spices or marinade else ""),
                     f"Add the {join(base)}{' and a splash of water' if not liquids else ''}, season, and simmer for 10 min until thickened.",
                     "Make little wells in the sauce and crack an egg into each. Cover with a lid and cook over a low heat for 6–8 min until the whites are set but the yolks are still runny.",
                     finish_phrase()]
        return [s for s in steps if s]

    if style in ("frittata", "omelette", "scramble"):
        fill = [x["n"] for x in vhard + vmed + vgreen + pro_items + cured + legumes]
        if style == "frittata":
            steps = [f"Heat the grill to high.",
                     cap(join(prep)) + "." if prep else "",
                     f"Whisk the eggs with {join(dairy_finish + [d['n'] for d in dairy_sauce]) or 'a pinch of salt'}, {join([h['n'] for h in herbs]) + ', ' if herbs else ''}salt and pepper.",
                     f"Cook the {join(fill)} in a little oil in an ovenproof frying pan for 5–6 min until softened." if fill else "",
                     "Pour in the egg mixture and cook over a medium-low heat for 5 min until the edges are set, then slide under the grill for 3–5 min until puffed and just set in the middle.",
                     f"Leave to cool for a few minutes, then cut into wedges.{(' Toss the ' + join([x['n'] for x in raw]) + ' with a little oil, lemon and salt and serve alongside.') if raw else ''} {finish_phrase(verb='Serve with') if serve else ''}".strip()]
            herbs.clear()
            return [s for s in steps if s]
        if style == "omelette":
            steps = [cap(join(prep)) + "." if prep else "",
                     f"Whisk the eggs with a pinch of salt and pepper.",
                     f"Cook the {join(fill)} in a little oil until softened, then set aside." if fill else "",
                     "Heat a little oil or butter in a non-stick frying pan over a medium heat. Pour in the eggs and swirl, pulling the edges into the middle as they set, for 2–3 min.",
                     f"While the top is still a little soft, spoon the filling over one half{' with the ' + join(dairy_finish) if dairy_finish else ''}, fold over and slide onto a plate.",
                     finish_phrase()]
            dairy_finish.clear()
            return [s for s in steps if s]
        steps = [cap(join(prep)) + "." if prep else "",
                 f"Heat a little oil in a frying pan over a medium heat and cook the {join([a['n'] for a in arom] + fill)} for 3–4 min." if (arom or fill) else "",
                 (f"Crumble in the {pro_nm}" if pro_kind in ("tofu", "silken") else "Add the beaten eggs") + f"{' with the ' + join([s['n'] for s in spices + marinade]) if spices or marinade else ''} and stir gently for 2–3 min until {'heated through and golden in places' if pro_kind in ('tofu', 'silken') else 'just set and still soft'}.",
                 finish_phrase(verb="Pile onto plates with")]
        return [s for s in steps if s]

    if style == "eggmayo":
        mix = [x["n"] for x in sauces + dairy_sauce + spices + herbs + raw]
        steps = ["Lower the eggs into boiling water and cook for 9 min, then cool in cold water and peel.",
                 f"Roughly chop the eggs and mix with the {join(mix)}. Season to taste with salt and pepper.",
                 f"{'Toast the ' + join([b['n'] for b in bread]) + ' and pile the egg mayo on top' if bread else 'Pile into bowls'}. {finish_phrase(verb='Finish with') if serve or crunch else ''}".strip()]
        herbs.clear()
        return steps

    # --------------------------------------------- one-pot and saucy dishes
    if style in ("curry", "stew", "soup", "onepot_rice", "onepot_orzo"):
        quick = pro_kind in ("whitefish", "salmon", "prawn", "mussel", "tofu", "silken", "paneer", "halloumi", "smokedfish", "tinnedfish", "tunasteak")
        if prep:
            steps.append(cap(join(prep)) + ".")
        brown = None
        if cured:
            steps.append(f"Fry the {names(cured, False)} in a large, deep pan over a medium heat for 3–4 min until it releases its oil{' and turns crisp' if rs('bacon|pancetta', names(cured, False)) else ''}.")
        if proteins and not quick and pro_kind not in ("beefmince", "porkmince", "lambmince", "sausage", "turkey"):
            if style == "soup" and pro_kind == "chicken" and not rs(r"thigh|leg", pro_nm):
                brown = None
            else:
                spice_txt = ","
                steps.append(f"Season the {pro_nm}{spice_txt} then brown in a little oil in a large, deep pan over a medium-high heat for 4–5 min until golden. Lift onto a plate.")
                brown = "back"
        if proteins and pro_kind in ("beefmince", "porkmince", "lambmince", "sausage") or (pro_kind == "turkey" and "mince" in pro_nm):
            steps.append(protein_cook(pro_kind, pro_nm, ctx))
            brown = "in"
        aro_main = [a["n"] for a in arom if "spring onion" not in a["n"]]
        hard_in = [v["n"] for v in vhard] + [v["n"] for v in vmed if rs(r"pepper|carrot|celery|mushroom|aubergine|leek|fennel", v["n"])]
        pot_in = [x["n"] for k, xs in grains if k in ("potato", "sweetpot") for x in xs]
        grains = [(k, xs) for k, xs in grains if k not in ("potato", "sweetpot")]
        fresh_tom = [v["n"] for v in vmed if rs(r"tomato", v["n"]) and not rs(r"cherry", v["n"])]
        vmed = [v for v in vmed if v["n"] not in fresh_tom]
        onionish = any(rs(r"onion|shallot|leek|sofrito|celery", a) for a in aro_main) or hard_in
        if aro_main or hard_in:
            if onionish:
                steps.append(f"{'In the same pan, s' if brown or cured else 'Heat a drizzle of oil in a large, deep pan and s'}often the {join(aro_main + hard_in)} over a medium heat for 8–10 min, stirring now and then, until soft and golden.")
            else:
                steps.append(f"{'In the same pan, f' if brown or cured else 'Heat a drizzle of oil in a large, deep pan and f'}ry the {join(aro_main)} for 1–2 min until fragrant.")
        cookin = [s["n"] for s in spices] + [a["n"] for a in apaste] + [h["n"] for h in hherbs] + [m["n"] for m in marinade] + [x["n"] for x in sauce_rest if rs(r"tomato|purée|paste|anchov|nduja|tamarind|chutney|mustard|sugar", x["n"])]
        late_sauce = [x for x in sauce_rest if x["n"] not in cookin]
        if cookin:
            steps.append(f"Stir in the {join(cookin)} and cook for 1–2 min until fragrant.")
        if fresh_tom:
            steps.append(f"Add the {join(fresh_tom)} (roughly chopped) and cook for 5 min, stirring, until they start to break down.")
        rice_items = [x for k, xs in grains if k in ("rice", "orzo") for x in xs]
        if style in ("onepot_rice", "onepot_orzo") and rice_items:
            liq = [l["n"] for l in liquids] or ["stock or water"]
            leg = [l["n"] for l in legumes + lentils]
            put = "Nestle the browned " + pro_nm + " back in, then cover" if brown == "back" else "Cover"
            tt = "15–18" if style == "onepot_rice" else "10–12"
            add_fish = f" Sit the {pro_nm} on top for the last 6–8 min so it steams through." if quick and proteins and needs_cook else ""
            steps.append(f"Tip in the {names(rice_items, False)}{' and ' + join(leg) if leg else ''} and stir to coat in the oil. Pour in the {join(liq)}{' (keep it loose and brothy, adding extra water if needed)' if 'brothy' in t else ''}, season and bring to the boil. {put} and simmer gently for {tt} min until the {('rice' if style == 'onepot_rice' else 'orzo')} is tender.{add_fish}")
            green_in = [v["n"] for v in vgreen] + [v["n"] for v in vmed if v["n"] not in hard_in]
            if green_in:
                steps.append(f"Stir through the {join(green_in)} for the last 3–4 min.")
            if dairy_sauce and not yog_marinade:
                pass
            steps.append("Take off the heat and leave to sit with the lid on for 5 min.")
        else:
            liq = [l["n"] for l in liquids]
            leg = [l["n"] for l in legumes]
            lent = [l["n"] for l in lentils]
            slow = brown == "back" and pro_kind in ("chicken", "beef", "lamb", "pork", "duck")
            sim = "40–45" if pro_kind in ("beef", "lamb", "pork") else ("25–30" if lent or slow or pot_in or (brown == "in" and style != "soup") else "15–20")
            back = f"Return the {pro_nm}, " if brown == "back" else ""
            what = "the " + join(liq + leg + lent + pot_in) if (liq or leg or lent or pot_in) else "a splash of water"
            if pot_in:
                what = what.replace(join(pot_in), join(pot_in) + " (cut into chunks)") if len(pot_in) else what
            if style == "soup" and not any("stock" in l or "broth" in l or "dashi" in l for l in liq):
                what = ("the " + join(liq + leg + lent + pot_in) + " and about 1 litre of water") if (liq or leg or lent or pot_in) else "about 1 litre of water"
            if pot_in and not liq and style != "soup":
                what += " with enough water to come halfway up"
            raw_chicken_soup = style == "soup" and pro_kind == "chicken" and brown is None and needs_cook
            if lent:
                until = "the lentils are soft"
            elif back:
                until = f"the {pro_nm} {'are' if pro_nm.endswith('s') else 'is'} cooked through" + ("" if style == "soup" else " and the sauce has thickened")
            elif pot_in:
                until = f"the {join(pot_in)} {'are' if join(pot_in).endswith('s') else 'is'} tender"
            elif style == "soup":
                until = "the flavours have come together"
            else:
                until = "thickened"
            steps.append(f"Add {what}, season and bring to the boil. {back}{'lower the heat' if back else 'Lower the heat'} and simmer for {sim} min{', stirring now and then,' if lent else ''} until {until}.")
            if raw_chicken_soup:
                steps.append(protein_cook("chicken", pro_nm, ctx))
            if quick and proteins:
                if pro_kind in ("tofu",) and not rs(r"silken|soft", pro_nm):
                    steps.append(protein_cook("tofu", pro_nm, ctx) + " Stir into the pot just before serving.")
                elif pro_kind in ("halloumi", "paneer"):
                    steps.append(protein_cook(pro_kind, pro_nm, ctx) + " Add to the pot for the last few minutes.")
                elif needs_cook:
                    steps.append(f"Add the {pro_nm} and simmer gently for {'2–3' if pro_kind == 'prawn' else '4–5' if pro_kind == 'mussel' else '5–7'} min until just cooked{' (pink all over)' if pro_kind == 'prawn' else ''}. Try not to stir too much so it holds together.")
                else:
                    steps.append(f"Gently stir in the {pro_nm} to warm through.")
            if proteins and not quick and not needs_cook and brown is None:
                steps.append(f"Shred or slice the {pro_nm} and stir it in for the last few minutes to warm through.")
            greens = [v["n"] for v in vgreen] + [v["n"] for v in vmed if v["n"] not in hard_in]
            cream = [d["n"] for d in dairy_sauce if rs(r"cream|crème|coconut|milk", d["n"])]
            if greens or cream or late_sauce:
                leafy = any(rs(r"spinach|kale|cavolo|chard|greens|pak choi|bok choy|watercress|cabbage", g) for g in greens)
                steps.append(f"Stir in the {join(greens + cream + [x['n'] for x in late_sauce])} and cook for 2–3 min{' until the greens have wilted' if leafy else ' until hot through'}. Taste and add more salt if it needs it.")
                late_sauce = []
            gs = [(k, xs) for k, xs in grains]
            noodle_soup = [names(xs, False) for k, xs in gs if k == "noodle"]
            for k, xs in gs:
                g = grain_cook(k, names(xs, False), style)
                if g:
                    if style == "soup" and k == "noodle":
                        g += " Divide between bowls and ladle the soup over."
                    elif style == "soup" and k in ("orzo", "pasta", "rice", "barley"):
                        g = f"Add the {names(xs, False)} to the pot with an extra splash of water and simmer for 10–12 min until tender."
                    else:
                        g = "Meanwhile, " + g[0].lower() + g[1:]
                    steps.append(g)
        if eggs:
            steps.append(egg_cook(t, style))
        yo = [d["n"] for d in dairy_sauce if not rs(r"cream|crème|coconut|milk", d["n"])]
        extra = []
        if yo:
            extra.append("a dollop of " + join(yo))
        if raw:
            extra.append("the " + join([x["n"] for x in raw]))
        wont = [b for b in bread if rs(r"wonton|dumpling", b["n"])]
        if wont:
            steps.insert(len(steps) - (1 if steps and steps[-1].startswith("Meanwhile") else 0), f"Tear the {join([b['n'] for b in wont])} into strips and drop into the simmering soup for 2 min until silky.")
            bread = [b for b in bread if b not in wont]
        if bread:
            extra.append("the " + join([b["n"] for b in bread]) + " (warmed or toasted)")
        tc = toast_crunch()
        if tc:
            steps.append(tc)
        if any("spring onion" in a["n"] for a in arom):
            extra.append("the spring onions")
        noodle_bowls = style == "soup" and any(k == "noodle" for k, _ in grains)
        steps.append(finish_phrase(extra, verb=("Top the bowls with" if noodle_bowls else "Ladle into bowls and top with") if style == "soup" else "Spoon into bowls and finish with", plain=("Serve straight away." if noodle_bowls else "Ladle into bowls and serve.") if style == "soup" else "Spoon into bowls and serve."))
        return [s for s in steps if s]

    # --------------------------------------------- stir-fries and hot noodles
    if style in ("stirfry", "noodles"):
        sauce_bits = [x["n"] for x in marinade + sauce_rest] + [c["n"] for c in coating if rs(r"cornflour|cornstarch", c["n"]) and not coat_names]
        steps.append(cap(join(prep + ["have everything ready by the hob, as stir-fries move fast"])) + ".")
        if sauce_bits:
            steps.append(f"Mix the {join(sauce_bits)}{' and ' + join([s['n'] for s in spices]) if spices else ''} in a small bowl with a splash of water to make the sauce.")
            spices_used = True
        else:
            spices_used = False
        for k, xs in grains:
            steps.append(grain_cook(k, names(xs, False), "stirfry" if style == "stirfry" else style))
        if cured:
            steps.append(f"Fry the {names(cured, False)} in a hot wok until crisp, then scoop out.")
        if needs_cook:
            if pro_kind in ("tofu", "tempeh", "halloumi", "paneer"):
                steps.append(protein_cook(pro_kind, pro_nm, ctx) + " Tip onto a plate.")
            elif pro_kind in ("beefmince", "porkmince", "lambmince") or "mince" in pro_nm:
                steps.append(f"Get the wok really hot with a little oil. Add the {pro_nm} and stir-fry for 5–6 min, breaking it up, until browned and crispy in places.")
            elif pro_kind == "steak" or pro_kind == "beef":
                steps.append(f"Slice the {pro_nm} thinly. Get the wok smoking hot with a little oil and sear the beef in batches for 1 min until browned. Tip onto a plate.")
            elif pro_kind == "prawn":
                steps.append(f"Get the wok really hot with a little oil and stir-fry the {pro_nm} for 2 min until pink. Tip onto a plate.")
            elif pro_kind in ("salmon", "whitefish"):
                steps.append(protein_cook(pro_kind, pro_nm, dict(ctx, style="pan")) + " Set aside.")
            else:
                steps.append(protein_cook(pro_kind, pro_nm, dict(ctx, style="stirfry")))
        veg = [v["n"] for v in vhard + vmed]
        gr = [v["n"] for v in vgreen]
        aro = [a["n"] for a in arom if "spring onion" not in a["n"]]
        if veg or aro:
            steps.append(f"Add a little more oil to the wok{', then the ' + join(veg) + ' and stir-fry for 2–3 min until just tender' if veg else ''}{'. Add the ' + join(aro + [a['n'] for a in apaste]) + ' and cook for 1 min more' if aro else ''}.")
        if eggs:
            steps.append("Push everything to one side, crack in the eggs and scramble them until just set, then mix through.")
        ret = []
        if needs_cook and pro_kind not in ("beefmince", "porkmince", "lambmince") and "mince" not in pro_nm:
            ret.append(f"the {pro_kind if pro_kind in ('chicken','tofu','prawn','tempeh') else 'protein'}")
        if not needs_cook and proteins:
            ret.append(f"the {pro_nm}")
        for k, xs in grains:
            ret.append(f"the {names(xs, False)}")
        steps.append(f"{'Tip in ' + join(ret + ['the ' + join(gr)] if gr else ret) + ', p' if ret or gr else 'P'}our over the sauce and toss everything together over a high heat for 1–2 min until glossy and hot through{'' if sauce_bits else ', seasoning with a splash of soy sauce or salt'}.")
        if not spices_used and spices:
            steps[-1] = steps[-1].replace("toss everything", f"sprinkle in the {join([s['n'] for s in spices])}, then toss everything")
        tc = toast_crunch()
        if tc:
            steps.insert(1, tc)
        extra = ["the spring onions"] if any("spring onion" in a["n"] for a in arom) else []
        if raw:
            extra.append("the " + join([x["n"] for x in raw]))
        if dairy_sauce:
            extra.append("a spoonful of " + join([d["n"] for d in dairy_sauce]))
        steps.append(finish_phrase(extra, verb="Divide between bowls and scatter over"))
        return [s for s in steps if s]

    # --------------------------------------------- pasta
    if style in ("pasta", "pasta_bake"):
        pasta_items = [x for k, xs in grains if k in ("pasta", "orzo", "gnocchi", "noodle") for x in xs]
        other_grains = [(k, xs) for k, xs in grains if k not in ("pasta", "orzo", "gnocchi", "noodle")]
        if pro_kind == "sausage":
            ctx["style"] = "pasta"
        if prep:
            steps.append(cap(join(prep)) + ". Put a big pan of well-salted water on to boil.")
        else:
            steps.append("Put a big pan of well-salted water on to boil.")
        nocook_sauce = any(rs(r"pesto", s["n"]) for s in sauces) and not liquids
        if cured:
            steps.append(f"Fry the {names(cured, False)} in a large frying pan over a medium heat until crisp and it's released its oil.")
        if needs_cook:
            if pro_kind in ("whitefish", "salmon"):
                steps.append(protein_cook(pro_kind, pro_nm, dict(ctx, style="pan")) + " Flake into large pieces.")
            elif pro_kind in ("chicken",) and "mince" not in pro_nm:
                steps.append(protein_cook(pro_kind, pro_nm, dict(ctx, style="pan")))
            elif pro_kind == "prawn":
                steps.append(protein_cook(pro_kind, pro_nm, ctx) + " Scoop out and set aside.")
            else:
                steps.append(protein_cook(pro_kind, pro_nm, ctx))
        aro = [a["n"] for a in arom if "spring onion" not in a["n"]]
        veg_pan = [v["n"] for v in vhard + vmed]
        if aro or veg_pan:
            steps.append(f"{'In the same pan, c' if needs_cook or cured else 'Heat a drizzle of oil in a large frying pan and c'}ook the {join(aro + veg_pan)} over a medium heat for {'8–10' if veg_pan else '3–4'} min until soft{'' if not veg_pan else ' and starting to colour'}.")
        jarred = [x for x in raw if rs(r"olive|caper|sun-dried|roasted red pepper|jarred|artichoke|anchov", x["n"])]
        raw = [x for x in raw if x not in jarred]
        sauce_in = [x["n"] for x in spices + marinade + sauce_rest if not rs(r"pesto", x["n"])] + [x["n"] for x in jarred] + [a["n"] for a in apaste] + [l["n"] for l in liquids] + [d["n"] for d in dairy_sauce if rs(r"cream|crème|cheese|ricotta|milk|cottage|yoghurt", d["n"])]
        if sauce_in:
            steps.append(f"Add the {join(sauce_in)}, season and let it bubble gently for {'8–10' if liquids else '2–3'} min{' until thickened' if liquids else ', loosening with a splash of the pasta water if needed'}.")
        if legumes:
            steps.append(f"Stir in the {names(legumes, False)} to warm through.")
        green = [v["n"] for v in vgreen]
        g = grain_cook("gnocchi" if any(rs("gnocchi", x["n"]) for x in pasta_items) else "pasta", names(pasta_items, False) or "pasta", "pasta")
        if green:
            g += f" Add the {join(green)} to the pan for the last 2–3 min."
        steps.append(g)
        pes = [s["n"] for s in sauces if rs(r"pesto", s["n"])]
        toss_cheese = [d for d in dairy_finish if rs(r"parmesan", d)]
        with_ = []
        if pes:
            with_.append("the " + join(pes))
        if proteins and pro_kind not in ("beefmince", "porkmince", "lambmince", "sausage"):
            with_.append("the " + ("flaked " if pro_kind in ("tinnedfish", "smokedfish", "whitefish", "salmon") else "") + {"tinnedfish": "tuna", "smokedfish": "fish", "whitefish": "fish"}.get(pro_kind, pro_kind if pro_kind in ("chicken", "prawn", "salmon", "tofu", "halloumi") else "protein"))
        steps.append(f"Tip the drained pasta into the {'sauce' if sauce_in or aro or veg_pan else 'pan'}{' with ' + join(with_) if with_ else ''}. Toss over the heat with a splash of the pasta water until glossy and coated{', stirring in half the ' + toss_cheese[0].replace('grated ','') if toss_cheese else ''}.")
        for k, xs in other_grains:
            steps.append(grain_cook(k, names(xs, False), style))
        if style == "pasta_bake":
            topc = [d for d in dairy_finish] or ["a handful of grated cheese"]
            steps.append(f"Tip into a baking dish, scatter over the {join(topc)} and bake at {OVEN} for 15–20 min until bubbling and golden.")
            dairy_finish.clear()
        if eggs:
            steps.append(egg_cook(t, "bowl"))
        tc = toast_crunch()
        if tc:
            steps.append(tc)
        extra = []
        if raw:
            extra.append("the " + join([x["n"] for x in raw]))
        if any("spring onion" in a["n"] for a in arom):
            extra.append("the spring onions")
        if toss_cheese and style != "pasta_bake":
            dairy_finish[:] = ["the rest of the " + d.replace("grated ", "") if d in toss_cheese else d for d in dairy_finish]
        steps.append(finish_phrase(extra, verb="Serve in warm bowls, finished with"))
        return [s for s in steps if s]

    # --------------------------------------------- formed: meatballs, patties, fishcakes
    if style == "formed":
        is_fish = pro_kind in ("whitefish", "salmon", "tinnedfish", "smokedfish", "prawn")
        binders = [x["n"] for x in coating if rs(r"breadcrumb|panko|flour", x["n"])] + (["egg"] if eggs else []) + \
                  [d["n"] for d in dairy_sauce if rs(r"cottage|ricotta|cheese", d["n"])] + [d.split(" ", 1)[-1] for d in dairy_finish if rs(r"parmesan|feta", d)]
        mix_flav = [s["n"] for s in spices] + [h["n"] for h in herbs[:2]] + [a["n"] for a in arom if rs(r"garlic|ginger|onion|shallot|chilli|lemongrass|spring onion", a["n"])][:4] + [a["n"] for a in apaste]
        for x in herbs[:2]:
            pass
        herbs_left = herbs[2:]
        if prep:
            steps.append(cap(join(prep)) + ".")
        pots = [x for k, xs in grains if k == "potato" for x in xs]
        if "fishcake" in t or "fish cake" in t:
            if pots:
                steps.append(f"Boil the {names(pots, False)} until tender, then drain and mash.")
            if needs_cook:
                steps.append(f"Poach the {pro_nm} in simmering water for 5–6 min until it flakes, then drain.")
            steps.append(f"Mix the {'mash, ' if pots else ''}{'flaked fish' if is_fish else pro_nm}{', ' + join(mix_flav) if mix_flav else ''} with salt and pepper. Shape into 6–8 patties and chill for 15 min to firm up.")
            if binders:
                steps.append(f"Coat the fishcakes in the {join(binders)}, then fry in a little oil over a medium heat for 3–4 min each side until golden and hot through.")
            else:
                steps.append("Fry in a little oil over a medium heat for 3–4 min each side until golden and hot through.")
        elif "fritter" in t:
            body = [x["n"] for x in vgreen + vmed + vhard + legumes] + [x["n"] for x in coating]
            steps.append(f"Mix the {join(body + (['eggs'] if eggs else []) + mix_flav)} with a pinch of salt to make a thick batter.")
            steps.append("Heat a thin layer of oil in a frying pan over a medium heat and add heaped tablespoons of the batter, flattening slightly. Cook for 2–3 min each side until golden and cooked through. Drain on kitchen paper.")
        elif "wonton" in t:
            steps.append(f"Mix the {pro_nm} with the {join(mix_flav + [x['n'] for x in marinade[:2]])} and a pinch of salt.")
            steps.append(f"Put a teaspoon of filling in the middle of each {join([b['n'] for b in bread]) or 'wrapper'}, wet the edges, fold into a triangle and pinch the corners together.")
            steps.append("Cook in a big pan of simmering water for 3–4 min until they float and the filling is cooked through.")
            bread.clear()
            marinade = marinade[2:]
        else:
            shape = "patties" if rs(r"patt|burger", t) else "koftas" if rs(r"kofta|kofte|kebab", t) else "arayes" if "arayes" in t else "meatballs"
            if shape == "arayes":
                steps.append(f"Mix the {pro_nm} with the {join(mix_flav)} and a good pinch of salt. Split the {join([b['n'] for b in bread]) or 'pittas'} and spread the meat thinly inside.")
                steps.append(f"Brush with oil and cook in a griddle pan (or bake at {OVEN}) for 5–6 min each side until crisp outside and cooked through.")
                bread.clear()
            else:
                steps.append(f"Put the {pro_nm} in a bowl with the {join(binders + mix_flav) or 'seasoning'} and a good pinch of salt and pepper. Mix with your hands until just combined, then shape into {'4 patties' if shape == 'patties' else 'about 16 walnut-sized ' + shape if shape == 'meatballs' else '8 sausage-shaped koftas'}.")
                if liquids:
                    steps.append(f"Brown the {shape} in a little oil in a large pan over a medium-high heat for 5–6 min, turning, then lift out.")
                else:
                    steps.append(f"Cook the {shape} in a little oil in a large frying pan over a medium heat for {'4–5 min each side' if shape == 'patties' else '10–12 min, turning'} until browned and cooked through (or bake at {OVEN} for 15–18 min).")
        herbs[:] = herbs_left
        dairy_sauce = [d for d in dairy_sauce if d["n"] not in binders]
        if legumes:
            gar = [a["n"] for a in arom if rs(r"garlic", a["n"]) and a["n"] not in mix_flav]
            grn = [v["n"] for v in vgreen]
            steps.append(f"In the same pan, {'fry the ' + join(gar) + ' for 1 min, then ' if gar else ''}add the {names(legumes, False)} with a splash of their liquid (or water){', the ' + join(grn) if grn else ''} and a pinch of salt. Cook for 4–5 min until hot through{' and the greens have wilted' if grn else ''}, then nestle the meatballs back in.")
            vgreen = []
            legumes = []
        if liquids:
            aro2 = [a["n"] for a in arom if a["n"] not in mix_flav and "spring onion" not in a["n"]]
            sauce_parts = [x["n"] for x in marinade + sauce_rest] + [l["n"] for l in liquids] + [d["n"] for d in dairy_sauce if rs(r"cream|coconut|milk", d["n"])]
            steps.append(f"{'Soften the ' + join(aro2) + ' in the same pan for 5 min, then a' if aro2 else 'In the same pan, a'}dd the {join(sauce_parts)} and simmer for 5 min. Return the meatballs, cover and simmer for 10 min until cooked through.")
            marinade, sauce_rest = [], []
            dairy_sauce = [d for d in dairy_sauce if not rs(r"cream|coconut|milk", d["n"])]
        for k, xs in grains:
            if k == "potato" and ("fishcake" in t or "fish cake" in t):
                continue
            steps.append("Meanwhile, " + grain_cook(k, names(xs, False), "bowl")[0].lower() + grain_cook(k, names(xs, False), "bowl")[1:])
        veg = vhard + vmed + vgreen
        if veg and "fritter" not in t:
            steps.append(_veg_sentence(veg, "bowl"))
        sauce_side = marinade + sauce_rest + dairy_sauce
        if sauce_side:
            steps.append(sauce_phrase(sauce_side, "sauce", extra_citrus=bool(citrus)) )
            if citrus:
                used_citrus.extend(citrus)
        if raw:
            steps.append(f"Chop the {join([x['n'] for x in raw])} and toss with a little oil, salt{' and lemon' if not citrus else ''}.")
        if bread:
            steps.append(f"Warm the {join([b['n'] for b in bread])}.")
        tc = toast_crunch()
        if tc:
            steps.append(tc)
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) and "spring onion" not in " ".join(mix_flav) else None, verb="Pile everything onto plates and finish with"))
        return [s for s in steps if s]

    # --------------------------------------------- everything else: plates, bowls, salads, builds, oven, airfryer
    cold_style = style in ("salad", "build", "bowl", "smash", "pasta_salad")
    arom_c = [a for a in arom if "spring onion" not in a["n"]]
    dress_extra = []      # raw aromatics that go into the dressing
    fry_first = []        # aromatics to fry before legumes or greens
    tray_onion = []
    for a in arom_c:
        onionish = rs(r"onion|shallot", a["n"]) and "spring" not in a["n"]
        if cold_style:
            if onionish:
                raw.append(a)
            elif rs(r"garlic|chilli|ginger|jalapeño|scotch bonnet|bird's eye|lemongrass", a["n"]):
                dress_extra.append(a)
            else:
                raw.append(a)
        elif style in ("oven", "traybake") and onionish:
            tray_onion.append(a)
        else:
            fry_first.append(a)
    if style in ("oven", "traybake"):
        vmed = vmed + tray_onion
    if first or prep:
        steps.append(" ".join(first + ([cap(join(prep)) + "."] if prep else [])))

    crispy_rice = rs(r"crispy rice", t)
    for k, xs in grains:
        g = grain_cook(k, names(xs, False), style)
        if g:
            if style in ("salad",) and k in ("rice", "quinoa", "bulgur", "freekeh", "barley", "couscous", "gcouscous", "orzo", "pasta", "potato"):
                g += " Spread out to cool a little."
            steps.append(g)
            if crispy_rice and k in ("rice", "rice_cooked"):
                fat = join([d["n"] for d in dairy_cook]) or "a little oil"
                steps.append(f"Heat {('the ' + fat) if dairy_cook else fat} in a large non-stick frying pan over a medium-high heat. Press the rice into the pan in an even layer and fry, without stirring, for 6–8 min until golden and crisp underneath. Break into crispy pieces.")
                dairy_cook = []
    if lentils:
        steps.append(f"Rinse the {names(lentils, False)} and simmer in salted water for 20–25 min until tender (red lentils take 12–15 min). Drain.")

    def unseason(txt):
        txt = re.sub(r"Pat the (.*?) dry and season\. ", r"Pat the \1 dry. ", txt)
        txt = txt.replace(" and season well", "").replace("Season the ", "Take the ")
        txt = re.sub(r"Take the (.*?) and (cook|sear|roast)", lambda m: cap(m.group(2)) + " the " + m.group(1), txt)
        return txt

    if proteins:
        use_spices = spices[:]
        paste = marinade[:]
        ydm = yog_marinade
        garlic_in = []
        if style in ("oven", "traybake", "airfryer") and fry_first and needs_cook:
            garlic_in = [a for a in fry_first if not rs(r"onion|shallot", a["n"])]
            fry_first = [a for a in fry_first if a not in garlic_in]
        if not legumes and not (vhard + vmed + vgreen) and fry_first and needs_cook:
            if sauce_rest:
                garlic_in = [a for a in fry_first if not rs(r"chilli|jalapeño|scotch bonnet|bird's eye", a["n"])]
                dress_extra += [a for a in fry_first if a not in garlic_in]
            else:
                garlic_in = fry_first
            fry_first = []
        if style == "salad" and pro_kind in ("tinnedfish", "smokedfish"):
            paste = []
            use_spices = []
        marinated = False
        if needs_cook and pro_kind not in ("mussel",):
            hh = [h for h in hherbs if not rs(r"curry leaf|bay", h["n"])]
            if use_spices or paste or ydm or garlic_in or hh:
                steps.append(marinade_step(use_spices + garlic_in + hh, paste, ydm))
                marinated = True
                spices = []
                marinade = []
                dairy_sauce = [d for d in dairy_sauce if d not in ydm]
            if style in ("oven", "traybake"):
                veg_tray = vhard + vmed
                legs_tray = [l["n"] for l in legumes]
                if veg_tray or legs_tray:
                    hard = [v["n"] for v in vhard]
                    med = [v["n"] for v in vmed] + legs_tray
                    if hard:
                        steps.append(f"Toss the {join(hard)} with oil, salt and pepper on a large baking tray and roast for 15 min.")
                    steps.append(f"{'Add the ' + join(med) + (' (drained)' if legs_tray else '') + ' and the' if med else 'Add the'} {pro_nm} to the tray{'' if med else ' with the veg'}, drizzle with a little oil{', season' if not marinated else ''} and roast for {'10–15' if pro_kind in ('salmon','whitefish','prawn') else '20–25' if pro_kind in ('tofu','halloumi','paneer','sausage') else '25–30'} min more until {'the fish flakes easily' if pro_kind in ('salmon','whitefish') else 'everything is golden and cooked through'}.")
                    vhard, vmed = [], []
                    legumes = []
                else:
                    pc = protein_cook(pro_kind, pro_nm, ctx)
                    steps.append(unseason(pc) if marinated else pc)
                if liquids:
                    lq = [l['n'] for l in liquids] + [x['n'] for x in sauce_rest if rs(r'purée|paste|curry|stock', x['n'])]
                    steps.append(f"{'Mix the ' + join(lq) + ' and p' if len(lq) > 1 else 'P'}our {'it' if len(lq) > 1 else 'the ' + lq[0]} into the tray around the {pro_kind if pro_kind in ('chicken','salmon','tofu','halloumi') else 'protein'} for the last 10–15 min of cooking, so it bubbles into a sauce without softening the top.")
                    sauce_rest = [x for x in sauce_rest if not rs(r"purée|paste|curry|stock", x["n"])]
                    liquids = []
            else:
                pc = protein_cook(pro_kind, pro_nm, ctx)
                steps.append(unseason(pc) if marinated else pc)
        else:
            if pro_kind == "mussel":
                aro = [a["n"] for a in fry_first]
                fry_first = []
                steps.append(f"Soften the {join(aro) or 'garlic'} in a little oil in a large pan with a lid, add the {join([l['n'] for l in liquids] + [m['n'] for m in marinade]) or 'a splash of white wine'} and bring to the boil.")
                steps.append(protein_cook("mussel", pro_nm, ctx))
                liquids, marinade = [], []
            else:
                steps.append(protein_cook(pro_kind, pro_nm, ctx))
    if cured:
        steps.append(f"Fry the {names(cured, False)} in a dry pan until crisp.")
    if eggs:
        steps.append(egg_cook(t, style))

    if legumes:
        lg = names(legumes, False)
        if cold_style or rs(r"salad", t):
            steps.append(f"Drain and rinse the {lg}.")
        elif rs(r"crispy|crunchy|roasted", t) and rs(r"chickpea|butter bean|bean", t):
            steps.append(f"Drain the {lg}, pat dry, toss with oil and salt and roast at {OVEN} (or fry) for 20 min until crisp.")
        elif fry_first:
            steps.append(f"Fry the {join([a['n'] for a in fry_first])} in a little oil for 1–2 min until fragrant, then add the {lg} with a splash of water and a pinch of salt and warm through for 3–4 min.")
            fry_first = []
        else:
            steps.append(f"Warm the {lg} in a small pan with a splash of their liquid (or water), a drizzle of oil and a pinch of salt.")

    veg = vhard + vmed + vgreen
    if veg:
        vs = _veg_sentence(veg, style)
        if fry_first:
            vs = f"Fry the {join([a['n'] for a in fry_first])} in a little oil for 1–2 min until soft. " + vs
            fry_first = []
        steps.append(vs)
    if fry_first:
        dress_extra += fry_first

    sauce_bits = marinade + sauce_rest + dairy_sauce
    had_sauce = False
    pesto_t = rs(r"pesto", t) and not any(rs(r"pesto", x["n"]) for x in sauces) and (herbs or vgreen)
    if pesto_t:
        pz = [h["n"] for h in herbs] + [v["n"] for v in vgreen if rs(r"spinach|kale|cavolo|watercress|rocket|pea", v["n"])] + \
             [d.split(" ", 1)[-1] for d in dairy_finish if rs(r"parmesan|pecorino", d)] + [d["n"] for d in dairy_sauce] + \
             [c["n"] for c in crunch if rs(r"nut|almond|cashew|walnut|pistachio|seed", c["n"])] + [a["n"] for a in dress_extra if rs(r"garlic", a["n"])]
        jz = [re.sub(r"s$", "", c["n"]) for c in citrus if not rs(r"wedge", c["n"])]
        steps.append(f"Blitz the {join(pz + ([join(jz) + ' juice'] if jz else []))} in a food processor with a good glug of olive oil and a pinch of salt until smooth, adding a splash of water to loosen. This is your pesto.")
        used_citrus.extend(citrus)
        herbs = []
        dairy_sauce = []
        dress_extra = [a for a in dress_extra if not rs(r"garlic", a["n"])]
        crunch = [c for c in crunch if not rs(r"nut|almond|cashew|walnut|pistachio", c["n"])]
        dairy_finish = [d for d in dairy_finish if not rs(r"parmesan", d)] + (["a little extra grated Parmesan"] if any(rs(r"parmesan", d) for d in dairy_finish) else [])
        sauce_bits = marinade + sauce_rest
    if style in ("salad", "bowl", "build", "smash", "pan", "oven", "traybake", "airfryer", "pasta_salad"):
        if sauce_bits or spices or dress_extra:
            what = "dressing" if style in ("salad", "pasta_salad") else "sauce"
            if style == "smash":
                sauce_bits = sauce_bits + dress_extra
            else:
                oily = [] if any(rs(r"mayo|yoghurt|yogurt|tahini|peanut butter|sour cream|crème|cream cheese|hummus|tzatziki|cottage", x["n"]) for x in sauce_bits) or not oils else [{"n": "a good glug of " + oils[0]["n"]}]
                steps.append(sauce_phrase(dress_extra + sauce_bits + spices + oily, what))
                had_sauce = True
                used_citrus.extend([c for c in citrus if not rs(r"wedge", c["n"])])
                sauce_bits = []
                spices = []

    raw_n = [x["n"] for x in raw]
    tc = toast_crunch()
    if tc:
        steps.append(tc)
    if style == "smash":
        stuff = ([pro_nm] if proteins else []) + [names(legumes, False)] * bool(legumes) + raw_n + [x["n"] for x in sauce_bits + spices] + [h["n"] for h in herbs]
        base = [d["n"] for d in dairy_sauce] if "pot" in t else []
        if "pot" in t and base:
            steps.append(f"Spoon the {join(base)} into bowls or jars and top with the {join([s for s in stuff if s not in base])}.")
        else:
            steps.append(f"Put the {join(stuff)} in a bowl, season and roughly smash together with a fork so it's chunky, not smooth.")
        herbs.clear()
        if bread:
            steps.append(f"Toast the {join([b['n'] for b in bread])} and pile the smash on top.")
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) else None, verb="Finish with", plain="Eat straight away."))
        return [s for s in steps if s]

    if style == "build":
        if raw_n:
            steps.append(f"Shred or slice the {join(raw_n)} and toss with {'the spring onions, ' if any('spring onion' in a['n'] for a in arom) else ''}a squeeze of citrus and a pinch of salt.")
        if bread:
            b = join([x["n"] for x in bread])
            if rs(r"potato|jacket", t) and not bread:
                pass
            steps.append(f"Warm the {b} in a dry frying pan or low oven{' (or toast them)' if rs(r'bread|sourdough|bagel|toast|ciabatta|baguette|bun|brioche', b) else ''} until soft and pliable.")
        bname = ("wraps" if any(rs(r"tortilla|wrap", b["n"]) for b in bread) else "flatbreads" if any(rs(r"flatbread|pitta|naan|paratha|roti", b["n"]) for b in bread) else "bread" if bread else "base")
        lead = ("spread the sauce over the " + bname + ", then ") if had_sauce else ""
        steps.append(finish_phrase(verb=f"Build: {lead}pile on the {'filling' if proteins else 'veg'} and top with", plain=f"Build: {lead}pile on the {'filling' if proteins else 'veg'} and serve straight away."))
        return [s for s in steps if s]

    # salads, bowls, plates
    if raw_n:
        steps.append(f"Slice or chop the {join(raw_n)}.")
    if style == "pasta_salad":
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) else None, verb=f"Toss the pasta with the {'pesto' if pesto_t else 'dressing'} and everything else, then finish with", plain=f"Toss the pasta with the {'pesto' if pesto_t else 'dressing'} and everything else, and serve."))
    elif style == "salad":
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) else None, verb="Toss everything together with the dressing, then pile onto a platter and scatter over", plain="Toss everything together with the dressing and serve."))
    elif style == "bowl":
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) else None, verb="Build the bowls: grain on the bottom, then the protein and veg, a spoonful of sauce, and", plain="Build the bowls: grain on the bottom, then the protein and veg, with a spoonful of sauce on top."))
    else:
        if bread:
            steps.append(f"Warm or toast the {join([b['n'] for b in bread])}.")
        steps.append(finish_phrase(["the spring onions"] if any("spring onion" in a["n"] for a in arom) else None, verb=("Plate up, spoon over the sauce and finish with" if had_sauce else "Plate up and finish with"), plain=("Plate up and spoon over the sauce." if had_sauce else "Divide between plates and serve.")))
    return [s for s in steps if s]


def _veg_sentence(veg, style):
    groups = {"blanch": [], "wilt": [], "char": [], "roast": [], "rawtom": [], "raw": [], "shred": [], "slice": []}
    for v in veg:
        groups[veg_style(v["n"], style)].append(v["n"])
    out = []
    if groups["roast"]:
        out.append(f"Toss the {join(groups['roast'])} with oil and salt and roast at {OVEN} for 20–25 min until tender and charred at the edges (or cook in a hot griddle pan).")
    if groups["blanch"]:
        out.append(f"Blanch the {join(groups['blanch'])} in boiling salted water for 2–3 min until bright and just tender, then drain{' and char in a hot dry pan for 2 min' if style in ('salad','bowl') and any(rs('broccoli|tenderstem|asparagus|green bean', x) for x in groups['blanch']) else ''}.")
    if groups["wilt"]:
        out.append(f"Cook the {join(groups['wilt'])} in a hot pan with a little oil and a splash of water for 2–4 min until wilted, then season.")
    if groups["char"]:
        out.append(f"Char the {join(groups['char'])} in a hot dry pan or griddle for 5–8 min, turning, until blackened in spots.")
    if groups["rawtom"]:
        out.append(f"Halve or chop the {join(groups['rawtom'])} and season with a pinch of salt.")
    if groups["raw"]:
        out.append(f"Rinse the {join(groups['raw'])}.")
    if groups["slice"]:
        out.append(f"Thinly slice the {join(groups['slice'])}.")
    if groups["shred"]:
        out.append(f"Finely shred the {join(groups['shred'])}, discarding any tough stalks, and scrunch with a pinch of salt to soften.")
    return " ".join(out)


def tidy(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = s.replace(" ,", ",").replace("..", ".").replace(" .", ".")
    s = re.sub(r"\bthe the\b", "the", s)
    s = re.sub(r"\ba ([aeiou])", r"an \1", s) if False else s
    return cap(s)


def main():
    data = json.loads(DATA.read_text())
    n = 0
    for r in data["recipes"]:
        try:
            steps = build(r)
        except Exception as e:
            print("FAILED", r["s"], e, file=sys.stderr)
            raise
        steps = [tidy(s) for s in steps if s and s.strip()]
        r["k"] = steps
        n += 1
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"Wrote methods for {n} recipes")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        data = json.loads(DATA.read_text())
        for r in data["recipes"]:
            if any(a in r["s"] for a in sys.argv[1:]):
                print("\n##", r["t"], "|", dish_type(r, r["t"], {}), "|", r["sv"])
                print("   ", "; ".join(f"{x[0]} {x[1]}{' [serve]' if len(x) > 2 and x[2] else ''}" for x in r["i"]))
                for i, s in enumerate(build(r), 1):
                    if s:
                        print(f"  {i}. {tidy(s)}")
    else:
        main()
