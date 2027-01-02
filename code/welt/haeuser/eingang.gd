extends "res://welt/haeuser/basis.gd"
# Türen, Stufen, Vordach

# Eingang: Stufen nach oben, verschiedene Türen, Vordach, Lampe.
func eingang(n: Node3D, t: Transform3D, x: float, z: float, art: int) -> void:
	var stufen := 3
	for i in stufen:
		var tiefe := 0.32 * (stufen - i)
		block(n, Vector3(x, 0.08 + i * 0.15, z + 0.35 + tiefe / 2), Vector3(2.0 - i * 0.12, 0.16, tiefe + 0.02), Mat.flaeche("gehweg", Color(0.75, 0.74, 0.72)))
	block(n, Vector3(x, 0.23, z + 0.17), Vector3(2.0, 0.46, 0.36), Mat.flaeche("gehweg", Color(0.75, 0.74, 0.72)))
	_kollision(n, Vector3(x, 0.17, z + 0.82), Vector3(2.0, 0.1, 1.35), 0.33)
	var y := 0.46
	teil("weiss" if art != 0 else "anthrazit", t, Vector3(x, y + 1.18, z + 0.03), Vector3(1.4, 2.36, 0.08))
	match art:
		0:  # modern, anthrazit mit langem Griff und Seitenglas
			teil("anthrazit", t, Vector3(x - 0.14, y + 1.12, z + 0.09), Vector3(0.92, 2.2, 0.05))
			teil("fenster_hell", t, Vector3(x + 0.49, y + 1.12, z + 0.08), Vector3(0.24, 2.15, 0.04))
			teil("stahl", t, Vector3(x + 0.17, y + 1.15, z + 0.15), Vector3(0.05, 1.1, 0.05))
		1:  # Holztür mit Glasschlitzen
			teil("holz", t, Vector3(x, y + 1.12, z + 0.09), Vector3(1.15, 2.2, 0.05))
			for i in 3:
				teil("fenster_hell", t, Vector3(x - 0.2, y + 0.8 + i * 0.45, z + 0.12), Vector3(0.5, 0.14, 0.02))
			teil("stahl", t, Vector3(x + 0.38, y + 1.1, z + 0.15), Vector3(0.06, 0.3, 0.05))
		2:  # Kassettentür, farbig, mit Oberlicht
			var farbe := Mat.farbe([Color(0.1, 0.25, 0.18), Color(0.4, 0.07, 0.07), Color(0.08, 0.14, 0.3)][rng.randi() % 3], 0.3, 0.2)
			block(n, Vector3(x, y + 0.95, z + 0.09), Vector3(1.15, 1.85, 0.05), farbe)
			for dx in [-0.27, 0.27]:
				for dy in [0.5, 1.4]:
					block(n, Vector3(x + dx, y + dy, z + 0.125), Vector3(0.38, 0.65, 0.025), farbe)
			teil("fenster_hell", t, Vector3(x, y + 2.1, z + 0.09), Vector3(1.1, 0.34, 0.03))
			Bau.kugel(n, Vector3(x + 0.42, y + 1.0, z + 0.17), 0.05, Mat.farbe(Color(0.85, 0.65, 0.25), 0.2, 1.0))
		_:  # doppelte Glastür
			for dx in [-0.34, 0.34]:
				teil("glas", t, Vector3(x + dx, y + 1.12, z + 0.1), Vector3(0.64, 2.15, 0.03))
				teil("stahl", t, Vector3(x + dx * 0.2, y + 1.1, z + 0.15), Vector3(0.04, 0.7, 0.04))
			teil("fenster_dunkel", t, Vector3(x, y + 1.12, z + 0.07), Vector3(1.3, 2.2, 0.02))
	teil("anthrazit" if art != 2 else "weiss", t, Vector3(x, y + 2.62, z + 0.55), Vector3(2.1, 0.09, 1.1))
	teil("fenster_hell", t, Vector3(x + 0.92, y + 1.8, z + 0.1), Vector3(0.14, 0.24, 0.14))
	teil("stahl", t, Vector3(x - 0.92, y + 1.2, z + 0.06), Vector3(0.22, 0.28, 0.04))  # Klingelschild
