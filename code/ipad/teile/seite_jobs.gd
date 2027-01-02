extends "res://ipad/teile/basis.gd"
# Seite Jobs

func _jobs() -> void:
	_text(inhalt, "Such dir deinen ersten Job aus", 32)
	var reihe := HBoxContainer.new()
	reihe.add_theme_constant_override("separation", 14)
	inhalt.add_child(reihe)
	for j in Daten.JOBS:
		var v := _karte_box(reihe)
		_text(v, j["name"], 26)
		var t := _text(v, j["text"], 19)
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		t.custom_minimum_size = Vector2(330, 90)
		_text(v, "Bis zu %.0f €" % (_anzahl(j["id"]) * j["lohn"] + j["bonus"]), 22, Color(0.05, 0.5, 0.2))
		var b := _knopf(v, "Annehmen", func(): job_gewaehlt.emit(j["id"]), Color(0.1, 0.65, 0.3))
		b.disabled = spiel.job != null
	if spiel.job != null:
		_knopf(inhalt, "Laufenden Job beenden (bezahlt wird, was erledigt ist)", func(): job_abbrechen.emit(), Color(0.8, 0.3, 0.2))
	_text(inhalt, "Nebenaufträge bei Nachbarn (je %d € – sprich sie am Gartentor an)" % spiel.rasen.LOHN, 28)
	_text(inhalt, spiel.rasen.liste(), 20)
	_text(inhalt, "Gesperrt", 28)
	var unten := HBoxContainer.new()
	unten.add_theme_constant_override("separation", 14)
	inhalt.add_child(unten)
	for j in Daten.GESPERRT:
		var v := _karte_box(unten, Color(0.82, 0.83, 0.86))
		_text(v, "🔒 " + j["name"], 23, Color(0.35, 0.36, 0.4))
		_text(v, j["text"], 17, Color(0.35, 0.36, 0.4))

func _anzahl(id: String) -> int:
	return 12 if id == "flaschen" else 8
