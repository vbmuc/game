extends "res://ipad/teile/seite_bank.gd"
# iPad öffnen, schließen, Seiten umschalten.

func _ready() -> void:
	layer = 5
	wurzel = Control.new()
	wurzel.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(wurzel)
	var dunkel := ColorRect.new()
	dunkel.color = Color(0, 0, 0, 0.45)
	dunkel.set_anchors_preset(Control.PRESET_FULL_RECT)
	wurzel.add_child(dunkel)
	var mitte := CenterContainer.new()
	mitte.set_anchors_preset(Control.PRESET_FULL_RECT)
	wurzel.add_child(mitte)
	var geraet := PanelContainer.new()
	geraet.custom_minimum_size = Vector2(1320, 800)
	geraet.add_theme_stylebox_override("panel", _stil(Color(0.93, 0.94, 0.96), 34, 18, Color(0.06, 0.06, 0.07)))
	mitte.add_child(geraet)
	inhalt = VBoxContainer.new()
	inhalt.add_theme_constant_override("separation", 14)
	geraet.add_child(inhalt)
	wurzel.visible = false

func oeffnen(s: String) -> void:
	seite = s
	offen = true
	warte_taste = ""
	wurzel.visible = true
	zeichnen()

func schliessen() -> void:
	offen = false
	warte_taste = ""
	wurzel.visible = false

func zeichnen() -> void:
	for k in inhalt.get_children():
		k.queue_free()
		inhalt.remove_child(k)
	var kopf := HBoxContainer.new()
	kopf.add_theme_constant_override("separation", 12)
	inhalt.add_child(kopf)
	for t in [["jobs", "Jobs"], ["karte", "Karte"], ["bank", "Bank"]]:
		_knopf(kopf, t[1], func(): oeffnen(t[0]), Color(0.1, 0.45, 0.95) if seite == t[0] else Color(0.45, 0.47, 0.52))
	var platz := Control.new()
	platz.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	kopf.add_child(platz)
	_text(kopf, "%s Uhr    %.2f €" % [spiel.wetter.uhr(), Speichern.geld], 26)
	_knopf(kopf, "✕", func(): spiel.ipad_zu(), Color(0.3, 0.32, 0.36))
	match seite:
		"jobs": _jobs()
		"karte": _karte()
		"bank": _bank()

func _input(e: InputEvent) -> void:
	if offen and warte_taste != "" and e is InputEventKey and e.pressed:
		if e.physical_keycode != KEY_ESCAPE:
			for a in Speichern.tasten:
				if Speichern.tasten[a] == e.physical_keycode:
					Speichern.tasten[a] = Speichern.tasten[warte_taste]
			Speichern.tasten[warte_taste] = e.physical_keycode
			Speichern.anwenden()
			Speichern.speichern()
		warte_taste = ""
		zeichnen()
		get_viewport().set_input_as_handled()
