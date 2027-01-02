class_name Garten
# Was hinter den Häusern im Garten steht. Jeder Garten ist anders.
# t: Hauskoordinaten, r: freie Gartenfläche (x, z) hinter der Terrasse
static func bauen(st: Node, t: Transform3D, r: Rect2, nr: int) -> void:
	var rng: RandomNumberGenerator = st.rng
	var m := t * Transform3D(Basis(), Vector3(r.get_center().x, 0, r.get_center().y))
	var breit := r.size.x
	var gross := Transform3D(m.basis, m * Vector3(-breit * 0.2, 0, 0))
	var klein := Transform3D(m.basis, m * Vector3(breit * 0.33, 0, 0.3))
	match nr % 4:
		0: pool(st, gross)
		1: trampolin(st, gross)
		2: beete(st, gross)
		3: _sitzplatz(st, gross)
	match rng.randi() % 3:
		0: _schuppen(st, klein)
		1: _grill(st, klein)
		2: _baum_schaukel(st, klein)

# Aufstellpool mit Leiter: man kann reinklettern und schwimmen
static func pool(st: Node, t: Transform3D) -> void:
	var r := 2.0
	var h := 1.1
	var wand := Mat.farbe(Color(0.1, 0.35, 0.62), 0.35)
	var weiss := Mat.farbe(Color(0.9, 0.9, 0.9), 0.35)
	st.frei_von_gras.append([t, Rect2(-2.4, -2.4, 4.8, 4.8)])
	Bau.zylinder(st, t * Vector3(0, 0.015, 0), 2.45, 0.05, Mat.flaeche("gehweg", Color(0.7, 0.68, 0.62)))
	var n := 24
	for i in n:
		var a := i * TAU / n
		var s := t * Transform3D(Basis(Vector3.UP, -a), Vector3(cos(a) * r, h / 2, sin(a) * r))
		var b := TAU * r / n + 0.04
		Bau.kasten(st, Vector3.ZERO, Vector3(0.06, h, b), wand).transform = s
		Bau.kasten(st, Vector3.ZERO, Vector3(0.2, 0.05, b + 0.03), weiss).transform = s * Transform3D(Basis(), Vector3(0, h / 2, 0))
		if i % 2 == 0:
			Bau.kasten(st, Vector3.ZERO, Vector3(0.06, h, 0.1), weiss).transform = s * Transform3D(Basis(), Vector3(0.05, 0, 0))
		st.fest(s, Vector3.ZERO, Vector3(0.14, h, b + 0.05))
	Bau.zylinder(st, t * Vector3(0, 0.05, 0), r, 0.04, Mat.farbe(Color(0.35, 0.7, 0.85), 0.5))
	var w := StandardMaterial3D.new()
	w.albedo_color = Color(0.1, 0.55, 0.72, 0.55)
	w.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	w.roughness = 0.03
	w.metallic = 0.2
	w.normal_enabled = true
	w.normal_texture = Mat.tex("wasser_normal.jpg")
	w.normal_scale = 0.35
	w.uv1_scale = Vector3(1.5, 1.5, 1)
	var o := Bau.zylinder(st, t * Vector3(0, h - 0.14, 0), r - 0.03, 0.01, w)
	(o.mesh as CylinderMesh).radial_segments = 32
	st.wasser.append([t, Rect2(-r * 0.93, -r * 0.93, r * 1.86, r * 1.86), t.origin.y + h - 0.14, 0.0])
	# Leiter über den Rand
	var lz := t * Transform3D(Basis(), Vector3(0, 0, r))
	for s in [-0.25, 0.25]:
		Spielplatz._stab(st, lz * Vector3(s, 0, 0.55), lz * Vector3(s, h + 0.45, 0.12), 0.025, weiss)
		Spielplatz._stab(st, lz * Vector3(s, 0.1, -0.5), lz * Vector3(s, h + 0.45, -0.1), 0.025, weiss)
	for i in 4:
		var f := (i + 1) / 5.0
		st.kiste(lz, Vector3(0, h * f, 0.55 - 0.36 * f), Vector3(0.5, 0.03, 0.1), weiss, 0.0, false)
	st.dinge.append({"pos": lz * Vector3(0, 0, 0.9), "r": 1.3, "text": "In den Pool klettern", "tun": func(spiel): spiel.spieler.rutschen([spiel.spieler.global_position, lz * Vector3(0, 0.1, 0.6), lz * Vector3(0, h + 0.2, 0.1), lz * Vector3(0, h + 0.2, -0.3), lz * Vector3(0, 0.3, -0.9)], 1.9)})
	# Luftmatratze
	Bau.kasten(st, t * Vector3(0.7, h - 0.08, -0.6), Vector3(0.6, 0.1, 1.5), Mat.farbe(Color(0.95, 0.3, 0.45), 0.4), false, 0.5)

