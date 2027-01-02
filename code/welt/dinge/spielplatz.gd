class_name Spielplatz
# Spielplatz: Schaukel, Rutschturm, Sandkasten mit Hügeln, Wipptier, Bank.

static func bauen(st: Node, t: Transform3D) -> void:
	var rng: RandomNumberGenerator = st.rng
	var holz := Mat.flaeche("holz", Color(0.85, 0.66, 0.45))
	var stahl := Mat.farbe(Color(0.62, 0.64, 0.68), 0.3, 0.9)
	var rot := Mat.farbe(Color(0.7, 0.07, 0.05), 0.4)
	var blau := Mat.farbe(Color(0.06, 0.28, 0.62), 0.35)
	var gelb := Mat.farbe(Color(0.92, 0.65, 0.06), 0.4)
	var gummi := Mat.farbe(Color(0.03, 0.03, 0.035), 0.8)
	var sand := Mat.flaeche("putz", Color(0.95, 0.78, 0.5))
	# Fallschutz aus Sand mit Holzrahmen
	st.frei_von_gras.append([t, Rect2(-4.3, -4.3, 8.6, 8.6)])
	st.kiste(t, Vector3(0, 0.015, 0), Vector3(8.6, 0.05, 8.6), Mat.flaeche("putz", Color(0.8, 0.62, 0.4)), 0.0, false)
	for s in [-1.0, 1.0]:
		st.kiste(t, Vector3(s * 4.3, 0.07, 0), Vector3(0.14, 0.2, 8.7), holz, 0.0, false)
		st.kiste(t, Vector3(0, 0.07, s * 4.3), Vector3(8.7, 0.2, 0.14), holz, 0.0, false)
	_schaukel(st, t * Transform3D(Basis(), Vector3(-1.9, 0, -2.5)), rot, gummi, stahl)
	_turm(st, t * Transform3D(Basis(), Vector3(2.6, 0, -2.4)), holz, rot, blau, gelb, stahl)
	_sandkasten(st, t * Transform3D(Basis(), Vector3(-2.3, 0, 2.3)), holz, sand, rng)
	# Wipptier auf einer Feder
	var w := t * Transform3D(Basis(Vector3.UP, 0.6), Vector3(1.6, 0, 2.6))
	for i in 7:
		Bau.zylinder(st, w * Vector3(0, 0.08 + i * 0.055, 0), 0.11, 0.02, stahl)
	st.kiste(w, Vector3(0, 0.56, 0), Vector3(0.24, 0.26, 0.85), gelb)
	st.kiste(w, Vector3(0, 0.85, -0.42), Vector3(0.2, 0.42, 0.26), gelb)
	st.kiste(w, Vector3(0, 0.88, -0.3), Vector3(0.5, 0.05, 0.05), gummi, 0.0, false)
	# Bank
	var b := t * Transform3D(Basis(), Vector3(3.3, 0, 3.6))
	st.kiste(b, Vector3(0, 0.44, 0), Vector3(1.5, 0.07, 0.42), holz)
	st.kiste(b, Vector3(0, 0.78, 0.24), Vector3(1.5, 0.34, 0.06), holz)
	for s in [-0.6, 0.6]:
		st.kiste(b, Vector3(s, 0.2, 0), Vector3(0.08, 0.42, 0.38), gummi)

static func _stab(st: Node, a: Vector3, b: Vector3, r: float, mat: Material) -> void:
	var m := Bau.zylinder(st, (a + b) / 2, r, a.distance_to(b), mat)
	m.quaternion = Quaternion(Vector3.UP, (b - a).normalized())

