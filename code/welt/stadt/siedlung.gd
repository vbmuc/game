extends "res://welt/stadt/parkplaetze.gd"
# Welche Häuser wo stehen, Rasen-Gärten

func _grundstuecke() -> void:
	# Zuhause zuerst, an der Hauptstraße im Westen
	var p: PackedVector3Array = Strassen.wege()["nord"]["p"]
	var best := 0
	for i in p.size():
		if p[i].distance_to(Vector3(-57, 0, 1)) < p[best].distance_to(Vector3(-57, 0, 1)):
			best = i
	var w := Strassen.richtung(p, best, true)
	var seite := 1.0 if w.x > 0 else -1.0
	var h := _am_rand("nord", best, seite, "stadthaus", 3.0)
	_haus_setzen("stadthaus", h[0], h[1], true, 3.0, false, 9.0)
	_maehgaerten()
	_parkplaetze_bauen()
	# Hochhäuser im Zentrum-Ost und Norden
	for q in [Vector3(70, 0, -22), Vector3(86, 0, -36), Vector3(68, 0, -48), Vector3(84, 0, -90), Vector3(20, 0, -96), Vector3(104, 0, 76), Vector3(72, 0, 80), Vector3(-10, 0, -96)]:
		if _platz_frei(q, 8.0, 12.0) and _rechteck_frei(Transform3D(Basis(), q), Rect2(-9.5, -9.5, 19, 19)) and not _ueberschneidet(Transform3D(Basis(), q), Rect2(-9.6, -9.6, 19.2, 19.2)):
			Bau.kasten(self, q + Vector3(0, 0.012, 0), Vector3(19, 0.024, 19), Mat.flaeche("gehweg", Color(0.8, 0.8, 0.82)))
			frei_von_gras.append([Transform3D(Basis(), q), Rect2(-9.5, -9.5, 19, 19)])
			_haus_setzen("hochhaus", q, Vector3(-1, 0, 0) if q.z > -60 else Vector3(0, 0, 1 if q.z < 0 else -1))
	var mischung := ["stadthaus", "modern", "klinker", "mehr", "bungalow", "modern", "laden", "stadthaus", "mehr", "klinker"]
	var k := 0
	for name in Strassen.wege():
		var w2: Dictionary = Strassen.wege()[name]
		for s in [-1.0, 1.0]:
			var i := 2 + rng.randi() % 3
			while i < w2["p"].size() - 2:
				var typ: String = mischung[k % mischung.size()]
				var garten := 1.9 if typ == "laden" else rng.randf_range(2.2, 3.6)
				var erg := _am_rand(name, i, s, typ, garten)
				var m := bau.masse(typ)
				var r := maxf(m.x, m.y) * 0.5
				var t := Transform3D(Basis(Vector3.UP, atan2(erg[1].x, erg[1].z)), erg[0])
				# am liebsten mit richtigem Garten hinten, sonst kleiner
				var gebaut := false
				for hinten in ([9.0, 2.5] if typ in ["stadthaus", "klinker", "modern", "bungalow"] else [2.5]):
					var umriss := Rect2(-m.x / 2 - 0.8, -m.y / 2 - hinten, m.x + 1.6, m.y + hinten + 0.2)
					if _platz_frei(erg[0], r, m.y / 2 + 6.6) and _im_gelaende(t, umriss) and _rechteck_frei(t, umriss) and not _ueberschneidet(t, _hausflaeche(m, garten, hinten).grow(1.5)):
						_haus_setzen(typ, erg[0], erg[1], false, garten, false, hinten)
						gebaut = true
						break
				if gebaut:
					k += 1
					i += int(m.x / 1.5)
				else:
					i += 1

# Drei Häuser mit großem Vorgarten in der Nähe von Zuhause.
func _maehgaerten() -> void:
	var m := bau.masse("bungalow")
	var orte := []
	for name in ["nord", "sued", "west", "mitte", "oben"]:
		var p: PackedVector3Array = Strassen.wege()[name]["p"]
		for i in range(2, p.size() - 2):
			for s in [-1.0, 1.0]:
				var erg := _am_rand(name, i, s, "bungalow", 10.0)
				orte.append([erg[0].distance_to(zuhause["pos"]), erg[0], erg[1]])
	orte.sort_custom(func(a, b): return a[0] < b[0])
	for o in orte:
		if gaerten.size() >= 3:
			return
		var basis := Basis(Vector3.UP, atan2(o[2].x, o[2].z))
		var garten: Vector3 = o[1] + basis * Vector3(0, 0, RASEN.get_center().y)
		if not _platz_frei(o[1], m.x * 0.65, m.y / 2 + 6.6) or not _platz_frei(garten, 6.5, 10.8) or _ueberschneidet(Transform3D(basis, o[1]), _hausflaeche(m, 10.3).grow(2.0)):
			continue
		var ecken_ok := _rechteck_frei(Transform3D(basis, o[1]), Rect2(-6.3, -m.y / 2 - 2.5, 12.6, m.y + 2.7))
		for x in [-6.5, 6.5]:
			for z in [RASEN.position.y, RASEN.end.y]:
				var q: Vector3 = o[1] + basis * Vector3(x, 0, z)
				ecken_ok = ecken_ok and Strassen.abstand(q) > 7.0
		if not ecken_ok or gaerten.any(func(g): return g["haus"]["pos"].distance_to(o[1]) < 28):
			continue
		_haus_setzen("bungalow", o[1], o[2], false, 10.0, true)
		gaerten.append({"haus": haeuser[-1], "zaun_z": _vorne_bei(Transform3D(haeuser[-1]["basis"], haeuser[-1]["pos"]), -1.9, m, 10.0)})

# Ganzer Umriss innerhalb der Karte, nicht im Fluss oder Park?
func _im_gelaende(t: Transform3D, r: Rect2) -> bool:
	for e in _ecken(t, r):
		if absf(e.x) > 119 or absf(e.y) > 109 or (e.x > FLUSS_A - 1.5 and e.x < FLUSS_B + 1.5) or (e.x > 56 and e.x < 94 and e.y > 8 and e.y < 58):
			return false
	return true
