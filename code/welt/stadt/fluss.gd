extends "res://welt/stadt/gehweg.gd"
# Boden, Fluss, Brücken, Geländer

func _boden() -> void:
	var gras := Mat.flaeche("gras", Color(0.55, 0.72, 0.42))
	Bau.kasten(self, Vector3((-125 + FLUSS_A) / 2, -1.5, 0), Vector3(FLUSS_A + 125, 3, 230), gras, true).layers = 2
	Bau.kasten(self, Vector3((125 + FLUSS_B) / 2, -1.5, 0), Vector3(125 - FLUSS_B, 3, 230), gras, true).layers = 2

func _fluss() -> void:
	var wasser := StandardMaterial3D.new()
	wasser.albedo_color = Color(0.05, 0.2, 0.26, 0.92)
	wasser.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	wasser.roughness = 0.04
	wasser.metallic = 0.3
	wasser.normal_enabled = true
	wasser.normal_texture = Mat.tex("wasser_normal.jpg")
	wasser.uv1_scale = Vector3(6, 60, 1)
	Bau.kasten(self, Vector3(48, -1.3, 0), Vector3(16, 0.2, 230), wasser).layers = 2
	var tw := create_tween().set_loops()
	tw.tween_property(wasser, "uv1_offset", Vector3(0, 1, 0), 6.0).from(Vector3.ZERO)
	Bau.kasten(self, Vector3(48, -3.9, 0), Vector3(16, 0.4, 230), Mat.farbe(Color(0.08, 0.1, 0.08)), true)
	var stein := Mat.flaeche("gehweg", Color(0.7, 0.68, 0.65))
	bruecken.sort()
	self.wasser.append([Transform3D(), Rect2(FLUSS_A, -115, FLUSS_B - FLUSS_A, 230), -1.2, -3.6])
	for x in [FLUSS_A + 0.3, FLUSS_B - 0.3]:
		Bau.kasten(self, Vector3(x, -1.3, 0), Vector3(0.6, 2.7, 230), stein)
		var von := -115.0
		for b in bruecken + [122.0]:
			var bis: float = b - 7.0
			if bis > von:
				_gelaender(Vector3(x, 0, (von + bis) / 2), bis - von, false)
			von = b + 7.0
	for bz in bruecken:
		Bau.kasten(self, Vector3(48, -0.3, bz), Vector3(17, 0.6, 13.6), stein, true).layers = 2
		for s in [-6.8, 6.8]:
			_gelaender(Vector3(48, 0, bz + s), 16.0, true)
			var rot := Mat.farbe(Color(0.55, 0.12, 0.08), 0.35, 0.6)
			for i in 24:
				var a := Vector3(FLUSS_A + 16 * i / 24.0, 0.9 + sin(i / 24.0 * PI) * 3.2, bz + s)
				var c := Vector3(FLUSS_A + 16 * (i + 1) / 24.0, 0.9 + sin((i + 1) / 24.0 * PI) * 3.2, bz + s)
				var k := Bau.kasten(self, (a + c) / 2, Vector3(a.distance_to(c) + 0.1, 0.35, 0.35), rot)
				k.rotation.z = atan2(c.y - a.y, c.x - a.x)
				if i % 3 == 1:
					Bau.zylinder(self, Vector3(a.x, a.y / 2 + 0.3, bz + s), 0.07, a.y - 0.6, rot)

func _gelaender(mitte: Vector3, laenge: float, laengs_x: bool) -> void:
	var metall := Mat.farbe(Color(0.18, 0.2, 0.22), 0.4, 0.8)
	var gr := Vector3(laenge, 0.08, 0.1) if laengs_x else Vector3(0.1, 0.08, laenge)
	Bau.kasten(self, mitte + Vector3(0, 1.1, 0), gr, metall)
	Bau.kasten(self, mitte + Vector3(0, 0.6, 0), gr, metall)
	var i := -laenge / 2
	while i <= laenge / 2:
		var v := Vector3(i, 0, 0) if laengs_x else Vector3(0, 0, i)
		Bau.kasten(self, mitte + v + Vector3(0, 0.55, 0), Vector3(0.1, 1.1, 0.1), metall)
		i += 2.0
	var sb := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = gr + Vector3(0, 1.05, 0)
	cs.shape = s
	sb.add_child(cs)
	sb.position = mitte + Vector3(0, 0.57, 0)
	add_child(sb)
