extends CanvasLayer
# Gespräch: unten steht, was die Person sagt, darunter deine Antworten (Tasten 1, 2, 3).
var spiel: Node
var wer: Dictionary = {}
var satz: Dictionary = {}
var phase := ""            # "" | frage | schluss
var zeit := 0.0
var kasten: PanelContainer
var name_l: Label
var text_l: Label
var antworten_l: Label

func _ready() -> void:
	layer = 4
	kasten = PanelContainer.new()
	var st := StyleBoxFlat.new()
	st.bg_color = Color(0.03, 0.04, 0.06, 0.78)
	st.set_corner_radius_all(16)
	st.set_content_margin_all(20)
	kasten.add_theme_stylebox_override("panel", st)
	kasten.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	kasten.grow_horizontal = Control.GROW_DIRECTION_BOTH
	kasten.grow_vertical = Control.GROW_DIRECTION_BEGIN
	kasten.offset_bottom = -40
	kasten.custom_minimum_size.x = 860
	kasten.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(kasten)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	kasten.add_child(v)
	name_l = _zeile(v, 20, Color(1, 0.8, 0.4))
	text_l = _zeile(v, 28, Color.WHITE)
	antworten_l = _zeile(v, 22, Color(0.75, 0.88, 1.0))
	kasten.visible = false

func _zeile(v: Node, gr: int, c: Color) -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", gr)
	l.add_theme_color_override("font_color", c)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 820
	v.add_child(l)
	return l

func offen() -> bool:
	return phase != ""

func starten(person: Dictionary, s: Dictionary) -> void:
	wer = person
	satz = s
	phase = "frage"
	zeit = 14.0
	var t := ""
	for i in s["antworten"].size():
		t += "[%d]  %s\n" % [i + 1, s["antworten"][i][0]]
	antworten_l.text = t.strip_edges()
	_sagen(s["sagt"], s["art"])

func _sagen(t: String, art: String) -> void:
	name_l.text = wer["name"]
	text_l.text = t
	text_l.visible_ratio = 0.0
	create_tween().tween_property(text_l, "visible_ratio", 1.0, t.length() * 0.022)
	kasten.visible = true
	spiel.leute.bewegen(wer, art)
	if not Stimme.sagen(t, wer["weiblich"], wer["stimme"]):
		spiel.klang.murmeln(wer["n"].global_position, wer["weiblich"], t.length())

func antworten(i: int) -> void:
	if phase != "frage" or i >= satz["antworten"].size():
		return
	var a: Array = satz["antworten"][i]
	if a.size() > 3:
		if a[3] == "euro":
			if Speichern.geld < 1.0:
				_schluss("Du hast ja selber nichts! Trotzdem lieb von dir.", "lachen")
				return
			Speichern.geld -= 1.0
		elif a[3] == "geschenk":
			Speichern.geld += 2.0
			spiel.melden("+2,00 €")
			satz = {}
		Speichern.speichern()
	_schluss(a[1], a[2])

func _schluss(t: String, art: String) -> void:
	phase = "schluss"
	antworten_l.text = ""
	zeit = 2.2 + t.length() * 0.055
	_sagen(t, art)

func beenden() -> void:
	phase = ""
	kasten.visible = false
	if not wer.is_empty():
		spiel.leute.weitergehen(wer)
	wer = {}

func aktualisieren(delta: float, p: Vector3) -> void:
	if phase == "":
		return
	zeit -= delta
	if wer["n"].global_position.distance_to(p) > 5.0:
		beenden()
	elif zeit <= 0:
		if phase == "frage":
			_schluss(Gespraeche.ENDE[randi() % Gespraeche.ENDE.size()], "achsel")
		else:
			beenden()

func _input(e: InputEvent) -> void:
	if phase == "frage" and e is InputEventKey and e.pressed and not e.echo and not spiel.ipad.offen:
		var i: int = e.physical_keycode - KEY_1
		if i >= 0 and i < 4:
			antworten(i)
			get_viewport().set_input_as_handled()
