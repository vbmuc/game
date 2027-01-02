extends Job

func starten(_stadt: Node) -> void:
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var glas := Mat.farbe(Color(0.1, 0.55, 0.2), 0.05, 0.6)
	while ziele.size() < 12:
		var p := Vector3(rng.randf_range(58, 90), 0, rng.randf_range(10, 55))
		if p.distance_to(Vector3(72, 0, 30)) < 5 or p.distance_to(Vector3(63, 0, 17)) < 4:
			continue
		var z := ziel_dazu(p, Color(0.4, 1.0, 0.5))
		var m: Node3D = z["marke"]
		Bau.zylinder(m, Vector3(0, 0.17, 0), 0.08, 0.3, glas)
		Bau.zylinder(m, Vector3(0, 0.39, 0), 0.03, 0.14, glas)

func hinweis(p: Vector3) -> String:
	return "Flasche aufheben" if not nahes_ziel(p, 1.8).is_empty() else ""

func benutzen(p: Vector3) -> void:
	var z := nahes_ziel(p, 1.8)
	if not z.is_empty():
		abhaken(z)
