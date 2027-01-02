extends Job

func starten(stadt: Node) -> void:
	for h in Job.naechste_haeuser(stadt, 8):
		ziel_dazu(h["tuer"], Color(0.3, 0.75, 1.0))

func hinweis(p: Vector3) -> String:
	return "Flyer einwerfen" if not nahes_ziel(p, 2.0).is_empty() else ""

func benutzen(p: Vector3) -> void:
	var z := nahes_ziel(p, 2.0)
	if not z.is_empty():
		abhaken(z)
