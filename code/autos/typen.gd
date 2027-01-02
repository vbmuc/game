extends RefCounted
# Alle Fahrzeugtypen. Maße in Metern, vorne = +x. NUR hier ändern, wenn ein Typ andere Räder, Farben usw. haben soll.
# raeder: [x, Außenkante z], r: Radradius, licht: [x, y, z] der Scheinwerfer
const TYPEN := {
	"sport": {"lang": 4.3, "breit": 1.95, "hoch": 1.3, "licht": [1.97, 0.68, 0.6], "heck": [-2.02, 0.97, 0.6]},
	"limousine": {"lang": 4.7, "breit": 1.95, "hoch": 1.5, "r": 0.36, "raeder": [[1.55, 0.96], [-1.39, 0.96]], "licht": [2.15, 0.78, 0.65], "heck": [-2.2, 0.95, 0.6]},
	"kompakt": {"lang": 4.1, "breit": 1.8, "hoch": 1.6, "r": 0.325, "raeder": [[1.23, 0.93], [-1.35, 0.93]], "licht": [1.95, 0.8, 0.65], "heck": [-1.95, 1.0, 0.6]},
	"kombi": {"lang": 4.55, "breit": 1.85, "hoch": 1.5, "r": 0.325, "raeder": [[1.43, 0.88], [-1.39, 0.88]], "licht": [2.1, 0.75, 0.65], "heck": [-2.2, 1.0, 0.6]},
	"suv": {"lang": 4.7, "breit": 2.2, "hoch": 2.0, "r": 0.437, "raeder": [[1.64, 1.05], [-1.51, 1.05]], "licht": [2.3, 1.05, 0.7], "heck": [-2.35, 1.1, 0.85]},
	"transporter": {"lang": 7.0, "breit": 2.1, "hoch": 2.7, "r": 0.37, "raeder": [[2.48, 0.98], [-1.845, 0.98]], "licht": [3.3, 0.95, 0.75], "heck": [-3.5, 1.1, 0.9]},
	"rettung": {"lang": 6.2, "breit": 2.3, "hoch": 2.4, "r": 0.36, "raeder": [[2.27, 0.93], [-1.41, 1.05]], "licht": [3.0, 0.95, 0.75], "heck": [-3.1, 1.1, 0.9]},
	"bus": {"lang": 12.0, "breit": 2.6, "hoch": 3.6, "r": 0.56, "raeder": [[3.07, 1.24], [-2.71, 1.24]], "licht": [5.95, 0.95, 0.95], "heck": [-6.0, 1.2, 1.05]},
}
# Was auf der Straße fährt: [Typ, Farbe, Besonderheit]
const MISCHUNG := [
	["limousine", Color(0.03, 0.08, 0.2), ""], ["kompakt", Color(0.6, 0.03, 0.03), ""], ["bus", Color(0.85, 0.55, 0.02), "bus"],
	["suv", Color(0.05, 0.13, 0.08), ""], ["kombi", Color(0.84, 0.79, 0.62), "taxi"], ["transporter", Color(0.85, 0.86, 0.86), "paket"],
	["sport", Color(0.55, 0.02, 0.03), ""], ["kompakt", Color(0.85, 0.85, 0.87), ""], ["kombi", Color(0.75, 0.77, 0.8), "polizei"],
	["limousine", Color(0.62, 0.64, 0.67), ""], ["rettung", Color(1, 1, 1), "rettung"], ["suv", Color(0.03, 0.03, 0.035), ""],
	["kompakt", Color(0.05, 0.3, 0.55), ""], ["sport", Color(0.8, 0.45, 0.02), ""], ["transporter", Color(0.06, 0.2, 0.42), "handwerk"],
	["kombi", Color(0.18, 0.2, 0.22), ""], ["limousine", Color(0.4, 0.02, 0.04), ""], ["kompakt", Color(0.85, 0.65, 0.05), ""],
	["suv", Color(0.7, 0.7, 0.72), ""], ["kombi", Color(0.04, 0.16, 0.1), ""],
]
