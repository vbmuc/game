extends CanvasLayer
# Knöpfe, Texte, Kästen
# Das iPad: Jobs, Karte (Satellit, Auftrag, Tasten) und Bank.
signal job_gewaehlt(id: String)
signal job_abbrechen
var spiel: Node
var offen := false
var seite := "jobs"
var wurzel: Control
var inhalt: Control
var luftbild: Texture2D
var warte_taste := ""
func oeffnen(_s: String) -> void:
	pass
func zeichnen() -> void:
	pass

func _stil(c: Color, rund: int, rahmen := 0, rc := Color.BLACK) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(rund)
	s.set_border_width_all(rahmen)
	s.border_color = rc
	s.set_content_margin_all(rahmen + 16)
	return s

func _text(eltern: Node, t: String, gr := 22, c := Color(0.1, 0.11, 0.14)) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", gr)
	l.add_theme_color_override("font_color", c)
	eltern.add_child(l)
	return l

func _knopf(eltern: Node, t: String, f: Callable, c := Color(0.1, 0.45, 0.95), gr := 22) -> Button:
	var b := Button.new()
	b.text = t
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", gr)
	for z in [["normal", c], ["hover", c.lightened(0.12)], ["pressed", c.darkened(0.2)], ["disabled", Color(0.68, 0.69, 0.72)]]:
		var s := _stil(z[1], 12)
		s.set_content_margin_all(8)
		s.content_margin_left = 18
		s.content_margin_right = 18
		b.add_theme_stylebox_override(z[0], s)
	b.add_theme_color_override("font_color", Color.WHITE)
	b.pressed.connect(f)
	eltern.add_child(b)
	return b

func _karte_box(eltern: Node, c := Color.WHITE) -> VBoxContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _stil(c, 18))
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	eltern.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	p.add_child(v)
	return v
