extends Job
var flug := []

func starten(stadt: Node) -> void:
	for h in Job.naechste_haeuser(stadt, 8):
		ziel_dazu(h["kasten"])

func klick(von: Vector3, richtung: Vector3) -> void:
	if not aktiv or flug.size() > 2:
		return
	var z := Bau.kasten(self, von + richtung * 0.6, Vector3(0.4, 0.07, 0.28), Mat.farbe(Color(0.93, 0.92, 0.87), 0.95))
	flug.append([z, richtung * 14.0 + Vector3(0, 2.2, 0)])

func aktualisieren(delta: float) -> void:
	super(delta)
	for f in flug.duplicate():
		var n: Node3D = f[0]
		f[1].y -= 9.8 * delta
		n.position += f[1] * delta
		n.rotate_y(delta * 9.0)
		var treffer := {}
		for z in ziele:
			if not z["fertig"] and n.position.distance_to(z["pos"]) < 1.3:
				treffer = z
		if not treffer.is_empty() or n.position.y < 0.05:
			flug.erase(f)
			n.queue_free()
			if not treffer.is_empty():
				abhaken(treffer)
