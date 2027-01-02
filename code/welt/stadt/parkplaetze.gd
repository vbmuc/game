extends "res://welt/stadt/bauplatz.gd"
# Parkplätze mit Einfahrt von der Straße. Der Bordstein ist dort abgesenkt (siehe gehweg.gd, "einfahrten").
const PP := Rect2(-9.0, -6.5, 18.0, 13.0)
const PP_ANZAHL := 7
var parkplaetze := []    # {"t", "strasse", "seite", "weit", "x"}

func _parkplaetze_bauen() -> void:
	var kandidaten := []
	for name in Strassen.wege():
		var w: Dictionary = Strassen.wege()[name]
		if not w["rund"]:
			continue
		for i in range(0, w["p"].size(), 3):
			for s in [1.0, -1.0]:
				kandidaten.append([name, i, s])
	# feste Mischung, damit sie sich über die Stadt verteilen
	for k in range(kandidaten.size() - 1, 0, -1):
		var j := rng.randi() % (k + 1)
		var h = kandidaten[k]
		kandidaten[k] = kandidaten[j]
		kandidaten[j] = h
	for c in kandidaten:
		if parkplaetze.size() >= PP_ANZAHL:
			return
		var w: Dictionary = Strassen.wege()[c[0]]
		var p: Vector3 = w["p"][c[1]]
		var r := Strassen.richtung(w["p"], c[1], w["rund"])
		var raus: Vector3 = Vector3(-r.z, 0, r.x) * c[2]
		var weit := 13.9
		var mitte := p + raus * weit
		var t := Transform3D(Basis(Vector3.UP, atan2(-raus.x, -raus.z)), mitte)
		if not _platz_frei(mitte, 6.5, 13.0) or not _rechteck_frei(t, PP) or _ueberschneidet(t, PP.grow(1.5)):
			continue
		if Strassen.abstand(p, c[0]) < 20 or parkplaetze.any(func(q): return q["t"].origin.distance_to(mitte) < 42) or absf(p.x - 48) < 24:
			continue
		_merken(t, PP)
		_parkplatz(t, weit)
		parkplaetze.append({"t": t, "strasse": c[0], "seite": c[2], "weit": weit, "x": [-4.2, -1.4, 1.4, 4.2]})

func _parkplatz(t: Transform3D, weit: float) -> void:
	var dreh := t.basis.get_euler().y
	var asphalt := _asphalt()
	frei_von_gras.append([t, PP])
	frei_von_gras.append([t, Rect2(-3.6, 6.0, 7.2, 1.5)])
	einfahrten.append([t, Rect2(-3.5, 6.0, 7.0, weit - 3.7 - 6.0)])
	for r in [PP, Rect2(-3.5, 6.5, 7.0, weit - 3.8 - 6.5)]:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var e := [Vector3(r.position.x, 0, r.position.y), Vector3(r.end.x, 0, r.position.y), Vector3(r.end.x, 0, r.end.y), Vector3(r.position.x, 0, r.end.y)]
		for i in [0, 1, 2, 0, 2, 3]:
			var v: Vector3 = t * e[i]
			st.set_normal(Vector3.UP)
			st.set_uv(Vector2(v.x, v.z) * 0.2)
			st.add_vertex(v + Vector3(0, 0.024, 0))
		st.generate_tangents()
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = asphalt
		mi.layers = 2
		add_child(mi)
	var weiss := Mat.farbe(Color(0.85, 0.85, 0.8), 0.7)
	for i in 5:
		Bau.kasten(self, t * Vector3(-5.6 + i * 2.8, 0.03, -3.8), Vector3(0.12, 0.012, 5.0), weiss, false, dreh)
	# Randsteine, mit Lücke an der Einfahrt
	var stein := Mat.flaeche("gehweg", Color(0.52, 0.52, 0.54))
	for k in [[Vector3(0, 0, -6.6), Vector3(18.2, 0.32, 0.22)], [Vector3(-9.0, 0, 0), Vector3(0.22, 0.32, 13.2)], [Vector3(9.0, 0, 0), Vector3(0.22, 0.32, 13.2)], [Vector3(-6.3, 0, 6.5), Vector3(5.5, 0.32, 0.22)], [Vector3(6.3, 0, 6.5), Vector3(5.5, 0.32, 0.22)]]:
		Bau.kasten(self, t * k[0], k[1], stein, false, dreh)
	for s in [-3.6, 3.6]:
		Bau.kasten(self, t * Vector3(s, 0, (6.5 + weit - 4.0) / 2), Vector3(0.24, 0.32, weit - 4.0 - 6.5), stein, false, dreh)
	# Schild, Hecken, Bäumchen
	Bau.zylinder(self, t * Vector3(-4.4, 1.3, 6.9), 0.035, 2.6, Mat.farbe(Color(0.6, 0.62, 0.64), 0.3, 0.9))
	Bau.kasten(self, t * Vector3(-4.4, 2.5, 6.94), Vector3(0.62, 0.62, 0.03), Mat.farbe(Color(0.02, 0.16, 0.6), 0.35), false, dreh)
	for s in [0.0, PI]:
		var l := Bau.schild(self, t * Vector3(-4.4, 2.5, 6.94 + (0.02 if s == 0.0 else -0.02)), "P", 110, Color.WHITE, dreh + s)
		l.outline_size = 0
		l.double_sided = false
	for s in [-8.5, 8.5]:
		fest(t, Vector3(s, 0.45, -0.1), Vector3(0.5, 0.9, 12.2))
		for i in 90:
			hecke.append(Transform3D(Basis.from_euler(Vector3(rng.randf() * TAU, rng.randf() * TAU, 0)), t * Vector3(s + rng.randf_range(-0.25, 0.25), rng.randf_range(0.15, 0.9), rng.randf_range(-6.2, 6.0))))
