extends CanvasLayer
# Story-Szene: Man kann sich nicht bewegen, die Kamera ist vorgegeben.
signal fertig
var spiel: Node
var kamera: Camera3D
var nachbarin: Node3D
var text: Label
var name_l: Label
var nr := -1
var zeilen := []

# Szenen relativ zum Zuhause: [Name, Text, Kameraort, Blickziel]
func _zeilen() -> Array:
	var s: Node = spiel.stadt
	var h: Dictionary = s.zuhause
	return [
		["Du", "Schon wieder nichts zu tun … und auf dem Konto: null Euro.", s.vor_haus(h, 24, 26, 16), s.vor_haus(h, 0, 0, 2)],
		["Frau Berger", "Na, du langweilst dich? Ich kenne da ein paar Leute, die Hilfe brauchen.", s.vor_haus(h, 1.8, 11.0, 1.9), s.vor_haus(h, -0.4, 6.4, 1.2)],
		["Frau Berger", "Nimm dein iPad. Drück die iPad-Taste und such dir einen Job aus: Zeitungen, Flaschen oder Flyer.", s.vor_haus(h, 0.9, 9.6, 1.8), s.vor_haus(h, -0.4, 6.4, 1.25)],
		["Frau Berger", "Mit M siehst du die Karte. Und dein altes Fahrrad steht noch vor der Tür!", s.vor_haus(h, 0, 12.5, 2.6), s.vor_haus(h, 4.2, 6.6, 0.7)],
	]

func _ready() -> void:
	layer = 4
	nachbarin = preload("res://leute/leute.gd").figur("female04", "talk")
	nachbarin.position = spiel.stadt.vor_haus(spiel.stadt.zuhause, -0.4, 6.4)
	zeilen = _zeilen()
	spiel.add_child(nachbarin)
	kamera = Camera3D.new()
	kamera.fov = 62
	spiel.add_child(kamera)
	kamera.current = true
	var licht := OmniLight3D.new()
	licht.position = Vector3(0.6, 2.2, -2.0)
	licht.light_color = Color(1.0, 0.9, 0.75)
	licht.light_energy = 1.8
	licht.omni_range = 6.0
	nachbarin.add_child(licht)
	for oben in [true, false]:
		var b := ColorRect.new()
		b.color = Color.BLACK
		b.set_anchors_preset(Control.PRESET_TOP_WIDE if oben else Control.PRESET_BOTTOM_WIDE)
		if oben:
			b.offset_bottom = 90
		else:
			b.offset_top = -190
		add_child(b)
	var v := VBoxContainer.new()
	v.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	v.offset_top = -175
	v.offset_left = 120
	v.offset_right = -120
	add_child(v)
	name_l = Label.new()
	name_l.add_theme_font_size_override("font_size", 24)
	name_l.add_theme_color_override("font_color", Color(1, 0.8, 0.35))
	v.add_child(name_l)
	text = Label.new()
	text.add_theme_font_size_override("font_size", 30)
	text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(text)
	var h := Label.new()
	h.text = "Enter oder Klick: weiter     Esc: überspringen"
	h.modulate = Color(1, 1, 1, 0.5)
	v.add_child(h)
	weiter()

func weiter() -> void:
	nr += 1
	if nr >= zeilen.size():
		ende()
		return
	var z: Array = zeilen[nr]
	name_l.text = z[0]
	text.text = z[1]
	text.visible_ratio = 0.0
	create_tween().tween_property(text, "visible_ratio", 1.0, 1.2)
	var ziel := Transform3D(Basis(), z[2]).looking_at(z[3], Vector3.UP)
	if nr == 0:
		kamera.global_transform = ziel.translated(Vector3(6, 3, 6))
	create_tween().set_trans(Tween.TRANS_SINE).tween_property(kamera, "global_transform", ziel, 2.2)
	nachbarin.rotation.y = atan2(-(z[2].x - nachbarin.position.x), -(z[2].z - nachbarin.position.z))

func ende() -> void:
	for k in nachbarin.get_children():
		if k is OmniLight3D:
			k.queue_free()
	kamera.queue_free()
	fertig.emit()
	queue_free()

func _input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo:
		if e.physical_keycode == KEY_ESCAPE:
			ende()
		elif e.physical_keycode in [KEY_ENTER, KEY_SPACE, KEY_KP_ENTER]:
			weiter()
		get_viewport().set_input_as_handled()
	elif e is InputEventMouseButton and e.pressed:
		weiter()
		get_viewport().set_input_as_handled()
