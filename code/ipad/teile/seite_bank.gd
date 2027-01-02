extends "res://ipad/teile/seite_karte.gd"
# Seite Bank

func _bank() -> void:
	var v := _karte_box(inhalt)
	_text(v, "Kontostand", 26)
	_text(v, "%.2f €" % Speichern.geld, 72, Color(0.05, 0.5, 0.2))
	_text(v, "Insgesamt verdient: %.2f €" % Speichern.verdient, 24)
	_knopf(inhalt, "Spiel speichern und beenden", func(): Speichern.speichern(); get_tree().quit(), Color(0.8, 0.3, 0.2))
