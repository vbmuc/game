extends "res://welt/haeuser/umgebung.gd"
# Gartenzäune: folgen einer beliebigen (auch gebogenen) Linie. art: 0 Hecke, 1 Metall, 2 Mauer, 3 Holz

func zaun_linie(punkte: Array, art: int) -> void:
	_zaun_fest(punkte, art)
	for i in punkte.size() - 1:
		var a: Vector3 = punkte[i]
		var b: Vector3 = punkte[i + 1]
		var v := b - a
		var l := v.length()
		if l < 0.05 or l > 1.5:
			continue
		var t := Transform3D(Basis(Vector3.UP, atan2(-v.z, v.x)), (a + b) / 2)
		var pfosten := i % 5 == 0 or i == punkte.size() - 2
		match art:
			0:
				for k in 9:
					var p := t * Vector3(rng.randf_range(-l / 2, l / 2), rng.randf_range(0.15, 0.85), rng.randf_range(-0.16, 0.16))
					stadt.hecke.append(Transform3D(Basis.from_euler(Vector3(rng.randf() * TAU, rng.randf() * TAU, 0)), p))
			1:
				for k in 3:
					teil("anthrazit", t, Vector3(-l / 2 + (k + 0.5) * l / 3, 0.55, 0), Vector3(0.035, 1.05, 0.035))
				for y in [0.18, 0.98]:
					teil("anthrazit", t, Vector3(0, y, 0), Vector3(l + 0.03, 0.05, 0.05))
				if pfosten:
					teil("anthrazit", t, Vector3(-l / 2, 0.62, 0), Vector3(0.1, 1.24, 0.1))
			2:
				teil("beton", t, Vector3(0, 0.35, 0), Vector3(l + 0.08, 0.7, 0.24))
				teil("anthrazit", t, Vector3(0, 0.74, 0), Vector3(l + 0.11, 0.08, 0.32))
			3:
				for y in [0.35, 0.8]:
					teil("holz", t, Vector3(0, y, -0.04), Vector3(l + 0.03, 0.09, 0.05))
				for k in 2:
					teil("holz", t, Vector3(-l / 2 + (k + 0.5) * l / 2, 0.55, 0), Vector3(0.11, 0.95, 0.03))

# Gartentor: zwei Pfosten und (beim Fußweg) ein offen stehender Flügel.
func tor(links: Vector3, rechts: Vector3, art: int, fluegel: bool) -> void:
	var v := rechts - links
	var t := Transform3D(Basis(Vector3.UP, atan2(-v.z, v.x)), links)
	var mat: String = ["holz", "anthrazit", "beton", "holz"][art]
	var dick := 0.3 if art == 2 else 0.13
	for x in [0.0, v.length()]:
		teil(mat, t, Vector3(x, 0.65, 0), Vector3(dick, 1.3, dick))
		teil("anthrazit", t, Vector3(x, 1.33, 0), Vector3(dick + 0.06, 0.06, dick + 0.06))
	if fluegel:
		var f := t * Transform3D(Basis(Vector3.UP, 1.9), Vector3(0.07, 0, 0))
		var fm := "holz" if art in [0, 3] else "anthrazit"
		for y in [0.25, 0.9]:
			teil(fm, f, Vector3(0.5, y, 0), Vector3(0.95, 0.06, 0.05))
		for i in 7:
			teil(fm, f, Vector3(0.08 + i * 0.14, 0.58, 0), Vector3(0.05 if fm == "anthrazit" else 0.09, 0.95, 0.03))

# Unsichtbare feste Wand in Zaunhöhe, gerade Stücke zusammengefasst.
func _zaun_fest(punkte: Array, art: int) -> void:
	var h: float = [0.95, 1.08, 0.78, 1.02][art]
	var i := 0
	while i < punkte.size() - 1:
		var a: Vector3 = punkte[i]
		var k := i + 1
		while k + 1 < punkte.size() and a.distance_to(punkte[k + 1]) < 5.0:
			var gerade: Vector3 = (punkte[k + 1] - a).normalized()
			if absf((punkte[(i + k + 1) / 2] - a).cross(gerade).y) > 0.06 or absf((punkte[k] - a).cross(gerade).y) > 0.06:
				break
			k += 1
		var b: Vector3 = punkte[k]
		if a.distance_to(b) < 6.0:
			var v := b - a
			stadt.fest(Transform3D(Basis(Vector3.UP, atan2(-v.z, v.x)), (a + b) / 2), Vector3(0, h / 2, 0), Vector3(v.length() + 0.1, h, 0.42 if art == 0 else 0.14))
		i = k