static func trampolin(st: Node, t: Transform3D) -> void:
	var stahl := Mat.farbe(Color(0.55, 0.57, 0.6), 0.3, 0.9)
	var h := 0.72
	var tuch := Bau.zylinder(st, t * Vector3(0, h, 0), 1.5, 0.03, Mat.farbe(Color(0.025, 0.025, 0.03), 0.75))
	(tuch.mesh as CylinderMesh).radial_segments = 32
	var n := 20
	for i in n:
		var a := i * TAU / n
		var s := t * Transform3D(Basis(Vector3.UP, -a), Vector3(cos(a) * 1.68, h + 0.02, sin(a) * 1.68))
		Bau.kasten(st, Vector3.ZERO, Vector3(0.38, 0.06, TAU * 1.85 / n + 0.02), Mat.farbe(Color(0.05, 0.32, 0.6), 0.55)).transform = s
		if i % 5 == 0:
			for k in [-0.5, 0.5]:
				Spielplatz._stab(st, t * Vector3(cos(a + k * 0.5) * 1.75, 0, sin(a + k * 0.5) * 1.75), t * Vector3(cos(a + k * 0.5) * 1.75, h, sin(a + k * 0.5) * 1.75), 0.03, stahl)
			Spielplatz._stab(st, t * Vector3(cos(a - 0.25) * 1.75, 0.03, sin(a - 0.25) * 1.75), t * Vector3(cos(a + 0.25) * 1.75, 0.03, sin(a + 0.25) * 1.75), 0.03, stahl)
	st.fest_rund(t * Vector3(0, h / 2, 0), 1.85, h + 0.04)
	st.federn.append([t * Vector3(0, h, 0), 1.6, h, tuch])

static func beete(st: Node, t: Transform3D) -> void:
	var holz := Mat.flaeche("holz")
	for i in 3:
		var bx := -1.8 + i * 1.8
		st.kiste(t, Vector3(bx, 0.16, 0), Vector3(1.1, 0.32, 3.4), holz)
		st.kiste(t, Vector3(bx, 0.325, 0), Vector3(0.96, 0.02, 3.26), Mat.farbe(Color(0.12, 0.07, 0.035), 0.95), 0.0, false)
		for k in 20:
			var p := t * Vector3(bx + st.rng.randf_range(-0.36, 0.36), 0.42, -1.5 + k * 0.155)
			for j in 3:
				st.hecke.append(Transform3D(Basis.from_euler(Vector3(st.rng.randf() * TAU, st.rng.randf() * TAU, 0)).scaled(Vector3.ONE * 0.55), p + Vector3(0, st.rng.randf_range(-0.08, 0.12), 0)))
			if i == 1 and k % 3 == 0:
				Bau.kugel(st, p + Vector3(0.05, 0, 0), 0.05, Mat.farbe(Color(0.85, 0.08, 0.04), 0.35))

