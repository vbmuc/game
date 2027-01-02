extends "res://welt/haeuser/typ_hochhaus.gd"
# Häuser mit Laden unten

func _typ_laden(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	var etagen := rng.randi_range(2, 3)
	var h := 3.8 + etagen * 3.0
	block(n, Vector3(0, h / 2, 0), Vector3(w, h, d), Mat.flaeche("putz", PUTZ[rng.randi() % PUTZ.size()]))
	for x in [-2.9, 2.9]:
		teil("anthrazit", t, Vector3(x, 1.7, z + 0.03), Vector3(4.2, 2.9, 0.08))
		teil("fenster_hell", t, Vector3(x, 1.7, z + 0.08), Vector3(3.9, 2.6, 0.02))
		for i in 3:
			teil("anthrazit", t, Vector3(x - 1.3 + i * 1.3, 1.7, z + 0.1), Vector3(0.06, 2.6, 0.02))
	var markise := "markise_rot" if rng.randf() < 0.5 else "markise_gruen"
	for x in [-2.9, 2.9]:
		teil(markise, t * Transform3D(Basis(Vector3.RIGHT, 0.3), Vector3(x, 3.35, z + 0.6)), Vector3.ZERO, Vector3(4.4, 0.07, 1.3))
	for e in etagen:
		for x in [-3.7, -1.25, 1.25, 3.7]:
			fenster(t, Vector3(x, 5.2 + e * 3.0, z + 0.02), 1.2, 1.7)
	rundum(t, w, d, range(etagen).map(func(e): return 5.2 + e * 3.0))
	rundum(t, w, d, [1.9])
	drumherum(t, w, d, h)
	_satteldach(n, t, w, d, h, DACH[rng.randi() % DACH.size()], n.get_child(0).material_override)
	eingang(n, t, 0, z, 1)
	stadt.ladenschild(n, Vector3(2.9, 3.9, z + 0.1))
	_kollision(n, Vector3(0, h / 2, 0), Vector3(w, h, d))
	return tuer_x
