extends "res://welt/stadt/grenze.gd"
# Prüft Bauplätze und stellt ein Grundstück auf

func _platz_frei(p: Vector3, r: float, strassen_abstand: float) -> bool:
	if absf(p.x) > 118 - r or absf(p.z) > 108 - r:
		return false
	if p.x > FLUSS_A - r - 1 and p.x < FLUSS_B + r + 1:
		return false
	if p.x > 56 - r and p.x < 94 + r and p.z > 8 - r and p.z < 58 + r:
		return false
	if Strassen.abstand(p) < strassen_abstand:
		return false
	for b in belegt:
		if Vector2(b["p"].x - p.x, b["p"].z - p.z).length() < b["r"] + r:
			return false
	return true

func _haus_setzen(typ: String, mitte: Vector3, blick: Vector3, heim := false, garten := 0.0, maehen := false, hinten := 2.5) -> void:
	var basis := Basis(Vector3.UP, atan2(blick.x, blick.z))
	var t := Transform3D(basis, mitte)
	var m := bau.masse(typ)
	var u := umrisse.size()
	bau.ohne_garage = maehen
	_merken(t, Rect2(-9.6, -9.6, 19.2, 19.2) if typ == "hochhaus" else _hausflaeche(m, garten, hinten))
	var tuer_lokal := bau.bauen(typ, t, heim)
	var haus := {"tuer": t * tuer_lokal, "kasten": Vector3.ZERO, "pos": mitte, "basis": basis, "zuhause": heim, "kasten_da": false, "typ": typ, "m": m}
	frei_von_gras.append([t, Rect2(-m.x / 2 - 0.1, -m.y / 2 - 0.1, m.x + 0.2, m.y + 0.2)])
	frei_von_gras.append([t, Rect2(tuer_lokal.x - 1.1, m.y / 2, 2.2, 1.8)])
	if typ != "hochhaus":
		frei_von_gras.append([t, Rect2(-m.x * 0.35, -m.y / 2 - 2.4, m.x * 0.7, 2.4)])
	if garten > 0:
		var weg_x := tuer_lokal.x
		var zaun_art := 1 if heim else (3 if maehen else rng.randi() % 4)
		var ende := _vorne_bei(t, weg_x, m, garten)
		if not maehen:
			frei_von_gras.append([t, Rect2(weg_x - 0.8, m.y / 2, 1.6, ende - m.y / 2 + 0.4)])
			Bau.kasten(self, t * Vector3(weg_x, 0.02, (tuer_lokal.z + ende) / 2), Vector3(1.5, 0.04, ende - tuer_lokal.z + 0.8), Mat.flaeche("gehweg"), false, basis.get_euler().y)
		if typ in ["stadthaus", "klinker", "modern", "bungalow"]:
			grundstuecke.append({"t": t, "m": m, "garten": garten, "weg_x": weg_x, "art": zaun_art, "u": u, "hinten": hinten, "einfahrt": typ == "bungalow" and not maehen})
			if typ == "bungalow" and not maehen:
				var ez :=  _vorne_bei(t, 4.2, m, garten)
				einfahrten.append([t, Rect2(2.95, ez - 0.5, 2.5, 4.5)])
				frei_von_gras.append([t, Rect2(2.95, m.y / 2, 2.5, ez - m.y / 2 + 0.3)])
				Bau.kasten(self, t * Vector3(4.2, 0.02, (m.y / 2 + ez + 3.1) / 2), Vector3(2.5, 0.05, ez + 3.1 - m.y / 2), Mat.flaeche("gehweg", Color(0.7, 0.68, 0.66)), false, basis.get_euler().y)
			var kx := weg_x + 1.4
			var k := t * Vector3(kx, 0, _vorne_bei(t, kx, m, garten) - 0.3)
			Bau.zylinder(self, k + Vector3(0, 0.5, 0), 0.04, 1.0, Mat.farbe(Color(0.2, 0.2, 0.2), 0.4, 0.8))
			Bau.kasten(self, k + Vector3(0, 1.12, 0), Vector3(0.34, 0.26, 0.22), Mat.farbe(Color(0.95, 0.72, 0.03), 0.3, 0.4), false, basis.get_euler().y)
			haus["kasten"] = k + Vector3(0, 1.1, 0)
			haus["kasten_da"] = true
	if heim:
		zuhause = haus
		Bau.schild(self, t * Vector3(tuer_lokal.x, 3.65, m.y / 2 + 0.2), "ZUHAUSE", 64, Color(1, 0.95, 0.7), basis.get_euler().y)
	haus["hinten"] = hinten
	if hinten > 5:
		Garten.bauen(self, t, Rect2(-m.x / 2 - 0.3, -m.y / 2 - hinten + 0.4, m.x + 0.6, hinten - 3.2), haeuser.size())
	haeuser.append(haus)

# Punkt neben der Straße: liefert Hausmitte und Blickrichtung.
func _am_rand(name: String, i: int, seite: float, typ: String, garten: float) -> Array:
	var w: Dictionary = Strassen.wege()[name]
	var p: PackedVector3Array = w["p"]
	var r := Strassen.richtung(p, i, w["rund"])
	var raus := Vector3(-r.z, 0, r.x) * seite
	return [p[i] + raus * (6.8 + garten + bau.masse(typ).y / 2), -raus]
