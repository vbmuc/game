extends "res://ipad/teile/seite_jobs.gd"
# Seite Karte und Tastenbelegung

func karten_punkt(p: Vector3, gr: Vector2) -> Vector2:
	return Vector2((p.x / 250.0 + 0.5) * gr.x, (p.z / 230.0 + 0.5) * gr.y)

func _punkt(eltern: Control, p: Vector2, c: Color, r: float) -> void:
	var d := Panel.new()
	var s := _stil(c, int(r), 2, Color.WHITE)
	d.add_theme_stylebox_override("panel", s)
	d.size = Vector2(r, r) * 2
	d.position = p - Vector2(r, r)
	eltern.add_child(d)

func _karte() -> void:
	var reihe := HBoxContainer.new()
	reihe.add_theme_constant_override("separation", 18)
	inhalt.add_child(reihe)
	var gr := Vector2(739, 680)
	var bild := TextureRect.new()
	bild.texture = luftbild
	bild.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bild.stretch_mode = TextureRect.STRETCH_SCALE
	bild.custom_minimum_size = gr
	bild.clip_contents = true
	reihe.add_child(bild)
	for n in [["Zuhause", spiel.stadt.zuhause["pos"]], ["Park", Vector3(74, 0, 30)], ["Brücke", Vector3(48, 0, 0)], ["Hochhäuser", Vector3(76, 0, -36)], ["Fluss", Vector3(48, 0, -80)]] + spiel.rasen.gaerten.map(func(g): return ["Rasen", g["haus"]["pos"]]):
		var l := _text(bild, n[0], 18, Color.WHITE)
		l.add_theme_color_override("font_outline_color", Color.BLACK)
		l.add_theme_constant_override("outline_size", 8)
		l.position = karten_punkt(n[1], gr) - Vector2(25, 12)
	if spiel.job != null:
		for z in spiel.job.ziele:
			if not z["fertig"]:
				_punkt(bild, karten_punkt(z["pos"], gr), Color(1, 0.75, 0.05), 7)
	var sp: Vector3 = spiel.spieler.global_position
	var pfeil := Polygon2D.new()
	pfeil.polygon = PackedVector2Array([Vector2(0, -15), Vector2(10, 11), Vector2(0, 5), Vector2(-10, 11)])
	pfeil.color = Color(1, 0.15, 0.2)
	pfeil.position = karten_punkt(sp, gr)
	pfeil.rotation = -spiel.spieler.rotation.y
	bild.add_child(pfeil)
	var rechts := VBoxContainer.new()
	rechts.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rechts.add_theme_constant_override("separation", 6)
	reihe.add_child(rechts)
	_text(rechts, "Auftrag", 28)
	if spiel.job == null:
		_text(rechts, "Kein Auftrag. Unter „Jobs“ wählen.", 19)
	else:
		var j = spiel.job
		_text(rechts, "%s: %d von %d" % [j.daten["name"], j.erledigt, j.ziele.size()], 20)
		_text(rechts, "Noch %d:%02d Minuten" % [int(j.zeit) / 60, int(j.zeit) % 60], 20)
	_text(rechts, "Tasten (anklicken zum Ändern)", 26)
	var gitter := GridContainer.new()
	gitter.columns = 2
	gitter.add_theme_constant_override("h_separation", 20)
	rechts.add_child(gitter)
	for a in Daten.TASTEN:
		_text(gitter, Daten.TASTEN[a][0], 19)
		var t := "Taste drücken …" if warte_taste == a else OS.get_keycode_string(Speichern.tasten[a])
		var b := _knopf(gitter, t, func(): warte_taste = a; zeichnen.call_deferred(), Color(0.3, 0.32, 0.38), 17)
		b.custom_minimum_size = Vector2(190, 0)
	_text(rechts, "Zeitung werfen: linke Maustaste", 17)
