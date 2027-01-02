extends "res://jobs/rasen/schnitt.gd"
# Prozent-Liste oben rechts

func _tafel_bauen() -> void:
	var ebene := CanvasLayer.new()
	ebene.layer = 3
	add_child(ebene)
	tafel = PanelContainer.new()
	var st := StyleBoxFlat.new()
	st.bg_color = Color(0.05, 0.07, 0.05, 0.72)
	st.set_corner_radius_all(14)
	st.set_content_margin_all(16)
	tafel.add_theme_stylebox_override("panel", st)
	tafel.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tafel.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	tafel.offset_left = -340
	tafel.offset_right = -18
	tafel.offset_top = 18
	ebene.add_child(tafel)
	var v := VBoxContainer.new()
	tafel.add_child(v)
	tafel_text = Label.new()
	tafel_text.add_theme_font_size_override("font_size", 22)
	v.add_child(tafel_text)
	balken = ProgressBar.new()
	balken.custom_minimum_size = Vector2(290, 26)
	v.add_child(balken)
	tafel.visible = false

func liste() -> String:
	var z := "Rasen mähen"
	for i in gaerten.size():
		var s: String = {"offen": "noch offen", "angenommen": "%d %%" % prozent(i), "fertig": "✓ 100 %"}[gaerten[i]["zustand"]]
		z += "\n%s:  %s" % [gaerten[i]["name"], s]
	return z
