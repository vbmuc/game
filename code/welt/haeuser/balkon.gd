extends "res://welt/haeuser/zaun.gd"
# Balkone: Geländer rundum, jedes Haus mit eigenem Stil, jeder Balkon anders eingerichtet.
# Stil: 0 Glas mit Pfosten, 1 Metallstäbe, 2 Holzlatten, 3 gemauert mit Handlauf, 4 farbige Platten
const STILE := 5

func gelaender(t: Transform3D, a: Vector3, b: Vector3, stil: int, platte := "balkon_rot") -> void:
	var v := b - a
	var l := v.length()
	var s := t * Transform3D(Basis(Vector3.UP, atan2(-v.z, v.x)), (a + b) / 2)   # x läuft am Geländer entlang
	var lauf := "stahl" if stil in [0, 4] else ("holz" if stil == 2 else "anthrazit")
	teil(lauf, s, Vector3(0, 1.0, 0), Vector3(l + 0.07, 0.055, 0.07))
	var n := maxi(1, int(roundf(l / 1.1)))
	for i in n + 1:
		teil(lauf if stil != 2 else "anthrazit", s, Vector3(-l / 2 + l * i / n, 0.5, 0), Vector3(0.05, 1.0, 0.05))
	match stil:
		0:
			for i in n:
				teil("glas", s, Vector3(-l / 2 + l * (i + 0.5) / n, 0.53, 0), Vector3(l / n - 0.12, 0.8, 0.02))
			teil("stahl", s, Vector3(0, 0.1, 0), Vector3(l, 0.04, 0.05))
		1:
			var k := int(l / 0.12)
			for i in k:
				teil("anthrazit", s, Vector3(-l / 2 + l * (i + 0.5) / k, 0.52, 0), Vector3(0.022, 0.92, 0.022))
			teil("anthrazit", s, Vector3(0, 0.1, 0), Vector3(l, 0.04, 0.04))
		2:
			for i in 5:
				teil("holz", s, Vector3(0, 0.16 + i * 0.17, 0), Vector3(l + 0.02, 0.13, 0.035))
		3:
			teil("weiss", s, Vector3(0, 0.38, 0), Vector3(l + 0.12, 0.76, 0.12))
		4:
			for i in n:
				teil(platte, s, Vector3(-l / 2 + l * (i + 0.5) / n, 0.5, 0), Vector3(l / n - 0.1, 0.78, 0.03))

# y = Oberkante der Bodenplatte, z = Hauswand
func balkon(t: Transform3D, x: float, y: float, z: float, b: float, tiefe: float, stil: int, platte: String) -> void:
	teil("beton", t, Vector3(x, y - 0.1, z + tiefe / 2), Vector3(b + 0.1, 0.2, tiefe + 0.1))
	teil("holz" if stil in [0, 2] else "beton", t, Vector3(x, y + 0.012, z + tiefe / 2), Vector3(b - 0.04, 0.025, tiefe - 0.04))
	var vorn := z + tiefe - 0.04
	stadt.fest(t, Vector3(x, y - 0.1, z + tiefe / 2), Vector3(b, 0.2, tiefe))
	stadt.fest(t, Vector3(x, y + 0.5, vorn), Vector3(b, 1.0, 0.08))
	for s in [-1.0, 1.0]:
		stadt.fest(t, Vector3(x + s * b / 2, y + 0.5, z + tiefe / 2), Vector3(0.08, 1.0, tiefe))
	gelaender(t, Vector3(x - b / 2, y, vorn), Vector3(x + b / 2, y, vorn), stil, platte)
	for s in [-1.0, 1.0]:
		gelaender(t, Vector3(x + s * b / 2, y, z + 0.03), Vector3(x + s * b / 2, y, vorn), stil, platte)
	# Balkontür: bodentiefes Glas
	teil("anthrazit", t, Vector3(x, y + 1.12, z + 0.03), Vector3(2.16, 2.26, 0.07))
	for s in [-0.52, 0.52]:
		teil("fenster_hell" if rng.randf() < 0.45 else "fenster_dunkel", t, Vector3(x + s, y + 1.12, z + 0.07), Vector3(0.96, 2.1, 0.03))
	teil("stahl", t, Vector3(x + 0.1, y + 1.05, z + 0.1), Vector3(0.03, 0.3, 0.04))
	_einrichten(t, x, y, z, b, tiefe)

