class_name Gespraeche
# Was die Leute sagen. Hier einfach Texte ändern oder neue dazuschreiben.
# sagt: Text, art: Bewegung (wuetend, talk, achsel, lachen, winken, umsehen), antworten: [deine Antwort, was dann kommt, art]
# Sonderfall vierter Wert: "euro" = du gibst 1 €, "geschenk" = du bekommst 2 €
const REMPLER := [
	{"sagt": "Ey, was soll das? Hast du keine Augen im Kopf?", "art": "wuetend", "antworten": [
		["Sorry, war keine Absicht!", "Na gut. Aber guck nächstes Mal, wo du hinläufst.", "achsel"],
		["Du bist doch in mich reingelaufen!", "Pff! Ich geh hier jeden Tag lang, Kollege.", "wuetend"],
		["Der Gehweg gehört allen.", "Dann nimm gefälligst deine Hälfte!", "wuetend"]]},
	{"sagt": "Hallo? Ich lauf hier!", "art": "wuetend", "antworten": [
		["Und ich steh hier.", "Ja, das seh ich. Wie ein Laternenpfahl.", "lachen"],
		["Oh, entschuldige!", "Schon okay. Schönen Tag noch.", "winken"]]},
	{"sagt": "Alter, willst du mit mir tanzen, oder was wird das hier?", "art": "lachen", "antworten": [
		["Klar, zeig mal was!", "Haha, träum weiter. Ich führe sonst immer.", "lachen"],
		["Äh, nein danke.", "Besser so. Ich bin eh zu gut für dich.", "achsel"]]},
	{"sagt": "Vorsicht! Jetzt hätte ich fast meinen Kaffee verschüttet.", "art": "wuetend", "antworten": [
		["Du hast doch gar keinen Kaffee.", "Ja, weil ich ihn schon verschüttet hab. Wegen Leuten wie dir!", "wuetend"],
		["Tut mir leid!", "Kein Ding. Aber der nächste geht auf dich.", "talk"]]},
	{"sagt": "Na super. Erst der Regen gestern und jetzt du.", "art": "achsel", "antworten": [
		["Ich bin wenigstens trocken.", "Hm. Auch wieder wahr.", "lachen"],
		["Schlechten Tag gehabt?", "Frag nicht. Mein Nachbar mäht sonntags um sieben den Rasen.", "talk"]]},
	{"sagt": "Abstand, bitte! Ich kenn dich ja gar nicht.", "art": "umsehen", "antworten": [
		["Ich bin neu im Geschäft. Ich trag Zeitungen aus.", "Ach, du bist das! Meine lag neulich im Gebüsch.", "wuetend"],
		["Chill mal.", "Ich bin gechillt! SEHR gechillt!", "wuetend"]]},
	{"sagt": "Boah, pass doch auf, du Schlafmütze!", "art": "wuetend", "antworten": [
		["Selber Schlafmütze!", "Das sagst du nur, weil dir nichts Besseres einfällt.", "lachen"],
		["Ich bin halt grad erst vom Sofa aufgestanden.", "Das merkt man. Kopf hoch, wird schon.", "achsel"]]},
]
const HUND := [
	{"sagt": "Hey, Vorsicht, mein Hund! Der tut nichts, der will nur spielen.", "art": "wuetend", "antworten": [
		["Wie heißt er denn?", "Rüdiger. Und er mag dich offensichtlich mehr als ich.", "lachen"],
		["Das sagen sie alle.", "Bei dir würde ich auch bellen.", "achsel"]]},
	{"sagt": "Du, nicht so dicht! Sonst wickelt er dich in die Leine.", "art": "talk", "antworten": [
		["Süßer Kerl!", "Ja, oder? Hat heute schon drei Schuhe gefressen.", "lachen"],
		["Okay, okay.", "Danke. Komm, Rüdiger!", "winken"]]},
]
const JOGGER := [
	{"sagt": "Ey! Du machst mir meine Bestzeit kaputt!", "art": "wuetend", "antworten": [
		["Lauf halt drumrum.", "Drumrum ist länger! Denk mal nach!", "wuetend"],
		["Respekt, ich könnte das nicht.", "Fang klein an. Zum Kiosk und zurück.", "lachen"]]},
]
const ANSPRECHEN := [
	{"sagt": "Ja? Was gibt's?", "art": "talk", "antworten": [
		["Wie kommt man hier an Geld?", "Mit Arbeit, mein Freund. Frag mal die Nachbarn mit dem hohen Rasen, die zahlen zwanzig Euro.", "talk"],
		["Was geht hier so ab?", "Nicht viel. Ab und zu parkt einer schief, dann reden wir wochenlang drüber.", "lachen"],
		["Nichts, wollte nur nerven.", "Hat geklappt. Glückwunsch.", "achsel"]]},
	{"sagt": "Oh, hallo! Dich hab ich hier noch nie gesehen.", "art": "winken", "antworten": [
		["Ich wohn hier schon ewig.", "Dann gehst du wohl nicht oft raus, was?", "lachen"],
		["Schöne Stadt, oder?", "Ja! Bis auf die Autofahrer. Und die Tauben. Und die Leute.", "talk"]]},
	{"sagt": "Hast du mal einen Euro?", "art": "talk", "antworten": [
		["Hier, nimm.", "Echt jetzt? Du bist ja korrekt! Danke!", "jubel", "euro"],
		["Ich bin selber pleite.", "Willkommen im Club.", "achsel"],
		["Geh arbeiten!", "Geh du doch arbeiten!", "wuetend"]]},
	{"sagt": "Psst. Du siehst aus, als könntest du ein bisschen Kleingeld brauchen.", "art": "umsehen", "antworten": [
		["Immer!", "Hier, zwei Euro. Aber erzähl's keinem.", "lachen", "geschenk"],
		["Ich verdien mein Geld selbst.", "Stolz ist er auch noch. Gefällt mir.", "achsel"]]},
	{"sagt": "Was guckst du so? Hab ich was im Gesicht?", "art": "umsehen", "antworten": [
		["Ja, schlechte Laune.", "Die ist angeboren.", "achsel"],
		["Nein, alles super!", "Dann guck woanders hin. War nett mit dir.", "winken"]]},
	{"sagt": "Schau mal, das Wetter! Typisch, oder?", "art": "talk", "antworten": [
		["Ich mag Regen.", "Du bist komisch. Aber auf die gute Art.", "lachen"],
		["Morgen wird's besser.", "Das sagen die im Radio auch immer.", "achsel"]]},
]
const ENDE := ["Dann halt nicht.", "Keine Antwort ist auch eine Antwort.", "Hallo? Erde an Nachbar? Na, dann tschüss.", "Redet nicht mit jedem, was?"]
