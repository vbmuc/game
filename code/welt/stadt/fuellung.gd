extends "res://welt/stadt/siedlung.gd"
# Leere Flächen füllen: Spielplatz, Parkplatz, Blumengarten, Pool, Schrebergarten, Garagen.
var spielplaetze := 0
var fuellungen := []   # Transform der belegten 9x9-Felder

func _naechste_strasse(p: Vector3) -> Vector3:
	var best := Vector3.ZERO
	var d := 1e9
	for name in Strassen.wege():
		for q in Strassen.wege()[name]["p"]:
			var e: float = q.distance_squared_to(p)
			if e < d:
				d = e
				best = q
	return best

func _fuellen() -> void:
	var nr := 0
	for gross in [9.0, 5.0]:
		var schritt: float = 3.0 if gross > 6 else 2.5
		var z := -104.0
		while z <= 104.0:
			var x := -114.0
			while x <= 114.0:
				var p := Vector3(x, 0, z)
				x += schritt
				if strassenweite(p) < 6.9 + gross / 2:
					continue
				if (p.x > FLUSS_A - 6 and p.x < FLUSS_B + 6) or (p.x > 51 and p.x < 99 and p.z > 3 and p.z < 63):
					continue
				var s := _naechste_strasse(p) - p
				if s.length() > (26.0 if gross > 6 else 20.0):
					continue
				var t := Transform3D(Basis(Vector3.UP, atan2(s.x, s.z)), p)
				var r := Rect2(-gross / 2, -gross / 2, gross, gross)
				if not _rechteck_frei(t, r) or _ueberschneidet(t, r.grow(0.3)):
					continue
				_merken(t, r)
				fuellungen.append(t)
				var art := nr % 6
				if art in [1, 5]:
					art = [2, 4, 2][nr % 3]
				if art in [0, 3]:
					spielplaetze += 1
					if spielplaetze > 3:
						art = [2, 4][nr % 2]
				if gross > 6:
					_feld_bauen(art, t)
				else:
					_klein_bauen(nr % 5, t)
				nr += 1
			z += schritt

# Kleine Lücken (5 x 5 m)
func _klein_bauen(art: int, t: Transform3D) -> void:
	var holz := Mat.flaeche("holz")
	var stein := Mat.flaeche("gehweg", Color(0.8, 0.8, 0.8))
	var stahl := Mat.farbe(Color(0.6, 0.62, 0.66), 0.3, 0.9)
	match art:
		0:  # Sitzplatz mit Feuerschale
			frei_von_gras.append([t, Rect2(-2, -2, 4, 4)])
			kiste(t, Vector3(0, 0.02, 0), Vector3(4, 0.04, 4), stein)
			Bau.zylinder(self, t * Vector3(0, 0.3, 0), 0.25, 0.5, Mat.flaeche("metall"), 0.45)
			for i in 4:
				var s := t * Transform3D(Basis(Vector3.UP, i * PI / 2), Vector3.ZERO)
				kiste(s, Vector3(0, 0.42, 1.5), Vector3(1.3, 0.08, 0.45), holz)
				kiste(s, Vector3(0, 0.2, 1.5), Vector3(1.1, 0.4, 0.3), stein)
		1:  # Litfaßsäule und Bank
			Bau.zylinder(self, t * Vector3(0, 1.5, 0), 0.6, 3.0, Mat.farbe(Color(0.85, 0.82, 0.72), 0.8))
			Bau.zylinder(self, t * Vector3(0, 3.1, 0), 0.75, 0.25, Mat.farbe(Color(0.1, 0.25, 0.18), 0.5), 0.5)
			fest_rund(t * Vector3(0, 1.6, 0), 0.62, 3.2)
			for i in 4:
				var a := i * PI / 2
				var l := Bau.schild(self, t * Vector3(sin(a) * 0.63, 1.7, cos(a) * 0.63), ["STADTFEST\nSamstag 18 Uhr", "KATZE\nentlaufen!", "FLOHMARKT\nim Park", "CASINO\nHeute offen"][i], 44, [Color(0.7, 0.1, 0.1), Color(0.1, 0.1, 0.1), Color(0.1, 0.3, 0.6), Color(0.6, 0.45, 0.05)][i], t.basis.get_euler().y + a)
				l.outline_size = 0
				l.double_sided = false
			kiste(t, Vector3(0, 0.44, 1.7), Vector3(1.6, 0.07, 0.45), holz)
			kiste(t, Vector3(0, 0.2, 1.7), Vector3(1.2, 0.4, 0.3), stein)
		2:  # Steinbeet mit Büschen und Findlingen
			for i in 5:
				var q := Vector3(rng.randf_range(-1.6, 1.6), 0.15, rng.randf_range(-1.6, 1.6))
				var k := Bau.kugel(self, t * q, rng.randf_range(0.25, 0.55), Mat.flaeche("gehweg", Color(0.55, 0.53, 0.5)))
				k.scale.y = 0.65
			for b in 4:
				var bp := Vector3(-1.5 + (b % 2) * 3.0, 0, -1.5 + (b / 2) * 3.0)
				for i in 30:
					hecke.append(Transform3D(Basis.from_euler(Vector3(rng.randf() * TAU, rng.randf() * TAU, 0)), t * (bp + Vector3(rng.randf_range(-0.5, 0.5), rng.randf_range(0.1, 1.0), rng.randf_range(-0.5, 0.5)))))
		3:  # Fahrradständer und Infotafel
			frei_von_gras.append([t, Rect2(-2, -1.5, 4, 3)])
			kiste(t, Vector3(0, 0.02, 0), Vector3(4, 0.04, 3), stein)
			for i in 5:
				for s in [-0.4, 0.4]:
					kiste(t, Vector3(-1.5 + i * 0.75, 0.4, s), Vector3(0.05, 0.8, 0.05), stahl)
				kiste(t, Vector3(-1.5 + i * 0.75, 0.8, 0), Vector3(0.05, 0.05, 0.85), stahl)
		4:  # Tischtennisplatte
			kiste(t, Vector3(0, 0.76, 0), Vector3(2.74, 0.06, 1.52), Mat.farbe(Color(0.05, 0.28, 0.2), 0.5))
			kiste(t, Vector3(0, 0.86, 0), Vector3(0.03, 0.16, 1.6), stahl)
			kiste(t, Vector3(0, 0.795, 0), Vector3(2.74, 0.005, 0.03), Mat.farbe(Color(0.9, 0.9, 0.9), 0.5))
			for s in [-0.9, 0.9]:
				kiste(t, Vector3(s, 0.37, 0), Vector3(0.15, 0.74, 1.0), stein)

