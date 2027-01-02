extends "res://welt/haeuser/typ_mehr.gd"
# Hochhäuser

func _typ_hochhaus(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	var etagen := rng.randi_range(11, 18)
	var h := 4.0 + etagen * 3.2
	var ton: Color = [Color(0.12, 0.2, 0.28), Color(0.2, 0.22, 0.22), Color(0.1, 0.24, 0.24)][rng.randi() % 3]
	block(n, Vector3(0, 2.0, 0), Vector3(w, 4.0, d), Mat.flaeche("putz", Color(0.25, 0.26, 0.28)))
	block(n, Vector3(0, 4.0 + (h - 4.0) / 2, 0), Vector3(w - 0.3, h - 4.0, d - 0.3), Mat.farbe(ton, 0.05, 0.85))
	for seite in 4:
		var s := t * Transform3D(Basis(Vector3.UP, seite * PI / 2), Vector3.ZERO)
		for e in etagen:
			var y := 4.0 + e * 3.2
			teil("beton" if seite % 2 == 0 else "stahl", s, Vector3(0, y, z - 0.08), Vector3(w, 0.22, 0.1))
			for i in 5:
				if rng.randf() < 0.3:
					teil("fenster_hell", s, Vector3(-5.0 + i * 2.5, y + 1.65, z - 0.14), Vector3(2.3, 2.7, 0.02))
		for i in 6:
			teil("stahl", s, Vector3(-6.25 + i * 2.5, 4.0 + (h - 4.0) / 2, z - 0.08), Vector3(0.09, h - 4.0, 0.12))
	for i in [-4.4, 4.4]:
		teil("fenster_hell", t, Vector3(i, 1.8, z + 0.02), Vector3(3.2, 3.0, 0.02))
		teil("anthrazit", t, Vector3(i, 1.8, z + 0.05), Vector3(0.08, 3.0, 0.02))
	_flachdach(n, t, w, d, h)
	eingang(n, t, 0, z, 3)
	Bau.zylinder(n, Vector3(2, h + 2.5, -2), 0.08, 5.0, _mat("stahl"))
	_kollision(n, Vector3(0, h / 2, 0), Vector3(w, h, d))
	return tuer_x
