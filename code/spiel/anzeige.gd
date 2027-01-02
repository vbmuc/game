extends Node3D
# Texte auf dem Bildschirm
# Verbindet alle Bereiche.
var stadt: Node3D
var wetter: Node3D
var verkehr: Node3D
var leute: Node3D
var spieler: CharacterBody3D
var wiese: MultiMeshInstance3D
var rasen: Node3D
var ipad: CanvasLayer
var dialog: CanvasLayer
var klang: Node3D
var job: Job = null
var hinweis: Label
var auftrag: Label
var meldung: Label
var intro: Node = null
var bereit := false
var test := false
var korn: CanvasLayer
var stufe := 6   # nur für den Grafik-Test

func _anzeige() -> void:
	korn = CanvasLayer.new()
	korn.layer = 1
	add_child(korn)
	var r := ColorRect.new()
	r.set_anchors_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m := ShaderMaterial.new()
	m.shader = preload("res://daten/kino.gdshader")
	r.material = m
	korn.add_child(r)
	var hud := CanvasLayer.new()
	hud.layer = 2
	add_child(hud)
	var punkt := ColorRect.new()
	punkt.size = Vector2(4, 4)
	punkt.mouse_filter = Control.MOUSE_FILTER_IGNORE   # sonst schluckt das Fadenkreuz die Maus
	punkt.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_KEEP_SIZE)
	hud.add_child(punkt)
	hinweis = _label(hud, Control.PRESET_CENTER_BOTTOM, -130, 26)
	auftrag = _label(hud, Control.PRESET_CENTER_TOP, 18, 22)
	meldung = _label(hud, Control.PRESET_CENTER_TOP, 130, 34)

func _label(eltern: Node, anker: int, y: float, gr: int) -> Label:
	var l := Label.new()
	l.set_anchors_preset(anker)
	l.grow_horizontal = Control.GROW_DIRECTION_BOTH
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.offset_top = y
	l.offset_bottom = y + gr * 1.5
	l.add_theme_font_size_override("font_size", gr)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	l.add_theme_constant_override("outline_size", 8)
	eltern.add_child(l)
	return l

func melden(t: String) -> void:
	meldung.text = t
	meldung.modulate.a = 1.0
	var tw := create_tween()
	tw.tween_interval(4.0)
	tw.tween_property(meldung, "modulate:a", 0.0, 1.0)