static func _sitzplatz(st: Node, t: Transform3D) -> void:
	var holz := Mat.flaeche("holz")
	var schwarz := Mat.farbe(Color(0.05, 0.05, 0.055), 0.5, 0.5)
	st.frei_von_gras.append([t, Rect2(-2.2, -2, 4.4, 4)])
	st.kiste(t, Vector3(0, 0.03, 0), Vector3(4.4, 0.06, 4.0), holz, 0.0, false)
	st.kiste(t, Vector3(0, 0.74, 0), Vector3(1.8, 0.05, 0.9), holz)
	for x in [-0.8, 0.8]:
		for z in [-0.38, 0.38]:
			st.kiste(t, Vector3(x, 0.37, z), Vector3(0.06, 0.72, 0.06), schwarz, 0.0, false)
	for x in [-0.45, 0.45]:
		for s in [-1.0, 1.0]:
			st.kiste(t, Vector3(x, 0.44, s * 0.85), Vector3(0.46, 0.05, 0.46), schwarz)
			st.kiste(t, Vector3(x, 0.72, s * 1.07), Vector3(0.46, 0.55, 0.04), schwarz)
			for bx in [-0.2, 0.2]:
				st.kiste(t, Vector3(x + bx, 0.22, s * 0.85), Vector3(0.03, 0.44, 0.4), schwarz, 0.0, false)
	Spielplatz._stab(st, t * Vector3(0, 0, 0), t * Vector3(0, 2.4, 0), 0.03, schwarz)
	Bau.zylinder(st, t * Vector3(0, 2.3, 0), 1.5, 0.4, Mat.farbe([Color(0.75, 0.1, 0.08), Color(0.9, 0.88, 0.8), Color(0.1, 0.35, 0.25)][st.rng.randi() % 3], 0.8), 0.06)

static func _schuppen(st: Node, t: Transform3D) -> void:
	var holz := Mat.flaeche("holz", Color(0.8, 0.62, 0.48))
	st.kiste(t, Vector3(0, 1.0, 0), Vector3(2.0, 2.0, 1.6), holz)
	for s in [-1.0, 1.0]:
		st.kiste(t, Vector3(0, 2.22, s * 0.48), Vector3(2.3, 0.07, 1.15), Mat.flaeche("dach", Color(0.3, 0.32, 0.35)), s * 0.45)
	st.kiste(t, Vector3(0, 2.08, 0), Vector3(1.98, 0.3, 0.7), holz, 0.0, false)
	st.kiste(t, Vector3(0, 0.95, 0.82), Vector3(0.85, 1.75, 0.04), Mat.farbe(Color(0.12, 0.25, 0.17), 0.5), 0.0, false)
	Bau.kugel(st, t * Vector3(0.32, 0.95, 0.87), 0.035, Mat.farbe(Color(0.7, 0.7, 0.7), 0.2, 1.0))

static func _grill(st: Node, t: Transform3D) -> void:
	var schwarz := Mat.farbe(Color(0.03, 0.03, 0.035), 0.3, 0.6)
	Bau.kugel(st, t * Vector3(0, 0.85, 0), 0.32, schwarz)
	for i in 3:
		var a := i * TAU / 3
		Spielplatz._stab(st, t * Vector3(cos(a) * 0.32, 0, sin(a) * 0.32), t * Vector3(cos(a) * 0.16, 0.65, sin(a) * 0.16), 0.02, schwarz)
	st.fest_rund(t * Vector3(0, 0.6, 0), 0.34, 1.2)
	st.kiste(t, Vector3(0.9, 0.42, 0), Vector3(0.9, 0.84, 0.6), Mat.flaeche("holz"))

static func _baum_schaukel(st: Node, t: Transform3D) -> void:
	# Wäschespinne
	var stahl := Mat.farbe(Color(0.6, 0.62, 0.65), 0.3, 0.9)
	Spielplatz._stab(st, t * Vector3.ZERO, t * Vector3(0, 1.9, 0), 0.03, stahl)
	st.fest_rund(t * Vector3(0, 0.95, 0), 0.06, 1.9)
	for i in 4:
		var a := i * PI / 2
		Spielplatz._stab(st, t * Vector3(0, 1.3, 0), t * Vector3(cos(a) * 1.3, 1.95, sin(a) * 1.3), 0.015, stahl)
		var b := a + PI / 2
		for k in [0.6, 0.95, 1.3]:
			Spielplatz._stab(st, t * (Vector3(cos(a) * k, 1.3 + 0.5 * k, sin(a) * k)), t * (Vector3(cos(b) * k, 1.3 + 0.5 * k, sin(b) * k)), 0.004, stahl)
		if i < 3:
			var m := t * Transform3D(Basis(Vector3.UP, -(a + PI / 4) + PI / 2), Vector3(cos(a + PI / 4) * 0.9, 1.6, sin(a + PI / 4) * 0.9))
			Bau.kasten(st, Vector3.ZERO, Vector3(0.55, 0.65, 0.015), Mat.farbe([Color(0.9, 0.9, 0.9), Color(0.2, 0.35, 0.6), Color(0.75, 0.2, 0.2)][i], 0.9)).transform = m