static func _schaukel(st: Node, t: Transform3D, rot: Material, gummi: Material, stahl: Material) -> void:
	var h := 2.35
	for s in [-1.0, 1.0]:
		for z in [-0.95, 0.95]:
			_stab(st, t * Vector3(s * 1.75, 0, z), t * Vector3(s * 1.55, h, 0), 0.05, rot)
			st.fest(t, Vector3(s * 1.68, h / 2, z * 0.5), Vector3(0.14, h, 0.14))
		_stab(st, t * Vector3(s * 1.66, 1.0, -0.55), t * Vector3(s * 1.66, 1.0, 0.55), 0.03, rot)
	_stab(st, t * Vector3(-1.7, h, 0), t * Vector3(1.7, h, 0), 0.055, rot)
	for x in [-0.72, 0.72]:
		var d := Node3D.new()
		d.transform = t * Transform3D(Basis(), Vector3(x, h, 0))
		st.add_child(d)
		for s in [-0.23, 0.23]:
			for i in 30:
				var g := Bau.kasten(d, Vector3(s, -0.03 - i * 0.06, 0), Vector3(0.022 if i % 2 else 0.007, 0.062, 0.007 if i % 2 else 0.022), stahl)
				g.visibility_range_end = 30.0
			Bau.kasten(d, Vector3(s, -0.9, 0), Vector3(0.008, 1.8, 0.008), stahl)
		Bau.kasten(d, Vector3(0, -1.84, 0), Vector3(0.52, 0.045, 0.22), gummi)
		st.dinge.append({"pos": t * Vector3(x, 0.5, 0), "r": 1.5, "text": "Schaukeln", "tun": func(spiel): spiel.spieler.schaukeln(d)})

static func _turm(st: Node, t: Transform3D, holz: Material, rot: Material, blau: Material, gelb: Material, stahl: Material) -> void:
	var h := 1.45
	for x in [-0.6, 0.6]:
		for z in [-0.6, 0.6]:
			st.kiste(t, Vector3(x, 1.4, z), Vector3(0.1, 2.8, 0.1), holz)
	st.kiste(t, Vector3(0, h - 0.05, 0), Vector3(1.3, 0.1, 1.3), holz)
	# Geländer an den Seiten
	for x in [-0.62, 0.62]:
		for i in 7:
			st.kiste(t, Vector3(x, h + 0.38, -0.5 + i * 0.167), Vector3(0.03, 0.75, 0.07), gelb, 0.0, false)
		st.kiste(t, Vector3(x, h + 0.78, 0), Vector3(0.06, 0.06, 1.2), holz)
		st.fest(t, Vector3(x, h + 0.4, 0), Vector3(0.06, 0.8, 1.2))
	# Dach
	for s in [-1.0, 1.0]:
		st.kiste(t, Vector3(0, 3.02, s * 0.42), Vector3(1.6, 0.05, 1.05), rot, s * 0.55)
	# Leiter hinten: Holme und Sprossen, als Schräge begehbar
	for s in [-0.34, 0.34]:
		_stab(st, t * Vector3(s, 0, -1.55), t * Vector3(s, h + 0.05, -0.62), 0.035, holz)
	for i in 6:
		var f := (i + 0.6) / 6.0
		_stab(st, t * Vector3(-0.34, h * f, -1.55 + 0.93 * f), t * Vector3(0.34, h * f, -1.55 + 0.93 * f), 0.025, stahl)
	st.fest(t * Transform3D(Basis(Vector3.RIGHT, -0.72), Vector3(0, h / 2 - 0.13, -1.45)), Vector3.ZERO, Vector3(0.7, 0.08, 2.2))
	# Rutsche vorne: Bahn mit Seitenwangen und Auslauf
	var a := Vector3(0, h, 0.62)
	var b := Vector3(0, 0.34, 2.75)
	var l := a.distance_to(b)
	var wi := atan2(a.y - b.y, b.z - a.z)
	var r := t * Transform3D(Basis(Vector3.RIGHT, wi), (a + b) / 2)
	Bau.kasten(st, Vector3.ZERO, Vector3(0.56, 0.03, l), stahl).transform = r
	st.fest(r, Vector3.ZERO, Vector3(0.56, 0.05, l))
	for s in [-0.3, 0.3]:
		Bau.kasten(st, Vector3.ZERO, Vector3(0.04, 0.2, l), blau).transform = r * Transform3D(Basis(), Vector3(s, 0.08, 0))
		st.kiste(t, Vector3(s, 0.42, 3.05), Vector3(0.04, 0.18, 0.66), blau, 0.0, false)
	st.kiste(t, Vector3(0, 0.33, 3.05), Vector3(0.56, 0.03, 0.66), stahl)
	for s in [-0.26, 0.26]:
		st.kiste(t, Vector3(s, 0.16, 3.2), Vector3(0.05, 0.32, 0.05), blau, 0.0, false)
	var bahn := [t * Vector3(0, h, 0.1), t * a, t * (b + Vector3(0, 0.02, 0)), t * Vector3(0, 0.35, 3.3), t * Vector3(0, 0.05, 3.9)]
	st.dinge.append({"pos": t * Vector3(0, h, 0), "r": 1.1, "text": "Rutschen", "tun": func(spiel): spiel.spieler.rutschen(bahn)})
	st.dinge.append({"pos": t * Vector3(0, 0, -1.9), "r": 1.1, "text": "Leiter hochklettern", "tun": func(spiel): spiel.spieler.rutschen([spiel.spieler.global_position, t * Vector3(0, 0.1, -1.6), t * Vector3(0, h + 0.05, -0.55), t * Vector3(0, h + 0.05, 0)], 1.6)})

