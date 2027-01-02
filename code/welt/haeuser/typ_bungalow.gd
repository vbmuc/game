extends "res://welt/haeuser/typ_laden.gd"
# Bungalows (auch die Rasen-Nachbarn)

func _typ_bungalow(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	block(n, Vector3(0, 1.8, 0), Vector3(w, 3.6, d), Mat.flaeche("ziegel") if rng.randf() < 0.5 else Mat.flaeche("putz", PUTZ[rng.randi() % PUTZ.size()]))
	fenster(t, Vector3(-3.2, 1.9, z + 0.02), 2.8, 1.5)
	fenster(t, Vector3(2.0, 2.0, z + 0.02), 1.2, 1.2)
	if ohne_garage:
		fenster(t, Vector3(4.2, 1.9, z + 0.02), 1.6, 1.5)
	else:
		block(n, Vector3(4.2, 1.3, z + 0.04), Vector3(2.3, 2.6, 0.08), _mat("weiss"))
		block(n, Vector3(4.2, 1.25, z + 0.07), Vector3(2.1, 2.4, 0.06), _mat("anthrazit"))
		for i in 5:
			teil("stahl", t, Vector3(4.2, 0.45 + i * 0.45, z + 0.105), Vector3(2.0, 0.025, 0.02))
	rundum(t, w, d, [1.9])
	drumherum(t, w, d, 3.6)
	_satteldach(n, t, w, d, 3.6, DACH[rng.randi() % DACH.size()], n.get_child(0).material_override)
	tuer_x = -0.3
	eingang(n, t, tuer_x, z, rng.randi_range(0, 2))
	_kollision(n, Vector3(0, 1.8, 0), Vector3(w, 3.6, d))
	return tuer_x
