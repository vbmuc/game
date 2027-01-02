extends "res://welt/haeuser/dach.gd"
# Seiten- und Rückfenster, Mülltonnen, Terrasse, Büsche

# Fenster an den Seiten und hinten, damit ein Haus von überall gut aussieht.
func rundum(t: Transform3D, w: float, d: float, ys: Array, rahmen := "weiss", hinten := true) -> void:
	for seite in [PI / 2, -PI / 2, PI]:
		if seite == PI and not hinten:
			continue
		var s := t * Transform3D(Basis(Vector3.UP, seite), Vector3.ZERO)
		var spanne := w if seite == PI else d
		var abstand := d / 2 if seite == PI else w / 2
		var anzahl := maxi(2, int(spanne / 3.2))
		for y in ys:
			for i in anzahl:
				fenster(s, Vector3((i + 0.5) * spanne / anzahl - spanne / 2, y, abstand + 0.02), 1.1, 1.4, rahmen)

# Was um ein Haus herum liegt: Fallrohre, Mülltonnen, Terrasse, Büsche.
func drumherum(t: Transform3D, w: float, d: float, h: float) -> void:
	for x in [-w / 2 - 0.06, w / 2 + 0.06]:
		for z in [-d / 2 - 0.06, d / 2 + 0.06]:
			teil("stahl", t, Vector3(x, h / 2, z), Vector3(0.09, h, 0.09))
	var seite := 1.0 if rng.randf() < 0.5 else -1.0
	var farben := ["tonne_grau", "tonne_blau", "tonne_gelb", "tonne_braun"]
	for i in 3:
		var p := Vector3(seite * (w / 2 + 0.5), 0.55, -d / 2 + 0.6 + i * 0.75)
		var f: String = farben[(rng.randi() + i) % 4]
		teil(f, t, p, Vector3(0.58, 1.05, 0.62))
		stadt.fest(t, p, Vector3(0.6, 1.15, 0.66))
		teil("anthrazit", t, p + Vector3(0, 0.55, 0), Vector3(0.64, 0.08, 0.68))
	teil("beton", t, Vector3(0, 0.04, -d / 2 - 1.2), Vector3(w * 0.7, 0.08, 2.4))
	teil("holz", t, Vector3(-w * 0.15, 0.76, -d / 2 - 1.2), Vector3(1.2, 0.06, 0.8))
	teil("anthrazit", t, Vector3(-w * 0.15, 0.38, -d / 2 - 1.2), Vector3(0.08, 0.76, 0.08))
	stadt.fest(t, Vector3(-w * 0.15, 0.4, -d / 2 - 1.2), Vector3(1.2, 0.8, 0.8))
	for x in [-w * 0.15 - 0.9, -w * 0.15 + 0.9]:
		teil("anthrazit", t, Vector3(x, 0.45, -d / 2 - 1.2), Vector3(0.45, 0.06, 0.45))
		teil("anthrazit", t, Vector3(x + signf(x + w * 0.15) * 0.2, 0.75, -d / 2 - 1.2), Vector3(0.05, 0.55, 0.45))
	for x in [-w / 2 - 0.35, w / 2 + 0.35]:
		var z := -d / 2 + 2.8
		while z < d / 2 - 0.3:
			if rng.randf() < 0.55:
				for i in 14:
					var p := t * Vector3(x + rng.randf_range(-0.25, 0.25), rng.randf_range(0.1, 0.7), z + rng.randf_range(-0.3, 0.3))
					stadt.hecke.append(Transform3D(Basis.from_euler(Vector3(rng.randf() * TAU, rng.randf() * TAU, 0)), p))
			z += 1.3