func _feld_bauen(art: int, t: Transform3D) -> void:
	var holz := Mat.flaeche("holz")
	var stein := Mat.flaeche("gehweg", Color(0.8, 0.8, 0.8))
	var stahl := Mat.farbe(Color(0.6, 0.62, 0.66), 0.3, 0.9)
	var rot := Mat.farbe(Color(0.75, 0.08, 0.06), 0.4)
	var blau := Mat.farbe(Color(0.08, 0.3, 0.7), 0.3)
	match art:
		0:
			Spielplatz.bauen(self, t)
		2:  # Blumengarten mit Bank
			kiste(t, Vector3(0, 0.02, 0), Vector3(1.4, 0.04, 8), stein)
			kiste(t, Vector3(0, 0.02, 0), Vector3(8, 0.04, 1.4), stein)
			frei_von_gras.append([t, Rect2(-0.8, -4, 1.6, 8)])
			frei_von_gras.append([t, Rect2(-4, -0.8, 8, 1.6)])
			for sx in [-2.4, 2.4]:
				for sz in [-2.4, 2.4]:
					kiste(t, Vector3(sx, 0.1, sz), Vector3(2.4, 0.2, 2.4), Mat.farbe(Color(0.16, 0.09, 0.05), 0.95))
					var farbe := Mat.farbe([Color(0.9, 0.1, 0.2), Color(1, 0.75, 0.05), Color(0.6, 0.2, 0.8), Color(1, 1, 1)][rng.randi() % 4], 0.7)
					for i in 24:
						Bau.kugel(self, t * Vector3(sx + rng.randf_range(-1, 1), 0.3, sz + rng.randf_range(-1, 1)), 0.09, farbe)
			kiste(t, Vector3(0, 0.46, -3.6), Vector3(1.8, 0.08, 0.5), holz)
			kiste(t, Vector3(0, 0.85, -3.85), Vector3(1.8, 0.5, 0.07), holz)
		3:
			Spielplatz.bauen(self, t)
		4:  # Schrebergarten mit Hütte und Gemüsebeeten
			kiste(t, Vector3(-2.2, 1.1, -2), Vector3(3, 2.2, 2.6), holz)
			for s in [-1.0, 1.0]:
				kiste(t, Vector3(-2.2, 2.55, -2 + s * 0.75), Vector3(3.4, 0.1, 1.75), Mat.flaeche("dach", Color(0.7, 0.3, 0.2)), s * 0.5)
			kiste(t, Vector3(-1.7, 0.9, -0.69), Vector3(0.8, 1.8, 0.05), Mat.farbe(Color(0.15, 0.3, 0.2), 0.5))
			frei_von_gras.append([t, Rect2(-3.8, -3.4, 3.2, 2.8)])
			for i in 4:
				var bx := 0.4 + i * 1.1
				kiste(t, Vector3(bx, 0.07, 0.5), Vector3(0.7, 0.14, 6), Mat.farbe(Color(0.18, 0.1, 0.05), 0.95))
				frei_von_gras.append([t, Rect2(bx - 0.4, -2.5, 0.8, 6)])
				var gruen := Mat.farbe([Color(0.15, 0.45, 0.08), Color(0.3, 0.55, 0.1), Color(0.1, 0.3, 0.1)][i % 3], 0.9)
				for k in 9:
					Bau.kugel(self, t * Vector3(bx, 0.22, -2.2 + k * 0.65), 0.17, gruen)
