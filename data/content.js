(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NORDIC_CONTENT = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function card(id, swedish, english, phonetic, exampleSv, exampleEn) {
    return {
      id: id,
      swedish: swedish,
      english: english,
      phonetic: phonetic,
      exampleSv: exampleSv,
      exampleEn: exampleEn,
      audioUrl: ""
    };
  }

  return {
    units: [
      {
        id: "greetings",
        title: "Greetings & Introductions",
        lessons: [
          {
            id: "greetings-hello",
            title: "Hello and goodbye",
            cards: [
              card("g1-hej", "hej", "hello", "hey", "Hej, hur mår du?", "Hello, how are you?"),
              card("g1-hej-da", "hej då", "goodbye", "hey doh", "Hej då, vi ses!", "Goodbye, see you!"),
              card("g1-god-morgon", "god morgon", "good morning", "good MOR-gon", "God morgon, vänner.", "Good morning, friends."),
              card("g1-god-kvall", "god kväll", "good evening", "good kvell", "God kväll, allihopa.", "Good evening, everyone."),
              card("g1-god-natt", "god natt", "good night", "good naht", "God natt och sov gott.", "Good night and sleep well."),
              card("g1-tack", "tack", "thank you", "tahk", "Tack för hjälpen.", "Thank you for the help."),
              card("g1-tack-sa-mycket", "tack så mycket", "thank you very much", "tahk so MEWK-et", "Tack så mycket för kaffet.", "Thank you very much for the coffee."),
              card("g1-varsagod", "varsågod", "you're welcome", "vah-shaw-GOOD", "Tack! Varsågod.", "Thank you! You're welcome."),
              card("g1-forlat", "förlåt", "sorry", "fur-LOHT", "Förlåt, jag förstår inte.", "Sorry, I don't understand."),
              card("g1-snalla", "snälla", "please", "SNEL-ah", "Ett glas vatten, snälla.", "A glass of water, please.")
            ]
          },
          {
            id: "greetings-meet",
            title: "Meeting someone",
            cards: [
              card("g2-jag", "jag", "I", "yah", "Jag är här.", "I am here."),
              card("g2-du", "du", "you", "doo", "Och du?", "And you?"),
              card("g2-jag-heter", "jag heter", "my name is", "yah HEH-ter", "Jag heter Eva.", "My name is Eva."),
              card("g2-vad-heter-du", "vad heter du", "what is your name", "vahd HEH-ter doo", "Hej! Vad heter du?", "Hi! What is your name?"),
              card("g2-trevligt", "trevligt att träffas", "nice to meet you", "TREV-likt at TREFF-ahs", "Trevligt att träffas!", "Nice to meet you!"),
              card("g2-hur-mar-du", "hur mår du", "how are you", "huer mor doo", "Hur mår du idag?", "How are you today?"),
              card("g2-bra", "bra", "good", "brah", "Jag mår bra.", "I feel good."),
              card("g2-ja", "ja", "yes", "yah", "Ja, tack.", "Yes, please."),
              card("g2-nej", "nej", "no", "ney", "Nej, tack.", "No, thank you."),
              card("g2-svenska", "svenska", "Swedish", "SVEN-skah", "Jag lär mig svenska.", "I am learning Swedish.")
            ]
          }
        ]
      },
      {
        id: "family",
        title: "Family & People",
        lessons: [
          {
            id: "family-home",
            title: "The family",
            cards: [
              card("f1-familj", "familj", "family", "fah-MILY", "Min familj bor i Sverige.", "My family lives in Sweden."),
              card("f1-mamma", "mamma", "mom", "MAM-ah", "Min mamma lagar mat.", "My mom makes food."),
              card("f1-pappa", "pappa", "dad", "PAP-ah", "Min pappa jobbar.", "My dad works."),
              card("f1-syster", "syster", "sister", "SIS-ter", "Jag har en syster.", "I have a sister."),
              card("f1-bror", "bror", "brother", "broor", "Min bror är ung.", "My brother is young."),
              card("f1-barn", "barn", "child", "bahn", "Ett barn leker.", "A child is playing."),
              card("f1-son", "son", "son", "soon", "Vår son heter Nils.", "Our son is named Nils."),
              card("f1-dotter", "dotter", "daughter", "DOT-ter", "Deras dotter går i skolan.", "Their daughter goes to school."),
              card("f1-fru", "fru", "wife", "froo", "Hans fru är läkare.", "His wife is a doctor."),
              card("f1-man", "man", "husband", "mahn", "Min man lagar middag.", "My husband is making dinner.")
            ]
          },
          {
            id: "family-people",
            title: "People around you",
            cards: [
              card("f2-van", "vän", "friend", "ven", "Hon är min vän.", "She is my friend."),
              card("f2-kompis", "kompis", "pal", "KOM-pis", "Min kompis heter Ali.", "My pal is named Ali."),
              card("f2-manniska", "människa", "person", "MEN-ish-ah", "Hon är en vänlig människa.", "She is a kind person."),
              card("f2-kvinna", "kvinna", "woman", "KVIN-ah", "Kvinnan ler.", "The woman smiles."),
              card("f2-pojke", "pojke", "boy", "POY-keh", "Pojken är fem år.", "The boy is five years old."),
              card("f2-flicka", "flicka", "girl", "FLIK-ah", "Flickan läser.", "The girl is reading."),
              card("f2-han", "han", "he", "hahn", "Han är min bror.", "He is my brother."),
              card("f2-hon", "hon", "she", "hoon", "Hon är min syster.", "She is my sister."),
              card("f2-vi", "vi", "we", "vee", "Vi lär oss svenska.", "We are learning Swedish."),
              card("f2-de", "de", "they", "dom", "De bor i Norge.", "They live in Norway.")
            ]
          }
        ]
      },
      {
        id: "time",
        title: "Numbers, Time & Days",
        lessons: [
          {
            id: "numbers-count",
            title: "Numbers 0–9",
            cards: [
              card("n1-noll", "noll", "zero", "noll", "Noll grader ute.", "Zero degrees outside."),
              card("n1-ett", "ett", "one", "et", "Ett äpple, tack.", "One apple, please."),
              card("n1-tva", "två", "two", "tvoh", "Två biljetter, tack.", "Two tickets, please."),
              card("n1-tre", "tre", "three", "treh", "Tre vänner kommer.", "Three friends are coming."),
              card("n1-fyra", "fyra", "four", "FEE-rah", "Fyra koppar kaffe.", "Four cups of coffee."),
              card("n1-fem", "fem", "five", "fem", "Fem minuter kvar.", "Five minutes left."),
              card("n1-sex", "sex", "six", "sex", "Det finns sex stolar.", "There are six chairs."),
              card("n1-sju", "sju", "seven", "hwoo", "Sju dagar i en vecka.", "Seven days in a week."),
              card("n1-atta", "åtta", "eight", "OT-ah", "Klockan är åtta.", "It is eight o'clock."),
              card("n1-nio", "nio", "nine", "NEE-oh", "Hon har nio böcker.", "She has nine books.")
            ]
          },
          {
            id: "numbers-days",
            title: "Days and today",
            cards: [
              card("n2-mandag", "måndag", "Monday", "MON-dahg", "På måndag jobbar jag.", "On Monday I work."),
              card("n2-tisdag", "tisdag", "Tuesday", "TEES-dahg", "Vi ses på tisdag.", "See you on Tuesday."),
              card("n2-onsdag", "onsdag", "Wednesday", "ONS-dah", "Mötet är på onsdag.", "The meeting is on Wednesday."),
              card("n2-torsdag", "torsdag", "Thursday", "TOSH-dah", "Torsdag kommer snart.", "Thursday is coming soon."),
              card("n2-fredag", "fredag", "Friday", "FREH-dahg", "Glad fredag!", "Happy Friday!"),
              card("n2-lordag", "lördag", "Saturday", "LUR-dah", "På lördag vilar vi.", "On Saturday we rest."),
              card("n2-sondag", "söndag", "Sunday", "SURN-dah", "Söndag är en lugn dag.", "Sunday is a quiet day."),
              card("n2-idag", "idag", "today", "ee-DAHG", "Idag är det måndag.", "Today is Monday."),
              card("n2-imorgon", "imorgon", "tomorrow", "ee-MOR-on", "Imorgon reser vi.", "We travel tomorrow."),
              card("n2-igar", "igår", "yesterday", "ee-GOR", "Igår regnade det.", "Yesterday it rained.")
            ]
          }
        ]
      },
      {
        id: "food",
        title: "Food & Drink",
        lessons: [
          {
            id: "food-table",
            title: "At the table",
            cards: [
              card("d1-brod", "bröd", "bread", "brurd", "Färskt bröd, tack.", "Fresh bread, please."),
              card("d1-ost", "ost", "cheese", "ost", "Jag gillar ost.", "I like cheese."),
              card("d1-smor", "smör", "butter", "smur", "Smör på brödet.", "Butter on the bread."),
              card("d1-agg", "ägg", "egg", "egg", "Två ägg, tack.", "Two eggs, please."),
              card("d1-fisk", "fisk", "fish", "fisk", "Vi äter fisk idag.", "We are eating fish today."),
              card("d1-kott", "kött", "meat", "shurt", "Vi äter kött och potatis.", "We are eating meat and potatoes."),
              card("d1-apple", "äpple", "apple", "EP-leh", "Ett grönt äpple.", "A green apple."),
              card("d1-potatis", "potatis", "potato", "po-TAH-tis", "En kokt potatis.", "A boiled potato."),
              card("d1-soppa", "soppa", "soup", "SOP-ah", "Soppan är varm.", "The soup is hot."),
              card("d1-smorgas", "smörgås", "sandwich", "SMUR-gohs", "En smörgås med ost.", "A sandwich with cheese.")
            ]
          },
          {
            id: "food-meals",
            title: "Drinks and meals",
            cards: [
              card("d2-vatten", "vatten", "water", "VAT-en", "Ett glas vatten.", "A glass of water."),
              card("d2-mjolk", "mjölk", "milk", "myulk", "Jag dricker kall mjölk.", "I drink cold milk."),
              card("d2-kaffe", "kaffe", "coffee", "KAF-eh", "En kopp kaffe.", "A cup of coffee."),
              card("d2-te", "te", "tea", "teh", "Jag vill ha te med citron.", "I would like tea with lemon."),
              card("d2-ol", "öl", "beer", "earl", "En kall öl.", "A cold beer."),
              card("d2-lask", "läsk", "soda", "lesk", "En kall läsk.", "A cold soda."),
              card("d2-frukost", "frukost", "breakfast", "FROO-kost", "Vi äter frukost klockan åtta.", "We eat breakfast at eight o'clock."),
              card("d2-fika", "fika", "coffee break", "FEE-kah", "Vi tar en fika.", "We are taking a coffee break."),
              card("d2-middag", "middag", "dinner", "MID-dahg", "Vi äter middag med familjen.", "We eat dinner with the family."),
              card("d2-hungrig", "hungrig", "hungry", "HUNG-rig", "Jag är hungrig.", "I am hungry.")
            ]
          }
        ]
      },
      {
        id: "places",
        title: "Places & Directions",
        lessons: [
          {
            id: "places-town",
            title: "Around town",
            cards: [
              card("p1-hus", "hus", "house", "hoos", "Ett vitt hus.", "A white house."),
              card("p1-skola", "skola", "school", "SKOO-lah", "Barnen går i skolan.", "The children go to school."),
              card("p1-affar", "affär", "shop", "ah-FAIR", "Affären är öppen.", "The shop is open."),
              card("p1-restaurang", "restaurang", "restaurant", "res-too-RANG", "Vi äter på en liten restaurang.", "We eat at a small restaurant."),
              card("p1-bibliotek", "bibliotek", "library", "bib-lee-oh-TEK", "Jag lånar böcker på biblioteket.", "I borrow books at the library."),
              card("p1-gata", "gata", "street", "GAH-tah", "Det är en lång gata.", "It is a long street."),
              card("p1-stad", "stad", "city", "stahd", "Vi besöker en gammal stad.", "We are visiting an old city."),
              card("p1-sverige", "Sverige", "Sweden", "SVAIR-yeh", "Jag bor i Sverige.", "I live in Sweden."),
              card("p1-hem", "hem", "home", "hem", "Jag går hem.", "I am going home."),
              card("p1-toalett", "toalett", "toilet", "too-ah-LET", "Var är toaletten?", "Where is the toilet?")
            ]
          },
          {
            id: "places-way",
            title: "Finding the way",
            cards: [
              card("p2-vanster", "vänster", "left", "VEN-ster", "Sväng vänster.", "Turn left."),
              card("p2-hoger", "höger", "right", "HUR-ger", "Sväng höger.", "Turn right."),
              card("p2-rakt-fram", "rakt fram", "straight ahead", "rahkt frahm", "Gå rakt fram.", "Go straight ahead."),
              card("p2-har", "här", "here", "hair", "Stanna här.", "Stop here."),
              card("p2-dar", "där", "there", "dair", "Boken är där.", "The book is there."),
              card("p2-nara", "nära", "near", "NAIR-ah", "Vi bor nära torget.", "We live near the square."),
              card("p2-langt", "långt", "far", "lawngt", "Det är inte långt.", "It is not far."),
              card("p2-var", "var", "where", "vahr", "Var ligger torget?", "Where is the square?"),
              card("p2-karta", "karta", "map", "KAR-tah", "Har du en karta?", "Do you have a map?"),
              card("p2-vag", "väg", "road", "vayg", "Vilken väg?", "Which road?")
            ]
          }
        ]
      }
    ]
  };
});
