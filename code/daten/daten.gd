class_name Daten
# Alle Zahlen und Texte zum Anpassen.

const VERSION := 7          # bei jeder Veröffentlichung um 1 erhöhen
const UPDATE_ADRESSE := "https://raw.githubusercontent.com/vbmuc/game/vom-sofa-zum-chef/updates/"

const JOBS := [
	{"id": "zeitungen", "name": "Zeitungen austragen", "text": "Wirf 8 Zeitungen an die Briefkästen (Linksklick).", "lohn": 1.0, "bonus": 4.0, "zeit": 300.0},
	{"id": "flaschen", "name": "Flaschen sammeln", "text": "Sammle 12 Pfandflaschen im Park (E).", "lohn": 0.5, "bonus": 2.0, "zeit": 240.0},
	{"id": "flyer", "name": "Flyer verteilen", "text": "Bring 8 Flyer an die Haustüren (E).", "lohn": 1.0, "bonus": 2.0, "zeit": 300.0},
]
const GESPERRT := [
	{"name": "Pizza austragen", "text": "Ab 60 € Gesamtverdienst (kommt bald)"},
	{"name": "Autowäsche", "text": "Eimer und Schwamm, 40 € (kommt bald)"},
	{"name": "Waschstraße", "text": "2.500 € (kommt bald)"},
]
const TASTEN := {
	"vor": ["Vorwärts", KEY_W], "zurueck": ["Rückwärts", KEY_S],
	"links": ["Links", KEY_A], "rechts": ["Rechts", KEY_D],
	"rennen": ["Rennen", KEY_SHIFT], "springen": ["Springen", KEY_SPACE],
	"benutzen": ["Benutzen", KEY_E], "fahrrad": ["Fahrrad auf/ab", KEY_F],
	"karte": ["Karte", KEY_M], "ipad": ["iPad", KEY_TAB],
}
const TAGESDAUER := 480.0   # Sekunden für 24 Spielstunden
