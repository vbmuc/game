extends "res://welt/haeuser/eingang.gd"
# Sattel- und Flachdach

func _satteldach(n: Node3D, t_h: Transform3D, w: float, t: float, h: float, farbe: Color, wand: Material) -> void:
	var rh := rng.randf_range(2.2, 3.4)
	# Giebel aus Wandmaterial, darüber zwei Dachflächen
	var p := MeshInstance3D.new()
	var pm := PrismMesh.new()
	pm.size = Vector3(t, rh, w - 0.02)
	p.mesh = pm
	p.material_override = wand
	p.rotation.y = PI / 2   # First parallel zur Straße
	p.position = Vector3(0, h + rh / 2, 0)
	n.add_child(p)
	var halb := t / 2 + 0.45
	var winkel := atan2(rh, halb)
	for s in [-1.0, 1.0]:
		var k := Bau.kasten(n, Vector3(0, h + rh / 2 + 0.06, s * halb / 2), Vector3(w + 0.6, 0.16, Vector2(halb, rh).length() + 0.08), Mat.flaeche("dach", farbe))
		k.rotation.x = s * winkel
	teil("anthrazit", t_h, Vector3(0, h + rh + 0.12, 0), Vector3(w + 0.62, 0.12, 0.24))
	for s in [-PI / 2, PI / 2]:
		fenster(t_h * Transform3D(Basis(Vector3.UP, s), Vector3.ZERO), Vector3(0, h + rh * 0.3, w / 2 + 0.01), 0.8, 0.7)
	block(n, Vector3(w * 0.28, h + rh * 0.8, -0.6), Vector3(0.6, 1.5, 0.6), Mat.flaeche("ziegel"))

func _flachdach(n: Node3D, t_h: Transform3D, w: float, t: float, h: float) -> void:
	for s in [-1.0, 1.0]:
		teil("anthrazit", t_h, Vector3(0, h + 0.15, s * t / 2), Vector3(w + 0.25, 0.3, 0.25))
		teil("anthrazit", t_h, Vector3(s * w / 2, h + 0.15, 0), Vector3(0.25, 0.3, t + 0.25))
	block(n, Vector3(-w * 0.2, h + 0.5, -t * 0.15), Vector3(1.8, 0.9, 1.4), Mat.farbe(Color(0.6, 0.62, 0.64), 0.4, 0.7))
