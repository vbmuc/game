extends "res://welt/stadt/lampen.gd"
# Bäume, Hecken, Blumen

func _gruen_frei(p: Vector3, strasse: float) -> bool:
	if p.x > FLUSS_A - 2 and p.x < FLUSS_B + 2:
		return false
	if p.distance_to(Vector3(72, 0, 30)) < 6 or p.distance_to(Vector3(63, 0, 17)) < 5:
		return false
	if p.x > 56 and p.x < 92 and p.z > 6 and p.z < 57 and (absf(p.x - 72) < 3 or absf(p.z - 30) < 3):
		return false
	for h in haeuser:
		if absf(h["pos"].x - p.x) < 20 and absf(h["pos"].z - p.z) < 20:
			var l: Vector3 = h["basis"].inverse() * (p - h["pos"])
			var m: Vector2 = h["m"]
			if absf(l.x) < m.x / 2 + 2.6 and l.z > -m.y / 2 - h["hinten"] - 0.8 and l.z < m.y / 2 + 5.5:
				return false
	for g in gaerten:
		var l: Vector3 = g["haus"]["basis"].inverse() * (p - g["haus"]["pos"])
		if RASEN.grow(2.5).has_point(Vector2(l.x, l.z)):
			return false
	for pp in parkplaetze:
		if pp["t"].origin.distance_squared_to(p) < 190:
			return false
	for t in fuellungen:
		if t.origin.distance_squared_to(p) < 49:
			return false
	return Strassen.abstand(p) > strasse

func _pflanzen() -> void:
	var staemme := {}
	var kronen := {}
	var farben := {}
	var anzahl := 0
	var versuche := 0
	while anzahl < 650 and versuche < 12000:
		versuche += 1
		var p := Vector3(rng.randf_range(-122, 122), 0, rng.randf_range(-112, 112))
		if not _gruen_frei(p, 8.0):
			continue
		anzahl += 1
		var s := rng.randf_range(0.75, 1.3)
		var b := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(s, s * rng.randf_range(0.9, 1.15), s))
		var zelle := Vector2i(int(floor(p.x / 45.0)), int(floor(p.z / 45.0)))
		var k := [zelle, rng.randi() % 3]
		if not staemme.has(zelle):
			staemme[zelle] = []
		if not kronen.has(k):
			kronen[k] = []
			farben[k] = []
		staemme[zelle].append(Transform3D(b, p + Vector3(0, 1.4 * s, 0)))
		kronen[k].append(Transform3D(b, p + Vector3(0, 3.6 * s, 0)))
		farben[k].append(Color.from_hsv(rng.randf_range(0.14, 0.3), rng.randf_range(0.0, 0.25), rng.randf_range(0.75, 1.0)))
		if p.length() < 100:
			var sb := StaticBody3D.new()
			var cs := CollisionShape3D.new()
			var cy := CylinderShape3D.new()
			cy.radius = 0.25 * s
			cy.height = 3
			cs.shape = cy
			sb.add_child(cs)
			sb.position = p + Vector3(0, 1.5, 0)
			add_child(sb)
	var st := CylinderMesh.new()
	st.bottom_radius = 0.26
	st.top_radius = 0.12
	st.height = 2.8
	st.radial_segments = 10
	var rinde := Mat.flaeche("rinde")
	rinde.uv1_world_triplanar = false
	for z in staemme:
		Bau.viele(self, st, rinde, staemme[z])
	var formen := [Pflanzen.krone("blatt_eiche.png", 1), Pflanzen.krone("blatt_esche.png", 2), Pflanzen.krone("blatt_espe.png", 3)]
	for k in kronen:
		var mm := Bau.viele(self, formen[k[1]], null, kronen[k], farben[k])
		mm.visibility_range_end = 220.0
	# Hecken aus Blattbüscheln
	var blatt := QuadMesh.new()
	blatt.size = Vector2(0.45, 0.45)
	var hm := StandardMaterial3D.new()
	hm.albedo_texture = Mat.tex("blatt_eiche.png")
	hm.albedo_color = Color(0.55, 0.7, 0.45)
	hm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	hm.alpha_scissor_threshold = 0.3
	hm.cull_mode = BaseMaterial3D.CULL_DISABLED
	blatt.material = hm
	Bau.viele(self, blatt, null, hecke)
	var blumen := []
	var bfarben := []
	anzahl = 0
	while anzahl < 1500:
		var p := Vector3(rng.randf_range(-118, 118), 0.0, rng.randf_range(-105, 105))
		if not _gruen_frei(p, 7.0):
			continue
		anzahl += 1
		for i in 3:
			blumen.append(Transform3D(Basis(), p + Vector3(rng.randf_range(-0.4, 0.4), 0.13, rng.randf_range(-0.4, 0.4))))
			bfarben.append([Color(1, 0.9, 0.2), Color(1, 0.35, 0.4), Color(1, 1, 1), Color(0.6, 0.4, 1)][anzahl % 4])
	var bl := SphereMesh.new()
	bl.radius = 0.035
	bl.height = 0.05
	bl.radial_segments = 6
	bl.rings = 3
	Bau.viele(self, bl, Mat.farbe(Color.WHITE, 0.7), blumen, bfarben)