func _topf(t: Transform3D, p: Vector3, gross: float) -> void:
	teil("terrakotta", t, p + Vector3(0, 0.15 * gross, 0), Vector3(0.28, 0.3, 0.28) * gross)
	for i in 9:
		var q := t * (p + Vector3(rng.randf_range(-0.15, 0.15), rng.randf_range(0.35, 0.75), rng.randf_range(-0.15, 0.15)) * gross)
		stadt.hecke.append(Transform3D(Basis.from_euler(Vector3(rng.randf() * TAU, rng.randf() * TAU, 0)).scaled(Vector3.ONE * 0.7), q))

func _einrichten(t: Transform3D, x: float, y: float, z: float, b: float, tiefe: float) -> void:
	var vorn := z + tiefe
	var m := z + tiefe * 0.55
	# Blumenkästen außen am Geländer
	if rng.randf() < 0.6:
		var bunt: String = ["blume_rot", "blume_gelb", "blume_lila", "weiss"][rng.randi() % 4]
		for s in [-b * 0.25, b * 0.25]:
			teil("terrakotta", t, Vector3(x + s, y + 0.88, vorn + 0.1), Vector3(0.9, 0.18, 0.18))
			for i in 12:
				teil("blatt_gruen" if i % 3 == 0 else bunt, t, Vector3(x + s + rng.randf_range(-0.42, 0.42), y + rng.randf_range(0.99, 1.1), vorn + rng.randf_range(0.03, 0.18)), Vector3.ONE * rng.randf_range(0.06, 0.1))
	match rng.randi() % 6:
		0, 1:  # Tisch und Stühle
			teil("holz", t, Vector3(x - b * 0.28, y + 0.68, m), Vector3(0.6, 0.04, 0.6))
			teil("anthrazit", t, Vector3(x - b * 0.28, y + 0.34, m), Vector3(0.06, 0.68, 0.06))
			var stuhl: String = ["weiss", "markise_gruen", "holz", "balkon_blau"][rng.randi() % 4]
			for s in [-0.55, 0.55]:
				var sx: float = x - b * 0.28 + s
				if sx - 0.2 > x - b / 2:
					teil(stuhl, t, Vector3(sx, y + 0.42, m), Vector3(0.4, 0.05, 0.4))
					teil(stuhl, t, Vector3(sx + signf(s) * 0.18, y + 0.68, m), Vector3(0.04, 0.5, 0.4))
					for bx in [-0.16, 0.16]:
						teil("anthrazit", t, Vector3(sx + bx, y + 0.2, m), Vector3(0.03, 0.4, 0.34))
			_topf(t, Vector3(x + b / 2 - 0.3, y, vorn - 0.35), 1.1)
		2:  # Wäscheständer
			for s in [-0.45, 0.45]:
				teil("weiss", t, Vector3(x + b * 0.25 + s, y + 0.45, m), Vector3(0.03, 0.9, 0.5))
			for i in 4:
				teil(["weiss", "balkon_blau", "blume_rot", "blume_gelb"][(i + rng.randi()) % 4], t, Vector3(x + b * 0.25, y + 0.68, m - 0.22 + i * 0.15), Vector3(0.7, 0.42, 0.015))
		3:  # viele Pflanzen
			for i in 4:
				_topf(t, Vector3(x - b / 2 + 0.3 + i * (b - 0.6) / 3, y, vorn - 0.3), rng.randf_range(0.8, 1.5))
		4:  # Sonnenschirm und Liege
			var schirm: String = ["markise_rot", "blume_gelb", "markise_gruen", "balkon_blau"][rng.randi() % 4]
			teil("stahl", t, Vector3(x + b * 0.3, y + 1.0, m), Vector3(0.04, 2.0, 0.04))
			teil(schirm, t, Vector3(x + b * 0.3, y + 2.02, m), Vector3(1.2, 0.05, 1.1))
			teil(schirm, t, Vector3(x + b * 0.3, y + 2.09, m), Vector3(0.7, 0.1, 0.65))
			teil(schirm, t, Vector3(x + b * 0.28, y + 0.35, m), Vector3(0.9, 0.08, 0.5))
		5:  # Sichtschutz und Topf
			for i in 7:
				teil("holz", t, Vector3(x - b / 2 + 0.05, y + 1.0, z + 0.15 + i * (tiefe - 0.3) / 6), Vector3(0.03, 1.9, 0.12))
			_topf(t, Vector3(x + b / 2 - 0.3, y, m), 1.4)