static func _sandkasten(st: Node, t: Transform3D, holz: Material, sand: Material, rng: RandomNumberGenerator) -> void:
	for s in [-1.0, 1.0]:
		st.kiste(t, Vector3(s * 1.5, 0.15, 0), Vector3(0.22, 0.3, 3.2), holz)
		st.kiste(t, Vector3(0, 0.15, s * 1.5), Vector3(3.2, 0.3, 0.22), holz)
	# Sand als Hügellandschaft: Haufen, Mulden, Spuren
	var hues := []
	for i in 6:
		hues.append([Vector2(rng.randf_range(-0.95, 0.95), rng.randf_range(-0.95, 0.95)), rng.randf_range(0.25, 0.5), rng.randf_range(0.1, 0.3)])
	for i in 3:
		hues.append([Vector2(rng.randf_range(-1, 1), rng.randf_range(-1, 1)), rng.randf_range(0.2, 0.32), -0.09])
	var rausch := FastNoiseLite.new()
	rausch.frequency = 2.2
	var n := 40
	var hoehe := func(x: float, z: float) -> float:
		var y := 0.16 + rausch.get_noise_2d(x, z) * 0.05
		for q in hues:
			y += q[2] * exp(-Vector2(x, z).distance_squared_to(q[0]) / (q[1] * q[1]))
		return maxf(0.06, y)
	var su := SurfaceTool.new()
	su.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in n + 1:
		for k in n + 1:
			var x := -1.42 + 2.84 * i / n
			var z := -1.42 + 2.84 * k / n
			su.set_uv(Vector2(x, z))
			su.add_vertex(Vector3(x, hoehe.call(x, z), z))
	for i in n:
		for k in n:
			var a := i * (n + 1) + k
			for j in [a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2]:
				su.add_index(j)
	su.generate_normals()
	su.generate_tangents()
	var mi := MeshInstance3D.new()
	mi.mesh = su.commit()
	var m: StandardMaterial3D = sand.duplicate()
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = m
	mi.transform = t
	st.add_child(mi)
	# Sandburg, Eimer, Schaufel, Förmchen
	var q0: Vector2 = hues[0][0] * 0.6
	var by: float = hoehe.call(q0.x, q0.y)
	for i in 5:
		var p := Vector3(q0.x + (0.0 if i == 0 else cos(i * PI / 2) * 0.22), by, q0.y + (0.0 if i == 0 else sin(i * PI / 2) * 0.22))
		Bau.zylinder(st, t * (p + Vector3(0, 0.1, 0)), 0.1, 0.26 if i == 0 else 0.18, sand, 0.075)
		Bau.zylinder(st, t * (p + Vector3(0, 0.26 if i == 0 else 0.21, 0)), 0.075, 0.08, sand, 0.0)
	var e := Vector3(0.9, hoehe.call(0.9, -0.8) + 0.1, -0.8)
	Bau.zylinder(st, t * e, 0.09, 0.2, Mat.farbe(Color(0.8, 0.08, 0.08), 0.4), 0.12)
	var sch := Bau.kasten(st, t * (Vector3(0.5, hoehe.call(0.5, -0.9) + 0.03, -0.9)), Vector3(0.1, 0.02, 0.16), Mat.farbe(Color(0.1, 0.5, 0.8), 0.4), false, 0.7)
	Bau.kasten(sch, Vector3(0, 0.01, 0.17), Vector3(0.03, 0.025, 0.2), Mat.farbe(Color(0.95, 0.7, 0.1), 0.4))
